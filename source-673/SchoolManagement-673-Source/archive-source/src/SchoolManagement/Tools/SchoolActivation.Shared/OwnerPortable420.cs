using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;

namespace SchoolActivation.Owner;

public sealed record OwnerRequest420(string SchoolId,string SchoolName,string DeviceCode,string RequestCode);
public sealed record IssuedGrant420(string LicenseId,string SchoolId,string SchoolName,string DeviceCode,string Code,string IssuedAt,string? ExpiresAt,string? ConfirmedAt=null);
public static class OwnerPortable420
{
    public const string PublicFingerprint="9f8fde7b88cab09167ab88d39582c4e612e765647834764cb3d1124977766bbb";
    public const string KeyId="SCH-OWNER-RSA-2026-10-413";
    private const int Iterations=600000;
    public static OwnerRequest420 Parse(string text)
    {
        if(text.Length>20000)throw new InvalidDataException("رمز الطلب أطول من الحد المسموح.");
        var m=Regex.Match(text,@"SREQ1\.([A-Za-z0-9_-]+)\.([a-fA-F0-9]{8})");
        if(!m.Success)throw new InvalidDataException("ألصق رمز طلب المدرسة SREQ1 كاملاً.");
        uint hash=0x811c9dc5;foreach(var ch in "SREQ1."+m.Groups[1].Value)hash=unchecked((hash^ch)*0x01000193);
        if(!hash.ToString("x8").Equals(m.Groups[2].Value,StringComparison.OrdinalIgnoreCase))throw new InvalidDataException("رمز الطلب تالف.");
        using var json=JsonDocument.Parse(Decode(m.Groups[1].Value));var r=json.RootElement;
        string Get(string key)=>r.TryGetProperty(key,out var v)&&v.ValueKind==JsonValueKind.String?v.GetString()??"":"";
        var school=Get("s").Trim().ToUpperInvariant();var name=Get("n").Trim();var device=Get("d").Trim();
        if(r.GetProperty("v").GetInt32()!=1||!Regex.IsMatch(school,"^SCH-[A-Z2-9]{6,24}$")||name.Length>200||device.Length>256||name.Any(char.IsControl)||device.Any(char.IsControl))throw new InvalidDataException("هوية طلب المدرسة غير صالحة.");
        return new(school,name,device,m.Value);
    }
    public static void AssertKey(RSA key)
    {
        var fingerprint=Convert.ToHexString(SHA256.HashData(key.ExportSubjectPublicKeyInfo())).ToLowerInvariant();
        if(key.KeySize!=3072||fingerprint!=PublicFingerprint)throw new CryptographicException("المفتاح لا يطابق مفتاح المالك المعتمد؛ لم يُستبدل المفتاح الحالي.");
    }
    public static IssuedGrant420 Issue(RSA key,OwnerRequest420 request,DateTimeOffset? expiry)
    {
        AssertKey(key);
        if(!Regex.IsMatch(request.SchoolId,"^SCH-[A-Z2-9]{6,24}$")||request.SchoolName.Length>200||request.DeviceCode.Length>256)throw new InvalidDataException("طلب المدرسة غير صالح.");
        if(expiry.HasValue&&expiry<=DateTimeOffset.UtcNow)throw new InvalidOperationException("تاريخ الانتهاء يجب أن يكون في المستقبل.");
        var id="LIC413-"+Guid.NewGuid().ToString("N");var issued=DateTimeOffset.UtcNow.ToString("O");
        var payload=JsonSerializer.SerializeToUtf8Bytes(new{version=3,appId="INTEGRATED-SCHOOL-MANAGEMENT",keyId=KeyId,scope="school",schoolId=request.SchoolId,deviceCode=request.DeviceCode,customer=request.SchoolName,licenseId=id,plan="تفعيل المدرسة",maxOperations=0,issuedAt=issued,expiresAt=expiry?.ToString("O")});
        var code="SCHL1."+Encode(payload)+"."+Encode(key.SignData(payload,HashAlgorithmName.SHA256,RSASignaturePadding.Pkcs1));
        return new(id,request.SchoolId,request.SchoolName,request.DeviceCode,code,issued,expiry?.ToString("O"));
    }
    private sealed record Envelope(int Version,int Iterations,string Salt,string Nonce,string Ciphertext,string Tag);
    public static string EncryptKey(RSA rsa,string password)
    {
        AssertKey(rsa);if(password.Length<12||password.Length>256)throw new InvalidOperationException("استخدم كلمة مرور من 12 إلى256 حرفاً لحماية نقل المفتاح.");
        var salt=RandomNumberGenerator.GetBytes(16);var nonce=RandomNumberGenerator.GetBytes(12);var clear=rsa.ExportPkcs8PrivateKey();
        var derived=Rfc2898DeriveBytes.Pbkdf2(password,salt,Iterations,HashAlgorithmName.SHA256,32);
        try{var cipher=new byte[clear.Length];var tag=new byte[16];using var aes=new AesGcm(derived,16);aes.Encrypt(nonce,clear,cipher,tag,Encoding.UTF8.GetBytes("SchoolOwner420|"+PublicFingerprint));return JsonSerializer.Serialize(new Envelope(1,Iterations,Encode(salt),Encode(nonce),Encode(cipher),Encode(tag)));}
        finally{CryptographicOperations.ZeroMemory(clear);CryptographicOperations.ZeroMemory(derived);}
    }
    public static RSA DecryptKey(string encrypted,string password)
    {
        if(encrypted.Length>20000||password.Length>256)throw new InvalidDataException("ملف المفتاح أو كلمة المرور أكبر من الحد الآمن.");
        var e=JsonSerializer.Deserialize<Envelope>(encrypted)??throw new InvalidDataException("ملف مفتاح فارغ.");
        if(e.Version!=1||e.Iterations!=Iterations)throw new InvalidDataException("نسخة ملف المفتاح غير مدعومة.");
        var salt=Decode(e.Salt);var nonce=Decode(e.Nonce);var cipher=Decode(e.Ciphertext);var tag=Decode(e.Tag);
        if(salt.Length!=16||nonce.Length!=12||tag.Length!=16||cipher.Length is <100 or >8192)throw new InvalidDataException("ملف المفتاح غير صالح.");
        var derived=Rfc2898DeriveBytes.Pbkdf2(password,salt,Iterations,HashAlgorithmName.SHA256,32);var clear=new byte[cipher.Length];
        try{using var aes=new AesGcm(derived,16);aes.Decrypt(nonce,cipher,tag,clear,Encoding.UTF8.GetBytes("SchoolOwner420|"+PublicFingerprint));var rsa=RSA.Create();try{rsa.ImportPkcs8PrivateKey(clear,out var read);if(read!=clear.Length)throw new CryptographicException("محتوى مفتاح غير صالح.");AssertKey(rsa);return rsa;}catch{rsa.Dispose();throw;}}
        finally{CryptographicOperations.ZeroMemory(clear);CryptographicOperations.ZeroMemory(derived);}
    }
    public static string Encode(byte[] bytes)=>Convert.ToBase64String(bytes).TrimEnd('=').Replace('+','-').Replace('/','_');
    public static IssuedGrant420 RecordFromCode(RSA key,string text)
    {
        var code=Regex.Replace(text,@"\s+","");if(code.Length>16384)throw new InvalidDataException("الكود أكبر من الحد الآمن.");
        var parts=code.Split('.');if(parts.Length!=3||parts[0]!="SCHL1")throw new InvalidDataException("ألصق كود SCHL1 كاملاً.");
        using var document=JsonDocument.Parse(Decode(parts[1]));var p=document.RootElement;
        string Get(string name)=>p.TryGetProperty(name,out var v)&&v.ValueKind==JsonValueKind.String?v.GetString()??"":"";
        var record=new IssuedGrant420(Get("licenseId"),Get("schoolId"),Get("customer"),Get("deviceCode"),code,Get("issuedAt"),string.IsNullOrEmpty(Get("expiresAt"))?null:Get("expiresAt"));
        VerifyRecord(key,record);return record;
    }
    public static void VerifyRecord(RSA key,IssuedGrant420 record)
    {
        AssertKey(key);if(record.Code.Length>16384)throw new InvalidDataException("كود سجل أكبر من الحد الآمن.");
        var parts=record.Code.Split('.');if(parts.Length!=3||parts[0]!="SCHL1")throw new InvalidDataException("سجل تفعيل غير موقّع.");
        var payload=Decode(parts[1]);if(!key.VerifyData(payload,Decode(parts[2]),HashAlgorithmName.SHA256,RSASignaturePadding.Pkcs1))throw new CryptographicException("توقيع سجل التفعيل غير صحيح.");
        using var document=JsonDocument.Parse(payload);var p=document.RootElement;
        string Text(string name)=>p.TryGetProperty(name,out var value)&&value.ValueKind==JsonValueKind.String?value.GetString()??"":"";
        if(Text("appId")!="INTEGRATED-SCHOOL-MANAGEMENT"||Text("keyId")!=KeyId||Text("scope")!="school"||p.GetProperty("version").GetInt32()!=3||p.GetProperty("maxOperations").GetInt32()!=0||Text("licenseId")!=record.LicenseId||Text("schoolId")!=record.SchoolId||Text("customer")!=record.SchoolName||Text("deviceCode")!=record.DeviceCode||Text("issuedAt")!=record.IssuedAt||Text("expiresAt")!=(record.ExpiresAt??""))throw new InvalidDataException("بيانات السجل لا تطابق الكود الموقّع.");
        if(record.ConfirmedAt is not null&&!DateTimeOffset.TryParse(record.ConfirmedAt,out _))throw new InvalidDataException("تاريخ التأكيد اليدوي غير صالح.");
    }
    private static byte[] Decode(string value){if(value.Length>20000||!Regex.IsMatch(value,"^[A-Za-z0-9_-]+$"))throw new InvalidDataException("ترميز الملف غير صالح.");var s=value.Replace('-','+').Replace('_','/');return Convert.FromBase64String(s+new string('=',(4-s.Length%4)%4));}
}
public sealed class OwnerRegistry420(string directory)
{
    private string FilePath=>Path.Combine(directory,"issued-grants420.json");
    private sealed record Registry(int Version,List<IssuedGrant420> Entries);
    public IReadOnlyList<IssuedGrant420> Read()
    {
        if(!File.Exists(FilePath))return [];
        if(new FileInfo(FilePath).Length>64*1024*1024)throw new InvalidDataException("سجل التفعيل أكبر من الحد الآمن؛ احتفظ به وراجع الدعم.");
        var r=JsonSerializer.Deserialize<Registry>(File.ReadAllText(FilePath))??throw new InvalidDataException("سجل التفعيل فارغ أو تالف؛ لم يُستبدل.");
        if(r.Version!=1||r.Entries is null||r.Entries.Count>10000||r.Entries.Select(x=>x.LicenseId).Distinct().Count()!=r.Entries.Count)throw new InvalidDataException("سجل التفعيل غير صالح؛ لم يُستبدل.");
        return r.Entries;
    }
    public void Add(IssuedGrant420 grant)=>Write(entries=>{if(entries.Any(x=>x.LicenseId==grant.LicenseId))throw new InvalidOperationException("الترخيص مسجل مسبقاً.");if(entries.Count>=10000)throw new InvalidOperationException("السجل ممتلئ؛ صدّر نسخة للمراجعة.");entries.Add(grant);});
    public void ConfirmManually(string licenseId)=>Write(entries=>{var i=entries.FindIndex(x=>x.LicenseId==licenseId);if(i<0)throw new InvalidDataException("الترخيص غير موجود.");entries[i]=entries[i] with {ConfirmedAt=DateTimeOffset.UtcNow.ToString("O")};});
    public void Merge(RSA key,IReadOnlyList<IssuedGrant420> incoming)
    {
        if(incoming.Count>10000)throw new InvalidDataException("النسخة تحتوي سجلات أكثر من الحد الآمن.");
        foreach(var record in incoming)OwnerPortable420.VerifyRecord(key,record);
        Write(entries=>{var byId=entries.ToDictionary(x=>x.LicenseId);foreach(var item in incoming){if(byId.TryGetValue(item.LicenseId,out var old)){if(old.Code!=item.Code)throw new InvalidDataException("هوية ترخيص مكررة بمحتوى مختلف.");if(old.ConfirmedAt is null&&item.ConfirmedAt is not null)byId[item.LicenseId]=old with{ConfirmedAt=item.ConfirmedAt};}else byId.Add(item.LicenseId,item);}if(byId.Count>10000)throw new InvalidDataException("السجل المدمج يتجاوز الحد الآمن.");entries.Clear();entries.AddRange(byId.Values);});
    }
    private void Write(Action<List<IssuedGrant420>> change)
    {
        Directory.CreateDirectory(directory);using var gate=new FileStream(FilePath+".lock",FileMode.OpenOrCreate,FileAccess.ReadWrite,FileShare.None);
        var entries=Read().ToList();change(entries);var temp=FilePath+"."+Guid.NewGuid().ToString("N")+".tmp";
        try{using(var file=new FileStream(temp,FileMode.CreateNew,FileAccess.Write,FileShare.None)){JsonSerializer.Serialize(file,new Registry(1,entries));file.Flush(true);}if(File.Exists(FilePath))File.Copy(FilePath,FilePath+".bak",true);File.Move(temp,FilePath,true);}
        finally{if(File.Exists(temp))File.Delete(temp);}
    }
}
