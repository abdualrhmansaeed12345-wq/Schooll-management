using System.Diagnostics;
using System.Security.Cryptography;
using System.Text;
using System.Text.Encodings.Web;
using System.Text.Json;
using System.Text.Json.Nodes;
using Microsoft.Data.Sqlite;
using SchoolManagement.Mobile;

if (args is ["--create-media-fixture" or "--create-embedded-media-fixture", var output, var kib])
{
    SchoolSqliteWorkspaceStore.CreateMediaFixture750(output, int.Parse(kib), args[0] == "--create-embedded-media-fixture"); return;
}
if (args is ["--measure-media-open", var fixture])
{
    SchoolSqliteWorkspaceStore.MeasureMediaOpen750(fixture); return;
}

if (args is ["--check-media-save", var syntheticWorkspace])
{
    SchoolSqliteWorkspaceStore.CheckMediaSave750(syntheticWorkspace); return;
}

if (args is ["--year-packets757", var packets757])
{
    YearPackets757.Run(packets757); return;
}

if (args.Contains("--large-save"))
{
    LargeSave751.Run(); return;
}

if (args.Contains("--fixture-setup-parity"))
{
    SetupParity725.Run(); return;
}

var privateInput = Array.IndexOf(args, "--fixture");
if (privateInput >= 0)
{
    if (privateInput + 1 >= args.Length) throw new ArgumentException("Provide an authorized local fixture path.");
    Environment.ExitCode = PrivateFixture725.Run(args[privateInput + 1]); return;
}

