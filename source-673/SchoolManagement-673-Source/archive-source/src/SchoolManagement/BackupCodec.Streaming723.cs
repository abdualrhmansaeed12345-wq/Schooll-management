using System;
using System.Buffers.Binary;
using System.IO;
using System.Security.Cryptography;
using System.Threading;
using System.Threading.Tasks;

namespace SchoolManagement.Mobile;

internal static partial class BackupCodec
{
    // This is a disk transport limit. It does not authorize a five-GiB WebView
    // snapshot or raise any existing managed-memory or workspace import limit.
    internal const long MaximumStreamBytes723 = 5L * 1024 * 1024 * 1024;

    internal static long EncodedLength723(long plainLength)
    {
        CheckStreamLimit723(plainLength);
        var frames = checked((plainLength + ChunkBytes - 1) / ChunkBytes + 1);
        return checked(HeaderBytes + plainLength + frames * 20);
    }

    private static void CheckStreamLimit723(long maximum)
    {
        if (maximum < 0 || maximum > MaximumStreamBytes723)
            throw new ArgumentOutOfRangeException(nameof(maximum));
    }

    internal sealed class StagedEncoded723(string path) : IDisposable
    {
        internal string Path { get; } = path;
        public void Dispose() { if (File.Exists(Path)) File.Delete(Path); }
    }

    // Existing portable export callers already own a validated, bounded plain
    // snapshot. Avoid allocating a second school-sized encrypted byte array.
    internal static StagedEncoded723 StageEncoded723(byte[] plain, string directory, long maximum)
    {
        ArgumentNullException.ThrowIfNull(plain);
        using var input = new MemoryStream(plain, writable: false);
        return StageEncoded723(input, plain.LongLength, directory, maximum);
    }

    internal static StagedEncoded723 StageEncoded723(Stream input, long length, string directory, long maximum)
    {
        CheckStreamLimit723(maximum);
        Directory.CreateDirectory(directory);
        var path = System.IO.Path.Combine(directory, "portable-backup723-" + Guid.NewGuid().ToString("N") + ".tmp");
        try
        {
            var options = new FileStreamOptions { Mode = FileMode.CreateNew, Access = FileAccess.Write,
                Share = FileShare.None, BufferSize = 65536, Options = FileOptions.WriteThrough };
            if (!OperatingSystem.IsWindows()) options.UnixCreateMode = UnixFileMode.UserRead | UnixFileMode.UserWrite;
            using (var output = new FileStream(path, options))
            {
                EncodeTo723(input, output, length, maximum);
                output.Flush(flushToDisk: true);
            }
            return new(path);
        }
        catch { if (File.Exists(path)) File.Delete(path); throw; }
    }

    // Writes the existing SMEDB406 wire format one authenticated MiB at a time.
    // The caller owns a private candidate file and may publish it only after this
    // method returns. Cancellation, early EOF and trailing plaintext all fail.
    internal static void EncodeTo723(Stream input, Stream destination, long plainLength,
        long maximum, CancellationToken cancellation = default)
    {
        ArgumentNullException.ThrowIfNull(input);
        ArgumentNullException.ThrowIfNull(destination);
        CheckStreamLimit723(maximum);
        if (plainLength < 0 || plainLength > maximum)
            throw new InvalidDataException("حجم النسخة يتجاوز حد النقل إلى القرص؛ لم تُعتمد نسخة جزئية.");
        if (ReferenceEquals(input, destination)) throw new ArgumentException("Backup source and destination must differ.");
        if (!input.CanRead || !destination.CanWrite) throw new ArgumentException("Backup streams are not readable/writable.");
        cancellation.ThrowIfCancellationRequested();
        if (input.CanSeek && input.Length - input.Position != plainLength)
            throw new InvalidDataException("تغير طول مصدر النسخة قبل بدء التشفير.");

        var header = new byte[HeaderBytes];
        "SMEDB406"u8.CopyTo(header);
        RandomNumberGenerator.Fill(header.AsSpan(8, 24));
        BinaryPrimitives.WriteInt32LittleEndian(header.AsSpan(32), ChunkBytes);
        BinaryPrimitives.WriteInt64LittleEndian(header.AsSpan(36), plainLength);
        var key = FrameKey(header);
        var plain = new byte[ChunkBytes];
        var cipher = new byte[ChunkBytes];
        try
        {
            using var aes = new AesGcm(key, 16);
            Span<byte> nonce = stackalloc byte[12], aad = stackalloc byte[HeaderBytes + 8];
            Span<byte> count = stackalloc byte[4], tag = stackalloc byte[16];
            destination.Write(header);
            long offset = 0;
            int index = 0;
            while (true)
            {
                cancellation.ThrowIfCancellationRequested();
                int length = (int)Math.Min(ChunkBytes, plainLength - offset);
                if (length != 0) input.ReadExactly(plain.AsSpan(0, length));
                else if (input.ReadByte() != -1)
                    throw new InvalidDataException("تغير طول مصدر النسخة أثناء التشفير؛ لم تُعتمد النسخة.");
                FrameContext(header, index++, length, nonce, aad);
                aes.Encrypt(nonce, plain.AsSpan(0, length), cipher.AsSpan(0, length), tag, aad);
                BinaryPrimitives.WriteInt32LittleEndian(count, length);
                destination.Write(count);
                destination.Write(cipher.AsSpan(0, length));
                destination.Write(tag);
                offset = checked(offset + length);
                if (length == 0) return; // The authenticated EOF is mandatory.
            }
        }
        finally
        {
            CryptographicOperations.ZeroMemory(key);
            CryptographicOperations.ZeroMemory(plain);
            CryptographicOperations.ZeroMemory(cipher);
        }
    }

