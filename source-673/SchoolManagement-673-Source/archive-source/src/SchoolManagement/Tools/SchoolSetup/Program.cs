using System.Diagnostics;
using System.IO.Compression;
using System.Reflection;
using System.Reflection.Metadata;
using System.Reflection.PortableExecutable;
using System.Security.Cryptography;
using System.Security.Principal;
using System.ServiceProcess;
using System.Text.Json;

namespace SchoolSetup;

internal static class Program
{
    internal static string Root => AppContext.BaseDirectory.TrimEnd(Path.DirectorySeparatorChar);
    internal static bool Admin => new WindowsPrincipal(WindowsIdentity.GetCurrent()).IsInRole(WindowsBuiltInRole.Administrator);
    [STAThread]
    static int Main(string[] args)
    {
        try
        {
            if (args.Length == 3 && args[0] == "--network-probe")
            {
                if (!Enum.TryParse<SetupConnectionMode722>(args[2], false, out var mode) || mode is not (SetupConnectionMode722.Lan or SetupConnectionMode722.LocalOnly))
                    throw new ArgumentException("وضع فحص العنوان غير صالح.");
                var address = SetupNetwork722.ValidateAddress(args[1], mode);
                SetupNetwork722.VerifyBindableAsync(address, mode).GetAwaiter().GetResult();
                Console.OutputEncoding = new System.Text.UTF8Encoding(false);
                Console.WriteLine(JsonSerializer.Serialize(new { Success = true, Address = address, Mode = mode.ToString(), RemoteReachabilityTested = false }));
                return 0;
            }
            if (args.Length == 1 && args[0] == "--network-discovery")
            {
                Console.OutputEncoding = new System.Text.UTF8Encoding(false);
                Console.WriteLine(JsonSerializer.Serialize(SetupNetwork722.DiscoverAsync(true).GetAwaiter().GetResult()));
                return 0;
            }
            if (args.Length == 2 && args[0] == "--setup-service-info")
            {
                Console.OutputEncoding = new System.Text.UTF8Encoding(false);
                if (args[1] == "*") Console.WriteLine(JsonSerializer.Serialize(SetupHostCompatibility722.SchoolServices()));
                else Console.WriteLine(JsonSerializer.Serialize(SetupHostCompatibility722.ServiceInfo(args[1])));
                return 0;
            }
            if (args.Length == 3 && args[0] == "--setup-create-service")
            {
                if (args[2] is not ("Pending" or "Approved")) throw new ArgumentException("وضع اعتماد الخدمة غير صالح.");
                if (!Admin) throw new IOException("يلزم تشغيل المثبت بصلاحيات المسؤول؛ لم تُنشأ خدمة.");
                if (args[2] == "Approved") Provisioning449.AssertRuntimeOwnership(Root, args[1]);
                Console.OutputEncoding = new System.Text.UTF8Encoding(false);
                Console.WriteLine(JsonSerializer.Serialize(SetupHostCompatibility722.CreateSchoolService(Root, args[1], args[2] == "Pending")));
                return 0;
            }
            if (args.Length == 2 && args[0] == "--service") { ServiceBase.Run(new SchoolService(args[1])); return 0; }
            if (args.Length == 2 && args[0] == "--console-service") { SchoolService.ConsoleRun(args[1]); return 0; }
            if (args.Length == 2 && args[0] == "--verify-owned-installation") { Provisioning449.AssertRuntimeOwnership(Program.Root, args[1]); return 0; }
            if (args.Length == 2 && args[0] == ApplicationApproval481.Command) return ApplicationApproval481.Run(Root, args[1]);
            if (args.Length == 1 && args[0] == "--verify-self-payload") { Package.VerifyEmbeddedPayload(); Console.WriteLine("SCHOOLSETUP_PAYLOAD_VERIFIED"); return 0; }
            if (args.Length == 2 && args[0] == "--verify-package") { Package.VerifyCompletePackage(args[1]); return 0; }
            if (args.Length == 2 && args[0] == "--validate-install-files")
            {
                var script = Path.Combine(args[1], "Tools", "SchoolSetup", "Runtime.ps1");
                var shell = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.System), "WindowsPowerShell", "v1.0", "powershell.exe");
                Console.WriteLine(Run(shell, new[] { "-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-File", script, "-Action", "ValidateInstallFiles" }, args[1]).GetAwaiter().GetResult());
                return 0;
            }
            if (args.Length == 2 && args[0] == "--verify-runtime") { Package.VerifyCompletePackage(args[1]); return 0; }
            if (args.Length == 2 && args[0] == "--extract-test") { Package.Extract(args[1]); return 0; }
            if (args.Length == 2 && args[0] == "--update-setup-tools") { Package.UpdateSetupTools(args[1]); return 0; }
            if (args.Length == 1 && args[0] == "--launch-client") { ClientLauncher.Start(Root); return 0; }
            if (args.Length == 3 && args[0] == "--update-application") { Package.UpdateReadyApplication(args[1], Enum.Parse<UpdateScope>(args[2])); return 0; }
            ApplicationConfiguration.Initialize();
            if (args.Length == 2 && args[0] == "--remove-installation") { Uninstall476.Run(args[1]); return 0; }
            var input = SetupInput.Parse(args);
            // Only the interactive setup wizard elevates on its first launch.
            // Client, service and verification/helper commands have already
            // dispatched above and keep their existing Windows identity.
            if (!Admin)
            {
                if (args.Contains("--elevation-attempted", StringComparer.Ordinal))
                    throw new IOException("لم يمنح Windows أو Wine صلاحيات المسؤول بعد الطلب. شغّل الملف بحساب مسؤول أو راجع إعدادات المحاكي. أُوقفت إعادة التشغيل المتكررة، ولم تُتجاوز حماية النظام.");
                try
                {
                    using var elevated = Process.Start(input.Elevation(Environment.ProcessPath
                        ?? throw new IOException("تعذر تحديد ملف الإعداد الحالي."), Root))
                        ?? throw new IOException("تعذر فتح إعداد النظام بصلاحيات مسؤول Windows.");
                    return 0;
                }
                catch (System.ComponentModel.Win32Exception cancelled) when (cancelled.NativeErrorCode == 1223)
                {
                    // Cancelling the Windows prompt is a normal, unchanged exit.
                    return 0;
                }
            }
            Application.Run(new Wizard(input));
            return 0;
        }
        catch (Exception error)
        {
            if (args.Length > 0 && args[0] is "--network-probe" or "--network-discovery" or "--setup-service-info" or "--setup-create-service" or "--service" or "--console-service" or "--verify-self-payload" or "--verify-package" or "--verify-runtime" or "--validate-install-files" or "--extract-test" or "--update-setup-tools" or "--update-application" or "--verify-owned-installation" or ApplicationApproval481.Command) { Console.OutputEncoding = new System.Text.UTF8Encoding(false); Console.Error.WriteLine(Environment.GetEnvironmentVariable("SCHOOL_SETUP_DIAGNOSTICS") == "1" ? error.ToString() : error.Message); return 1; }
            MessageBox.Show(error.Message, "تعذر الإعداد", MessageBoxButtons.OK, MessageBoxIcon.Error); return 1;
        }
    }
    internal static async Task<string> Run(string file, IEnumerable<string> args, string cwd, Action<string>? progress = null)
    {
        var info = new ProcessStartInfo(file) { WorkingDirectory = cwd, UseShellExecute = false, CreateNoWindow = true, RedirectStandardOutput = true, RedirectStandardError = true, StandardOutputEncoding = System.Text.Encoding.UTF8, StandardErrorEncoding = System.Text.Encoding.UTF8 };
        foreach (var arg in args) info.ArgumentList.Add(arg);
        using var p = Process.Start(info) ?? throw new IOException("تعذر بدء الأداة");
        var output = new System.Text.StringBuilder();
        async Task Read(StreamReader reader) { while (await reader.ReadLineAsync() is { } line) { lock (output) output.AppendLine(line); progress?.Invoke(line); } }
        await Task.WhenAll(Read(p.StandardOutput), Read(p.StandardError), p.WaitForExitAsync());
        if (p.ExitCode != 0) throw new InvalidOperationException(progress == null ? $"فشلت الخطوة ({p.ExitCode}).\r\n{output}" : $"فشلت الخطوة ({p.ExitCode}). السبب مذكور في السجل أعلاه.");
        return output.ToString();
    }
}

