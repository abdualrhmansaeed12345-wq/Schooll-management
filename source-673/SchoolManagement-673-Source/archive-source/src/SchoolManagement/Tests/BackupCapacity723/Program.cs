using System.Buffers.Binary;
using System.Diagnostics;
using System.IO.Compression;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using SchoolManagement.Mobile;

const int MiB = 1024 * 1024;
const long GiB = 1024L * MiB;
var large = args.Contains("--five-gib", StringComparer.Ordinal);
if (args.Any(value => value != "--five-gib")) throw new ArgumentException("Supported option: --five-gib");
var passed = 0;

void Check(bool ok, string message)
{
    if (!ok) throw new InvalidOperationException(message);
    passed++;
}

void Rejected(Action action, string message)
{
    try { action(); }
    catch (Exception error) when (error is InvalidDataException or CryptographicException or EndOfStreamException or ArgumentOutOfRangeException)
    { passed++; return; }
    throw new InvalidOperationException(message);
}

byte[] Encode(byte[] bytes)
{
    using var source = new MemoryStream(bytes, writable: false);
    using var encoded = new MemoryStream();
    BackupCodec.EncodeTo723(source, encoded, bytes.LongLength, BackupCodec.MaximumStreamBytes723);
    return encoded.ToArray();
}

byte[] Decode(byte[] bytes, long maximum, bool nonSeekable = false)
{
    using var source = new MemoryStream(bytes, writable: false);
    using var sequential = new ShortReadStream(source);
    using var plain = new MemoryStream();
    var length = BackupCodec.DecodeToStream723(nonSeekable ? sequential : source, plain, maximum);
    Check(length == plain.Length, "The decoder returned an incorrect exact byte count.");
    return plain.ToArray();
}

// Both sides of the transport remain compatible with the established format.
var existingPlain = new byte[9 * MiB + 71];
new Random(723).NextBytes(existingPlain);
var candidateEncoded = Encode(existingPlain);
using (var encoded = new MemoryStream(candidateEncoded, writable: false))
    Check(BackupCodec.DecodeStream411(encoded, existingPlain.Length).AsSpan().SequenceEqual(existingPlain), "The established decoder rejected the streaming encoder.");
var existingEncoded = BackupCodec.Encode(existingPlain);
Check(Decode(existingEncoded, existingPlain.Length, true).AsSpan().SequenceEqual(existingPlain), "The streaming decoder rejected an established chunked archive.");
Check(candidateEncoded.LongLength == BackupCodec.EncodedLength723(existingPlain.LongLength), "The exact frame overhead was incorrect.");
Check(Decode(Encode(Array.Empty<byte>()), 0, true).Length == 0, "The authenticated empty stream failed.");

// Streaming callers and packet/file streams can return fewer bytes than asked.
var body = new byte[2 * MiB + 103];
new Random(724).NextBytes(body);
byte[] good;
using (var source = new MemoryStream(body, writable: false))
using (var shortReads = new ShortReadStream(source))
using (var encoded = new MemoryStream())
{
    BackupCodec.EncodeTo723(shortReads, encoded, body.LongLength, body.LongLength);
    good = encoded.ToArray();
}
Check(Decode(good, body.LongLength, true).AsSpan().SequenceEqual(body), "Short sequential reads changed payload bytes.");

void Corrupt(int position, string label)
{
    var changed = (byte[])good.Clone(); changed[position] ^= 0x80;
    Rejected(() => Decode(changed, body.LongLength, true), label);
}
Corrupt(8, "Changed archive context was accepted.");
Corrupt(44 + 4 + 73, "Changed frame body was accepted.");
Corrupt(good.Length - 1, "Changed authenticated EOF was accepted.");
var wrongCount = (byte[])good.Clone();
BinaryPrimitives.WriteInt32LittleEndian(wrongCount.AsSpan(44), MiB - 1);
Rejected(() => Decode(wrongCount, body.LongLength, true), "A changed frame length was accepted.");
Rejected(() => Decode(good[..^20], body.LongLength, true), "An archive without authenticated EOF was accepted.");
Rejected(() => Decode(good[..^7], body.LongLength, true), "A truncated final tag was accepted.");
Rejected(() => Decode(good.Concat(new byte[] { 1 }).ToArray(), body.LongLength, true), "Data following authenticated EOF was accepted.");
Rejected(() => Decode(good, body.LongLength - 1, true), "A declared school larger than the caller budget was accepted.");

