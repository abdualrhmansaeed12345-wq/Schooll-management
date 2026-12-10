using System;
using System.Collections.Generic;
using System.Linq;
using System.Net;
using System.Net.Http;
using System.Text;
using System.Text.Json;
using System.Threading;
using System.Threading.Tasks;
using Android.App;
using Android.App.Job;
using Android.Content;
using AndroidX.Core.App;
using Microsoft.Maui.ApplicationModel;
using Microsoft.Maui.Storage;

namespace SchoolManagement.Mobile;

internal static class SchoolNotificationService
{
    private const string CredentialKey = "school.notifications.session.v1";
    private const string Channel = "school.workflow.alerts.v2";
    private const int JobId = 7419;
    private static readonly SemaphoreSlim Gate = new(1, 1);
    private static readonly SemaphoreSlim SessionGate = new(1, 1);
    private static long _sessionGeneration;
    private static string _cursor404 = "";
    private static readonly HttpClient Client = new(new HttpClientHandler { AllowAutoRedirect = false }) { Timeout = TimeSpan.FromSeconds(30) };
    public static Func<string, Task>? Received { get; set; }
    public static Func<string, Task>? SessionRejected { get; set; }
    public static async Task DeliverCachedAsync()
    {
        var json = Preferences.Default.Get("school.notifications.latest", "");
        if (json.Length > 0 && Received != null) await Received(json);
    }
    private sealed record Session(string endpoint, string schoolId, string token, string installationId, string userId, int build = 0, string contextId404 = "", string[]? readNoticeIds608 = null);
    private const int SeenLimit608 = 20000;
    private static string SeenKey608(Session s) => "school.notifications.seen." + Convert.ToHexString(System.Security.Cryptography.SHA256.HashData(Encoding.UTF8.GetBytes(s.endpoint + "|" + s.schoolId + "|" + s.userId)));
    private static HashSet<string> LoadSeen608(string key)
    {
        var stored = Preferences.Default.Get(key, "");
        if (stored.StartsWith("["))
        {
            try { return new HashSet<string>(JsonSerializer.Deserialize<string[]>(stored) ?? Array.Empty<string>(), StringComparer.Ordinal); }
            catch (JsonException) { return new HashSet<string>(StringComparer.Ordinal); }
        }
        return new HashSet<string>(stored.Split('|', StringSplitOptions.RemoveEmptyEntries), StringComparer.Ordinal);
    }
    private static void SaveSeen608(string key, HashSet<string> seen) => Preferences.Default.Set(key, JsonSerializer.Serialize(seen.TakeLast(SeenLimit608)));
    public static async Task ConfigureAsync(string json)
    {
        var s = JsonSerializer.Deserialize<Session>(json) ?? throw new InvalidOperationException("جلسة الإشعارات غير صالحة.");
        if (s.token?.Length != 64 || string.IsNullOrWhiteSpace(s.userId) || string.IsNullOrWhiteSpace(s.schoolId) ||
            string.IsNullOrWhiteSpace(s.installationId) || string.IsNullOrWhiteSpace(s.contextId404)) return;
        _ = SyncEndpointPolicy.Parse(s.endpoint);
        var generation = Interlocked.Increment(ref _sessionGeneration);
        await SessionGate.WaitAsync();
        try
        {
            if (generation != Interlocked.Read(ref _sessionGeneration)) return;
            // Seed suppression before the first poll, not after Android has shown old alerts.
            var seenKey = SeenKey608(s);
            var seen = LoadSeen608(seenKey);
            foreach (var id in (s.readNoticeIds608 ?? Array.Empty<string>()).Take(3000))
                if (!string.IsNullOrEmpty(id) && id.Length <= 512) seen.Add(id);
            SaveSeen608(seenKey, seen);
            await SecureStorage.Default.SetAsync(CredentialKey, JsonSerializer.Serialize(s with { readNoticeIds608 = null }));
            _cursor404 = "";
            Preferences.Default.Remove("school.notifications.latest");
            NotificationManagerCompat.From(Android.App.Application.Context)!.CancelAll();
        }
        finally { SessionGate.Release(); }
        await RequestPermissionAsync();
        if (generation != Interlocked.Read(ref _sessionGeneration)) return;
        var context = Android.App.Application.Context;
        var scheduler = (JobScheduler)context.GetSystemService(Context.JobSchedulerService)!;
        var component = new ComponentName(context, Java.Lang.Class.FromType(typeof(SchoolNotificationJob)));
        var job = new JobInfo.Builder(JobId, component).SetRequiredNetworkType(NetworkType.Any)!.SetPeriodic(15 * 60 * 1000)!.SetPersisted(true)!.Build()!;
        scheduler.Schedule(job);
        await PollAsync();
    }

