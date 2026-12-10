using System.Diagnostics;
using System.Reflection;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;

// Production rule assembly only. No API host, database, process, network,
// operating-system integration, trust override or live data access is created.
var root = Path.GetFullPath(args.Length >= 1 ? args[0] : "../..");
var diagnosticOnly495 = args.Length == 2 && args[1] == "--diagnose-office-memory495";
if (args.Length > 2 || args.Length == 2 && !diagnosticOnly495) throw new ArgumentException("Source root and optional --diagnose-office-memory495 only.");
var fixtures = JsonNode.Parse(File.ReadAllText(Path.Combine(root, "Tests/Office495/fixtures495.json")))!.AsObject();
if (fixtures["syntheticOnly"]?.ToString() != "true" || fixtures["productionTouched"]?.ToString() != "false")
    throw new InvalidDataException("Synthetic fixture declaration required.");
var assembly = Assembly.Load("SchoolManagement.SyncApi");
const BindingFlags flags = BindingFlags.NonPublic | BindingFlags.Public | BindingFlags.Static | BindingFlags.Instance;
var rulesType = assembly.GetType("SchoolManagement.SyncApi.Infrastructure.NativeRules", true)!;
var projectionType = assembly.GetType("SchoolManagement.SyncApi.Infrastructure.OfficeReadProjection465", true)!;
var serviceType = assembly.GetType("SchoolManagement.SyncApi.Services.NativeSyncService", true)!;
var deltaType = assembly.GetType("SchoolManagement.SyncApi.Infrastructure.JsonDelta", true)!;
var rules = Activator.CreateInstance(rulesType, true)!;
var run = rulesType.GetMethod("RunAsync", flags, [typeof(string), typeof(JsonObject), typeof(CancellationToken)])!;
var project = projectionType.GetMethod("RunAsync", flags, [rulesType, typeof(JsonObject), typeof(CancellationToken)])!;
var plan = projectionType.GetMethod("PlanInput495", flags, [typeof(JsonObject), typeof(JsonObject)])!;
var fieldChanges = serviceType.GetMethod("OfficeFieldChanges403", flags, [typeof(JsonArray)])!;
var gradeChanges = serviceType.GetMethod("OfficeGradeValidationChanges495", flags, [typeof(JsonObject), typeof(JsonObject), typeof(JsonArray)])!;
var partition = rulesType.GetMethod("GradePublications425", flags, [typeof(JsonObject)])!;
var apply = deltaType.GetMethod("Apply", flags, [typeof(JsonNode), typeof(JsonElement)])!;
var isAdmin = serviceType.GetMethod("IsAdmin", flags, [typeof(JsonObject)])!;
var checks = 0;
var durations = new JsonArray();
void Check(bool passed, string name)
{
    if (!passed) throw new InvalidOperationException(name);
    checks++; Console.WriteLine("PASS " + name);
}
string Hash(JsonNode node) => Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(node.ToJsonString()))).ToLowerInvariant();
Task<JsonObject> Raw(string method, JsonObject input, CancellationToken ct = default) => (Task<JsonObject>)run.Invoke(rules, [method, input, ct])!;
Task<JsonObject> Project(JsonObject input, CancellationToken ct = default) => (Task<JsonObject>)project.Invoke(null, [rules, input, ct])!;
JsonObject Plan(JsonObject database, JsonObject actor) => (JsonObject)plan.Invoke(null, [database, actor])!;

var nativeSource = File.ReadAllText(Path.Combine(root, "ServerV2/SchoolManagement.SyncApi/Infrastructure/NativeRules.cs"));
using var diagnosticFiles495 = diagnosticOnly495 ? new DiagnosticFiles495([
    Path.Combine(root, "ServerV2/SchoolManagement.SyncApi/BusinessRules/native-api337-office.js"),
    Path.Combine(AppContext.BaseDirectory, "BusinessRules/native-api337-office.js")]) : null;
