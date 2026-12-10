using System.Diagnostics;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using CurrentAttachmentGuard483 = SchoolManagement.SyncApi.Infrastructure.StudentAttachmentFileValidation454;

namespace SchoolManagement.SyncApi.Infrastructure;

internal sealed class ApiProblemException(int status, string code, string message) : Exception(message)
{
    internal int Status { get; } = status;
    internal string Code { get; } = code;
}

internal static class Program
{
    private sealed record Outcome(bool? Value, string? Error, int? Status, string? Code, string? Message);
    private sealed record Evidence(string Name, Outcome Touches, Outcome Reject);
    private static readonly List<Evidence> Cases = [];
    private static int checks;
    private static string Hash(string text) => Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(text))).ToLowerInvariant();
    private static JsonNode? J(object? value) => value is JsonNode node ? node.DeepClone() : JsonSerializer.SerializeToNode(value);
    private static JsonObject Row(object? id, string kind = "studentAttachment292") => new() { ["id"] = J(id), ["kind"] = kind };
    private static JsonObject State(params JsonNode?[] rows) => new() { ["v12"] = new JsonObject { ["operationLedger"] = new JsonArray(rows) } };
    private static JsonObject Change(object? id, bool global = false) => new()
    {
        ["path"] = global ? new JsonArray("v12", "operationLedger") : new JsonArray("v12", "operationLedger", new JsonObject { ["id"] = J(id) }),
        ["beforeExists"] = false, ["afterExists"] = true,
        ["after"] = Row(id, "gradeWorkflow326")
    };
    private static JsonObject Input(JsonNode? before, JsonNode? after, params JsonNode?[] changes) =>
        new() { ["before"] = before, ["after"] = after, ["changes"] = new JsonArray(changes) };
    private static Outcome Capture(Func<bool> call)
    {
        try { return new(call(), null, null, null, null); }
        catch (Exception e) { return new(null, e.GetType().FullName, (e as ApiProblemException)?.Status, (e as ApiProblemException)?.Code, e.Message); }
    }
    private static Outcome Reject(Action call) => Capture(() => { call(); return false; });
    private static void Require(bool condition, string name)
    {
        checks++;
        if (!condition) throw new InvalidOperationException("QA assertion failed: " + name);
    }
    private static void Case(string name, Func<JsonObject> make, bool? expected, bool malformed = false, bool compareJson = true)
    {
        var a = make(); var b = make();
        var old = Capture(() => StudentAttachmentFileValidation454Original.TouchesManagedDomain(a));
        var next = Capture(() => CurrentAttachmentGuard483.TouchesManagedDomain(b));
        Require(old == next, name + ": exact Touches result/exception parity");
        if (malformed) Require(old.Error is not null, name + ": malformed value still throws");
        else Require(old.Value == expected && old.Error is null, name + ": expected domain classification");
        var oldReject = Reject(() => StudentAttachmentFileValidation454Original.RejectCompactRoute(make()));
        var nextReject = Reject(() => CurrentAttachmentGuard483.RejectCompactRoute(make()));
        Require(oldReject == nextReject, name + ": exact rejection parity");
        if (expected == true) Require(nextReject.Status == 409 && nextReject.Code == "ATTACHMENT_MIXED_COMPACT_SCOPE", name + ": mixed compact route stays blocked");
        if (!malformed && compareJson)
        {
            Require(a.ToJsonString() == make().ToJsonString(), name + ": baseline input unchanged");
            Require(b.ToJsonString() == make().ToJsonString(), name + ": candidate input unchanged");
        }
        Cases.Add(new(name, next, nextReject));
    }
    private static void BasicCases()
    {
        Case("missing changes", () => new JsonObject(), false);
        Case("nonarray changes", () => new JsonObject { ["changes"] = 0 }, false);
        Case("empty changes", () => Input(null, null), false);
        Case("nonobject changes skipped", () => Input(7, false, null, JsonValue.Create(0), new JsonArray()), false);
        Case("empty and malformed paths skipped", () => Input(7, false, new JsonObject(), new JsonObject { ["path"] = new JsonArray() }, new JsonObject { ["path"] = 4 }), false);
        Case("unrelated domain skips invalid states", () => Input(7, false, new JsonObject { ["path"] = new JsonArray("grades", new JsonObject { ["id"] = "g" }) }), false);
        Case("attachment root blocks before inspecting invalid states", () => Input(7, false, new JsonObject { ["path"] = new JsonArray("studentAttachments292") }), true);
        Case("attachment settings leaf", () => Input(7, false, new JsonObject { ["path"] = new JsonArray("settings", "attachmentSettings292", "maxFileBytes") }), true);
        Case("whole settings unchanged", () => Input(7, false, new JsonObject { ["path"] = new JsonArray("settings"), ["before"] = new JsonObject { ["attachmentSettings292"] = new JsonObject { ["maxFileBytes"] = 10 } }, ["after"] = new JsonObject { ["attachmentSettings292"] = new JsonObject { ["maxFileBytes"] = 10 } } }), false);
        Case("whole settings changed", () => Input(7, false, new JsonObject { ["path"] = new JsonArray("settings"), ["before"] = new JsonObject { ["attachmentSettings292"] = new JsonObject { ["maxFileBytes"] = 10 } }, ["after"] = new JsonObject { ["attachmentSettings292"] = new JsonObject { ["maxFileBytes"] = 11 } } }), true);
        Case("direct managed after hides invalid states", () => { var c = Change("x"); c["after"] = Row("x"); return Input(7, false, c); }, true);
        Case("direct managed before hides invalid states", () => { var c = Change("x"); c["before"] = Row("x"); return Input(7, false, c); }, true);
        Case("missing states", () => Input(null, null, Change("x")), false);
        Case("nonarray ledger ignored", () => Input(new JsonObject { ["v12"] = new JsonObject { ["operationLedger"] = true } }, State(), Change("x")), false);
        Case("nonobject ledger entries skipped", () => Input(State(null, JsonValue.Create(0), JsonValue.Create(false), new JsonArray()), State(), Change(null, true)), false);
        Case("grade-only history never managed", () => Input(State(Row("same", "gradeWorkflow326")), State(Row("same", "gradeWorkflow326")), Change("same")), false);
        Case("case-sensitive kind", () => Input(State(Row("same", "StudentAttachment292")), State(), Change("same")), false);
        Case("deleted attachment audit still guards domain", () => { var row = Row("same"); row["deletedAt"] = "2020-01-01"; row["active"] = false; return Input(State(row), State(), Change("same")); }, true);
        Case("duplicate id with managed second row", () => Input(State(Row("same", "gradeWorkflow326"), Row("same")), State(), Change("same")), true);
        Case("duplicate managed identities", () => Input(State(Row("same"), Row("same")), State(), Change("missing"), Change("same")), true);
        Case("cached before miss then after match", () => Input(State(Row("other")), State(Row("same")), Change("missing"), Change("same")), true);
        Case("before match hides malformed after", () => Input(State(Row("same")), JsonValue.Create(5), Change("same")), true);
        Case("cached before match hides malformed after only after prior safe states", () => Input(State(Row("same")), State(Row("other")), Change("missing"), Change("same")), true);
        Case("malformed before state throws", () => Input(JsonValue.Create(7), State(Row("same")), Change("same")), null, true);
        Case("malformed v12 throws", () => Input(new JsonObject { ["v12"] = false }, State(Row("same")), Change("same")), null, true);
        Case("before miss reaches malformed after", () => Input(State(Row("other")), JsonValue.Create(7), Change("same")), null, true);
        Case("global query sees missing managed id", () => { var r = Row("x"); r.Remove("id"); return Input(State(r), State(), Change(null, true)); }, true);
        Case("cached global query sees missing managed id", () => { var r = Row("x"); r.Remove("id"); return Input(State(r), State(), Change("missing"), Change(null, true)); }, true);
        Case("cached global query sees null managed id", () => Input(State(Row(null)), State(), Change("missing"), Change(null, true)), true);
        Case("cached null id does not equal empty id", () => Input(State(Row(null)), State(), Change("missing"), Change("")), false);
        foreach (var selector in new JsonNode?[] { null, JsonValue.Create("raw"), JsonValue.Create(false), JsonValue.Create(0), new JsonArray("id"), new JsonObject() })
        {
            var captured = selector?.DeepClone();
            Case("nonselector global " + (captured?.ToJsonString() ?? "null"), () => {
                var c = Change("unused"); c["path"] = new JsonArray("v12", "operationLedger", captured?.DeepClone());
                return Input(State(Row("managed")), State(), Change("missing"), c);
            }, true);
        }
        object?[] ids = [null, "", "match", "other", "مرفق-١", 0, 1, false, true, 12.5, new JsonObject { ["part"] = "x" }, new JsonArray(1, 2)];
        foreach (var rowId in ids)
        foreach (var queryId in ids)
        foreach (var side in new[] { "before", "after" })
        {
            var expected = queryId is null || J(rowId)?.ToString() == J(queryId)?.ToString();
            var name = $"identity {side} row={J(rowId)?.ToJsonString() ?? "null"} query={J(queryId)?.ToJsonString() ?? "null"}";
            Case(name, () => Input(side == "before" ? State(Row(rowId)) : State(), side == "after" ? State(Row(rowId)) : State(), Change("guaranteed-nonmatching-first483"), Change(queryId)), expected);
        }
        Case("null identity global stops before hostile id serializer", () => Input(State(new JsonObject { ["kind"] = "studentAttachment292", ["id"] = JsonValue.Create(new HostileValue()) }), State(), Change(null, true)), true, compareJson: false);
        Case("matching first row stops before hostile later kind", () => Input(State(Row("same"), new JsonObject { ["kind"] = JsonValue.Create(new HostileValue()) }), State(), Change("same")), true, compareJson: false);
        Case("matching first row stops before hostile later managed id", () => Input(State(Row("same"), new JsonObject { ["kind"] = "studentAttachment292", ["id"] = JsonValue.Create(new HostileValue()) }), State(), Change("same")), true, compareJson: false);
        Case("miss still evaluates hostile later kind", () => Input(State(Row("other"), new JsonObject { ["kind"] = JsonValue.Create(new HostileValue()) }), State(), Change("same")), null, true);
        Case("concrete identity still evaluates hostile managed id", () => Input(State(new JsonObject { ["kind"] = "studentAttachment292", ["id"] = JsonValue.Create(new HostileValue()) }), State(), Change("same")), null, true);
    }
    private static void CallIsolation()
    {
        var input = Input(State(Row("x", "gradeWorkflow326")), State(), Change("x"));
        Require(!StudentAttachmentFileValidation454Original.TouchesManagedDomain(input) && !CurrentAttachmentGuard483.TouchesManagedDomain(input), "first call misses");
        input["before"]!["v12"]!["operationLedger"]![0]!["kind"] = "studentAttachment292";
        Require(StudentAttachmentFileValidation454Original.TouchesManagedDomain(input) && CurrentAttachmentGuard483.TouchesManagedDomain(input), "next call sees new managed kind");
        var another = Input(State(Row("x", "gradeWorkflow326")), State(), Change("x"));
        Require(!CurrentAttachmentGuard483.TouchesManagedDomain(another), "no cache survives into another school input");
    }
    private static void FileContentGuards()
    {
        foreach (var valid in new[] { true, false })
        {
            var bytes = Encoding.ASCII.GetBytes(valid ? "%PDF-1.7\nsynthetic" : "invalid-signature");
            JsonObject Make() => new()
            {
                ["before"] = new JsonObject { ["settings"] = new JsonObject(), ["studentAttachments292"] = new JsonArray() },
                ["after"] = new JsonObject { ["studentAttachments292"] = new JsonArray(new JsonObject { ["id"] = "synthetic-file", ["data"] = "data:application/pdf;base64," + Convert.ToBase64String(bytes), ["mime"] = "application/pdf", ["size"] = bytes.Length, ["originalName"] = "synthetic.pdf" }) },
                ["changes"] = new JsonArray(new JsonObject { ["path"] = new JsonArray("studentAttachments292", new JsonObject { ["id"] = "synthetic-file" }) })
            };
            // Match the real HTTP JSON parser, including numeric JsonElement values.
            JsonObject Wire() => JsonNode.Parse(Make().ToJsonString())!.AsObject();
            var a = Reject(() => StudentAttachmentFileValidation454Original.Validate(Wire()));
            var b = Reject(() => CurrentAttachmentGuard483.Validate(Wire()));
            Require(a == b, "file signature guard parity " + valid);
            Require(valid ? b.Error is null : b.Code == "ATTACHMENT_FILE_INVALID", "file signature retains expected result " + valid);
        }
    }
    private static object Performance()
    {
        const int changesCount = 4000, beforeCount = 8001, afterCount = 12001;
        JsonObject MakeState(int count) => State(Enumerable.Range(0, count).Select(i => (JsonNode?)Row("H-" + i, "gradeWorkflow326")).ToArray());
        var input = Input(MakeState(beforeCount), MakeState(afterCount), Enumerable.Range(0, changesCount).Select(i => (JsonNode?)Change("NEW-" + i)).ToArray());
        var untouched = Hash(input.ToJsonString());
        _ = StudentAttachmentFileValidation454Original.TouchesManagedDomain(Input(State(), State(), Change("warm")));
        _ = CurrentAttachmentGuard483.TouchesManagedDomain(Input(State(), State(), Change("warm")));
        GC.Collect(); GC.WaitForPendingFinalizers(); GC.Collect();
        Console.WriteLine("PERF483 baseline guard starting");
        var watch = Stopwatch.StartNew();
        var old = StudentAttachmentFileValidation454Original.TouchesManagedDomain(input);
        watch.Stop(); var baselineMs = watch.Elapsed.TotalMilliseconds;
        Console.WriteLine("PERF483 baseline guard finished " + baselineMs.ToString("F3", System.Globalization.CultureInfo.InvariantCulture));
        GC.Collect(); GC.WaitForPendingFinalizers(); GC.Collect();
        watch.Restart();
        var next = CurrentAttachmentGuard483.TouchesManagedDomain(input);
        watch.Stop(); var candidateMs = watch.Elapsed.TotalMilliseconds;
        Require(!old && !next, "large unrelated imported audits remain unrelated");
        Require(Hash(input.ToJsonString()) == untouched, "large guard input unchanged");
        return new { syntheticOnly = true, changesCount, beforeCount, afterCount, baselineLogicalRowVisits = (long)changesCount * (beforeCount + afterCount), candidateMaximumRowVisits = beforeCount + afterCount, baselineMs, candidateMs, ratio = baselineMs / Math.Max(candidateMs, 0.000001), originalUntouched = true };
    }
    private sealed class HostileValue
    {
        public string Value => throw new InvalidOperationException("Synthetic late value must retain short-circuit evaluation.");
    }
    private static int Main(string[] args)
    {
        string Arg(string name) { var i = Array.IndexOf(args, name); return i >= 0 && i + 1 < args.Length ? args[i + 1] : throw new ArgumentException("Missing " + name); }
        var sourceRoot = Path.GetFullPath(Arg("--source-root"));
        var reportPath = Path.GetFullPath(Arg("--report"));
        if (File.Exists(reportPath)) throw new InvalidOperationException("QA report already exists; choose another run id.");
        var baseline = File.ReadAllText(Path.Combine(sourceRoot, "Tests", "AttachmentGuard483", "Baseline454.cs.txt"));
        var candidate = File.ReadAllText(Path.Combine(sourceRoot, "ServerV2", "SchoolManagement.SyncApi", "Infrastructure", "StudentAttachmentFileValidation454.cs"));
        var baselineHash = Hash(baseline); var candidateHash = Hash(candidate);
        Require(baselineHash == "a9b13543f4d792560da14b394cc34c619eb994c16676f28187701f1af8b70e0e", "frozen real source baseline");
        Require(candidateHash == "95638950575a171522f5bb56a295e52734c72285bfbdc47d5e16125e77443231", "reviewed candidate source");
        Require(File.ReadAllText(Path.Combine(sourceRoot, "Tests", "AttachmentGuard483", "Baseline.cs")) == baseline.Replace("internal static class StudentAttachmentFileValidation454", "internal static class StudentAttachmentFileValidation454Original"), "original test source is real implementation with class rename only");
        Require(typeof(CurrentAttachmentGuard483).Assembly == typeof(Program).Assembly, "current runtime source is compiled into this test assembly");
        try
        {
            BasicCases(); CallIsolation(); FileContentGuards();
            object? performance = args.Contains("--perf") ? Performance() : null;
            var report = new { ok = true, completedUtc = DateTime.UtcNow, syntheticOnly = true, baselineHash, candidateHash, caseCount = Cases.Count, checks, cases = Cases, performance };
            Directory.CreateDirectory(Path.GetDirectoryName(reportPath)!);
            File.WriteAllText(reportPath, JsonSerializer.Serialize(report, new JsonSerializerOptions { WriteIndented = true }), new UTF8Encoding(false));
            Console.WriteLine(JsonSerializer.Serialize(new { ok = true, caseCount = Cases.Count, checks, performance, reportPath }));
            return 0;
        }
        catch (Exception error)
        {
            Directory.CreateDirectory(Path.GetDirectoryName(reportPath)!);
            File.WriteAllText(reportPath, JsonSerializer.Serialize(new { ok = false, checks, caseCount = Cases.Count, baselineHash, candidateHash, error = error.ToString(), cases = Cases }, new JsonSerializerOptions { WriteIndented = true }), new UTF8Encoding(false));
            Console.Error.WriteLine(error);
            return 1;
        }
    }
}
