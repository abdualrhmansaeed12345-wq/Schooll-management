using System.IO.Compression;
using System.Security.Cryptography;
using System.Text.Json;
using System.Text;
using System.Text.Json.Nodes;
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
// A package update must distinguish a successful pending start from restoring
// the previous, already-running version after failure. No real SCM is used.
f = Fixture();
var deferred = new DeferredLifecycle(f);
Package.UpdateApplication(f, UpdateScope.All, testLifecycle: deferred, testPayload: Payload(3));
Check(deferred.Pending && !deferred.Running && deferred.StartMode == "demand" && deferred.Restores == 0, "Unapproved update commits new files while service remains manual and stopped");
var journal = Directory.GetFiles(Path.Combine(f, "UpdateBackups"), "transaction.json", SearchOption.AllDirectories).Single();
using (var transaction = JsonDocument.Parse(File.ReadAllText(journal))) Check(transaction.RootElement.GetProperty("originalServiceStartMode").GetString() == "delayed-auto", "Original delayed automatic start mode is journaled before service stop");
Check(!File.Exists(Path.Combine(f, Package.UpdateMarker)) && Data(f, "Client/version.txt") == "client release 3", "Pending approval is a completed file transaction, without pretending service readiness");
f = Fixture(); deferred = new DeferredLifecycle(f) { FailPending = true };
Reject(() => Package.UpdateApplication(f, UpdateScope.All, testLifecycle: deferred, testPayload: Payload(3)), "Pending-start failure invokes rollback path");
Check(deferred.Restores == 1 && deferred.Running && deferred.StartMode == "delayed-auto" && Data(f, "Client/version.txt") == "old client", "Rollback restores old files before restoring previous running state and start mode");
f = Fixture(); deferred = new DeferredLifecycle(f) { FailPending = true, FailRecoveryStop = true };
Reject(() => Package.UpdateApplication(f, UpdateScope.All, testLifecycle: deferred, testPayload: Payload(3)), "Interrupted pending update keeps recovery journal");
journal = Path.Combine(File.ReadAllText(Path.Combine(f, Package.UpdateMarker)), "transaction.json");
var transactionNode = JsonNode.Parse(File.ReadAllText(journal))!.AsObject();
transactionNode["originalServiceStartMode"] = "unsafe-service-mode";
File.WriteAllText(journal, transactionNode.ToJsonString());
var recovery = new DeferredLifecycle(f);
Reject(() => Package.RecoverApplication(f, testLifecycle: recovery), "Invalid recovery service mode is rejected before service or file mutations");
Check(recovery.Stops == 0 && Data(f, "Client/version.txt") == "client release 3", "Rejected recovery does not stop service or replace candidate files");
transactionNode["originalServiceStartMode"] = "delayed-auto"; File.WriteAllText(journal, transactionNode.ToJsonString());
Package.RecoverApplication(f, testLifecycle: recovery);
Check(recovery.Restores == 1 && recovery.StartMode == "delayed-auto" && recovery.Running && Data(f, "Client/version.txt") == "old client", "Crash recovery restores prior runtime and startup mode from compatible journal");
f = Fixture(); deferred = new DeferredLifecycle(f) { FailPending = true, FailRecoveryStop = true };
Reject(() => Package.UpdateApplication(f, UpdateScope.All, testLifecycle: deferred, testPayload: Payload(3)), "Prepare an older transaction format for compatibility check");
journal = Path.Combine(File.ReadAllText(Path.Combine(f, Package.UpdateMarker)), "transaction.json");
transactionNode = JsonNode.Parse(File.ReadAllText(journal))!.AsObject(); transactionNode.Remove("originalServiceStartMode"); File.WriteAllText(journal, transactionNode.ToJsonString());
Package.RecoverApplication(f, testLifecycle: new Lifecycle());
Check(Data(f, "Client/version.txt") == "old client" && !File.Exists(Path.Combine(f, Package.UpdateMarker)), "Older recovery journals without startup mode remain supported");

// Parse and path-check the actual elevated helper input, without invoking any
// elevation, machine grant, service, account lookup or production data access.
void RejectInput(Action action, string name)
{
    try { action(); }
    catch (Exception error) when (error is IOException or InvalidDataException or ArgumentException or InvalidOperationException or JsonException) { Check(true, name); return; }
    throw new Exception("Expected input rejection: " + name);
}
var requestId = Guid.NewGuid().ToString("N");
var requestPath = Path.Combine(area, "Client", "SchoolData", "Approval481", requestId + ".request.json");
var resultPath = Path.Combine(Path.GetDirectoryName(requestPath)!, requestId + ".result.json");
byte[] RequestBytes(string operation = "prepare", string request = "", string code = "")
    => JsonSerializer.SerializeToUtf8Bytes(new { version = 1, requestId, operation, schoolId = "SCH-QATESTX", bundleRequest = request, bundleCode = code });
