using System.IO.Compression;
using System.Reflection.Metadata;
using System.Reflection.PortableExecutable;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using System.Xml.Linq;

// Native counterpart to the documented complete-package workflow. The existing
// five-argument client-only refresh remains unchanged. No installed school is read.
internal static class FullPackageBuilder462
{
    private static readonly byte[] Footer = Encoding.ASCII.GetBytes("SCHOOLSETUP_PAYLOAD_V1");
    private static readonly string BackendPrefix = "artifacts/Build435/Runtime/Backend/";
    private static readonly string SqlPrefix = "ServerV2/SchoolManagement.SyncApi/Sql/";
    internal static void Run(string[] args)
    {
        if (args.Length != 9)
            throw new ArgumentException("--full project-root base-installer windows-publish backend-publish wizard-publish output-installer release-number bridge-exe");
        var root = Path.GetFullPath(args[1]).TrimEnd(Path.DirectorySeparatorChar);
        if (!File.Exists(Path.Combine(root, "SchoolManagement.Mobile.csproj")))
            throw new IOException("A complete source project root is required.");
        SchoolSetup.SetupRuntimeToolRequirements493.ValidateDirectory(root);
        var originalPath = Within(root, args[2]);
        var windows = Within(root, args[3]);
        var backend = Within(root, args[4]);
        var wizard = Within(root, args[5]);
        var target = Within(root, args[6]);
        var releaseNumber = long.Parse(args[7], System.Globalization.CultureInfo.InvariantCulture);
        var bridge = Within(root, args[8]);
        var artifactRoot = Path.Combine(root, "artifacts", "SchoolSetup") + Path.DirectorySeparatorChar;
        if (!target.StartsWith(artifactRoot, StringComparison.OrdinalIgnoreCase))
            throw new IOException("Complete packages must be written under artifacts/SchoolSetup.");
        if (File.Exists(target) || File.Exists(target + ".partial"))
            throw new IOException("Output already exists; use a new release directory.");
        if (releaseNumber < 1) throw new IOException("Invalid release number.");
        var wizardExe = Path.Combine(wizard, "SchoolSetup.exe");
        if (!File.Exists(wizardExe) || !File.Exists(bridge)) throw new IOException("Wizard or bridge output missing.");
        SchoolSetup.BackendRuntimeRequirements464.ValidateDirectory(backend);
        SchoolSetup.BackendRuntimeRequirements464.ValidateSelfContainedDirectory(windows, "SchoolManagement.Mobile", new[] { "Microsoft.NETCore.App" });
        var clientFiles = Published(windows, "Client/");
        var backendFiles = Published(backend, BackendPrefix);
        RequireGenericClient(Path.Combine(windows, "SchoolManagement.Mobile.dll"));
        using var original = File.OpenRead(originalPath);
        var originalLayout = Layout(original);
        using var source = new OffsetStream(original, originalLayout.Start, originalLayout.Length, false);
        using var archive = new ZipArchive(source, ZipArchiveMode.Read, true);
        var previous = Manifest(archive);
        foreach (var pair in previous)
        {
            using var input = archive.GetEntry(pair.Key)!.Open();
            if (!Digest(input).Equals(pair.Value, StringComparison.OrdinalIgnoreCase))
                throw new IOException("Base installer entry damaged: " + pair.Key);
        }
        JsonObject release;
        using (var input = archive.GetEntry("school-release.json")!.Open())
            release = JsonNode.Parse(input)!.AsObject();
        var architecture = SchoolSetup.BackendRuntimeRequirements464.WindowsArchitecture;
        if ((release["Architecture"]?.GetValue<string>() ?? "x64") != architecture)
            throw new IOException("Base installer architecture differs from the published components.");
        var components = release["Components"]?.AsObject() ?? throw new IOException("Missing release components.");
        if (release["Format"]?.GetValue<int>() != 1 || release["Compatibility"]?.GetValue<int>() != 1 ||
            components.Count != 3 || new[] { "Client", "Sync", "Setup" }.Any(k => components[k] is not JsonObject))
            throw new IOException("Unsupported base release format or compatibility.");
        foreach (var name in new[] { "Client", "Sync", "Setup" })
            if (components[name]!["Number"]!.GetValue<long>() >= releaseNumber)
                throw new IOException("Complete release number must exceed every component in the base installer.");
        var changes = new SortedDictionary<string, string>(StringComparer.Ordinal);
        foreach (var item in clientFiles.Concat(backendFiles)) changes.Add(item.Key, item.Value);
        changes.Add("SchoolSetup.exe", wizardExe);
        changes.Add($"DistributionTools/school-bridge-windows-{architecture}.exe", bridge);
        foreach (var file in new[] { "ProjectPaths435.ps1", "LocalHostRuntime435.ps1", "Allow-LocalSchoolPhones435.ps1",
                 "SchoolBootstrap459.ps1", "Configure-SchoolVpn459.ps1", "Configure-SchoolFunnel469.ps1", "TailscaleClient460.ps1", "verify-local-connection435.cjs" })
            changes.Add("Tools/SourceDelivery435/" + file, Within(root, Path.Combine(root, "Tools", "SourceDelivery435", file)));
        foreach (var file in new[] { "Runtime.ps1", "Shortcuts515.ps1", "phone-test.cjs", "vpn-route450.cjs", "public-route469.cjs", "public-dns469.cjs", "funnel469.cjs", "README_AR.txt" })
            changes.Add("Tools/SchoolSetup/" + file, Within(root, Path.Combine(root, "Tools", "SchoolSetup", file)));
        changes.Add("Deployment/Hybrid435/Initialize-LocalSchool435.ps1",
            Within(root, Path.Combine(root, "Deployment", "Hybrid435", "Initialize-LocalSchool435.ps1")));
        foreach (var file in Directory.GetFiles(Path.Combine(backend, "Sql"), "*.sql"))
            changes.Add(SqlPrefix + Path.GetFileName(file), file);
        var snapshots = changes.ToDictionary(x => x.Key, x => DigestFile(x.Value), StringComparer.Ordinal);
        // Replacing requirements or SQL silently would defeat the updater's existing migration gate.
        var nextSql = snapshots.Where(x => x.Key.EndsWith(".sql", StringComparison.OrdinalIgnoreCase)).ToDictionary(x => x.Key, x => x.Value);
        var oldSql = previous.Where(x => x.Key.EndsWith(".sql", StringComparison.OrdinalIgnoreCase) &&
            !x.Key.StartsWith("Dependencies/", StringComparison.Ordinal)).ToDictionary(x => x.Key, x => x.Value);
        if (oldSql.Count != nextSql.Count || oldSql.Any(x => !nextSql.TryGetValue(x.Key, out var value) ||
            !value.Equals(x.Value, StringComparison.OrdinalIgnoreCase)))
            throw new IOException("SQL differs from the released package; a reviewed migration release is required.");
        var version = XDocument.Load(Path.Combine(root, "SchoolManagement.Mobile.csproj")).Descendants("ApplicationDisplayVersion")
            .Select(e => e.Value).FirstOrDefault(v => !string.IsNullOrWhiteSpace(v)) ?? throw new IOException("Client version missing.");
        foreach (var name in new[] { "Client", "Sync", "Setup" })
        {
            components[name]!["Number"] = releaseNumber;
            components[name]!["Version"] = name == "Client" ? version : "release-" + releaseNumber;
        }
        var requiredBytes = new FileInfo(originalPath).Length + changes.Values.Distinct().Sum(x => new FileInfo(x).Length) + 512L * 1024 * 1024;
        if (new DriveInfo(Path.GetPathRoot(target)!).AvailableFreeSpace < requiredBytes)
            throw new IOException("Insufficient space for a new verified package.");
        var destinationFolder = Path.GetDirectoryName(target)!;
        foreach (var name in new[] { "README_AR.txt", "SchoolSetup.sha256" })
            if (File.Exists(Path.Combine(destinationFolder, name))) throw new IOException("Delivery file already exists: " + name);
        Directory.CreateDirectory(destinationFolder);
        var next = new SortedDictionary<string, string>(StringComparer.Ordinal);
        var headerLength = new FileInfo(wizardExe).Length;
        using (var output = new FileStream(target + ".partial", FileMode.CreateNew, FileAccess.ReadWrite))
        {
            using (var input = File.OpenRead(wizardExe)) input.CopyTo(output);
            using (var destination = new OffsetStream(output, headerLength, 0, true))
            using (var zip = new ZipArchive(destination, ZipArchiveMode.Create, true))
            {
                string Add(string name, Stream input)
                {
                    ValidateName(name);
                    using var digest = IncrementalHash.CreateHash(HashAlgorithmName.SHA256);
                    using var entry = zip.CreateEntry(name, CompressionLevel.Optimal).Open();
                    var buffer = new byte[1024 * 1024]; int count;
                    while ((count = input.Read(buffer)) != 0) { entry.Write(buffer, 0, count); digest.AppendData(buffer, 0, count); }
                    var value = Convert.ToHexString(digest.GetHashAndReset()).ToLowerInvariant();
                    next.Add(name, value); return value;
                }
                foreach (var item in previous)
                {
                    if (item.Key.StartsWith("Client/", StringComparison.Ordinal) || item.Key.StartsWith(BackendPrefix, StringComparison.Ordinal) ||
                        item.Key.StartsWith(SqlPrefix, StringComparison.Ordinal) || item.Key == "school-release.json" || changes.ContainsKey(item.Key)) continue;
                    using var input = archive.GetEntry(item.Key)!.Open();
                    if (!Add(item.Key, input).Equals(item.Value, StringComparison.OrdinalIgnoreCase))
                        throw new IOException("Base entry changed while packaging: " + item.Key);
                }
                foreach (var item in changes)
                {
                    using var input = File.OpenRead(item.Value);
                    if (!Add(item.Key, input).Equals(snapshots[item.Key], StringComparison.OrdinalIgnoreCase))
                        throw new IOException("Publish/source changed while packaging: " + item.Key);
                }
                using (var input = new MemoryStream(Encoding.UTF8.GetBytes(release.ToJsonString())))
                    Add("school-release.json", input);
                using var manifest = zip.CreateEntry("payload-manifest.json").Open();
                manifest.Write(JsonSerializer.SerializeToUtf8Bytes(next, new JsonSerializerOptions { WriteIndented = true }));
            }
            var payloadLength = output.Length - headerLength;
            output.Position = output.Length; output.Write(BitConverter.GetBytes(payloadLength)); output.Write(Footer); output.Flush(true);
        }
        foreach (var item in snapshots)
            if (!DigestFile(changes[item.Key]).Equals(item.Value, StringComparison.OrdinalIgnoreCase))
                throw new IOException("Source changed before delivery: " + item.Key);
        using (var complete = File.OpenRead(target + ".partial"))
        {
            var layout = Layout(complete);
            if (layout.Start != headerLength) throw new IOException("Unexpected payload header.");
            using var payload = new OffsetStream(complete, layout.Start, layout.Length, false);
            using var zip = new ZipArchive(payload, ZipArchiveMode.Read, true);
            var manifest = Manifest(zip);
            SchoolSetup.SetupRuntimeToolRequirements493.ValidateArchive(zip);
            if (manifest.Count != next.Count || manifest.Any(x => !next.TryGetValue(x.Key, out var value) || value != x.Value))
                throw new IOException("Final manifest differs from packaged files.");
            foreach (var item in manifest)
            {
                using var input = zip.GetEntry(item.Key)!.Open();
                if (Digest(input) != item.Value) throw new IOException("Final archive verification failed: " + item.Key);
            }
        }
        File.Move(target + ".partial", target);
        File.Copy(changes["Tools/SchoolSetup/README_AR.txt"], Path.Combine(destinationFolder, "README_AR.txt"), false);
        var finalHash = DigestFile(target);
        File.WriteAllText(Path.Combine(destinationFolder, "SchoolSetup.sha256"), finalHash + "  SchoolSetup.exe" + Environment.NewLine);
        var proof = new { output = target, sha256 = finalHash, entries = next.Count, releaseNumber, clientVersion = version,
            baseInstaller = originalPath, baseInstallerSha256 = DigestFile(originalPath), prerequisitesRetained = true,
            sqlUnchanged = true, genericClient = true, noInstalledSchoolRead = true, sourceInputs = snapshots,
            completedUtc = DateTime.UtcNow.ToString("O") };
        File.WriteAllText(Path.Combine(Path.GetDirectoryName(destinationFolder)!, "FULL_PACKAGE_BUILD462.json"),
            JsonSerializer.Serialize(proof, new JsonSerializerOptions { WriteIndented = true }));
        Console.WriteLine(JsonSerializer.Serialize(new { proof.output, proof.sha256, proof.entries, proof.releaseNumber, proof.clientVersion }));
    }
    private static string Within(string root, string path)
    {
        var full = Path.GetFullPath(path);
        if (!full.StartsWith(root + Path.DirectorySeparatorChar, StringComparison.OrdinalIgnoreCase))
            throw new IOException("Path is outside the project: " + full);
        for (var cursor = full; cursor != null; cursor = Path.GetDirectoryName(cursor))
            if ((File.Exists(cursor) || Directory.Exists(cursor)) && (File.GetAttributes(cursor) & FileAttributes.ReparsePoint) != 0)
                throw new IOException("Reparse points are not package inputs or outputs.");
        return full;
    }
    private static void ValidateName(string name)
    {
        if (string.IsNullOrWhiteSpace(name) || name.Contains('\\') || name.Contains(':') || name.Split('/').Any(x => x is "" or "." or "..") ||
            name.Split('/').Any(x => x.Equals("SchoolData", StringComparison.OrdinalIgnoreCase)) ||
            System.Text.RegularExpressions.Regex.IsMatch(name, @"(?i)\.(private|pem|pfx|key|db3?|sqlite3?|log)$|school-connection.*\.json$"))
            throw new IOException("Unsafe or school-specific payload path: " + name);
        if (name == "SchoolSetup.exe" || name == "school-release.json" || name.StartsWith("Client/", StringComparison.Ordinal) ||
            name.StartsWith(BackendPrefix, StringComparison.Ordinal) || name.StartsWith(SqlPrefix, StringComparison.Ordinal) ||
            name.StartsWith("Dependencies/", StringComparison.Ordinal) || name.StartsWith("Tools/SchoolSetup/", StringComparison.Ordinal) ||
            name.StartsWith("Tools/SourceDelivery435/", StringComparison.Ordinal) || (name is "DistributionTools/school-bridge-windows-x64.exe" or "DistributionTools/school-bridge-windows-x86.exe") ||
            name == "Deployment/Hybrid435/Initialize-LocalSchool435.ps1") return;
        throw new IOException("Unsupported package component: " + name);
    }
    private static Dictionary<string, string> Published(string folder, string prefix)
    {
        if (!Directory.Exists(folder)) throw new IOException("Publish folder missing: " + folder);
        var files = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
        foreach (var file in Directory.GetFiles(folder, "*", SearchOption.AllDirectories))
        {
            if (new[] { ".pdb", ".tmp" }.Contains(Path.GetExtension(file), StringComparer.OrdinalIgnoreCase)) continue;
            var relative = Path.GetRelativePath(folder, file).Replace('\\', '/');
            if (System.Text.RegularExpressions.Regex.IsMatch(relative, @"(?i)(^|/)(obj|\.git)(/|$)|\.(csproj|sln|cs)$"))
                throw new IOException("Source or build cache in publish: " + relative);
            for (var cursor = file; cursor != null && cursor.StartsWith(folder, StringComparison.OrdinalIgnoreCase); cursor = Path.GetDirectoryName(cursor))
                if ((File.GetAttributes(cursor) & FileAttributes.ReparsePoint) != 0) throw new IOException("Linked publish content.");
            ValidateName(prefix + relative); files.Add(prefix + relative, file);
        }
        return files;
    }
    private static void RequireGenericClient(string file)
    {
        using var stream = File.OpenRead(file); using var pe = new PEReader(stream);
        var metadata = pe.GetMetadataReader();
        foreach (var handle in metadata.ManifestResources)
            if (metadata.GetString(metadata.GetManifestResource(handle).Name).Contains("school-connection.public.json", StringComparison.OrdinalIgnoreCase))
                throw new IOException("Client embeds a school identity; publish with SchoolGenericBuild=true.");
    }
    private static Dictionary<string, string> Manifest(ZipArchive zip)
    {
        if (zip.Entries.Select(x => x.FullName).Distinct(StringComparer.OrdinalIgnoreCase).Count() != zip.Entries.Count)
            throw new IOException("Duplicate archive entries.");
        using var input = (zip.GetEntry("payload-manifest.json") ?? throw new IOException("Missing payload manifest.")).Open();
        var manifest = JsonSerializer.Deserialize<Dictionary<string, string>>(input) ?? throw new IOException("Invalid payload manifest.");
        if (manifest.Count < 100 || manifest.Keys.Distinct(StringComparer.OrdinalIgnoreCase).Count() != manifest.Count || zip.Entries.Count != manifest.Count + 1)
            throw new IOException("Incomplete package or duplicate manifest names.");
        foreach (var item in manifest) { ValidateName(item.Key); if (zip.GetEntry(item.Key) is null || !System.Text.RegularExpressions.Regex.IsMatch(item.Value, "^[a-fA-F0-9]{64}$")) throw new IOException("Missing entry or invalid digest: " + item.Key); }
        return manifest;
    }
    private static (long Start, long Length) Layout(FileStream file)
    {
        if (file.Length < Footer.Length + 8) throw new IOException("Missing appended payload.");
        file.Seek(-Footer.Length, SeekOrigin.End); var marker = new byte[Footer.Length]; file.ReadExactly(marker);
        if (!marker.SequenceEqual(Footer)) throw new IOException("Invalid appended payload marker.");
        file.Seek(-Footer.Length - 8, SeekOrigin.End); var buffer = new byte[8]; file.ReadExactly(buffer);
        var length = BitConverter.ToInt64(buffer); var start = file.Length - Footer.Length - 8 - length;
        if (length <= 0 || start <= 0) throw new IOException("Invalid appended payload length.");
        return (start, length);
    }
    private static string Digest(Stream stream) => Convert.ToHexString(SHA256.HashData(stream)).ToLowerInvariant();
    private static string DigestFile(string file) { using var stream = File.OpenRead(file); return Digest(stream); }
}
