using System.Diagnostics;
using System.Reflection;
using System.Text.Json.Nodes;

var assembly = Assembly.Load("SchoolManagement.SyncApi");
var type = assembly.GetType("SchoolManagement.SyncApi.Infrastructure.NativeRules", true)!;
var rules = Activator.CreateInstance(type, true)!;
var run = type.GetMethod("RunAsync", BindingFlags.NonPublic | BindingFlags.Instance)!;
var fixtureDir = Path.GetFullPath(args.FirstOrDefault() ?? Path.Combine("artifacts", "SyncRepair461-20261027", "TeacherNotifications", "Fixtures"));
var passed = 0;
var failed = 0;
JsonObject Load(string name)
{
    var doc = JsonNode.Parse(File.ReadAllText(Path.Combine(fixtureDir, name + ".json")))!.AsObject();
    if (doc["format"]?.ToString() != "synthetic-teacher-notifications461") throw new Exception("Only generated synthetic fixtures are accepted.");
    return doc["input"]!.DeepClone().AsObject();
}
Task<JsonObject> Run(string method, JsonObject input) => (Task<JsonObject>)run.Invoke(rules, new object[] { method, input, CancellationToken.None })!;
void Check(string name, bool value)
{
    Console.WriteLine((value ? "PASS " : "FAIL ") + name);
    if (value) passed++; else failed++;
}
string Code(Exception error)
{
    while (error is TargetInvocationException && error.InnerException != null) error = error.InnerException;
    return error.GetType().GetProperty("Code", BindingFlags.Instance | BindingFlags.Public | BindingFlags.NonPublic)?.GetValue(error)?.ToString() ?? error.GetType().Name;
}
async Task Reject(string name, string method, JsonObject input, string? message = null)
{
    try { await Run(method, input); Check(name, false); }
    catch (Exception error)
    {
        Console.WriteLine("REJECT " + name + " | " + Code(error) + " | " + error.Message);
        Check(name, message is null || error.Message.Contains(message, StringComparison.Ordinal));
    }
}
foreach (var name in new[] { "clear-small", "clear-load" })
{
    var input = Load(name);
    var sw = Stopwatch.StartNew();
    try
    {
        var result = await Run("validate", input);
        Check(name + " actual bounded Jint accepts compact cutoff and audit", result["canonicalChanges350"] is JsonArray || result["database"] is JsonObject);
        Console.WriteLine($"MEASURE {name} | notices={input["before"]!["v12"]!["notifications"]!.AsArray().Count} | changes={input["changes"]!.AsArray().Count} | milliseconds={sw.ElapsedMilliseconds}");
    }
    catch (Exception error) { Console.WriteLine("ERROR " + name + " | " + Code(error) + " | " + error.Message); Check(name + " actual bounded Jint accepts compact cutoff and audit", false); }
}
var unauthorized = Load("clear-small");
unauthorized["actor"] = unauthorized["before"]!["users"]![1]!.DeepClone();
await Reject("teacher cannot clear school notices", "validate", unauthorized);
var portal = Load("teacher-request");
var accepted = (await Run("portal", portal))["database"]!.AsObject();
var first = accepted["v12"]!["leaveRequests"]![0]!.AsObject();
Check("native first staff request creates one record", accepted["v12"]!["leaveRequests"]!.AsArray().Count == 1);
first["status"] = "مرفوض";
foreach (var actorIndex in new[] { 1, 2 })
{
    var next = portal.DeepClone().AsObject();
    next["database"] = accepted.DeepClone();
    next["actor"] = accepted["users"]![actorIndex]!.DeepClone();
    var actorId = next["actor"]!["id"]!.ToString();
    next["operation"]!["id"] = "P-NATIVE-SECOND-" + actorId;
    next["operation"]!["userId"] = actorId;
    next["operation"]!["payload"]!["id"] = "REQ-NATIVE-SECOND-" + actorId;
    next["operation"]!["payload"]!["userId"] = actorId;
    await Reject("same staff rejected-day overlap " + actorId, "portal", next, "سبق تقديم");
}
var replay = portal.DeepClone().AsObject();
replay["database"] = accepted.DeepClone();
replay["operation"]!["payload"] = first.DeepClone();
replay["operation"]!["payload"]!["status"] = "قيد المراجعة";
var replayResult = (await Run("portal", replay))["database"]!.AsObject();
Check("original immutable replay retains rejection without duplicate record", replayResult["v12"]!["leaveRequests"]!.AsArray().Count == 1 && replayResult["v12"]!["leaveRequests"]![0]!["status"]!.ToString() == "مرفوض");
Check("original replay creates no duplicate notification", replayResult["v12"]!["notifications"]!.AsArray().Count == accepted["v12"]!["notifications"]!.AsArray().Count);
var other = first.DeepClone().AsObject();
other["id"] = "REQ-SAME-STAFF-OTHER-USER";
other["userId"] = "TU2";
accepted["v12"]!["leaveRequests"]!.AsArray().Add(other);
var foreign = first.DeepClone().AsObject();
foreign["id"] = "REQ-FOREIGN-STAFF";
foreign["userId"] = "TU3";
foreign["staffId"] = "ST2";
accepted["v12"]!["leaveRequests"]!.AsArray().Add(foreign);
var projected = (await Run("project", new JsonObject { ["database"] = accepted.DeepClone(), ["actor"] = accepted["users"]![1]!.DeepClone() }))["database"]!;
Check("rule projection hides requests belonging to both other accounts", projected["v12"]!["leaveRequests"]!.AsArray().Count == 1 && projected["v12"]!["leaveRequests"]![0]!["userId"]!.ToString() == "TU1");
var scopeChecks = NotificationClearScopeChecks461.Run(rules, type: type, small: Load("clear-small"), future: Load("clear-future"), legacy: Load("clear-legacy"), load: Load("clear-load"));
passed += scopeChecks.Passed; failed += scopeChecks.Failed;
var gateChecks = NotificationAnnouncementGateChecks461.Run(assembly, Load("clear-future"));
passed += gateChecks.Passed; failed += gateChecks.Failed;
Console.WriteLine($"RESULT passed={passed} failed={failed}");
Environment.ExitCode = failed == 0 ? 0 : 1;