ApplicationApproval481.Job Parse(byte[] bytes) => ApplicationApproval481.ReadJob(new MemoryStream(bytes), requestPath, resultPath);
var requestBytes = RequestBytes(); var parsed = Parse(requestBytes);
Check(parsed.RequestId == requestId && parsed.RequestSha256 == Hash(requestBytes) && parsed.Operation == "prepare", "Helper parses exact request and binds receipt to original raw bytes");
var withBom = Encoding.UTF8.GetPreamble().Concat(requestBytes).ToArray();
Check(Parse(withBom).RequestSha256 == Hash(withBom), "Helper accepts one UTF-8 BOM while hashing the original request");
RejectInput(() => Parse(Encoding.UTF8.GetPreamble().Concat(withBom).ToArray()), "Helper rejects repeated UTF-8 BOMs");
RejectInput(() => Parse(new byte[] { (byte)'{', 0xff, (byte)'}' }), "Helper rejects invalid UTF-8");
var requestText = Encoding.UTF8.GetString(requestBytes);
RejectInput(() => Parse(Encoding.UTF8.GetBytes(requestText.Replace("\"version\":1", "\"version\":1,\"version\":1"))), "Helper rejects duplicate request fields");
RejectInput(() => Parse(Encoding.UTF8.GetBytes(requestText[..^1] + ",\"root\":\"C:\\\\Other\"}")), "Helper rejects a caller-supplied destination or extra field");
RejectInput(() => Parse(Encoding.UTF8.GetBytes(requestText.Replace("\"version\":1", "\"version\":2"))), "Helper rejects unsupported request versions");
RejectInput(() => Parse(Encoding.UTF8.GetBytes(requestText.Replace(requestId, Guid.NewGuid().ToString("N")))), "Helper rejects a request ID different from its filename");
RejectInput(() => Parse(RequestBytes("start-anything")), "Helper rejects unknown operations");
RejectInput(() => Parse(RequestBytes("prepare", "SAPP481.extra", "")), "Prepare cannot smuggle an application grant");
RejectInput(() => Parse(RequestBytes("apply")), "Apply requires both bundle request and grant");
RejectInput(() => Parse(new byte[ApplicationApproval481.MaximumRequestBytes + 1]), "Helper rejects oversized input before JSON parsing");
var acceptedPaths = ApplicationApproval481.JobPaths(area, requestPath);
Check(acceptedPaths.Request == requestPath && acceptedPaths.Result == resultPath, "Helper accepts only the fixed per-installation legacy job folder");
var userPath = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "SchoolManagement", "ApplicationApproval481", ApplicationApproval481.InstallationJobKey(area), requestId + ".request.json");
Check(ApplicationApproval481.JobPaths(area, userPath).Request == userPath, "Protected installations can use the exact same-user per-installation job folder");
Check(ApplicationApproval481.InstallationJobKey(area + Path.DirectorySeparatorChar) == ApplicationApproval481.InstallationJobKey(area.ToUpperInvariant()), "User job folder key is stable across path casing and trailing separators");
RejectInput(() => ApplicationApproval481.JobPaths(area, Path.Combine(area, requestId + ".request.json")), "Helper rejects jobs outside its two fixed folders");
RejectInput(() => ApplicationApproval481.JobPaths(area, requestId + ".request.json"), "Helper rejects relative job paths");
RejectInput(() => ApplicationApproval481.JobPaths(area, userPath.Replace(ApplicationApproval481.InstallationJobKey(area), new string('a', 64))), "Helper rejects a different installation's user job folder");
RejectInput(() => ApplicationApproval481.JobPaths(area, requestPath + ":stream"), "Helper rejects alternate data stream job paths");
RejectInput(() => ApplicationApproval481.JobPaths(area, requestPath.Replace(requestId, requestId.ToUpperInvariant())), "Helper requires canonical lowercase GUID job filenames");

File.WriteAllText(Path.Combine(area, "RESULT.json"), JsonSerializer.Serialize(new { passed, actualScm = false, actualFileTransactions = true, helperInputValidation = true, productionData = false }));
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

sealed class DeferredLifecycle(string root) : IUpdateLifecycle
{
    public bool WasRunning => true;
    public string? OriginalServiceStartMode => "delayed-auto";
    public string StartMode = "delayed-auto";
    public bool Running = true, Pending, FailPending, FailRecoveryStop;
    public int Stops, Restores;
    public void Check() { }
    public void Stop()
    {
        if (++Stops > 1 && FailRecoveryStop) throw new IOException("Synthetic interruption during rollback stop");
        var journal = Directory.GetFiles(Path.Combine(root, "UpdateBackups"), "transaction.json", SearchOption.AllDirectories).Single();
        using var document = JsonDocument.Parse(File.ReadAllText(journal));
        var backup = Path.Combine(Path.GetDirectoryName(journal)!, "original", "Client", "version.txt");
        if (File.ReadAllText(backup) != "old client") throw new IOException("Service stop preceded verified original backup");
        Running = false;
    }
    public void StartAndCheck()
    {
        if (File.ReadAllText(Path.Combine(root, "Client", "version.txt")) != "client release 3") throw new IOException("New runtime was not installed before startup decision");
        Pending = true; Running = false; StartMode = "demand";
        if (FailPending) throw new IOException("Synthetic failure after pending mode was set");
    }
    public void RestoreAndCheck()
    {
        if (File.ReadAllText(Path.Combine(root, "Client", "version.txt")) != "old client") throw new IOException("Old runtime was not restored before service recovery");
        Restores++; Pending = false; StartMode = OriginalServiceStartMode!; Running = true;
    }
}
