using Android.App;
using Android.OS;
using Android.Webkit;
using Android.Widget;
using Java.Interop;
using SchoolManagement.Mobile;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using Stopwatch = System.Diagnostics.Stopwatch;
using WebView = Android.Webkit.WebView;

namespace SchoolRecordWorkspaceTest;

[Activity(Name = "com.schoolqa.recordworkspace725.RecordWorkspaceActivity", MainLauncher = true, Exported = true)]
public sealed class RecordWorkspaceActivity : Activity
{
    private const long MetadataLimit = 32L * 1024 * 1024;
    private const string School = RecordWorkspaceFixture725.School;
    private readonly UiLazyBlobSession723 session = new();
    private readonly NativeHashQueue730 hashQueue730 = new();
    private readonly Stopwatch elapsed = Stopwatch.StartNew();
    private readonly object progressGate = new();
    private WebView view = null!;
    private NativeBridge nativeBridge = null!;
    private QaBridge qaBridge = null!;
    private SchoolSqliteWorkspaceStore.UiRead447 read = null!;
    private string directory = "", database = "", generation = "", expectedHistoryIndex = "";
    private JsonNode expectedHistory = null!;
    private bool cold;
    private long businessBytes, mainReads, workerReads, hashRequests, sequence, retainedManagedBytes;
    private long canonicalMainReads, canonicalWorkerReads, canonicalOpaqueWorkerRequests;
    private long asyncHashRequests730, legacyHashRequests730;

    private sealed class Reply(TaskCompletionSource<string> completion) : Java.Lang.Object, IValueCallback
    {
        public void OnReceiveValue(Java.Lang.Object? value) => completion.TrySetResult(value?.ToString() ?? "null");
    }

    protected override void OnCreate(Bundle? state)
    {
        base.OnCreate(state);
        directory = FilesDir!.AbsolutePath;
        database = SchoolSqliteWorkspaceStore.DatabasePath(directory, "school-record725.json");
        cold = Intent?.GetBooleanExtra("cold", false) == true;
        SetContentView(new TextView(this) { Text = "Preparing synthetic six-year record verification…" });
        _ = VerifyAsync();
    }

    private static void Check(bool condition, string message)
    {
        if (!condition) throw new InvalidDataException(message);
    }

    private void Progress(string message)
    {
        lock (progressGate)
        {
            File.WriteAllText(Path.Combine(directory, "progress"), message);
            File.AppendAllText(Path.Combine(directory, "progress.jsonl"), JsonSerializer.Serialize(new
            { at = DateTimeOffset.UtcNow, elapsedSeconds = elapsed.Elapsed.TotalSeconds, cold,
                message = message.Length <= 2000 ? message : message[..2000], mainReads, workerReads, hashRequests,
                canonicalMainReads, canonicalWorkerReads, canonicalOpaqueWorkerRequests }) + "\n");
        }
    }

    private async Task<string> Eval(string expression, string operation)
    {
        var completion = new TaskCompletionSource<string>();
        using var reply = new Reply(completion);
        view.EvaluateJavascript(expression, reply);
        try
        {
            return JsonSerializer.Deserialize<string>(await completion.Task.WaitAsync(TimeSpan.FromSeconds(180))) ?? "";
        }
        catch (TimeoutException error)
        {
            // Labels and lengths identify the blocked QA operation without
            // copying an evaluated school value into the diagnostics.
            throw new TimeoutException($"Android QA Eval timed out: {operation}; expressionCharacters={expression.Length}.", error);
        }
    }

    private string Asset(string name)
    {
        using var input = new StreamReader(Assets!.Open(name), Encoding.UTF8);
        return input.ReadToEnd();
    }

    private static string Script(string source) => "<script>" + source.Replace("</script", "<\\/script", StringComparison.OrdinalIgnoreCase) + "</script>";

