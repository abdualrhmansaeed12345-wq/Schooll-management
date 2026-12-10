using System;
using System.Buffers.Binary;
using System.IO;
using System.Security.Cryptography;
using System.Text;
using System.Threading;
using System.Threading.Tasks;

namespace SchoolManagement.Mobile;

internal static partial class BackupCodec
{
    internal const long HostedMaximumBytes726 = 8L * 1024 * 1024 * 1024;
    private const int ChunkBytes = 1024 * 1024, HeaderBytes = 44;
    private static byte[] PortableKey() => SHA256.HashData(Encoding.UTF8.GetBytes("IntegratedSchoolManagement|v13.3|portable-backup-key"));
    internal static bool Recognizes(ReadOnlySpan<byte> header) => header.Length >= 8 &&
        (header[..8].SequenceEqual("SMEDB133"u8) || header[..8].SequenceEqual("SMEDB406"u8));

    internal static async Task<byte[]> ReadAsync(Stream input, long maxPlainBytes, CancellationToken cancellation = default)
    {
        if (maxPlainBytes < 0 || maxPlainBytes > int.MaxValue) throw new ArgumentOutOfRangeException(nameof(maxPlainBytes));
        long maximum = checked(HeaderBytes + maxPlainBytes + ((maxPlainBytes + ChunkBytes - 1) / ChunkBytes + 1) * 20);
        if (input.CanSeek && input.Length - input.Position > maximum) throw new InvalidDataException("حجم ملف النسخة يتجاوز حد الاستعادة الآمن على هذا الجهاز.");
        using var output = new MemoryStream(); var buffer = new byte[64 * 1024];
        while (true)
        {
            int count = await input.ReadAsync(buffer.AsMemory(), cancellation).ConfigureAwait(false);
            if (count == 0) break;
            if (output.Length + count > maximum) throw new InvalidDataException("حجم ملف النسخة يتجاوز حد الاستعادة الآمن على هذا الجهاز.");
            await output.WriteAsync(buffer.AsMemory(0, count), cancellation).ConfigureAwait(false);
        }
        return output.ToArray();
    }

    // Retain the historical format for small files. Large backups use bounded
    // AES-GCM frames to avoid the Android provider's whole-message allocation.
    public static byte[] Encode(byte[] plain)
    {
        if (plain.Length > 8 * ChunkBytes) return EncodeChunked(plain);
        var nonce = RandomNumberGenerator.GetBytes(12);
        var output = new byte[checked(plain.Length + 36)];
        "SMEDB133"u8.CopyTo(output); nonce.CopyTo(output, 8);
        using var aes = new AesGcm(PortableKey(), 16);
        aes.Encrypt(nonce, plain, output.AsSpan(36), output.AsSpan(20, 16));
        return output;
    }

