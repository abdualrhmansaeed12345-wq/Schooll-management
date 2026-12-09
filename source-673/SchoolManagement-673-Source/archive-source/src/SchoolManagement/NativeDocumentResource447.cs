using System;
using System.IO;
using System.IO.Compression;
using System.Text;
using System.Threading.Tasks;

namespace SchoolManagement.Mobile;

// Exact in-memory document bytes for the local WebView response. Compression
// changes retention only; each initial load/reload receives the original bytes.
internal sealed class NativeDocumentResource447
{
    private readonly object _gate = new();
    private byte[]? _raw;
    private byte[]? _compressed;
    private int _compressedLength;
    private Task? _compaction;
    internal long OriginalBytes { get; }
    internal long RetainedBytes { get { lock (_gate) return _raw?.LongLength ?? _compressed?.LongLength ?? 0; } }
    internal bool IsCompressed { get { lock (_gate) return _compressed is not null; } }

    internal NativeDocumentResource447(string html)
    {
        ArgumentNullException.ThrowIfNull(html);
        _raw = Encoding.UTF8.GetBytes(html);
        OriginalBytes = _raw.LongLength;
    }

    internal void CopyTo(Stream output)
    {
        ArgumentNullException.ThrowIfNull(output);
        byte[] bytes; int length; bool compressed;
        lock (_gate)
        {
            compressed = _compressed is not null;
            bytes = _compressed ?? _raw!;
            length = compressed ? _compressedLength : bytes.Length;
        }
        // A concurrent compaction can release the field, never the immutable
        // buffer held by this active response. The destination belongs to WebView.
        using var input = new MemoryStream(bytes, 0, length, writable: false);
        if (compressed) { using var gzip = new GZipStream(input, CompressionMode.Decompress); gzip.CopyTo(output); }
        else input.CopyTo(output);
    }

    internal Task CompactAsync()
    {
        lock (_gate) return _compaction ??= Task.Run(Compact);
    }

    private void Compact()
    {
        byte[] raw;
        lock (_gate) raw = _raw!;
        using var output = new MemoryStream();
        using (var gzip = new GZipStream(output, CompressionLevel.Fastest, leaveOpen: true)) gzip.Write(raw);
        if (output.Length >= raw.LongLength) return;
        // Transfer the one compression buffer; ToArray would retain another
        // complete compressed copy during a large school's navigation cleanup.
        var compressed = output.GetBuffer();
        if (compressed.LongLength >= raw.LongLength) return;
        lock (_gate)
        {
            _compressed = compressed;
            _compressedLength = checked((int)output.Length);
            _raw = null;
        }
    }
}
