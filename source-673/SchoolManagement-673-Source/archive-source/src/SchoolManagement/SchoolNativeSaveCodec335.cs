using System;
using System.IO;
using System.IO.Compression;

namespace SchoolManagement.Mobile;

// WebView-to-disk transport only. The decoded JSON and server wire format remain exact.
internal static class SchoolNativeSaveCodec335
{
    internal const long LogicalLimit720 = 512L * 1024 * 1024;
    // Only the authenticated, file-mapped Android import path may use this
    // larger address space. General in-memory reads and UI budgets stay intact.
    internal const long MaximumMappedImport723 = 1536L * 1024 * 1024;
    internal static long MappedImportBudget723(bool android,bool process64)
        => android&&process64?MaximumMappedImport723:LogicalLimit720;


    // The heap allowance determines when to stage on disk. The authenticated archive
    // and the on-disk SQLite workspace have their own bounded logical limit.
    // No unlimited
    // decompression or automatic deletion. Only high-memory 64-bit Android
    // processes qualify; older/unknown devices retain the prior ceiling.
    internal static long SnapshotBudget594(bool android, bool process64, int heapMiB, long physicalBytes, bool lowRam)
    {
        const long MiB = 1024L * 1024;
        if (!android) return 512 * MiB;
        if (!process64 || lowRam) return 96 * MiB;
        if (heapMiB >= 768 && physicalBytes >= 8L * 1024 * MiB) return 192 * MiB;
        if (heapMiB >= 384 && physicalBytes >= 4L * 1024 * MiB) return 128 * MiB;
        return 96 * MiB;
    }
    // A partial transport packet is not a portable database backup. Read the
    // committed snapshot only for that case; full GZ335 packets use the codec.
    internal static byte[] BackupBytes403(string payload, long maximumBytes, Func<byte[]?> readCommitted)
    {
        if (!payload.StartsWith("PARTS403:", StringComparison.Ordinal) &&
            !payload.StartsWith("LAZY723:", StringComparison.Ordinal)) return Decode(payload, maximumBytes);
        var bytes = readCommitted() ?? throw new InvalidDataException("لا توجد نسخة محلية مكتملة للنسخ الاحتياطي.");
        if (bytes.LongLength == 0 || bytes.LongLength > maximumBytes) throw new InvalidDataException("بيانات النسخ الاحتياطي تتجاوز حد الحجم المسموح.");
        return bytes;
    }
    internal static bool Stage720(string payload, long heapBudget)
    {
        if (payload.Length > heapBudget / 4) return true;
        if (!payload.StartsWith("GZ335:",StringComparison.Ordinal) || payload.Length < 18) return false;
        Span<byte> tail=stackalloc byte[9];
        if(!Convert.TryFromBase64Chars(payload.AsSpan(payload.Length-12),tail,out var count) || count<4) return true;
        return System.Buffers.Binary.BinaryPrimitives.ReadUInt32LittleEndian(tail.Slice(count-4,4)) > heapBudget/3;
    }
    internal static void DecodeTo720(string payload, string directory, Stream output, long maximum)
    {
        var gzip=payload.StartsWith("GZ335:",StringComparison.Ordinal);
        var path=Path.Combine(directory,"transport-"+Guid.NewGuid().ToString("N")+".tmp");
        var options=new FileStreamOptions {Mode=FileMode.CreateNew,Access=FileAccess.ReadWrite,Share=FileShare.Delete,Options=FileOptions.DeleteOnClose};
        if(!OperatingSystem.IsWindows())options.UnixCreateMode=UnixFileMode.UserRead|UnixFileMode.UserWrite;
        using var encoded=new FileStream(path,options);
        if(!OperatingSystem.IsWindows())File.Delete(path);
        var chars=new char[65536];var decoded=new byte[49152];int filled=0;bool end=false;
        void Flush(int n)
        {
            if(n==0)return;
            if(end || !Convert.TryFromBase64Chars(chars.AsSpan(0,n),decoded,out var used))throw new InvalidDataException("نقل الحفظ غير صالح.");
            end=chars[n-1]=='=';
            if(encoded.Position+used>maximum+1024*1024)throw new InvalidDataException("حجم نقل الحفظ يتجاوز الحد الآمن.");
            encoded.Write(decoded,0,used);
        }
        for(var i=gzip?6:0;i<payload.Length;i++)
        {
            if(char.IsWhiteSpace(payload[i]))continue;
            chars[filled++]=payload[i];if(filled==chars.Length){Flush(filled);filled=0;}
        }
        Flush(filled);encoded.Flush();
        if(encoded.Length<1)throw new InvalidDataException("بيانات الحفظ فارغة.");
        if(!gzip){if(encoded.Length>maximum)throw new InvalidDataException("حجم الحفظ خارج الحد الآمن.");encoded.Position=0;encoded.CopyTo(output,65536);return;}
        DecodeGzipTo723(encoded,output,maximum);
    }