    private static byte[] FrameKey(ReadOnlySpan<byte> header) => HKDF.DeriveKey(HashAlgorithmName.SHA256,
        PortableKey(), 32, header.Slice(8, 16).ToArray(), "SchoolManagement|SMEDB406"u8.ToArray());
    private static void FrameContext(ReadOnlySpan<byte> header, int index, int length, Span<byte> nonce, Span<byte> aad)
    {
        header.Slice(24, 8).CopyTo(nonce); BinaryPrimitives.WriteInt32BigEndian(nonce[8..], index);
        header.CopyTo(aad); BinaryPrimitives.WriteInt32LittleEndian(aad[HeaderBytes..], index);
        BinaryPrimitives.WriteInt32LittleEndian(aad[(HeaderBytes + 4)..], length);
    }
    private static byte[] EncodeChunked(byte[] plain)
    {
        var frames = checked((plain.Length + (long)ChunkBytes - 1) / ChunkBytes + 1);
        var output = new byte[checked((int)(HeaderBytes + plain.LongLength + frames * 20))];
        var header = output.AsSpan(0, HeaderBytes); "SMEDB406"u8.CopyTo(header);
        RandomNumberGenerator.Fill(header.Slice(8, 24));
        BinaryPrimitives.WriteInt32LittleEndian(header[32..], ChunkBytes);
        BinaryPrimitives.WriteInt64LittleEndian(header[36..], plain.LongLength);
        var key = FrameKey(header);
        try
        {
            using var aes = new AesGcm(key, 16);
            Span<byte> nonce = stackalloc byte[12], aad = stackalloc byte[HeaderBytes + 8];
            int position = HeaderBytes, offset = 0, index = 0;
            while (true)
            {
                int length = Math.Min(ChunkBytes, plain.Length - offset);
                FrameContext(header, index++, length, nonce, aad);
                BinaryPrimitives.WriteInt32LittleEndian(output.AsSpan(position, 4), length); position += 4;
                aes.Encrypt(nonce, plain.AsSpan(offset, length), output.AsSpan(position, length), output.AsSpan(position + length, 16), aad);
                position += length + 16; offset += length;
                if (length == 0) break; // Authenticated EOF; truncation is never a valid backup.
            }
            return output;
        }
        finally { CryptographicOperations.ZeroMemory(key); }
    }
    // Decode the existing authenticated framing directly from a stream. This avoids
    // retaining the whole encrypted file alongside its full plaintext on a phone.
    internal static void DecodeTo720(Stream input, Stream destination, long maximum, Action<long,long>? progress=null)
    {
        var header=new byte[HeaderBytes];
        input.ReadExactly(header.AsSpan(0,8));
        if(header.AsSpan(0,8).SequenceEqual("SMEDB406"u8))
        {
            using var frames=new FrameStream676(input,header,maximum);
            var buffer=new byte[65536];long completed=0;
            try
            {
                int count;
                while((count=frames.Read(buffer,0,buffer.Length))>0)
                {
                    destination.Write(buffer,0,count);completed+=count;
                    // The final tag must be read before reporting a complete read.
                    if(completed<frames.Length)progress?.Invoke(completed,frames.Length);
                }
                progress?.Invoke(completed,frames.Length);
            }
            finally{CryptographicOperations.ZeroMemory(buffer);}
            return;
        }
        if(!header.AsSpan(0,8).SequenceEqual("SMEDB133"u8))throw new InvalidDataException("صيغة النسخة الاحتياطية غير صالحة.");
        var legacy=DecodeLegacy133(input,header,Math.Min(maximum,512L*1024*1024),progress);
        try{destination.Write(legacy);progress?.Invoke(legacy.LongLength,legacy.LongLength);}
        finally{CryptographicOperations.ZeroMemory(legacy);}
    }
    internal static byte[] DecodeStream411(Stream input, long maxPlainBytes)
    {
        if (maxPlainBytes < 0 || maxPlainBytes > int.MaxValue) throw new ArgumentOutOfRangeException(nameof(maxPlainBytes));
        var header = new byte[HeaderBytes]; input.ReadExactly(header.AsSpan(0, 8));
        if (!Recognizes(header)) throw new InvalidDataException("صيغة النسخة الاحتياطية غير صالحة.");
        if (header.AsSpan(0,8).SequenceEqual("SMEDB133"u8))
        {
            return DecodeLegacy133(input,header,maxPlainBytes);
        }
        using var framed=new FrameStream676(input,header,maxPlainBytes);
        var result=new byte[(int)framed.Length];
        try
        {
            framed.ReadExactly(result);
            if(framed.ReadByte()!=-1)throw new InvalidDataException("توجد بيانات إضافية بعد نهاية النسخة.");
            return result;
        }
        catch { CryptographicOperations.ZeroMemory(result);throw; }
    }

    private static byte[] DecryptLegacy133(ReadOnlySpan<byte> header,ReadOnlySpan<byte> cipher)
    {
        var plain=new byte[cipher.Length];
        try
        {
            using var aes=new AesGcm(PortableKey(),16);
            aes.Decrypt(header.Slice(8,12),cipher,header.Slice(20,16),plain);
            return plain;
        }
        catch{CryptographicOperations.ZeroMemory(plain);throw;}
    }

