using System.Diagnostics;
using System.Reflection;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using Jint;

var passed = 0;
var failures = new List<string>();
var assembly = Assembly.Load("SchoolManagement.SyncApi");
var rulesType = assembly.GetType("SchoolManagement.SyncApi.Infrastructure.NativeRules", true)!;
var projector = rulesType.GetMethod("AccountScope460", BindingFlags.NonPublic | BindingFlags.Static)
    ?? throw new Exception("Account scope method is missing.");
JsonObject Scope(JsonObject value) => (JsonObject)projector.Invoke(null, new object[] { value })!;
void Check(string name, bool success)
{
    if (success) { passed++; Console.WriteLine("PASS " + name); }
    else { failures.Add(name); Console.WriteLine("FAIL " + name); }
}
JsonObject Change(params JsonNode?[] path) => new()
{
    ["path"] = new JsonArray(path), ["beforeExists"] = true, ["afterExists"] = true,
    ["before"] = "Synthetic User 1", ["after"] = "Updated synthetic user"
};
JsonObject Fixture(int users = 5, int modules = 4)
{
    JsonObject Rights()
    {
        var rights = new JsonObject();
        for (var n = 0; n < modules; n++) rights["module" + n] = new JsonObject
        {
            ["view"] = true, ["add"] = false, ["edit"] = false, ["delete"] = false,
            ["print"] = true, ["export"] = false, ["approve"] = false, ["publish"] = false
        };
        return rights;
    }
    var accounts = new JsonArray();
    for (var n = 0; n < users; n++) accounts.Add(new JsonObject
    {
        ["id"] = "U" + n, ["username"] = "synthetic" + n, ["name"] = "Synthetic User " + n,
        ["role"] = n == 0 ? "admin" : "parent", ["isFullAdmin"] = n == 0, ["active"] = true,
        ["guardianId"] = "G" + n, ["studentId"] = "S" + n, ["staffId"] = "STAFF" + n,
        ["teacherId"] = "TEACHER" + n, ["branchId"] = "", ["officePermissions"] = new JsonObject { ["view"] = true },
        ["permissions"] = Rights(), ["v12Permissions"] = Rights(), ["permissionsV1393T"] = Rights()
    });
    var before = new JsonObject
    {
        ["users"] = accounts, ["settings"] = new JsonObject { ["academicYearId"] = "YEAR1", ["financialYearId"] = "FY1" },
        ["years"] = new JsonArray(new JsonObject { ["id"] = "YEAR1", ["name"] = "Synthetic year", ["active"] = true }),
        ["financialYears"] = new JsonArray(), ["students"] = new JsonArray(), ["guardians"] = new JsonArray(),
        ["classes"] = new JsonArray(), ["subjects"] = new JsonArray(), ["classSubjects"] = new JsonArray(),
        ["v12"] = new JsonObject()
    };
    var after = before.DeepClone().AsObject();
    after["users"]![1]!["name"] = "Updated synthetic user";
    return new JsonObject
    {
        ["before"] = before, ["after"] = after, ["actor"] = accounts[0]!.DeepClone(),
        ["changes"] = new JsonArray(Change("users", new JsonObject { ["id"] = "U1" }, "name")),
        ["operationId"] = "OP-20261027-synthetic-account-scope460", ["compactValidation350"] = true
    };
}
JsonObject Copy(JsonObject value) => value.DeepClone().AsObject();
var input = Fixture();
var original = input.ToJsonString();
var view = Scope(input);
Check("scopes a keyed update and preserves the original full input", !ReferenceEquals(input, view) && input.ToJsonString() == original);
foreach (var side in new[] { "before", "after" })
{
    Check("retains actor, target and complete audit delta " + side,
        JsonNode.DeepEquals(view[side]!["users"]![0], input[side]!["users"]![0]) &&
        JsonNode.DeepEquals(view[side]!["users"]![1], input[side]!["users"]![1]) &&
        JsonNode.DeepEquals(view["changes"], input["changes"]));
    var other = view[side]!["users"]![2]!.AsObject();
    Check("omits only immutable permission trees " + side,
        !other.ContainsKey("permissions") && !other.ContainsKey("v12Permissions") && !other.ContainsKey("permissionsV1393T") &&
        other["guardianId"]!.ToString() == "G2" && other["studentId"]!.ToString() == "S2" &&
        other["staffId"]!.ToString() == "STAFF2" && other["teacherId"]!.ToString() == "TEACHER2" &&
        JsonNode.DeepEquals(other["officePermissions"], input[side]!["users"]![2]!["officePermissions"]));
}
Check("keeps authenticated actor and total account set", JsonNode.DeepEquals(view["actor"], input["actor"]) &&
    view["before"]!["users"]!.AsArray().Count == input["before"]!["users"]!.AsArray().Count);