    public static async Task RequestPermissionAsync()
    {
        if (!OperatingSystem.IsAndroidVersionAtLeast(33)) return;
        if (await Permissions.CheckStatusAsync<NotificationPermission>() == PermissionStatus.Granted) return;
        if (Preferences.Default.Get("school.notifications.permission.asked", false)) return;
        Preferences.Default.Set("school.notifications.permission.asked", true);
        await MainThread.InvokeOnMainThreadAsync(async () => await Permissions.RequestAsync<NotificationPermission>());
    }

    public static async Task ClearAsync()
    {
        Interlocked.Increment(ref _sessionGeneration);
        await SessionGate.WaitAsync();
        try
        {
            SecureStorage.Default.Remove(CredentialKey);
            _cursor404 = "";
            Preferences.Default.Remove("school.notifications.latest");
            var context = Android.App.Application.Context;
            ((JobScheduler)context.GetSystemService(Context.JobSchedulerService)!).Cancel(JobId);
            NotificationManagerCompat.From(context)!.CancelAll();
        }
        finally { SessionGate.Release(); }
    }

    private sealed record ReadNotice(string[] ids, string endpoint, string schoolId, string userId);
    public static async Task DismissReadAsync(string json)
    {
        var request = JsonSerializer.Deserialize<ReadNotice>(json);
        if (request?.ids is null) return;
        var generation = Interlocked.Read(ref _sessionGeneration);
        await Gate.WaitAsync();
        try
        {
            var raw = await SecureStorage.Default.GetAsync(CredentialKey);
            if (string.IsNullOrEmpty(raw)) return;
            var s = JsonSerializer.Deserialize<Session>(raw)!;
            if (generation != Interlocked.Read(ref _sessionGeneration) || s.userId != request.userId || s.endpoint != request.endpoint || s.schoolId != request.schoolId) return;
            var seenKey = SeenKey608(s);
            var seen = LoadSeen608(seenKey);
            var manager = NotificationManagerCompat.From(Android.App.Application.Context)!;
            foreach (var id in request.ids.Take(20000))
            {
                if (generation != Interlocked.Read(ref _sessionGeneration)) return;
                manager.Cancel(BitConverter.ToInt32(System.Security.Cryptography.SHA256.HashData(Encoding.UTF8.GetBytes(id)), 0) & int.MaxValue);
                seen.Add(id);
            }
            SaveSeen608(seenKey, seen);
        }
        finally { Gate.Release(); }
    }

    private static async Task<bool> CurrentAsync(string raw, long generation)
    {
        if (generation != Interlocked.Read(ref _sessionGeneration)) return false;
        var current = await SecureStorage.Default.GetAsync(CredentialKey);
        return generation == Interlocked.Read(ref _sessionGeneration) && current == raw;
    }

