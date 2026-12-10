using System.IO.Compression;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using SchoolSetup;

internal static class Program
{
    private const string Accepted48Hash = "3d64039b73c4bb7f74ceaebf8d60dc5e3f6dafdd924a48cb37a41d9b3307eb5e";
    private static int checks;
    private static int Main(string[] args)
    {
        try
        {
            if (args.Length > 0 && args[0] is "status" or "set" or "serve" or "funnel") return FixtureCli(args);
            if (args.Length == 3 && args[0] == "baseline") { Baseline(args[1], args[2]); return 0; }
            if (args.Length == 2 && args[0] == "contract") { Contract(args[1]); return 0; }
            if (args.Length == 2 && args[0] == "validate-tools") { SetupRuntimeToolRequirements493.ValidateDirectory(args[1]); Console.WriteLine("TOOLS_COMPLETE"); return 0; }
            throw new IOException("TEST_ARGUMENTS_INVALID");
        }
        catch (Exception error) { Console.Error.WriteLine(error.Message); return 1; }
    }
    private static void Check(bool value, string message) { if (!value) throw new IOException(message); checks++; }
    private static string FixtureRoot(string value)
    {
        var root = Path.GetFullPath(value);
        if (!root.Contains(Path.Combine("artifacts", "Update493", "RuntimeHelpers493") + Path.DirectorySeparatorChar, StringComparison.OrdinalIgnoreCase))
            throw new IOException("TEST_OUTPUT_OUTSIDE_OWNED_FIXTURE");
        return root;
    }
    private static int FixtureCli(string[] args)
    {
        // This executable is copied only into the nonce-owned test Program Files tree.
        // It simulates a CLI process; no Tailscale, service or network API is called.
        var root = FixtureRoot(AppContext.BaseDirectory.TrimEnd(Path.DirectorySeparatorChar));
        var statePath = Path.Combine(root, "fixture-state.json");
        if (Environment.GetEnvironmentVariable("RUNTIME_HELPERS493_FAKE_STATE") != statePath)
            throw new IOException("FIXTURE_CLI_NOT_ARMED");
        var state = JsonNode.Parse(File.ReadAllText(statePath))!.AsObject();
        File.AppendAllText(Path.Combine(root, "fixture-commands.jsonl"), JsonSerializer.Serialize(args) + Environment.NewLine);
        if (args.SequenceEqual(new[] { "status", "--json", "--peers=false" })) Console.WriteLine(state.ToJsonString());
        else if (args.Length == 3 && args[0] == "set" && args[1] == "--unattended=true" && args[2].StartsWith("--hostname=sch-", StringComparison.Ordinal))
        {
            state["Self"]!["HostName"] = args[2]["--hostname=".Length..];
            File.WriteAllText(statePath, state.ToJsonString());
        }
        else if (args.SequenceEqual(new[] { "serve", "status", "--json" })) Console.WriteLine(File.ReadAllText(Path.Combine(root, "fixture-serve.json")));
        else if (!(args.Length == 4 && args[0] == "funnel" && args[1] == "--bg" && args[2] == "--https=443" && args[3].StartsWith("http://127.0.0.1:", StringComparison.Ordinal)))
            throw new IOException("UNEXPECTED_FIXTURE_CLI_ARGUMENTS");
        return 0;
    }
    private static void Contract(string destination)
    {
        var root = FixtureRoot(destination);
        if (Directory.Exists(root)) throw new IOException("TEST_CONTRACT_FIXTURE_EXISTS");
        Directory.CreateDirectory(root);
        foreach (var name in SetupRuntimeToolRequirements493.Files)
        {
            var file = Path.Combine(root, name); Directory.CreateDirectory(Path.GetDirectoryName(file)!); File.WriteAllText(file, "fixture");
        }
        SetupRuntimeToolRequirements493.ValidateDirectory(root); checks++;
        foreach (var name in SetupRuntimeToolRequirements493.Files)
        {
            var file = Path.Combine(root, name); File.Delete(file);
            Reject(() => SetupRuntimeToolRequirements493.ValidateDirectory(root), name);
            File.WriteAllBytes(file, Array.Empty<byte>());
            Reject(() => SetupRuntimeToolRequirements493.ValidateDirectory(root), name);
            File.WriteAllText(file, "fixture");
        }
        Archive(null, false); checks++;
        foreach (var name in SetupRuntimeToolRequirements493.Files) { Archive(name, false); Archive(name, true); }
        Console.WriteLine(JsonSerializer.Serialize(new { ok = true, checks, requiredTools = SetupRuntimeToolRequirements493.Files, sourceContract = "SetupRuntimeToolRequirements493.cs" }));
    }
    private static void Archive(string? altered, bool empty)
    {
        using var memory = new MemoryStream();
        using (var zip = new ZipArchive(memory, ZipArchiveMode.Create, true))
            foreach (var name in SetupRuntimeToolRequirements493.Files)
            {
                if (name == altered && !empty) continue;
                using var entry = zip.CreateEntry(name).Open();
                if (name != altered) entry.WriteByte(42);
            }
        memory.Position = 0;
        using var archive = new ZipArchive(memory, ZipArchiveMode.Read);
        if (altered is null) SetupRuntimeToolRequirements493.ValidateArchive(archive);
        else Reject(() => SetupRuntimeToolRequirements493.ValidateArchive(archive), altered);
    }
    private static void Reject(Action action, string name)
    {
        try { action(); }
        catch (IOException error) when (error.Message.Contains("SETUP_RUNTIME_HELPER_MISSING", StringComparison.Ordinal) && error.Message.EndsWith(name, StringComparison.Ordinal)) { checks++; return; }
        throw new IOException("MISSING_OR_EMPTY_TOOL_WAS_NOT_REJECTED: " + name);
    }
    private static void Baseline(string installer, string destination)
    {
        var root = FixtureRoot(destination);
        if (Directory.Exists(root)) throw new IOException("BASELINE_FIXTURE_EXISTS");
        using var source = File.OpenRead(installer);
        Check(Convert.ToHexString(SHA256.HashData(source)).Equals(Accepted48Hash, StringComparison.OrdinalIgnoreCase), "UNEXPECTED_RELEASE48_INSTALLER");
        var footer = Encoding.ASCII.GetBytes("SCHOOLSETUP_PAYLOAD_V1");
        source.Seek(-footer.Length, SeekOrigin.End); var actual = new byte[footer.Length]; source.ReadExactly(actual);
        Check(actual.SequenceEqual(footer), "BASELINE_FOOTER_INVALID");
        source.Seek(-footer.Length - 8, SeekOrigin.End); var bytes = new byte[8]; source.ReadExactly(bytes);
        var length = BitConverter.ToInt64(bytes); var start = source.Length - footer.Length - 8 - length;
        Check(length > 0 && start > 0, "BASELINE_LENGTH_INVALID");
        using var payload = new BoundedStream(source, start, length);
        using var zip = new ZipArchive(payload, ZipArchiveMode.Read, true);
        using var manifestStream = zip.GetEntry("payload-manifest.json")!.Open();
        var manifest = JsonSerializer.Deserialize<Dictionary<string, string>>(manifestStream)!;
        var required = SetupRuntimeToolRequirements493.Files.ToArray();
        var missing = required.Where(name => zip.GetEntry(name) is null).ToArray();
        var expected = new[] { "Tools/SchoolSetup/vpn-route450.cjs", "Tools/SchoolSetup/public-route469.cjs", "Tools/SchoolSetup/public-dns469.cjs", "Tools/SchoolSetup/funnel469.cjs", "Tools/SourceDelivery435/Configure-SchoolFunnel469.ps1" };
        Check(missing.Order().SequenceEqual(expected.Order()), "BASELINE_MISSING_TOOLS_CHANGED");
        Check(expected.All(name => !manifest.ContainsKey(name)), "BASELINE_MANIFEST_UNEXPECTEDLY_HAS_TOOLS");
        Reject(() => SetupRuntimeToolRequirements493.ValidateArchive(zip), missing[0]);
        Directory.CreateDirectory(root);
        var extracted = new SortedDictionary<string, string>(StringComparer.Ordinal);
        foreach (var name in required.Concat(new[] { "Dependencies/Node/node.exe", "school-release.json" }))
        {
            var entry = zip.GetEntry(name); if (entry is null) continue;
            var target = Path.Combine(root, name); Directory.CreateDirectory(Path.GetDirectoryName(target)!);
            using (var input = entry.Open()) using (var output = new FileStream(target, FileMode.CreateNew)) input.CopyTo(output);
            using var check = File.OpenRead(target); var digest = Convert.ToHexString(SHA256.HashData(check)).ToLowerInvariant();
            Check(manifest.TryGetValue(name, out var accepted) && digest == accepted, "BASELINE_EXTRACT_DIGEST_MISMATCH: " + name);
            extracted.Add(name, digest);
        }
        var report = new { ok = true, checks, capturedUtc = DateTime.UtcNow.ToString("O"), baselineInstaller = installer, sha256 = Accepted48Hash, root, missing, extracted, requiredTools = required };
        File.WriteAllText(Path.Combine(root, "BASELINE48_TOOLS493.json"), JsonSerializer.Serialize(report, new JsonSerializerOptions { WriteIndented = true }));
        Console.WriteLine(JsonSerializer.Serialize(report));
    }
}

internal sealed class BoundedStream(FileStream source, long start, long length) : Stream
{
    private long position;
    public override bool CanRead => true;
    public override bool CanSeek => true;
    public override bool CanWrite => false;
    public override long Length => length;
    public override long Position { get => position; set => Seek(value, SeekOrigin.Begin); }
    public override int Read(byte[] buffer, int offset, int count) { source.Position = start + position; var read = source.Read(buffer, offset, (int)Math.Min(count, length - position)); position += read; return read; }
    public override int Read(Span<byte> buffer) { source.Position = start + position; var read = source.Read(buffer[..(int)Math.Min(buffer.Length, length - position)]); position += read; return read; }
    public override long Seek(long offset, SeekOrigin origin) { var next = origin switch { SeekOrigin.Begin => offset, SeekOrigin.Current => position + offset, _ => length + offset }; if (next < 0 || next > length) throw new IOException("BASELINE_SEEK_OUTSIDE_PAYLOAD"); return position = next; }
    public override void Flush() { }
    public override void SetLength(long value) => throw new NotSupportedException();
    public override void Write(byte[] buffer, int offset, int count) => throw new NotSupportedException();
}
