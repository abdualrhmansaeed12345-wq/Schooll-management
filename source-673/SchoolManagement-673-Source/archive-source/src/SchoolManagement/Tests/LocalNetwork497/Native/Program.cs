using System.Text.Json;
using SchoolManagement.Mobile;

if (args.Length > 0) { await HotspotRaces497.Run(args[0]); return; }

const string school = "SCH-HOTSPOTTEST", other = "SCH-OTHERSCHOOL";
var checks = 0; var scenarios = new List<string>();
void Check(bool value, string name) { if (!value) throw new Exception(name); checks++; }
Func<Task<bool>> current = () => Task.FromResult(true);
async Task Failure(string code, Func<Task> action) {
    try { await action().WaitAsync(TimeSpan.FromSeconds(3)); }
    catch (SchoolHotspotException497 error) { Check(error.Code == code, "Expected " + code + ", received " + error.Code); return; }
    throw new Exception("Expected failure " + code);
}
async Task<(SchoolHotspotController497 owner, FakePlatform platform, FakeReservation lease)> Running() {
    var p = new FakePlatform(); var o = new SchoolHotspotController497(p); var t = o.StartAsync(school, current);
    Check(p.Starts == 1, "Exactly one OS request"); var lease = new FakeReservation(); p.Events!.Started(lease);
    Check((await t).running, "OnStarted establishes Running"); return (o, p, lease);
}

