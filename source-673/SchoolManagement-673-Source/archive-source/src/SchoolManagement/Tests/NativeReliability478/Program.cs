using System.Collections.Concurrent;
using System.Security.Cryptography;
using System.Text.Json;
using SchoolManagement.Mobile;

SQLitePCL.Batteries_V2.Init();
var area = Path.GetFullPath(args[0]); Directory.CreateDirectory(area);
var baselineOnly = args.Contains("--baseline-only");
var fastOnly = args.Contains("--fast-only");
var checks = new ConcurrentQueue<object>();
var fixtures = new ConcurrentQueue<Fixture478>();
void Check(string name, bool ok, object? evidence = null)
{
    checks.Enqueue(new { name, ok, evidence }); Console.WriteLine((ok ? "PASS " : "FAIL ") + name);
    if (!ok) throw new InvalidOperationException(name);
}
void Original(Fixture478 f, string status)
{
    var row = f.Row();
    Check(f.Name + ": original immutable operation and status", row.Status == status && row.Id == f.OperationId && row.Hash == f.PayloadHash && row.Payload == f.PayloadJson && (status != "Acknowledged" || row.Revision == 2), new { row.Status, row.Revision, immutable = row.Hash == f.PayloadHash && row.Payload == f.PayloadJson });
}
Fixture478 New(string name, int padding = 0, string action = "sync_status") { var f = new Fixture478(name, area, padding, action); fixtures.Enqueue(f); Fixture478.Active.Value = f; return f; }
async Task BaselineEndpoint()
{
    var f = New("baseline-endpoint"); f.Mode = "endpoint-never"; var page = new BaselinePage478(f);
    var task = page.RunAsync("v1392_fixture_baseline_endpoint"); await Task.Delay(250);
    Check("baseline endpoint leaves native handler pending", !task.IsCompleted && f.HttpCalls == 0);
    page.Leave(); f.ReleaseAll(); await task.WaitAsync(TimeSpan.FromSeconds(2)); Original(f, "RetryWaiting");
}
async Task BaselineReply()
{
    var f = New("baseline-reply"); f.Mode = "reply-never"; var page = new BaselinePage478(f);
    var task = page.RunAsync("v1392_fixture_baseline_reply");
    await Until(() => f.CallbackAttempts > 0, TimeSpan.FromSeconds(3)); await Task.Delay(250);
    Check("baseline response delivery leaves native handler pending after HTTP ended", !task.IsCompleted && f.HttpActive == 0 && f.HttpCompleted == 1);
    Original(f, "Acknowledged"); page.Leave(); f.ReleaseAll(); await task.WaitAsync(TimeSpan.FromSeconds(2));
}
async Task CandidateEndpoint()
{
    var f = New("candidate-endpoint"); f.Mode = "endpoint-never"; var page = new CandidatePage478(f);
    await page.RunAsync("v1392_fixture_candidate_endpoint").WaitAsync(TimeSpan.FromSeconds(20));
    Check("endpoint deadline settles native handler without HTTP", f.HttpCalls == 0 && f.AppliedFailure == 1 && f.Clock.Elapsed >= TimeSpan.FromSeconds(14), new { elapsedMs = f.Clock.ElapsedMilliseconds });
    Check("endpoint timeout reports request-read rather than a server ACK", f.CallbackScripts.Any(x => x.Contains("NATIVE_REQUEST_READ_TIMEOUT")) && f.AppliedSuccess == 0);
    f.ReleaseAll(); await Task.Delay(100); Check("late endpoint cannot start HTTP", f.HttpCalls == 0); Original(f, "RetryWaiting");
}
async Task CandidateReply()
{
    var f = New("candidate-reply"); f.Mode = "reply-never"; var page = new CandidatePage478(f);
    await page.RunAsync("v1392_fixture_candidate_reply").WaitAsync(TimeSpan.FromSeconds(36));
    Check("unresponsive success and failure callbacks both bounded", f.CallbackAttempts == 2 && f.HttpCalls == 1 && f.HttpActive == 0 && f.AppliedSuccess == 0, new { elapsedMs = f.Clock.ElapsedMilliseconds });
    Check("completed transport distinguished from reply delivery failure", f.CallbackScripts.Any(x => x.Contains("NATIVE_RESPONSE_DELIVERY_TIMEOUT")));
    Original(f, "Acknowledged");
    f.ReleaseAll(); await Task.Delay(100);
    Check("queued callbacks after their additional script expiry do not apply", f.AppliedSuccess == 0 && f.AppliedFailure == 0);
    Check("callback failure never retries HTTP or recreates an operation", f.HttpCalls == 1); Original(f, "Acknowledged");
}
async Task CandidateChunk()
{
    var f = New("candidate-chunk"); f.Mode = "chunk-never"; f.LargeResponse = true; var page = new CandidatePage478(f);
    await page.RunAsync("v1392_fixture_candidate_chunk").WaitAsync(TimeSpan.FromSeconds(21));
    Check("stalled response chunk stops subsequent chunks and emits failure", f.CallbackAttempts == 3 && f.AppliedChunks == 0 && f.AppliedFailure == 1 && f.HttpCalls == 1);
    Original(f, "Acknowledged"); page.Leave(); f.ReleaseAll(); await Task.Delay(100);
    Check("late chunk cannot reach departed document", f.AppliedChunks == 0 && f.AppliedSuccess == 0);
}
async Task Healthy()
{
    var f = New("healthy"); var page = new CandidatePage478(f); await page.RunAsync("v1392_fixture_healthy");
    Check("healthy response and original request preserved", f.HttpCalls == 1 && f.LastBody == f.Body && f.AppliedSuccess == 1 && f.AppliedFailure == 0);
    Original(f, "Acknowledged");
    f.Pending = true; await page.RunAsync("v1392_fixture_same_operation_retry");
    Check("retry keeps the same bytes and single immutable operation", f.HttpCalls == 2 && f.LastBody == f.Body && f.AppliedSuccess == 2); Original(f, "Acknowledged");
}
async Task TransportFailure()
{
    var f = New("transport-failure"); f.TransportError = new HttpRequestException("Fixture offline."); var page = new CandidatePage478(f);
    await page.RunAsync("v1392_fixture_transport_failure");
    Check("offline error has no success ACK and no native repost", f.HttpCalls == 1 && f.HttpCompleted == 0 && f.AppliedSuccess == 0 && f.AppliedFailure == 1); Original(f, "RetryWaiting");
}
async Task CallbackThrows()
{
    var f = New("callback-throws"); f.Mode = "callback-throws"; var page = new CandidatePage478(f);
    await page.RunAsync("v1392_fixture_callback_throws");
    Check("dispatcher exception remains bounded and does not repost", f.HttpCalls == 1 && f.CallbackAttempts == 2 && f.AppliedSuccess == 0); Original(f, "Acknowledged");
}
async Task TransportTimeout()
{
    var f = New("transport-timeout"); f.TransportError = new TimeoutException("Fixture transport timeout."); var page = new CandidatePage478(f);
    await page.RunAsync("v1392_fixture_transport_timeout");
    Check("transport timeout is not falsely described as an unsent request", f.HttpCalls == 1 && f.AppliedFailure == 1 && f.CallbackScripts.Any(x => x.Contains("NETWORK_TIMEOUT")) && !f.CallbackScripts.Any(x => x.Contains("NATIVE_REQUEST_READ_TIMEOUT")));
    Original(f, "RetryWaiting");
}
async Task DemoRefused()
{
    var f = New("demo-refused"); f.Demo = true; var page = new CandidatePage478(f); await page.RunAsync("v1392_fixture_demo");
    Check("demo workspace still blocked before HTTP", f.HttpCalls == 0 && f.AppliedSuccess == 0); Original(f, "RetryWaiting");
}
async Task DepartedDuringRead()
{
    var f = New("departed-read"); f.Mode = "endpoint-never"; var page = new CandidatePage478(f);
    var task = page.RunAsync("v1392_fixture_departed_read"); await Task.Delay(30); page.Leave(); f.ReleaseAll(); await task;
    Check("departed document does not send or receive callbacks", f.HttpCalls == 0 && f.CallbackAttempts == 0); Original(f, "RetryWaiting");
}
async Task SlowBody(bool baseline)
{
    // Nine 192000-character chunks take ~90s. Every individual callback is
    // inside the old 15s limit, reproducing the gap in the aggregate budget.
    var f = New(baseline ? "baseline-slow-body" : "candidate-slow-body", 1240000); f.ChunkDelay = TimeSpan.FromSeconds(10);
    PageFixture478 page = baseline ? new BaselinePage478(f) : new CandidatePage478(f);
    var task = page.RunAsync("v1392_fixture_slow_body");
    await task.WaitAsync(TimeSpan.FromSeconds(102));
    if (baseline) Check("baseline body preparation can start HTTP after the total85s budget", f.HttpCalls == 1 && f.Clock.Elapsed > TimeSpan.FromSeconds(85), new { f.ReadChunks, elapsedMs = f.Clock.ElapsedMilliseconds });
    else
    {
        Check("aggregate85s deadline cancels body preparation before any HTTP", f.HttpCalls == 0 && f.AppliedSuccess == 0 && f.AppliedFailure == 1 && f.Clock.Elapsed < TimeSpan.FromSeconds(89), new { f.ReadChunks, elapsedMs = f.Clock.ElapsedMilliseconds });
        Original(f, "RetryWaiting"); await Task.Delay(5500);
        Check("late body callback after aggregate cancellation cannot send", f.HttpCalls == 0 && f.ReadChunks <= 9);
    }
}
async Task AwaitRealCancellation()
{
    var f = New("await-real-http-cancellation"); f.Mode = "transport-await-cancel"; var page = new CandidatePage478(f);
    var task = page.RunAsync("v1392_fixture_real_cancellation");
    await f.TransportCancelled.Task.WaitAsync(TimeSpan.FromSeconds(91));
    Check("85s cancellation reaches actual transport token", f.HttpCalls == 1 && f.HttpActive == 1, new { elapsedMs = f.Clock.ElapsedMilliseconds });
    await Task.Delay(250);
    Check("native gate awaits transport settlement rather than abandoning HTTP", !task.IsCompleted && f.HttpActive == 1 && f.CallbackAttempts == 0);
    f.TransportRelease.TrySetResult(true); await task.WaitAsync(TimeSpan.FromSeconds(5));
    Check("cancelled transport settles once without success ACK or repost", f.HttpActive == 0 && f.HttpCompleted == 0 && f.HttpCalls == 1 && f.AppliedFailure == 1 && f.AppliedSuccess == 0); Original(f, "RetryWaiting");
}
static async Task Until(Func<bool> predicate, TimeSpan limit)
{
    var clock = System.Diagnostics.Stopwatch.StartNew();
    while (!predicate()) { if (clock.Elapsed > limit) throw new TimeoutException("Fixture condition not reached."); await Task.Delay(10); }
}
Exception? failure = null;
try
{
    await Task.WhenAll(BaselineEndpoint(), BaselineReply());
    if (!baselineOnly)
    {
        var tasks = new List<Task> { CandidateEndpoint(), CandidateReply(), CandidateChunk(), Healthy(), TransportFailure(), TransportTimeout(), CallbackThrows(), DemoRefused(), DepartedDuringRead() };
        if (!fastOnly) tasks.AddRange([SlowBody(true), SlowBody(false), AwaitRealCancellation()]);
        await Task.WhenAll(tasks);
    }
}
catch (Exception error) { failure = error; Console.WriteLine("ERROR " + error); }
finally { foreach (var f in fixtures) f.ReleaseAll(); }
var ok = failure == null && checks.All(x => (bool)x.GetType().GetProperty("ok")!.GetValue(x)!);
var sourceFiles = new[] { "MainPage.cs", "SchoolSqliteSyncOutbox.cs", "SyncResponseBody412.cs" };
var root = Path.GetFullPath(Path.Combine(AppContext.BaseDirectory, "../../../../../"));
var report = new { ok, synthetic = true, baselineOnly, fastOnly, checks, failure = failure?.ToString(), fixtures = fixtures.Select(f => new { f.Name, f.HttpCalls, f.HttpCompleted, f.CallbackAttempts, f.AppliedSuccess, f.AppliedFailure, f.ReadChunks, events = f.Events.ToArray() }), limits = new[] { "Exact extracted native methods with platform and network-boundary stubs; not a physical-device UI run.", "Real SQLite receipt store and response reader linked unchanged.", "Production timeout durations exercised without scaling." } };
File.WriteAllText(Path.Combine(area, "NATIVE_RELIABILITY478.json"), JsonSerializer.Serialize(report, new JsonSerializerOptions { WriteIndented = true }));
Console.WriteLine(JsonSerializer.Serialize(new { ok, checks = checks.Count, report = Path.Combine(area, "NATIVE_RELIABILITY478.json") }));
Environment.ExitCode = ok ? 0 : 1;
