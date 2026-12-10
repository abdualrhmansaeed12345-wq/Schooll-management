using System.Text.Json;
using SchoolManagement.Mobile;

var root = Path.GetFullPath(Environment.GetEnvironmentVariable("SCHOOL_LINK440_ROOT") ?? throw new Exception("Project root is required"));
SchoolStorage.AppDataDirectory = Path.Combine(root, "artifacts", "SchoolLink440", "NativeState-" + Guid.NewGuid().ToString("N"));
var checks = new List<string>();
void Check(bool actual, string name) { if (!actual) throw new Exception(name); checks.Add(name); }
string Text(JsonElement response, string field) => response.TryGetProperty(field, out var value) ? value.GetString() ?? "" : "";
bool Ok(JsonElement response) => response.GetProperty("ok").GetBoolean();
var packaged = PackagedSchoolConnection435.ForSchool("SCH-QAPACKAG");
if (packaged is null)
{
    Check(PackagedSchoolConnection435.SchoolId.Length == 0, "generic package has no implicit school identity");
    var generic = await new MainPage().Request(new { action = "login-profile", schoolId = "SCH-QAPAIRAA" });
    Check(Ok(generic) && generic.GetProperty("profile").ValueKind == JsonValueKind.Null && !generic.GetProperty("ready").GetBoolean() && HybridHttpTransport435.Calls.Count == 0, "generic build preserves existing remote school routing without silently selecting a LAN endpoint");
    Console.WriteLine(JsonSerializer.Serialize(new { checksPassed = checks.Count, checks, genericRoutingPreserved = true, liveSchoolModified = false }));
    return;
}
var other = packaged with { SchoolId = "SCH-QAPAIRAA", AuthorityId = "LAN435-" + new string('b', 32), LocalEndpoint = "https://192.168.50.2:7453/api/sync", CertificateSha256 = new string('b', 64) };

// Exercise the production bridge handler, with only WebView/dialog/network surfaces stubbed.
// No live app directory, registry, credentials or physical phone is used by these tests.
var page = new MainPage();
var missing = await page.Request(new { action = "login-profile", schoolId = other.SchoolId });
Check(!Ok(missing) && Text(missing, "code") == "SCHOOL_CODE_NOT_PAIRED", "unknown school cannot borrow another packaged identity");
Check(!Text(missing, "message").Contains("SCH1") && !Text(missing, "message").Contains("لا يطابق المدرسة المهيأة"), "deployment guidance does not require a user connection card");
Check(HybridHttpTransport435.Calls.Count == 0 && HybridProfileStore435.Read(other.SchoolId) is null, "unknown school sends no request and saves no trust");
var noCheck = await page.Request(new { action = "login-check", schoolId = other.SchoolId });
Check(!Ok(noCheck) && Text(noCheck, "code") == "SCHOOL_CODE_NOT_PAIRED" && HybridHttpTransport435.Calls.Count == 0, "connection check cannot discover or route to another packaged school");
var forbidden = await page.Request(new { action = "login-profile", schoolId = packaged.SchoolId, password = "synthetic-forbidden-field" });
Check(!Ok(forbidden) && Text(forbidden, "code") == "HYBRID_PROFILE_INVALID" && HybridHttpTransport435.Calls.Count == 0, "lookup rejects credentials before networking");

