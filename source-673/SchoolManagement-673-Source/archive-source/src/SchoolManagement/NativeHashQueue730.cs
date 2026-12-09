using System;
using System.Collections.Generic;
using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;
using System.Threading;
using System.Threading.Tasks;

namespace SchoolManagement.Mobile;

// Admission never runs the streaming hash on the caller. Each accepted request
// owns one bounded slot until native work has ended and its UI callback starts.
// Invalidation revokes replies without freeing a still-running request's slot.
internal sealed class NativeHashQueue730 : IDisposable
{
    internal const int MaximumOutstanding = 8;
    internal const int MaximumInputBytes = 32 * 1024 * 1024;
    internal sealed record Reply(
        [property: JsonPropertyName("id")] string Id,
        [property: JsonPropertyName("generation")] string Generation,
        [property: JsonPropertyName("ok")] bool Ok,
        [property: JsonPropertyName("sha")] string Sha);

    private readonly object _gate = new();
    private readonly Dictionary<string, object> _pending = new(StringComparer.Ordinal);
    // The former synchronous bridge performed one digest at a time. Preserve
    // that IO/memory bound while up to eight admitted callers await completion.
    private readonly SemaphoreSlim _execution = new(1, 1);
    private long _epoch;
    private bool _disposed;
    internal int Outstanding { get { lock (_gate) return _pending.Count; } }

    private static bool Hex(string? text, int length)
    {
        if (text is null || text.Length != length) return false;
        foreach (var c in text) if (c is not (>= '0' and <= '9') and not (>= 'a' and <= 'f')) return false;
        return true;
    }

    internal bool TryStart(string generation, string requestId, string compactJson,
        Func<bool> isCurrent, Func<string, string> hash, Func<Action, Task> dispatch, Action<Reply> reply)
    {
        if (!Hex(generation, 32) || requestId is null || requestId.Length != 40 ||
            !requestId.StartsWith("HASH730-", StringComparison.Ordinal) || !Hex(requestId[8..], 32) ||
            compactJson is null || compactJson.Length > MaximumInputBytes ||
            Encoding.UTF8.GetByteCount(compactJson) > MaximumInputBytes ||
            isCurrent is null || hash is null || dispatch is null || reply is null) return false;
        try { if (!isCurrent()) return false; }
        catch { return false; }

        var key = generation + ":" + requestId;
        var request = new object();
        long epoch;
        lock (_gate)
        {
            if (_disposed || _pending.Count >= MaximumOutstanding || _pending.ContainsKey(key)) return false;
            _pending.Add(key, request);
            epoch = _epoch;
        }
        bool Current()
        {
            lock (_gate) if (_disposed || epoch != _epoch ||
                !_pending.TryGetValue(key, out var active) || !ReferenceEquals(active, request)) return false;
            try { return isCurrent(); }
            catch { return false; }
        }
        void Release()
        {
            lock (_gate)
                if (_pending.TryGetValue(key, out var active) && ReferenceEquals(active, request)) _pending.Remove(key);
        }
        async Task Run()
        {
            try
            {
                if (!Current()) return;
                Reply result;
                await _execution.WaitAsync().ConfigureAwait(false);
                try
                {
                    if (!Current()) return;
                    try
                    {
                        var digest = hash(compactJson);
                        result = Hex(digest, 64) ? new(requestId, generation, true, digest) : new(requestId, generation, false, "");
                    }
                    catch { result = new(requestId, generation, false, ""); }
                }
                finally { _execution.Release(); }
                if (!Current()) return;
                // The check is inside the actual UI callback, not just before
                // queueing it. A replaced document never receives an old result.
                await dispatch(() =>
                {
                    var current = Current();
                    // A JavaScript reply can immediately request its successor.
                    // The digest is finished, so release before invoking that
                    // reply. The old finally cannot remove a reused identifier.
                    Release();
                    if (current) reply(result);
                }).ConfigureAwait(false);
            }
            catch (Exception error)
            {
                System.Diagnostics.Trace.WriteLine("Async local digest dispatch rejected: " + error.GetType().Name);
            }
            finally { Release(); }
        }
        try { _ = Task.Run(Run); return true; }
        catch
        {
            Release();
            return false;
        }
    }

    internal void Invalidate() { lock (_gate) _epoch++; }
    public void Dispose() { lock (_gate) { _disposed = true; _epoch++; } }

    internal static string CallbackScript(Reply reply) =>
        "(()=>{if(window.__schoolUiGeneration313!==" + JsonSerializer.Serialize(reply.Generation) +
        ")return;window.SchoolLazyMedia723?.acceptNativeHash730?.(" + JsonSerializer.Serialize(reply) + ");})();";
}
