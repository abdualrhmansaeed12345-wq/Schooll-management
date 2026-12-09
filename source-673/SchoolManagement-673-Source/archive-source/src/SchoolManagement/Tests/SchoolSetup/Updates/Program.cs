using System.IO.Compression;
using System.Security.Cryptography;
using System.Text.Json;
using SchoolSetup;

var repo = Path.GetFullPath(args[0]);
var output = args.Length > 2 ? Path.GetFullPath(args[2]) : Path.Combine(repo, "artifacts", "SchoolSetup", "Release1");
var client = args.Length > 1 ? Path.GetFullPath(args[1]) : Path.Combine(repo, "artifacts", "Build435", "SchoolSetup-Release1-Windows", "Windows", "SchoolManagement.Mobile.dll");
if (!output.StartsWith(Path.Combine(repo, "artifacts") + Path.DirectorySeparatorChar, StringComparison.OrdinalIgnoreCase) ||
    !client.StartsWith(Path.Combine(repo, "artifacts") + Path.DirectorySeparatorChar, StringComparison.OrdinalIgnoreCase))
    throw new IOException("Use isolated artifact outputs and a published client assembly.");
var area = Path.Combine(output, "UpdateTests-" + Guid.NewGuid().ToString("N"));
Directory.CreateDirectory(area);
int passed = 0;
void Check(bool condition, string name) { if (!condition) throw new Exception(name); passed++; Console.WriteLine("PASS " + name); }
void Reject(Action action, string name) { try { action(); } catch (IOException) { Check(true, name); return; } throw new Exception("Expected rejection: " + name); }
string Hash(byte[] bytes) => Convert.ToHexString(SHA256.HashData(bytes)).ToLowerInvariant();
Dictionary<string, byte[]> baseline = new();
baseline["Client/SchoolManagement.Mobile.dll"] = File.ReadAllBytes(client);
baseline["Client/version.txt"] = "old client"u8.ToArray();
baseline["artifacts/Build435/Runtime/Backend/version.txt"] = "old server"u8.ToArray();
baseline["SchoolSetup.exe"] = "synthetic setup placeholder"u8.ToArray();
baseline["ServerV2/SchoolManagement.SyncApi/Sql/001.sql"] = "unchanged schema"u8.ToArray();
baseline["Dependencies/PostgreSQL/bin/version.txt"] = "unchanged database engine"u8.ToArray();
for (int i = 0; i < 100; i++) baseline[$"Client/lib/{i}.txt"] = System.Text.Encoding.UTF8.GetBytes("unchanged library " + i);
Dictionary<string, string> Manifest(Dictionary<string, byte[]> files) => files.ToDictionary(k => k.Key, v => Hash(v.Value));
void Write(string root, string relative, byte[] bytes) { var file = Path.Combine(root, relative); Directory.CreateDirectory(Path.GetDirectoryName(file)!); File.WriteAllBytes(file, bytes); }
string Fixture()
{
    var path = Path.Combine(area, Guid.NewGuid().ToString("N")); Directory.CreateDirectory(path);
    foreach (var pair in baseline) Write(path, pair.Key, pair.Value);
    Write(path, "payload-manifest.json", JsonSerializer.SerializeToUtf8Bytes(Manifest(baseline)));
    Write(path, "Client/SchoolData/school.db3", "synthetic school data: preserve"u8.ToArray());
    Write(path, "artifacts/LocalHost435/SCH-QATESTX/bridge/server-key.pem", "synthetic identity: preserve"u8.ToArray());
    return path;
}
MemoryStream Payload(long number, Action<Dictionary<string, byte[]>>? edit = null, bool corrupt = false)
{
    var files = baseline.ToDictionary(k => k.Key, v => v.Value);
    files["Client/version.txt"] = System.Text.Encoding.UTF8.GetBytes("client release " + number);
    files["artifacts/Build435/Runtime/Backend/version.txt"] = System.Text.Encoding.UTF8.GetBytes("server release " + number);
    files["Client/new.txt"] = "new managed file"u8.ToArray(); files.Remove("Client/lib/0.txt");
    files[Package.ReleaseFile] = JsonSerializer.SerializeToUtf8Bytes(new SchoolRelease(1, 1, new() { ["Client"] = new(number, "client" + number), ["Sync"] = new(number, "sync" + number), ["Setup"] = new(number, "setup" + number) }));
    edit?.Invoke(files);
    var manifest = Manifest(files); if (corrupt) files["Client/version.txt"] = "tampered"u8.ToArray();
    var stream = new MemoryStream();
    using (var archive = new ZipArchive(stream, ZipArchiveMode.Create, true))
    {
        foreach (var pair in files) { using var output = archive.CreateEntry(pair.Key).Open(); output.Write(pair.Value); }
        using var outputManifest = archive.CreateEntry("payload-manifest.json").Open(); outputManifest.Write(JsonSerializer.SerializeToUtf8Bytes(manifest));
    }
    stream.Position = 0; return stream;
}
string Data(string root, string path) => File.ReadAllText(Path.Combine(root, path));
var legacy = Fixture();
using (var wrongArchitecture = Payload(1, files => {
    var info = JsonSerializer.Deserialize<SchoolRelease>(files[Package.ReleaseFile])!;
    files[Package.ReleaseFile] = JsonSerializer.SerializeToUtf8Bytes(info with { Architecture = "x86" });
}))
    Reject(() => Package.UpdateApplication(legacy, UpdateScope.All, testLifecycle: new Lifecycle(), testPayload: wrongArchitecture),
        "Legacy x64 installation refuses an x86 package");
