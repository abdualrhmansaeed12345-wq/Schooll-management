using System.Diagnostics;
using System.Reflection;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using Jint;

var passed = 0;
var failures = new List<string>();
var json = new JsonSerializerOptions { Encoder = System.Text.Encodings.Web.JavaScriptEncoder.UnsafeRelaxedJsonEscaping };
var assembly = Assembly.Load("SchoolManagement.SyncApi");
var rulesType = assembly.GetType("SchoolManagement.SyncApi.Infrastructure.NativeRules", true)!;
var scopeMethod = rulesType.GetMethod("GuardianContactScope460", BindingFlags.NonPublic | BindingFlags.Static)!;
var rules = Activator.CreateInstance(rulesType, true)!;
var run = rulesType.GetMethod("RunAsync", BindingFlags.NonPublic | BindingFlags.Instance)!;
var sources = (Prepared<Acornima.Ast.Script>[])rulesType.GetField("_sources", BindingFlags.NonPublic | BindingFlags.Instance)!.GetValue(rules)!;
var serviceType = assembly.GetType("SchoolManagement.SyncApi.Services.NativeSyncService", true)!;
var applyCanonical = serviceType.GetMethod("ApplyCanonical350", BindingFlags.NonPublic | BindingFlags.Static)!;
var deltaType = assembly.GetType("SchoolManagement.SyncApi.Infrastructure.JsonDelta", true)!;
var applyDelta = deltaType.GetMethod("ApplyBatch432", BindingFlags.NonPublic | BindingFlags.Static)!;
var fixtureDir = Path.GetFullPath(args.FirstOrDefault(a => !a.StartsWith("--", StringComparison.Ordinal)) ??
    Path.Combine("artifacts", "SyncRepair-20261027", "GuardianContactFixturesV2"));
if (!Directory.Exists(fixtureDir)) throw new Exception("Generate the synthetic fixture directory first.");
JsonObject Load(string name)
{
    var data = JsonNode.Parse(File.ReadAllText(Path.Combine(fixtureDir, name + ".json")))!.AsObject();
    if (data["format"]?.ToString() != "synthetic-guardian-contact460")
        throw new Exception("Only generated synthetic contact fixtures are accepted.");
    return data["input"]!.DeepClone().AsObject();
}
JsonObject Copy(JsonObject x) => x.DeepClone().AsObject();
string Wire(JsonNode x) => x.ToJsonString(json);
JsonObject Scope(JsonObject x) => (JsonObject)scopeMethod.Invoke(null, new object[] { x })!;
async Task<JsonObject> Validate(JsonObject x) => await (Task<JsonObject>)run.Invoke(rules, new object[] { "validate", x, CancellationToken.None })!;
string Code(Exception e)
{
    while (e is TargetInvocationException && e.InnerException is not null) e = e.InnerException;
    return e.GetType().GetProperty("Code", BindingFlags.Public | BindingFlags.NonPublic | BindingFlags.Instance)?.GetValue(e)?.ToString() ?? e.GetType().Name;
}
void Check(string name, bool ok)
{
    if (ok) { passed++; Console.WriteLine("PASS " + name); }
    else { failures.Add(name); Console.WriteLine("FAIL " + name); }
}
JsonObject Row(JsonObject x, string side, string table, string id, bool extension = false) =>
    (extension ? x[side]!["v12"]![table] : x[side]![table])!.AsArray().OfType<JsonObject>().Single(r => r["id"]?.ToString() == id);