const string school = "SCH-RECORD725";
var large = args.Contains("--large");
var rows = large ? 131072 : 16384;
var root = Path.Combine(Path.GetTempPath(), "school-record725-" + Guid.NewGuid().ToString("N"));
Directory.CreateDirectory(root);
var path = Path.Combine(root, "school.db3");
var jsonOptions = new JsonSerializerOptions { Encoder = JavaScriptEncoder.UnsafeRelaxedJsonEscaping };
var checks = new List<string>(); var watch = Stopwatch.StartNew(); long logicalBytes = 0;
byte[] Bytes(JsonNode node) => Encoding.UTF8.GetBytes(node.ToJsonString(jsonOptions));
void Check(bool condition, string message) { if (!condition) throw new Exception(message); checks.Add(message); }
void Throws(Action action, string message)
{
    try { action(); } catch (Exception error) when (error is InvalidDataException or IOException) { checks.Add(message); return; }
    throw new Exception("Expected rejection: " + message);
}
bool Context(JsonElement document) => document.GetProperty("settings").GetProperty("schoolCode").GetString() == school;
JsonObject initial = new()
{
    ["settings"] = new JsonObject { ["schoolCode"] = school, ["counter"] = 0 },
    ["monthlyAssessments"] = new JsonArray(),
    ["_localSync302"] = new JsonObject
    {
        ["schoolId"] = school, ["endpoint"] = "https://127.0.0.1:7463/api/sync", ["revision"] = 17,
        ["changes"] = new JsonArray(), ["baseDatabase"] = new JsonObject
        { ["settings"] = new JsonObject { ["schoolCode"] = school }, ["monthlyAssessments"] = new JsonArray() }
    },
    ["_localSyncAck317"] = new JsonObject { ["version"] = 1, ["schoolId"] = school,
        ["endpoint"] = "https://127.0.0.1:7463/api/sync", ["operations"] = new JsonArray(), ["groups"] = new JsonArray() }
};
var sha = SchoolSqliteWorkspaceStore.Save(path, Bytes(initial), school, false, "1");
JsonObject Request(string expected, JsonArray changes) => new()
{ ["version"] = 1, ["requestId"] = "REC725-" + Guid.NewGuid().ToString("N"), ["baseSha"] = expected, ["schoolId"] = school, ["isDemo"] = false, ["changes"] = changes };
for (var start = 0; start < rows; start += 1024)
{
    var pages = new JsonArray();
    for (var first = start; first < start + 1024; first += 128)
    {
        var page = new JsonArray();
        for (var i = first; i < first + 128; i++)
        {
            var row = new JsonObject { ["id"] = "M-" + i, ["studentId"] = "S-" + i % 1300,
                ["yearId"] = "Y-" + i % 6, ["subjectId"] = "SUB-" + i % 13, ["month"] = i % 9 + 1,
                ["score"] = i % 21, ["historicalDetails"] = new string((char)('A' + i % 26), large ? 3072 : 2048) };
            logicalBytes += Bytes(row).LongLength + 1; page.Add(row);
        }
        pages.Add(new JsonObject { ["index"] = first / 128, ["json"] = page.ToJsonString(jsonOptions) });
    }
    JsonObject Change(JsonArray field) => new() { ["path"] = field, ["kind"] = "array", ["beforeCount"] = start,
        ["count"] = start + 1024, ["pages"] = pages.DeepClone() };
    var request = Request(sha, new JsonArray(Change(new JsonArray("monthlyAssessments")),
        Change(new JsonArray("_localSync302", "baseDatabase", "monthlyAssessments"))));
    sha = SchoolSqliteWorkspaceStore.SaveParts403(path, Bytes(request), school, false, (start + 2).ToString(), Context).Sha;
}
Check(logicalBytes > 32L * 1024 * 1024, "fixture contains more than32MiB of ordinary business records without media");
Throws(() => SchoolSqliteWorkspaceStore.TryReadForUi447(path, 32L * 1024 * 1024, true), "old full-record projection cannot fit the same fixture");
var beforeSha = sha;
GC.Collect(); var memoryBefore = GC.GetTotalMemory(true);
long progress = 0;
var read = SchoolSqliteWorkspaceStore.TryReadForUi447(path, 8L * 1024 * 1024, true, bytes => progress += bytes, projectArrays725: true)!;
var retained = Math.Max(0, GC.GetTotalMemory(true) - memoryBefore);
var data = JsonNode.Parse(read.JsonBytes)!.AsObject();
var live = data["monthlyAssessments"]!.AsObject();
var baseline = data["_localSync302"]!["baseDatabase"]!["monthlyAssessments"]!.AsObject();
Check(read.Seed?.receipt.sha == beforeSha && live["count"]!.GetValue<int>() == rows, "bounded startup retains the exact committed receipt and all logical rows");
Check(read.JsonBytes.Length < 1024 * 1024 && retained < 32L * 1024 * 1024, "startup output and retained managed memory stay bounded");
Check(JsonNode.DeepEquals(live, baseline), "live and baseline retain identical immutable page lists without duplicate hydration");
Check(read.LazyArrays725!.Count == rows / 128 && progress >= logicalBytes, "every unique physical record page is verified exactly within bounded reads");
var firstSha = live["parts"]![0]!.GetValue<string>();
var firstJson = SchoolSqliteWorkspaceStore.ReadUiArrayPage725(path, school, false, read.LazyArrays725, read.LazyBlobs723!, firstSha);
var firstRows = JsonNode.Parse(firstJson)!.AsArray();
Check(firstRows.Count == 128 && firstRows[0]!["id"]!.GetValue<string>() == "M-0", "page read returns original rows and order");
Throws(() => SchoolSqliteWorkspaceStore.ReadUiArrayPage725(path, "OTHER", false, read.LazyArrays725, read.LazyBlobs723!, firstSha), "another workspace cannot read record capabilities");
Throws(() => SchoolSqliteWorkspaceStore.ReadUiArrayPage725(path, school, false, read.LazyArrays725, read.LazyBlobs723!, new string('0', 64)), "unlisted record pages are rejected");
using (var hash = IncrementalHash.CreateHash(HashAlgorithmName.SHA256))
{
    hash.AppendData("["u8); var firstRow = true;
    foreach (var part in live["parts"]!.AsArray())
    {
        using var page = JsonDocument.Parse(SchoolSqliteWorkspaceStore.ReadUiArrayPage725(path, school, false, read.LazyArrays725, read.LazyBlobs723!, part!.GetValue<string>()));
        foreach (var row in page.RootElement.EnumerateArray())
        { if (!firstRow) hash.AppendData(","u8); firstRow = false; hash.AppendData(Encoding.UTF8.GetBytes(row.GetRawText())); }
    }
    hash.AppendData("]"u8);
    var expected = Convert.ToHexString(hash.GetHashAndReset()).ToLowerInvariant();
    Check(SchoolSqliteWorkspaceStore.HashUiJson723(path, school, false, read.LazyBlobs723!, live.ToJsonString(jsonOptions), read.LazyArrays725) == expected,
        "opaque-array hashing equals the complete original logical JSON stream");
    var reordered728=new JsonObject { ["parts"]=live["parts"]!.DeepClone(), ["count"]=rows, ["$schoolLazyArray725"]=1 };
    Check(SchoolSqliteWorkspaceStore.HashUiJson723(path,school,false,read.LazyBlobs723!,reordered728.ToJsonString(jsonOptions),read.LazyArrays725)==expected,
        "opaque-array fast recognition preserves valid reordered marker properties");
    var malformed728=new JsonObject { ["unexpected"]=true, ["$schoolLazyArray725"]=1, ["count"]=rows, ["parts"]=live["parts"]!.DeepClone() };
    Throws(()=>SchoolSqliteWorkspaceStore.HashUiJson723(path,school,false,read.LazyBlobs723!,malformed728.ToJsonString(jsonOptions),read.LazyArrays725),
        "fast recognition rejects a reserved marker hidden after an invalid first property");
}
firstRows[0]!["score"] = 99;
live["beforeCount"] = rows;
live["pages"] = new JsonArray(new JsonObject { ["index"] = 0, ["rows"] = firstRows });
data["settings"]!["counter"] = 1;
var compact = new JsonObject { ["version"] = 1, ["requestId"] = "RECFULL-" + Guid.NewGuid().ToString("N"),
    ["baseSha"] = beforeSha, ["schoolId"] = school, ["isDemo"] = false, ["database"] = data };
