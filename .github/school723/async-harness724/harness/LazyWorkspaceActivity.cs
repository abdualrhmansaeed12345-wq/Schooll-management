using Android.App;
using Android.OS;
using Android.Webkit;
using Android.Widget;
using Java.Interop;
using SchoolManagement.Mobile;
using Stopwatch = System.Diagnostics.Stopwatch;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using WebView = Android.Webkit.WebView;

namespace SchoolLazyWorkspaceTest;

[Activity(Name = "com.schoolqa.lazyworkspace723.LazyWorkspaceActivity", MainLauncher = true, Exported = true)]
public sealed class LazyWorkspaceActivity : Activity
{
    private const int Rows = 24576;
    private const long MetadataLimit = 96L * 1024 * 1024;
    private const string School = LazyWorkspaceFixture723.School;
    private readonly UiLazyBlobSession723 session = new();
    private readonly Stopwatch elapsed = Stopwatch.StartNew();
    private readonly object progressGate = new();
    private readonly object verificationGate = new();
    private Task<string>? verificationTask;
    private WebView view = null!;
    private MediaBridge mediaBridge = null!;
    private QaBridge qaBridge = null!;
    private SchoolSqliteWorkspaceStore.UiRead447 read = null!;
    private string directory = "", database = "", generation = "", expectedBlobIndex = "";
    private bool cold;
    private long storedAttachmentBytes, physicalStoredBytes, mainReads, workerReads, hashRequests, mainProofBatches, workerProofBatches, sequence;
    private long retainedManagedBytes;

    private sealed class Reply(TaskCompletionSource<string> completion) : Java.Lang.Object, IValueCallback
    {
        public void OnReceiveValue(Java.Lang.Object? value) => completion.TrySetResult(value?.ToString() ?? "null");
    }

    protected override void OnCreate(Bundle? state)
    {
        base.OnCreate(state);
        directory = FilesDir!.AbsolutePath;
        database = SchoolSqliteWorkspaceStore.DatabasePath(directory, "school-lazy723.json");
        cold = Intent?.GetBooleanExtra("cold", false) == true;
        SetContentView(new TextView(this) { Text = "Preparing synthetic school storage verification…" });
        _ = VerifyAsync();
    }

    private void Progress(string message)
    {
        lock (progressGate)
        {
            File.WriteAllText(Path.Combine(directory, "progress"), DateTimeOffset.UtcNow.ToString("O") + " " + message);
            File.AppendAllText(Path.Combine(directory, "progress.jsonl"), JsonSerializer.Serialize(new
            {
                at = DateTimeOffset.UtcNow, elapsedSeconds = elapsed.Elapsed.TotalSeconds, cold,
                message = message.Length <= 2000 ? message : message[..2000], mainReads, workerReads, hashRequests, mainProofBatches, workerProofBatches
            }) + "\n");
        }
    }

    private static void Check(bool okay, string message)
    {
        if (!okay) throw new InvalidDataException(message);
    }

    private static string BlobIndex(IReadOnlyDictionary<string, long> values)
    {
        using var hash = IncrementalHash.CreateHash(HashAlgorithmName.SHA256);
        foreach (var entry in values.OrderBy(entry => entry.Key, StringComparer.Ordinal))
            hash.AppendData(Encoding.UTF8.GetBytes(entry.Key + ":" + entry.Value + "\n"));
        return Convert.ToHexString(hash.GetHashAndReset()).ToLowerInvariant();
    }

    private async Task<string> Eval(string expression)
    {
        var completion = new TaskCompletionSource<string>();
        using var reply = new Reply(completion);
        view.EvaluateJavascript(expression, reply);
        return JsonSerializer.Deserialize<string>(await completion.Task.WaitAsync(TimeSpan.FromSeconds(180))) ?? "";
    }

    private string Asset(string name)
    {
        using var input = new StreamReader(Assets!.Open(name), Encoding.UTF8);
        return input.ReadToEnd();
    }

    private static string Script(string source) => "<script>" + source.Replace("</script", "<\\/script", StringComparison.OrdinalIgnoreCase) + "</script>";

