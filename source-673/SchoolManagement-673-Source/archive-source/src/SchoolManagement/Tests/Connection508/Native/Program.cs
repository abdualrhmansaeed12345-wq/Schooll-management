using System.Security.Authentication;
using System.Text.Json;
using System.Text.Json.Nodes;
using SchoolManagement.Mobile;

// Actual explicit-trust handler/store; synthetic HTTPS, WebView and workspace
// boundaries shared with507. No production school data, credentials or service.
const string school = "SCH-FIRSTLINK", otherSchool = "SCH-OTHERZZ";
const string endpoint = "https://first-link.fixture.invalid/api/sync";
const string otherEndpoint = "https://other.fixture.invalid/api/sync";
var outcomes = new List<object>(); var failures = 0; var checks = 0;
ClientFixture507.Begin();
void Check(bool value, string message) { checks++; if (!value) throw new InvalidOperationException(message); }
JsonObject Request(string address = endpoint) => new() { ["action"] = "trust", ["schoolId"] = school, ["endpoint"] = address };
bool Ok(JsonObject? value) => value?["ok"]?.GetValue<bool>() == true;
void NoSave() => Check(HostedSchoolProfileStore489.Read(school) is null, "Unexpected hosted authority was saved");
async Task Run(string name, Func<Task> action)
{
    ClientFixture507.Case(name); string? error = null;
    try
    {
        await action();
        Check(ClientFixture507.ProtectedUnchanged(), "Existing database bytes changed");
        Check(ClientFixture507.WorkspaceWrites == 0 && ClientFixture507.CredentialWrites == 0 && ClientFixture507.Mounts == 0 && ClientFixture507.ApprovalCalls == 0, "Public linking crossed an account/data boundary");
        Check(SchoolDirectory449.Requests.Count == 0, "Explicit first link consulted or guessed a publisher destination");
        Check(SyncHttpTransport.Requests.All(r => r.Body.EnumerateObject().All(p => p.Name is "action" or "schoolId")), "A non-public field reached transport");
    }
    catch (Exception caught) { error = caught.Message; failures++; }
    outcomes.Add(new { name, passed = error is null, error });
}
await Run("explicit-link-public-proof-only", async () =>
{
    var reply = await new MainPage().Hosted(Request());
    Check(Ok(reply), "Exact public service did not link");
    Check(SyncHttpTransport.Requests.Select(r => WorkspacePolicy.Text(r.Body, "action")).SequenceEqual(new[] { "health", "account_route" }), "Missing exact-school public probes");
    Check(HostedSchoolProfileStore489.Read(school) == HostedSchoolProfile489.From(school, endpoint), "Expected public metadata was not saved");
});
foreach (var kind in new[] { "paired-local", "workspace-local", "workspace-other-endpoint", "saved-other-host" })
await Run("reject-" + kind, async () =>
{
    var prior = HostedSchoolProfile489.From(school, otherEndpoint);
    if (kind == "paired-local") HybridProfileStore435.Paired.Add(school);
    if (kind == "workspace-local") ClientFixture507.Seed(WorkspacePolicy.SchoolFile(school), new { settings = new { schoolCode = school, syncUrl = endpoint, localWorkspace435 = true } });
    if (kind == "workspace-other-endpoint") ClientFixture507.Seed(WorkspacePolicy.SchoolFile(school), new { settings = new { schoolCode = school, syncUrl = otherEndpoint } });
    if (kind == "saved-other-host") HostedSchoolProfileStore489.Save(prior);
    Check(!Ok(await new MainPage().Hosted(Request())), "Existing authority was converted");
    Check(SyncHttpTransport.Requests.Count == 0, "Conflicting authority reached transport");
    if (kind == "saved-other-host") Check(HostedSchoolProfileStore489.Read(school) == prior, "Prior hosted authority changed"); else NoSave();
});
foreach (var entry in new[] {
    ("http", "http://first-link.fixture.invalid/api/sync"),
    ("private-ip", "https://192.168.1.1:7443/api/sync"),
    ("userinfo", "https://name:synthetic@first-link.fixture.invalid/api/sync"),
    ("query", "https://first-link.fixture.invalid/api/sync?token=synthetic"),
    ("wrong-path", "https://first-link.fixture.invalid/other") })
await Run("reject-address-" + entry.Item1, async () =>
{
    Check(!Ok(await new MainPage().Hosted(Request(entry.Item2))), "Invalid public hosted address accepted");
    Check(SyncHttpTransport.Requests.Count == 0, "Invalid hosted address reached transport"); NoSave();
});
foreach (var fault in new[] { "wrong-school", "read-only", "tls" })
await Run("reject-proof-" + fault, async () =>
{
    SyncHttpTransport.Responder = (uri, body) =>
    {
        if (fault == "tls") throw new AuthenticationException("Synthetic TLS rejection508");
        if (WorkspacePolicy.Text(body, "action") == "account_route") return Task.FromResult(SyncHttpTransport.Json(new { ok = true, schoolId = otherSchool }));
        if (fault == "read-only") return Task.FromResult(SyncHttpTransport.Json(new { ok = true, hostedPrimary489Version = 1, hostedEndpoint489 = endpoint, storageWritable = false, syncAckVersion = 317 }));
        return Task.FromResult(SyncHttpTransport.Default(uri, body));
    };
    Check(!Ok(await new MainPage().Hosted(Request())), "Unconfirmed public proof accepted"); NoSave();
});
foreach (var kind in new[] { "epoch", "login", "document" })
await Run("reject-context-" + kind, async () =>
{
    var page = new MainPage();
    SyncHttpTransport.Responder = (uri, body) => { if (WorkspacePolicy.Text(body, "action") == "account_route") page.ChangeContext(kind); return Task.FromResult(SyncHttpTransport.Default(uri, body)); };
    Check(!Ok(await page.Hosted(Request())), "Stale public proof was saved after context changed"); NoSave();
});
foreach (var kind in new[] { "paired-local", "hosted" })
await Run("preserve-concurrent-" + kind, async () =>
{
    var prior = HostedSchoolProfile489.From(school, otherEndpoint);
    SyncHttpTransport.Responder = (uri, body) =>
    {
        if (WorkspacePolicy.Text(body, "action") == "account_route") { if (kind == "hosted") HostedSchoolProfileStore489.Save(prior); else HybridProfileStore435.Paired.Add(school); }
        return Task.FromResult(SyncHttpTransport.Default(uri, body));
    };
    Check(!Ok(await new MainPage().Hosted(Request())), "Concurrent authority was overwritten");
    if (kind == "hosted") Check(HostedSchoolProfileStore489.Read(school) == prior, "Concurrent hosted route changed"); else NoSave();
});
Console.WriteLine(JsonSerializer.Serialize(new { ok = failures == 0, cases = outcomes.Count, checks, failed = failures, actualNativeTrustHandler = true, actualProfileStore = true, syntheticTransportAndWorkspace = true, realDevice = false, realNetwork = false, outcomes }, new JsonSerializerOptions { WriteIndented = true }));
Environment.ExitCode = failures == 0 ? 0 : 1;
