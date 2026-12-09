using System.Diagnostics;
using System.Reflection;
using System.Text.Json.Nodes;
using Jint;

var root = Path.GetFullPath(args.Length > 0 ? args[0] : "../..");
var assembly = Assembly.Load("SchoolManagement.SyncApi");
var flags = BindingFlags.NonPublic | BindingFlags.Public | BindingFlags.Static | BindingFlags.Instance;
var rulesType = assembly.GetType("SchoolManagement.SyncApi.Infrastructure.NativeRules", true)!;
var rules = Activator.CreateInstance(rulesType, true)!;
var run = rulesType.GetMethod("RunAsync", flags)!;
var projection = assembly.GetType("SchoolManagement.SyncApi.Infrastructure.OfficeReadProjection465", true)!.GetMethod("RunAsync", flags)!;
var results = new JsonArray();
var checks = 0;
void Check(bool condition, string name)
{
    if (!condition) throw new Exception(name);
    checks++;
    Console.WriteLine("PASS " + name);
}
Task<JsonObject> Raw(string method, JsonObject input, CancellationToken ct = default) =>
    (Task<JsonObject>)run.Invoke(rules, [method, input, ct])!;
Task<JsonObject> Project(JsonObject input, CancellationToken ct = default) =>
    (Task<JsonObject>)projection.Invoke(null, [rules, input, ct])!;
var fixtures = JsonNode.Parse(File.ReadAllText(Path.Combine(root, "Tests/SyncMedia454/office-native-fixtures454.json")))!;
Check(fixtures["syntheticOnly"]!.GetValue<bool>() && !fixtures["productionTouched"]!.GetValue<bool>(), "synthetic fixtures only");
foreach (var fixture in fixtures["cases"]!.AsArray().OfType<JsonObject>())
{
    var input = fixture["input"]!.DeepClone().AsObject();
    var original = input.DeepClone();
    var method = fixture["method"]!.ToString();
    var output = method == "officeProject403" ? await Project(input) : await Raw(method, input);
    foreach (var assertion in fixture["assertions"]!.AsArray().OfType<JsonObject>())
    {
        JsonNode? value = output;
        foreach (var token in assertion["path"]!.ToString().Split('/').Skip(1))
            value = value![token.Replace("~1", "/").Replace("~0", "~")];
        Check(JsonNode.DeepEquals(value, assertion["equals"]), fixture["name"] + " preserves historical authorized output");
    }
    Check(JsonNode.DeepEquals(input, original), fixture["name"] + " leaves original input intact");
}
foreach (var role in new[] { "accountant", "controller", "viceprincipal", "photo authorized" })
{
    var fixture = fixtures["cases"]!.AsArray().Single(f => f!["name"]!.ToString() == role + " exact authorized projection")!;
    var input = fixture["input"]!.DeepClone().AsObject();
    var data = input["database"]!.AsObject();
    var source = data["students"]![0]!.DeepClone().AsObject();
    var enrollment = data["enrollments"]![0]!.DeepClone().AsObject();
    data["students"] = new JsonArray();
    data["enrollments"] = new JsonArray();
    var photo = "data:image/png;base64," + new string('A', 24000);
    for (var i = 0; i < 2000; i++)
    {
        var student = source.DeepClone().AsObject();
        student["id"] = "S465-" + i;
        student["name"] = "Synthetic pupil " + i;
        student["photo"] = photo + i;
        student.Remove("photoData");
        student.Remove("photoUrl");
        data["students"]!.AsArray().Add(student);
        var row = enrollment.DeepClone().AsObject();
        row["id"] = "E465-" + i;
        row["studentId"] = "S465-" + i;
        data["enrollments"]!.AsArray().Add(row);
    }
    var original = input.DeepClone();
    var clock = Stopwatch.StartNew();
    var output = await Project(input);
    clock.Stop();
    Check(JsonNode.DeepEquals(input, original), role + " 2000 pupils input preserved");
    Check(output["database"]!["students"]!.AsArray().Count == 2000, role + " full authorized roster preserved");
    var expectedPhoto = fixture["assertions"]![0]!["equals"]!["database"]!["students"]![0]!.AsObject().ContainsKey("photo");
    Check(output["database"]!["students"]!.AsArray().All(r => expectedPhoto
        ? r!["photo"]!.ToString() == photo + r["id"]!.ToString()[5..]
        : !r!.AsObject().ContainsKey("photo")), role + " photo permissions and original identity preserved");
    Check(!output.ToJsonString().Contains("office-read465:"), role + " no ephemeral markers escape");
    results.Add(new JsonObject { ["role"] = role, ["students"] = 2000, ["photoBytesPerStudent"] = 24000, ["elapsedMs"] = clock.Elapsed.TotalMilliseconds });
    GC.Collect();
}
var account = fixtures["cases"]!.AsArray().Single(f => f!["name"]!.ToString() == "accountant exact authorized projection")!["input"]!.DeepClone().AsObject();
var actor = account["database"]!["users"]!.AsArray().Single(u => u!["id"]!.ToString() == account["actor"]!["id"]!.ToString())!.AsObject();
foreach (var field in new[] { "passwordChangedAt", "firstLoginCompletedAt", "passwordSetupVersion", "passwordVersion", "passwordResetAt", "passwordResetRequestedAt" })
    actor[field] = field.EndsWith("Version") ? JsonValue.Create(2) : JsonValue.Create("2026-10-30T12:00:00Z");
