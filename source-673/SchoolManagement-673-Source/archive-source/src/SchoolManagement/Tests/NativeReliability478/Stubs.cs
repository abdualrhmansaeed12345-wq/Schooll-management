using System.Collections.Concurrent;
using System.Net;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using System.Text.RegularExpressions;
using Microsoft.Data.Sqlite;

namespace SchoolManagement.Mobile;

// Only the MAUI surface and HTTP send boundary are simulated. The dispatcher
// and chunk-reader methods are extracted verbatim, and the SQLite ACK store and
// HTTP body reader are compiled from the unchanged production files.
internal sealed class Fixture478
{
    internal static readonly AsyncLocal<Fixture478?> Active = new();
    internal static Fixture478 Current => Active.Value ?? throw new InvalidOperationException("No isolated fixture context.");
    internal readonly string Name, Area, School = "SCH-NATIVE478", Endpoint = "https://fixture.invalid/api/sync";
    internal readonly string OperationId, PayloadJson, PayloadHash, Body, Body64;
    internal readonly ConcurrentQueue<string> Events = new(), CallbackScripts = new();
    internal readonly TaskCompletionSource<bool> EndpointRelease = NewSignal(), ReplyRelease = NewSignal(), TransportRelease = NewSignal(), TransportCancelled = NewSignal();
    internal readonly System.Diagnostics.Stopwatch Clock = System.Diagnostics.Stopwatch.StartNew();
    internal PageFixture478? Page;
    internal string Mode = "normal";
    internal bool Pending = true, LargeResponse, Demo;
    internal TimeSpan ChunkDelay;
    internal int HttpCalls, HttpActive, HttpCompleted, CallbackAttempts, AppliedSuccess, AppliedFailure, AppliedChunks, ReadChunks, CleanupCalls;
    internal string LastBody = "";
    internal Exception? TransportError;
    internal Fixture478(string name, string parent, int bodyPadding = 0, string action = "sync_status")
    {
        Name = name; Area = Path.Combine(parent, name);
        if (Directory.Exists(Area)) throw new InvalidOperationException("Retain prior fixture: " + Area);
        Directory.CreateDirectory(Area);
        OperationId = "OP478-" + name;
        PayloadJson = "{\"changes\":[{\"path\":[\"years\",{\"id\":\"Y478\"},\"name\"],\"beforeExists\":true,\"before\":\"Before\",\"afterExists\":true,\"after\":\"After\"}]}";
        PayloadHash = Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(PayloadJson))).ToLowerInvariant();
        var request = new JsonObject { ["action"] = action, ["schoolId"] = School, ["operationIds"] = new JsonArray(OperationId) };
        if (bodyPadding > 0) request["fixturePadding"] = new string('x', bodyPadding);
        Body = request.ToJsonString(); Body64 = Convert.ToBase64String(Encoding.UTF8.GetBytes(Body));
        using var db = Open(); SchoolSqliteSyncOutbox.EnsureSchema(db); using var tx = db.BeginTransaction();
        var op = new JsonObject { ["operationId"] = OperationId, ["entityType"] = "years", ["entityId"] = "Y478", ["action"] = "Update", ["payload"] = JsonNode.Parse(PayloadJson), ["payloadJson"] = PayloadJson, ["payloadHash"] = PayloadHash, ["createdAt"] = "2026-11-02T00:00:00Z", ["status"] = "RetryWaiting", ["retryCount"] = 1, ["serverRevision"] = null };
        using var doc = JsonDocument.Parse(new JsonArray(op).ToJsonString());
        SchoolSqliteSyncOutbox.SaveAckRows408(db, tx, School, Endpoint, doc.RootElement.EnumerateArray()); tx.Commit();
    }
    internal static TaskCompletionSource<bool> NewSignal() => new(TaskCreationOptions.RunContinuationsAsynchronously);
    internal SqliteConnection Open() { var db = new SqliteConnection("Data Source=" + Path.Combine(Area, "fixture.sqlite") + ";Pooling=False"); db.Open(); return db; }
    internal (string Status, string Id, string Hash, string Payload, long? Revision) Row()
    {
        using var db = Open(); using var q = db.CreateCommand(); q.CommandText = "SELECT status,operation_id,payload_hash,payload_json,server_revision FROM SyncAckOutbox317";
        using var r = q.ExecuteReader(); if (!r.Read()) throw new Exception("Missing original operation.");
        var row = (r.GetString(0), r.GetString(1), r.GetString(2), Encoding.UTF8.GetString((byte[])r[3]), r.IsDBNull(4) ? (long?)null : r.GetInt64(4));
        if (r.Read()) throw new Exception("An operation was recreated."); return row;
    }
    internal string Response()
    {
        var result = new JsonObject { ["ok"] = true, ["schoolId"] = School, ["operations"] = new JsonArray(new JsonObject { ["operationId"] = OperationId, ["payloadHash"] = PayloadHash, ["status"] = "Applied", ["phase"] = "Applied", ["revision"] = 2 }) };
        if (LargeResponse) result["fixturePadding"] = new string('r', 72000);
        return result.ToJsonString();
    }
    internal void Event(string value) => Events.Enqueue(Clock.ElapsedMilliseconds + ":" + value);
    internal void ReleaseAll() { EndpointRelease.TrySetResult(true); ReplyRelease.TrySetResult(true); TransportRelease.TrySetResult(true); }
}