foreach (var sdk in new[] { 24, 25 }) {
    var p = new FakePlatform { Capability = FakePlatform.Default with { Sdk = sdk, Available = false } }; var o = new SchoolHotspotController497(p);
    var s = await o.StatusAsync(school); Check(!s.apiAvailable && !s.running && s.status == "Unsupported" && s.canOpenSettings, "Unsupported SDK has truthful settings fallback");
    await Failure("HOTSPOT_UNSUPPORTED497", () => o.StartAsync(school, current)); Check(p.Starts == 0 && p.Permissions == 0, "Old SDK never calls platform start or runtime permission");
} scenarios.Add("SDK24/25 fallback");
{
    var p = new FakePlatform(); var o = new SchoolHotspotController497(p);
    var s = await o.StatusAsync(school); Check(p.Permissions == 0 && p.Starts == 0 && !s.running && s.serverReadiness == "NotChecked", "Status has no mutation or false service readiness");
    p.Capability = p.Capability with { Permission = "NotRequested" }; p.PermissionResult = false;
    await Failure("HOTSPOT_PERMISSION_DENIED497", () => o.StartAsync(school, current));
    s = await o.StatusAsync(school); Check(p.Starts == 0 && s.status == "PermissionDenied" && s.permissionState == "Denied", "Denied permission is visible and creates no network");
} scenarios.Add("Permission and passive status");
foreach (var concurrency in new bool?[] { false, null }) {
    var p = new FakePlatform { Capability = FakePlatform.Default with { StaConnected = true, StaApConcurrent = concurrency } }; var o = new SchoolHotspotController497(p);
    await Failure("HOTSPOT_STA_AP_CONFLICT497", () => o.StartAsync(school, current)); Check(p.Starts == 0 && p.Permissions == 0, "Existing Wi-Fi protected without proven concurrency");
} scenarios.Add("STA+AP protection");
{
    var p = new FakePlatform { Capability = FakePlatform.Default with { NetworkKnown = false } }; var o = new SchoolHotspotController497(p);
    await Failure("HOTSPOT_NETWORK_UNKNOWN497", () => o.StartAsync(school, current)); Check(p.Starts == 0, "Unknown network is not changed");
    p.Capability = FakePlatform.Default with { Sdk = 32, LocationEnabled = false };
    await Failure("HOTSPOT_LOCATION_DISABLED497", () => o.StartAsync(school, current)); Check(p.Starts == 0, "Old SDK location requirement stays visible");
} scenarios.Add("Unavailable prerequisites");
{
    var (o, p, lease) = await Running(); var s = await o.StatusAsync(school);
    Check(s.ssid == "Android-Test-Only" && s.credentialsAvailable && s.ownedByThisApp && !s.internetSharing && !s.hasSavedPassword, "Actual generated SSID and reservation ownership");
    Check(!JsonSerializer.Serialize(s).Contains(lease.Secret, StringComparison.Ordinal), "Public status has no network password");
    Check(o.Credentials(school).Password == lease.Secret, "Credentials available only to native explicit owner request");
    Check((await o.StartAsync(school, current)).running && p.Starts == 1, "Repeated start preserves connected clients");
    var outsider = await o.StatusAsync(other); Check(outsider.status == "OtherSchoolRunning" && !outsider.running && !outsider.canStart && !outsider.canStop && outsider.ssid == "", "Another school cannot adopt or disclose the active network");
    await Failure("HOTSPOT_OWNER_MISMATCH497", () => o.StartAsync(other, current)); await Failure("HOTSPOT_OWNER_MISMATCH497", () => o.StopAsync(other, current));
    Check(lease.Closes == 0 && (await o.StatusAsync(school)).running, "Other-school failures retain original network");
    await Failure("HOTSPOT_SESSION_CHANGED497", () => o.StopAsync(school, () => Task.FromResult(false))); Check(lease.Closes == 0, "Stale stop has no side effect");
    s = await o.StopAsync(school, current); Check(!s.running && s.status == "Idle" && lease.Closes == 1, "Explicit close updates state without OnStopped callback");
    Check(!(await o.StatusAsync(school)).credentialsAvailable, "Closed reservation loses credentials");
} scenarios.Add("Owner, credentials, repeated start and explicit stop");
{
    var p = new FakePlatform(); var o = new SchoolHotspotController497(p); var pending = o.StartAsync(school, current);
    Check((await o.StartAsync(school, current)).status == "Starting" && p.Starts == 1, "Pending request cannot create twice");
    var stopped = await o.StopAsync(school, current); Check(stopped.status == "Stopping" && !stopped.canStart, "Pending cancellation does not falsely claim physical stop");
    await Failure("HOTSPOT_CANCELLED497", () => pending); var late = new FakeReservation(); p.Events!.Started(late);
    Check(late.Closes == 1 && !(await o.StatusAsync(school)).running && (await o.StatusAsync(school)).canStart, "Cancelled late callback is closed without adoption");
} scenarios.Add("Pending cancellation and late callback");
{
    var p = new FakePlatform(); var o = new SchoolHotspotController497(p);
    await Failure("HOTSPOT_SESSION_CHANGED497", () => o.StartAsync(school, () => Task.FromResult(false))); Check(p.Starts == 0 && p.Permissions == 0, "Stale manager cannot request permission or network");
    p.Capability = FakePlatform.Default with { Permission = "NotRequested" }; p.PermissionGate = new(TaskCreationOptions.RunContinuationsAsynchronously);
    var valid = true; var t = o.StartAsync(school, () => Task.FromResult(valid)); valid = false; p.PermissionGate.SetResult(true);
    await Failure("HOTSPOT_SESSION_CHANGED497", () => t); Check(p.Starts == 0, "Session checked again after permission dialog");
} scenarios.Add("Permission dialog session race");
{
    var p = new FakePlatform(); var o = new SchoolHotspotController497(p); var valid = true;
    var t = o.StartAsync(school, () => Task.FromResult(valid)); valid = false;
    await Failure("HOTSPOT_SESSION_CHANGED497", () => t); var late = new FakeReservation(); p.Events!.Started(late);
    Check(late.Closes == 1 && !(await o.StatusAsync(school)).running, "Changed workspace cancels incomplete OS request and closes late result");
} scenarios.Add("Session cancellation while OS request is pending");
{
    var p = new FakePlatform(); var o = new SchoolHotspotController497(p, TimeSpan.FromMilliseconds(20));
    await Failure("HOTSPOT_STATE_UNCERTAIN497", () => o.StartAsync(school, current));
    var s = await o.StartAsync(school, current); Check(s.status == "StateUncertain" && !s.canStart && p.Starts == 1, "Timeout does not issue blind retry");
    p.Events!.Failed(3); Check((await o.StatusAsync(school)).status == "Failed" && (await o.StatusAsync(school)).canStart, "Resolved failure clears unresolved request");
} scenarios.Add("Uncertain callback deadline");
foreach (var pair in new[] { (1, "HOTSPOT_NO_CHANNEL497"), (2, "HOTSPOT_START_FAILED497"), (3, "HOTSPOT_INCOMPATIBLE_MODE497"), (4, "HOTSPOT_DISALLOWED497") }) {
    var p = new FakePlatform(); var o = new SchoolHotspotController497(p); var t = o.StartAsync(school, current); p.Events!.Failed(pair.Item1);
    await Failure(pair.Item2, () => t); Check(!(await o.StatusAsync(school)).running && p.Starts == 1, "OS refusal is visible with no false running state");
} scenarios.Add("All documented OS refusal codes");
{
    var (o, p, lease) = await Running(); p.Events!.Stopped(); p.Events.Stopped();
    Check(lease.Closes == 1 && !(await o.StatusAsync(school)).credentialsAvailable, "External stop clears owned lease exactly once");
    p = new FakePlatform { StartError = new SchoolHotspotRequestRejected497("HOTSPOT_START_FAILED497") }; o = new SchoolHotspotController497(p);
    await Failure("HOTSPOT_START_FAILED497", () => o.StartAsync(school, current)); Check((await o.StatusAsync(school)).canStart, "Synchronous platform refusal does not retain an imaginary network");
} scenarios.Add("External stop and platform rejection");
{
    var (o, _, lease) = await Running(); lease.FailClose = true;
    await Failure("HOTSPOT_RELEASE_UNCONFIRMED497", () => o.StopAsync(school, current)); var s = await o.StatusAsync(school);
    Check(s.status == "StateUncertain" && s.ownedByThisApp && s.canStop && !s.canStart && !s.running, "Release failure stays owned and cannot be relabeled stopped or replaced");
    lease.FailClose = false; s = await o.StopAsync(school, current); Check(s.status == "Idle" && lease.Closes == 1, "Explicit release retry clears the same reservation");
} scenarios.Add("Release failure recovery");
{
    var p = new FakePlatform(); var o = new SchoolHotspotController497(p);
    await Failure("HOTSPOT_SESSION_CHANGED497", () => o.StartAsync(school, () => throw new InvalidOperationException("Synthetic detached view")));
    Check(p.Starts == 0, "Detached guard is an explicit session failure, not an unobserved mutation");
    p.InspectError = new InvalidOperationException("Synthetic capability failure"); var s = await o.StatusAsync(school);
    Check(!s.canStart && !s.running && s.reasonCode == "HOTSPOT_CAPABILITY_UNAVAILABLE497", "Failed capability read is reported, not treated as hardware readiness");
} scenarios.Add("Detached view and capability failure");
{
    var p = new FakePlatform(); var o = new SchoolHotspotController497(p); var first = o.StartAsync(school, current); var old = p.Events!;
    old.Failed(2); await Failure("HOTSPOT_START_FAILED497", () => first);
    var second = o.StartAsync(other, current); var live = new FakeReservation(); p.Events!.Started(live); Check((await second).running, "New owner obtains a fresh lease after failed attempt");
    var obsolete = new FakeReservation(); old.Started(obsolete); old.Stopped();
    Check(obsolete.Closes == 1 && live.Closes == 0 && (await o.StatusAsync(other)).running, "Old callbacks cannot release or replace a later owner's lease");
    await o.StopAsync(other, current);
} scenarios.Add("Generation isolation across schools");
{
    var p = new FakePlatform(); var o = new SchoolHotspotController497(p); var waiting = new TaskCompletionSource<bool>(TaskCreationOptions.RunContinuationsAsynchronously); var guardCalls = 0;
    var pending = o.StartAsync(school, () => ++guardCalls < 3 ? Task.FromResult(true) : waiting.Task); var lease = new FakeReservation(); p.Events!.Started(lease);
    await o.StopAsync(school, current); waiting.SetResult(false); await Failure("HOTSPOT_CANCELLED497", () => pending); await Task.Delay(20);
    Check(lease.Closes == 1 && !(await o.StatusAsync(school)).running, "Stop while callback checks authorization cannot reactivate the disposed reservation");
} scenarios.Add("Stop while authorization callback is suspended");
{
    var p = new FakePlatform(); var o = new SchoolHotspotController497(p); var pending = o.StartAsync(school, current); await o.StopAsync(school, current); await Failure("HOTSPOT_CANCELLED497", () => pending);
    var late = new FakeReservation { FailClose = true }; p.Events!.Started(late); var s = await o.StatusAsync(school);
    Check(s.status == "StateUncertain" && s.canStop && !s.canStart, "A late cancelled reservation that cannot close remains tracked");
    late.FailClose = false; await o.StopAsync(school, current); Check(late.Closes == 1, "Late lease release retry touches only its original reservation");
} scenarios.Add("Late reservation release failure");
{
    var source = Directory.GetCurrentDirectory(); var manifest = System.Xml.Linq.XDocument.Load(Path.Combine(source, "Platforms/Android/AndroidManifest.xml"));
    var before = System.Xml.Linq.XDocument.Load(Path.Combine(source, "artifacts/Update497/Before/Platforms/Android/AndroidManifest.xml"));
    System.Xml.Linq.XNamespace android = "http://schemas.android.com/apk/res/android";
    var permissions = manifest.Root!.Elements("uses-permission").ToDictionary(row => (string)row.Attribute(android + "name")!);
    foreach (var permission in before.Root!.Elements("uses-permission")) {
        var name = (string)permission.Attribute(android + "name")!;
        Check(permissions.TryGetValue(name, out var after) && System.Xml.Linq.XNode.DeepEquals(permission, after), "Baseline permission remains unmodified: " + name);
    }
    foreach (var name in new[] { "ACCESS_COARSE_LOCATION", "ACCESS_FINE_LOCATION" }) Check((string?)permissions["android.permission." + name].Attribute(android + "maxSdkVersion") == "32", "Only newly added legacy hotspot permission is SDK-limited");
    Check((string?)permissions["android.permission.NEARBY_WIFI_DEVICES"].Attribute(android + "usesPermissionFlags") == "neverForLocation", "Nearby permission does not derive location");
    var previous = File.ReadAllText(Path.Combine(source, "artifacts/Update497/Before/MainPage.Hybrid435.cs")); var actual = File.ReadAllText(Path.Combine(source, "MainPage.Hybrid435.cs"));
    string[] Commands(string value) { var start = value.IndexOf("if (action is not ("); var end = value.IndexOf("))", start); return System.Text.RegularExpressions.Regex.Matches(value[start..end], "\"([^\"]+)\"").Select(match => match.Groups[1].Value).ToArray(); }
    var oldCommands = Commands(previous); var newCommands = Commands(actual); Check(oldCommands.All(newCommands.Contains) && newCommands.Length == newCommands.Distinct().Count(), "Every existing native command remains allowed without duplication");
} scenarios.Add("Historical manifest and command compatibility");
{
    var p = new FakePlatform(); var o = new SchoolHotspotController497(p); var first = o.StartAsync(school, current); var old = p.Events!;
    await o.StopAsync(school, current); await Failure("HOTSPOT_CANCELLED497", () => first); old.Stopped();
    var next = o.StartAsync(school, current); var live = new FakeReservation(); p.Events!.Started(live); await next;
    var stale = new FakeReservation { FailClose = true }; old.Started(stale);
    var state = await o.StatusAsync(school); using var json = JsonDocument.Parse(JsonSerializer.Serialize(state));
    Check(state.running && state.reasonCode == "" && live.Closes == 0, "Failed stale release must not clobber the newer running attempt");
    Check(json.RootElement.TryGetProperty("pendingReleaseCount", out var count) && count.GetInt32() == 1, "Failed stale reservation remains strongly tracked for explicit retry");
    await Failure("HOTSPOT_RELEASE_UNCONFIRMED497", () => o.StopAsync(school, current));
    state = await o.StatusAsync(school); Check(state.status == "StateUncertain" && !state.canStart && state.canStop, "New lease stop cannot hide an older unreleased lease as Idle");
    stale.FailClose = false; await o.StopAsync(school, current); Check(stale.Closes == 1 && live.Closes == 1 && (await o.StatusAsync(school)).canStart, "Explicit stop retries only this school's retained leases");
} scenarios.Add("Rejected stale release survives a later same-school lease");
{
    var p = new FakePlatform(); var o = new SchoolHotspotController497(p); var initial = o.StartAsync(school, current); var old = p.Events!;
    await o.StopAsync(school, current); await Failure("HOTSPOT_CANCELLED497", () => initial); old.Stopped();
    var next = o.StartAsync(other, current); var live = new FakeReservation(); p.Events!.Started(live); await next;
    var stale = new FakeReservation { FailClose = true }; old.Started(stale);
    Check((await o.StatusAsync(other)).running && (await o.StatusAsync(other)).reasonCode == "" && live.Closes == 0, "Older different-school release cannot clobber newer owner");
    await Failure("HOTSPOT_OWNER_MISMATCH497", () => o.StopAsync(school, current)); Check(live.Closes == 0, "Old-school cleanup cannot stop a different live owner");
    await o.StopAsync(other, current); var state = await o.StatusAsync(other);
    Check(!state.canStart && state.status == "OtherSchoolRunning" && state.runningSchoolId == school && stale.Closes == 0, "Foreign unreleased reference remains visible after current owner stops");
    stale.FailClose = false; await o.StopAsync(school, current);
    Check(stale.Closes == 1 && live.Closes == 1 && (await o.StatusAsync(other)).canStart, "Only the admitted old owner clears the retained old lease");
} scenarios.Add("Retained stale lease across different schools");
{
    var gate = new SchoolHotspotNativeGate497(); var a = new object(); var b = new object(); var aStarts = 0; var bStarts = 0; var oldCloses = 0; var newCloses = 0;
    gate.Start(a, () => aStarts++); gate.End(a); gate.Start(b, () => bStarts++); gate.End(a);
    var blocked = false; try { gate.Close(a, () => oldCloses++); } catch (InvalidOperationException error) { blocked = error.Message == "HOTSPOT_LEASE_SUPERSEDED497"; }
    Check(blocked && oldCloses == 0 && aStarts == 1 && bStarts == 1, "Actual native request gate prevents stale close from stopping the app's newer Android request");
    gate.Close(b, () => newCloses++); gate.Close(a, () => oldCloses++);
    Check(newCloses == 1 && oldCloses == 1, "Old close can be retried after newer native request has been released");
    gate.Start(a, () => aStarts++); var entered = new ManualResetEventSlim(); var release = new ManualResetEventSlim(); var attempted = new ManualResetEventSlim();
    var closing = Task.Run(() => gate.Close(a, () => { entered.Set(); release.Wait(TimeSpan.FromSeconds(2)); oldCloses++; }));
    Check(entered.Wait(TimeSpan.FromSeconds(1)), "Native close entered its protected section");
    var starting = Task.Run(() => { attempted.Set(); gate.Start(b, () => bStarts++); });
    Check(attempted.Wait(TimeSpan.FromSeconds(1)) && bStarts == 1, "New native start cannot race between stale-close ownership check and actual OS close");
    release.Set(); await Task.WhenAll(closing, starting); gate.Close(b, () => newCloses++);
    Check(bStarts == 2 && newCloses == 2, "Native start resumes after guarded release completes");
} scenarios.Add("Native OS generation guard and atomic close/start");
Console.WriteLine(JsonSerializer.Serialize(new { ok = true, version = 497, checksPassed = checks, scenarios, actualProductionLifecycleCompiled = true, platformAdapter = "Synthetic only", actualRadioCalls = 0, realPhoneTested = false, userDatabaseOpened = false }));

