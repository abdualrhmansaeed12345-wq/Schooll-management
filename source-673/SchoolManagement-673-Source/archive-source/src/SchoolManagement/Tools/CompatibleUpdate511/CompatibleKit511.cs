using System.ComponentModel;
using System.Diagnostics;
using System.IO.Compression;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;
using System.Xml.Linq;

namespace SchoolManagement.CompatibleUpdate511;

internal sealed record KitFile511(string Path, long Bytes, string Sha256);
internal sealed record KitManifest511(int Format, string Kind, int ReleaseNumber, string ClientVersion, KitFile511[] Files);
internal sealed record VerifiedKit511(string Root, byte[] ManifestBytes, KitManifest511 Manifest);
internal sealed record UpdateResult511(string Installer, string Sha256, string WorkDirectory);

internal static class CompatibleKit511
{
    internal const string ManifestName = "kit-manifest511.json";
    internal const string LauncherAssembly = "Launcher/CreateCompatibleUpdate511.dll";
    internal const string Version = "13.10.319";
    private static readonly byte[] Footer = Encoding.ASCII.GetBytes("SCHOOLSETUP_PAYLOAD_V1");
    private static readonly StringComparer PathComparer = StringComparer.OrdinalIgnoreCase;
    private static readonly JsonSerializerOptions Json = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
        UnmappedMemberHandling = JsonUnmappedMemberHandling.Disallow,
        WriteIndented = true
    };
    internal static readonly string[] Helpers =
    [
        "Tools/SourceDelivery435/ProjectPaths435.ps1",
        "Tools/SourceDelivery435/LocalHostRuntime435.ps1",
        "Tools/SourceDelivery435/Allow-LocalSchoolPhones435.ps1",
        "Tools/SourceDelivery435/SchoolBootstrap459.ps1",
        "Tools/SourceDelivery435/Configure-SchoolVpn459.ps1",
        "Tools/SourceDelivery435/Configure-SchoolFunnel469.ps1",
        "Tools/SourceDelivery435/TailscaleClient460.ps1",
        "Tools/SourceDelivery435/verify-local-connection435.cjs",
        "Tools/SchoolSetup/Runtime.ps1",
        "Tools/SchoolSetup/phone-test.cjs",
        "Tools/SchoolSetup/vpn-route450.cjs",
        "Tools/SchoolSetup/public-route469.cjs",
        "Tools/SchoolSetup/public-dns469.cjs",
        "Tools/SchoolSetup/funnel469.cjs",
        "Tools/SchoolSetup/README_AR.txt",
        "Deployment/Hybrid435/Initialize-LocalSchool435.ps1"
    ];
    internal static IEnumerable<string> RequiredFiles =>
        Helpers.Select(p => "Payload/" + p).Concat(
        [
            "README_AR.txt", "BuilderSource511.json", "Payload/SchoolManagement.Mobile.csproj",
            "Builder/BundleRefresh.exe", "Builder/BundleRefresh.dll", "Builder/BundleRefresh.deps.json",
            "Builder/BundleRefresh.runtimeconfig.json", "Builder/System.Private.CoreLib.dll", "Builder/coreclr.dll",
            "Launcher/CreateCompatibleUpdate511.exe",
            "Payload/Final/Client/SchoolManagement.Mobile.exe",
            "Payload/Final/Client/SchoolManagement.Mobile.dll",
            "Payload/Final/Client/SchoolManagement.Mobile.deps.json",
            "Payload/Final/Client/SchoolManagement.Mobile.runtimeconfig.json",
            "Payload/Final/Backend/SchoolManagement.SyncApi.exe",
            "Payload/Final/Backend/SchoolManagement.SyncApi.dll",
            "Payload/Final/Backend/SchoolManagement.SyncApi.deps.json",
            "Payload/Final/Backend/SchoolManagement.SyncApi.runtimeconfig.json",
            "Payload/Final/Wizard/SchoolSetup.exe", "Payload/Final/school-bridge-windows-x64.exe"
        ]);

    internal static VerifiedKit511 Verify(string root, byte[] embeddedManifest)
    {
        root = FullLocal(root);
        RejectLinks(root);
        if (!Directory.Exists(root) || embeddedManifest.Length is < 100 or > 8 * 1024 * 1024)
            throw new IOException("حزمة التحديث أو بيان بصماتها غير مكتمل.");
        var supplied = ReadBounded(Safe(root, ManifestName), 8 * 1024 * 1024);
        if (!SHA256.HashData(supplied).SequenceEqual(SHA256.HashData(embeddedManifest)))
            throw new IOException("بيان ملفات الحزمة لا يطابق البيان المضمّن في الأداة.");
        var manifest = ParseManifest(embeddedManifest);
        var expected = manifest.Files.ToDictionary(f => f.Path, PathComparer);
        var present = new HashSet<string>(PathComparer);
        foreach (var path in Files(root))
        {
            var relative = Path.GetRelativePath(root, path).Replace('\\', '/');
            if (relative is ManifestName or LauncherAssembly) continue;
            if (!expected.TryGetValue(relative, out var file))
                throw new IOException("ملف غير موثق داخل الحزمة: " + relative);
            VerifyFile(path, file);
            if (!present.Add(relative)) throw new IOException("ملف مكرر داخل الحزمة.");
        }
        if (present.Count != expected.Count || expected.Keys.Any(p => !present.Contains(p)))
            throw new IOException("بعض ملفات الحزمة الموثقة مفقودة.");
        if (!File.Exists(Safe(root, LauncherAssembly))) throw new IOException("ملف أداة إنشاء التحديث مفقود.");
        var version = XDocument.Load(Safe(root, "Payload/SchoolManagement.Mobile.csproj")).Descendants("ApplicationDisplayVersion")
            .Select(e => e.Value).FirstOrDefault(v => !string.IsNullOrWhiteSpace(v));
        if (version != Version) throw new IOException("إصدار مشروع الحزمة لا يطابق إصدار 511.");
        return new(root, embeddedManifest.ToArray(), manifest);
    }

    internal static KitManifest511 ParseManifest(byte[] bytes)
    {
        using var document = JsonDocument.Parse(bytes, new JsonDocumentOptions { MaxDepth = 16 });
        RejectDuplicateProperties(document.RootElement);
        var manifest = JsonSerializer.Deserialize<KitManifest511>(bytes, Json) ?? throw new IOException("بيان حزمة غير صالح.");
        if (manifest.Format != 511 || manifest.Kind != "school-compatible-update-kit511" ||
            manifest.ReleaseNumber != 511 || manifest.ClientVersion != Version || manifest.Files is null ||
            manifest.Files.Length is < 40 or > 20000)
            throw new IOException("بيان الحزمة لا يخص التحديث 511.");
        var paths = new HashSet<string>(PathComparer);
        foreach (var file in manifest.Files)
        {
            ValidateRelative(file.Path);
            if (file.Path == LauncherAssembly || file.Path == ManifestName ||
                !(file.Path is "README_AR.txt" or "BuilderSource511.json" ||
                  file.Path.StartsWith("Payload/", StringComparison.Ordinal) ||
                  file.Path.StartsWith("Builder/", StringComparison.Ordinal) ||
                  file.Path.StartsWith("Launcher/", StringComparison.Ordinal)) ||
                file.Bytes < 0 || file.Sha256 is null || !System.Text.RegularExpressions.Regex.IsMatch(file.Sha256, "^[a-f0-9]{64}$") ||
                !paths.Add(file.Path))
                throw new IOException("مسار أو بصمة ملف غير صالحين في البيان.");
        }
        if (RequiredFiles.Any(p => !paths.Contains(p))) throw new IOException("بيان الحزمة يفتقد مدخلات بناء أساسية.");
        return manifest;
    }

    internal static async Task<UpdateResult511> Build(VerifiedKit511 kit, string selectedOriginal, Action<string> progress,
        Func<ProcessStartInfo, Task<int>>? builderRunner = null)
    {
        // The optional runner is an internal test boundary. The shipped CLI has
        // no override: it executes only the copied, verified original builder.
        kit = Verify(kit.Root, kit.ManifestBytes);
        var originalPath = FullLocal(selectedOriginal);
        RejectLinks(originalPath);
        if (!originalPath.EndsWith(".exe", StringComparison.OrdinalIgnoreCase) ||
            originalPath.Split(Path.DirectorySeparatorChar).Any(p => p.Equals("SchoolData", StringComparison.OrdinalIgnoreCase) || p.Equals("LocalHost435", StringComparison.OrdinalIgnoreCase)))
            throw new IOException("حدد ملف المثبّت الكامل الأصلي خارج بيانات المدرسة.");
        using var original = new FileStream(originalPath, FileMode.Open, FileAccess.Read, FileShare.Read);
        ReadLayout(original);
        var oldHash = Digest(original); original.Position = 0;
        var copyFiles = kit.Manifest.Files.Where(f => f.Path.StartsWith("Payload/", StringComparison.Ordinal) ||
            f.Path.StartsWith("Builder/", StringComparison.Ordinal)).ToArray();
        var bytes = copyFiles.Aggregate(0L, (sum, f) => checked(sum + f.Bytes));
        var required = checked(2 * original.Length + 2 * bytes + 1024L * 1024 * 1024);
        if (new DriveInfo(Path.GetPathRoot(kit.Root)!).AvailableFreeSpace < required)
            throw new IOException("المساحة الحرة لا تكفي لنسخ المدخلات والمثبّت الجديد. المطلوب تقريبًا: " + required + " بايت.");
        var workParent = Safe(kit.Root, "Work");
        if (!Directory.Exists(workParent)) CreateNewDirectory(workParent);
        RejectLinks(workParent);
        var work = Safe(workParent, "Update511-" + DateTime.UtcNow.ToString("yyyyMMdd-HHmmss") + "-" + Guid.NewGuid().ToString("N"));
        CreateNewDirectory(work);
        WriteNew(Safe(work, "WORK_OWNER511.json"), JsonSerializer.SerializeToUtf8Bytes(new
        { format = 511, purpose = "Create compatible installer only; no installed school access", createdUtc = DateTime.UtcNow }, Json));
        progress("مجلد العمل الجديد: " + work);
        var basePath = Safe(work, "Original/SchoolSetup.exe");
        Directory.CreateDirectory(Path.GetDirectoryName(basePath)!);
        CopyNew(original, basePath, original.Length, oldHash);
        foreach (var file in copyFiles)
        {
            var relative = file.Path.StartsWith("Payload/", StringComparison.Ordinal) ? file.Path["Payload/".Length..] : file.Path;
            var destination = Safe(work, relative);
            Directory.CreateDirectory(Path.GetDirectoryName(destination)!);
            using var source = new FileStream(Safe(kit.Root, file.Path), FileMode.Open, FileAccess.Read, FileShare.Read);
            CopyNew(source, destination, file.Bytes, file.Sha256);
        }
        original.Position = 0;
        if (Digest(original) != oldHash || DigestFile(originalPath) != oldHash)
            throw new IOException("تغيّر المثبّت الأصلي أثناء نسخ المدخلات؛ توقّف البناء.");
        var output = Safe(work, "artifacts/SchoolSetup/Update511/Delivery/SchoolSetup.exe");
        var command = new ProcessStartInfo(Safe(work, "Builder/BundleRefresh.exe"))
        {
            WorkingDirectory = work, UseShellExecute = false,
            RedirectStandardOutput = true, RedirectStandardError = true, CreateNoWindow = true
        };
        foreach (var value in new[] { "--full", work, basePath, Safe(work, "Final/Client"), Safe(work, "Final/Backend"),
            Safe(work, "Final/Wizard"), output, "511", Safe(work, "Final/school-bridge-windows-x64.exe") })
            command.ArgumentList.Add(value);
        progress("جارٍ إنشاء المثبّت باستخدام المنشئ الأصلي وفحوصه الأصلية...");
        int exit;
        if (builderRunner is null)
        {
            using var process = Process.Start(command) ?? throw new IOException("تعذر تشغيل منشئ الحزمة الموثق.");
            var stdout = process.StandardOutput.ReadToEndAsync();
            var stderr = process.StandardError.ReadToEndAsync();
            await process.WaitForExitAsync();
            exit = process.ExitCode;
            WriteNew(Safe(work, "builder-output511.txt"), Encoding.UTF8.GetBytes(await stdout + Environment.NewLine + await stderr));
        }
        else exit = await builderRunner(command);
        if (exit != 0)
            throw new IOException("رفض المنشئ الأصلي الحزمة أو تعذر إكمالها. لم يُنفّذ تحديث. راجع builder-output511.txt في مجلد العمل.");
        foreach (var file in copyFiles)
        {
            var relative = file.Path.StartsWith("Payload/", StringComparison.Ordinal) ? file.Path["Payload/".Length..] : file.Path;
            VerifyFile(Safe(work, relative), file);
        }
        Verify(kit.Root, kit.ManifestBytes);
        original.Position = 0;
        if (Digest(original) != oldHash || DigestFile(originalPath) != oldHash || DigestFile(basePath) != oldHash)
            throw new IOException("لم يتأكد بقاء المثبّت الأصلي ونسخته دون تغيير؛ لا تستخدم الناتج.");
        var evidence = VerifyOutcome(basePath, output, Safe(work, "Final/Wizard/SchoolSetup.exe"));
        var outputHash = DigestFile(output);
        WriteNew(Safe(work, "COMPATIBLE_UPDATE511.json"), JsonSerializer.SerializeToUtf8Bytes(new
        {
            format = 511, releaseNumber = 511, clientVersion = Version,
            originalInstallerSha256 = oldHash, originalUnchanged = true, copiedOriginalUnchanged = true,
            kitManifestSha256 = Convert.ToHexString(SHA256.HashData(kit.ManifestBytes)).ToLowerInvariant(),
            prerequisitesRetained = true, sqlUnchanged = true, evidence,
            output = Path.GetRelativePath(work, output).Replace('\\', '/'), outputSha256 = outputHash,
            installedSchoolRead = false, oldInstallerExecuted = false, installerExecuted = false,
            completedUtc = DateTime.UtcNow
        }, Json));
        return new(output, outputHash, work);
    }

    internal static object VerifyOutcome(string originalPath, string outputPath, string wizardPath)
    {
        using var original = File.OpenRead(originalPath);
        using var output = File.OpenRead(outputPath);
        var before = ArchiveManifest(original, out _);
        var after = ArchiveManifest(output, out var layout);
        foreach (var path in before.Keys.Concat(after.Keys).Distinct(StringComparer.Ordinal))
            if (path.StartsWith("Dependencies/", StringComparison.Ordinal) || path.EndsWith(".sql", StringComparison.OrdinalIgnoreCase))
                if (!before.TryGetValue(path, out var a) || !after.TryGetValue(path, out var b) || a != b)
                    throw new IOException("اختلفت متطلبات التشغيل أو SQL؛ لا تستخدم الناتج.");
        if (new FileInfo(wizardPath).Length != layout.Start) throw new IOException("رأس المثبّت الناتج غير متوقع.");
        output.Position = 0;
        if (DigestPrefix(output, layout.Start) != DigestFile(wizardPath))
            throw new IOException("المثبّت الناتج لا يحمل المعالج النهائي الموثق.");
        using var payload = new PayloadStream511(output, layout.Start, layout.Length);
        using var archive = new ZipArchive(payload, ZipArchiveMode.Read, true);
        var releaseEntry = archive.GetEntry("school-release.json") ?? throw new IOException("بيان الإصدار الناتج مفقود.");
        using var release = JsonDocument.Parse(ReadEntryBounded(releaseEntry, 64 * 1024));
        RejectDuplicateProperties(release.RootElement);
        var root = release.RootElement;
        if (root.GetProperty("Format").GetInt32() != 1 || root.GetProperty("Compatibility").GetInt32() != 1)
            throw new IOException("توافق الحزمة الناتجة غير متوقع.");
        var components = root.GetProperty("Components");
        if (components.EnumerateObject().Count() != 3 || new[] { "Client", "Sync", "Setup" }.Any(name =>
            components.GetProperty(name).GetProperty("Number").GetInt64() != 511) ||
            components.GetProperty("Client").GetProperty("Version").GetString() != Version)
            throw new IOException("أرقام مكونات الحزمة الناتجة لا تطابق 511.");
        return new
        {
            prerequisiteFiles = before.Keys.Count(p => p.StartsWith("Dependencies/", StringComparison.Ordinal)),
            sqlFiles = before.Keys.Count(p => p.EndsWith(".sql", StringComparison.OrdinalIgnoreCase)),
            outputEntries = after.Count, wizardHeaderMatches = true
        };
    }

    private static Dictionary<string, string> ArchiveManifest(FileStream file, out (long Start, long Length) layout)
    {
        layout = ReadLayout(file);
        using var payload = new PayloadStream511(file, layout.Start, layout.Length);
        using var zip = new ZipArchive(payload, ZipArchiveMode.Read, true);
        var manifestBytes = ReadEntryBounded(zip.GetEntry("payload-manifest.json") ??
            throw new IOException("بيان المثبّت الكامل مفقود."), 8 * 1024 * 1024);
        using var document = JsonDocument.Parse(manifestBytes);
        RejectDuplicateProperties(document.RootElement);
        var map = JsonSerializer.Deserialize<Dictionary<string, string>>(manifestBytes) ?? throw new IOException("بيان مثبّت غير صالح.");
        if (map.Count < 100 || map.Keys.Distinct(PathComparer).Count() != map.Count ||
            zip.Entries.Count != map.Count + 1 || zip.Entries.Select(e => e.FullName).Distinct(PathComparer).Count() != zip.Entries.Count)
            throw new IOException("المثبّت المحدد ليس حزمة كاملة صالحة.");
        foreach (var pair in map)
        {
            ValidateRelative(pair.Key);
            if (!System.Text.RegularExpressions.Regex.IsMatch(pair.Value, "^[a-fA-F0-9]{64}$"))
                throw new IOException("بصمة ملف غير صالحة في المثبّت.");
            using var content = (zip.GetEntry(pair.Key) ?? throw new IOException("ملف مفقود من المثبّت.")).Open();
            if (!Digest(content).Equals(pair.Value, StringComparison.OrdinalIgnoreCase)) throw new IOException("ملف تالف داخل المثبّت.");
        }
        return map.ToDictionary(x => x.Key, x => x.Value.ToLowerInvariant(), StringComparer.Ordinal);
    }

    internal static (long Start, long Length) ReadLayout(FileStream file)
    {
        if (file.Length < Footer.Length + 8) throw new IOException("حدد المثبّت الكامل الأصلي الذي يتضمن حمولته.");
        file.Position = file.Length - Footer.Length;
        var marker = new byte[Footer.Length]; file.ReadExactly(marker);
        if (!marker.SequenceEqual(Footer)) throw new IOException("الملف المحدد ليس مثبّت SchoolSetup كاملًا.");
        file.Position = file.Length - Footer.Length - 8;
        Span<byte> value = stackalloc byte[8]; file.ReadExactly(value);
        var length = System.Buffers.Binary.BinaryPrimitives.ReadInt64LittleEndian(value);
        var start = file.Length - Footer.Length - 8 - length;
        if (length <= 0 || start <= 0) throw new IOException("طول حمولة المثبّت غير صالح.");
        file.Position = 0;
        return (start, length);
    }

    internal static string FullLocal(string value)
    {
        if (!Path.IsPathFullyQualified(value) || value.StartsWith(@"\\", StringComparison.Ordinal))
            throw new IOException("استخدم مسارًا كاملًا على قرص محلي، دون مشاركة شبكة أو مسار جهاز خاص.");
        return Path.TrimEndingDirectorySeparator(Path.GetFullPath(value));
    }

    internal static void ValidateRelative(string value)
    {
        if (string.IsNullOrWhiteSpace(value) || value.Contains('\\') || value.Contains(':') ||
            value.Split('/').Any(p => p is "" or "." or ".." || p.Equals("SchoolData", StringComparison.OrdinalIgnoreCase) ||
                p.Equals("LocalHost435", StringComparison.OrdinalIgnoreCase)) ||
            System.Text.RegularExpressions.Regex.IsMatch(value, @"(?i)\.(private|pem|pfx|key|db3?|sqlite3?|log)$|school-connection.*\.json$"))
            throw new IOException("مسار ملف غير آمن أو خاص بمدرسة.");
    }
    internal static string Safe(string root, string relative)
    {
        ValidateRelative(relative);
        var full = Path.GetFullPath(Path.Combine(root, relative.Replace('/', Path.DirectorySeparatorChar)));
        if (!full.StartsWith(Path.TrimEndingDirectorySeparator(root) + Path.DirectorySeparatorChar, StringComparison.OrdinalIgnoreCase))
            throw new IOException("مسار خارج مجلد الحزمة.");
        RejectLinks(full);
        return full;
    }
    internal static void RejectLinks(string path)
    {
        for (string? current = Path.GetFullPath(path); current != null; current = Path.GetDirectoryName(current))
            if ((File.Exists(current) || Directory.Exists(current)) && (File.GetAttributes(current) & FileAttributes.ReparsePoint) != 0)
                throw new IOException("الروابط الرمزية ونقاط إعادة التحليل غير مسموحة: " + current);
    }
    private static IEnumerable<string> Files(string root)
    {
        foreach (var path in Directory.EnumerateFileSystemEntries(root))
        {
            RejectLinks(path);
            if (Directory.Exists(path))
            {
                if (Path.GetFileName(path) == "Work" && File.Exists(Path.Combine(root, ManifestName))) continue;
                foreach (var file in Files(path)) yield return file;
            }
            else yield return path;
        }
    }
    private static void VerifyFile(string path, KitFile511 expected)
    {
        RejectLinks(path);
        if (!File.Exists(path) || new FileInfo(path).Length != expected.Bytes || DigestFile(path) != expected.Sha256)
            throw new IOException("ملف مفقود أو تغيّرت بصمته: " + expected.Path);
    }
    private static void CopyNew(Stream source, string destination, long length, string sha256)
    {
        RejectLinks(destination);
        using (var output = new FileStream(destination, FileMode.CreateNew, FileAccess.Write, FileShare.None))
        { source.CopyTo(output); output.Flush(true); }
        if (new FileInfo(destination).Length != length || DigestFile(destination) != sha256)
            throw new IOException("لم تتطابق النسخة المنسوخة مع بصمة مصدرها.");
    }
    internal static void CreateNewDirectory(string path)
    {
        RejectLinks(path);
        var created = OperatingSystem.IsWindows() ? CreateDirectoryW(path, IntPtr.Zero) : mkdir(path, 0x1C0) == 0;
        if (!created) throw new IOException("تعذر إنشاء مجلد جديد دون استبدال مجلد قائم: " + path,
            new Win32Exception(Marshal.GetLastPInvokeError()));
    }
    internal static void WriteNew(string path, byte[] bytes)
    {
        RejectLinks(path);
        using var output = new FileStream(path, FileMode.CreateNew, FileAccess.Write, FileShare.None);
        output.Write(bytes); output.Flush(true);
    }
    private static byte[] ReadBounded(string path, int limit)
    {
        if (!File.Exists(path) || new FileInfo(path).Length > limit) throw new IOException("ملف البيان مفقود أو حجمه غير متوقع.");
        using var input = new FileStream(path, FileMode.Open, FileAccess.Read, FileShare.Read);
        if (input.Length > limit) throw new IOException("تغيّر حجم ملف البيان.");
        using var output = new MemoryStream((int)input.Length);
        var buffer = new byte[64 * 1024];
        int count;
        while ((count = input.Read(buffer, 0, buffer.Length)) > 0)
        {
            if (output.Length + count > limit) throw new IOException("تجاوز ملف البيان حد القراءة المسموح.");
            output.Write(buffer, 0, count);
        }
        return output.ToArray();
    }
    internal static byte[] ReadEntryBounded(ZipArchiveEntry entry, int limit)
    {
        if (entry.Length < 0 || entry.Length > limit) throw new IOException("ملف JSON المضغوط أكبر من الحد المتوقع.");
        using var input = entry.Open();
        using var output = new MemoryStream((int)entry.Length);
        var buffer = new byte[64 * 1024];
        int count;
        while ((count = input.Read(buffer, 0, buffer.Length)) > 0)
        {
            if (output.Length + count > limit) throw new IOException("تجاوز ملف JSON حد القراءة المسموح.");
            output.Write(buffer, 0, count);
        }
        if (output.Length != entry.Length) throw new IOException("طول ملف JSON المضغوط غير مطابق.");
        return output.ToArray();
    }
    internal static string DigestFile(string path) { using var input = File.OpenRead(path); return Digest(input); }
    internal static string Digest(Stream stream) => Convert.ToHexString(SHA256.HashData(stream)).ToLowerInvariant();
    private static string DigestPrefix(Stream stream, long length)
    {
        using var digest = IncrementalHash.CreateHash(HashAlgorithmName.SHA256);
        var buffer = new byte[1024 * 1024];
        while (length > 0)
        {
            var count = stream.Read(buffer, 0, (int)Math.Min(length, buffer.Length));
            if (count == 0) throw new EndOfStreamException();
            digest.AppendData(buffer, 0, count); length -= count;
        }
        return Convert.ToHexString(digest.GetHashAndReset()).ToLowerInvariant();
    }
    private static void RejectDuplicateProperties(JsonElement element)
    {
        if (element.ValueKind == JsonValueKind.Object)
        {
            var names = new HashSet<string>(StringComparer.Ordinal);
            foreach (var property in element.EnumerateObject())
            { if (!names.Add(property.Name)) throw new IOException("خاصية JSON مكررة."); RejectDuplicateProperties(property.Value); }
        }
        else if (element.ValueKind == JsonValueKind.Array)
            foreach (var item in element.EnumerateArray()) RejectDuplicateProperties(item);
    }
    [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
    [return: MarshalAs(UnmanagedType.Bool)]
    private static extern bool CreateDirectoryW(string path, IntPtr attributes);
    [DllImport("libc", SetLastError = true)]
    private static extern int mkdir(string path, uint mode);
}