internal abstract class PageFixture478
{
    internal readonly Fixture478 Fixture;
    protected string _workspaceEpoch = "epoch478", WorkspaceFileName = "fixture.json", _verifiedOfficialUser = "", _verifiedOfficialSchool = "";
    protected readonly FakeView478 _webView;
    protected readonly Readiness478 _documentReadiness313 = new();
    protected readonly LoginProof478 _loginProof = new();
    protected bool _demoWorkspace, _verifiedOfficialManager495;
    protected const long MaxNativeDatabaseBytes = 32L * 1024 * 1024;
    protected const int NativeSaveReadChunkChars326 = 192000;
    protected PageFixture478(Fixture478 fixture) { Fixture = fixture; fixture.Page = this; _webView = new(fixture); _demoWorkspace = fixture.Demo; }
    internal bool Current => _workspaceEpoch == "epoch478" && _documentReadiness313.Generation == "document478";
    internal void Leave() { _workspaceEpoch = "different478"; _documentReadiness313.Generation = "different-document478"; Fixture.Pending = false; }
    internal abstract Task RunAsync(string requestId);
    protected static string NormalizeJavaScriptString(string? value) => value ?? "";
    protected static string NormalizeSyncJsonObject(string value) => value;
    protected static string NormalizeServerJsonResponse(string value) => value;
    protected static string JsText(string value) => JsonSerializer.Serialize(value);
    protected static void TraceNativeSync(string id, string phase, int length = 0) => Fixture478.Current.Event(phase);
}
internal sealed class Readiness478 { internal string Generation = "document478"; internal bool IsCurrent(string value) => value == Generation; }
internal sealed class LoginProof478
{
    internal object BeginRequest(string body, string endpoint, string epoch) => new();
    internal bool IsLatestAttempt(object? attempt) => true;
    internal bool IsPendingResponse(object? attempt) => true;
    internal bool VerifiedManager495 => false;
    internal (string Username, string School) Observe(string body, string text, string endpoint, string epoch, object? attempt) => ("", "");
    internal object? CapturePending(string body, string endpoint, string epoch) => null;
    internal void CancelPending(object? attempt) { }
}