internal static partial class Package
{
    private static readonly byte[] Footer = System.Text.Encoding.ASCII.GetBytes("SCHOOLSETUP_PAYLOAD_V1");
    private static readonly byte[] RepairFooter722 = System.Text.Encoding.ASCII.GetBytes("SCHOOLSETUP_TOOLS_REPAIR_V1");
    internal static bool SetupRepairOnly
    {
        get
        {
            using var file = File.OpenRead(Environment.ProcessPath!);
            if (file.Length < RepairFooter722.Length + 8) return false;
            file.Seek(-RepairFooter722.Length, SeekOrigin.End);
            var marker = new byte[RepairFooter722.Length]; file.ReadExactly(marker);
            return marker.SequenceEqual(RepairFooter722);
        }
    }
    internal static bool Embedded { get { using var payload = OpenPayload(); return payload != null; } }
    private static Stream? OpenPayload()
    {
        var embedded = Assembly.GetExecutingAssembly().GetManifestResourceStream("SchoolSetup.Payload.zip");
        if (embedded != null) return embedded;
        var file = File.OpenRead(Environment.ProcessPath!);
        foreach (var footer in new[] { Footer, RepairFooter722 })
        {
            if (file.Length < footer.Length + 8) continue;
            file.Seek(-footer.Length, SeekOrigin.End); var marker = new byte[footer.Length]; file.ReadExactly(marker);
            if (!marker.SequenceEqual(footer)) continue;
            file.Seek(-footer.Length - 8, SeekOrigin.End); var bytes = new byte[8]; file.ReadExactly(bytes); var length = BitConverter.ToInt64(bytes);
            var start = file.Length - footer.Length - 8 - length;
            if (length <= 0 || start < 0) { file.Dispose(); throw new IOException("حزمة التثبيت تالفة"); }
            return new PayloadStream(file, start, length);
        }
        file.Dispose(); return null;
    }
    internal static string SafePath(string root, string relative)
    {
        if (string.IsNullOrWhiteSpace(relative) || Path.IsPathRooted(relative) || relative.Contains(':')) throw new IOException("مسار غير آمن في الحزمة");
        var full = Path.GetFullPath(Path.Combine(root, relative));
        if (!full.StartsWith(Path.GetFullPath(root).TrimEnd('\\') + "\\", StringComparison.OrdinalIgnoreCase)) throw new IOException("مسار خارج الحزمة");
        for (var cursor = full; cursor != null; cursor = Path.GetDirectoryName(cursor))
            if ((File.Exists(cursor) || Directory.Exists(cursor)) && (File.GetAttributes(cursor) & FileAttributes.ReparsePoint) != 0) throw new IOException("المجلد المرتبط غير مسموح");
        return full;
    }
    internal static void Extract(string root, Action<string>? progress = null)
    {
        if (SetupRepairOnly) throw new IOException("هذا تحديث صغير للمثبت القائم فقط. اختر مجلد تثبيت 719 المطابق؛ للتثبيت الأول استخدم حزمة SchoolSetup الكاملة. لم يُنشأ مجلد أو تُستبدل بيانات.");
        try { ExtractVerified(root, progress); }
        catch (InvalidDataException error)
        {
            // A ZIP central directory can be present while one of its local
            // headers is damaged. Report this before any school is created.
            throw new IOException("حزمة SchoolSetup المضغوطة تالفة أو لم يكتمل تنزيلها. أعد تنزيل ملف التثبيت كاملًا وتحقق من SHA-256، ولا تحذف بيانات مدرسة موجودة.", error);
        }
    }