actor["mustChangePassword"] = false;
actor["forcePasswordChange"] = false;
var completed = await Project(account);
foreach (var field in new[] { "passwordChangedAt", "firstLoginCompletedAt", "passwordSetupVersion", "passwordVersion", "passwordResetAt", "passwordResetRequestedAt", "mustChangePassword", "forcePasswordChange" })
    Check(JsonNode.DeepEquals(completed["user"]![field], actor[field]), "first-login/reset witness survives office bootstrap: " + field);
using (var cancellation = new CancellationTokenSource())
{
    cancellation.Cancel();
    var original = account.DeepClone();
    try { await Project(account, cancellation.Token); throw new Exception("Cancelled request accepted"); }
    catch (OperationCanceledException) { Check(JsonNode.DeepEquals(account, original), "cancelled projection preserves input and releases engine gate"); }
}
Check((await Project(account))["ok"]?.ToString() != "false", "next fresh engine succeeds after cancellation");
account["database"]!["staff"]!.AsArray().Add(new JsonObject { ["id"] = "STAFF465", ["name"] = "Synthetic visible staff", ["active"] = true });
account["database"]!["staffYears"] = new JsonArray(
    new JsonObject { ["id"] = "VISIBLE465", ["staffId"] = "STAFF465", ["yearId"] = "Y1", ["active"] = true },
    new JsonObject { ["id"] = "OUTSIDE465", ["staffId"] = "UNKNOWN465", ["yearId"] = "OTHER465", ["active"] = true, ["privateValue"] = "must not escape" });
var roster = (await Project(account))["database"]!["staffYears"]!.AsArray();
Check(roster.Count == 1 && roster[0]!["id"]!.ToString() == "VISIBLE465", "office payroll receives only visible staff/year membership witnesses");
Check(roster[0]!.AsObject().All(p => new[] { "id", "staffId", "yearId", "active", "deletedAt", "cancelledAt", "cancelled", "status" }.Contains(p.Key)), "office roster emits only payroll membership fields");
var ruleSource = File.ReadAllText(Path.Combine(root, "ServerV2/SchoolManagement.SyncApi/Infrastructure/NativeRules.cs"));
var preparedList = ruleSource[ruleSource.IndexOf("private readonly Prepared")..ruleSource.IndexOf("}.Select(name")];
var scripts = System.Text.RegularExpressions.Regex.Matches(preparedList, "\"([a-zA-Z0-9_-]+)\"")
    .Select(m => Engine.PrepareScript(File.ReadAllText(Path.Combine(AppContext.BaseDirectory, "BusinessRules", m.Groups[1].Value + ".js")))).ToArray();
