using System.Diagnostics;
using System.Security.Cryptography;
using System.Text;
using System.Text.Encodings.Web;
using System.Text.Json;
using System.Text.Json.Nodes;
using Microsoft.Data.Sqlite;
using SchoolManagement.Mobile;

// Explicit local-only proof. No input location, school identifier, credential,
// record value, or data file is included in the output or repository. CI does
// not invoke this mode; its argument is supplied by the authorized local user.
internal static class PrivateFixture725
{
    internal static int Run(string inputPath)
    {
        var source = Path.GetFullPath(inputPath);
        var root = Path.Combine(Path.GetTempPath(), "school-private-proof725-" + Guid.NewGuid().ToString("N"));
        Directory.CreateDirectory(root);
        if (!OperatingSystem.IsWindows()) File.SetUnixFileMode(root, UnixFileMode.UserRead | UnixFileMode.UserWrite | UnixFileMode.UserExecute);
        var watch = Stopwatch.StartNew(); var phase = "input";
        var phaseWatch = Stopwatch.StartNew(); var phaseSeconds = new Dictionary<string, double>();
        void Phase(string value)
        {
            phaseSeconds[phase] = phaseWatch.Elapsed.TotalSeconds;
            phase = value; phaseWatch.Restart();
        }
        var jsonOptions = new JsonSerializerOptions { Encoder = JavaScriptEncoder.UnsafeRelaxedJsonEscaping };
        var sourceHash = "";
        try
        {
            using (var stream = File.OpenRead(source)) sourceHash = Convert.ToHexString(SHA256.HashData(stream)).ToLowerInvariant();
            byte[]? bytes = File.ReadAllBytes(source);
            var sourceBytes = bytes.LongLength;
            string school; bool hasBaseline;
            using (var document = JsonDocument.Parse(bytes))
            {
                var data = document.RootElement;
                school = data.GetProperty("settings").GetProperty("schoolCode").GetString() ?? "";
                hasBaseline = data.TryGetProperty("_localSync302", out var sync) && sync.ValueKind == JsonValueKind.Object && sync.TryGetProperty("baseDatabase", out var baseline) && baseline.ValueKind == JsonValueKind.Object;
            }
            if (string.IsNullOrEmpty(school)) throw new InvalidDataException("Missing input identity.");
            Phase("native-import");
            Console.WriteLine(JsonSerializer.Serialize(new { phase, sourceBytes, localOnly = true }));
            var databasePath = Path.Combine(root, "fixture.db3");
            var sha = SchoolSqliteWorkspaceStore.Save(databasePath, bytes, school, false, "fixture-import725");
            bytes = null; GC.Collect();
            Phase("native-projection");
            var memoryBefore = GC.GetTotalMemory(true);
            var read = SchoolSqliteWorkspaceStore.TryReadForUi447(databasePath, 32L * 1024 * 1024, true, projectArrays725: true)
                ?? throw new InvalidDataException("No projected fixture.");
            if (read.Seed?.receipt.sha != sha || read.LazyArrays725 is not { Count: > 0 }) throw new InvalidDataException("Unverified record projection.");
            var retained = Math.Max(0, GC.GetTotalMemory(true) - memoryBefore);
            var projection = JsonNode.Parse(read.JsonBytes)!.AsObject();
            var arrays = new List<JsonObject>();
            void Gather(JsonNode? value)
            {
                if (value is JsonObject obj)
                {
                    if (obj.ContainsKey("$schoolLazyArray725")) { arrays.Add(obj); return; }
                    foreach (var item in obj) Gather(item.Value);
                }
                else if (value is JsonArray list) foreach (var row in list) Gather(row);
            }
            Gather(projection);
            var projectedRows = arrays.Sum(a => a["count"]!.GetValue<long>());
            var pagesDirectory = Path.Combine(root, "pages725"); Directory.CreateDirectory(pagesDirectory);
            if (!OperatingSystem.IsWindows()) File.SetUnixFileMode(pagesDirectory, UnixFileMode.UserRead | UnixFileMode.UserWrite | UnixFileMode.UserExecute);
            void WritePrivate(string path, byte[] content)
            {
                File.WriteAllBytes(path, content);
                if (!OperatingSystem.IsWindows()) File.SetUnixFileMode(path, UnixFileMode.UserRead | UnixFileMode.UserWrite);
            }
            foreach (var page in read.LazyArrays725)
            {
                var text = SchoolSqliteWorkspaceStore.ReadUiArrayPage725(databasePath, school, false, read.LazyArrays725, read.LazyBlobs723!, page.Key);
                WritePrivate(Path.Combine(pagesDirectory, page.Key + ".json"), Encoding.UTF8.GetBytes(text));
            }
            var projectedPath = Path.Combine(root, "projection.json"); WritePrivate(projectedPath, read.JsonBytes);
            Phase("production-js-signature");
            Console.WriteLine(JsonSerializer.Serialize(new { phase, projectedBytes = read.JsonBytes.Length, projectedRows, pages = read.LazyArrays725.Count }));
            var oraclePath = FindOracle();
            var start = new ProcessStartInfo("node") { UseShellExecute = false, RedirectStandardOutput = true, RedirectStandardError = true };
            start.ArgumentList.Add("--max-old-space-size=128"); start.ArgumentList.Add(oraclePath);
            start.ArgumentList.Add(projectedPath); start.ArgumentList.Add(SchoolSqliteWorkspaceStore.DocumentsDirectory(databasePath));
            start.ArgumentList.Add(Guid.NewGuid().ToString("N")); start.ArgumentList.Add(hasBaseline ? "fixture-cold" : "fixture-remote");
            using var process = Process.Start(start) ?? throw new IOException("Could not start the local oracle.");
            var outputTask = process.StandardOutput.ReadToEndAsync(); var errorTask = process.StandardError.ReadToEndAsync();
            long sampledJsPeak = 0;
            // Linux ru_maxrss can retain the parent's fork/exec high-water
            // mark. Sample the running Node child independently so the
            // one-off legacy input import cannot masquerade as JS memory.
            while (!process.WaitForExit(100))
            {
                try { process.Refresh(); sampledJsPeak = Math.Max(sampledJsPeak, process.WorkingSet64); }
                catch (InvalidOperationException) { }
            }
            var output = outputTask.GetAwaiter().GetResult(); _ = errorTask.GetAwaiter().GetResult();
            if (process.ExitCode != 0) throw new InvalidDataException("The local signature oracle failed; private stderr was not logged.");
            using var oracle = JsonDocument.Parse(output);
            if (!oracle.RootElement.TryGetProperty("signature", out _)) throw new InvalidDataException("Missing signature proof.");
            var jsPeak = oracle.RootElement.GetProperty("peakRssBytes").GetInt64();
            Phase("cow-save-restart");
            var candidate = projection["monthlyAssessments"] is JsonObject monthly && monthly.ContainsKey("$schoolLazyArray725") ? monthly : arrays.First();
            var firstHash = candidate["parts"]![0]!.GetValue<string>();
            var pageRows = JsonNode.Parse(SchoolSqliteWorkspaceStore.ReadUiArrayPage725(databasePath, school, false, read.LazyArrays725, read.LazyBlobs723!, firstHash))!.AsArray();
            if (pageRows[0] is not JsonObject firstRow) throw new InvalidDataException("No object row for local COW proof.");
            // A private test-only field is changed in the disposable native
            // copy. No domain operation or server acceptance is claimed.
            firstRow["__nativeFixture725"] = true;
            candidate["beforeCount"] = candidate["count"]!.DeepClone();
            candidate["pages"] = new JsonArray(new JsonObject { ["index"] = 0, ["rows"] = pageRows });
            var originalPages = read.LazyArrays725.Keys.ToHashSet(StringComparer.Ordinal);
            var request = new JsonObject { ["version"] = 1, ["requestId"] = "PRIVATE-FIXTURE725", ["baseSha"] = sha,
                ["schoolId"] = school, ["isDemo"] = false, ["database"] = projection };
            var receipt = SchoolSqliteWorkspaceStore.SaveLazy723(databasePath, Encoding.UTF8.GetBytes(request.ToJsonString(jsonOptions)), school, false,
                "private-fixture-edit725", data => data.GetProperty("settings").GetProperty("schoolCode").GetString() == school);
            var reopened = SchoolSqliteWorkspaceStore.TryReadForUi447(databasePath, 32L * 1024 * 1024, true, projectArrays725: true)
                ?? throw new InvalidDataException("Missing cold fixture.");
            if (reopened.Seed?.receipt.sha != receipt.Sha || reopened.LazyArrays725 is null)
                throw new InvalidDataException("Cold receipt mismatch.");
            var newPages = reopened.LazyArrays725.Keys.Where(id => !originalPages.Contains(id)).ToArray();
            if (newPages.Length != 1 || originalPages.Except(reopened.LazyArrays725.Keys).Any(id => id != firstHash))
                throw new InvalidDataException("A one-page edit changed unrelated historical pages.");
            var changed = JsonNode.Parse(SchoolSqliteWorkspaceStore.ReadUiArrayPage725(databasePath, school, false, reopened.LazyArrays725, reopened.LazyBlobs723!, newPages[0]))!;
            if (changed[0]!["__nativeFixture725"]?.GetValue<bool>() != true) throw new InvalidDataException("The copied page edit did not persist.");
            using (var stream = File.OpenRead(source))
                if (Convert.ToHexString(SHA256.HashData(stream)).ToLowerInvariant() != sourceHash) throw new InvalidDataException("Input file changed.");
            phaseSeconds[phase] = phaseWatch.Elapsed.TotalSeconds;
            Console.WriteLine(JsonSerializer.Serialize(new { ok = true, localOnly = true, sourceUnchanged = true,
                sourceBytes, sourceSha256 = sourceHash, originalBaselinePresent = hasBaseline, projectedRows,
                verifiedPages = read.LazyArrays725.Count, verifiedBlobs = read.LazyBlobs723?.Count ?? 0,
                projectedBytes = read.JsonBytes.Length, retainedManagedBytes = retained, jsPeakRssBytes = jsPeak,
                independentlySampledJsPeakRssBytes = sampledJsPeak,
                oracleBlobReads = oracle.RootElement.GetProperty("reads").GetInt64(),
                oracleBlobBytesRead = oracle.RootElement.GetProperty("bodyBytes").GetInt64(),
                oraclePageReads = oracle.RootElement.GetProperty("pageReads").GetInt64(),
                oraclePageBytesRead = oracle.RootElement.GetProperty("pageBytes").GetInt64(),
                nativePeakWorkingSetBytes = Process.GetCurrentProcess().PeakWorkingSet64, nativePeakIncludesLegacyImport = true,
                unchangedHistoricalPagesVerified = true, phaseSeconds,
                nativeCowSaveRestartVerified = true, elapsedSeconds = watch.Elapsed.TotalSeconds,
                scope = "Authorized local fixture import, native projection, production JS signature under128MiB heap, COW save/restart. Not Android WebView or live server validation." }));
            return 0;
        }
        catch (Exception error)
        {
            // Messages/stack traces can contain record values from assertion
            // libraries. Report only the bounded phase and exception category.
            Console.Error.WriteLine(JsonSerializer.Serialize(new { ok = false, localOnly = true, phase, errorType = error.GetType().Name,
                errorMethods = new StackTrace(error).GetFrames().Take(4).Select(frame => frame.GetMethod()?.DeclaringType?.Name + "." + frame.GetMethod()?.Name).ToArray(),
                privateValuesLogged = false, elapsedSeconds = watch.Elapsed.TotalSeconds }));
            return 1;
        }
        finally
        {
            SqliteConnection.ClearAllPools();
            if (Directory.Exists(root)) Directory.Delete(root, true);
        }
    }

    private static string FindOracle()
    {
        foreach (var start in new[] { Directory.GetCurrentDirectory(), AppContext.BaseDirectory })
            for (var directory = new DirectoryInfo(start); directory is not null; directory = directory.Parent)
            {
                var candidate = Path.Combine(directory.FullName, "Tests", "BootstrapStage724", "signature-oracle.cjs");
                if (File.Exists(candidate)) return candidate;
            }
        throw new IOException("Production signature oracle was not found.");
    }
}
