using System.Diagnostics;
using System.Text.Json;
using System.Text.Json.Nodes;
using SchoolManagement.Mobile;

// This comparison uses the real C# generator and guarded SQLite writer twice.
// The native projection verifies each referenced page without expanding the
// complete607MB image into memory. No school or device data is supplied.
internal static class SetupParity725
{
    internal static void Run()
    {
        var directory = Path.Combine(Path.GetTempPath(), "school725-setup-parity-" + Guid.NewGuid().ToString("N"));
        Directory.CreateDirectory(directory);
        var results = new List<object>();
        JsonNode? reference = null;
        string? referenceIndex = null;
        var referenceWrites = 0;
        try
        {
            foreach (var batchRows in new[] { 1024, RecordWorkspaceFixture725.SetupBatchRows })
            {
                var path = Path.Combine(directory, "batch-" + batchRows + ".db3");
                var timer = Stopwatch.StartNew(); var writes = 0; var written = 0;
                var businessBytes = RecordWorkspaceFixture725.Create(path, (count, bytes) =>
                {
                    Require(count > written && count - written <= batchRows, "Unexpected setup batch or row order.");
                    written = count; writes++;
                }, batchRows);
                var setupSeconds = timer.Elapsed.TotalSeconds;
                Require(businessBytes == 607179388L && written == RecordWorkspaceFixture725.TotalRows,
                    "Synthetic business bytes or historical record counts changed.");
                GC.Collect(); var memoryBefore = GC.GetTotalMemory(true);
                long verifiedBytes = 0;
                var read = SchoolSqliteWorkspaceStore.TryReadForUi447(path, 32L * 1024 * 1024, true,
                    bytes => verifiedBytes += bytes, projectArrays725: true)
                    ?? throw new InvalidDataException("Synthetic setup projection is missing.");
                var retainedBytes = Math.Max(0, GC.GetTotalMemory(true) - memoryBefore);
                Require(read.JsonBytes.LongLength < 2L * 1024 * 1024 && retainedBytes < 32L * 1024 * 1024,
                    "Synthetic setup projection or retained startup memory is unbounded.");
                var expectedPages = (RecordWorkspaceFixture725.MonthlyRows + 127) / 128
                    + (RecordWorkspaceFixture725.SubmissionRows + 127) / 128
                    + (RecordWorkspaceFixture725.LedgerRows + 127) / 128;
                Require(read.LazyArrays725?.Count == expectedPages && verifiedBytes >= businessBytes,
                    "Not every unique original128-row page was verified.");
                var data = JsonNode.Parse(read.JsonBytes)!;
                var baseline = data["_localSync302"]!["baseDatabase"]!;
                var arrays = RecordWorkspaceFixture725.Arrays(data).ToArray();
                var baselineArrays = RecordWorkspaceFixture725.Arrays(baseline).ToArray();
                var counts = new[] { RecordWorkspaceFixture725.MonthlyRows,
                    RecordWorkspaceFixture725.SubmissionRows, RecordWorkspaceFixture725.LedgerRows };
                for (var i = 0; i < arrays.Length; i++)
                    Require(arrays[i]["count"]!.GetValue<int>() == counts[i]
                        && JsonNode.DeepEquals(arrays[i], baselineArrays[i]),
                        "Live records or the independent baseline changed during setup.");
                var index = RecordWorkspaceFixture725.HistoryIndex(data);
                if (reference is null)
                {
                    reference = data; referenceIndex = index; referenceWrites = writes;
                }
                else
                {
                    Require(JsonNode.DeepEquals(reference, data) && index == referenceIndex,
                        "Setup batching changed a record page, ordering, baseline or projected field.");
                    Require(writes < referenceWrites, "Setup batching did not reduce repeated initialization commits.");
                }
                results.Add(new { batchRows, writes, setupSeconds, totalSeconds = timer.Elapsed.TotalSeconds,
                    businessBytes, written, pages = expectedPages, verifiedBytes, historyIndex = index,
                    projectedBytes = read.JsonBytes.Length, retainedStartupBytes = retainedBytes,
                    maximumSerializedSetupRequestBytes = RecordWorkspaceFixture725.MaximumSetupRequestBytes });
            }
            Console.WriteLine(JsonSerializer.Serialize(new { fixtureSetupParity725 = true,
                completePageHashesAndProjectionUnchanged = true, setupOnly = true,
                runtimeChecksOrDeadlinesChanged = false, cases = results }));
        }
        finally { Directory.Delete(directory, true); }
    }

    private static void Require(bool condition, string message)
    {
        if (!condition) throw new InvalidDataException(message);
    }
}