const int frameSize = MiB + 20;
var reordered = (byte[])good.Clone();
good.AsSpan(44, frameSize).CopyTo(reordered.AsSpan(44 + frameSize));
good.AsSpan(44 + frameSize, frameSize).CopyTo(reordered.AsSpan(44));
Rejected(() => Decode(reordered, body.LongLength, true), "Reordered frames were accepted.");
var repeated = (byte[])good.Clone();
good.AsSpan(44, frameSize).CopyTo(repeated.AsSpan(44 + frameSize));
Rejected(() => Decode(repeated, body.LongLength, true), "A replayed frame was accepted.");

using (var source = new MemoryStream(body, writable: false))
using (var nonSeekable = new ShortReadStream(source))
using (var output = new MemoryStream())
    Rejected(() => BackupCodec.EncodeTo723(nonSeekable, output, body.LongLength - 1, body.LongLength), "Trailing plaintext was ignored.");
using (var source = new MemoryStream(body, writable: false))
using (var nonSeekable = new ShortReadStream(source))
using (var output = new MemoryStream())
    Rejected(() => BackupCodec.EncodeTo723(nonSeekable, output, body.LongLength + 1, body.LongLength + 1), "Early plaintext EOF was ignored.");

using (var cancellation = new CancellationTokenSource())
using (var source = new MemoryStream(body, writable: false))
using (var destination = new MemoryStream())
{
    cancellation.Cancel();
    try { BackupCodec.EncodeTo723(source, destination, body.LongLength, body.LongLength, cancellation.Token); throw new Exception("Pre-cancelled encode was accepted."); }
    catch (OperationCanceledException) { Check(destination.Length == 0, "Cancelled encode wrote output before checking cancellation."); }
}
using (var cancellation = new CancellationTokenSource())
using (var source = new MemoryStream(good, writable: false))
using (var destination = new CancellingWriteStream(cancellation))
{
    try { BackupCodec.DecodeToStream723(source, destination, body.LongLength, cancellation.Token); throw new Exception("Cancelled decode continued to success."); }
    catch (OperationCanceledException) { Check(destination.BytesWritten <= 64 * 1024, "Cancelled decode kept writing subsequent blocks."); }
}

using (var source = new MemoryStream(good, writable: false))
using (var nonSeekable = new ShortReadStream(source))
using (var destination = new MemoryStream())
{
    await BackupCodec.CopyEncodedToStream723(nonSeekable, destination, body.LongLength);
    Check(destination.ToArray().AsSpan().SequenceEqual(good), "Staged archive copy changed bytes.");
}
using (var source = new MemoryStream(good, writable: false))
using (var nonSeekable = new ShortReadStream(source))
using (var destination = new MemoryStream())
{
    try { await BackupCodec.CopyEncodedToStream723(nonSeekable, destination, 1); throw new Exception("Archive copy exceeded its byte budget."); }
    catch (InvalidDataException) { Check(destination.Length <= BackupCodec.EncodedLength723(1), "Archive bytes were written beyond the limit."); }
}
Rejected(() => BackupCodec.EncodedLength723(long.MaxValue), "Length arithmetic admitted an overflowing size.");
Rejected(() => BackupCodec.EncodedLength723(5 * GiB + 1), "The on-disk limit was exceeded.");
Check(BackupCodec.EncodedLength723(5 * GiB) > uint.MaxValue, "The encoded length was narrowed to 32 bits.");
using (var zipped = new MemoryStream())
{
    using (var gzip = new GZipStream(zipped, CompressionLevel.Fastest, leaveOpen: true)) gzip.Write(body);
    using var plain = new MemoryStream();
    Check(SchoolNativeSaveCodec335.DecodeGzipTo723(zipped, plain, body.Length) == body.Length && plain.ToArray().AsSpan().SequenceEqual(body), "Bounded gzip changed a legacy transport body.");
    using var rejected = new MemoryStream();
    Rejected(() => SchoolNativeSaveCodec335.DecodeGzipTo723(zipped, rejected, body.Length - 1), "Gzip expanded beyond the caller budget.");
    Check(rejected.Length == 0, "A known oversized gzip was written before rejection.");
    var forged = zipped.ToArray(); BinaryPrimitives.WriteUInt32LittleEndian(forged.AsSpan(forged.Length - 4), 1);
    using var wrong = new MemoryStream(forged); using var held = new MemoryStream();
    Rejected(() => SchoolNativeSaveCodec335.DecodeGzipTo723(wrong, held, MiB), "A forged small ISIZE bypassed the actual byte budget.");
    Check(held.Length <= MiB, "Gzip wrote bytes beyond the caller's limit.");
}
Check(SchoolNativeSaveCodec335.LogicalLimit720 == 512L * MiB, "Disk transport development changed the application hydration limit.");
var committedLazy723 = Encoding.UTF8.GetBytes("{\"settings\":{\"schoolCode\":\"SCH-BACKUPAB\"}}");
Check(SchoolNativeSaveCodec335.BackupBytes403("LAZY723:untrusted-compact-transport", 4096,
    () => committedLazy723).AsSpan().SequenceEqual(committedLazy723),
    "A compact save packet was treated as a complete portable backup.");