JsonObject FieldChange(JsonObject x, string table, string id, string field, JsonNode? value, bool extension = false)
{
    var old = Row(x, "before", table, id, extension);
    var after = Row(x, "after", table, id, extension);
    var path = extension ? new JsonArray("v12", table, new JsonObject { ["id"] = id }, field) :
        new JsonArray(table, new JsonObject { ["id"] = id }, field);
    var changes = x["changes"]!.AsArray();
    var change = changes.OfType<JsonObject>().SingleOrDefault(c => JsonNode.DeepEquals(c["path"], path));
    if (change is null)
    {
        change = new JsonObject { ["path"] = path, ["beforeExists"] = old.ContainsKey(field),
            ["before"] = old[field]?.DeepClone(), ["afterExists"] = true, ["after"] = value?.DeepClone() };
        changes.Add(change);
    }
    else { change["afterExists"] = true; change["after"] = value?.DeepClone(); }
    after[field] = value?.DeepClone();
    return change;
}
(JsonObject? Result, Exception? Error, string Phase, long Milliseconds) Raw(JsonObject x)
{
    var phase = "initialization";
    var timer = Stopwatch.StartNew();
    try
    {
        var engine = new Engine(o => o.LimitMemory(320L * 1024 * 1024).TimeoutInterval(TimeSpan.FromSeconds(12))
            .MaxStatements(12_000_000).LimitRecursion(100));
        engine.Execute("globalThis.window=globalThis;");
        engine.SetValue("__nativeRulePhase350", new Action<string>(v => phase = v));
        engine.Execute("globalThis.__nativeMicrotasks346=[];globalThis.queueMicrotask=function(f){__nativeMicrotasks346.push(f);};");
        engine.Execute("globalThis.structuredClone=function(v){return v===undefined?undefined:JSON.parse(JSON.stringify(v));};");
        // Freeze only the differential harness clock so generated decision-notice times are comparable.
        engine.Execute("globalThis.__RealDate460=Date;globalThis.Date=class extends __RealDate460{constructor(...a){super(...(a.length?a:['2026-10-27T17:27:00.000Z']));}static now(){return __RealDate460.parse('2026-10-27T17:27:00.000Z');}};");
        foreach (var source in sources) engine.Execute(source);
        engine.SetValue("__testInput460", Wire(x));
        var result = JsonNode.Parse(engine.Evaluate("JSON.stringify(SchoolNativeApi337.validate(JSON.parse(__testInput460)))").AsString())!.AsObject();
        engine.Execute("while(__nativeMicrotasks346.length)__nativeMicrotasks346.shift()();");
        return (result, null, phase, timer.ElapsedMilliseconds);
    }
    catch (Exception e) { return (null, e, phase, timer.ElapsedMilliseconds); }
}
void Describe(string label, (JsonObject? Result, Exception? Error, string Phase, long Milliseconds) r) =>
    Console.WriteLine(JsonSerializer.Serialize(new { label, accepted = r.Result is not null, error = r.Error is null ? null : Code(r.Error),
        message = r.Error?.Message, phase = r.Phase, elapsedMilliseconds = r.Milliseconds }, json));
bool Parity((JsonObject? Result, Exception? Error, string Phase, long Milliseconds) a,
    (JsonObject? Result, Exception? Error, string Phase, long Milliseconds) b) =>
    a.Result is not null && b.Result is not null ? JsonNode.DeepEquals(a.Result, b.Result) :
    a.Error is not null && b.Error is not null && Code(a.Error) == Code(b.Error) && a.Error.Message == b.Error.Message;
void Apply(JsonObject after, JsonObject result) => applyCanonical.Invoke(null, new object[] { after, result });
JsonObject Replay(JsonObject input)
{
    var after = input["before"]!.DeepClone().AsObject();
    using var document = JsonDocument.Parse(Wire(input["changes"]!));
    var changes = document.RootElement.EnumerateArray().ToArray();
    applyDelta.Invoke(null, new object[] { after, changes });
    return after;
}