    private string Html()
    {
        string[] workerAssets = ["lazy-records725.js", "lazy-media723.js", "operation-delta250.js", "geography-catalog534.js",
            "operation-batch305.js", "local-year-sync316.js", "sync-merge.js", "sync-ack317.js", "local-save-parts403.js",
            "local-baseline428.js", "sync-endpoint.js", "background-sync349.js"];
        var sources = workerAssets.ToDictionary(name => name, Asset, StringComparer.Ordinal);
        var worker = string.Join("\n", workerAssets.Select(name => sources[name]));
        var html = new StringBuilder("<!doctype html><meta charset=\"utf-8\"><title>School725 record components</title>");
        html.Append(Script("window.__schoolBackgroundProtocol368=1;window.__schoolBackgroundWorkerSource349=" + JsonSerializer.Serialize(worker) + ";"));
        foreach (var asset in new[] { "lazy-records725.js", "lazy-media723.js", "operation-delta250.js", "local-baseline428.js" })
            html.Append(Script(sources[asset]));
        foreach (var asset in new[] { "sync-provider-core412.js", "sync-profile-core.js", "admin-auto-sync.js" })
            html.Append(Script(Asset(asset)));
        html.Append(Script(sources["background-sync349.js"]));
        html.Append(Script(Asset("fixture.js")));
        return html.ToString();
    }

    private async Task VerifyAsync()
    {
        var resultFile = Path.Combine(directory, cold ? "cold" : "result");
        try
        {
            if (File.Exists(resultFile)) File.Delete(resultFile);
            await Task.Run(() =>
            {
                if (!cold)
                {
                    Check(!SchoolSqliteWorkspaceStore.Exists(database), "Warm fixture must start with an empty test application.");
                    Progress("Generating ordinary historical records and baseline through production SQLite writers");
                    businessBytes = RecordWorkspaceFixture725.Create(database,
                        (count, bytes) => { if (count % 8192 == 0 || count == RecordWorkspaceFixture725.TotalRows) Progress($"Persisted {count} business records / {bytes} bytes"); });
                }
                else
                {
                    var metadata = JsonNode.Parse(File.ReadAllText(Path.Combine(directory, "metadata725.json")))!;
                    businessBytes = metadata["businessBytes"]!.GetValue<long>();
                    expectedHistoryIndex = metadata["historyIndex"]!.GetValue<string>();
                    expectedHistory = metadata["history"]!.DeepClone();
                }
                Check(businessBytes > 512L * 1024 * 1024, "The real synthetic records must exceed512MiB.");
                GC.Collect(); var before = GC.GetTotalMemory(true);
                Progress("Opening exact native record pages with a bounded startup projection");
                read = SchoolSqliteWorkspaceStore.TryReadForUi447(database, MetadataLimit, true, projectArrays725: true)
                    ?? throw new InvalidDataException("The school projection is missing.");
                retainedManagedBytes = Math.Max(0, GC.GetTotalMemory(true) - before);
                Check(read.Seed is not null && read.LazyArrays725 is { Count: > 2000 }, "The record capabilities or startup seed are incomplete.");
                Check(read.JsonBytes.LongLength < 2L * 1024 * 1024 && retainedManagedBytes < MetadataLimit,
                    "Startup retained or transported unbounded business history.");
                var projected = JsonNode.Parse(read.JsonBytes)!;
                if (!cold)
                {
                    var baseline = projected["_localSync302"]!["baseDatabase"]!;
                    expectedHistory = new JsonObject { ["monthlyAssessments"] = baseline["monthlyAssessments"]!.DeepClone(),
                        ["v12"] = new JsonObject { ["gradeSubmissions"] = baseline["v12"]!["gradeSubmissions"]!.DeepClone(),
                            ["operationLedger"] = baseline["v12"]!["operationLedger"]!.DeepClone() } };
                    expectedHistoryIndex = RecordWorkspaceFixture725.HistoryIndex(expectedHistory);
                    File.WriteAllText(Path.Combine(directory, "metadata725.json"), JsonSerializer.Serialize(new
                    { businessBytes, historyIndex = expectedHistoryIndex, history = expectedHistory, rows = RecordWorkspaceFixture725.TotalRows }));
                }
                else Check(RecordWorkspaceFixture725.HistoryIndex(expectedHistory) == expectedHistoryIndex,
                    "The synthetic preservation manifest changed.");
            });
            generation = Guid.NewGuid().ToString("N"); session.Prepare(generation, database, read);
            view = new WebView(this); view.Settings.JavaScriptEnabled = true; view.Settings.DomStorageEnabled = true;
            view.SetWebViewClient(new LocalClient(this)); view.SetWebChromeClient(new LogClient(this));
            nativeBridge = new NativeBridge(this); qaBridge = new QaBridge(this);
            view.AddJavascriptInterface(nativeBridge, "SchoolAppHost"); view.AddJavascriptInterface(qaBridge, "NativeQa725");
            SetContentView(view);
            Progress("Loading production record runtime and real background Worker into Android WebView");
            // Match the production packaged HTML origin, including Blob:null
            // Workers. A synthetic HTTPS document hides Android's CORS boundary.
            view.LoadDataWithBaseURL(AppNavigationPolicy.DocumentBaseUrl, Html(), "text/html", "UTF-8", null);
            var deadline = DateTime.UtcNow.AddMinutes(25); string status;
            do { await Task.Delay(500); status = await Eval("String(window.__qa725Status||'waiting')", "status-poll"); }
            while (status == "waiting" && DateTime.UtcNow < deadline && !IsFinishing);
            Check(status == "PASS", status == "waiting" ? "Android WebView record verification timed out." : status);
            Check(asyncHashRequests730 > 0 && legacyHashRequests730 == 0,
                "The actual Android record runtime must use the bounded asynchronous native hash path.");
            var proof = JsonNode.Parse(await Eval("JSON.stringify(window.__qa725Proof)", "completed-proof"))!.AsObject();
            proof["coldReopen"] = cold; proof["retainedManagedBytes"] = retainedManagedBytes;
            proof["peakWorkingSetBytes"] = System.Diagnostics.Process.GetCurrentProcess().PeakWorkingSet64;
            proof["elapsedSeconds"] = elapsed.Elapsed.TotalSeconds; proof["androidApi"] = (int)Build.VERSION.SdkInt;
            proof["scope"] = "Actual SQLite, record pages, production JavaScript and Worker in Android WebView; synthetic six-year business records with globally scrambled IDs";
            proof["physicalPhoneTested"] = false;
            File.WriteAllText(Path.Combine(directory, "proof.json"), proof.ToJsonString()); File.WriteAllText(resultFile, "PASS");
        }
        catch (Exception error)
        {
            File.WriteAllText(Path.Combine(directory, "failure.json"), JsonSerializer.Serialize(new
            { ok = false, cold, message = error.ToString(), elapsedSeconds = elapsed.Elapsed.TotalSeconds,
                mainReads, workerReads, hashRequests, canonicalMainReads, canonicalWorkerReads, canonicalOpaqueWorkerRequests,
                businessBytes, retainedManagedBytes, projectedBytes = read?.JsonBytes.LongLength ?? 0 }));
            Progress(error.ToString()); File.WriteAllText(resultFile, error.ToString());
        }
    }

