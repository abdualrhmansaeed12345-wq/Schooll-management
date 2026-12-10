using System.Diagnostics;
using System.Text;
using System.Text.Encodings.Web;
using System.Text.Json;
using System.Text.Json.Nodes;
using SchoolManagement.Mobile;

internal static class NativeBaseline725
{
    private static readonly JsonSerializerOptions Options = new() { Encoder = JavaScriptEncoder.UnsafeRelaxedJsonEscaping };
    private static byte[] Bytes(JsonNode node) => Encoding.UTF8.GetBytes(node.ToJsonString(Options));

    internal static void Run(string root, string school, Action<bool, string> check)
    {
        using var worker = new Oracle();
        foreach (var mode in new[] { "full", "packed", "cold-rebase" })
        {
            var rows = new JsonArray(Enumerable.Range(0, 1024).Select(i => (JsonNode)new JsonObject
                { ["id"] = "BASE-" + i, ["studentId"] = "S1", ["yearId"] = "Y1", ["score"] = i % 21,
                    ["detail"] = new string((char)('A' + i % 26), 96) }).ToArray());
            var original = new JsonObject { ["settings"] = new JsonObject { ["schoolCode"] = school, ["schoolName"] = "Synthetic baseline", ["demoOffline"] = false },
                ["students"] = new JsonArray(new JsonObject { ["id"] = "S1", ["name"] = "Original" }), ["monthlyAssessments"] = rows,
                ["v12"] = new JsonObject { ["operationLedger"] = new JsonArray() } };
            var data = original.DeepClone().AsObject();
            data["_localSync302"] = new JsonObject { ["schoolId"] = school, ["endpoint"] = "https://synthetic.invalid/api/sync", ["revision"] = 17,
                ["signature"] = "synthetic-accepted-baseline725", ["baseDatabase"] = original.DeepClone(), ["changes"] = new JsonArray() };
            data["_localSyncAck317"] = new JsonObject { ["version"] = 1, ["schoolId"] = school, ["endpoint"] = "https://synthetic.invalid/api/sync",
                ["operations"] = new JsonArray(), ["groups"] = new JsonArray(), ["history"] = new JsonArray() };
            if (mode == "packed") data = worker.Call(new JsonObject { ["action"] = "packPlain", ["database"] = data })["database"]!.DeepClone().AsObject();
            if (mode == "cold-rebase") data["monthlyAssessments"]![0]!["score"] = 42;
            var path = Path.Combine(root, "baseline-" + mode + ".db3");
            SchoolSqliteWorkspaceStore.Save(path, Bytes(data), school, false, "BASE725-0");
            var first = Read(path);var initial = Init(worker, path, first, school);
            check(initial["ok"]!.GetValue<bool>() && initial["fullOrigin"]!.GetValue<bool>() == (mode != "packed"), mode + ": the actual native manifest selects only its stored baseline representation");

            JsonObject Packet(bool stop, bool rebase, int? score = null) => worker.Call(new JsonObject { ["action"] = "packet", ["stop"] = stop, ["rebase"] = rebase,
                ["edit"] = score is null ? null : new JsonObject { ["name"] = "Saved " + mode, ["score"] = score.Value } });
            SchoolSqliteWorkspaceStore.LocalPartsReceipt403 Save(JsonObject packet, string sequence)
            {
                var payload = packet["payload"]!.GetValue<string>(); var full = payload.StartsWith("LAZY723:", StringComparison.Ordinal);
                check(full || payload.StartsWith("PARTS403:", StringComparison.Ordinal), mode + ": the actual Worker retains a bounded native save protocol");
                var bytes = Convert.FromBase64String(payload[(full ? "LAZY723:".Length : "PARTS403:".Length)..]);
                bool Context(JsonElement value) => value.GetProperty("settings").GetProperty("schoolCode").GetString() == school;
                var saved = full ? SchoolSqliteWorkspaceStore.SaveLazy723(path, bytes, school, false, sequence, Context)
                    : SchoolSqliteWorkspaceStore.SaveParts403(path, bytes, school, false, sequence, Context);
                var retry = full ? SchoolSqliteWorkspaceStore.SaveLazy723(path, bytes, school, false, sequence + "-retry", Context)
                    : SchoolSqliteWorkspaceStore.SaveParts403(path, bytes, school, false, sequence + "-retry", Context);
                check(retry.AlreadyApplied && retry.Sha == saved.Sha, mode + ": the real native lost-ACK retry preserves its original receipt");
                var confirmed = worker.Call(new JsonObject { ["action"] = "confirm", ["candidateId"] = packet["candidateId"]!.DeepClone(),
                    ["receipt"] = new JsonObject { ["sha"] = saved.Sha, ["sequence"] = saved.Sequence, ["schoolId"] = school, ["isDemo"] = false } });
                check(confirmed["ok"]!.GetValue<bool>(), mode + ": the Worker accepts the actual SQLite receipt, not a fabricated ACK");
                return saved;
            }

            JsonObject packet;
            if (mode == "cold-rebase")
            {
                packet = Packet(true, true);
                check(!packet["pack"]!["full"]!.GetValue<bool>(), "cold-rebase: differing clean live/base SHA origins fall back before the native position guard");
            }
            else
            {
                var partial = Packet(false, false, 99);
                check(partial["kind"]!.GetValue<string>() == "parts", mode + ": accepted startup seed yields a partial save");
                check(partial["pack"]!["full"]!.GetValue<bool>() == (mode == "full"), mode + ": partial save keeps the proven representation");
                if (mode == "full") check(partial["pack"]!["reads"]!.GetValue<int>() == 0, "full: baseline packing performs no historical page reads");
                Save(partial, "BASE725-1");
                packet = Packet(true, mode == "full");
                check(packet["kind"]!.GetValue<string>() == "full" && packet["pack"]!["full"]!.GetValue<bool>() == (mode == "full"), mode + ": stop/new Worker preserves the accepted full-or-packed baseline choice");
                if (mode == "full") check(packet["pack"]!["reads"]!.GetValue<int>() == 0, "full: stop and COW rebase do not re-fingerprint historical rows");
            }
            Save(packet, "BASE725-2");
            var reopened = Read(path);var ready = Init(worker, path, reopened, school);
            var inspected = worker.Call(new JsonObject { ["action"] = "inspect", ["database"] = JsonNode.Parse(reopened.JsonBytes) });
            check(ready["ok"]!.GetValue<bool>() && inspected["schoolId"]!.GetValue<string>() == school && inspected["rows"]!.GetValue<int>() == 1024 && inspected["baseRows"]!.GetValue<int>() == 1024,
                mode + ": real cold startup preserves every live and baseline row and school identity");
            check(inspected["revision"]!.GetValue<int>() == packet["revision"]!.GetValue<int>() && inspected["signature"]!.GetValue<string>() == packet["signature"]!.GetValue<string>(),
                mode + ": the accepted baseline revision and business signature survive actual native save/reopen");
            check(inspected["liveScore"]!.GetValue<int>() == (mode == "cold-rebase" ? 42 : 99) && inspected["baseScore"]!.GetValue<int>() == (mode == "packed" ? 0 : mode == "cold-rebase" ? 42 : 99),
                mode + ": exact live/COW/old baseline values survive native transactions and JS restore");
            check(inspected["storedFull"]!.GetValue<bool>() == (mode == "full"), mode + ": native storage retains only the representation its page origins support");
        }
    }

