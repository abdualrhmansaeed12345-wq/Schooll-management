using System;
using System.IO;
using System.Threading;
using System.Threading.Tasks;

namespace SchoolManagement.Mobile;

// The selected source and the persisted attachment have different limits.
// Only recognized images may exceed the persisted limit before JS downsizes them.
internal static class AttachmentReadPolicy326
{
    internal const int MaximumImageSourceBytes = 32 * 1024 * 1024;
    internal static bool IsImage(ReadOnlySpan<byte> bytes)
    {
        if (bytes.Length >= 3 && bytes[0] == 255 && bytes[1] == 216 && bytes[2] == 255) return true;
        if (bytes.Length >= 8 && bytes[0] == 137 && bytes[1] == 80 && bytes[2] == 78 && bytes[3] == 71 && bytes[4] == 13 && bytes[5] == 10 && bytes[6] == 26 && bytes[7] == 10) return true;
        return bytes.Length >= 12 && bytes[0] == 82 && bytes[1] == 73 && bytes[2] == 70 && bytes[3] == 70 && bytes[8] == 87 && bytes[9] == 69 && bytes[10] == 66 && bytes[11] == 80;
    }
    internal static async Task<byte[]> ReadAsync(Stream input, int maximum, bool compressImages, CancellationToken cancellationToken = default)
    {
        maximum = Math.Clamp(maximum, 256 * 1024, 10 * 1024 * 1024);
        using var output = new MemoryStream(Math.Min(maximum, 1024 * 1024));
        var buffer = new byte[65536];
        var prefix = new byte[12];
        var prefixLength = 0;
        while (true)
        {
            var read = await input.ReadAsync(buffer.AsMemory(), cancellationToken).AsTask().WaitAsync(cancellationToken).ConfigureAwait(false);
            if (read == 0) break;
            var take = Math.Min(read, prefix.Length - prefixLength);
            if (take > 0) { buffer.AsSpan(0, take).CopyTo(prefix.AsSpan(prefixLength)); prefixLength += take; }
            var limit = compressImages && IsImage(prefix.AsSpan(0, prefixLength)) ? MaximumImageSourceBytes : maximum;
            if (output.Length + read > limit)
                throw new InvalidDataException(limit == MaximumImageSourceBytes
                    ? "الصورة المصدر أكبر من 32 ميجابايت؛ اختر نسخة أصغر قبل تجهيزها."
                    : "حجم المستند يتجاوز الحد المحدد في إعداد المدرسة. اختر نسخة أصغر.");
            await output.WriteAsync(buffer.AsMemory(0, read), cancellationToken).ConfigureAwait(false);
        }
        if (output.Length == 0) throw new InvalidDataException("الملف المختار فارغ.");
        return output.ToArray();
    }
}