if (diagnosticOnly495)
{
    // Diagnostic instance only: no source/assembly file is edited. Keep the
    // actual media deferrer, fresh engine, constraints and complete fixture.
    // The existing callback accepts this diagnostic prefix through its
    // year-close-* phase branch; no year-close action is invoked.
    var file = Path.Combine(AppContext.BaseDirectory, "BusinessRules/native-api337-office.js");
    var script = File.ReadAllText(file);
    if (script != File.ReadAllText(Path.Combine(root, "ServerV2/SchoolManagement.SyncApi/BusinessRules/native-api337-office.js")))
        throw new InvalidDataException("Diagnostic rule does not match source.");
    void Mark(string needle, string phase)
    {
        if (script.IndexOf(needle, StringComparison.Ordinal) < 0 || script.IndexOf(needle, StringComparison.Ordinal) != script.LastIndexOf(needle, StringComparison.Ordinal))
            throw new InvalidDataException("Diagnostic injection target is not unique: " + needle);
        script = script.Replace(needle, "root.__nativeRulePhase350?.('year-close-office-diag495-" + phase + "');\n " + needle, StringComparison.Ordinal);
    }
    Mark("const db=x.database,user=account(db,x.actor), index=indexes(db), selected=plan(x).tables;", "initialize");
    Mark("const visibleStudents=list(db,'students').filter", "visible-students");
    var loop = "const module=tables[key]||'academic';";
    if (script.IndexOf(loop, StringComparison.Ordinal) != script.LastIndexOf(loop, StringComparison.Ordinal) || !script.Contains(loop, StringComparison.Ordinal))
        throw new InvalidDataException("Diagnostic table loop is not unique.");
    script = script.Replace(loop, "root.__nativeRulePhase350?.('year-close-office-diag495-filter-'+key);" + loop, StringComparison.Ordinal);
    var map = "put(out,key,items.map(row=>rowView(db,user,key,row,module,index)));";
    if (!script.Contains(map, StringComparison.Ordinal)) throw new InvalidDataException("Diagnostic output map is missing.");
    script = script.Replace(map, "root.__nativeRulePhase350?.('year-close-office-diag495-map-'+key);" + map, StringComparison.Ordinal);
    Mark("root.SchoolNativeGender404?.project(db,out);", "gender");
    Mark("return {database:out,user:userView403(db,user)};", "serialize");
    if (!nativeSource.Contains("\"native-api337-rules\", \"native-api337-office\"", StringComparison.Ordinal))
        throw new InvalidDataException("Expected final prepared office rule position.");
    var sources = (Array)rulesType.GetField("_sources", flags)!.GetValue(rules)!;
    sources.SetValue(Jint.Engine.PrepareScript(script, "native-api337-office-diagnostic495.js"), sources.Length - 1);
    Console.WriteLine(new JsonObject { ["diagnosticOnly495"] = true, ["productionFilesModified"] = false,
        ["phasePrefix"] = "year-close-office-diag495-", ["instrumentedScriptSha256"] = Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(script))).ToLowerInvariant(),
        ["productionMemoryLimitMiB"] = 320, ["productionTimeLimitSeconds"] = 12 }.ToJsonString());
}
Check(nativeSource.Contains("LimitMemory(320L * 1024 * 1024)") || nativeSource.Contains("LimitMemory(320L*1024*1024)"), "unchanged production 320 MiB constraint");
foreach (var spec in fixtures["transport"]!.AsArray())
    Check((bool)isAdmin.Invoke(null, [spec!["user"]!.AsObject()])! == spec["administrative"]!.GetValue<bool>(), "actual server transport role parity: " + spec["name"]);
var small = fixtures["projection"]!.DeepClone().AsObject();
var originalSmall = Hash(small);
var direct = await Raw("officeProject403", small.DeepClone().AsObject());
var deferred = await Project(small);
Check(JsonNode.DeepEquals(direct, deferred), "small authorized projection equals direct existing rule output");
Check(Hash(small) == originalSmall, "small source remains immutable");