void Refused(string name, Action<JsonObject> alter)
{
    var sample = Copy(input); alter(sample); Check(name, ReferenceEquals(sample, Scope(sample)));
}
Refused("does not scope whole account collections", x => x["changes"] = new JsonArray(Change("users")));
Refused("does not scope account creation", x => x["changes"] = new JsonArray(new JsonObject
    { ["path"] = new JsonArray("users", new JsonObject { ["id"] = "NEW" }), ["beforeExists"] = false, ["afterExists"] = true }));
Refused("does not scope account deletion", x => x["changes"] = new JsonArray(new JsonObject
    { ["path"] = new JsonArray("users", new JsonObject { ["id"] = "U1" }), ["beforeExists"] = true, ["afterExists"] = false }));
Refused("does not scope malformed user selector", x => x["changes"]![0]!["path"]![1] = "U1");
Refused("does not scope absent target identity", x => x["changes"]![0]!["path"]![1]!["id"] = "MISSING");
Refused("does not scope actor missing from stored users", x => x["actor"]!["id"] = "MISSING");
Refused("does not scope duplicate account identities", x => x["after"]!["users"]![2]!["id"] = "U1");
Refused("does not scope account count changes", x => x["after"]!["users"]!.AsArray().RemoveAt(3));
Refused("detects undeclared permission mutation", x => x["after"]!["users"]![2]!["permissions"]!["module0"]!["approve"] = true);
Refused("detects undeclared identity mutation", x => x["after"]!["users"]![2]!["guardianId"] = "OTHER");
Refused("does not scope unknown validation mode", x => x["compactValidation350"] = false);
foreach (var root in new[] { "students", "guardians", "grades", "invoices", "transportAssignments", "bookDistributions", "settings" })
    Refused("rejects mixed domain " + root, x => x["changes"]!.AsArray().Add(Change(root, new JsonObject { ["id"] = "X" })));
foreach (var extension in new[] { "notifications", "roleTemplates250", "registrationPeriods", "dataChangeRequests", "leaveRequests", "gradeSubmissions", "unknown" })
    Refused("rejects mixed extension " + extension, x => x["changes"]!.AsArray().Add(Change("v12", extension, new JsonObject { ["id"] = "X" })));
foreach (var extension in new[] { "roleAudit", "roleAudit250", "roleAudit292", "rolePermissionAudit292", "operationLedger", "auditChain", "operationCount", "schoolLicenseUsage" })
{
    var audited = Copy(input); audited["changes"]!.AsArray().Add(Change("v12", extension, new JsonObject { ["id"] = "AUDIT" }));
    Check("preserves supported audit side effect " + extension, !ReferenceEquals(audited, Scope(audited)) &&
        JsonNode.DeepEquals(audited["changes"], Scope(audited)["changes"]));
}
var permissionsEdit = Copy(input);
permissionsEdit["after"]!["users"]![1]!["permissions"]!["module0"]!["approve"] = true;
permissionsEdit["changes"]!.AsArray().Add(new JsonObject
{
    ["path"] = new JsonArray("users", new JsonObject { ["id"] = "U1" }, "permissions", "module0", "approve"),
    ["beforeExists"] = true, ["afterExists"] = true, ["before"] = false, ["after"] = true
});
Check("retains every target grant for the original authorization guards",
    JsonNode.DeepEquals(Scope(permissionsEdit)["after"]!["users"]![1], permissionsEdit["after"]!["users"]![1]));
var duplicate = Copy(input);
duplicate["after"]!["users"]![1]!["username"] = "synthetic2";
duplicate["changes"]!.AsArray().Add(Change("users", new JsonObject { ["id"] = "U1" }, "username"));
var snapshotValidator = assembly.GetType("SchoolManagement.SyncApi.Infrastructure.SnapshotValidator", true)!
    .GetMethod("Validate", BindingFlags.Public | BindingFlags.NonPublic | BindingFlags.Static)!;
try
{
    snapshotValidator.Invoke(null, new object?[] { duplicate["after"], new HashSet<string> { "users" }, duplicate["before"], null });
    Check("original uniqueness guard rejects duplicate username", false);
}
catch (TargetInvocationException error)
{
    Check("original uniqueness guard rejects duplicate username",
        error.InnerException?.GetType().GetProperty("Code", BindingFlags.Instance | BindingFlags.Public | BindingFlags.NonPublic)?.GetValue(error.InnerException)?.ToString() == "ACCOUNT_USERNAME_DUPLICATE");
}
var serviceType = assembly.GetType("SchoolManagement.SyncApi.Services.NativeSyncService", true)!;
var actorType = serviceType.GetNestedType("Actor", BindingFlags.NonPublic)!;
var unprivilegedUser = new JsonObject { ["id"] = "U1", ["role"] = "teacher", ["active"] = true };
var unprivileged = Activator.CreateInstance(actorType, BindingFlags.Instance | BindingFlags.Public | BindingFlags.NonPublic,
    null, new object[] { "SYNTHETIC", "Synthetic school", 0L, unprivilegedUser, false, "SYNTHETIC" }, null);