    // Read-only integrity check for the EXACT executable copied to a computer.
    // Does not require administrator privileges or create/change any school data.
    internal static void VerifyEmbeddedPayload()
    {
        using var source = OpenPayload() ?? throw new IOException("ملف SchoolSetup لا يحتوي على حزمة تشغيل مدمجة؛ استخدم ملف التوزيع الكامل.");
        Span<byte> signature = stackalloc byte[4];
        if (source.Read(signature) != 4 ||
            signature[0] != 0x50 || signature[1] != 0x4b ||
            signature[2] != 0x03 || signature[3] != 0x04)
            throw new IOException("ترويسة ZIP المدمجة غير صحيحة. الملف الذي وصل إلى الكمبيوتر لا يصلح للتثبيت.");
        source.Seek(0, SeekOrigin.Begin);
        using var zip = new ZipArchive(source, ZipArchiveMode.Read);
        if (SetupRepairOnly) { VerifySetupRepair722(zip); return; }
        // Verify required school server, Windows client, VPN and every payload
        // against the manifest before displaying any installation success.
        VerifyIncomingRuntimeArchive(zip);
        VerifyIncomingArchiveBytes(zip);
    }

    private static void VerifyIncomingArchiveBytes(ZipArchive zip, string? staging = null, Action<string>? progress = null)
    {
        var manifestEntry = zip.GetEntry("payload-manifest.json")
            ?? throw new IOException("بيان سلامة ملفات التثبيت مفقود من الحزمة.");
        using var manifestStream = manifestEntry.Open();
        var manifest = JsonSerializer.Deserialize<Dictionary<string, string>>(manifestStream)
            ?? throw new IOException("بيان سلامة ملفات التثبيت غير صالح.");
        if (manifest.Count < 100 || zip.Entries.Count != manifest.Count + 1)
            throw new IOException("ملفات حزمة التثبيت ناقصة أو مكررة.");
        var seen = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        foreach (var entry in zip.Entries)
        {
            if (entry.FullName == "payload-manifest.json") continue;
            if (entry.Name.Length == 0 || !seen.Add(entry.FullName) ||
                !manifest.TryGetValue(entry.FullName, out var expected) ||
                expected.Length != 64 || !expected.All(Uri.IsHexDigit))
                throw new IOException("ملف غير موثوق أو مكرر في حزمة التثبيت: " + entry.FullName);
            // HashData reads each local ZIP header and streams all decompressed
            // bytes: neither a broken local header nor altered content can be
            // accepted merely because the central directory still parses.
            using var stream = entry.Open();
            string actual;
            if (staging is null) actual = Convert.ToHexString(SHA256.HashData(stream));
            else
            {
                var target = SafePath(staging, entry.FullName);
                Directory.CreateDirectory(Path.GetDirectoryName(target)!);
                using var file = new FileStream(target, FileMode.CreateNew, FileAccess.Write, FileShare.None);
                using var digest = SHA256.Create();
                using var verified = new CryptoStream(file, digest, CryptoStreamMode.Write);
                stream.CopyTo(verified);
                verified.FlushFinalBlock();
                actual = Convert.ToHexString(digest.Hash!);
                if (seen.Count % 75 == 0) progress?.Invoke($"فك ملفات التشغيل: {seen.Count} / {manifest.Count}");
            }
            if (!actual.Equals(expected, StringComparison.OrdinalIgnoreCase))
                throw new IOException("تلف في ملف التثبيت المضغوط: " + entry.FullName +
                    ". أعد تنزيل SchoolSetup.exe وتحقق من SHA-256 قبل المحاولة.");
        }
        if (seen.Count != manifest.Count)
            throw new IOException("بيان الحزمة لا يطابق ملفات التثبيت المرفقة.");
    }