var input = Load("small");
var original = Wire(input);
var view = Scope(input);
Check("generated request has the exact 18-change family", input["changes"]!.AsArray().Count == 18);
Check("fixture after is reproduced by the actual native delta applier", JsonNode.DeepEquals(Replay(input), input["after"]));
Check("completed phone approval is scoped without mutating the original", !ReferenceEquals(input, view) && Wire(input) == original);
Check("actor and complete original delta are retained", JsonNode.DeepEquals(view["actor"], input["actor"]) && JsonNode.DeepEquals(view["changes"], input["changes"]));
foreach (var side in new[] { "before", "after" })
{
    Check("actor and affected guardian account stay complete " + side,
        JsonNode.DeepEquals(Row(view, side, "users", "U0"), Row(input, side, "users", "U0")) &&
        JsonNode.DeepEquals(Row(view, side, "users", "U1"), Row(input, side, "users", "U1")));
    var other = Row(view, side, "users", "U3");
    Check("only three proven immutable rights trees are omitted " + side,
        !other.ContainsKey("permissions") && !other.ContainsKey("v12Permissions") && !other.ContainsKey("permissionsV1393T") &&
        other["guardianId"]?.ToString() == "G3" && other["role"]?.ToString() == "parent" &&
        view[side]!["users"]!.AsArray().Count == input[side]!["users"]!.AsArray().Count);
    var nonusers = view[side]!.DeepClone().AsObject(); nonusers.Remove("users");
    var oldNonusers = input[side]!.DeepClone().AsObject(); oldNonusers.Remove("users");
    Check("complete guardian/student/request/other domains retained " + side, JsonNode.DeepEquals(nonusers, oldNonusers));
}
void Refused(string name, Action<JsonObject> alter)
{
    var x = Copy(input); alter(x);
    Check(name, ReferenceEquals(x, Scope(x)));
}
Refused("unapproved request cannot select optimized replay", x => FieldChange(x, "dataChangeRequests", "REQ-SYNTH460", "status", "قيد المراجعة", true));
Refused("other request kinds use original complete validation", x =>
{
    Row(x, "before", "dataChangeRequests", "REQ-SYNTH460", true)["fieldCode"] = "fullAddress";
    Row(x, "after", "dataChangeRequests", "REQ-SYNTH460", true)["fieldCode"] = "fullAddress";
});
Refused("changed student outside guardian family is not scoped", x =>
{
    Row(x, "before", "students", "CHILD4")["guardianId"] = "FOREIGN";
    Row(x, "after", "students", "CHILD4")["guardianId"] = "FOREIGN";
});
Refused("changed account outside guardian family is not scoped", x => FieldChange(x, "users", "U3", "phone", "+10000000002"));
Refused("request owner must be linked to target guardian", x =>
{
    Row(x, "before", "users", "U1")["guardianId"] = "FOREIGN";
    Row(x, "after", "users", "U1")["guardianId"] = "FOREIGN";
});
Refused("undeclared family link tampering is detected", x => Row(x, "after", "students", "CHILD4")["guardianId"] = "FOREIGN");
Refused("undeclared permission tampering is detected", x => Row(x, "after", "users", "U3")["permissions"]!["syntheticModule0"]!["approve"] = true);
Refused("declared permission edits use full original guards", x => FieldChange(x, "users", "U3", "permissions", new JsonObject { ["all"] = true }));
Refused("undeclared request field mutation is detected", x => Row(x, "after", "dataChangeRequests", "REQ-SYNTH460", true)["requestedValue"] = "+10000000009");
Refused("undeclared account identity mutation is detected", x => Row(x, "after", "users", "U3")["username"] = "changed");
Refused("duplicate user identities are not scoped", x => Row(x, "after", "users", "U3")["id"] = "U1");
Refused("account creation is not scoped", x => x["after"]!["users"]!.AsArray().Add(new JsonObject { ["id"] = "NEW" }));
Refused("account deletion is not scoped", x => x["after"]!["users"]!.AsArray().RemoveAt(3));
Refused("account reordering is not scoped", x =>
{
    var rows = x["after"]!["users"]!.AsArray(); var row = rows[3]!.DeepClone(); rows.RemoveAt(3); rows.Insert(2, row);
});
Refused("whole collection delta is not scoped", x => x["changes"]!.AsArray().Add(new JsonObject
    { ["path"] = new JsonArray("users"), ["beforeExists"] = true, ["afterExists"] = true }));
Refused("unknown mixed domain is not scoped", x => x["changes"]!.AsArray().Add(new JsonObject
    { ["path"] = new JsonArray("grades", new JsonObject { ["id"] = "X" }, "score"), ["beforeExists"] = true, ["afterExists"] = true }));
Refused("audit modification cannot masquerade as append", x =>
{
    var audit = x["changes"]!.AsArray().OfType<JsonObject>().First(c => c["path"]![0]?.ToString() == "v6AuditLog");
    audit["beforeExists"] = true;
});
Refused("mismatched append identity is not scoped", x =>
{
    var audit = x["changes"]!.AsArray().OfType<JsonObject>().First(c => c["path"]![0]?.ToString() == "v6AuditLog");
    audit["after"]!["id"] = "OTHER";
});
Refused("missing authenticated actor is not scoped", x => x["actor"]!["id"] = "MISSING");
Refused("noncompact output cannot use projected account images", x => x["compactValidation350"] = false);

var oldSmall = Raw(input); var newSmall = Raw(view);
Describe("small-original", oldSmall); Describe("small-projected", newSmall);
Check("complete 18-change replay passes both original and projected guards", oldSmall.Result is not null && newSmall.Result is not null);
Check("all canonical corrections match the original complete guard output", Parity(oldSmall, newSmall));
Check("projected canonical diff never replaces full users or their permission trees", newSmall.Result?["canonicalChanges350"] is JsonArray cc &&
    cc.All(c => c?["path"]?[0]?.ToString() != "users"));
