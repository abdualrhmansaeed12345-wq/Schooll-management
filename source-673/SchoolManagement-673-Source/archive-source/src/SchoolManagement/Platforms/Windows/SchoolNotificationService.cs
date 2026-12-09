using System;
using System.Net;
using System.Net.Http;
using System.Text;
using System.Text.Json;
using System.Threading;
using System.Threading.Tasks;
namespace SchoolManagement.Mobile;
// Desktop notifications stay in the signed-in school's application. Phone alerts use Android's service.
internal static class SchoolNotificationService
{
    private sealed record Session(string endpoint, string schoolId, string token, string installationId, string userId, int build = 0, string contextId404 = "");
    private static Session? _session;
    private static string _latest = "", _cursor404 = "";
    private static readonly object SessionLock = new();
    private static readonly SemaphoreSlim Gate = new(1, 1);
    private static readonly HttpClient Client = new(new HttpClientHandler { AllowAutoRedirect = false }) { Timeout = TimeSpan.FromSeconds(30) };
    public static Func<string, Task>? Received { get; set; }
    public static Func<string, Task>? SessionRejected { get; set; }
    public static async Task ConfigureAsync(string json)
    {
        var session = JsonSerializer.Deserialize<Session>(json);
        if (session == null || session.token?.Length != 64 || string.IsNullOrWhiteSpace(session.userId) ||
            string.IsNullOrWhiteSpace(session.schoolId) || string.IsNullOrWhiteSpace(session.installationId) ||
            string.IsNullOrWhiteSpace(session.contextId404)) return;
        _ = SyncEndpointPolicy.Parse(session.endpoint);
        lock (SessionLock) { _session = session; _cursor404 = ""; _latest = ""; }
        await PollAsync();
    }
    public static Task ClearAsync()
    {
        lock (SessionLock) { _session = null; _latest = ""; _cursor404 = ""; }
        return Task.CompletedTask;
    }
    public static Task DismissReadAsync(string json) => Task.CompletedTask;
    public static Task DeliverCachedAsync()
    {
        string latest;
        lock (SessionLock) { latest = _session == null ? "" : _latest; }
        return latest.Length > 0 && Received != null ? Received(latest) : Task.CompletedTask;
    }
    public static async Task PollAsync()
    {
        if (!await Gate.WaitAsync(0)) return;
        try
        {
            Session? s; string cursor;
            lock (SessionLock) { s = _session; cursor = _cursor404; }
            if (s == null) return;
            var endpoint = SyncEndpointPolicy.Parse(s.endpoint);
            using var body = new StringContent(JsonSerializer.Serialize(new { action = "notifications_poll", schoolId = s.schoolId, notificationToken = s.token, installationId = s.installationId, userId = s.userId, notificationCursor404 = cursor, clientBuild = s.build }), Encoding.UTF8, "text/plain");
            using var localDeadline435 = new CancellationTokenSource(TimeSpan.FromSeconds(30));
            var paired435 = HybridProfileStore435.Find(endpoint);
            using var response = paired435 is null
                ? await Client.PostAsync(endpoint, body, localDeadline435.Token)
                : await HybridHttpTransport435.SendAsync(paired435, body, localDeadline435.Token);
            lock (SessionLock) { if (!ReferenceEquals(s, _session)) return; }
            if (response.StatusCode is HttpStatusCode.Unauthorized or HttpStatusCode.Forbidden)
            {
                lock (SessionLock)
                {
                    if (!ReferenceEquals(s, _session)) return;
                    _session = null; _latest = ""; _cursor404 = "";
                }
                if (SessionRejected != null) await SessionRejected(JsonSerializer.Serialize(new { s.endpoint, s.schoolId, s.userId, s.contextId404 }));
                return;
            }
            if (!response.IsSuccessStatusCode) return;
            using var doc = JsonDocument.Parse(await response.Content.ReadAsStringAsync(localDeadline435.Token));
            var root = doc.RootElement;
            if (root.TryGetProperty("ok", out var ok) && ok.ValueKind != JsonValueKind.True ||
                root.TryGetProperty("userId", out var user) && user.ToString() != s.userId ||
                root.TryGetProperty("schoolId", out var school) && school.ToString() != s.schoolId) return;
            var next = root.TryGetProperty("notificationCursor404", out var value) && value.ValueKind == JsonValueKind.String ? value.GetString() ?? "" : "";
            if (next.Length > 512) return;
            string visiblePayload;
            lock (SessionLock)
            {
                // The response body may finish after an account switch. Commit
                // the cursor and cached inbox only to the exact configured session.
                if (!ReferenceEquals(s, _session)) return;
                if (root.TryGetProperty("unchanged404", out var unchanged) && unchanged.ValueKind == JsonValueKind.True)
                {
                    if (cursor.Length == 0 || cursor != _cursor404 || next != cursor) _cursor404 = "";
                    return;
                }
                if (!root.TryGetProperty("notifications", out var notices) || notices.ValueKind != JsonValueKind.Array) return;
                _cursor404 = next;
                visiblePayload = JsonSerializer.Serialize(new { s.endpoint, s.schoolId, s.userId, s.contextId404, notifications = notices });
                _latest = visiblePayload;
            }
            if (Received != null) await Received(visiblePayload);
        }
        catch { /* Automatic sync and the next foreground poll retry when online. */ }
        finally { Gate.Release(); }
    }
}
