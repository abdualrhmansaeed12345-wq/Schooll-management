using System.Text.Json.Nodes;
using SchoolManagement.SyncApi.Infrastructure;

namespace SchoolManagement.SyncApi.Services;

internal sealed partial class NativeSyncService
{
    private static void ValidateLicenseMirror421(JsonObject before,JsonObject after,JsonArray changes,string school)
    {
        if(!changes.OfType<JsonObject>().Any(c=>c["path"]?[0]?.ToString()=="v12"&&c["path"]?[1]?.ToString()=="schoolLicense"))return;
        try
        {
            var row=after["v12"]?["schoolLicense"] as JsonObject ?? throw new InvalidDataException("لا يمكن حذف ترخيص المدرسة.");
            var code=SchoolManagement.Mobile.SchoolSignedGrant417.Verify(Text(row,"code"),school);
            var raw=code.Split('.')[1].Replace('-','+').Replace('_','/');
            var payload=JsonNode.Parse(Convert.FromBase64String(raw+new string('=',(4-raw.Length%4)%4)))!.AsObject();
            if(Number(row,"version")!=2||Text(row,"scope")!="school"||Text(row,"schoolId")!=school||Text(row,"licenseId")!=Text(payload,"licenseId")||!JsonNode.DeepEquals(row["payload"],payload))
                throw new InvalidDataException("مرآة الترخيص لا تطابق الكود الموقع.");
            var prior=before["v12"]?["schoolLicense"]?["payload"]?["issuedAt"]?.ToString();
            if(DateTimeOffset.TryParse(prior,out var old)&&DateTimeOffset.Parse(Text(payload,"issuedAt"),System.Globalization.CultureInfo.InvariantCulture)<old)
                throw new InvalidDataException("لا يمكن إرجاع الترخيص إلى إصدار أقدم.");
            var allowed=new HashSet<string>(["version","scope","schoolId","licenseId","code","payload","verified","verifiedAt","activatedAt","sourceDeviceCode","updatedAt"]);
            if(row.Any(p=>!allowed.Contains(p.Key)))throw new InvalidDataException("حقول الترخيص غير معتمدة.");
        }
        catch(Exception e) when(e is InvalidDataException or FormatException or System.Text.Json.JsonException or System.Security.Cryptography.CryptographicException)
        {
            throw new ApiProblemException(409,"LICENSE_MIRROR_INVALID",e.Message);
        }
    }
}