var receipt = SchoolSqliteWorkspaceStore.SaveLazy723(path, Bytes(compact), school, false, "save725", Context);
Check(!receipt.AlreadyApplied, "compact edit enters the existing transactional parts writer");
var retry = SchoolSqliteWorkspaceStore.SaveLazy723(path, Bytes(compact), school, false, "retry725", Context);
Check(retry.AlreadyApplied && retry.Sha == receipt.Sha, "lost-ACK retry does not repeat the edit or replace the baseline");
compact["requestId"] = "RECSECOND-" + Guid.NewGuid().ToString("N");
compact["baseSha"] = receipt.Sha;
compact["database"]!["settings"]!["counter"] = 2;
receipt = SchoolSqliteWorkspaceStore.SaveLazy723(path, Bytes(compact), school, false, "second725", Context);
Check(!receipt.AlreadyApplied, "a later compact save can reuse its COW origin only at explicitly dirty pages");
var reopened = SchoolSqliteWorkspaceStore.TryReadForUi447(path, 8L * 1024 * 1024, true, projectArrays725: true)!;
var saved = JsonNode.Parse(reopened.JsonBytes)!;
var changedSha = saved["monthlyAssessments"]!["parts"]![0]!.GetValue<string>();
var oldBaselineSha = saved["_localSync302"]!["baseDatabase"]!["monthlyAssessments"]!["parts"]![0]!.GetValue<string>();
Check(changedSha != firstSha && oldBaselineSha == firstSha, "editing one live page leaves the synchronization baseline and original history intact");
var updated = JsonNode.Parse(SchoolSqliteWorkspaceStore.ReadUiArrayPage725(path, school, false, reopened.LazyArrays725!, reopened.LazyBlobs723!, changedSha))!;
Check(updated[0]!["score"]!.GetValue<int>() == 99 && saved["settings"]!["counter"]!.GetValue<int>() == 2, "cold restart sees the committed edit and settings");
Check(saved["monthlyAssessments"]!["parts"]!.AsArray().Skip(1).Select(p => p!.GetValue<string>()).SequenceEqual(baseline["parts"]!.AsArray().Skip(1).Select(p => p!.GetValue<string>())), "every unchanged historical page retains its original SHA");
Throws(() => SchoolSqliteWorkspaceStore.Save(path, reopened.JsonBytes, school, false, "unsafe"), "full legacy writer refuses lazy record markers as business values");
var forged = JsonNode.Parse(reopened.JsonBytes)!.AsObject();
forged["monthlyAssessments"]!["parts"]![0] = firstSha;
var bad = new JsonObject { ["version"] = 1, ["requestId"] = "FORGED725", ["baseSha"] = reopened.Seed!.receipt.sha,
    ["schoolId"] = school, ["isDemo"] = false, ["database"] = forged };