    private static SchoolSqliteWorkspaceStore.UiRead447 Read(string path) => SchoolSqliteWorkspaceStore.TryReadForUi447(path, 8L * 1024 * 1024, true, projectArrays725: true)!;
    private static JsonObject Init(Oracle worker, string path, SchoolSqliteWorkspaceStore.UiRead447 read, string school)
    {
        var pages = new JsonObject();foreach (var hash in read.LazyArrays725!.Keys)
            pages[hash] = SchoolSqliteWorkspaceStore.ReadUiArrayPage725(path, school, false, read.LazyArrays725, read.LazyBlobs723!, hash);
        return worker.Call(new JsonObject { ["action"] = "init", ["generation"] = Guid.NewGuid().ToString("N"), ["database"] = JsonNode.Parse(read.JsonBytes),
            ["seed"] = JsonSerializer.SerializeToNode(read.Seed), ["pages"] = pages });
    }

    private sealed class Oracle : IDisposable
    {
        private readonly Process process;
        internal Oracle()
        {
            string? script = null;
            foreach (var start in new[] { Environment.CurrentDirectory, AppContext.BaseDirectory })
                for (var dir = new DirectoryInfo(start); dir is not null; dir = dir.Parent)
                { var file = Path.Combine(dir.FullName, "Tests", "RecordWorkspace725", "baseline-worker725.cjs"); if (File.Exists(file)) { script = file; break; } }
            if (script is null) throw new IOException("Synthetic native-baseline oracle is missing.");
            var info = new ProcessStartInfo("node") { UseShellExecute = false, RedirectStandardInput = true, RedirectStandardOutput = true, RedirectStandardError = true };
            info.ArgumentList.Add(script);process = Process.Start(info) ?? throw new IOException("Could not start synthetic native-baseline oracle.");
        }
        internal JsonObject Call(JsonObject request)
        {
            process.StandardInput.WriteLine(request.ToJsonString(Options));process.StandardInput.Flush();
            var line = process.StandardOutput.ReadLineAsync().WaitAsync(TimeSpan.FromSeconds(30)).GetAwaiter().GetResult();
            var reply = JsonNode.Parse(line ?? throw new IOException("Synthetic native-baseline oracle ended early."))!.AsObject();
            if (reply["error"] is JsonNode error) throw new InvalidDataException("Synthetic native-baseline oracle failed: " + error.ToJsonString());
            return reply;
        }
        public void Dispose()
        { process.StandardInput.Close();if (!process.WaitForExit(10000)) process.Kill(entireProcessTree: true);process.Dispose(); }
    }
}