var plannedInput = small["database"]!.DeepClone().AsObject();
plannedInput["staff"] = new JsonArray(new JsonObject { ["id"] = "STAFF-BULK495", ["photo"] = new string('S', 2 * 1024 * 1024) });
plannedInput["settings"]!["schoolLogo"] = new string('L', 2 * 1024 * 1024);
var planHash = Hash(plannedInput);
var compactPlan = Plan(plannedInput, small["actor"]!.AsObject());
Check(!compactPlan["database"]!.AsObject().ContainsKey("staff") && compactPlan["database"]!["settings"]?["schoolLogo"] is null, "read plan never parses unrelated roster/media bodies");
Check(JsonNode.DeepEquals(compactPlan["actor"], small["actor"]), "complete authoritative actor retained in plan");
Check(Hash(plannedInput) == planHash, "read-plan source remains immutable");
var fullPlan = await Raw("officePlan403", new JsonObject { ["database"] = plannedInput.DeepClone(), ["actor"] = small["actor"]!.DeepClone() });
var reducedPlan = await Raw("officePlan403", compactPlan);
Check(JsonNode.DeepEquals(fullPlan, reducedPlan), "permission plan unchanged by private input reduction");

foreach (var denied in new[] { false, true })
{
    var input = fixtures["projection"]!.DeepClone().AsObject();
    var db = input["database"]!.AsObject();
    var actor = db["users"]![0]!.AsObject();
    if (denied)
    {
        actor["officePermissions"] = new JsonObject { ["documents"] = new JsonObject { ["view"] = false }, ["students"] = new JsonObject { ["view"] = true, ["edit"] = false } };
        input["actor"] = actor.DeepClone();
    }
    var firstStudent = db["students"]![0]!.DeepClone().AsObject();
    var firstAttachment = db["studentAttachments292"]![0]!.DeepClone().AsObject();
    db["students"] = new JsonArray(); db["studentAttachments292"] = new JsonArray(); db["enrollments"] = new JsonArray();
    var photo = "data:image/png;base64," + new string('A', 8192);
    var body = "data:application/pdf;base64," + new string('B', 12288);
    for (var i = 0; i < 2000; i++)
    {
        var id = "PUPIL495-" + i;
        var pupil = firstStudent.DeepClone().AsObject(); pupil["id"] = id; pupil["photo"] = photo + i;
        pupil["nested495"] = new JsonObject { ["photo"] = "office-read465:attacker-looking-value" };
        db["students"]!.AsArray().Add(pupil);
        db["enrollments"]!.AsArray().Add(new JsonObject { ["id"] = "ENROLL495-" + i, ["studentId"] = id, ["classId"] = "C1", ["yearId"] = "Y1", ["active"] = true });
        var attachment = firstAttachment.DeepClone().AsObject(); attachment["id"] = "ATT495-" + i; attachment["studentId"] = id; attachment["data"] = body + i;
        attachment["dataUrl"] = i % 2 == 0 ? "office-read465:attacker-looking-value" : body + i;
        attachment["metadata495"] = new JsonObject { ["data"] = "office-read465:attacker-looking-value" };
        db["studentAttachments292"]!.AsArray().Add(attachment);
    }
    var forbidden = firstAttachment.DeepClone().AsObject(); forbidden["id"] = "OTHER-BRANCH495"; forbidden["studentId"] = "MISSING495"; forbidden["branchId"] = "B2"; forbidden["data"] = body;
    db["studentAttachments292"]!.AsArray().Add(forbidden);
    db["settings"]!["schoolLogo"] = "data:image/png;base64," + new string('L', 1024 * 1024);
    db["settings"]!["logo"] = "office-read465:attacker-looking-value";
    var bytes = Encoding.UTF8.GetByteCount(input.ToJsonString());
    Check(bytes < 64 * 1024 * 1024, "large fixture stays within existing 64 MiB read capacity");
    var hash = Hash(input); var clock = Stopwatch.StartNew(); var result = await Project(input); clock.Stop();
    Check(Hash(input) == hash, "large original immutable: denied=" + denied);
    var output = result["database"]!.AsObject();
    Check(output["students"]!.AsArray().Count == 2000, "all authorized pupil identities retained: denied=" + denied);
    Check(output["students"]!.AsArray().All(row => denied ? row!["photo"] is null : row!["photo"]!.ToString() == photo + row["id"]!.ToString()[9..]), "private-photo authorization preserved: denied=" + denied);
    var attachments = output["studentAttachments292"] as JsonArray ?? new JsonArray();
    Check(attachments.Count == (denied ? 0 : 2000), "document permission and cross-branch exclusion retained: denied=" + denied);
    if (!denied)
    {
        Check(attachments.All(row => row!["data"]!.ToString() == body + row["id"]!.ToString()[7..]), "every authorized document body restored to exact record");
        Check(attachments.All(row => row!["metadata495"]!["data"]!.ToString() == "office-read465:attacker-looking-value"), "nested attacker-looking values never recursively restored");
        Check(attachments.Where((_, i) => i % 2 == 0).All(row => row!["dataUrl"]!.ToString() == "office-read465:attacker-looking-value"), "repeated attacker-looking values remain literal");
    }
    Check(JsonNode.DeepEquals(output["settings"]!["schoolLogo"], db["settings"]!["schoolLogo"]) && JsonNode.DeepEquals(output["settings"]!["logo"], db["settings"]!["logo"]), "school branding bytes preserved exactly");
    durations.Add(new JsonObject { ["denied"] = denied, ["students"] = 2000, ["documents"] = 2001, ["inputBytes"] = bytes, ["elapsedMs"] = clock.ElapsedMilliseconds });
}

