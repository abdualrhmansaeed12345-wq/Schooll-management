using System.Security.Cryptography;
using System.Text;
using System.Text.Encodings.Web;
using System.Text.Json;
using System.Text.Json.Nodes;
using SchoolManagement.Mobile;

// Synthetic business records only. Counts follow the reported six-year shape;
// no original school values, credentials, documents, or identifiers are used.
internal static class RecordWorkspaceFixture725
{
    internal const string School = "SCH-RECORD725";
    internal const int MonthlyRows = 102528, SubmissionRows = 125312, LedgerRows = 139058;
    internal const int TotalRows = MonthlyRows + SubmissionRows + LedgerRows;
    internal const string Endpoint = "https://127.0.0.1:7463/api/sync";
    internal const int SetupBatchRows = 4096;
    internal const int MaximumSetupRequestBytes = 16 * 1024 * 1024;

    private static JsonObject Record(string prefix, int index)
    {
        // A bijection over uint gives deliberately interleaved ID order
        // without duplicate IDs or random fixtures.
        var id = unchecked((uint)index * 2654435761U);
        return new JsonObject { ["id"] = prefix + "-" + id.ToString("x8"),
            ["studentId"] = "S-" + index % 1300, ["yearId"] = "Y-" + index % 6,
            ["subjectId"] = "SUB-" + index % 13, ["month"] = index % 9 + 1, ["score"] = index % 21,
            ["historicalDetails"] = new string((char)('A' + index % 26), 1536) };
    }

    internal static JsonArray ExpectedFirstMonthlyPage(int firstScore)
    {
        var page = new JsonArray(Enumerable.Range(0, 128).Select(index => (JsonNode)Record("M", index)).ToArray());
        page[0]!["score"] = firstScore;
        return page;
    }

    internal static string PageHash(JsonNode page)
    {
        var options = new JsonSerializerOptions { Encoder = JavaScriptEncoder.UnsafeRelaxedJsonEscaping };
        return Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(page.ToJsonString(options)))).ToLowerInvariant();
    }

    internal static long Create(string path, Action<int, long>? progress = null, int batchRows = SetupBatchRows)
    {
        if (batchRows < 128 || batchRows > SetupBatchRows || batchRows % 128 != 0)
            throw new ArgumentOutOfRangeException(nameof(batchRows));
        var options = new JsonSerializerOptions { Encoder = JavaScriptEncoder.UnsafeRelaxedJsonEscaping };
        byte[] Bytes(JsonNode value) => Encoding.UTF8.GetBytes(value.ToJsonString(options));
        var source = new JsonObject
        {
            ["settings"] = new JsonObject { ["schoolCode"] = School, ["schoolName"] = "Synthetic six-year school725" },
            ["users"] = new JsonArray(new JsonObject { ["id"] = "MANAGER725", ["username"] = "qa-manager725",
                ["role"] = "admin", ["isFullAdmin"] = true, ["active"] = true }),
            ["students"] = new JsonArray(new JsonObject { ["id"] = "S1", ["name"] = "Synthetic student725" }),
            ["years"] = new JsonArray(Enumerable.Range(0, 6).Select(i => (JsonNode)new JsonObject { ["id"] = "Y-" + i, ["name"] = "Year " + i }).ToArray()),
            ["monthlyAssessments"] = new JsonArray(),
            ["v12"] = new JsonObject { ["gradeSubmissions"] = new JsonArray(), ["operationLedger"] = new JsonArray() }
        };
        var data = source.DeepClone().AsObject();
        data["_localSync302"] = new JsonObject { ["schoolId"] = School, ["endpoint"] = Endpoint,
            ["revision"] = 17, ["changes"] = new JsonArray(), ["baseDatabase"] = source };
        data["_localSyncAck317"] = new JsonObject { ["version"] = 1, ["schoolId"] = School, ["endpoint"] = Endpoint,
            ["operations"] = new JsonArray(), ["groups"] = new JsonArray(), ["history"] = new JsonArray() };
        var sha = SchoolSqliteWorkspaceStore.Save(path, Bytes(data), School, false, "fixture725-initial");
        long businessBytes = 0; int written = 0;
        foreach (var collection in new[] { (Path: new[] { "monthlyAssessments" }, Count: MonthlyRows, Prefix: "M"),
            (Path: new[] { "v12", "gradeSubmissions" }, Count: SubmissionRows, Prefix: "G"),
            (Path: new[] { "v12", "operationLedger" }, Count: LedgerRows, Prefix: "L") })
        {
            // Setup alone groups more of the same immutable128-row pages per
            // guarded transaction. The previous1024-row setup repeatedly
            // rescanned every retained page while creating the synthetic data.
            // Runtime partial/full saves and every verification stay unchanged.
            for (var start = 0; start < collection.Count; start += batchRows)
            {
                var end = Math.Min(start + batchRows, collection.Count); var pages = new JsonArray();
                for (var first = start; first < end; first += 128)
                {
                    var page = new JsonArray();
                    for (var i = first; i < Math.Min(first + 128, end); i++)
                    {
                        var row = Record(collection.Prefix, i);
                        businessBytes += Bytes(row).LongLength + 1; page.Add(row);
                    }
                    pages.Add(new JsonObject { ["index"] = first / 128, ["json"] = page.ToJsonString(options) });
                }
                JsonObject Change(IEnumerable<string> pathParts) => new() { ["kind"] = "array",
                    ["path"] = new JsonArray(pathParts.Select(value => (JsonNode)JsonValue.Create(value)!).ToArray()),
                    ["beforeCount"] = start, ["count"] = end, ["pages"] = pages.DeepClone() };
                var request = new JsonObject { ["version"] = 1, ["requestId"] = "FIXTURE725-" + Guid.NewGuid().ToString("N"),
                    ["baseSha"] = sha, ["schoolId"] = School, ["isDemo"] = false,
                    ["changes"] = new JsonArray(Change(collection.Path), Change(new[] { "_localSync302", "baseDatabase" }.Concat(collection.Path))) };
                var requestBytes = Bytes(request);
                if (requestBytes.Length > MaximumSetupRequestBytes)
                    throw new InvalidDataException("Synthetic setup request exceeds its bounded16MiB envelope.");
                sha = SchoolSqliteWorkspaceStore.SaveParts403(path, requestBytes, School, false,
                    "fixture725-" + written, root => root.GetProperty("settings").GetProperty("schoolCode").GetString() == School).Sha;
                written += end - start; progress?.Invoke(written, businessBytes);
            }
        }
        return businessBytes;
    }

    internal static IEnumerable<JsonObject> Arrays(JsonNode data)
    {
        yield return data["monthlyAssessments"]!.AsObject();
        yield return data["v12"]!["gradeSubmissions"]!.AsObject();
        yield return data["v12"]!["operationLedger"]!.AsObject();
    }

    internal static string HistoryIndex(JsonNode data)
    {
        using var hash = IncrementalHash.CreateHash(HashAlgorithmName.SHA256);
        foreach (var array in Arrays(data)) hash.AppendData(Encoding.UTF8.GetBytes(array.ToJsonString()));
        return Convert.ToHexString(hash.GetHashAndReset()).ToLowerInvariant();
    }
}