try
{
    var result = await Validate(input);
    var saved = Replay(input);
    Apply(saved, result);
    Check("actual NativeRules hook and canonical applier accept the completed approval", result["canonicalChanges350"] is JsonArray);
    Check("canonical application preserves every complete user including unchanged permissions", JsonNode.DeepEquals(saved["users"], input["after"]!["users"]));
    Check("guardian and all four children keep the exact transmitted updates", JsonNode.DeepEquals(saved["guardians"], input["after"]!["guardians"]) &&
        JsonNode.DeepEquals(saved["students"], input["after"]!["students"]));
    Check("decision notice is added without account replacement", saved["v12"]!["notifications"]!.AsArray().Count == 1);
    var savedPath = Path.Combine(fixtureDir, "canonical-save-roundtrip.synthetic.json");
    File.WriteAllText(savedPath, Wire(saved), new UTF8Encoding(false));
    Check("synthetic save/reload retains the full canonical image and all rights", JsonNode.DeepEquals(JsonNode.Parse(File.ReadAllText(savedPath)), saved));
    Check("original input is unchanged after native validation and synthetic persistence", Wire(input) == original);
}
catch (Exception e) { Check("actual NativeRules hook and canonical application succeeds", false); Console.WriteLine("NATIVE_ERROR " + Code(e) + ": " + e.Message); }
void RejectedBoth(string name, Action<JsonObject> change)
{
    var x = Copy(input); change(x); var a = Raw(x); var b = Raw(Scope(x));
    Check(name, a.Error is Jint.Runtime.JavaScriptException && b.Error is Jint.Runtime.JavaScriptException && Parity(a, b));
    if (a.Error is null || b.Error is null) { Describe(name + "-original", a); Describe(name + "-scoped", b); }
}
RejectedBoth("nonadmin actor remains rejected by portal approval guard", x => x["actor"] = Row(x, "before", "users", "U3").DeepClone());
RejectedBoth("approval attributed to another user remains rejected", x => FieldChange(x, "dataChangeRequests", "REQ-SYNTH460", "approvedBy", "U3", true));
RejectedBoth("approval display name mismatch remains rejected", x => FieldChange(x, "dataChangeRequests", "REQ-SYNTH460", "approvedByName", "Wrong synthetic name", true));
RejectedBoth("unapproved request with applied effects remains rejected", x => FieldChange(x, "dataChangeRequests", "REQ-SYNTH460", "status", "قيد المراجعة", true));
RejectedBoth("request targeting an unrelated guardian remains rejected", x =>
{
    Row(x, "before", "dataChangeRequests", "REQ-SYNTH460", true)["targetId"] = "FOREIGN";
    Row(x, "after", "dataChangeRequests", "REQ-SYNTH460", true)["targetId"] = "FOREIGN";
});
RejectedBoth("stale prior phone remains rejected by request replay", x =>
{
    Row(x, "before", "dataChangeRequests", "REQ-SYNTH460", true)["previousValue"] = "+10000000009";
    Row(x, "after", "dataChangeRequests", "REQ-SYNTH460", true)["previousValue"] = "+10000000009";
});

var secondary = Load("secondary");
var secondaryView = Scope(secondary);
Check("every linked family account stays complete even beyond the request owner",
    !ReferenceEquals(secondary, secondaryView) &&
    JsonNode.DeepEquals(Row(secondary, "before", "users", "U2"), Row(secondaryView, "before", "users", "U2")) &&
    JsonNode.DeepEquals(Row(secondary, "after", "users", "U2"), Row(secondaryView, "after", "users", "U2")));
var secondaryOld = Raw(secondary); var secondaryNew = Raw(secondaryView);
Check("complete two-account approval retains exact original guard output", secondaryOld.Result is not null && secondaryNew.Result is not null && Parity(secondaryOld, secondaryNew));
var incomplete = Copy(secondary);
Row(incomplete, "after", "users", "U2")["phone"] = Row(incomplete, "before", "users", "U2")["phone"]!.DeepClone();
var incompleteChanges = incomplete["changes"]!.AsArray();
for (var i = incompleteChanges.Count - 1; i >= 0; i--)
    if (incompleteChanges[i]?["path"]?[0]?.ToString() == "users" &&
        incompleteChanges[i]?["path"]?[1]?["id"]?.ToString() == "U2") incompleteChanges.RemoveAt(i);
