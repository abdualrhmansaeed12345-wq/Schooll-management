using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using SchoolManagement.Mobile;

internal static partial class Program
{
    private static object RecordsHappy725(string directory, bool large)
    {
        using var h = new Harness(directory, 8L * 1024 * 1024, records725: true);
        var rows = large ? 131072 : 16384;
        var watch = Stopwatch.StartNew(); long businessBytes = 0;
        h.Begin(0, response =>
        {
            response["pagedBootstrap"]!["metadata"]!["monthlyAssessments"] = new JsonArray();
            response["pagedBootstrap"]!["collections"]!.AsArray().Add(new JsonObject
            { ["path"] = new JsonArray("monthlyAssessments"), ["count"] = rows });
        });
        h.Page("users", -1, false, Manager());
        for (var offset = 0; offset < rows; offset += 128)
        {
            var page = new JsonObject[128];
            for (var n = 0; n < page.Length; n++)
            {
                var i = offset + n;
                page[n] = new JsonObject { ["id"] = "M-" + i, ["studentId"] = "S-" + i % 1300,
                    ["yearId"] = "Y-" + i % 6, ["subjectId"] = "SUB-" + i % 13,
                    ["month"] = i % 9 + 1, ["score"] = i % 21,
                    ["historicalDetails"] = new string((char)('A' + i % 26), large ? 3072 : 2048) };
                businessBytes += Bytes(page[n]).LongLength + 1;
            }
            h.Page("monthlyAssessments", offset - 1, offset + 128 < rows, page);
        }
        var done = h.Complete();
        Check(h.Proof.VerifiedManager495, "large-record native manager proof requires every original page and final revision");
        var descriptor = done["nativeBootstrapComplete724"]!;
        Check(descriptor["records725"]!.GetValue<bool>() && descriptor["pageUrl"]!.GetValue<string>().StartsWith(NativeBootstrapStage724.PageBaseUrl725 + "?token="),
            "record-enabled stage exposes only its own local page capability");
        Check(businessBytes > 32L * 1024 * 1024, "first-download fixture exceeds32MiB using business records rather than attachment bodies");
        Throws(() => SchoolSqliteWorkspaceStore.TryReadForUi447(h.Candidate, 32L * 1024 * 1024, true),
            "the exact staged record fixture cannot pass the old full-record snapshot read");
        var session = h.Stage.ResolveStageSession(h.Token, h.Generation, Epoch);
        Check(session.SnapshotJson.Length < 1024 * 1024 && h.Progress >= businessBytes,
            "native first-download projection is bounded and verifies all original record pages");
        var snapshotUri = new Uri(descriptor["snapshotUrl"]!.GetValue<string>());
        var transport = new NativeWorkspaceResource725.Stage(
            (token, generation) => h.Stage.ResolveStageSession(token, generation, Epoch).SnapshotJson,
            null, null, null);
        var transported = NativeWorkspaceResource725.Read(snapshotUri, "GET", "https://school.local", null, session.Blobs, transport);
        Check(transported.Body.SequenceEqual(session.SnapshotJson),
            "desktop transport accepts the exact snapshot URL emitted by the native download stage");
        Throws(() => NativeWorkspaceResource725.Read(new Uri(snapshotUri.AbsoluteUri.Replace(h.Token, new string('0', 64))),
                "GET", "https://school.local", null, session.Blobs, transport),
            "the emitted desktop snapshot route rejects another staged capability");
        var stageData = JsonNode.Parse(session.SnapshotJson)!;
        var pageRoot = Path.Combine(directory, "pages725"); Directory.CreateDirectory(pageRoot);
        foreach (var part in stageData["monthlyAssessments"]!["parts"]!.AsArray())
        {
            var sha = part!.GetValue<string>();
            File.WriteAllText(Path.Combine(pageRoot, sha + ".json"), session.Blobs.ReadPage725(h.Generation, sha));
        }
        var snapshot = Path.Combine(directory, "projected-records.json"); File.WriteAllBytes(snapshot, session.SnapshotJson);
        var oracle = Oracle(snapshot, SchoolSqliteWorkspaceStore.DocumentsDirectory(h.Candidate), h.Generation, "records-remote");
        var signature = oracle.GetProperty("signature").GetString()!;
        using var overlay = JsonDocument.Parse(Bytes(Overlay()));
        h.Stage.PrepareMount(h.Token, signature, overlay.RootElement, School, Username, Installation, Epoch);
        var target = Path.Combine(directory, Path.ChangeExtension(WorkspacePolicy.ManagerFile720(School, UserId), ".db3"));
        h.Stage.Publish(h.Token, target, School, Username, Installation, Epoch);
        Check(CountSql(target, "SELECT COUNT(*) FROM SyncOutbox") == 0 && CountSql(target, "SELECT COUNT(*) FROM SyncAckOutbox317") == 0,
            "record first download fabricates no sync operation or ACK");
        var cold = SchoolSqliteWorkspaceStore.TryReadForUi447(target, 8L * 1024 * 1024, true, projectArrays725: true)!;
        var data = JsonNode.Parse(cold.JsonBytes)!;
        var baseline = data["_localSync302"]!["baseDatabase"]!;
        Check(data["monthlyAssessments"]!["count"]!.GetValue<int>() == rows && baseline["monthlyAssessments"]!["count"]!.GetValue<int>() == rows,
            "published school and original sync baseline keep every historical record across cold startup");
        foreach (var item in cold.LazyArrays725!)
            File.WriteAllText(Path.Combine(pageRoot, item.Key + ".json"),
                SchoolSqliteWorkspaceStore.ReadUiArrayPage725(target, School, false, cold.LazyArrays725, cold.LazyBlobs723!, item.Key));
        var coldSnapshot = Path.Combine(directory, "projected-cold-records.json"); File.WriteAllBytes(coldSnapshot, cold.JsonBytes);
        var coldOracle = Oracle(coldSnapshot, SchoolSqliteWorkspaceStore.DocumentsDirectory(target), h.Generation, "records-cold");
        Check(coldOracle.GetProperty("coldBaselineVerified").GetBoolean(),
            "production JS validates and restores the original first-download record baseline after restart");
        var settings = data["settings"]!.DeepClone(); settings["schoolName"] = "Saved record school after restart";
        var request = new JsonObject { ["version"] = 1, ["requestId"] = "RECORD725-FIRSTSAVE", ["baseSha"] = cold.Seed!.receipt.sha,
            ["schoolId"] = School, ["isDemo"] = false, ["changes"] = new JsonArray(new JsonObject
            { ["kind"] = "replace", ["path"] = new JsonArray("settings"), ["json"] = Json(settings) }) };
        SchoolSqliteWorkspaceStore.SaveParts403(target, Bytes(request), School, false, "record-first-save", value => WorkspacePolicy.School(value) == School);
        var after = SchoolSqliteWorkspaceStore.TryReadForUi447(target, 8L * 1024 * 1024, true, projectArrays725: true)!;
        var afterData = JsonNode.Parse(after.JsonBytes)!;
        Check(afterData["settings"]!["schoolName"]!.GetValue<string>() == "Saved record school after restart" &&
            afterData["_localSync302"]!["signature"]!.GetValue<string>() == signature && Json(afterData["_localSync302"]!["baseDatabase"]!) == Json(baseline),
            "first save after record download preserves every baseline page and original business signature");
        return new { rows, downloadedBusinessBytes = businessBytes, downloadedRowBytes = h.WireBytes,
            workerProjectedBytes = session.SnapshotJson.Length, coldProjectedBytes = cold.JsonBytes.Length,
            oraclePeakRssBytes = oracle.GetProperty("peakRssBytes").GetInt64(), coldOraclePeakRssBytes = coldOracle.GetProperty("peakRssBytes").GetInt64(),
            elapsedSeconds = watch.Elapsed.TotalSeconds };
    }
}