void Replay(JsonObject input, string expression, string name, bool accept)
{
    Exception? error = null;
    try
    {
        var engine = new Engine(o => o.LimitMemory(320L * 1024 * 1024).TimeoutInterval(TimeSpan.FromSeconds(12)).MaxStatements(12_000_000).LimitRecursion(100));
        engine.Execute("globalThis.window=globalThis;globalThis.__nativeMicrotasks346=[];globalThis.queueMicrotask=f=>__nativeMicrotasks346.push(f);globalThis.structuredClone=x=>x===undefined?undefined:JSON.parse(JSON.stringify(x));");
        foreach (var script in scripts) engine.Execute(script);
        engine.SetValue("__fixture465", input.ToJsonString());
        engine.Evaluate("(()=>{const x=JSON.parse(__fixture465);return JSON.stringify(" + expression + ");})()");
    }
    catch (Exception ex) { error = ex; }
    Check((error is null) == accept, name + (error is null ? " accepted" : " rejected: " + error.Message));
}
var registration = JsonNode.Parse(File.ReadAllText(Path.Combine(root, "artifacts/LastUpdate465/Registration/REGISTRATION_INSTALLMENTS465.json")))!;
foreach (var fixture in registration["fixtures"]!.AsArray())
{
    var input = fixture!["input"]!.DeepClone().AsObject();
    Replay(input, "SchoolNativeRegistration392.validate(x)", fixture["name"]!.ToString(), true);
    input["after"]!["invoices"]!.AsArray().Single(i => i!["id"]!.ToString() == "INV-REG-QA465")!["request"]!["discount"] = 1;
    Replay(input, "SchoolNativeRegistration392.validate(x)", fixture["name"] + " forged invoice", false);
}
var transport = JsonNode.Parse(File.ReadAllText(Path.Combine(root, "artifacts/LastUpdate465/TransportStaff/TRANSPORT_FIXTURES465.json")))!.AsArray();
foreach (var fixture in transport.OfType<JsonObject>())
    Replay(fixture, "SchoolNativeTransport337.validate(x.before,x.after,x.actor)", "transport " + fixture["name"], true);
var headFixture = JsonNode.Parse(File.ReadAllText(Path.Combine(root, "artifacts/LastUpdate465/Integration/CLASS_HEAD_FIXTURE465.json")))!;
var headInput = headFixture["input"]!.DeepClone().AsObject();
var headView = (await Raw("project", headInput))["database"]!.AsObject();
Check(headView["students"]!.AsArray().Select(s => s!["id"]!.ToString()).SequenceEqual(new[] { "S1", "S2" }), "native linked-student head sees exactly its current class roster");
var peer465 = headView["students"]!.AsArray().Single(s => s!["id"]!.ToString() == "S2")!.AsObject();
Check(!peer465.ContainsKey("phone") && !peer465.ContainsKey("photo") && !peer465.ContainsKey("balance"), "native head roster keeps peer personal and financial fields private");
foreach (var key in new[] { "grades", "monthlyAssessments", "invoices" })
    Check(headView[key]!.AsArray().All(r => r!["studentId"]!.ToString() != "S2"), "native head cannot see peer " + key);
var payrollFixture = JsonNode.Parse(File.ReadAllText(Path.Combine(root, "artifacts/LastUpdate465/Integration/PAYROLL_CLOSE_FIXTURE465.json")))!;
var closeInput = payrollFixture["input"]!.DeepClone().AsObject();
var closeProof = await Raw("validate", closeInput);
Check(closeProof["lifecycle349"]?.ToString() == "true", "compiled C#/Jint complete year replay accepts selected-staff closing and its balanced journal");
File.WriteAllText(Path.Combine(root, "artifacts/LastUpdate465/Auth/NATIVE_AUTH465.json"), new JsonObject
{
    ["ok"] = true, ["checks"] = checks, ["actualCSharpJint"] = true, ["syntheticOnly"] = true,
    ["productionTouched"] = false, ["physicalAndroidTest"] = false, ["largeRoster"] = results
}.ToJsonString(new() { WriteIndented = true }));
Console.WriteLine("PASS " + checks + " compiled C#/Jint office checks");
