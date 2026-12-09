using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using SchoolManagement.Mobile;

if (args.Length != 1) throw new InvalidOperationException("Expected one fresh nonce-owned fixture directory");
Fixture494.Begin(args[0]);
const string endpoint = "https://synthetic-audit494.example/api/sync", originalSchool = "SCH-AAAAAA", school = "SCH-BBBBBB", username = "owner494";
int checks = 0;
var cases = new List<string>();
var expectedGrants = new HashSet<string>(StringComparer.Ordinal);
void Check(bool value, string message) { checks++; if (!value) throw new Exception(message); }
void Grant(string id) { expectedGrants.Add(id); SchoolDataBinding476.Allowed.Add(id); }
JsonObject Draft(string id = school, string user = username) => new()
{
    ["settings"] = new JsonObject
    {
        ["schoolName"] = "Synthetic Hosted Draft 494", ["schoolCode"] = id, ["fixedSchoolCode"] = id,
        ["syncUrl"] = endpoint, ["syncApiUrl"] = endpoint, ["syncToken"] = "SK-SYNTHETIC494AAAAAAAAAAAA", ["syncEnabled"] = false,
        ["hostedDraft489"] = new JsonObject { ["version"] = 1, ["endpoint"] = endpoint, ["username"] = user, ["schoolId"] = id },
        ["hostedPrimary489"] = new JsonObject { ["version"] = 1, ["endpoint"] = endpoint, ["schoolId"] = id, ["mode"] = "hosted-primary489" },
        ["syncV6"] = new JsonObject { ["token"] = "SK-SYNTHETIC494AAAAAAAAAAAA", ["endpoint"] = endpoint, ["schoolId"] = id, ["enabled"] = false }
    },
    ["v12"] = new JsonObject { ["tenant"] = new JsonObject { ["schoolId"] = id, ["endpoint"] = endpoint, ["token"] = "SK-SYNTHETIC494AAAAAAAAAAAA", ["registered"] = false, ["revision"] = 0 } },
    ["users"] = new JsonArray(new JsonObject { ["id"] = 1, ["username"] = user, ["name"] = "Synthetic Owner", ["role"] = "admin", ["isFullAdmin"] = true, ["active"] = true,
        ["passwordChangedAt"] = "2026-11-04T00:00:00Z", ["passwordHash"] = "PBKDF2-SHA256$600000$" + new string('a', 64), ["passwordSalt"] = new string('b', 32) }),
    ["students"] = new JsonArray(), ["staff"] = new JsonArray(), ["attendance"] = new JsonArray()
};
JsonObject Request(string action, JsonObject? data = null, string user = username)
{
    var request = new JsonObject { ["action"] = action, ["endpoint"] = endpoint, ["username"] = user, ["schoolId"] = school };
    if (data is not null) request["database"] = data.DeepClone();
    return request;
}
string DraftPath(string user = username) => SchoolSqliteWorkspaceStore.DatabasePath(Fixture494.Current, HostedSchoolProfile489.DraftFile(endpoint, user));
void NoDatabase(JsonObject? response, string label)
{ Check(response?["ok"]?.GetValue<bool>() == false && response["database"] is null, label); }
async Task RunCase(string name, Func<Task> body)
{
    Fixture494.Case(name); expectedGrants.Clear(); Grant(originalSchool);
    var primary = SchoolSqliteWorkspaceStore.DatabasePath(Fixture494.Current, WorkspacePolicy.OfficialFile);
    Fixture494.WriteNew(primary, Encoding.UTF8.GetBytes("{\"settings\":{\"schoolCode\":\"SCH-AAAAAA\",\"syncUrl\":\"https://original-fixture.example/api/sync\"},\"students\":[{\"id\":77}],\"_localSyncAck317\":{\"operations\":[{\"id\":\"keep-pending494\",\"status\":\"Pending\",\"payloadHash\":\"unchanged\"}]}}"));
    var originalHash = Fixture494.Hash(primary);
    await body();
    Check(Fixture494.Hash(primary) == originalHash, name + ": original primary and pending bytes unchanged");
    Check(SchoolDataBinding476.Allowed.SetEquals(expectedGrants), name + ": no implicit admission changes");
    Check(SyncHttpTransport.Calls == 0, name + ": no HTTP invocation");
    Check(Fixture494.Mounts == 0 && Fixture494.CredentialWrites == 0 && Fixture494.PreferenceWrites == 0 && Fixture494.NotificationClears == 0, name + ": no mount, credentials, preference or notification side effect");
    Check(!Directory.Exists(Path.Combine(Fixture494.Current, "HostedSchoolProfiles489")), name + ": draft does not grant hosted trust");
    cases.Add(name);
}