    private string Info() => JsonSerializer.Serialize(new
    {
        generation, cold, rows = RecordWorkspaceFixture725.TotalRows, monthlyRows = RecordWorkspaceFixture725.MonthlyRows,
        submissionRows = RecordWorkspaceFixture725.SubmissionRows, ledgerRows = RecordWorkspaceFixture725.LedgerRows,
        schoolId = School, endpoint = RecordWorkspaceFixture725.Endpoint, blobUrl = UiLazyBlobSession723.BaseUrl,
        pageUrl = UiLazyBlobSession723.PageBaseUrl725, signatureUrl = "https://school.local/__school_blob_signatures723",
        seed = read.Seed, businessBytes, projectedBytes = read.JsonBytes.LongLength
    });

    private string Counts() => JsonSerializer.Serialize(new { mainReads, workerReads, hashRequests, asyncHashRequests730, legacyHashRequests730,
        canonicalMainReads, canonicalWorkerReads, canonicalOpaqueWorkerRequests });
    private void CountCanonicalRead(string request, bool worker)
    {
        using var command = JsonDocument.Parse(request);
        if (command.RootElement.GetProperty("action").GetString() is not ("read" or "read-window726")) return;
        if (worker) { Interlocked.Increment(ref workerReads); Interlocked.Increment(ref canonicalWorkerReads); }
        else { Interlocked.Increment(ref mainReads); Interlocked.Increment(ref canonicalMainReads); }
    }