try
{
    serviceType.GetMethod("RequireAdmin", BindingFlags.NonPublic | BindingFlags.Static)!.Invoke(null, new[] { unprivileged });
    Check("original full-admin authorization still rejects a teacher", false);
}
catch (TargetInvocationException error)
{
    Check("original full-admin authorization still rejects a teacher",
        error.InnerException?.GetType().GetProperty("Code", BindingFlags.Instance | BindingFlags.Public | BindingFlags.NonPublic)?.GetValue(error.InnerException)?.ToString() == "FULL_ADMIN_REQUIRED");
}
var ruleInstance = Activator.CreateInstance(rulesType, true)!;
var run = rulesType.GetMethod("RunAsync", BindingFlags.NonPublic | BindingFlags.Instance)!;
async Task<JsonObject> Validate(JsonObject value) =>
    await (Task<JsonObject>)run.Invoke(ruleInstance, new object[] { "validate", value, CancellationToken.None })!;
try
{
    var result = await Validate(Copy(input));
    Check("complete original Jint guards accept the scoped account update", result["canonicalChanges350"] is JsonArray);
}
catch (Exception error)
{
    Check("complete original Jint guards accept the scoped account update", false);
    Console.WriteLine("RULE_ERROR " + error.Message);
}
if (args.Contains("--load"))
{
    var large = Fixture(1000, 80);
    var beforeWire = large.ToJsonString(new JsonSerializerOptions { Encoder = System.Text.Encodings.Web.JavaScriptEncoder.UnsafeRelaxedJsonEscaping });
    var projected = Scope(large);
    var afterWire = projected.ToJsonString();
    Console.WriteLine(JsonSerializer.Serialize(new { accounts = 1000, modulesPerTree = 80,
        beforeUtf8Bytes = Encoding.UTF8.GetByteCount(beforeWire), scopedUtf8Bytes = Encoding.UTF8.GetByteCount(afterWire) }));
    Check("large unrelated permission trees stay in original input", large["before"]!["users"]![299]!["permissions"] is JsonObject);
    Check("bounded view reduces large input by at least 90 percent", afterWire.Length < beforeWire.Length / 10);
    var oldMemoryExceeded = false; var baselinePhase = "initialization"; JsonObject? baselineResult = null;
    try
    {
        var originalEngine = new Engine(options => options.LimitMemory(320L * 1024 * 1024)
            .TimeoutInterval(TimeSpan.FromSeconds(12)).MaxStatements(12_000_000).LimitRecursion(100));
        originalEngine.Execute("globalThis.window=globalThis;");
        originalEngine.SetValue("__nativeRulePhase350", new Action<string>(value => baselinePhase = value));
        originalEngine.Execute("globalThis.__nativeMicrotasks346=[];globalThis.queueMicrotask=function(callback){__nativeMicrotasks346.push(callback);};");
        originalEngine.Execute("globalThis.structuredClone=function(value){return value===undefined?undefined:JSON.parse(JSON.stringify(value));};");
        var sources = (Prepared<Acornima.Ast.Script>[])rulesType.GetField("_sources", BindingFlags.Instance | BindingFlags.NonPublic)!.GetValue(ruleInstance)!;
        foreach (var source in sources) originalEngine.Execute(source);
        originalEngine.SetValue("__originalAccountInput460", beforeWire);
        baselineResult = JsonNode.Parse(originalEngine.Evaluate("JSON.stringify(SchoolNativeApi337.validate(JSON.parse(__originalAccountInput460)))").AsString())!.AsObject();
    }
    catch (Jint.Runtime.MemoryLimitExceededException) { oldMemoryExceeded = true; Console.WriteLine("BASELINE_MEMORY_PHASE " + baselinePhase); }
    catch (Exception error) { Console.WriteLine("BASELINE_ERROR " + error.GetType().Name + ": " + error.Message); }
    Console.WriteLine(JsonSerializer.Serialize(new { baselineStatus = baselineResult is not null ? "accepted" : oldMemoryExceeded ? "memory-rejected" : "unexpected-error", baselinePhase }));
    var timer = Stopwatch.StartNew();
    try
    {
        var result = await Validate(large);
        Check("same large input passes complete Jint guards within unchanged memory limit", result["canonicalChanges350"] is JsonArray);
        Check("complete guard output agrees with original input or original hits only its memory budget",
            baselineResult is not null ? JsonNode.DeepEquals(baselineResult, result) : oldMemoryExceeded);
        Check("full large source image remains unchanged after validation", beforeWire == large.ToJsonString(new JsonSerializerOptions { Encoder = System.Text.Encodings.Web.JavaScriptEncoder.UnsafeRelaxedJsonEscaping }));
    }
    catch (Exception error)
    {
        Check("same large input passes complete Jint guards within unchanged memory limit", false);
        Console.WriteLine("LOAD_ERROR " + error.Message);
    }
    timer.Stop();
    Console.WriteLine(JsonSerializer.Serialize(new { boundedValidationMilliseconds = timer.ElapsedMilliseconds }));
}
Console.WriteLine(JsonSerializer.Serialize(new { passed, failed = failures.Count, failures }));
Environment.ExitCode = failures.Count == 0 ? 0 : 1;
