using System.Text.Json;
using SchoolManagement.Mobile;

var root = Path.GetFullPath(Environment.GetEnvironmentVariable("SCHOOL_AUTOMATIC_LOGIN441_ROOT") ?? throw new Exception("Project root required"));
SchoolStorage.AppDataDirectory = Path.Combine(root, "artifacts", "AutomaticLogin441", "NativeState-" + Guid.NewGuid().ToString("N"));
var checks = new List<string>();
void Check(bool condition, string name) { if (!condition) throw new Exception(name); checks.Add(name); }
bool Ok(JsonElement value) => value.GetProperty("ok").GetBoolean();
if (args.Contains("--malformed"))
{
    var established = new HybridProfile435 { SchoolId = "SCH-QAPACKAG", AuthorityId = "LAN435-" + new string('a', 32), LocalEndpoint = "https://192.168.50.1:7443/api/sync", CertificateSha256 = new string('a', 64) };
    HybridProfileStore435.Save(established);
    using var diagnosticText = new StringWriter();
    using var listener = new System.Diagnostics.TextWriterTraceListener(diagnosticText);
    System.Diagnostics.Trace.Listeners.Add(listener);
    Check(PackagedSchoolConnection435.RefreshRoutes(established) == established, "malformed installed metadata preserves established native trust");
    var cached = await new MainPage { State = MainPage.WorkspaceState(established.SchoolId, established.LocalEndpoint, true) }.Request(new { action = "login-profile", schoolId = established.SchoolId });
    Check(Ok(cached) && HybridHttpTransport435.Calls.Count == 0, "malformed installed metadata cannot prevent linked cached school login or require an online probe");
    using (var data = new StringContent("{\"action\":\"ping\"}"))
    using (var result = await SyncHttpTransport.PostAsync(new Uri(established.LocalEndpoint), data, new SyncTlsDiagnostics()))
        Check(result.IsSuccessStatusCode && HybridHttpTransport435.LastSentProfile == established, "malformed installed metadata preserves the saved school route in normal native sync");
    System.Diagnostics.Trace.Flush();
    Check(diagnosticText.ToString().Contains("Installed school route refresh rejected:"), "malformed package route metadata produces a diagnostic instead of an empty catch");
    Check(HybridProfileStore435.Read(established.SchoolId) == established, "failed package metadata does not rewrite the saved native profile");
    Console.WriteLine(JsonSerializer.Serialize(new { checksPassed = checks.Count, checks, malformedPackage = true, productionDataTouched = false }));
    return;
}
var profile = PackagedSchoolConnection435.ForSchool("SCH-QAPACKAG") ?? throw new Exception("Synthetic package missing");
var page = new MainPage();
var response = await page.Request(new { action = "login-profile", schoolId = "sch-qapackag" });
Check(Ok(response) && response.GetProperty("route").GetString() == "relay", "first login selects the pre-authorized remote route when the LAN is unavailable");
Check(HybridHttpTransport435.Calls.SequenceEqual(new[] { "packaged" }), "first login goes through the authenticated packaged resolver rather than requiring a local-only probe");
Check(page.Dialogs == 0 && HybridProfileStore435.Read(profile.SchoolId) == profile, "verified installed school configuration is saved without a card or approval dialog");
response = await page.Request(new { action = "login-profile", schoolId = profile.SchoolId });
Check(Ok(response) && HybridHttpTransport435.Calls.Count == 1 && page.Dialogs == 0, "remembered matching configuration remains usable offline without repeated probes");
response = await page.Request(new { action = "login-profile", schoolId = "SCH-OTHERAA" });
var message = response.GetProperty("message").GetString()!;
Check(!Ok(response) && !message.Contains("SCH1") && !message.Contains("بطاقة") && HybridHttpTransport435.Calls.Count == 1, "unknown school fails before networking with configuration guidance, never a card requirement");
response = await page.Request(new { action = "login-profile", schoolId = profile.SchoolId, password = "Synthetic-Forbidden1" });
Check(!Ok(response) && HybridHttpTransport435.Calls.Count == 1, "route preparation rejects credential fields before any network activity");
SchoolStorage.AppDataDirectory += "-failed";
HybridHttpTransport435.RejectProbe = true;
response = await new MainPage().Request(new { action = "login-profile", schoolId = profile.SchoolId });
Check(!Ok(response) && HybridProfileStore435.Read(profile.SchoolId) == null, "failed package-route authentication cannot save trust");
HybridHttpTransport435.RejectProbe = false;
page.State = MainPage.WorkspaceState("SCH-OTHERAA", profile.LocalEndpoint, true);
var calls = HybridHttpTransport435.Calls.Count;
response = await page.Request(new { action = "login-profile", schoolId = profile.SchoolId });
Check(!Ok(response) && HybridHttpTransport435.Calls.Count == calls, "existing school identity cannot be silently replaced by the installed profile");
page.State = MainPage.WorkspaceState(profile.SchoolId, "https://another.example/api/sync", true);
response = await page.Request(new { action = "login-profile", schoolId = profile.SchoolId });
Check(!Ok(response) && HybridHttpTransport435.Calls.Count == calls, "existing logical authority and Outbox endpoint cannot be silently changed");
var legacy = profile with { PrivateEndpoint = null, CloudEndpoint = "" };
foreach (var linked in new[] { false, true })
{
    SchoolStorage.AppDataDirectory += linked ? "-linked-upgrade" : "-empty-upgrade";
    HybridProfileStore435.Save(legacy);
    calls = HybridHttpTransport435.Calls.Count;
    var upgradePage = new MainPage { State = MainPage.WorkspaceState(profile.SchoolId, profile.LocalEndpoint, linked) };
    response = await upgradePage.Request(new { action = "login-profile", schoolId = profile.SchoolId });
    Check(Ok(response) && response.GetProperty("profile").GetProperty("privateEndpoint").GetString() == profile.PrivateEndpoint && HybridProfileStore435.Read(profile.SchoolId) == profile,
        (linked ? "linked" : "unlinked") + " remembered local-only school receives matching installed VPN and relay routes");
    Check(HybridHttpTransport435.Calls.Count == calls && upgradePage.Dialogs == 0 && response.GetProperty("route").GetString() == "remembered",
        (linked ? "linked" : "unlinked") + " route upgrade preserves offline entry without network requests or user dialogs");
}
var explicitRoutes = profile with { PrivateEndpoint = "https://100.64.0.9:7443/api/sync", CloudEndpoint = "https://another.example.invalid/hybrid435/SCH-QAPACKAG/api/sync" };
Check(PackagedSchoolConnection435.RefreshRoutes(explicitRoutes) == explicitRoutes, "installed routes never replace nonempty routes explicitly configured on the device");
foreach (var conflict in new[]
{
    legacy with { AuthorityId = "LAN435-" + new string('b', 32) },
    legacy with { CertificateSha256 = new string('b', 64) },
    legacy with { LocalEndpoint = "https://192.168.50.3:7443/api/sync" },
    legacy with { SchoolId = "SCH-OTHERAA" }
})
{
    SchoolStorage.AppDataDirectory += "-conflict";
    HybridProfileStore435.Save(conflict);
    calls = HybridHttpTransport435.Calls.Count;
    var conflictPage = new MainPage { State = MainPage.WorkspaceState(conflict.SchoolId, conflict.LocalEndpoint, true) };
    response = await conflictPage.Request(new { action = "login-profile", schoolId = conflict.SchoolId });
    Check(Ok(response) && PackagedSchoolConnection435.RefreshRoutes(conflict) == conflict && HybridProfileStore435.Read(conflict.SchoolId) == conflict && HybridHttpTransport435.Calls.Count == calls,
        "saved conflicting anchor preserved without package route inheritance: " + (conflict.AuthorityId != legacy.AuthorityId ? "authority" : conflict.CertificateSha256 != legacy.CertificateSha256 ? "pin" : conflict.LocalEndpoint != legacy.LocalEndpoint ? "logical URL" : "school"));
}
SchoolStorage.AppDataDirectory += "-cached-sync";
HybridProfileStore435.Save(legacy);
using (var packet = new StringContent("{\"action\":\"ping\"}"))
using (var result = await SyncHttpTransport.PostAsync(new Uri(legacy.LocalEndpoint), packet, new SyncTlsDiagnostics()))
    Check(result.IsSuccessStatusCode && HybridHttpTransport435.LastSentProfile == profile, "native sync receives the matching installed VPN route even if cached login bypassed the bridge");
