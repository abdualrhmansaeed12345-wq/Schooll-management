using System;
using System.Threading;
using System.Threading.Tasks;
using System.Security.Cryptography;
using Microsoft.Maui.Storage;

namespace SchoolManagement.Mobile;

internal static class NativeRecoveryBackup387
{
    private const string KeyName = "school.native.recovery.key.v387";
    private static int _running;
    private static readonly SemaphoreSlim KeyGate = new(1, 1);
    internal static async Task<string> KeyAsync()
    {
        await KeyGate.WaitAsync();
        try {
        var key = await SecureStorage.Default.GetAsync(KeyName);
        if (string.IsNullOrEmpty(key))
        {
            key = Convert.ToBase64String(RandomNumberGenerator.GetBytes(32));
            await SecureStorage.Default.SetAsync(KeyName, key);
        }
        return key;
        } finally { KeyGate.Release(); }
    }
    internal static void Queue(string directory)
    {
        if (Interlocked.CompareExchange(ref _running, 1, 0) != 0) return;
        _ = RunAsync(directory);
    }
    private static async Task RunAsync(string directory)
    {
        try
        {
            await Task.Delay(TimeSpan.FromSeconds(4));
            var key = await KeyAsync(); var cache = FileSystem.Current.CacheDirectory;
            long? free = null;
#if ANDROID
            // The root system partition is not the app's writable data volume.
            using (var workSpace = new Android.OS.StatFs(cache))
            using (var dataSpace = new Android.OS.StatFs(directory)) free = Math.Min(workSpace.AvailableBytes, dataSpace.AvailableBytes);
#endif
            await Task.Run(() => RecoveryVault387.SaveAsync(directory, cache, key, DateTimeOffset.UtcNow, availableBytes: free));
        }
        catch (Exception error)
        {
            try { NativeStartupDiagnostics327.Record(directory, "", "native-backup-deferred", 0, error: error); }
            catch (Exception logError) { System.Diagnostics.Trace.WriteLine("Backup diagnostics unavailable: " + logError.GetType().Name); }
        }
        finally { Interlocked.Exchange(ref _running, 0); }
    }
}
