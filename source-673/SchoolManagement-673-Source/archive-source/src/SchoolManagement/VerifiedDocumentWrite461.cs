using System;
using System.IO;
using System.Security.Cryptography;
using System.Threading.Tasks;

namespace SchoolManagement.Mobile;

// A successful write means the destination was read back and matched. The
// file-system path is committed by same-directory rename only after validation.
internal static class VerifiedDocumentWrite461
{
    internal static void RequireCurrent(Func<bool>? current)
    {
        if (current != null && !current())
            throw new InvalidOperationException("تغيرت مساحة النسخ الاحتياطي؛ لم يُعتمد الحفظ.");
    }

    internal static async Task VerifyAsync(Stream saved, byte[] expected, Func<bool>? current = null)
    {
        RequireCurrent(current);
        using var hash = IncrementalHash.CreateHash(HashAlgorithmName.SHA256);
        using var expectedHash = IncrementalHash.CreateHash(HashAlgorithmName.SHA256);
        var buffer = new byte[65536]; long total = 0;
        int count;
        while ((count = await saved.ReadAsync(buffer).ConfigureAwait(false)) != 0)
        {
            total += count;
            if (total > expected.LongLength) throw new IOException("حجم النسخة المحفوظة لا يطابق البيانات؛ لم ينجح التحقق.");
            hash.AppendData(buffer,0,count);
            expectedHash.AppendData(expected, (int)(total - count), count);
        }
        RequireCurrent(current);
        if (total != expected.LongLength || !CryptographicOperations.FixedTimeEquals(hash.GetHashAndReset(),expectedHash.GetHashAndReset()))
            throw new IOException("لم تتطابق النسخة بعد قراءتها من مكان الحفظ. بيانات المدرسة المحلية محفوظة.");
    }

    internal static async Task WriteAtomicAsync(string path, byte[] bytes, Func<bool>? current = null)
    {
        RequireCurrent(current);
        var temporary = path + "." + Guid.NewGuid().ToString("N") + ".tmp";
        try
        {
            await using (var output = new FileStream(temporary,FileMode.CreateNew,FileAccess.Write,FileShare.None,65536,FileOptions.Asynchronous | FileOptions.WriteThrough))
            {
                await output.WriteAsync(bytes).ConfigureAwait(false);
                await output.FlushAsync().ConfigureAwait(false);
                output.Flush(true);
            }
            await using (var saved = new FileStream(temporary,FileMode.Open,FileAccess.Read,FileShare.Read,65536,FileOptions.Asynchronous | FileOptions.SequentialScan))
                await VerifyAsync(saved,bytes,current).ConfigureAwait(false);
            RequireCurrent(current);
            File.Move(temporary,path,true);
        }
        finally { if (File.Exists(temporary)) File.Delete(temporary); }
    }

    internal static async Task WriteProviderAsync(Func<Stream> openWrite, Func<Stream> openRead, byte[] bytes, Func<bool>? current = null)
    {
        RequireCurrent(current);
        await using (var output = openWrite())
        {
            await output.WriteAsync(bytes).ConfigureAwait(false);
            await output.FlushAsync().ConfigureAwait(false);
        }
        await using var saved = openRead();
        await VerifyAsync(saved,bytes,current).ConfigureAwait(false);
    }

    private static async Task<(long Bytes, byte[] Sha)> CopySource723Async(string source, Stream destination, Func<bool>? current)
    {
        RequireCurrent(current);
        await using var input = new FileStream(source, FileMode.Open, FileAccess.Read, FileShare.Read, 65536,
            FileOptions.Asynchronous | FileOptions.SequentialScan);
        long expected = input.Length, total = 0;
        using var hash = IncrementalHash.CreateHash(HashAlgorithmName.SHA256);
        var buffer = new byte[65536]; int count;
        while ((count = await input.ReadAsync(buffer).ConfigureAwait(false)) != 0)
        {
            RequireCurrent(current);
            total = checked(total + count);
            if (total > expected) throw new IOException("تغير ملف النسخة أثناء نقله؛ لم يُعتمد الحفظ.");
            hash.AppendData(buffer, 0, count);
            await destination.WriteAsync(buffer.AsMemory(0, count)).ConfigureAwait(false);
        }
        RequireCurrent(current);
        if (total != expected) throw new IOException("لم يكتمل نقل ملف النسخة؛ لم يُعتمد الحفظ.");
        return (total, hash.GetHashAndReset());
    }

    private static async Task VerifyFile723Async(Stream saved, long expected, byte[] expectedSha, Func<bool>? current)
    {
        RequireCurrent(current);
        using var hash = IncrementalHash.CreateHash(HashAlgorithmName.SHA256);
        var buffer = new byte[65536]; long total = 0; int count;
        while ((count = await saved.ReadAsync(buffer).ConfigureAwait(false)) != 0)
        {
            RequireCurrent(current);
            total = checked(total + count);
            if (total > expected) throw new IOException("حجم النسخة المحفوظة لا يطابق ملف النقل.");
            hash.AppendData(buffer, 0, count);
        }
        RequireCurrent(current);
        if (total != expected || !CryptographicOperations.FixedTimeEquals(hash.GetHashAndReset(), expectedSha))
            throw new IOException("لم تتطابق النسخة بعد قراءتها من مكان الحفظ. بيانات المدرسة المحلية محفوظة.");
    }

    internal static async Task WriteAtomicFile723Async(string path, string source, Func<bool>? current = null)
    {
        RequireCurrent(current);
        if (string.Equals(Path.GetFullPath(path), Path.GetFullPath(source), OperatingSystem.IsWindows() ? StringComparison.OrdinalIgnoreCase : StringComparison.Ordinal))
            throw new IOException("مصدر النسخة ووجهتها يجب أن يكونا مختلفين.");
        var temporary = path + "." + Guid.NewGuid().ToString("N") + ".tmp";
        try
        {
            (long Bytes, byte[] Sha) expected;
            await using (var output = new FileStream(temporary, FileMode.CreateNew, FileAccess.Write, FileShare.None, 65536,
                FileOptions.Asynchronous | FileOptions.WriteThrough))
            {
                expected = await CopySource723Async(source, output, current).ConfigureAwait(false);
                await output.FlushAsync().ConfigureAwait(false); output.Flush(flushToDisk: true);
            }
            await using (var saved = new FileStream(temporary, FileMode.Open, FileAccess.Read, FileShare.Read, 65536,
                FileOptions.Asynchronous | FileOptions.SequentialScan))
                await VerifyFile723Async(saved, expected.Bytes, expected.Sha, current).ConfigureAwait(false);
            RequireCurrent(current);
            File.Move(temporary, path, overwrite: true);
        }
        finally { if (File.Exists(temporary)) File.Delete(temporary); }
    }

    internal static async Task WriteProviderFile723Async(Func<Stream> openWrite, Func<Stream> openRead,
        string source, Func<bool>? current = null)
    {
        RequireCurrent(current);
        (long Bytes, byte[] Sha) expected;
        await using (var output = openWrite())
        {
            expected = await CopySource723Async(source, output, current).ConfigureAwait(false);
            await output.FlushAsync().ConfigureAwait(false);
        }
        await using var saved = openRead();
        await VerifyFile723Async(saved, expected.Bytes, expected.Sha, current).ConfigureAwait(false);
    }
}