    private string SavePacket(string packet)
    {
        try
        {
            Progress("Committing an exact production Worker packet through the guarded native writer");
            var full = packet.StartsWith("LAZY723:", StringComparison.Ordinal); var prefix = full ? "LAZY723:" : "PARTS403:";
            Check(packet.StartsWith(prefix, StringComparison.Ordinal), "An unbounded native save was requested.");
            var bytes = SchoolNativeSaveCodec335.Decode(packet[prefix.Length..], MetadataLimit);
            var next = "ANDROID725-" + (cold ? "COLD-" : "WARM-") + Interlocked.Increment(ref sequence);
            bool Context(JsonElement root) => root.GetProperty("settings").GetProperty("schoolCode").GetString() == School;
            var receipt = full ? SchoolSqliteWorkspaceStore.SaveLazy723(database, bytes, School, false, next, Context)
                : SchoolSqliteWorkspaceStore.SaveParts403(database, bytes, School, false, next, Context);
            return JsonSerializer.Serialize(new { ok = true, receipt = new { sha = receipt.Sha, sequence = receipt.Sequence, schoolId = School, isDemo = false } });
        }
        catch (Exception error) { return JsonSerializer.Serialize(new { ok = false, message = error.ToString() }); }
    }

    private string VerifySaved(string restoredBaselineFirstPage)
    {
        try
        {
            var reopened = SchoolSqliteWorkspaceStore.TryReadForUi447(database, MetadataLimit, true, projectArrays725: true)
                ?? throw new InvalidDataException("The saved school could not reopen.");
            var data = JsonNode.Parse(reopened.JsonBytes)!; var baseline = data["_localSync302"]!["baseDatabase"];
            Check(data["settings"]!["schoolCode"]!.GetValue<string>() == School, "School identity changed.");
            Check(data["students"]![0]!["name"]!.GetValue<string>() == (cold ? "Saved cold725" : "Saved full725"), "Student edit did not persist.");
            Check(data["_localSync302"]!["revision"]!.GetValue<int>() == 18, "The intentionally accepted baseline revision changed.");
            Check(RecordWorkspaceFixture725.HistoryIndex(expectedHistory) == expectedHistoryIndex,
                "The original synthetic preservation manifest changed.");
            var originalFirst = RecordWorkspaceFixture725.ExpectedFirstMonthlyPage(0);
            Check(expectedHistory["monthlyAssessments"]!["parts"]![0]!.GetValue<string>() == RecordWorkspaceFixture725.PageHash(originalFirst),
                "The original first historical page differs from the deterministic fixture.");
            var acceptedFirst = RecordWorkspaceFixture725.ExpectedFirstMonthlyPage(99);
            var acceptedFirstHash = RecordWorkspaceFixture725.PageHash(acceptedFirst);
            var acceptedHistory = expectedHistory.DeepClone();
            acceptedHistory["monthlyAssessments"]!["parts"]![0] = acceptedFirstHash;
            Check(restoredBaselineFirstPage.Length < 1024 * 1024 &&
                JsonNode.DeepEquals(JsonNode.Parse(restoredBaselineFirstPage), acceptedFirst),
                "The complete JS-restored baseline first page contains an unintended historical change.");
            // The real JS restore has already verified either representation
            // and its exact business signature. Check the complete restored
            // first page above, and every persisted baseline page when full.
            if (baseline is not null)
            {
                Check(RecordWorkspaceFixture725.HistoryIndex(baseline) == RecordWorkspaceFixture725.HistoryIndex(acceptedHistory),
                    "Saved baseline history differs from the exact intentionally rebased fixture.");
                var acceptedPage = JsonNode.Parse(SchoolSqliteWorkspaceStore.ReadUiArrayPage725(database, School, false,
                    reopened.LazyArrays725!, reopened.LazyBlobs723!, acceptedFirstHash));
                Check(JsonNode.DeepEquals(acceptedPage, acceptedFirst),
                    "The complete accepted first page contains an unintended historical change.");
            }
            else Check(data["_localSync302"]!["basePatch428"] is JsonObject, "The committed baseline representation is missing.");
            var liveArrays = RecordWorkspaceFixture725.Arrays(data).ToArray(); var baseArrays = RecordWorkspaceFixture725.Arrays(expectedHistory).ToArray();
            for (var i = 0; i < liveArrays.Length; i++)
            {
                var skip = i == 0 ? 1 : 0;
                Check(liveArrays[i]["count"]!.GetValue<int>() == baseArrays[i]["count"]!.GetValue<int>() &&
                    liveArrays[i]["parts"]!.AsArray().Skip(skip).Select(x => x!.GetValue<string>()).SequenceEqual(
                        baseArrays[i]["parts"]!.AsArray().Skip(skip).Select(x => x!.GetValue<string>())), "Unchanged historical pages were replaced.");
            }
            var firstHash = liveArrays[0]["parts"]![0]!.GetValue<string>();
            var first = JsonNode.Parse(SchoolSqliteWorkspaceStore.ReadUiArrayPage725(database, School, false,
                reopened.LazyArrays725!, reopened.LazyBlobs723!, firstHash))!;
            var expectedLiveFirst = RecordWorkspaceFixture725.ExpectedFirstMonthlyPage(cold ? 100 : 99);
            Check(firstHash == RecordWorkspaceFixture725.PageHash(expectedLiveFirst) && JsonNode.DeepEquals(first, expectedLiveFirst),
                "The complete live first page differs from the original fixture plus its intentional COW edit.");
            bool crossSchoolReadRejected = false;
            try { SchoolSqliteWorkspaceStore.ReadUiArrayPage725(database, "SCH-OTHER725", false, reopened.LazyArrays725!, reopened.LazyBlobs723!, firstHash); }
            catch (InvalidDataException) { crossSchoolReadRejected = true; }
            Check(crossSchoolReadRejected, "A different school could read record pages.");
            data["monthlyAssessments"]!["parts"]![0] = baseArrays[0]["parts"]![0]!.DeepClone();
            var forged = new JsonObject { ["version"] = 1, ["requestId"] = "FORGED725-" + Guid.NewGuid().ToString("N"),
                ["baseSha"] = reopened.Seed!.receipt.sha, ["schoolId"] = School, ["isDemo"] = false, ["database"] = data };
            bool forgedMarkerRejected = false;
            try { SchoolSqliteWorkspaceStore.SaveLazy723(database, Encoding.UTF8.GetBytes(forged.ToJsonString()), School, false, "FORGED725",
                scope => scope.GetProperty("settings").GetProperty("schoolCode").GetString() == School); }
            catch (InvalidDataException) { forgedMarkerRejected = true; }
            Check(forgedMarkerRejected, "A forged historical page substitution was accepted.");
            session.Clear(); bool revokedPageRejected = false;
            try { session.ReadPage725(generation, firstHash); } catch (InvalidDataException) { revokedPageRejected = true; }
            Check(revokedPageRejected, "The revoked document retained record access.");
            return JsonSerializer.Serialize(new { ok = true, schoolId = School, recordCount = RecordWorkspaceFixture725.TotalRows,
                unchangedHistoricalPagesPreserved = true, cowEditPersisted = true,
                crossSchoolReadRejected, forgedMarkerRejected, revokedPageRejected, historyIndex = expectedHistoryIndex,
                acceptedBaselineHistoryIndex = RecordWorkspaceFixture725.HistoryIndex(acceptedHistory),
                acceptedBaselineFirstPageSha = acceptedFirstHash, acceptedBaselineRevision = 18 });
        }
        catch (Exception error) { return JsonSerializer.Serialize(new { ok = false, message = error.ToString() }); }
    }