page.Approved = false;
var cancelled = await page.Request(new { action = "pair", profile = other });
Check(!Ok(cancelled) && HybridHttpTransport435.Calls.Count == 0 && HybridProfileStore435.Read(other.SchoolId) is null, "cancelled first-pair dialog cannot persist trust or start a probe");
page.Approved = true;
HybridHttpTransport435.RejectProbe = true;
var badPin = await page.Request(new { action = "pair", profile = other });
Check(!Ok(badPin) && Text(badPin, "code") == "HYBRID_TRUST_REJECTED" && HybridProfileStore435.Read(other.SchoolId) is null, "failed pinned identity verification cannot save the public card");
HybridHttpTransport435.RejectProbe = false;
var paired = await page.Request(new { action = "pair", profile = other });
Check(Ok(paired) && HybridProfileStore435.Read(other.SchoolId) == other && HybridHttpTransport435.Calls.Last() == "local", "explicitly approved verified card pairs a new empty device without inheriting the packaged school");
var callCount = HybridHttpTransport435.Calls.Count;
var saved = await page.Request(new { action = "login-profile", schoolId = other.SchoolId.ToLowerInvariant() });
Check(Ok(saved) && saved.GetProperty("profile").GetProperty("schoolId").GetString() == other.SchoolId && HybridHttpTransport435.Calls.Count == callCount, "subsequent school-code login selects saved matching profile without an online probe");

page.State = MainPage.WorkspaceState(other.SchoolId, other.LocalEndpoint, linked: true);
var different = await page.Request(new { action = "pair", profile = packaged });
Check(!Ok(different) && HybridHttpTransport435.Calls.Count == callCount && HybridProfileStore435.Read(other.SchoolId) == other, "a linked device cannot attach another school's card");
var reauthority = await page.Request(new { action = "pair", profile = other with { AuthorityId = "LAN435-" + new string('c', 32) } });
Check(!Ok(reauthority) && HybridHttpTransport435.Calls.Count == callCount && HybridProfileStore435.Read(other.SchoolId) == other, "a new card cannot replace established school authority");
var reroute = await page.Request(new { action = "pair", profile = other with { LocalEndpoint = "https://192.168.50.3:7453/api/sync" } });
Check(!Ok(reroute) && HybridHttpTransport435.Calls.Count == callCount && HybridProfileStore435.Read(other.SchoolId) == other, "a new card cannot replace an existing logical sync endpoint");

page.State = MainPage.WorkspaceState(packaged.SchoolId, "https://another.example/api/sync", linked: true);
var differentRoute = await page.Request(new { action = "login-profile", schoolId = packaged.SchoolId });
Check(!Ok(differentRoute) && HybridHttpTransport435.Calls.Count == callCount && HybridProfileStore435.Read(packaged.SchoolId) is null, "packaged identity cannot convert an already linked remote school");
page.State = MainPage.WorkspaceState();
var embedded = await page.Request(new { action = "login-profile", schoolId = packaged.SchoolId });
Check(Ok(embedded) && HybridProfileStore435.Read(packaged.SchoolId) == packaged && HybridHttpTransport435.Calls.Count == callCount + 1, "exact matching packaged profile still requires its pinned native probe before trust is saved");
var noDialogCount = page.Dialogs;
var remembered = await page.Request(new { action = "login-profile", schoolId = packaged.SchoolId });
Check(Ok(remembered) && page.Dialogs == noDialogCount && HybridHttpTransport435.Calls.Count == callCount + 1, "remembered school opens offline without repeat trust dialogs");
var check = await page.Request(new { action = "login-check", schoolId = other.SchoolId });
Check(Ok(check) && check.GetProperty("ready").GetBoolean() && HybridHttpTransport435.Calls.Last() == "check", "explicit check uses the paired school's native check path");
SchoolStorage.AppDataDirectory += "-saved-priority";
var newerSaved = packaged with { AuthorityId = "LAN435-" + new string('d', 32), LocalEndpoint = "https://192.168.50.4:7473/api/sync", CertificateSha256 = new string('d', 64) };
HybridProfileStore435.Save(newerSaved);
callCount = HybridHttpTransport435.Calls.Count;
var savedWins = await new MainPage().Request(new { action = "login-profile", schoolId = packaged.SchoolId });
Check(Ok(savedWins) && savedWins.GetProperty("profile").GetProperty("authorityId").GetString() == newerSaved.AuthorityId && HybridHttpTransport435.Calls.Count == callCount, "a stale installed profile never overrides previously paired trust for the same school code");
Console.WriteLine(JsonSerializer.Serialize(new { checksPassed = checks.Count, checks, productionBridgeHandler = true, actualTlsVerification = false, liveSchoolModified = false, physicalPhoneTested = false }));

