using System;
using System.IO;
using System.Text;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.Maui.Storage;

namespace SchoolManagement.Mobile;

internal static class AutomaticBackupService
{
    private const string Key = "school.backup.destination.v1";
    private static readonly SemaphoreSlim Gate = new(1, 1);
    private static readonly object State403 = new();
    private static long _configuration403;
    private static CancellationTokenSource? _delay;
    private sealed record Pending(Func<Task<(BackupCodec.StagedEncoded723 File, long Count)>> Read, Func<bool> Current, long Count, string Scope);
    private static Pending? _latest;
    public static int Interval => Preferences.Default.Get(Key + ".interval", 10);
    public static void SetInterval(int value) => Preferences.Default.Set(Key + ".interval", Math.Clamp(value, 1, 10000));
    private static long Count(string json)
    {
        using var doc = System.Text.Json.JsonDocument.Parse(json);
        if (!doc.RootElement.TryGetProperty("v12", out var v) || !v.TryGetProperty("operationCount", out var n)) return 0;
        if (n.ValueKind == System.Text.Json.JsonValueKind.Number && n.TryGetInt64(out var count)) return Math.Max(0, count);
        return n.ValueKind == System.Text.Json.JsonValueKind.String && long.TryParse(n.GetString(), out var value) ? Math.Max(0, value) : 0;
    }
    public static string Message => Preferences.Default.Get(Key + ".status", "لم يُحدد مكان للنسخ التلقائي بعد.");
    public static bool Enabled => !string.IsNullOrEmpty(Preferences.Default.Get(Key, ""));
    public static void ReportQueueFailure(string error)
    {
        try { Preferences.Default.Set(Key + ".status", "تعذر تجهيز النسخة الخارجية؛ البيانات محفوظة على الجهاز. " + error); }
        catch (Exception statusError) { System.Diagnostics.Debug.WriteLine("External backup setup/status failed: " + error + "; " + statusError.GetType().Name); }
    }
    public static bool CanQueue403(string scope)
        => Enabled && Preferences.Default.Get(Key + ".scope", "") == scope;

    public static void Stop()
    {
        lock (State403)
        {
            _configuration403++; _delay?.Cancel(); _latest = null;
            Preferences.Default.Remove(Key);
            Preferences.Default.Set(Key + ".status", "النسخ التلقائي متوقف.");
        }
    }

    public static async Task ChooseAsync(bool folder, string scope, string json)
    {
        var count = Count(json);
        await ChooseCommitted406Async(folder, scope, () => Task.FromResult((Encoding.UTF8.GetBytes(json), count)), () => true);
    }

    public static async Task ChooseCommitted406Async(bool folder, string scope, Func<Task<(byte[] Bytes, long Count)>> read, Func<bool> current)
        => await ChooseStagedAsync(folder, scope, () => StageBytesAsync(read), current);

    public static async Task ChooseStagedAsync(bool folder, string scope, Func<Task<(BackupCodec.StagedEncoded723 File, long Count)>> read, Func<bool> current)
    {
        if (!current()) return;
        long configuration;
        lock (State403) configuration = _configuration403;
        var uri = await DocumentDestinationService.ChooseAsync("School_Auto_Backup.smedb", "application/octet-stream", folder);
        if (uri == null || !current()) return;
        var target = folder ? DocumentDestinationService.FileInFolder(uri, "School_Auto_Backup.smedb") : uri;
        lock (State403)
        {
            if (configuration != _configuration403) return;
            configuration = ++_configuration403; _delay?.Cancel(); _latest = null;
        }
        // Serialize the initial selection with an automatic write already in
        // progress, so its completion cannot replace the newly selected backup.
        await Gate.WaitAsync();
        try
        {
            lock (State403) { if (configuration != _configuration403 || !current()) return; }
            var snapshot = await read();
            using var encoded = snapshot.File;
            lock (State403) { if (configuration != _configuration403 || !current()) return; }
            await DocumentDestinationService.WriteFileAsync(target, encoded.Path, () => { lock (State403) return configuration == _configuration403 && current(); });
            lock (State403)
            {
                if (configuration != _configuration403 || !current()) return;
                _delay?.Cancel(); _latest = null;
                Preferences.Default.Set(Key + ".count", snapshot.Count);
                Preferences.Default.Set(Key, target.ToString());
                Preferences.Default.Set(Key + ".scope", scope);
                Preferences.Default.Set(Key + ".status", "تم الحفظ في المكان المختار: " + DateTime.Now.ToString("yyyy-MM-dd HH:mm") + "\n" + target);
            }
        }
        finally { Gate.Release(); }
    }

    public static void Queue(string json, string scope)
    {
        if (!CanQueue403(scope)) return;
        var count = Count(json);
        QueueCommitted403(count, scope, () => (Encoding.UTF8.GetBytes(json), count), () => true);
    }

    public static void QueueCommitted403(long count, string scope, Func<(byte[] Bytes, long Count)> read, Func<bool> current)
        => QueueCommitted406(count, scope, () => Task.FromResult(read()), current);

    public static void QueueCommitted406(long count, string scope, Func<Task<(byte[] Bytes, long Count)>> read, Func<bool> current)
        => QueueStaged(count, scope, () => StageBytesAsync(read), current);