Check(HybridProfileStore435.Read(profile.SchoolId) == legacy, "native sync refresh changes only its request routes and never the persisted school or logical Outbox endpoint");
Console.WriteLine(JsonSerializer.Serialize(new { checksPassed = checks.Count, checks, productionBridgeHandler = true, actualTlsVerification = false, productionDataTouched = false, physicalPhoneTested = false }));

namespace SchoolManagement.Mobile
{
    internal static class SchoolStorage { internal static string AppDataDirectory { get; set; } = ""; }
    internal static class WorkspacePolicy
    {
        internal static string Text(JsonElement value, string field) => value.TryGetProperty(field, out var text) && text.ValueKind == JsonValueKind.String ? text.GetString() ?? "" : "";
    }
    internal sealed class Readiness441
    {
        internal int Generation => 1;
        internal bool IsCurrent(int generation) => generation == Generation;
    }
    internal sealed class WebView441
    {
        internal string Result { get; private set; } = "";
        internal Task EvaluateJavaScriptAsync(string script) { Result = script; return Task.CompletedTask; }
    }
    public sealed partial class MainPage
    {
        private readonly string _workspaceEpoch = "QA441";
        private readonly WebView441 _webView = new();
        private readonly Readiness441 _documentReadiness313 = new();
        private readonly bool _demoWorkspace = false;
        private string WorkspaceFileName => "synthetic-school.db3";
        internal string State { get; set; } = WorkspaceState();
        internal int Dialogs { get; private set; }
        private string RequestJson { get; set; } = "";
        internal static string WorkspaceState(string school = "SCH-QADEFAUL", string endpoint = "", bool linked = false) => JsonSerializer.Serialize(new { school, endpoint, logged = false, pending = false, actorKey = "[]", manager = false, locked = false, demo = false, linked, records = false });
        private static string GetQueryValue(string url, string key) => key == "id" ? "request441" : key == "epoch" ? "QA441" : "";
        private Task<string> ReadUtf8JavaScriptAsync(string script) => Task.FromResult(script.Contains("const id=") ? RequestJson : State);
        private Task<bool> DisplayAlertAsync(string title, string message, string accept, string cancel) { Dialogs++; return Task.FromResult(false); }
        internal async Task<JsonElement> Request(object request)
        {
            RequestJson = JsonSerializer.Serialize(request);
            await HandleHybrid435Async("schoolapp://school-hybrid435?id=request441&epoch=QA441");
            const string prefix = "window.SchoolHybrid435?.receive(\"request441\",";
            const string suffix = ");'';";
            if (!_webView.Result.StartsWith(prefix, StringComparison.Ordinal) || !_webView.Result.EndsWith(suffix, StringComparison.Ordinal)) throw new Exception("Native response missing");
            return JsonDocument.Parse(_webView.Result[prefix.Length..^suffix.Length]).RootElement.Clone();
        }
    }
    internal static class HybridHttpTransport435
    {
        internal static readonly List<string> Calls = new();
        internal static bool RejectProbe { get; set; }
        internal static HybridProfile435? LastSentProfile { get; private set; }
        internal static Task VerifyLocalAsync(HybridProfile435 profile, CancellationToken token) => throw new Exception("First automatic login must not force local-only verification");
        internal static Task VerifyCloudAsync(HybridProfile435 profile, CancellationToken token) => throw new Exception("Automatic login must use the resolver");
        internal static Task<string> VerifyPackagedPrimaryAsync(HybridProfile435 profile, CancellationToken token)
        {
            Calls.Add("packaged");
            if (RejectProbe) throw new System.Security.Authentication.AuthenticationException("Synthetic pin mismatch");
            return Task.FromResult("relay");
        }
        internal static Task<string> CheckSchoolAsync(HybridProfile435 profile, CancellationToken token) => Task.FromResult("relay");
        internal static Task<string> VerifyAsync(HybridProfile435 profile, CancellationToken token) => Task.FromResult("relay");
        internal static Task<HttpResponseMessage> SendAsync(HybridProfile435 profile, HttpContent content, CancellationToken token)
        {
            Calls.Add("send"); LastSentProfile = profile;
            return Task.FromResult(new HttpResponseMessage(System.Net.HttpStatusCode.OK) { Content = new StringContent("{\"ok\":true}") });
        }
    }
}