    // Each decoded frame is authenticated before writing. The final frame and
    // exact total must also pass before a caller commits the candidate output.
    // Historical single-tag SMEDB133 files keep their bounded legacy decoder;
    // silently buffering them here would defeat this method's memory contract.
    internal static long DecodeToStream723(Stream input, Stream destination, long maximum,
        CancellationToken cancellation = default)
    {
        ArgumentNullException.ThrowIfNull(input);
        ArgumentNullException.ThrowIfNull(destination);
        CheckStreamLimit723(maximum);
        if (ReferenceEquals(input, destination)) throw new ArgumentException("Backup source and destination must differ.");
        if (!input.CanRead || !destination.CanWrite) throw new ArgumentException("Backup streams are not readable/writable.");
        cancellation.ThrowIfCancellationRequested();
        var header = new byte[HeaderBytes];
        input.ReadExactly(header.AsSpan(0, 8));
        if (!header.AsSpan(0, 8).SequenceEqual("SMEDB406"u8))
            throw new InvalidDataException("صيغة النسخة ليست مقسمة؛ يلزم مسار الاستعادة القديم ضمن حد الذاكرة الآمن.");
        using var framed = new FrameStream676(input, header, maximum);
        var buffer = new byte[64 * 1024];
        long written = 0;
        try
        {
            while (true)
            {
                cancellation.ThrowIfCancellationRequested();
                int count = framed.Read(buffer);
                if (count == 0) break;
                written = checked(written + count);
                if (written > maximum) throw new InvalidDataException("تجاوزت النسخة حد النقل الآمن إلى القرص.");
                destination.Write(buffer, 0, count);
            }
            if (written != framed.Length) throw new InvalidDataException("لم يكتمل نقل النسخة إلى القرص.");
            return written;
        }
        finally { CryptographicOperations.ZeroMemory(buffer); }
    }

    // Copying an archive does not authenticate it. A consumer must still decode
    // all frames, including EOF, before accepting the staged file as a backup.
    internal static async Task CopyEncodedToStream723(Stream input, Stream destination,
        long maximumPlainBytes, CancellationToken cancellation = default)
    {
        ArgumentNullException.ThrowIfNull(input);
        ArgumentNullException.ThrowIfNull(destination);
        var maximum = EncodedLength723(maximumPlainBytes);
        if (ReferenceEquals(input, destination)) throw new ArgumentException("Backup source and destination must differ.");
        if (!input.CanRead || !destination.CanWrite) throw new ArgumentException("Backup streams are not readable/writable.");
        cancellation.ThrowIfCancellationRequested();
        if (input.CanSeek && input.Length - input.Position > maximum)
            throw new InvalidDataException("حجم ملف النسخة يتجاوز حد النقل الآمن إلى القرص.");
        var buffer = new byte[64 * 1024];
        long copied = 0;
        try
        {
            while (true)
            {
                int count = await input.ReadAsync(buffer.AsMemory(), cancellation).ConfigureAwait(false);
                if (count == 0) return;
                copied = checked(copied + count);
                if (copied > maximum) throw new InvalidDataException("حجم ملف النسخة يتجاوز حد النقل الآمن إلى القرص.");
                await destination.WriteAsync(buffer.AsMemory(0, count), cancellation).ConfigureAwait(false);
            }
        }
        finally { CryptographicOperations.ZeroMemory(buffer); }
    }
}