var exportDirectory = Path.Combine(Path.GetTempPath(), "school-export723-" + Guid.NewGuid().ToString("N"));
Directory.CreateDirectory(exportDirectory);
try
{
    string stagedPath;
    using (var staged = BackupCodec.StageEncoded723(body, exportDirectory, body.LongLength))
    {
        stagedPath = staged.Path;
        var destination = Path.Combine(exportDirectory, "School_Backup.smedb");
        await File.WriteAllTextAsync(destination, "previous-backup-must-survive-failure");
        int currentCalls = 0;
        try { await VerifiedDocumentWrite461.WriteAtomicFile723Async(destination, staged.Path, () => ++currentCalls < 5); throw new Exception("Stale export was published."); }
        catch (InvalidOperationException) { Check(await File.ReadAllTextAsync(destination) == "previous-backup-must-survive-failure", "Failed atomic export replaced the previous backup."); }
        Check(!Directory.EnumerateFiles(exportDirectory, "School_Backup.smedb.*.tmp").Any(), "Failed export left an unowned partial file.");
        await VerifiedDocumentWrite461.WriteAtomicFile723Async(destination, staged.Path, () => true);
        using (var written = File.OpenRead(destination))
            Check(BackupCodec.DecodeStream411(written, body.LongLength).AsSpan().SequenceEqual(body), "The stream-written destination could not be independently restored.");
        var provider = Path.Combine(exportDirectory, "provider-copy.smedb");
        await VerifiedDocumentWrite461.WriteProviderFile723Async(() => File.Create(provider), () => File.OpenRead(provider), staged.Path, () => true);
        using (var written = File.OpenRead(provider))
            Check(BackupCodec.DecodeStream411(written, body.LongLength).AsSpan().SequenceEqual(body), "Provider file output changed plaintext.");
        try
        {
            await VerifiedDocumentWrite461.WriteProviderFile723Async(() => File.Create(provider), () =>
            {
                using (var corrupt = new FileStream(provider, FileMode.Open, FileAccess.ReadWrite, FileShare.None)) { corrupt.Position = 50; var value = corrupt.ReadByte(); corrupt.Position = 50; corrupt.WriteByte((byte)(value ^ 0x80)); }
                return File.OpenRead(provider);
            }, staged.Path, () => true);
            throw new Exception("A provider returning corrupted saved bytes was reported as verified.");
        }
        catch (IOException) { passed++; }
    }
    Check(!File.Exists(stagedPath), "Disposed export staging file remained on disk.");
}
finally { Directory.Delete(exportDirectory, recursive: true); }
Console.WriteLine(JsonSerializer.Serialize(new { suite = "backup-transport723", passed, oldFormatCompatibility = true, boundary = "transport only; school import/startup/sync not proven" }));