sealed class FakePlatform : ISchoolHotspotPlatform497
{
    internal static SchoolHotspotCapability497 Default => new(33, true, "Granted", true, false, true, null);
    internal SchoolHotspotCapability497 Capability = Default;
    internal int Starts, Permissions; internal bool PermissionResult = true;
    internal ISchoolHotspotEvents497? Events; internal Exception? StartError, InspectError;
    internal TaskCompletionSource<bool>? PermissionGate;
    internal bool PermissionGateFirstOnly;
    internal int Inspections;
    internal TaskCompletionSource<SchoolHotspotCapability497>? FirstInspectGate;
    public Task<SchoolHotspotCapability497> InspectAsync() { Inspections++; if (Inspections == 1 && FirstInspectGate is not null) return FirstInspectGate.Task; return InspectError is null ? Task.FromResult(Capability) : Task.FromException<SchoolHotspotCapability497>(InspectError); }
    public async Task<bool> RequestPermissionAsync() { Permissions++; var gate = PermissionGateFirstOnly && Permissions > 1 ? null : PermissionGate; var accepted = gate is null ? PermissionResult : await gate.Task; Capability = Capability with { Permission = accepted ? "Granted" : "Denied" }; return accepted; }
    internal bool CaptureThenThrow;
    public void Start(ISchoolHotspotEvents497 events) { Starts++; if (CaptureThenThrow) Events = events; if (StartError is not null) throw StartError; Events = events; }
}
sealed class FakeReservation : ISchoolHotspotReservation497
{
    internal readonly string Secret = "Synthetic-Network-Only-497";
    internal int Closes; internal bool FailClose; private bool _closed;
    internal Func<SchoolHotspotCredentials497>? ReadCredentials;
    public SchoolHotspotCredentials497 Credentials() => ReadCredentials?.Invoke() ?? new("Android-Test-Only", Secret);
    public void Dispose() { if (FailClose) throw new InvalidOperationException("Synthetic release failure"); if (_closed) return; _closed = true; Closes++; }
}
