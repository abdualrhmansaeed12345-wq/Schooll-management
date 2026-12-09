using System.Diagnostics;
using System.Text;
using System.Text.Json;
using SchoolManagement.Mobile;

var assertions = 0;
void Check(bool condition, string message)
{
    assertions++;
    if (!condition) throw new InvalidOperationException(message);
}

var generation = Guid.NewGuid().ToString("N");
var stale = Guid.NewGuid().ToString("N");
var progress = new StartupProgress723();
progress.Begin(generation, 0);
Check(!progress.Read(generation, 30_001)!.Value.Expired, "A 30-second slow startup was treated as a failure.");
Check(!progress.Stage(generation, "readiness-probe", 100_000), "A probe masqueraded as real progress.");
Check(progress.Read(generation, 120_000)!.Value.Expired, "A stalled preparation was not bounded.");
Check(!progress.Stage(stale, "sqlite-ready", 119_000), "A stale generation prolonged the current load.");

progress.Begin(generation, 0);
Check(progress.Preparation(generation, 65_536, 100_000), "Verified attachment reads did not advance preparation.");
Check(!progress.Read(generation, 180_000)!.Value.Expired, "A large school expired while its attachment verification advanced.");
Check(!progress.Preparation(generation, 65_536, 210_000), "Repeated native byte counts prolonged a stalled preparation.");
Check(!progress.Preparation(stale, 131_072, 211_000), "An old page prolonged attachment verification.");
Check(progress.Stage(generation, "sqlite-ready", 212_000), "Verified preparation could not move to its next phase.");
Check(!progress.Preparation(generation, 131_072, 213_000), "Late native reads moved the watchdog backwards.");

progress.Begin(generation, 0);
Check(progress.Stage(generation, "sqlite-ready", 90_000), "Verified native preparation was not recorded.");
Check(!progress.Stage(generation, "sqlite-begin", 190_000), "A backwards phase reset the idle timeout.");
Check(!progress.Read(generation, 150_000)!.Value.Expired, "Forward native preparation did not extend the idle budget.");
Check(progress.Transfer(generation, 131_072, 524_288, false, 200_000), "The first real chunk was not observed.");
Check(!progress.Transfer(generation, 131_072, 524_288, false, 300_000), "Repeated counters prolonged a stalled transfer.");
Check(!progress.Transfer(generation, 100_000, 524_288, false, 301_000), "Regressing counters prolonged a stalled transfer.");
Check(!progress.Transfer(generation, 524_288, 524_288, true, 199_999), "A backwards clock was accepted.");
Check(progress.Transfer(generation, 262_144, 524_288, false, 310_000), "A slow but advancing transfer was rejected.");
Check(!progress.Read(generation, 400_000)!.Value.Expired, "A slow advancing transfer expired after the old deadline.");
Check(!progress.Transfer(generation, 400_000, 524_288, true, 410_000), "An incomplete transfer was marked complete.");
Check(progress.Transfer(generation, 524_288, 524_288, true, 415_000), "Exact completion was not recorded.");
Check(!progress.Read(generation, 500_000)!.Value.Expired, "The renderer got no bounded time after the final chunk.");
Check(progress.Read(generation, 535_000)!.Value.Expired, "A stalled parse after transfer had no idle deadline.");

progress.Begin(generation, 0);
for (long at = 50_000; at <= 900_000; at += 50_000)
    progress.Transfer(generation, at, 1_000_000, false, at);
Check(progress.Read(generation, 900_000)!.Value.Expired, "Continuous small progress escaped the total startup deadline.");
progress.Begin(generation, 0);
for (long at = 60_000; at <= 960_000; at += 60_000)
    progress.Preparation(generation, at * 1024, at);
Check(!progress.Read(generation, 960_001)!.Value.Expired, "A verified progressing large SQLite read entered recovery.");
progress.Stage(generation, "sqlite-ready", 960_002);
Check(!progress.Read(generation, 960_003)!.Value.Expired, "The UI lost the time earned by verified SQLite pages.");
Check(progress.Read(generation, 1_080_003)!.Value.Expired, "A stalled large local startup failed to time out.");
var next = Guid.NewGuid().ToString("N");
progress.Begin(next, 900_001);
Check(progress.Read(generation, 900_002) is null, "A retry exposed stale progress.");
Check(!progress.Read(next, 900_002)!.Value.Expired, "A retry inherited the failed generation's elapsed time.");
// Counter arithmetic is 64-bit. This is a progress-policy check, not a claim
// that a 5 GiB JSON school was hydrated inside a WebView.
Check(progress.Transfer(next, 4L * 1024 * 1024 * 1024, 5L * 1024 * 1024 * 1024, false, 900_003), "64-bit counters were rejected.");
Check(progress.Read(next, 900_004)!.Value.Description.Contains("80"), "Large progress arithmetic overflowed.");

