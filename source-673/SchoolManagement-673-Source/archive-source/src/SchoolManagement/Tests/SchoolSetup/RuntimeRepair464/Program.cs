using System.IO.Compression;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using SchoolSetup;

if (args.Length != 3) throw new ArgumentException("fixture-FD18 negative-full-installer report-directory");
var projectRoot = Path.GetFullPath(Directory.GetCurrentDirectory());
if (!File.Exists(Path.Combine(projectRoot, "SchoolManagement.Mobile.csproj"))) throw new IOException("Run from the project root.");
var artifactRoot = Path.Combine(projectRoot, "artifacts") + Path.DirectorySeparatorChar;
var fixture = Path.GetFullPath(args[0]);
var negativeInstaller = Path.GetFullPath(args[1]);
var reports = Path.GetFullPath(args[2]);
if (!fixture.StartsWith(Path.Combine(projectRoot, "artifacts", "RuntimeRepair464") + Path.DirectorySeparatorChar, StringComparison.OrdinalIgnoreCase) ||
    !reports.StartsWith(artifactRoot, StringComparison.OrdinalIgnoreCase))
    throw new IOException("Use an isolated RuntimeRepair464 fixture and artifact report directory.");
if (!File.Exists(negativeInstaller) || !Directory.Exists(fixture)) throw new IOException("Required supplied fixture/installer is missing.");
Directory.CreateDirectory(reports);
var reportPath = Path.Combine(reports, "NEGATIVE_FD_INCOMING_PRESTOP464.json");
if (File.Exists(reportPath)) throw new IOException("Report exists; choose a new report directory.");
var checks = new List<object>();
var spy = new LifecycleSpy();
var success = false;
Exception? failure = null;
string? runtimeRejection = null;
string? legacyRuntimeRejection = null;
Dictionary<string,string>? protectedBefore = null, protectedAfter = null;
Dictionary<string,string>? backupsBefore = null, backupsAfter = null;
string? manifestBefore = null, manifestAfter = null, releaseBefore = null, releaseAfter = null;
var backupDirectory = Path.Combine(fixture, "UpdateBackups");
var backupsExistedBefore = Directory.Exists(backupDirectory);
var incomingEntryCount = 0;

void Check(bool condition, string name)
{
    checks.Add(new { name, ok = condition });
    Console.WriteLine((condition ? "PASS " : "FAIL ") + name);
    if (!condition) throw new Exception(name);
}
string Hash(string path)
{
    using var input = File.OpenRead(path);
    return Convert.ToHexString(SHA256.HashData(input)).ToLowerInvariant();
}
Dictionary<string,string> Snapshot(string directory)
{
    if (!Directory.Exists(directory)) return new Dictionary<string,string>(StringComparer.Ordinal);
    return Directory.GetFiles(directory, "*", SearchOption.AllDirectories)
        .OrderBy(p => p, StringComparer.Ordinal)
        .ToDictionary(p => Path.GetRelativePath(directory, p).Replace('\\','/'), Hash, StringComparer.Ordinal);
}
bool Same(Dictionary<string,string> a, Dictionary<string,string> b) =>
    a.Count == b.Count && a.All(pair => b.TryGetValue(pair.Key, out var hash) && hash == pair.Value);
bool NoPending() => new[] { "application-update.pending", "setup-tools-update.pending", "installation.incomplete" }
    .All(name => !File.Exists(Path.Combine(fixture, name)));
Dictionary<string,string> Protected(Dictionary<string,string> managed)
{
    return Directory.GetFiles(fixture, "*", SearchOption.AllDirectories)
        .Select(p => new { File = p, Relative = Path.GetRelativePath(fixture, p).Replace('\\','/') })
        .Where(p => !managed.ContainsKey(p.Relative) && p.Relative != "payload-manifest.json" &&
                    !p.Relative.StartsWith("UpdateBackups/", StringComparison.OrdinalIgnoreCase))
        .OrderBy(p => p.Relative, StringComparer.Ordinal)
        .ToDictionary(p => p.Relative, p => Hash(p.File), StringComparer.Ordinal);
}