    private string Reopen()
    {
        try
        {
            Progress("Native reopen: verifying the committed projection and every referenced record page");
            long verifiedBytes = 0, lastBytes = 0;
            var nextProgress = elapsed.Elapsed.TotalSeconds + 5;
            var reopened = SchoolSqliteWorkspaceStore.TryReadForUi447(database, MetadataLimit, true, bytes =>
                {
                    verifiedBytes = checked(verifiedBytes + bytes);
                    var seconds = elapsed.Elapsed.TotalSeconds;
                    if (verifiedBytes - lastBytes >= 64L * 1024 * 1024 || seconds >= nextProgress)
                    {
                        Progress($"Native reopen: verified {verifiedBytes} record/document bytes");
                        lastBytes = verifiedBytes; nextProgress = seconds + 5;
                    }
                }, projectArrays725: true)
                ?? throw new InvalidDataException("The committed projection is missing.");
            using var projected = JsonDocument.Parse(reopened.JsonBytes);
            var journal = projected.RootElement.GetProperty("_localSync302");
            var representation = journal.TryGetProperty("baseDatabase", out _) ? "full" :
                journal.TryGetProperty("basePatch428", out _) ? "packed" : "missing";
            Progress($"Native reopen: projection verified; bytes={reopened.JsonBytes.LongLength}; pages={reopened.LazyArrays725?.Count ?? 0}; baseline={representation}");
            Progress("Native reopen: preparing a new generation and disposing the previous canonical cache");
            generation = Guid.NewGuid().ToString("N"); session.Prepare(generation, database, reopened);
            Progress("Native reopen: new generation prepared; returning the bounded projection");
            return JsonSerializer.Serialize(new { ok = true, generation, projection = Encoding.UTF8.GetString(reopened.JsonBytes) });
        }
        catch (Exception error) { return JsonSerializer.Serialize(new { ok = false, message = error.ToString() }); }
    }