var chunks = new UiStartupChunks403();
var payload = string.Concat(Enumerable.Repeat("بيانات مدرسة آمنة 🏫", 30_000));
var lease = new TrackingLease();
var reader = new TrackingReader(payload);
chunks.PrepareReader720(generation, payload.Length, reader, lease);
Check(chunks.Progress723(stale) is null, "A stale document read current transfer counters.");
Check(chunks.Read(stale, 0, 10) == "", "A stale document read the current snapshot.");
Check(!chunks.Complete(generation, payload.Length), "Unread data was marked complete.");
var copied = new System.Text.StringBuilder(payload.Length);
for (var offset = 0; offset < payload.Length;)
{
    var count = Math.Min(UiStartupChunks403.ChunkCharacters, payload.Length - offset);
    Check(chunks.Read(generation, offset + 1, count) == "", "An out-of-order read advanced the stream.");
    var part = chunks.Read(generation, offset, count);
    Check(part.Length == count, "A complete chunk was not returned.");
    copied.Append(part); offset += part.Length;
    var observed = chunks.Progress723(generation)!.Value;
    Check(observed.Read == offset && observed.Length == payload.Length && !observed.Complete, "Counters did not reflect the exact consumed data.");
}
Check(copied.ToString() == payload, "Chunk transfer changed Arabic or surrogate characters.");
Check(reader.MaximumRequest <= UiStartupChunks403.ChunkCharacters, "The native reader allocated an unbounded read buffer.");
Check(!chunks.Complete(stale, payload.Length), "A stale completion released another document's snapshot.");
Check(chunks.Complete(generation, payload.Length) && chunks.IsComplete(generation), "The verified final read did not complete.");
Check(lease.Disposed && reader.Disposed, "Completion retained the native reader or snapshot lease.");
Check(chunks.Progress723(generation)!.Value.Complete, "Completion was not visible to the watchdog.");
Check(chunks.Read(generation, 0, 1) == "", "A completed startup payload was replayed.");

var failedLease = new TrackingLease();
chunks.PrepareReader720(next, 20, new StringReader("short"), failedLease);
try { chunks.Read(next, 0, 20); throw new InvalidOperationException("A truncated snapshot was accepted."); }
catch (InvalidDataException) { assertions++; }
Check(chunks.Progress723(next)!.Value.Read == 0, "A failed read reported fake progress.");
Check(chunks.Fail(next) && failedLease.Disposed && !chunks.IsComplete(next), "Failure did not release staging data safely.");
chunks.Clear();
Check(chunks.Progress723(next) is null, "Clearing the old renderer retained its transfer state.");

var ready = new AppDocumentReadiness313();
var readyGeneration = ready.Begin();
Check(!ready.Accept(readyGeneration, "failed723:JSON_INVALID"), "A failed payload was considered ready.");
Check(!ready.Accept(stale, "ready"), "A previous document enabled the current UI.");
Check(ready.Accept(readyGeneration, "ready"), "A healthy document could not become ready.");
var retryGeneration = ready.Begin();
Check(!ready.Ready && !ready.Accept(readyGeneration, "ready"), "A retry inherited old readiness.");
var diagnosticRoot = Path.Combine(Path.GetTempPath(), "startup723-" + Guid.NewGuid().ToString("N"));
try
{
    NativeStartupDiagnostics327.Record(diagnosticRoot, retryGeneration, "startup-integrity-failed723", 321);
    using var diagnostic = JsonDocument.Parse(File.ReadAllText(Path.Combine(diagnosticRoot, NativeStartupDiagnostics327.FileName)));
    Check(diagnostic.RootElement.GetProperty("phase").GetString() == "startup-integrity-failed723", "Startup integrity failures were missing from native diagnostics.");
}
finally { if (Directory.Exists(diagnosticRoot)) Directory.Delete(diagnosticRoot, true); }
var legacyAssertions = assertions;

// Exercise the second channel with a real-sized manifest, without putting it
// back into HTML. This is synthetic transport data, not a school capacity test.
var seedChunks = new UiStartupChunks403();
var dbChunks = new UiStartupChunks403();
var dbLease = new TrackingLease();
var dbReader = new TrackingReader(payload);
dbChunks.PrepareReader720(generation, payload.Length, dbReader, dbLease);
var mediaPages = Enumerable.Range(0, 192).Select(page =>
    Enumerable.Range(page * 128, 128).Select(row => new[] { "ATT-" + row.ToString("D6"), "data", new string('a', 64) }).ToArray()).ToArray();