await RunCase("approval-reload", async () =>
{
    var first = new MainPage(); var data = Draft();
    var denied = await first.Hosted(Request("draft-save", data));
    NoDatabase(denied, "unapproved staged draft must not be returned");
    Check(denied?["code"]?.GetValue<string>() == "DEVICE_APPROVAL_REQUIRED" && first.Approvals.SequenceEqual(new[] { school }), "prompt is for the staged identity");
    Check(SchoolSqliteWorkspaceStore.Writes == 1 && File.Exists(DraftPath()), "validated draft persisted exactly once before approval");
    var persisted = Fixture494.Hash(DraftPath());
    var reload = new MainPage(); var deniedRead = await reload.Hosted(Request("draft-read"));
    NoDatabase(deniedRead, "reloaded unapproved draft cannot be read");
    Check(reload.Approvals.SequenceEqual(new[] { school }) && Fixture494.Hash(DraftPath()) == persisted, "rejected approval/reload retains the SAME identity and bytes");
    Grant(school); var approvedReload = new MainPage(); var read = await approvedReload.Hosted(Request("draft-read"));
    Check(read?["ok"]?.GetValue<bool>() == true && JsonNode.DeepEquals(read["database"], data), "exact approval resumes the saved draft after reload");
    Check(approvedReload.Approvals.Count == 0 && SchoolSqliteWorkspaceStore.Writes == 1 && Fixture494.Hash(DraftPath()) == persisted, "no second authorization or replacement save after approval");
    var repeated = await approvedReload.Hosted(Request("draft-save", data));
    Check(repeated?["ok"]?.GetValue<bool>() == true && SchoolSqliteWorkspaceStore.Writes == 1 && Fixture494.Hash(DraftPath()) == persisted, "exact repeated save remains idempotent");
    var storedText = Encoding.UTF8.GetString(Fixture494.Read(DraftPath()));
    Check(!storedText.Contains("registrationInvite489", StringComparison.Ordinal) && !storedText.Contains("\"password\":", StringComparison.Ordinal) && !storedText.Contains("temporaryPassword", StringComparison.Ordinal), "staged record contains no invite or plaintext password");
});
await RunCase("wrong-school-grant", async () =>
{
    var page = new MainPage(); NoDatabase(await page.Hosted(Request("draft-save", Draft())), "initial gate");
    var before = Fixture494.Hash(DraftPath()); Grant("SCH-CCCCCC");
    var retry = new MainPage(); NoDatabase(await retry.Hosted(Request("draft-read")), "another school's admission cannot read this draft");
    Check(retry.Approvals.SequenceEqual(new[] { school }) && Fixture494.Hash(DraftPath()) == before, "wrong grant preserves original staged identity");
});
await RunCase("invalid-draft", async () =>
{
    var bad = Draft(); bad["students"] = new JsonArray(new JsonObject { ["id"] = 99 });
    var page = new MainPage(); NoDatabase(await page.Hosted(Request("draft-save", bad)), "business data is not a new-school draft");
    Check(!File.Exists(DraftPath()) && SchoolSqliteWorkspaceStore.Writes == 0 && page.Approvals.Count == 0, "invalid draft is rejected before persistence or approval");
});
await RunCase("changed-draft", async () =>
{
    var page = new MainPage(); NoDatabase(await page.Hosted(Request("draft-save", Draft())), "initial pending save");
    var before = Fixture494.Hash(DraftPath()); var changed = Draft(); changed["settings"]!["schoolName"] = "Competing change";
    NoDatabase(await new MainPage().Hosted(Request("draft-save", changed)), "changed draft cannot overwrite first winner");
    Check(Fixture494.Hash(DraftPath()) == before && SchoolSqliteWorkspaceStore.Writes == 1, "immutable staged draft");
});
await RunCase("competing-first-winner", async () =>
{
    var winner = Draft("SCH-CCCCCC"); var path = DraftPath(); string? winningHash = null;
    SchoolSqliteWorkspaceStore.AfterRead = file =>
    {
        if (file != path) return;
        SchoolSqliteWorkspaceStore.AfterRead = null;
        Fixture494.WriteNew(path, Encoding.UTF8.GetBytes(winner.ToJsonString())); winningHash = Fixture494.Hash(path);
    };
    NoDatabase(await new MainPage().Hosted(Request("draft-save", Draft())), "competing draft appearing after early read is rejected");
    Check(winningHash is not null && Fixture494.Hash(path) == winningHash && SchoolSqliteWorkspaceStore.Writes == 0, "creation-lock reread preserves the competing first winner");
});
await RunCase("creation-lock", async () =>
{
    var locked = Path.Combine(Fixture494.Current, HostedSchoolProfile489.DraftFile(endpoint, username) + ".creation489.lock"); Fixture494.AssertOwned(locked);
    using var held = new FileStream(locked, FileMode.CreateNew, FileAccess.ReadWrite, FileShare.None);
    NoDatabase(await new MainPage().Hosted(Request("draft-save", Draft())), "an existing creation lock blocks competing writes");
    Check(!File.Exists(DraftPath()) && SchoolSqliteWorkspaceStore.Writes == 0, "no draft is written through held lock");
});
await RunCase("quota", async () =>
{
    for (int index = 0; index < 32; index++) Fixture494.WriteNew(Path.Combine(Fixture494.Current, "school-hosted-draft489-" + index.ToString("x64") + ".db3"), Encoding.UTF8.GetBytes("{}"));
    var before = Directory.GetFiles(Fixture494.Current, "school-hosted-draft489-*.db3").ToDictionary(x => x, Fixture494.Hash);
    NoDatabase(await new MainPage().Hosted(Request("draft-save", Draft())), "33rd pending draft rejected");
    Check(SchoolSqliteWorkspaceStore.Writes == 0 && before.All(x => Fixture494.Hash(x.Key) == x.Value) && Directory.GetFiles(Fixture494.Current, "school-hosted-draft489-*.db3").Length == 32, "32-draft quota and existing bytes preserved");
});
await RunCase("paired-school", async () =>
{
    HybridProfileStore435.Paired.Add(school);
    NoDatabase(await new MainPage().Hosted(Request("draft-save", Draft())), "paired local school cannot be staged as hosted");
    Check(SchoolSqliteWorkspaceStore.Writes == 0 && !File.Exists(DraftPath()), "paired authority untouched");
});
await RunCase("existing-workspace", async () =>
{
    var existing = SchoolSqliteWorkspaceStore.DatabasePath(Fixture494.Current, WorkspacePolicy.SchoolFile(school));
    Fixture494.WriteNew(existing, Encoding.UTF8.GetBytes("{\"settings\":{\"schoolCode\":\"SCH-BBBBBB\",\"syncUrl\":\"" + endpoint + "\"}}")); var before = Fixture494.Hash(existing);
    NoDatabase(await new MainPage().Hosted(Request("draft-save", Draft())), "an existing school workspace cannot become a new draft");
    Check(SchoolSqliteWorkspaceStore.Writes == 0 && Fixture494.Hash(existing) == before && !File.Exists(DraftPath()), "existing target untouched");
});
await RunCase("logged-in", async () =>
{
    var page = new MainPage(); page.LogIn();
    NoDatabase(await page.Hosted(Request("draft-save", Draft())), "logged-in sessions cannot stage another school");
    Check(SchoolSqliteWorkspaceStore.Writes == 0 && !File.Exists(DraftPath()), "logged-in guard precedes staging");
});
await RunCase("demo", async () =>
{
    var page = new MainPage(); page.Demo();
    Check(await page.Hosted(Request("draft-save", Draft())) is null && SchoolSqliteWorkspaceStore.Writes == 0 && !File.Exists(DraftPath()), "demo cannot stage or expose a draft");
});

var report = new { ok = true, checks, cases, actualHostedHandler = true, actualWorkspaceReadSaveWrapper = true,
    durableFixtureFiles = true, sqliteExercised = false, syntheticAdmissionOnly = true,
    httpInvocations = 0, realNetworkUnavailable = true, productionKeysRead = false, runtimeHelpersLinked = false };
var bytes = JsonSerializer.SerializeToUtf8Bytes(report, new JsonSerializerOptions { WriteIndented = true });
var reportPath = Path.Combine(Fixture494.Root, "HOSTED_NATIVE494.json"); Fixture494.WriteNew(reportPath, bytes);
Console.WriteLine(JsonSerializer.Serialize(new { ok = true, checks, cases = cases.Count, report = reportPath, sha256 = Fixture494.Hash(reportPath) }));