    private static byte[] DecodeLegacy133(Stream input,byte[] header,long maximum,Action<long,long>? progress=null)
    {
        // This legacy format authenticates the entire ciphertext with a single tag.
        input.ReadExactly(header.AsSpan(8,28));
        long length=input.CanSeek?input.Length-input.Position:-1;
        if(length>maximum||length>Array.MaxLength)throw new InvalidDataException("حجم النسخة يتجاوز حد الجهاز.");
        using var ciphertext=new MemoryStream(length>0?(int)length:0);
        var buffer=new byte[65536];
        try
        {
            int count;
            while((count=input.Read(buffer,0,buffer.Length))>0)
            {
                if(ciphertext.Length+count>maximum)throw new InvalidDataException("حجم النسخة يتجاوز حد الجهاز.");
                ciphertext.Write(buffer,0,count);
                if(length>ciphertext.Length)progress?.Invoke(ciphertext.Length,length);
            }
            return DecryptLegacy133(header,ciphertext.GetBuffer().AsSpan(0,checked((int)ciphertext.Length)));
        }
        finally
        {
            CryptographicOperations.ZeroMemory(buffer);
            CryptographicOperations.ZeroMemory(ciphertext.GetBuffer().AsSpan(0,checked((int)ciphertext.Length)));
        }
    }
    internal sealed class FrameStream676 : Stream
    {
        private readonly Stream source;
        private readonly byte[] header;
        private readonly byte[] cipher=new byte[ChunkBytes],plain=new byte[ChunkBytes];
        private readonly AesGcm aes;
        private readonly long size;
        private int index,offset,available;
        private long decoded;
        private bool verifiedEnd;
        internal FrameStream676(Stream source,byte[] header,long maxPlainBytes)
        {
            this.source=source;
            this.header=header;
            source.ReadExactly(header.AsSpan(8));
            size=BinaryPrimitives.ReadInt64LittleEndian(header.AsSpan(36));
            if(!header.AsSpan(0,8).SequenceEqual("SMEDB406"u8) || size<0 || size>maxPlainBytes ||
                BinaryPrimitives.ReadInt32LittleEndian(header.AsSpan(32))!=ChunkBytes)
                throw new InvalidDataException("حجم أو تقسيم النسخة غير صالح.");
            long frames=(size+ChunkBytes-1)/ChunkBytes+1;
            if(source.CanSeek && source.Length-source.Position!=size+frames*20)
                throw new InvalidDataException("النسخة غير مكتملة أو بها بيانات إضافية.");
            var key=FrameKey(header);
            try { aes=new AesGcm(key,16); }
            finally { CryptographicOperations.ZeroMemory(key); }
        }
        public override int Read(Span<byte> destination)
        {
            if(destination.IsEmpty || verifiedEnd)return 0;
            if(offset==available)
            {
                Span<byte> count=stackalloc byte[4],tag=stackalloc byte[16],nonce=stackalloc byte[12],aad=stackalloc byte[HeaderBytes+8];
                source.ReadExactly(count);
                int length=BinaryPrimitives.ReadInt32LittleEndian(count);
                if(length!=Math.Min(ChunkBytes,size-decoded))throw new InvalidDataException("ترتيب أجزاء النسخة غير صالح.");
                source.ReadExactly(cipher.AsSpan(0,length));
                source.ReadExactly(tag);
                FrameContext(header,index++,length,nonce,aad);
                aes.Decrypt(nonce,cipher.AsSpan(0,length),tag,plain.AsSpan(0,length),aad);
                decoded+=length;
                available=length;
                offset=0;
                if(length==0)
                {
                    if(source.ReadByte()!=-1)throw new InvalidDataException("توجد بيانات إضافية بعد نهاية النسخة.");
                    verifiedEnd=true;
                    return 0;
                }
            }
            int n=Math.Min(destination.Length,available-offset);
            plain.AsSpan(offset,n).CopyTo(destination);
            offset+=n;
            return n;
        }
        public override int Read(byte[] b,int o,int n)=>Read(b.AsSpan(o,n));
        public override bool CanRead=>true;
        public override bool CanSeek=>false;
        public override bool CanWrite=>false;
        public override long Position {get=>decoded-available+offset;set=>throw new NotSupportedException();}
        public override long Length=>size;
        public override long Seek(long offset,SeekOrigin origin)=>throw new NotSupportedException();
        public override void SetLength(long length)=>throw new NotSupportedException();
        public override void Write(byte[] buffer,int offset,int count)=>throw new NotSupportedException();
        public override void Flush(){}
        protected override void Dispose(bool disposing)
        {
            if(disposing){aes.Dispose();CryptographicOperations.ZeroMemory(plain);CryptographicOperations.ZeroMemory(cipher);}
            base.Dispose(disposing);
        }
    }