try
{
    Package.Verify(fixture);
    Check(true, "Legacy FD18 target passes integrity verification");
    using (var release = JsonDocument.Parse(File.ReadAllBytes(Path.Combine(fixture, "school-release.json"))))
        Check(new[] { "Client", "Sync", "Setup" }.All(k => release.RootElement.GetProperty("Components").GetProperty(k).GetProperty("Number").GetInt64() == 18),
            "Supplied target is component release18");
    try { Package.VerifyCompletePackage(fixture); }
    catch (IOException error) { legacyRuntimeRejection = error.ToString(); }
    Check(legacyRuntimeRejection?.Contains("self-contained", StringComparison.OrdinalIgnoreCase) == true,
        "Complete runtime verification rejects the old FD target specifically for runtime completeness");

    var managed = JsonSerializer.Deserialize<Dictionary<string,string>>(File.ReadAllText(Path.Combine(fixture,"payload-manifest.json"))) ??
        throw new IOException("Legacy manifest is invalid.");
    manifestBefore = Hash(Path.Combine(fixture,"payload-manifest.json"));
    releaseBefore = Hash(Path.Combine(fixture,"school-release.json"));
    protectedBefore = Protected(managed);
    backupsBefore = Snapshot(backupDirectory);
    Check(protectedBefore.Count == 19, "Exactly19 supplied unmanaged synthetic files are protected");
    Check(NoPending(), "Fixture has no previous pending/incomplete marker");

    using var payload = AppendedPayload.Open(negativeInstaller);
    using (var zip = new ZipArchive(payload, ZipArchiveMode.Read, true))
    {
        using var manifestStream = zip.GetEntry("payload-manifest.json")?.Open() ?? throw new IOException("Incoming manifest is missing.");
        var incoming = JsonSerializer.Deserialize<Dictionary<string,string>>(manifestStream) ?? throw new IOException("Incoming manifest invalid.");
        incomingEntryCount = incoming.Count;
        Check(incoming.Count >= 100 && zip.Entries.Count == incoming.Count + 1 &&
              zip.Entries.Select(e => e.FullName).Distinct(StringComparer.OrdinalIgnoreCase).Count() == zip.Entries.Count,
            "Incoming full payload has a complete nonduplicate entry manifest");
        foreach (var item in incoming)
        {
            using var entryStream = zip.GetEntry(item.Key)?.Open() ?? throw new IOException("Missing declared incoming entry: " + item.Key);
            if (!Convert.ToHexString(SHA256.HashData(entryStream)).Equals(item.Value, StringComparison.OrdinalIgnoreCase))
                throw new IOException("Incoming digest mismatch: " + item.Key);
        }
        Check(true, "Every incoming payload digest matches its manifest");
        const string backendPrefix = "artifacts/Build435/Runtime/Backend/";
        Check(zip.GetEntry(backendPrefix + "coreclr.dll") == null, "Supplied negative full package actually lacks backend coreclr");
        using var runtimeStream = zip.GetEntry(backendPrefix + "SchoolManagement.SyncApi.runtimeconfig.json")?.Open() ??
            throw new IOException("Negative runtimeconfig missing.");
        using var runtime = JsonDocument.Parse(runtimeStream);
        var options = runtime.RootElement.GetProperty("runtimeOptions");
        Check(options.TryGetProperty("framework", out _) || options.TryGetProperty("frameworks", out _),
            "Supplied negative package declares framework-dependent deployment");
    }
    payload.Position = 0;
    try
    {
        Package.UpdateApplication(fixture, UpdateScope.All, testLifecycle: spy, testPayload: payload, requireCompleteRuntime: true);
    }
    catch (IOException error) { runtimeRejection = error.ToString(); }

    Check(runtimeRejection?.Contains("self-contained", StringComparison.OrdinalIgnoreCase) == true,
        "Incoming incomplete runtime rejected with IOException before semantic version logic");
    Check(spy.CheckCalls == 0 && spy.StopCalls == 0 && spy.StartCalls == 0 && spy.WasRunningReads == 0,
        "Lifecycle Check/Stop/StartAndCheck/WasRunning all remain zero");
    Check(NoPending(), "No pending/incomplete update marker was created");
    backupsAfter = Snapshot(backupDirectory);
    Check(Directory.Exists(backupDirectory) == backupsExistedBefore && Same(backupsBefore, backupsAfter),
        "No new UpdateBackups directory or backup content");
    manifestAfter = Hash(Path.Combine(fixture,"payload-manifest.json"));
    releaseAfter = Hash(Path.Combine(fixture,"school-release.json"));
    Check(manifestAfter == manifestBefore, "Installed manifest remains byte-identical");
    Check(releaseAfter == releaseBefore, "Release metadata remains byte-identical and does not advance");
    protectedAfter = Protected(managed);
    Check(Same(protectedBefore, protectedAfter) && protectedAfter.Count == 19,
        "All19 protected files remain byte-identical with no extra files");
    Package.Verify(fixture);
    Check(true, "Legacy installation integrity still valid after rejection");
    success = true;
}
catch (Exception error) { failure = error; }
finally
{
    var result = new {
        ok = success, checks = checks.Count, results = checks,
        fixture, negativeInstaller, negativeInstallerSha256 = Hash(negativeInstaller), incomingEntryCount,
        productionTouched = false, fixtureCopiedByThisTest = false, actualScm = false,
        lifecycle = new { spy.CheckCalls, spy.StopCalls, spy.StartCalls, spy.WasRunningReads },
        runtimeRejection, legacyRuntimeRejection,
        manifestBefore, manifestAfter, releaseBefore, releaseAfter,
        protectedBefore, protectedAfter, backupsBefore, backupsAfter,
        error = failure?.ToString(), finishedUtc = DateTime.UtcNow.ToString("O")
    };
    File.WriteAllText(reportPath, JsonSerializer.Serialize(result, new JsonSerializerOptions { WriteIndented = true }));
    Console.WriteLine(JsonSerializer.Serialize(new { ok = success, checks = checks.Count, reportPath }));
}
if (failure != null) throw failure;

