using System;
using System.IO;
using System.Linq;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;
using System.Text.Json.Serialization;
using System.Collections.Generic;
using System.Threading.Tasks;

namespace SchoolManagement.Mobile;

// The historic backup is not a signed ownership proof. This verifies the
// original local credentials; hosted recovery additionally requires a trusted
// server operator. Do not persist the typed credentials.
internal static class RecoveryCredentials576
{
    internal sealed record Input(string Username, string Password, string SecurityCode);
    internal sealed record Verified(string SchoolId, string UserId);
    private static JsonElement Get(JsonElement x,string key) => x.ValueKind==JsonValueKind.Object && x.TryGetProperty(key,out var v)?v:default;
    private static string Text(JsonElement x,string key) => Get(x,key) is var v && v.ValueKind is JsonValueKind.String or JsonValueKind.Number ? v.ToString() : "";
    private static bool True(JsonElement x,string key) => Get(x,key).ValueKind==JsonValueKind.True;
    private static bool False(JsonElement x,string key) => Get(x,key).ValueKind==JsonValueKind.False;
    private static bool Equal(string a,string b) => CryptographicOperations.FixedTimeEquals(Encoding.UTF8.GetBytes(a),Encoding.UTF8.GetBytes(b));
    private static bool Hex(string a,byte[] b)
    {
        try { return CryptographicOperations.FixedTimeEquals(Convert.FromHexString(a),b); } catch(FormatException) { return false; }
    }
    internal static bool Password(string salt,string expected,string password)
    {
        if(salt.Length is <1 or >128 || password.Length is <1 or >1024 || expected.Length==0)return false;
        if(expected.StartsWith("PBKDF2-",StringComparison.Ordinal))
        {
            var parts=expected.Split('$');
            if(parts.Length!=3||parts[0]!="PBKDF2-SHA256"||!int.TryParse(parts[1],out var rounds)||rounds is <100000 or >1000000||salt.Length<16||parts[2].Length!=64)return false;
            var derived=Rfc2898DeriveBytes.Pbkdf2(password,Encoding.UTF8.GetBytes(salt),rounds,HashAlgorithmName.SHA256,32);
            try{return Hex(parts[2],derived);}finally{CryptographicOperations.ZeroMemory(derived);}
        }
        foreach(var material in new[]{salt+"|"+password,salt+"|"+password+"|SCHOOL-V11"})
        {
            var hash=SHA256.HashData(Encoding.UTF8.GetBytes(material));
            try{if(Hex(expected,hash)||Equal(expected,Convert.ToBase64String(hash).TrimEnd('=').Replace('+','-').Replace('/','_')))return true;}
            finally{CryptographicOperations.ZeroMemory(hash);}
        }
        return false;
    }
    internal sealed class Root
    {
        public Settings? settings { get; set; }
        public Extension? v12 { get; set; }
        public List<User>? users { get; set; }
    }
    internal sealed class Settings
    {
        public JsonElement schoolCode { get; set; }
        public JsonElement demoOffline { get; set; }
        public JsonElement officeScoped { get; set; }
        public JsonElement isScopedDevice { get; set; }
        public JsonElement fixedSchoolCode { get; set; }
        public JsonElement fixedSecurityCode { get; set; }
        public JsonElement syncToken { get; set; }
        public Sync? syncV6 { get; set; }
    }
    internal sealed class Extension
    {
        public Sync? tenant { get; set; }
        public JsonElement scopedBootstrap { get; set; }
    }
    internal sealed class Sync
    {
        public JsonElement token { get; set; }
        public JsonElement schoolId { get; set; }
    }
    internal sealed class User
    {
        public JsonElement username { get; set; }
        public JsonElement role { get; set; }
        public JsonElement blockedUntil { get; set; }
        public JsonElement branchId { get; set; }
        public JsonElement id { get; set; }
        public JsonElement active { get; set; }
        public JsonElement disabled { get; set; }
        public JsonElement deleted { get; set; }
        public JsonElement deletedAt { get; set; }
        public JsonElement accountStatus { get; set; }
        public JsonElement passwordSalt { get; set; }
        public JsonElement passwordHash { get; set; }
    }

    internal static async Task<Verified> AssertArchive676Async(Stream source,long maximum,Input input)
    {
        var header=new byte[44];
        source.ReadExactly(header.AsSpan(0,8));
        if(!header.AsSpan(0,8).SequenceEqual("SMEDB406"u8))
        {
            // A file-provider stream need not support seeking. Replay only the
            // already consumed format marker; the existing decoder still counts
            // and authenticates every archive byte under its legacy size limit.
            using var prefixed=new ArchivePrefixStream576(source,header.AsSpan(0,8));
            var plain=BackupCodec.DecodeStream411(prefixed,Math.Min(maximum,600L*1024*1024));
            try { using var doc=JsonDocument.Parse(plain);return Assert(doc.RootElement,input); }
            finally { CryptographicOperations.ZeroMemory(plain); }
        }
        using var framed=new BackupCodec.FrameStream676(source,header,maximum);
        var identity=await JsonSerializer.DeserializeAsync(framed,RecoveryProjection676.Default.Root).ConfigureAwait(false);
        if(identity is null || framed.ReadByte()!=-1)throw new InvalidDataException("النسخة غير مكتملة.");
        return Assert(JsonSerializer.SerializeToElement(identity,RecoveryProjection676.Default.Root),input);
    }