Check(Data(legacy, "Client/version.txt") == "old client" && !Directory.Exists(Path.Combine(legacy, "UpdateBackups")),
    "Architecture mismatch detected before staging or replacing files");
var f = Fixture(); var lifecycle = new Lifecycle();
Package.UpdateApplication(f, UpdateScope.All, testLifecycle: lifecycle, testPayload: Payload(1));
Check(Package.InstalledReleaseForDisplay(f)?.Components["Client"].Number == 1, "Wizard displays verified installed component version");
Check(Data(f, "Client/version.txt") == "client release 1" && Data(f, "artifacts/Build435/Runtime/Backend/version.txt") == "server release 1", "All updates client and sync together");
Check(Data(f, "Client/SchoolData/school.db3") == "synthetic school data: preserve" && Data(f, "artifacts/LocalHost435/SCH-QATESTX/bridge/server-key.pem") == "synthetic identity: preserve", "School data and private identity remain unchanged");
Check(!File.Exists(Path.Combine(f, "Client/lib/0.txt")) && File.Exists(Path.Combine(f, "Client/new.txt")), "Only managed obsolete files removed; new files installed");
var count = Directory.GetDirectories(Path.Combine(f, "UpdateBackups")).Length;
Package.UpdateApplication(f, UpdateScope.All, testLifecycle: new Lifecycle(), testPayload: Payload(1));
Check(Directory.GetDirectories(Path.Combine(f, "UpdateBackups")).Length == count, "Repeated release is idempotent");
Package.UpdateApplication(f, UpdateScope.All, testLifecycle: new Lifecycle(), testPayload: Payload(2));
Reject(() => Package.UpdateApplication(f, UpdateScope.All, testLifecycle: new Lifecycle(), testPayload: Payload(1)), "Older release rejected");
Reject(() => Package.UpdateApplication(f, UpdateScope.All, testLifecycle: new Lifecycle(), testPayload: Payload(2, files => files["Client/version.txt"] = "different same release"u8.ToArray())), "Changed contents with same release number rejected");
f = Fixture();
Package.UpdateApplication(f, UpdateScope.Client, testLifecycle: new Lifecycle(), testPayload: Payload(1));
Check(Data(f, "Client/version.txt") == "client release 1" && Data(f, "artifacts/Build435/Runtime/Backend/version.txt") == "old server", "Client-only update preserves legacy sync");
Package.UpdateApplication(f, UpdateScope.Sync, testLifecycle: new Lifecycle(), testPayload: Payload(2));
Check(Data(f, "Client/version.txt") == "client release 1" && Data(f, "artifacts/Build435/Runtime/Backend/version.txt") == "server release 2", "Sync-only update preserves independently versioned client");
f = Fixture();
Reject(() => Package.UpdateApplication(f, UpdateScope.All, testLifecycle: new Lifecycle(), testPayload: Payload(1, corrupt: true)), "Damaged update rejected before replacement");
Check(Data(f, "Client/version.txt") == "old client" && !File.Exists(Path.Combine(f, Package.UpdateMarker)), "Corrupt package leaves active installation untouched");
Reject(() => Package.UpdateApplication(f, UpdateScope.All, testLifecycle: new Lifecycle(), testPayload: Payload(1, files => files["Client/SchoolData/school.db3"] = "bad"u8.ToArray())), "Customer data paths prohibited in update manifests");
Reject(() => Package.UpdateApplication(f, UpdateScope.All, testLifecycle: new Lifecycle(), testPayload: Payload(1, files => files["ServerV2/SchoolManagement.SyncApi/Sql/001.sql"] = "changed schema"u8.ToArray())), "Schema changes require an explicit migration path");
Reject(() => Package.UpdateApplication(f, UpdateScope.All, testLifecycle: new Lifecycle(), testPayload: Payload(1, files => files["Dependencies/PostgreSQL/bin/version.txt"] = "new engine"u8.ToArray())), "Database runtime cannot be silently replaced");
Reject(() => Package.UpdateApplication(f, UpdateScope.All, testLifecycle: new Lifecycle { FailCheck = true }, testPayload: Payload(1)), "Open application or wrong service detected before replacement");
f = Fixture();
Reject(() => Package.UpdateApplication(f, UpdateScope.All, testLifecycle: new Lifecycle { FailHealthOnce = true }, testPayload: Payload(1)), "Health failure triggers rollback");
Check(Data(f, "Client/version.txt") == "old client" && Data(f, "artifacts/Build435/Runtime/Backend/version.txt") == "old server" && !File.Exists(Path.Combine(f, "Client/new.txt")) && File.Exists(Path.Combine(f, "Client/lib/0.txt")), "Rollback restores files and removes only newly installed files");
Check(!File.Exists(Path.Combine(f, Package.UpdateMarker)), "Successful rollback unblocks launcher");
f = Fixture();
Reject(() => Package.UpdateApplication(f, UpdateScope.All, testLifecycle: new Lifecycle { FailHealthOnce = true, FailRecoveryStop = true }, testPayload: Payload(1)), "Interrupted recovery retains journal");
Reject(() => ClientLauncher.Check(f), "Launcher blocks a mixed interrupted installation");
File.WriteAllText(Path.Combine(f, Package.ReleaseFile), "{\"Format\":");
Check(Package.InstalledReleaseForDisplay(f) == null, "Truncated release metadata cannot prevent opening recovery");
Package.RecoverApplication(f, testLifecycle: new Lifecycle());
Check(Data(f, "Client/version.txt") == "old client" && !File.Exists(Path.Combine(f, Package.UpdateMarker)), "Next-run recovery restores interrupted update");
ClientLauncher.Check(f); Check(true, "Recovered installation can be launched");
Check(Package.InstalledReleaseForDisplay(f) == null, "Recovered legacy installation remains displayable without metadata");
var state = new SetupInput("SCH-QATESTX", "192.168.56.1", "Sync");
Check(SetupInput.Parse(state.Elevation("SchoolSetup.exe", ".").ArgumentList.ToArray()) == state, "Selected update scope survives UAC");
File.WriteAllText(Path.Combine(area, "RESULT.json"), JsonSerializer.Serialize(new { passed, actualScm = false, actualFileTransactions = true }));
Console.WriteLine($"{passed} checks passed. {area}");

sealed class Lifecycle : IUpdateLifecycle
{
    public bool WasRunning => true;
    public bool FailCheck, FailHealthOnce, FailRecoveryStop;
    private int stops;
    public void Check() { if (FailCheck) throw new IOException("Application is open"); }
    public void Stop() { if (++stops > 1 && FailRecoveryStop) throw new IOException("Simulated interruption during recovery"); }
    public void StartAndCheck() { if (FailHealthOnce) { FailHealthOnce = false; throw new IOException("Synthetic health failure"); } }
}