    public sealed class NativeBridge(RecordWorkspaceActivity owner) : Java.Lang.Object
    {
        [JavascriptInterface, Export("readPage725")]
        public string ReadPage(string generation, string sha)
        {
            try { Interlocked.Increment(ref owner.mainReads); return owner.session.ReadPage725(generation, sha); }
            catch (Exception error) { owner.Progress("Rejected record page: " + error.GetType().Name); return ""; }
        }
        [JavascriptInterface, Export("readBlob723")]
        public string ReadBlob(string generation, string sha)
        { try { return owner.session.Read(generation, sha); } catch { return ""; } }
        [JavascriptInterface, Export("hashJson723")]
        public string Hash(string generation, string json)
        {
            try { Interlocked.Increment(ref owner.hashRequests); Interlocked.Increment(ref owner.legacyHashRequests730); return owner.session.Hash(generation, json); }
            catch (Exception error) { owner.Progress("Rejected record hash: " + error.GetType().Name); return ""; }
        }
        [JavascriptInterface, Export("hashJsonAsync730")]
        public bool HashAsync(string generation, string requestId, string json)
        {
            try
            {
                var capturedView = owner.view;
                var currentSession = owner.session.CaptureCurrent730(generation);
                bool Current() => !owner.IsFinishing && !owner.IsDestroyed &&
                    ReferenceEquals(owner.view, capturedView) && currentSession();
                return owner.hashQueue730.TryStart(generation, requestId, json, Current,
                    compact => { Interlocked.Increment(ref owner.hashRequests); Interlocked.Increment(ref owner.asyncHashRequests730); return owner.session.Hash(generation, compact); },
                    action =>
                    {
                        var done = new TaskCompletionSource<bool>(TaskCreationOptions.RunContinuationsAsynchronously);
                        owner.RunOnUiThread(() => { try { action(); done.TrySetResult(true); } catch (Exception error) { done.TrySetException(error); } });
                        return done.Task;
                    },
                    reply => capturedView.EvaluateJavascript(NativeHashQueue730.CallbackScript(reply), null));
            }
            catch { return false; }
        }
        [JavascriptInterface, Export("canonicalArray725")]
        public string Canonical(string generation, string request)
        {
            try
            {
                var result = owner.session.Canonical725(generation, request);
                owner.CountCanonicalRead(request, false);
                return result;
            }
            catch (Exception error) { owner.Progress("Rejected canonical records: " + error.GetType().Name); return ""; }
        }
        [JavascriptInterface, Export("textProofBatch724")]
        public string TextProof(string generation, int after, int count)
        { try { return JsonSerializer.Serialize(owner.session.TextProofBatch724(generation, after, count)); } catch { return ""; } }
    }

    protected override void OnDestroy()
    {
        hashQueue730.Dispose(); session.Clear();
        base.OnDestroy();
    }

    public sealed class QaBridge(RecordWorkspaceActivity owner) : Java.Lang.Object
    {
        [JavascriptInterface, Export("info")] public string Info() => owner.Info();
        [JavascriptInterface, Export("counts")] public string Counts() => owner.Counts();
        [JavascriptInterface, Export("projection")] public string Projection() => Encoding.UTF8.GetString(owner.read.JsonBytes);
        [JavascriptInterface, Export("progress")] public void Progress(string value) => owner.Progress(value);
        [JavascriptInterface, Export("save")] public string Save(string value) => owner.SavePacket(value);
        [JavascriptInterface, Export("reopen")] public string Reopen() => owner.Reopen();
        [JavascriptInterface, Export("verify")] public string Verify(string baselineFirstPage) => owner.VerifySaved(baselineFirstPage);
    }