    internal sealed class ArchivePrefixStream576 : Stream
    {
        private readonly Stream source;
        private readonly byte[] header;
        private int offset;
        private bool disposed;
        internal ArchivePrefixStream576(Stream source,ReadOnlySpan<byte> prefix)
        {this.source=source;header=prefix.ToArray();}
        public override int Read(Span<byte> buffer)
        {
            ObjectDisposedException.ThrowIf(disposed,this);
            if(offset==header.Length)return source.Read(buffer);
            var count=Math.Min(buffer.Length,header.Length-offset);
            header.AsSpan(offset,count).CopyTo(buffer);offset+=count;return count;
        }
        public override int Read(byte[] buffer,int start,int count)=>Read(buffer.AsSpan(start,count));
        public override bool CanRead=>!disposed&&source.CanRead;
        public override bool CanSeek=>false;
        public override bool CanWrite=>false;
        public override long Length=>throw new NotSupportedException();
        public override long Position{get=>throw new NotSupportedException();set=>throw new NotSupportedException();}
        public override long Seek(long offset,SeekOrigin origin)=>throw new NotSupportedException();
        public override void SetLength(long value)=>throw new NotSupportedException();
        public override void Write(byte[] buffer,int start,int count)=>throw new NotSupportedException();
        public override void Flush(){}
        // The caller owns the provider stream, including cancellation and disposal.
        protected override void Dispose(bool disposing){disposed=true;base.Dispose(disposing);}
    }

    internal static Verified Assert(JsonElement root,Input input)
    {
        var settings=Get(root,"settings");var v12=Get(root,"v12");var tenant=Get(v12,"tenant");var v6=Get(settings,"syncV6");
        var school=Text(settings,"schoolCode").Trim().ToUpperInvariant();
        if(!Regex.IsMatch(school,@"\ASCH-[A-Z2-9]{6,24}\z")||settings.ValueKind!=JsonValueKind.Object||
           True(settings,"demoOffline")||True(settings,"officeScoped")||True(settings,"isScopedDevice")||True(v12,"scopedBootstrap"))
            throw new InvalidDataException("النسخة ليست نسخة إدارة كاملة لمدرسة فعلية.");
        foreach(var id in new[]{Text(settings,"fixedSchoolCode"),Text(tenant,"schoolId"),Text(v6,"schoolId")}.Where(s=>s.Length>0))
            if(!string.Equals(id,school,StringComparison.OrdinalIgnoreCase))throw new InvalidDataException("هوية المدرسة في النسخة غير متطابقة.");
        var token=input.SecurityCode.Trim();
        var codes=new[]{Text(settings,"fixedSecurityCode"),Text(settings,"syncToken"),Text(v6,"token"),Text(tenant,"token")}.Where(s=>s.Length>0).Distinct(StringComparer.Ordinal).ToArray();
        if(token.Length is <10 or >512||codes.Length!=1||!Equal(codes[0],token))throw new UnauthorizedAccessException("بيانات مدير المدرسة أو رمز الأمان الأصلي غير مطابق للنسخة.");
        var users=Get(root,"users");
        if(users.ValueKind!=JsonValueKind.Array||input.Username.Trim().Length is <1 or >256)throw new UnauthorizedAccessException("بيانات مدير المدرسة أو رمز الأمان الأصلي غير مطابق للنسخة.");
        var matches=users.EnumerateArray().Where(u=>string.Equals(Text(u,"username").Trim(),input.Username.Trim(),StringComparison.OrdinalIgnoreCase)).ToArray();
        if(matches.Length!=1)throw new UnauthorizedAccessException("بيانات مدير المدرسة أو رمز الأمان الأصلي غير مطابق للنسخة.");
        var user=matches[0];var role=Regex.Replace(Text(user,"role").Replace('أ','ا').Replace('إ','ا').Replace('آ','ا').Replace('ة','ه'),@"[\s_-]","").ToLowerInvariant();
        var full=role is "admin" or "manager" or "schoolmanager" or "مدير" or "مديرالنظام" or "مديرالمدرسه";
        var blocked=DateTimeOffset.TryParse(Text(user,"blockedUntil"),out var until)&&until>DateTimeOffset.UtcNow;
        if(!full||Text(user,"branchId").Length>0||Text(user,"id").Length==0||False(user,"active")||True(user,"disabled")||True(user,"deleted")||
           Text(user,"deletedAt").Length>0||Text(user,"accountStatus").ToLowerInvariant() is "disabled" or "deleted"||blocked||
           !Password(Text(user,"passwordSalt"),Text(user,"passwordHash"),input.Password))
            throw new UnauthorizedAccessException("بيانات مدير المدرسة أو رمز الأمان الأصلي غير مطابق للنسخة.");
        return new(school,Text(user,"id"));
    }
}

[JsonSourceGenerationOptions(DefaultIgnoreCondition=JsonIgnoreCondition.WhenWritingDefault)]
[JsonSerializable(typeof(RecoveryCredentials576.Root))]
internal partial class RecoveryProjection676 : JsonSerializerContext {}