    internal static async Task CopyEncodedAsync411(Stream input,Stream output,long maxPlainBytes,CancellationToken cancellation=default)
    {
        if(maxPlainBytes<0||maxPlainBytes>HostedMaximumBytes726)throw new ArgumentOutOfRangeException(nameof(maxPlainBytes));
        long maximum=checked(HeaderBytes+maxPlainBytes+((maxPlainBytes+ChunkBytes-1)/ChunkBytes+1)*20),total=0;
        if(input.CanSeek&&input.Length-input.Position>maximum)throw new InvalidDataException("حجم النسخة يتجاوز حد الاستعادة الآمن.");
        var buffer=new byte[65536];
        try { int count; while((count=await input.ReadAsync(buffer.AsMemory(),cancellation).ConfigureAwait(false))>0) { total+=count;if(total>maximum)throw new InvalidDataException("حجم النسخة يتجاوز حد الاستعادة الآمن.");await output.WriteAsync(buffer.AsMemory(0,count),cancellation).ConfigureAwait(false); } }
        finally { CryptographicOperations.ZeroMemory(buffer); }
    }

    public static byte[] Decode(byte[] encoded, long maxPlainBytes)
    {
        if (encoded.Length < 36 || !Recognizes(encoded)) throw new InvalidDataException("صيغة النسخة الاحتياطية غير صالحة.");
        if (encoded.AsSpan(0, 8).SequenceEqual("SMEDB133"u8))
        {
            int length = encoded.Length - 36;
            if (length > maxPlainBytes) throw new InvalidDataException("حجم النسخة يتجاوز حد الاستعادة الآمن على هذا الجهاز.");
            return DecryptLegacy133(encoded,encoded.AsSpan(36));
        }
        if (encoded.Length < HeaderBytes + 20) throw new InvalidDataException("النسخة الاحتياطية غير مكتملة.");
        var header = encoded.AsSpan(0, HeaderBytes);
        long size = BinaryPrimitives.ReadInt64LittleEndian(header[36..]);
        if (BinaryPrimitives.ReadInt32LittleEndian(header[32..]) != ChunkBytes || size < 0 || size > maxPlainBytes || size > int.MaxValue)
            throw new InvalidDataException("حجم أو تقسيم النسخة يتجاوز حد الاستعادة الآمن على هذا الجهاز.");
        long frames = (size + ChunkBytes - 1) / ChunkBytes + 1;
        if (HeaderBytes + size + frames * 20 != encoded.LongLength) throw new InvalidDataException("النسخة الاحتياطية غير مكتملة أو بها بيانات إضافية.");
        var result = new byte[(int)size]; var key = FrameKey(header);
        try
        {
            using var aes = new AesGcm(key, 16);
            Span<byte> nonce = stackalloc byte[12], aad = stackalloc byte[HeaderBytes + 8];
            int position = HeaderBytes, offset = 0, index = 0;
            while (true)
            {
                int length = BinaryPrimitives.ReadInt32LittleEndian(encoded.AsSpan(position, 4)); position += 4;
                if (length != Math.Min(ChunkBytes, result.Length - offset)) throw new InvalidDataException("ترتيب أجزاء النسخة الاحتياطية غير صالح.");
                FrameContext(header, index++, length, nonce, aad);
                aes.Decrypt(nonce, encoded.AsSpan(position, length), encoded.AsSpan(position + length, 16), result.AsSpan(offset, length), aad);
                position += length + 16; offset += length;
                if (length == 0) break;
            }
            return result;
        }
        catch { CryptographicOperations.ZeroMemory(result); throw; }
        finally { CryptographicOperations.ZeroMemory(key); }
    }
}