    public static async Task PollAsync()
    {
        if (!await Gate.WaitAsync(0)) return;
        try
        {
            var generation = Interlocked.Read(ref _sessionGeneration);
            var raw = await SecureStorage.Default.GetAsync(CredentialKey);
            if (string.IsNullOrEmpty(raw) || !await CurrentAsync(raw, generation)) return;
            var s = JsonSerializer.Deserialize<Session>(raw)!;
            var endpoint = SyncEndpointPolicy.Parse(s.endpoint);
            string cursor;
            await SessionGate.WaitAsync();
            try { if (generation != Interlocked.Read(ref _sessionGeneration)) return; cursor = _cursor404; }
            finally { SessionGate.Release(); }
            var payload = JsonSerializer.Serialize(new { action = "notifications_poll", schoolId = s.schoolId, notificationToken = s.token, installationId = s.installationId, userId = s.userId, notificationCursor404 = cursor, clientBuild = s.build });
            using var body = new StringContent(payload, Encoding.UTF8, "text/plain");
            using var localDeadline435 = new CancellationTokenSource(TimeSpan.FromSeconds(30));
            var paired435 = HybridProfileStore435.Find(endpoint);
            using var response = paired435 is null
                ? await Client.PostAsync(endpoint, body, localDeadline435.Token)
                : await HybridHttpTransport435.SendAsync(paired435, body, localDeadline435.Token);
            if (!await CurrentAsync(raw, generation)) return;
            if (response.StatusCode is HttpStatusCode.Unauthorized or HttpStatusCode.Forbidden)
            {
                await SessionGate.WaitAsync();
                try
                {
                    if (!await CurrentAsync(raw, generation)) return;
                    Interlocked.Increment(ref _sessionGeneration);
                    SecureStorage.Default.Remove(CredentialKey); _cursor404 = "";
                    Preferences.Default.Remove("school.notifications.latest");
                    var context = Android.App.Application.Context;
                    ((JobScheduler)context.GetSystemService(Context.JobSchedulerService)!).Cancel(JobId);
                    NotificationManagerCompat.From(context)!.CancelAll();
                }
                finally { SessionGate.Release(); }
                if (SessionRejected != null) await SessionRejected(JsonSerializer.Serialize(new { s.endpoint, s.schoolId, s.userId, s.contextId404 }));
                return;
            }
            if (!response.IsSuccessStatusCode) return;
            using var doc = JsonDocument.Parse(await response.Content.ReadAsStringAsync(localDeadline435.Token));
            // Reading the body is another asynchronous boundary: a late response
            // cannot write an old account's cache, cursor or Android notification.
            if (!await CurrentAsync(raw, generation)) return;
            var root = doc.RootElement;
            if (root.TryGetProperty("ok", out var ok) && ok.ValueKind != JsonValueKind.True ||
                root.TryGetProperty("userId", out var user) && user.ToString() != s.userId ||
                root.TryGetProperty("schoolId", out var school) && school.ToString() != s.schoolId) return;
            var next = root.TryGetProperty("notificationCursor404", out var value) && value.ValueKind == JsonValueKind.String ? value.GetString() ?? "" : "";
            if (next.Length > 512) return;
            string visiblePayload;
            await SessionGate.WaitAsync();
            try
            {
                if (!await CurrentAsync(raw, generation)) return;
                if (root.TryGetProperty("unchanged404", out var unchanged) && unchanged.ValueKind == JsonValueKind.True)
                {
                    if (cursor.Length == 0 || cursor != _cursor404 || next != cursor) _cursor404 = "";
                    return;
                }
                if (!root.TryGetProperty("notifications", out var notifications) || notifications.ValueKind != JsonValueKind.Array) return;
                _cursor404 = next;
                visiblePayload = JsonSerializer.Serialize(new { s.endpoint, s.schoolId, s.userId, s.contextId404, notifications });
                Preferences.Default.Set("school.notifications.latest", visiblePayload);
                var context = Android.App.Application.Context;
                var manager = NotificationManagerCompat.From(context)!;
                if (manager.AreNotificationsEnabled())
                {
                    var native = (NotificationManager)context.GetSystemService(Context.NotificationService)!;
                    if (OperatingSystem.IsAndroidVersionAtLeast(26))
                    {
                        using var channel = new NotificationChannel(Channel, "إشعارات المدرسة", NotificationImportance.High);
                        channel.Description = "تنبيهات الحساب الخاصة ونتائج الطلاب المنشورة";
                        channel.EnableVibration(true); channel.SetShowBadge(true); native.CreateNotificationChannel(channel);
                    }
                    var seenKey = SeenKey608(s);
                    var seen = LoadSeen608(seenKey);
                    foreach (var n in notifications.EnumerateArray())
                    {
                        if (generation != Interlocked.Read(ref _sessionGeneration)) return;
                        if (!n.TryGetProperty("id", out var idValue)) continue;
                        var id = idValue.ValueKind == JsonValueKind.String ? idValue.GetString()! : idValue.GetRawText();
                        if (seen.Contains(id)) continue;
                        var title = n.TryGetProperty("title", out var titleValue) && titleValue.ValueKind == JsonValueKind.String ? titleValue.GetString() : "إشعار المدرسة";
                        var text = n.TryGetProperty("body", out var textValue) && textValue.ValueKind == JsonValueKind.String ? textValue.GetString() : "";
                        var numericId = BitConverter.ToInt32(System.Security.Cryptography.SHA256.HashData(Encoding.UTF8.GetBytes(id)), 0) & int.MaxValue;
                        var intent = new Intent(context, typeof(MainActivity));
                        intent.SetAction("com.alhumairi.schoolmanagement.OPEN_NOTIFICATION." + numericId);
                        intent.PutExtra(MainActivity.NotificationOpenExtra, true);
                        intent.PutExtra(MainActivity.NotificationIdExtra, id);
                        intent.PutExtra(MainActivity.NotificationSchoolExtra, s.schoolId);
                        intent.PutExtra(MainActivity.NotificationUserExtra, s.userId);
                        intent.AddFlags(ActivityFlags.SingleTop | ActivityFlags.ClearTop);
                        var pending = PendingIntent.GetActivity(context, numericId, intent, PendingIntentFlags.UpdateCurrent | PendingIntentFlags.Immutable);
                        var note = new NotificationCompat.Builder(context, Channel).SetSmallIcon(Android.Resource.Drawable.IcDialogInfo)!
                            .SetContentTitle(title)!.SetContentText(text)!
                            .SetStyle(new NotificationCompat.BigTextStyle().BigText(text))!
                            .SetVisibility(NotificationCompat.VisibilityPrivate)!.SetAutoCancel(true)!.SetContentIntent(pending)!
                            .SetPriority(NotificationCompat.PriorityHigh)!.SetDefaults((int)NotificationDefaults.All)!.Build();
                        manager.Notify(numericId, note); seen.Add(id);
                    }
                    SaveSeen608(seenKey, seen);
                }
            }
            finally { SessionGate.Release(); }
            if (Received != null) { try { await Received(visiblePayload); } catch { } }
        }
        catch { /* Offline/background restrictions: the scheduled job retries later. */ }
        finally { Gate.Release(); }
    }

    private sealed class NotificationPermission : Permissions.BasePlatformPermission
    {
        public override (string androidPermission, bool isRuntime)[] RequiredPermissions => new[] { ("android.permission.POST_NOTIFICATIONS", true) };
    }
}

[Service(Name = "com.alhumairi.schoolmanagement.SchoolNotificationJob", Permission = "android.permission.BIND_JOB_SERVICE", Exported = true)]
public sealed class SchoolNotificationJob : JobService
{
    public override bool OnStartJob(JobParameters? parameters)
    {
        _ = RunAsync(parameters); return true;
    }
    private async Task RunAsync(JobParameters? parameters) { await SchoolNotificationService.PollAsync(); JobFinished(parameters, false); }
    public override bool OnStopJob(JobParameters? parameters) => true;
}