sealed class LifecycleSpy : IUpdateLifecycle
{
    public int CheckCalls, StopCalls, StartCalls, WasRunningReads;
    public bool WasRunning { get { WasRunningReads++; return false; } }
    public void Check() => CheckCalls++;
    public void Stop() => StopCalls++;
    public void StartAndCheck() => StartCalls++;
}

sealed class AppendedPayload : Stream
{
    private readonly FileStream file;
    private readonly long start, length;
    private long position;
    private AppendedPayload(FileStream file, long start, long length) { this.file = file; this.start = start; this.length = length; }
    public static AppendedPayload Open(string path)
    {
        var file = File.OpenRead(path);
        try
        {
            var footer = Encoding.ASCII.GetBytes("SCHOOLSETUP_PAYLOAD_V1");
            if (file.Length <= footer.Length + 8) throw new IOException("Full installer footer missing.");
            file.Seek(-footer.Length, SeekOrigin.End);
            var marker = new byte[footer.Length]; file.ReadExactly(marker);
            if (!marker.SequenceEqual(footer)) throw new IOException("Installer footer mismatch.");
            file.Seek(-footer.Length - 8, SeekOrigin.End);
            var size = new byte[8]; file.ReadExactly(size);
            var length = BitConverter.ToInt64(size);
            var start = file.Length - footer.Length - 8 - length;
            if (length <= 0 || start <= 0) throw new IOException("Invalid bounded payload length.");
            return new AppendedPayload(file, start, length);
        }
        catch { file.Dispose(); throw; }
    }
    public override bool CanRead => true;
    public override bool CanSeek => true;
    public override bool CanWrite => false;
    public override long Length => length;
    public override long Position { get => position; set => Seek(value, SeekOrigin.Begin); }
    public override int Read(byte[] buffer, int offset, int count)
    {
        if (count < 0) throw new ArgumentOutOfRangeException(nameof(count));
        file.Position = start + position;
        var read = file.Read(buffer, offset, (int)Math.Min(count, length - position));
        position += read; return read;
    }
    public override int Read(Span<byte> buffer)
    {
        file.Position = start + position;
        var read = file.Read(buffer[..(int)Math.Min(buffer.Length, length - position)]);
        position += read; return read;
    }
    public override long Seek(long offset, SeekOrigin origin)
    {
        var next = origin switch { SeekOrigin.Begin => offset, SeekOrigin.Current => position + offset, SeekOrigin.End => length + offset, _ => throw new ArgumentOutOfRangeException(nameof(origin)) };
        if (next < 0 || next > length) throw new IOException("Payload seek outside bounds.");
        return position = next;
    }
    public override void Flush() { }
    public override void SetLength(long value) => throw new NotSupportedException();
    public override void Write(byte[] buffer, int offset, int count) => throw new NotSupportedException();
    protected override void Dispose(bool disposing) { if (disposing) file.Dispose(); base.Dispose(disposing); }
}