    private static void ExtractVerified(string root, Action<string>? progress)
    {
        if (Directory.Exists(root)) throw new IOException("مجلد التثبيت موجود؛ استخدم معالج النسخة المثبتة. لا يستبدل المثبت بيانات أو ملفات قائمة.");
        SafePath(Path.GetDirectoryName(Path.GetFullPath(root))!, Path.GetFileName(root));
        using var source = OpenPayload() ?? throw new IOException("هذه نسخة المعالج المثبتة؛ حزمة التثبيت غير مرفقة.");
        // .NET can recover entries from the central directory even when the
        // initial local ZIP header has been overwritten. Do not allow a
        // damaged download to create or partially populate a school folder.
        Span<byte> firstLocalHeader = stackalloc byte[4];
        if (source.Read(firstLocalHeader) != 4 ||
            firstLocalHeader[0] != 0x50 || firstLocalHeader[1] != 0x4b ||
            firstLocalHeader[2] != 0x03 || firstLocalHeader[3] != 0x04)
            throw new IOException("حزمة SchoolSetup تالفة: ترويسة ZIP المحلية غير صحيحة. أعد تنزيل الملف كاملًا وتحقق من SHA-256؛ لن تُنشأ مدرسة أو تُحذف بيانات.");
        source.Seek(0, SeekOrigin.Begin);
        using var zip = new ZipArchive(source, ZipArchiveMode.Read);
        long bytes = zip.Entries.Sum(e => e.Length);
        var drive = new DriveInfo(Path.GetPathRoot(Path.GetFullPath(root))!);
        if (drive.AvailableFreeSpace < bytes + 3L * 1024 * 1024 * 1024) throw new IOException("المساحة غير كافية. يلزم حجم الحزمة بعد الفك و3 جيجابايت إضافية.");
        foreach (var e in zip.Entries) SafePath(root, e.FullName);
        VerifyIncomingRuntimeArchive(zip); // Reject incomplete incoming runtime before creating any installation marker.
        var staging = root.TrimEnd(Path.DirectorySeparatorChar) + ".install-" + Guid.NewGuid().ToString("N");
        Directory.CreateDirectory(staging);
        try
        {
            VerifyIncomingArchiveBytes(zip, staging, progress);
            using (var manifest = zip.GetEntry("payload-manifest.json")!.Open())
            using (var output = new FileStream(Path.Combine(staging, "payload-manifest.json"), FileMode.CreateNew))
                manifest.CopyTo(output);
            VerifyCompletePackage(staging);
            Directory.Move(staging, root);
        }
        finally
        {
            if (Directory.Exists(staging)) Directory.Delete(staging, recursive: true);
        }
    }
    internal static T RetryLockedFile<T>(Func<T> action)
    {
        for (int attempt = 0; ; attempt++)
        {
            try { return action(); }
            catch (IOException error) when (attempt < 24 && ((error.HResult & 65535) == 32 || (error.HResult & 65535) == 33))
            { Thread.Sleep(150); }
        }
    }
    internal static void Verify(string root)
    {
        var manifest = JsonSerializer.Deserialize<Dictionary<string, string>>(RetryLockedFile(() => File.ReadAllText(Path.Combine(root, "payload-manifest.json")))) ?? throw new IOException("بيان الحزمة مفقود");
        if (manifest.Count < 100) throw new IOException("الحزمة ناقصة");
        foreach (var pair in manifest)
        {
            using var stream = RetryLockedFile(() => File.OpenRead(SafePath(root, pair.Key)));
            if (!Convert.ToHexString(SHA256.HashData(stream)).Equals(pair.Value, StringComparison.OrdinalIgnoreCase)) throw new IOException("فشل فحص سلامة الملف: " + pair.Key);
        }
        var client = Path.Combine(root, "Client", "SchoolManagement.Mobile.dll");
        if (!File.Exists(client)) throw new IOException("تطبيق المدرسة غير مرفق");
        using var clientFile = File.OpenRead(client); using var pe = new PEReader(clientFile);
        var metadata = pe.GetMetadataReader();
        foreach (var handle in metadata.ManifestResources)
            if (metadata.GetString(metadata.GetManifestResource(handle).Name).Contains("school-connection.public.json", StringComparison.OrdinalIgnoreCase)) throw new IOException("الحزمة العامة تحمل هوية مدرسة؛ رُفض توزيعها.");
    }
}