    private sealed class LogClient(RecordWorkspaceActivity owner) : WebChromeClient
    {
        public override bool OnConsoleMessage(ConsoleMessage? message)
        { if (message is not null) owner.Progress("WebView: " + message.Message()); return true; }
    }

    private sealed class LocalClient(RecordWorkspaceActivity owner) : WebViewClient
    {
        public override void OnPageStarted(WebView? webView, string? url, Android.Graphics.Bitmap? favicon)
        {
            owner.hashQueue730.Invalidate();
            base.OnPageStarted(webView,url,favicon);
        }
        public override bool ShouldOverrideUrlLoading(WebView? webView, IWebResourceRequest? request) => true;
        public override WebResourceResponse? ShouldInterceptRequest(WebView? webView, IWebResourceRequest? request)
        {
            var canonicalRequest = false;
            var allowOrigin = "";
            try
            {
                var address = request?.Url;
                if (!System.Uri.TryCreate(address?.ToString(), UriKind.Absolute, out var uri) || uri.Scheme != "https" || uri.Host != "school.local" ||
                    uri.Port != 443 || uri.UserInfo.Length != 0 || request?.Method != "GET")
                    throw new InvalidDataException("The synthetic test has no network endpoint.");
                var generation = address!.GetQueryParameter("generation") ?? "";
                if (uri.AbsolutePath == "/__school_canonical725")
                {
                    canonicalRequest = true;
                    string? origin = null;
                    var originSeen = false;
                    if (request?.RequestHeaders is { } headers) foreach (var header in headers)
                        if (string.Equals(header.Key, "Origin", StringComparison.OrdinalIgnoreCase))
                        {
                            if (originSeen) throw new InvalidDataException("Duplicate canonical origin.");
                            origin = header.Value; originSeen = true;
                        }
                    // This isolated client serves only the HTML built by this
                    // Activity; navigation is disabled above. Exercise the same
                    // canonical adapter and exact CORS response as production.
                    var response = NativeWorkspaceResource725.ReadAndroidCanonical(uri, request?.Method ?? "", origin,
                        appOwnedHtml: true, owner.session, new(null, null, null, null), out allowOrigin);
                    if (origin == "null") Interlocked.Increment(ref owner.canonicalOpaqueWorkerRequests);
                    owner.CountCanonicalRead(address.GetQueryParameter("request") ?? "", true);
                    return CanonicalResponse(response.Status, "OK", response.Body, allowOrigin);
                }
                if (uri.AbsolutePath == "/__school_page725")
                {
                    Interlocked.Increment(ref owner.workerReads);
                    return Response(200, "OK", owner.session.ReadPage725(generation, address.GetQueryParameter("sha") ?? ""));
                }
                if (uri.AbsolutePath == "/__school_blob_signatures723" && int.TryParse(address.GetQueryParameter("after"), out var after) &&
                    int.TryParse(address.GetQueryParameter("count"), out var count))
                    return Response(200, "OK", JsonSerializer.Serialize(owner.session.TextProofBatch724(generation, after, count)));
                throw new InvalidDataException("Unknown local record resource.");
            }
            catch (Exception error)
            {
                owner.Progress("Rejected isolated resource: " + error.GetType().Name);
                return canonicalRequest
                    ? CanonicalResponse(403, "Forbidden", Encoding.UTF8.GetBytes("Record page unavailable."), allowOrigin)
                    : Response(403, "Forbidden", "Record page unavailable.");
            }
        }
        private static WebResourceResponse CanonicalResponse(int code, string reason, byte[] body, string allowOrigin)
        {
            var headers = new Dictionary<string, string> { ["Cache-Control"] = "no-store", ["X-Content-Type-Options"] = "nosniff" };
            if (allowOrigin.Length != 0) headers.Add("Access-Control-Allow-Origin", allowOrigin);
            return new("application/json", "UTF-8", code, reason, headers, new MemoryStream(body, writable: false));
        }
        private static WebResourceResponse Response(int code, string reason, string text) => new("application/json", "UTF-8", code, reason,
            new Dictionary<string, string> { ["Access-Control-Allow-Origin"] = "*", ["Cache-Control"] = "no-store", ["X-Content-Type-Options"] = "nosniff" },
            new MemoryStream(Encoding.UTF8.GetBytes(text), writable: false));
    }
}