var incompleteOriginal = Wire(incomplete);
var incompleteOld = Raw(incomplete); var incompleteNew = Raw(Scope(incomplete));
Check("incomplete legacy family approval produces the identical original correction", incompleteOld.Result is not null && incompleteNew.Result is not null && Parity(incompleteOld, incompleteNew));
Check("missing account update remains a users correction for the existing host guard",
    incompleteNew.Result?["canonicalChanges350"] is JsonArray ic && ic.Any(c => c?["path"]?[0]?.ToString() == "users"));
if (incompleteNew.Result is not null)
{
    var candidate = Replay(incomplete); var originalUsers = candidate["users"]!.DeepClone();
    try { Apply(candidate, incompleteNew.Result); Check("existing host rejects missing-account canonical write", false); }
    catch (Exception e) { Check("existing host rejects missing-account canonical write", Code(e) == "RULE_OUTPUT_SCOPE_INVALID"); }
    Check("rejected canonical correction preserves complete user images", JsonNode.DeepEquals(candidate["users"], originalUsers) && Wire(incomplete) == incompleteOriginal);
}
foreach (var fakePath in new[] { new JsonArray("users"), new JsonArray("users", new JsonObject { ["id"] = "U3" }, "permissions") })
{
    var candidate = Replay(input); var beforeUsers = candidate["users"]!.DeepClone();
    var fake = new JsonObject { ["canonicalChanges350"] = new JsonArray(new JsonObject
        { ["path"] = fakePath.DeepClone(), ["beforeExists"] = true, ["afterExists"] = true, ["before"] = null, ["after"] = new JsonArray() }) };
    try { Apply(candidate, fake); Check("host still rejects forged users canonical scope " + fakePath.Count, false); }
    catch (Exception e) { Check("host still rejects forged users canonical scope " + fakePath.Count,
        Code(e) == "RULE_OUTPUT_SCOPE_INVALID" && JsonNode.DeepEquals(candidate["users"], beforeUsers)); }
}
if (args.Contains("--load"))
{
    var large = Load("load"); var originalWire = Wire(large); var projected = Scope(large);
    var beforeBytes = Encoding.UTF8.GetByteCount(originalWire); var afterBytes = Encoding.UTF8.GetByteCount(Wire(projected));
    Console.WriteLine(JsonSerializer.Serialize(new { fixture = "synthetic-guardian-346", accounts = 346, modulesPerTree = 30,
        beforeUtf8Bytes = beforeBytes, scopedUtf8Bytes = afterBytes }, json));
    Check("large matching approval selects scoped verification", !ReferenceEquals(large, projected));
    Check("large projected input removes at least 90 percent of redundant rights data", afterBytes < beforeBytes / 10);
    var baseline = Raw(large); Describe("load-original", baseline);
    var scoped = Raw(projected); Describe("load-projected", scoped);
    Check("large completed guardian approval passes all scoped guards", scoped.Result is not null);
    Check("large canonical output equals original or original hits its unchanged resource ceiling",
        baseline.Result is not null ? Parity(baseline, scoped) : baseline.Error is Jint.Runtime.MemoryLimitExceededException && scoped.Result is not null);
    try
    {
        var result = await Validate(large); var saved = Replay(large); Apply(saved, result);
        Check("actual host accepts large completed approval with no users canonical replacement",
            result["canonicalChanges350"] is JsonArray lc && lc.All(c => c?["path"]?[0]?.ToString() != "users"));
        Check("large canonical persistence retains every full user and permission tree",
            JsonNode.DeepEquals(saved["users"], large["after"]!["users"]));
        var path = Path.Combine(fixtureDir, "large-canonical-save-roundtrip.synthetic.json");
        File.WriteAllText(path, Wire(saved), new UTF8Encoding(false));
        Check("large synthetic save/reload preserves the full canonical image", JsonNode.DeepEquals(JsonNode.Parse(File.ReadAllText(path)), saved));
    }
    catch (Exception e) { Check("actual native host accepts large completed approval", false); Console.WriteLine("LOAD_NATIVE_ERROR " + Code(e) + ": " + e.Message); }
    Check("large original snapshot and transmitted delta remain unchanged", Wire(large) == originalWire);
}
Console.WriteLine(JsonSerializer.Serialize(new { passed, failed = failures.Count, failures }, json));
Environment.ExitCode = failures.Count == 0 ? 0 : 1;