// Streaming payload keeps the large offline prerequisites out of the managed assembly heap.
internal sealed class PayloadStream(FileStream file, long start, long length) : Stream
{
    private long position;
    public override bool CanRead => true; public override bool CanSeek => true; public override bool CanWrite => false;
    public override long Length => length;
    public override long Position { get => position; set => Seek(value, SeekOrigin.Begin); }
    public override int Read(byte[] buffer, int offset, int count) { file.Position=start+position; var read=file.Read(buffer,offset,(int)Math.Min(count,length-position)); position+=read;return read; }
    public override int Read(Span<byte> buffer) { file.Position=start+position;var read=file.Read(buffer[..(int)Math.Min(buffer.Length,length-position)]);position+=read;return read; }
    public override long Seek(long offset, SeekOrigin origin) { var next=origin switch{SeekOrigin.Begin=>offset,SeekOrigin.Current=>position+offset,_=>length+offset};if(next<0||next>length)throw new IOException("Payload seek outside bounds");return position=next; }
    public override void Flush() { }
    public override void SetLength(long value)=>throw new NotSupportedException();
    public override void Write(byte[] buffer,int offset,int count)=>throw new NotSupportedException();
    protected override void Dispose(bool disposing){if(disposing)file.Dispose();base.Dispose(disposing);}
}