var seedJson = JsonSerializer.Serialize(new {
    version = 1, documentGeneration447 = generation,
    receipt = new { sha = new string('b', 64), sequence = "startup-724", schoolId = "SCH-SEED724", isDemo = false },
    manifest = new { version = 1, entries = new[] { new {
        path = new[] { "studentAttachments292" }, kind = "array", count = 24_576,
        parts = Enumerable.Repeat(new string('c', 64), 192).ToArray(), media617 = mediaPages
    } } }
});
const string rawUnicode = "\uFEFFمدرسة 🏫 e\u0301 \u2028 \u2029 </script>";
seedJson = seedJson.Replace("ATT-000000", rawUnicode, StringComparison.Ordinal);
// Place a UTF-16 surrogate pair across the exact 128 KiB character boundary.
// The deliberately long synthetic reference tests transport, not domain IDs.
var boundaryAt = seedJson.IndexOf("ATT-000001", StringComparison.Ordinal);
var boundaryPadding = (UiStartupChunks403.ChunkCharacters - 1 - boundaryAt % UiStartupChunks403.ChunkCharacters + UiStartupChunks403.ChunkCharacters) % UiStartupChunks403.ChunkCharacters;
seedJson = seedJson.Replace("ATT-000001", new string('X', boundaryPadding) + "🏫boundary", StringComparison.Ordinal);
var seedBytes = Encoding.UTF8.GetByteCount(seedJson);
Check(seedBytes > 2 * 1024 * 1024, "The receipt/manifest fixture did not exceed the observed inline metadata size.");
Check(char.IsHighSurrogate(seedJson[boundaryAt + boundaryPadding]) && (boundaryAt + boundaryPadding + 1) % UiStartupChunks403.ChunkCharacters == 0,
    "The native fixture did not split its supplementary character at a JNI chunk boundary.");
var seedScript = seedChunks.PrepareSeed724(generation, seedJson);
Check(seedScript.Length < 4096 && !seedScript.Contains(rawUnicode, StringComparison.Ordinal), "The generated HTML still embeds the manifest or its raw Unicode.");
Check(dbChunks.Progress723(generation) is { Read: 0, Complete: false } && !dbLease.Disposed && !dbReader.Disposed,
    "Preparing the seed replaced the database channel or released its reader.");
Check(seedChunks.Progress723(generation) is { Read: 0, Complete: false } && seedChunks.Progress723(stale) is null,
    "The separate seed did not use the original document generation.");
Check(seedChunks.Read(stale, 0, 1) == "" && !seedChunks.Fail(stale), "A stale document consumed or invalidated the seed.");
Check(seedChunks.Read(generation, 1, 1) == "" && seedChunks.Read(generation, 0, UiStartupChunks403.ChunkCharacters + 1) == "",
    "A seed read bypassed its order or chunk bound.");
Check(!seedChunks.Complete(generation, seedJson.Length), "An unread manifest was acknowledged.");
var nativeSeedParts = new List<string>();
for (var offset = 0; offset < seedJson.Length;)
{
    var part = seedChunks.Read(generation, offset, Math.Min(UiStartupChunks403.ChunkCharacters, seedJson.Length - offset));
    if (part.Length == 0) throw new InvalidOperationException("A complete seed chunk was unavailable.");
    nativeSeedParts.Add(part); offset += part.Length;
}
Check(string.Concat(nativeSeedParts) == seedJson && seedChunks.Progress723(generation) is { Complete: false },
    "Ordered seed reads changed raw Unicode or acknowledged before parsing.");
Check(!seedChunks.Complete(generation, seedJson.Length - 1) && !seedChunks.Complete(stale, seedJson.Length),
    "A partial or stale seed ACK was accepted.");
Check(seedChunks.Complete(generation, seedJson.Length) && seedChunks.IsComplete(generation), "The exact seed completion was rejected.");
Check(seedChunks.Read(generation, 0, 1) == "" && !seedChunks.Complete(generation, seedJson.Length), "A seed or completion was replayed.");
Check(!dbChunks.IsComplete(generation) && !dbLease.Disposed && dbChunks.Read(generation, 0, 16) == payload[..16],
    "Completing the seed affected the database transfer.");
dbChunks.Clear();
Check(dbLease.Disposed && dbReader.Disposed && seedChunks.IsComplete(generation), "Clearing the database channel invalidated the completed seed.");
var dbJson = JsonSerializer.Serialize(new { settings = new { schoolCode = "SCH-SEED724", schoolName = "مدرسة الأصل 🏫" }, users = Array.Empty<object>() });
var dbScript = dbChunks.Prepare(generation, dbJson);
Check(dbChunks.Read(generation, 0, dbJson.Length) == dbJson && dbChunks.Complete(generation, dbJson.Length), "The independent database fixture did not complete.");
seedChunks.PrepareSeed724(generation, "{invalid}");
Check(seedChunks.Read(generation, 0, 9) == "{invalid}" && seedChunks.Fail(generation) && !seedChunks.IsComplete(generation) && dbChunks.IsComplete(generation),
    "Seed failure after a complete database crossed the channels or permitted saving.");
