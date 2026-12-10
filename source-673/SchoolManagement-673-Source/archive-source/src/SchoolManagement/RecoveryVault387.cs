using System;
using System.Collections.Concurrent;
using System.IO;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;

namespace SchoolManagement.Mobile;

// Retained good committed snapshots. A single worker takes a consistent SQLite
// copy after the save; no HTML, JSON serialization, HTTP or UI ACK is awaited.
internal static class RecoveryVault387
{
    private static readonly SemaphoreSlim Gate = new(1, 1);
    private static readonly ConcurrentDictionary<string, DateTimeOffset> Due = new(StringComparer.OrdinalIgnoreCase);
    internal static async Task<bool> SaveAsync(string data, string work, string key, DateTimeOffset now, CancellationToken token = default, long? availableBytes = null)
    {
        data = Path.GetFullPath(data);
        if (Due.TryGetValue(data, out var due) && now < due) return false;
        if (!await Gate.WaitAsync(0, token)) return false;
        try
        {
            if (Due.TryGetValue(data, out due) && now < due) return false;
            var directory = Path.Combine(data, "RecoveryBackups387"); Directory.CreateDirectory(directory);
            if ((File.GetAttributes(directory) & FileAttributes.ReparsePoint) != 0) throw new IOException("مكان نسخ الحماية رابط غير مسموح.");
            var existing = Directory.EnumerateFiles(directory, "Committed387-*.smrec").OrderByDescending(File.GetLastWriteTimeUtc).ToArray();
            if (existing.Length > 0 && now.UtcDateTime - File.GetLastWriteTimeUtc(existing[0]) < TimeSpan.FromMinutes(30))
            { Due[data] = new DateTimeOffset(File.GetLastWriteTimeUtc(existing[0]), TimeSpan.Zero).AddMinutes(30); return false; }
            var size = RecoveryArchive387.SourceFiles(data).Sum(p => new FileInfo(p).Length + (File.Exists(p + "-wal") ? new FileInfo(p + "-wal").Length : 0));
            var free = availableBytes ?? Math.Min(new DriveInfo(Path.GetPathRoot(Path.GetFullPath(work))!).AvailableFreeSpace, new DriveInfo(Path.GetPathRoot(data)!).AvailableFreeSpace);
            if (free < Math.Max(64L * 1024 * 1024, checked(size * 2 + 32L * 1024 * 1024)))
                throw new IOException("مساحة نسخة الحماية غير كافية؛ البيانات الأصلية محفوظة.");
            var destination = Path.Combine(directory, "Committed387-" + now.UtcDateTime.ToString("yyyyMMdd-HHmmss") + "-" + Guid.NewGuid().ToString("N") + ".smrec");
            RecoveryArchive387.Create(data, work, destination, key, token, allowCorruptRescue: false);
            // Only owned previous snapshots rotate, and only after a new complete
            // encrypted snapshot exists. Failed or corrupt source copies do not rotate.
            foreach (var old in existing.Skip(2))
            {
                var path = Path.GetFullPath(old);
                if (!string.Equals(Path.GetDirectoryName(path), Path.GetFullPath(directory), StringComparison.OrdinalIgnoreCase)
                    || (File.GetAttributes(path) & FileAttributes.ReparsePoint) != 0) throw new IOException("مكان نسخة الحماية غير صالح.");
                File.Delete(path);
            }
            Due[data] = now.AddMinutes(30); return true;
        }
        catch { Due[data] = now.AddMinutes(1); throw; }
        finally { Gate.Release(); }
    }
}