    // RFC 1952 stores ISIZE modulo 2^32, not the archive's 64-bit length.
    // Charge every decompressed byte against the actual caller budget and
    // compare the trailer only after EOF. Existing in-memory limits stay intact.
    internal static long DecodeGzipTo723(Stream encoded, Stream output, long maximum)
    {
        if(maximum<=0)throw new ArgumentOutOfRangeException(nameof(maximum));
        if(!encoded.CanRead||!encoded.CanSeek||!output.CanWrite||ReferenceEquals(encoded,output))throw new ArgumentException("Invalid gzip staging streams.");
        if(encoded.Length<18)throw new InvalidDataException("نقل الحفظ المضغوط غير صالح.");
        Span<byte> header=stackalloc byte[3];encoded.Position=0;encoded.ReadExactly(header);
        if(header[0]!=0x1f||header[1]!=0x8b||header[2]!=8)throw new InvalidDataException("نقل الحفظ المضغوط غير صالح.");
        Span<byte> trailer=stackalloc byte[4];encoded.Position=encoded.Length-4;encoded.ReadExactly(trailer);
        var declared=System.Buffers.Binary.BinaryPrimitives.ReadUInt32LittleEndian(trailer);
        if(declared>maximum||(declared==0&&maximum<uint.MaxValue))throw new InvalidDataException("حجم الحفظ المضغوط خارج الحد الآمن.");
        encoded.Position=0;using var source=new GZipStream(encoded,CompressionMode.Decompress,true);
        var buffer=new byte[65536];long total=0;int n;
        while((n=source.Read(buffer))>0)
        {
            total=checked(total+n);
            if(total>maximum)throw new InvalidDataException("حجم الحفظ المضغوط خارج الحد الآمن؛ لم تُعتمد بيانات جزئية.");
            output.Write(buffer,0,n);
        }
        if(total==0||unchecked((uint)total)!=declared)throw new InvalidDataException("لم يكتمل نقل الحفظ المضغوط.");
        return total;
    }

    internal static byte[] Decode(string payload, long maximumBytes)
    {
        if (maximumBytes <= 0) throw new ArgumentOutOfRangeException(nameof(maximumBytes));
        var compressed = payload.StartsWith("GZ335:", StringComparison.Ordinal);
        var data = Convert.FromBase64String(compressed ? payload[6..] : payload);
        if (!compressed)
        {
            if (data.LongLength > maximumBytes) throw new InvalidDataException("بيانات الحفظ تتجاوز حد الحجم المسموح.");
            return data;
        }
        if (data.Length < 18 || data[0] != 0x1f || data[1] != 0x8b || data[2] != 8)
            throw new InvalidDataException("نقل الحفظ المضغوط غير صالح.");
        // ISIZE is only a cheap early bound, not a trust decision. The
        // streaming limit and exact decompressed length check still apply.
        var declaredSize = System.Buffers.Binary.BinaryPrimitives.ReadUInt32LittleEndian(data.AsSpan(data.Length - 4));
        if (declaredSize > maximumBytes)
            throw new InvalidDataException($"بيانات الحفظ المضغوطة تتجاوز حد الحجم المسموح ({maximumBytes / (1024 * 1024)} ميجابايت). لم تُستبدل النسخة المحفوظة؛ أعد الحفظ على جهاز يدعم حجم البيانات أو صدّر النسخة المحفوظة للاسترداد.");
        using var source = new MemoryStream(data);
        using var gzip = new GZipStream(source, CompressionMode.Decompress);
        // The trailer is a bounded allocation hint only. Fill exactly that
        // buffer, then require EOF; a false or truncated trailer cannot make
        // a partial or oversized payload valid. Avoid MemoryStream growth
        // and its final ToArray() copy on memory-constrained Android devices.
        if (declaredSize == 0 || declaredSize > int.MaxValue)
            throw new InvalidDataException("لم يكتمل نقل الحفظ المضغوط.");
        var target = new byte[(int)declaredSize];
        int offset = 0;
        while (offset < target.Length)
        {
            int count = gzip.Read(target, offset, Math.Min(65536, target.Length - offset));
            if (count == 0) throw new InvalidDataException("لم يكتمل نقل الحفظ المضغوط.");
            offset += count;
        }
        if (gzip.ReadByte() != -1)
        {
            if (declaredSize >= maximumBytes)
                throw new InvalidDataException($"بيانات الحفظ المضغوطة تتجاوز حد الحجم المسموح ({maximumBytes / (1024 * 1024)} ميجابايت). لم تُستبدل النسخة المحفوظة.");
            throw new InvalidDataException("لم يكتمل نقل الحفظ المضغوط.");
        }
        return target;
    }
}