if (large)
{
    const long size = 5 * GiB;
    var parent = Path.GetTempPath();
    var drive = new DriveInfo(Path.GetPathRoot(Path.GetFullPath(parent))!);
    if (drive.AvailableFreeSpace < 14 * GiB) throw new IOException("The real 5-GiB test requires at least 14 GiB of free temporary disk space.");
    var directory = Path.Combine(parent, "school-backup-capacity723-" + Guid.NewGuid().ToString("N"));
    Directory.CreateDirectory(directory);
    var clock = Stopwatch.StartNew();
    try
    {
        var archive = Path.Combine(directory, "synthetic.smedb");
        var recovered = Path.Combine(directory, "recovered.bin");
        string expected;
        using (var source = new GeneratedStream(size))
        using (var encoded = new FileStream(archive, FileMode.CreateNew, FileAccess.Write, FileShare.None, 64 * 1024, FileOptions.SequentialScan))
        {
            BackupCodec.EncodeTo723(source, encoded, size, size);
            encoded.Flush(flushToDisk: true);
            expected = source.FinishHash();
        }
        Check(new FileInfo(archive).Length == BackupCodec.EncodedLength723(size), "The actual encoded file length was truncated.");
        using (var encoded = new FileStream(archive, FileMode.Open, FileAccess.Read, FileShare.Read, 64 * 1024, FileOptions.SequentialScan))
        using (var restored = new FileStream(recovered, FileMode.CreateNew, FileAccess.Write, FileShare.None, 64 * 1024, FileOptions.SequentialScan))
        {
            Check(BackupCodec.DecodeToStream723(encoded, restored, size) == size, "The actual decoded byte count was truncated.");
            restored.Flush(flushToDisk: true);
        }
        Check(new FileInfo(recovered).Length == size, "The actual recovered file was smaller than 5 GiB.");
        string actual;
        using (var reopened = new FileStream(recovered, FileMode.Open, FileAccess.Read, FileShare.Read, 64 * 1024, FileOptions.SequentialScan))
            actual = Convert.ToHexString(SHA256.HashData(reopened));
        Check(expected == actual, "The reopened 5-GiB payload SHA-256 did not match the generated plaintext.");
        using var process = Process.GetCurrentProcess();
        process.Refresh();
        var peak = process.PeakWorkingSet64;
        Check(peak < 512L * MiB, "Transport peak working set exceeded 512 MiB; investigate a whole-payload allocation.");
        Console.WriteLine(JsonSerializer.Serialize(new { suite = "backup-transport723-five-gib", plainBytes = size,
            encodedBytes = new FileInfo(archive).Length, sha256 = actual, peakWorkingSetBytes = peak,
            elapsedSeconds = clock.Elapsed.TotalSeconds, realFiles = true, sparseFiles = false,
            proof = "SMEDB406 transport, authentication, 64-bit lengths and reopened file integrity; not a school UI/restore/sync proof" }));
    }
    finally
    {
        // This exact disposable directory contains synthetic bytes only.
        Directory.Delete(directory, recursive: true);
    }
}

sealed class ShortReadStream(Stream source) : Stream
{
    public override int Read(Span<byte> buffer) => source.Read(buffer[..Math.Min(buffer.Length, 7919)]);
    public override int Read(byte[] buffer, int offset, int count) => Read(buffer.AsSpan(offset, count));
    public override bool CanRead => true;
    public override bool CanSeek => false;
    public override bool CanWrite => false;
    public override long Length => throw new NotSupportedException();
    public override long Position { get => throw new NotSupportedException(); set => throw new NotSupportedException(); }
    public override void Flush() => throw new NotSupportedException();
    public override long Seek(long offset, SeekOrigin origin) => throw new NotSupportedException();
    public override void SetLength(long length) => throw new NotSupportedException();
    public override void Write(byte[] buffer, int offset, int count) => throw new NotSupportedException();
}

sealed class CancellingWriteStream(CancellationTokenSource cancellation) : Stream
{
    internal long BytesWritten { get; private set; }
    public override void Write(byte[] buffer, int offset, int count) { BytesWritten += count; cancellation.Cancel(); }
    public override bool CanRead => false;
    public override bool CanSeek => false;
    public override bool CanWrite => true;
    public override long Length => BytesWritten;
    public override long Position { get => BytesWritten; set => throw new NotSupportedException(); }
    public override void Flush() { }
    public override int Read(byte[] buffer, int offset, int count) => throw new NotSupportedException();
    public override long Seek(long offset, SeekOrigin origin) => throw new NotSupportedException();
    public override void SetLength(long value) => throw new NotSupportedException();
}

sealed class GeneratedStream(long length) : Stream
{
    private readonly Random random = new(7230512);
    private readonly IncrementalHash digest = IncrementalHash.CreateHash(HashAlgorithmName.SHA256);
    private long position;
    internal string FinishHash()
    {
        if (position != length) throw new InvalidOperationException("The synthetic source was not fully consumed.");
        return Convert.ToHexString(digest.GetHashAndReset());
    }
    public override int Read(Span<byte> buffer)
    {
        int count = (int)Math.Min(buffer.Length, length - position);
        if (count == 0) return 0;
        var part = buffer[..count]; random.NextBytes(part); digest.AppendData(part); position += count;
        return count;
    }
    public override int Read(byte[] buffer, int offset, int count) => Read(buffer.AsSpan(offset, count));
    public override bool CanRead => true;
    public override bool CanSeek => false;
    public override bool CanWrite => false;
    public override long Length => throw new NotSupportedException();
    public override long Position { get => position; set => throw new NotSupportedException(); }
    public override void Flush() => throw new NotSupportedException();
    public override long Seek(long offset, SeekOrigin origin) => throw new NotSupportedException();
    public override void SetLength(long length) => throw new NotSupportedException();
    public override void Write(byte[] buffer, int offset, int count) => throw new NotSupportedException();
    protected override void Dispose(bool disposing) { if (disposing) digest.Dispose(); base.Dispose(disposing); }
}