internal sealed class FakeView478(Fixture478 fixture)
{
    internal async Task<string> EvaluateJavaScriptAsync(string script)
    {
        if (script.Contains(".endpoint)"))
        {
            fixture.Event("endpoint-evaluation");
            if (fixture.Mode == "endpoint-never") await fixture.EndpointRelease.Task;
            return fixture.Endpoint;
        }
        if (script.StartsWith("String((window.__nativeRead_", StringComparison.Ordinal)) return fixture.Body64.Length.ToString();
        if (script.StartsWith("delete window.__nativeRead_", StringComparison.Ordinal)) { Interlocked.Increment(ref fixture.CleanupCalls); return ""; }
        var slice = Regex.Match(script, @"\.slice\((\d+),(\d+)\)");
        if (slice.Success)
        {
            Interlocked.Increment(ref fixture.ReadChunks);
            if (fixture.ChunkDelay > TimeSpan.Zero) await Task.Delay(fixture.ChunkDelay);
            var from = int.Parse(slice.Groups[1].Value); var to = int.Parse(slice.Groups[2].Value);
            return fixture.Body64.Substring(from, to - from);
        }
        if (script.Contains("v131NativeSync"))
        {
            Interlocked.Increment(ref fixture.CallbackAttempts); fixture.CallbackScripts.Enqueue(script);
            if (fixture.Mode == "reply-never" || fixture.Mode == "chunk-never" && script.Contains("v131NativeSyncChunk(")) await fixture.ReplyRelease.Task;
            if (fixture.Mode == "callback-throws") throw new IOException("Fixture WebView dispatch failed.");
            // Emulate only the callback envelope. Actual JS parsing/pending
            // behavior has its separate extracted index.html bridge tests.
            var expiry = Regex.Match(script, @"Date\.now\(\)<=([0-9]+)");
            if (!fixture.Pending || fixture.Page?.Current != true || expiry.Success && DateTimeOffset.UtcNow.ToUnixTimeMilliseconds() > long.Parse(expiry.Groups[1].Value)) return "";
            if (script.Contains("v131NativeSyncChunk(")) Interlocked.Increment(ref fixture.AppliedChunks);
            var complete = Regex.Match(script, @"v131NativeSyncComplete\([^,]+,(true|false),");
            if (complete.Success)
            {
                if (complete.Groups[1].Value == "true") Interlocked.Increment(ref fixture.AppliedSuccess); else Interlocked.Increment(ref fixture.AppliedFailure);
                fixture.Pending = false;
            }
            return "";
        }
        throw new InvalidOperationException("Unrecognized fixture WebView call.");
    }
}

internal static class SchoolStorage { internal static string AppDataDirectory => Fixture478.Current.Area; }
internal static class SchoolSqliteWorkspaceStore { internal static string DatabasePath(string directory, string file) => Path.Combine(directory, "fixture.sqlite"); }
internal static class WorkspacePolicy { internal static string Text(JsonElement root, string key) => root.TryGetProperty(key, out var value) && value.ValueKind == JsonValueKind.String ? value.GetString() ?? "" : ""; }
internal sealed class SyncTlsDiagnostics
{
    internal System.Net.Security.SslPolicyErrors Errors => System.Net.Security.SslPolicyErrors.None;
    internal string RequestedHost => "fixture.invalid"; internal string CertificateHost => "fixture.invalid"; internal string Describe() => "Fixture TLS diagnostics";
}
internal static class SyncEndpointPolicy
{
    internal const string BrowserOnlyMessage = "Browser-only fixture response.";
    internal static Uri Parse(string value) { var uri = new Uri(value); if (uri.Scheme != "https" || uri.Host != "fixture.invalid") throw new InvalidDataException("Fixture endpoint only."); return uri; }
    internal static string RequestMediaType(Uri value) => "application/json";
    internal static bool IsBrowserOnly(string value) => false;
    internal static bool AllowFormFallback(Uri value) => Fixture478.Current.Mode == "form-fallback";
    internal static bool MissingSupabaseFunction414(Uri value, int status, bool isJson, string code) => false;
}
internal static class SyncHttpTransport
{
    internal static async Task<HttpResponseMessage> PostAsync(Uri endpoint, HttpContent content, SyncTlsDiagnostics diagnostics, CancellationToken token)
    {
        var f = Fixture478.Current;
        token.ThrowIfCancellationRequested();
        Interlocked.Increment(ref f.HttpCalls); Interlocked.Increment(ref f.HttpActive); f.Event("transport-enter");
        f.LastBody = await content.ReadAsStringAsync(token);
        try
        {
            if (f.Mode == "transport-await-cancel")
            {
                using var registration = token.Register(() => { f.Event("transport-cancellation-requested"); f.TransportCancelled.TrySetResult(true); });
                await f.TransportRelease.Task;
                token.ThrowIfCancellationRequested();
            }
            if (f.TransportError != null) throw f.TransportError;
            var response = f.Mode == "form-fallback" && f.HttpCalls == 1 ? new HttpResponseMessage(HttpStatusCode.UnsupportedMediaType) { Content = new StringContent("<html>fixture</html>") } : new HttpResponseMessage(HttpStatusCode.OK) { Content = new StringContent(f.Response(), Encoding.UTF8, "application/json") };
            Interlocked.Increment(ref f.HttpCompleted); return response;
        }
        finally { Interlocked.Decrement(ref f.HttpActive); f.Event("transport-exit"); }
    }
}