// Bounds every ZIP seek/read to the payload. The installer prefix and trailing
// length/marker are never interpreted as ZIP offsets or executed.
internal sealed class PayloadStream511(Stream source, long start, long length) : Stream
{
    private long position;
    public override bool CanRead => true;
    public override bool CanSeek => true;
    public override bool CanWrite => false;
    public override long Length => length;
    public override long Position { get => position; set => Seek(value, SeekOrigin.Begin); }
    public override int Read(byte[] buffer, int offset, int count)
    {
        if (position >= length) return 0;
        source.Position = checked(start + position);
        var read = source.Read(buffer, offset, (int)Math.Min(count, length - position));
        position += read;
        return read;
    }
    public override long Seek(long offset, SeekOrigin origin)
    {
        var next = origin switch { SeekOrigin.Begin => offset, SeekOrigin.Current => checked(position + offset),
            SeekOrigin.End => checked(length + offset), _ => throw new ArgumentOutOfRangeException(nameof(origin)) };
        if (next < 0 || next > length) throw new IOException("قراءة خارج حمولة المثبّت.");
        return position = next;
    }
    public override void Flush() { }
    public override void SetLength(long value) => throw new NotSupportedException();
    public override void Write(byte[] buffer, int offset, int count) => throw new NotSupportedException();
}