Check(seedChunks.Read(generation, 0, 1) == "" && seedChunks.Progress723(generation) is null && !seedChunks.Fail(generation),
    "A failed seed retained a readable capability, threw on a repeated read, or repeated its failure callback.");
Check(seedChunks.PrepareSeed724(next, "") == "" && seedChunks.IsComplete(next) && !seedChunks.IsComplete(generation),
    "A pristine school did not complete its empty seed for the current generation.");
Check(!seedChunks.Fail(generation) && seedChunks.IsComplete(next), "A late seed failure revoked the next document.");
seedChunks.Clear();
Check(seedChunks.Progress723(next) is null && !seedChunks.IsComplete(next), "Renderer disposal retained a seed capability.");

// JSON encoders may replace an isolated surrogate at an individual chunk's
// edge. Transport the actual UTF-16 code units to Node without normalizing them.
var nativeSeedPartsUtf16 = nativeSeedParts.Select(part => {
    var bytes = new byte[part.Length * 2];
    for (var i = 0; i < part.Length; i++) System.Buffers.Binary.BinaryPrimitives.WriteUInt16LittleEndian(bytes.AsSpan(i * 2, 2), part[i]);
    return Convert.ToBase64String(bytes);
}).ToArray();
var oracle = RunSeedOracle724(new { generation, stale, seedJson, seedScript, nativeSeedPartsUtf16, dbJson, dbScript });
Check(oracle.GetProperty("ok").GetBoolean() && oracle.GetProperty("cases").GetInt32() == 10, "The generated seed script did not pass every browser oracle case.");
Check(oracle.GetProperty("characters").GetInt32() == seedJson.Length && oracle.GetProperty("utf8Bytes").GetInt32() == seedBytes,
    "The browser oracle did not execute the exact native seed fixture.");
Check(oracle.GetProperty("seedChunks").GetInt32() == nativeSeedParts.Count && oracle.GetProperty("originalGeneration").GetString() == generation,
    "The browser oracle changed the actual chunk sequence or document generation.");
Console.WriteLine(JsonSerializer.Serialize(new { ok = true, assertions, legacyAssertions,
    test = "StartupIntegrity723 native policy and independent ordered startup/seed chunks",
    seed = oracle, readinessProbe = AppDocumentReadiness313.Probe(retryGeneration) }));

static JsonElement RunSeedOracle724(object input)
{
    string? script = null;
    foreach (var start in new[] { Directory.GetCurrentDirectory(), AppContext.BaseDirectory })
        for (var current = new DirectoryInfo(start); current is not null; current = current.Parent)
        {
            var candidate = Path.Combine(current.FullName, "Tests", "StartupIntegrity723", "startup-seed724.oracle.cjs");
            if (File.Exists(candidate)) { script = candidate; break; }
        }
    if (script is null) throw new IOException("Cannot find the generated startup seed JavaScript oracle.");
    using var process = Process.Start(new ProcessStartInfo("node") {
        UseShellExecute = false, RedirectStandardInput = true, RedirectStandardOutput = true, RedirectStandardError = true,
        ArgumentList = { script }
    }) ?? throw new IOException("Cannot start the generated startup seed JavaScript oracle.");
    var output = process.StandardOutput.ReadToEndAsync();
    var error = process.StandardError.ReadToEndAsync();
    process.StandardInput.Write(JsonSerializer.Serialize(input)); process.StandardInput.Close();
    if (!process.WaitForExit(30_000)) { process.Kill(true); throw new IOException("The generated startup seed JavaScript oracle timed out."); }
    if (process.ExitCode != 0) throw new InvalidOperationException("Generated startup seed JavaScript oracle failed: " + error.GetAwaiter().GetResult());
    using var result = JsonDocument.Parse(output.GetAwaiter().GetResult());
    return result.RootElement.Clone();
}

sealed class TrackingLease : IDisposable
{
    internal bool Disposed;
    public void Dispose() => Disposed = true;
}
sealed class TrackingReader(string text) : StringReader(text)
{
    internal int MaximumRequest;
    internal bool Disposed;
    public override int ReadBlock(char[] buffer, int index, int count)
    {
        MaximumRequest = Math.Max(MaximumRequest, count);
        return base.ReadBlock(buffer, index, count);
    }
    protected override void Dispose(bool disposing) { Disposed = true; base.Dispose(disposing); }
}