    public static void QueueStaged(long count, string scope, Func<Task<(BackupCodec.StagedEncoded723 File, long Count)>> read, Func<bool> current)
    {
        lock (State403)
        {
            if (!CanQueue403(scope) || !current()) return;
            count = Math.Max(0, count);
            var baseline = Preferences.Default.Get(Key + ".count", -1L);
            if (baseline < 0 || count < baseline) { baseline = count; Preferences.Default.Set(Key + ".count", count); }
            // Also cancel a previously due request if a restore/reset makes the
            // current operation count lower. Keep no full database in the queue.
            _delay?.Cancel(); _latest = null;
            if (count - baseline < Interval) return;
            _latest = new Pending(read, current, count, scope);
            Schedule403();
        }
    }

    private static void Schedule403()
    {
        _delay?.Cancel();
        _delay = new CancellationTokenSource();
        _ = RunAsync(_delay, _configuration403);
    }

    private static async Task RunAsync(CancellationTokenSource delay, long configuration)
    {
        var cancellation = delay.Token;
        try
        {
            await Task.Delay(TimeSpan.FromSeconds(8), cancellation).ConfigureAwait(false);
            await Gate.WaitAsync(cancellation).ConfigureAwait(false);
            Pending? pending = null;
            string destination = "";
            var retry = false;
            bool Current()
                => !cancellation.IsCancellationRequested && configuration == _configuration403 &&
                   pending != null && pending.Current() && destination == Preferences.Default.Get(Key, "") &&
                   pending.Scope == Preferences.Default.Get(Key + ".scope", "");
            try
            {
                lock (State403)
                {
                    pending = _latest; destination = Preferences.Default.Get(Key, "");
                    if (destination == "" || !Current() ||
                        pending!.Count - Preferences.Default.Get(Key + ".count", pending.Count) < Interval) return;
                }
                var snapshot = await pending!.Read().ConfigureAwait(false);
                using var encoded = snapshot.File;
                lock (State403)
                {
                    if (!Current()) return;
                    var baseline = Preferences.Default.Get(Key + ".count", snapshot.Count);
                    if (snapshot.Count < baseline) { Preferences.Default.Set(Key + ".count", snapshot.Count); return; }
                    if (snapshot.Count - baseline < Interval) return;
                }
                lock (State403) { if (!Current()) return; }
                #if WINDOWS
                await DocumentDestinationService.WriteFileAsync(new Uri(destination), encoded.Path, () => { lock (State403) return Current(); });
#else
                await DocumentDestinationService.WriteFileAsync(Android.Net.Uri.Parse(destination)!, encoded.Path, () => { lock (State403) return Current(); });
#endif
                lock (State403)
                {
                    // An in-flight destination write can finish after Stop or a
                    // newer request. It must not alter that request's baseline.
                    if (!Current()) return;
                    Preferences.Default.Set(Key + ".count", snapshot.Count);
                    Preferences.Default.Set(Key + ".status", "آخر حفظ تلقائي: " + DateTime.Now.ToString("yyyy-MM-dd HH:mm") + "\n" + destination);
                    if (ReferenceEquals(_latest, pending)) _latest = null;
                }
            }
            catch (Exception ex)
            {
                lock (State403)
                {
                    if (Current())
                    {
                        Preferences.Default.Set(Key + ".status", "تعذر حفظ النسخة الخارجية؛ البيانات محفوظة على الجهاز. ستتم إعادة المحاولة. " + ex.Message);
                        retry = true;
                        _ = RetryAsync(new WeakReference<Pending>(pending!), configuration);
                    }
                }
            }
            finally
            {
                // A departed workspace must not stay alive through its captured
                // WebView/reader after a cancelled or no-longer-due request.
                lock (State403) { if (!retry && ReferenceEquals(_latest, pending)) _latest = null; }
                Gate.Release();
            }
        }
        catch (OperationCanceledException) when (cancellation.IsCancellationRequested) { /* Newer save, Stop or destination selection. */ }
        finally
        {
            lock (State403) { if (ReferenceEquals(_delay, delay)) _delay = null; delay.Dispose(); }
        }
    }

    private static async Task RetryAsync(WeakReference<Pending> reference, long configuration)
    {
        await Task.Delay(TimeSpan.FromMinutes(5)).ConfigureAwait(false);
        lock (State403)
        {
            if (!reference.TryGetTarget(out var pending) || configuration != _configuration403 || !ReferenceEquals(_latest, pending)) return;
            if (CanQueue403(pending.Scope) && pending.Current()) Schedule403();
            else _latest = null;
        }
    }

    private static async Task<(BackupCodec.StagedEncoded723 File, long Count)> StageBytesAsync(Func<Task<(byte[] Bytes, long Count)>> read)
    {
        var snapshot = await read();
        return (await Task.Run(() => EncodeSnapshot723(snapshot.Bytes)), snapshot.Count);
    }
    private static BackupCodec.StagedEncoded723 EncodeSnapshot723(byte[] bytes)
    {
        try { return BackupCodec.StageEncoded723(bytes, FileSystem.Current.CacheDirectory, bytes.LongLength); }
        finally { System.Security.Cryptography.CryptographicOperations.ZeroMemory(bytes); }
    }
}
