using System;
using System.IO;
using System.Threading;
using System.Threading.Tasks;
using System.Globalization;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;

namespace SchoolManagement.Mobile;

// Signed school grants are independent of the business outbox and usage epoch.
internal static class SchoolSignedGrant417
{
    private const string Modulus = "qzaCWNYtydZPGVQOG8oRhoOn_fwM7c2Osc-lr2984BA9_3TTuo9daRiCzxo7AmqdHRjgQyrsNwZbTL5CzVNL7kNA-9av6WcPpYgu-F0K-t4FJ_1VN_nOcsKsfub03uIsYxQQidVM9ddoStO-zFLzboC3DDfAYpKMhbNXicjgsQuttgNHofVkO0Ssoqo6lsCNUNGMrmRN_H0ZIYKnDIiM4tlYMJOI5mAaW7r7V19rlX6aUPqP9BdB6mYW0yy7wILQ5Ttcp9MWKV5PTIwuaIQw77Bfpk291_uXG2r0AVt3grZeBhi0kmIzQMlxI5EnTDswKkqsVnVlLyIIqQgMY6YyBlUA0E4h_JWW3LMCU6XNp3BWmwGR9lKtyKvATAxXZKngJMmPh6t0ZS4037y_7wcf-dBiu-m5y43GSQ5bFNGvwyyRttbAUVhscLyaJJWljHpzPnqTmGp8Q_noZ9nQPJO4OvQ8cGfJGfrgrW_0ZZVLBQDLANZWRbyhvreFsi5uD5ph";
    internal const string KeyId = "SCH-OWNER-RSA-2026-10-413";
    internal static string StorageKey(string school)
    {
        if (!Regex.IsMatch(school, "^SCH-[A-Z2-9]{6,24}$")) throw new InvalidDataException("رمز المدرسة غير صالح.");
        return "school.signed.grant417." + Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(school))).ToLowerInvariant();
    }
    private static byte[] Decode(string value)
    {
        if (!Regex.IsMatch(value,"^[A-Za-z0-9_-]+$")) throw new InvalidDataException("ترميز كود التفعيل غير صحيح.");
        var text=value.Replace('-','+').Replace('_','/');
        return Convert.FromBase64String(text + new string('=',(4-text.Length%4)%4));
    }
    internal static string PreferNewest(string proposed,string? previous,string school,DateTimeOffset? clock=null)
    {
        var next=Verify(proposed,school,clock);
        if(string.IsNullOrEmpty(previous))return next;
        string prior;
        try{prior=Verify(previous,school,clock);}catch(Exception e) when(e is InvalidDataException or JsonException or FormatException or CryptographicException){return next;}
        using var a=JsonDocument.Parse(Decode(next.Split('.')[1]));using var b=JsonDocument.Parse(Decode(prior.Split('.')[1]));
        var nextTime=DateTimeOffset.Parse(a.RootElement.GetProperty("issuedAt").GetString()!,CultureInfo.InvariantCulture);
        var oldTime=DateTimeOffset.Parse(b.RootElement.GetProperty("issuedAt").GetString()!,CultureInfo.InvariantCulture);
        return oldTime>=nextTime?prior:next;
    }
    internal static string Verify(string code,string school,DateTimeOffset? clock=null)
    {
        _=StorageKey(school);
        if (code.Length>16384) throw new InvalidDataException("كود التفعيل أطول من الحد المسموح.");
        var clean=Regex.Replace(code,@"\s+","");var parts=clean.Split('.');
        if(parts.Length!=3||parts[0]!="SCHL1")throw new InvalidDataException("ألصق كود SCHL1 الموقّع، وليس رمز طلب التفعيل.");
        var payload=Decode(parts[1]);var signature=Decode(parts[2]);
        if(payload.Length>8192||signature.Length!=384)throw new InvalidDataException("حجم كود التفعيل غير صالح.");
        using var rsa=RSA.Create();rsa.ImportParameters(new RSAParameters{Modulus=Decode(Modulus),Exponent=Decode("AQAB")});
        if(!rsa.VerifyData(payload,signature,HashAlgorithmName.SHA256,RSASignaturePadding.Pkcs1))throw new InvalidDataException("توقيع كود التفعيل غير صحيح.");
        using var document=JsonDocument.Parse(payload);var p=document.RootElement;
        string Text(string name)=>p.TryGetProperty(name,out var value)&&value.ValueKind==JsonValueKind.String?value.GetString()??"":"";
        if(p.ValueKind!=JsonValueKind.Object||Text("appId")!="INTEGRATED-SCHOOL-MANAGEMENT"||Text("keyId")!=KeyId||Text("scope")!="school"||!p.TryGetProperty("version",out var version)||!version.TryGetInt32(out var v)||v!=3)
            throw new InvalidDataException("الكود لا يدعم التفعيل المستقل للمدرسة؛ اطلب كود المدرسة الجديد من المالك.");
        if(!string.Equals(Text("schoolId"),school,StringComparison.Ordinal))throw new InvalidDataException("كود التفعيل صادر لمدرسة أخرى.");
        if(!Regex.IsMatch(Text("licenseId"),"^LIC413-[a-f0-9]{32}$"))throw new InvalidDataException("هوية كود التفعيل غير صحيحة.");
        if(!p.TryGetProperty("maxOperations",out var quota)||!quota.TryGetInt64(out var maximum)||maximum!=0)throw new InvalidDataException("هذا المسار خاص بتفعيل المدرسة دون حصة إضافية؛ لا يصفّر عدادات العمليات.");
        var now=clock??DateTimeOffset.UtcNow;
        if(!DateTimeOffset.TryParse(Text("issuedAt"),CultureInfo.InvariantCulture,DateTimeStyles.RoundtripKind,out var issued)||issued>now.AddDays(1))throw new InvalidDataException("تاريخ كود التفعيل غير صالح.");
        var expiry=Text("expiresAt");
        if(p.TryGetProperty("expiresAt",out var expiryValue)&&expiryValue.ValueKind is not (JsonValueKind.String or JsonValueKind.Null))throw new InvalidDataException("تاريخ الانتهاء غير صالح.");
        if(expiry.Length>0&&(!DateTimeOffset.TryParse(expiry,CultureInfo.InvariantCulture,DateTimeStyles.RoundtripKind,out var expires)||expires<=now))throw new InvalidDataException("انتهت صلاحية كود التفعيل أو تاريخه غير صالح.");
        return clean;
    }
}