Throws(() => SchoolSqliteWorkspaceStore.SaveLazy723(path, Bytes(bad), school, false, "forged", Context), "a marker cannot substitute a different historical page at the same path");
var leasePath = Path.Combine(root, "lease.db3");
var leaseRows = new JsonArray(Enumerable.Range(0,512).Select(i => (JsonNode)new JsonObject { ["id"] = "P-" + i, ["value"] = 0 }).ToArray());
var leaseData = new JsonObject { ["settings"] = new JsonObject { ["schoolCode"] = school }, ["rows"] = leaseRows };
SchoolSqliteWorkspaceStore.Save(leasePath, Bytes(leaseData), school, false, "lease0");
var leaseRead = SchoolSqliteWorkspaceStore.TryReadForUi447(leasePath, 8L * 1024 * 1024, true, projectArrays725: true)!;
var leasePart = JsonNode.Parse(leaseRead.JsonBytes)!["rows"]!["parts"]![0]!.GetValue<string>();
var session = new UiLazyBlobSession723(); var generation = Guid.NewGuid().ToString("N"); long pageProgress = 0;
session.Prepare(generation, leasePath, leaseRead, count => pageProgress += count);
Check(session.HasPages725 && session.Active && JsonNode.Parse(session.ReadPage725(generation, leasePart))![0]!["value"]!.GetValue<int>() == 0,
    "record-only native session enables bounded reads without any media blobs");
Throws(() => session.ReadPage725(Guid.NewGuid().ToString("N"), leasePart), "record page reads reject another document generation");
var beforeHashProgress = pageProgress;
session.Hash(generation, JsonNode.Parse(leaseRead.JsonBytes)!["rows"]!.ToJsonString(jsonOptions));
Check(pageProgress > beforeHashProgress, "native streaming record hashing reports actual verified page bytes to the startup monitor");
for (var i = 1; i <= 8; i++)
{
    leaseRows[0]!["value"] = i;
    SchoolSqliteWorkspaceStore.Save(leasePath, Bytes(leaseData), school, false, "lease" + i);
}
Check(JsonNode.Parse(session.ReadPage725(generation, leasePart))![0]!["value"]!.GetValue<int>() == 0 && pageProgress > 0,
    "active document lease preserves immutable origins beyond five recovery snapshots and reports real read progress");
session.Clear();
Throws(() => session.ReadPage725(generation, leasePart), "clearing the document revokes record reads");
leaseRows[0]!["value"] = 9;
SchoolSqliteWorkspaceStore.Save(leasePath, Bytes(leaseData), school, false, "lease9");
Throws(() => SchoolSqliteWorkspaceStore.ReadUiArrayPage725(leasePath, school, false, leaseRead.LazyArrays725!, leaseRead.LazyBlobs723!, leasePart),
    "released page origins become reclaimable after the session ends");
using (var db = new SqliteConnection("Data Source=" + path + ";Pooling=False"))
{
    db.Open(); using var query = db.CreateCommand(); query.CommandText = "UPDATE workspace_parts311 SET data_gzip=$bad WHERE sha256=$sha";
    query.Parameters.AddWithValue("$bad", new byte[] { 1, 2, 3 }); query.Parameters.AddWithValue("$sha", changedSha); query.ExecuteNonQuery();
}
Throws(() => SchoolSqliteWorkspaceStore.TryReadForUi447(path, 8L * 1024 * 1024, true, projectArrays725: true), "corrupt record pages cannot create a trusted startup projection");
SchoolSqliteWorkspaceStore.CheckPagedMedia750(root, Check, Throws);
NativeBaseline725.Run(root, school, Check);
Console.WriteLine(JsonSerializer.Serialize(new { ok = true, syntheticOnly = true, productionDataRead = false,
    rows, logicalBusinessBytes = logicalBytes, liveAndBaselineBytes = logicalBytes * 2, projectedBytes = read.JsonBytes.Length,
    retainedManagedBytes = retained, peakWorkingSetBytes = Process.GetCurrentProcess().PeakWorkingSet64,
    elapsedSeconds = watch.Elapsed.TotalSeconds, checks = checks.Count, assertions = checks,
    scope = "Native SQLite record projection/save/restart/hash preservation; not Android WebView or sync acceptance" }));
Directory.Delete(root, true);