namespace SchoolManagement.Mobile
{
    internal static class SchoolStorage { internal static string AppDataDirectory { get; set; } = ""; }
    internal static class WorkspacePolicy
    {
        internal static string Text(JsonElement value, string field) => value.TryGetProperty(field, out var text) && text.ValueKind == JsonValueKind.String ? text.GetString() ?? "" : "";
    }
    internal sealed class DocumentReadiness440
    {
        internal int Generation => 1;
        internal bool IsCurrent(int generation) => generation == Generation;
    }
    internal sealed class WebView440
    {
        internal string Result { get; private set; } = "";
        internal Task EvaluateJavaScriptAsync(string script) { Result = script; return Task.CompletedTask; }
    }
    public sealed partial class MainPage
    {
        private readonly string _workspaceEpoch = "QA440";
        private readonly WebView440 _webView = new();
        private readonly DocumentReadiness440 _documentReadiness313 = new();
        private readonly bool _demoWorkspace = false;
        private string WorkspaceFileName => "synthetic-school.db3";
        internal string State { get; set; } = WorkspaceState();
        internal bool Approved { get; set; } = true;
        internal int Dialogs { get; private set; }
        private string RequestJson { get; set; } = "";
        internal static string WorkspaceState(string school = "SCH-QADEFAUL", string endpoint = "", bool linked = false) => JsonSerializer.Serialize(new { school, endpoint, logged = false, pending = false, actorKey = "[]", manager = false, locked = false, demo = false, linked, records = false });
        private static string GetQueryValue(string url, string key) => key == "id" ? "request440" : key == "epoch" ? "QA440" : "";
        private Task<string> ReadUtf8JavaScriptAsync(string script) => Task.FromResult(script.Contains("const id=") ? RequestJson : State);
        private Task<bool> DisplayAlertAsync(string title, string message, string accept, string cancel) { Dialogs++; return Task.FromResult(Approved); }
        internal async Task<JsonElement> Request(object request)
        {
            RequestJson = JsonSerializer.Serialize(request);
            await HandleHybrid435Async("schoolapp://school-hybrid435?id=request440&epoch=QA440");
            const string prefix = "window.SchoolHybrid435?.receive(\"request440\",";
            const string suffix = ");'';";
            if (!_webView.Result.StartsWith(prefix, StringComparison.Ordinal) || !_webView.Result.EndsWith(suffix, StringComparison.Ordinal)) throw new Exception("Native response missing");
            return JsonDocument.Parse(_webView.Result[prefix.Length..^suffix.Length]).RootElement.Clone();
        }
    }
    internal static class HybridHttpTransport435
    {
        internal static readonly List<string> Calls = new();
        internal static bool RejectProbe { get; set; }
        internal static Task VerifyLocalAsync(HybridProfile435 profile, CancellationToken token)
        {
            Calls.Add("local");
            if (RejectProbe) throw new System.Security.Authentication.AuthenticationException("Synthetic pin mismatch");
            return Task.CompletedTask;
        }
        internal static Task VerifyCloudAsync(HybridProfile435 profile, CancellationToken token) { Calls.Add("cloud"); return Task.CompletedTask; }
        internal static Task<string> VerifyPackagedPrimaryAsync(HybridProfile435 profile, CancellationToken token) { Calls.Add("private"); return Task.FromResult("private"); }
        internal static Task<string> CheckSchoolAsync(HybridProfile435 profile, CancellationToken token) { Calls.Add("check"); return Task.FromResult("local"); }
        internal static Task<string> VerifyAsync(HybridProfile435 profile, CancellationToken token) { Calls.Add("verify"); return Task.FromResult("local"); }
    }
}
