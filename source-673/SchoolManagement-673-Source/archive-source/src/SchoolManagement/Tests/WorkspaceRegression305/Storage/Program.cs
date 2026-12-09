using System.Text.Json;
using System.Text.Json.Nodes;
using SchoolManagement.Mobile;

if (args.Length != 1 || Directory.Exists(args[0])) throw new Exception("A new synthetic test directory is required.");
var directory = Path.GetFullPath(args[0]); Directory.CreateDirectory(directory);
const string school = "SCH-AAAAAA";
var checks = new List<string>();
void Check(bool value, string name) { if (!value) throw new Exception(name); checks.Add(name); }
JsonObject Data(string role) => new() {
    ["settings"] = new JsonObject { ["schoolCode"] = school, ["counter"] = 0, ["officeScoped"] = true,
        ["offlineAccount"] = new JsonObject { ["schoolId"] = school, ["username"] = "person", ["userId"] = "U1", ["installationId"] = "SYNTHETIC-305" } },
    ["users"] = new JsonArray(new JsonObject { ["id"] = "U1", ["username"] = "person", ["role"] = role, ["active"] = true }),
    ["v12"] = new JsonObject { ["tenant"] = new JsonObject { ["schoolId"] = school }, ["scopedBootstrap"] = true },
    ["grades"] = new JsonArray(new JsonObject { ["id"] = "G1", ["mark"] = 10 })
};
bool Valid(JsonElement value) => !WorkspacePolicy.Demo(value) && WorkspacePolicy.School(value) == school && WorkspacePolicy.AccountCache495(value, school, "person");
object Change(string[] path, JsonNode? value) => new { path, kind = "replace", json = value?.ToJsonString() ?? "null" };
byte[] Request(string sha, string id, params object[] changes) => JsonSerializer.SerializeToUtf8Bytes(new { version = 1, requestId = id, baseSha = sha, schoolId = school, isDemo = false, changes });
const long maximum = 96 * 1024 * 1024;
foreach (var role in new[] { "controller", "teacher", "parent", "student", "accountant", "cashier" }) {
    var path = Path.Combine(directory, role + ".db3");
    var original = Data(role);
    var sha = SchoolSqliteWorkspaceStore.Save(path, JsonSerializer.SerializeToUtf8Bytes(original), school, false, "1");
    var request = Request(sha, "edit-" + role, Change(["grades"], new JsonArray(new JsonObject { ["id"] = "G1", ["mark"] = 20 })));
    var receipt = SchoolSqliteWorkspaceStore.SaveParts403(path, request, school, false, "2", Valid, accountWorkspace: true);
    using (var saved = JsonDocument.Parse(SchoolSqliteWorkspaceStore.TryRead(path, maximum)!))
        Check(Valid(saved.RootElement) && saved.RootElement.GetProperty("grades")[0].GetProperty("mark").GetInt32() == 20, role + " partial save and reopen");
    Check(SchoolSqliteWorkspaceStore.SaveParts403(path, request, school, false, "3", Valid, accountWorkspace: true).AlreadyApplied, role + " same request retry is idempotent");
    foreach (var mutation in new[] {
        Change(["settings", "offlineAccount"], new JsonObject { ["schoolId"] = school, ["username"] = "other", ["userId"] = "U1", ["installationId"] = "SYNTHETIC-305" }),
        Change(["users"], new JsonArray(new JsonObject { ["id"] = "U1", ["username"] = "person", ["role"] = "admin" })),
        Change(["_localSync302"], new JsonObject { ["changes"] = new JsonArray() }),
        Change(["settings", "schoolCode"], JsonValue.Create("SCH-BBBBBB")),
        Change(["_localSyncAck317"], new JsonObject { ["operations"] = new JsonArray(new JsonObject { ["operationId"] = "IMMUTABLE", ["status"] = "Pending" }) })
    }) {
        var before = SchoolSqliteWorkspaceStore.TryRead(path, maximum)!;
        var rejected = false;
        try { SchoolSqliteWorkspaceStore.SaveParts403(path, Request(receipt.Sha, "bad-" + Guid.NewGuid().ToString("N"), mutation), school, false, "4", Valid, accountWorkspace: true); }
        catch (InvalidDataException) { rejected = true; }
        Check(rejected && before.SequenceEqual(SchoolSqliteWorkspaceStore.TryRead(path, maximum)!), role + " foreign identity/full state rejected atomically");
    }
}
Console.WriteLine(JsonSerializer.Serialize(new { ok = true, count = checks.Count, realSqlite = true, syntheticOnly = true, checks }));