foreach (var name in new[] { "grade", "publication" })
{
    var fixture = fixtures[name]!.DeepClone().AsObject();
    var before = fixture["before"]!.AsObject(); var originals = fixture["officeChanges"]!.AsArray(); var wire = Hash(originals);
    var changes = (JsonArray)fieldChanges.Invoke(null, [originals])!;
    var after = before.DeepClone().AsObject();
    foreach (var change in changes) { using var doc = JsonDocument.Parse(change!.ToJsonString()); apply.Invoke(null, [after, doc.RootElement]); }
    var privateChanges = (JsonArray?)gradeChanges.Invoke(null, [before, after, changes]);
    Check(privateChanges is not null && privateChanges.All(row => row!["path"]!.AsArray().Count == 3), name + " uses canonical private whole-record grade validation");
    var authority = new JsonObject { ["before"] = before.DeepClone(), ["after"] = after.DeepClone(), ["actor"] = fixture["actor"]!.DeepClone(), ["officeChanges"] = originals.DeepClone() };
    await Raw("officeValidate403", authority);
    var input = new JsonObject { ["before"] = before.DeepClone(), ["after"] = after.DeepClone(), ["actor"] = fixture["actor"]!.DeepClone(), ["changes"] = privateChanges!.DeepClone(), ["operationId"] = "O-mhgly8g0-synthetic495", ["compactValidation350"] = true, ["livePublicationAccounts404"] = before["users"]!.DeepClone() };
    if (name == "publication") Check(partition.Invoke(null, [input]) is not null, "80 cycle office publication selects actual production partitioner");
    await Raw("validate", input);
    Check(Hash(originals) == wire, name + " original office request remains byte/hash stable");
}

using (var cancelled = new CancellationTokenSource())
{
    cancelled.Cancel(); var original = Hash(small);
    try { await Project(small, cancelled.Token); throw new InvalidOperationException("Cancelled projection accepted."); }
    catch (OperationCanceledException) { Check(Hash(small) == original, "cancelled projection preserves source and releases rule worker"); }
}
await Project(small);
Check(true, "fresh production rule invocation succeeds after cancellation");
Console.WriteLine(new JsonObject { ["ok"] = true, ["diagnosticOnly495"] = diagnosticOnly495, ["checks"] = checks, ["syntheticOnly"] = true, ["network"] = false, ["database"] = false, ["liveInstallation"] = false, ["productionMemoryLimitMiB"] = 320, ["largeReadCases"] = durations }.ToJsonString());

sealed class DiagnosticFiles495(string[] files) : IDisposable
{
    private readonly string[] before = files.Select(Hash).ToArray();
    private static string Hash(string file) => Convert.ToHexString(SHA256.HashData(File.ReadAllBytes(file))).ToLowerInvariant();
    public void Dispose()
    {
        var after = files.Select(Hash).ToArray();
        Console.WriteLine(new JsonObject { ["diagnosticOnly495"] = true, ["productionRuleFilesUnchanged"] = before.SequenceEqual(after),
            ["sourceSha256"] = after[0], ["packagedSha256"] = after[1] }.ToJsonString());
        if (!before.SequenceEqual(after)) throw new InvalidDataException("Production rule changed during diagnostic.");
    }
}