    private string Html()
    {
        // These are the actual shipped source files in the production order.
        // The signature functions are extracted verbatim, as in the existing
        // large-workspace regression; no replacement signature is supplied.
        string[] workerAssets = ["lazy-media723.js", "operation-delta250.js", "geography-catalog534.js",
            "operation-batch305.js", "local-year-sync316.js", "sync-merge.js", "sync-ack317.js",
            "local-save-parts403.js", "local-baseline428.js", "sync-endpoint.js", "background-sync349.js"];
        var sources = workerAssets.ToDictionary(name => name, Asset, StringComparer.Ordinal);
        var administration = Asset("admin-auto-sync.js");
        var begin = administration.IndexOf("function signatureHash(", StringComparison.Ordinal);
        var end = administration.IndexOf("function adoptSignatureCandidate368(", StringComparison.Ordinal);
        Check(begin >= 0 && end > begin, "The real worker signature source could not be located.");
        var signature = "(function(window){\n" + administration[begin..end] + "\n})(window);";
        var worker = string.Join("\n", workerAssets.Select(name => sources[name]));
        var html = new StringBuilder("<!doctype html><meta charset=\"utf-8\"><title>School723 production components</title>");
        html.Append(Script("window.__schoolBackgroundProtocol368=1;window.__schoolBackgroundWorkerSource349=" + JsonSerializer.Serialize(worker) + ";"));
        html.Append(Script(sources["lazy-media723.js"]));
        html.Append(Script(sources["operation-delta250.js"]));
        html.Append(Script(signature));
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
                    Check(!SchoolSqliteWorkspaceStore.Exists(database), "Warm test must begin with a new synthetic workspace.");
                    Progress("Generating distinct media through the production Save and SaveParts writers");
                    var admin = LazyWorkspaceFixture723.NewAdmin();
                    storedAttachmentBytes = LazyWorkspaceFixture723.Create(database, Rows, 48 * 1024,
                        (rows, bytes) => Progress($"Persisted {rows} real attachments / {bytes} body bytes"), admin);
                    physicalStoredBytes = Directory.EnumerateFiles(SchoolSqliteWorkspaceStore.DocumentsDirectory(database))
                        .Sum(path => new FileInfo(path).Length) + new FileInfo(database).Length;
                }
                else
                {
                    var baseline = JsonNode.Parse(File.ReadAllText(Path.Combine(directory, "baseline723.json")))!;
                    storedAttachmentBytes = baseline["storedAttachmentBytes"]!.GetValue<long>();
                    physicalStoredBytes = baseline["physicalStoredBytes"]!.GetValue<long>();
                    expectedBlobIndex = baseline["blobIndexSha256"]!.GetValue<string>();
                    Check(baseline["rows"]!.GetValue<int>() == Rows, "Cold school fixture changed.");
                }
                Check(storedAttachmentBytes > 1024L * 1024 * 1024, "The actual attachment content did not exceed one GiB.");
                Check(physicalStoredBytes > 1024L * 1024 * 1024, "The actual on-disk school did not exceed one GiB.");
                GC.Collect();
                var before = GC.GetTotalMemory(true);
                Progress("Cold-opening actual SQLite storage with bounded startup projection");
                read = SchoolSqliteWorkspaceStore.TryReadForUi447(database, MetadataLimit, projectBlobs723: true)
                    ?? throw new InvalidDataException("The synthetic school was not readable.");
                retainedManagedBytes = Math.Max(0, GC.GetTotalMemory(true) - before);
                Check(read.Seed is not null && read.LazyBlobs723?.Count == Rows, "The native startup seed or attachment capabilities are incomplete.");
                Check(read.JsonBytes.LongLength < 16L * 1024 * 1024 && retainedManagedBytes < MetadataLimit,
                    "Startup retained or transferred unbounded attachment data.");
                var actualIndex = BlobIndex(read.LazyBlobs723!);
                if (!cold)
                {
                    expectedBlobIndex = actualIndex;
                    File.WriteAllText(Path.Combine(directory, "baseline723.json"), JsonSerializer.Serialize(new
                    { rows = Rows, storedAttachmentBytes, physicalStoredBytes, blobIndexSha256 = actualIndex }));
                }
                else Check(actualIndex == expectedBlobIndex, "Cold reopening changed original attachment references or bytes.");
            });
            generation = Guid.NewGuid().ToString("N");
            session.Prepare(generation, database, read);
            view = new WebView(this);
            view.Settings.JavaScriptEnabled = true;
            view.Settings.DomStorageEnabled = true;
            view.SetWebViewClient(new LocalClient(this));
            view.SetWebChromeClient(new LogClient(this));
            mediaBridge = new MediaBridge(this);
            qaBridge = new QaBridge(this);
            view.AddJavascriptInterface(mediaBridge, "SchoolAppHost");
            view.AddJavascriptInterface(qaBridge, "NativeQa723");
            SetContentView(view);
            Progress("Loading the production lazy media implementation and background Worker into Android WebView");
            view.LoadDataWithBaseURL("https://school.local/", Html(), "text/html", "UTF-8", null);
            var deadline = DateTime.UtcNow.AddMinutes(25);
            string status;
            do
            {
                await Task.Delay(500);
                status = await Eval("String(window.__qa723Status||'waiting')");
            }
            while (status == "waiting" && DateTime.UtcNow < deadline && !IsFinishing);
            Check(status == "PASS", status == "waiting" ? "The production Android WebView verification timed out." : status);
            var proofText = await Eval("JSON.stringify(window.__qa723Proof)");
            var proof = JsonNode.Parse(proofText)!.AsObject();
            proof["coldReopen"] = cold;
            proof["retainedManagedBytes"] = retainedManagedBytes;
            proof["peakWorkingSetBytes"] = System.Diagnostics.Process.GetCurrentProcess().PeakWorkingSet64;
            proof["elapsedSeconds"] = elapsed.Elapsed.TotalSeconds;
            proof["androidApi"] = (int)Build.VERSION.SdkInt;
            proof["scope"] = "Production SQLite, lazy-media JavaScript, production background Worker and signature in Android WebView; synthetic school only";
            proof["physicalPhoneTested"] = false;
            File.WriteAllText(Path.Combine(directory, "proof.json"), proof.ToJsonString());
            File.WriteAllText(resultFile, "PASS");
        }
        catch (Exception error)
        {
            File.WriteAllText(Path.Combine(directory, "failure.json"), JsonSerializer.Serialize(new
            {
                ok = false, cold, message = error.ToString(), elapsedSeconds = elapsed.Elapsed.TotalSeconds,
                mainReads, workerReads, hashRequests, mainProofBatches, workerProofBatches, storedAttachmentBytes, physicalStoredBytes,
                retainedManagedBytes, projectedBytes = read?.JsonBytes.LongLength ?? 0
            }));
            Progress(error.ToString());
            File.WriteAllText(resultFile, error.ToString());
        }
    }

    private string Info() => JsonSerializer.Serialize(new
    {
        generation, cold, rows = Rows, schoolId = School, endpoint = "https://127.0.0.1:7463/api/sync",
        blobUrl = UiLazyBlobSession723.BaseUrl, seed = read.Seed,
        signatureUrl = "https://school.local/__school_blob_signatures723",
        storedAttachmentBytes, physicalStoredBytes, projectedBytes = read.JsonBytes.LongLength
    });

    private string Counts() => JsonSerializer.Serialize(new { mainReads, workerReads, hashRequests, mainProofBatches, workerProofBatches });

    private string SavePacket(string packet)
    {
        try
        {
            Progress("Applying the exact production Worker save packet to SQLite");
            var full = packet.StartsWith("LAZY723:", StringComparison.Ordinal);
            var prefix = full ? "LAZY723:" : "PARTS403:";
            Check(packet.StartsWith(prefix, StringComparison.Ordinal), "The school save did not use a bounded native protocol.");
            var bytes = SchoolNativeSaveCodec335.Decode(packet[prefix.Length..], 32L * 1024 * 1024);
            var next = "ANDROID723-" + (cold ? "COLD-" : "WARM-") + Interlocked.Increment(ref sequence);
            bool Context(JsonElement root) => root.GetProperty("settings").GetProperty("schoolCode").GetString() == School;
            var receipt = full
                ? SchoolSqliteWorkspaceStore.SaveLazy723(database, bytes, School, false, next, Context)
                : SchoolSqliteWorkspaceStore.SaveParts403(database, bytes, School, false, next, Context);
            return JsonSerializer.Serialize(new { ok = true, receipt = new
            { sha = receipt.Sha, sequence = receipt.Sequence, schoolId = School, isDemo = false } });
        }
        catch (Exception error) { return JsonSerializer.Serialize(new { ok = false, message = error.ToString() }); }
    }

    private bool BeginVerifySaved724()
    {
        lock (verificationGate)
        {
            if (verificationTask is not null) return false;
            verificationTask = Task.Run(VerifySaved);
            return true;
        }
    }

    private string PollVerifySaved724()
    {
        Task<string>? pending;
        lock (verificationGate) pending = verificationTask;
        if (pending is null) return JsonSerializer.Serialize(new { ok = false, message = "Native verification was not started." });
        if (!pending.IsCompleted) return "";
        try { return pending.GetAwaiter().GetResult(); }
        catch (Exception error) { return JsonSerializer.Serialize(new { ok = false, message = error.ToString() }); }
    }

    private string VerifySaved()
    {
        try
        {
            var reopened = SchoolSqliteWorkspaceStore.TryReadForUi447(database, MetadataLimit, projectBlobs723: true)
                ?? throw new InvalidDataException("The saved school did not reopen.");
            Check(reopened.Seed is not null && reopened.LazyBlobs723?.Count == Rows, "Saved school capabilities are incomplete.");
            Check(BlobIndex(reopened.LazyBlobs723!) == expectedBlobIndex, "Original document hashes or byte lengths changed.");
            var value = JsonNode.Parse(reopened.JsonBytes)!.AsObject();
            Check(value["settings"]!["schoolCode"]!.GetValue<string>() == School, "The school identity changed.");
            Check(value["students"]![0]!["id"]!.GetValue<string>() == "S1", "The student identity changed.");
            var expectedName = cold ? "حفظ بعد إعادة الفتح 723" : "حفظ كامل مضغوط 723";
            Check(value["students"]![0]!["name"]!.GetValue<string>() == expectedName, "The actual student edit did not persist.");
            Check(value["studentAttachments292"]![0]!["status"]!.GetValue<string>() == "approved-723", "The attachment metadata edit did not persist.");
            var originalSha = reopened.Seed.receipt.sha;
            var firstHash = value["studentAttachments292"]![0]!["data"]!["$schoolLazyBlob723"]!.GetValue<string>();
            bool crossSchoolReadRejected = false;
            try { SchoolSqliteWorkspaceStore.ReadUiBlob723(database, "SCH-OTHER723", false, reopened.LazyBlobs723!, firstHash); }
            catch (InvalidDataException) { crossSchoolReadRejected = true; }
            Check(crossSchoolReadRejected, "Another school could read a retained attachment.");
            value["studentAttachments292"]![0]!["data"] = value["studentAttachments292"]![1]!["data"]!.DeepClone();
            var forged = new JsonObject { ["version"] = 1, ["requestId"] = "FORGED723-" + Guid.NewGuid().ToString("N"),
                ["baseSha"] = originalSha, ["schoolId"] = School, ["isDemo"] = false, ["database"] = value };
            bool forgedMarkerRejected = false;
            try
            {
                SchoolSqliteWorkspaceStore.SaveLazy723(database, Encoding.UTF8.GetBytes(forged.ToJsonString()), School, false, "FORGED723",
                    scope => scope.GetProperty("settings").GetProperty("schoolCode").GetString() == School);
            }
            catch (InvalidDataException) { forgedMarkerRejected = true; }
            Check(forgedMarkerRejected, "A different record's attachment reference was accepted.");
            // The native projection re-verifies all on-disk media. No fake ACK,
            // metadata-only checksum or byte-count placeholder proves this.
            var afterRejection = SchoolSqliteWorkspaceStore.TryReadForUi447(database, MetadataLimit, projectBlobs723: true)!;
            Check(afterRejection.Seed!.receipt.sha == originalSha && BlobIndex(afterRejection.LazyBlobs723!) == expectedBlobIndex,
                "A rejected save changed the committed school.");
            session.Clear();
            bool revokedPageRejected = false;
            try { session.Read(generation, firstHash); }
            catch (InvalidDataException) { revokedPageRejected = true; }
            Check(revokedPageRejected, "A revoked page could read its previous school.");
            bool revokedTextProofRejected = false;
            try { session.TextProofBatch724(generation, 0, 1); }
            catch (InvalidDataException) { revokedTextProofRejected = true; }
            Check(revokedTextProofRejected, "A revoked page could read its previous school's text summaries.");
            return JsonSerializer.Serialize(new { ok = true, attachmentCount = Rows, schoolId = School,
                savedWithMediaUnchanged = true, crossSchoolReadRejected, forgedMarkerRejected, revokedPageRejected, revokedTextProofRejected,
                blobIndexSha256 = expectedBlobIndex, snapshotSha256 = originalSha });
        }
        catch (Exception error) { return JsonSerializer.Serialize(new { ok = false, message = error.ToString() }); }
    }

    public sealed class MediaBridge(LazyWorkspaceActivity owner) : Java.Lang.Object
    {
        [JavascriptInterface, Export("readBlob723")]
        public string Read(string generation, string hash)
        {
            try { Interlocked.Increment(ref owner.mainReads); return owner.session.Read(generation, hash); }
            catch (Exception error) { owner.Progress("Rejected local media read: " + error.GetType().Name); return ""; }
        }

        [JavascriptInterface, Export("hashJson723")]
        public string Hash(string generation, string json)
        {
            try { Interlocked.Increment(ref owner.hashRequests); return owner.session.Hash(generation, json); }
            catch (Exception error) { owner.Progress("Rejected local media hash: " + error.GetType().Name); return ""; }
        }

        [JavascriptInterface, Export("textProofBatch724")]
        public string TextProof(string generation, int after, int count)
        {
            try
            {
                Interlocked.Increment(ref owner.mainProofBatches);
                return JsonSerializer.Serialize(owner.session.TextProofBatch724(generation, after, count));
            }
            catch (Exception error) { owner.Progress("Rejected local media summary: " + error.GetType().Name); return ""; }
        }
    }

    public sealed class QaBridge(LazyWorkspaceActivity owner) : Java.Lang.Object
    {
        [JavascriptInterface, Export("info")]
        public string Info() => owner.Info();
        [JavascriptInterface, Export("counts")]
        public string Counts() => owner.Counts();
        [JavascriptInterface, Export("projection")]
        public string Projection() => Encoding.UTF8.GetString(owner.read.JsonBytes);
        [JavascriptInterface, Export("progress")]
        public void Progress(string value) => owner.Progress(value);
        [JavascriptInterface, Export("save")]
        public string Save(string value) => owner.SavePacket(value);
        [JavascriptInterface, Export("beginVerify724")]
        public bool BeginVerify724() => owner.BeginVerifySaved724();
        [JavascriptInterface, Export("pollVerify724")]
        public string PollVerify724() => owner.PollVerifySaved724();
    }

    private sealed class LogClient(LazyWorkspaceActivity owner) : WebChromeClient
    {
        public override bool OnConsoleMessage(ConsoleMessage? message)
        {
            if (message is not null)
                owner.Progress("WebView console: " + message.Message());
            return true;
        }
    }

    private sealed class LocalClient(LazyWorkspaceActivity owner) : WebViewClient
    {
        public override bool ShouldOverrideUrlLoading(WebView? webView, IWebResourceRequest? request) => true;
        public override WebResourceResponse? ShouldInterceptRequest(WebView? webView, IWebResourceRequest? request)
        {
            try
            {
                var address = request?.Url;
                if (!System.Uri.TryCreate(address?.ToString(), UriKind.Absolute, out var uri) ||
                    uri.Scheme != "https" || uri.Host != "school.local" ||
                    uri.AbsolutePath is not ("/__school_blob723" or "/__school_blob_signatures723") ||
                    uri.Port != 443 || uri.UserInfo.Length != 0 || request?.Method != "GET")
                    throw new InvalidDataException("The isolated fixture has no network endpoint.");
                if (uri.AbsolutePath == "/__school_blob_signatures723")
                {
                    if (!int.TryParse(address!.GetQueryParameter("after"), out var after) ||
                        !int.TryParse(address.GetQueryParameter("count"), out var count))
                        throw new InvalidDataException("Invalid media summary page.");
                    Interlocked.Increment(ref owner.workerProofBatches);
                    return Response(200, "OK", JsonSerializer.Serialize(owner.session.TextProofBatch724(
                        address.GetQueryParameter("generation") ?? "", after, count)));
                }
                Interlocked.Increment(ref owner.workerReads);
                var text = owner.session.Read(address!.GetQueryParameter("generation") ?? "", address.GetQueryParameter("sha") ?? "");
                return Response(200, "OK", text);
            }
            catch (Exception error) { owner.Progress("Rejected isolated resource: " + error.GetType().Name); return Response(403, "Forbidden", "Local media is unavailable."); }
        }

        private static WebResourceResponse Response(int code, string reason, string text) => new("text/plain", "UTF-8", code, reason,
            new Dictionary<string, string> { ["Access-Control-Allow-Origin"] = "*", ["Cache-Control"] = "no-store", ["X-Content-Type-Options"] = "nosniff" },
            new MemoryStream(Encoding.UTF8.GetBytes(text), writable: false));
    }
}
