using System;
using System.Buffers;
using System.IO;
using System.Net.Http;
using System.Text;
using System.Threading;
using System.Threading.Tasks;

namespace SchoolManagement.Mobile;

// Count decompressed response bytes before creating the JSON string or WebView Base64 copy.
internal static class SyncResponseBody412
{
    internal sealed class TooLargeException : IOException
    {
        internal TooLargeException() : base("استجابة الخادم أكبر من حد هذا الجهاز. يلزم تنزيل بالسجلات والصفحات؛ بياناتك المحلية وإقراراتك لم تتغير.") { }
    }
    internal static long Limit(string action, long snapshotMaximum)
    {
        if (snapshotMaximum < 1) throw new ArgumentOutOfRangeException(nameof(snapshotMaximum));
        return action switch
        {
            "health" => 65536,
            "ping" or "account_route" or "security_settings" or "sync_push" or "sync_status" or "change_password" => Math.Min(snapshotMaximum, 8L * 1024 * 1024),
            "admin_bootstrap_page" => Math.Min(snapshotMaximum, 8L * 1024 * 1024),
            _ => snapshotMaximum
        };
    }
    internal static async Task<string> ReadAsync(HttpContent content, long maximum, CancellationToken token)
    {
        if (maximum < 1 || maximum > int.MaxValue) throw new ArgumentOutOfRangeException(nameof(maximum));
        token.ThrowIfCancellationRequested();
        if (content.Headers.ContentLength is long declared && declared > maximum) throw new TooLargeException();
        await using var input = await content.ReadAsStreamAsync(token).ConfigureAwait(false);
        using var output = new MemoryStream();
        var buffer = ArrayPool<byte>.Shared.Rent(64 * 1024);
        try
        {
            while (true)
            {
                var count = await input.ReadAsync(buffer.AsMemory(0, 64 * 1024), token).ConfigureAwait(false);
                if (count == 0) break;
                if (output.Length + count > maximum) throw new TooLargeException();
                output.Write(buffer, 0, count);
            }
            token.ThrowIfCancellationRequested();
            return new UTF8Encoding(false, true).GetString(output.GetBuffer(), 0, checked((int)output.Length));
        }
        finally { ArrayPool<byte>.Shared.Return(buffer, clearArray: true); }
    }
}
