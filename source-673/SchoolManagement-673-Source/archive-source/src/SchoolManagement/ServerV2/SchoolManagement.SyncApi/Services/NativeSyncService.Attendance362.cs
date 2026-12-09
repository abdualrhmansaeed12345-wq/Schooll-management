using System.Security.Cryptography;
using System.Text;
using System.Text.Json.Nodes;
using SchoolManagement.SyncApi.Infrastructure;

namespace SchoolManagement.SyncApi.Services;
internal sealed partial class NativeSyncService
{
    private static TimeZoneInfo AttendanceZone362(JsonObject data)
    {
        var id=Text(data["settings"],"timezone");try{return TimeZoneInfo.FindSystemTimeZoneById(id.Length>0?id:"Asia/Aden");}
        catch(Exception ex) when(ex is TimeZoneNotFoundException or InvalidTimeZoneException){return TimeZoneInfo.FindSystemTimeZoneById("Asia/Aden");}
    }
    private static string SchoolToday362(JsonObject data)=>TimeZoneInfo.ConvertTime(DateTimeOffset.UtcNow,AttendanceZone362(data)).ToString("yyyy-MM-dd",System.Globalization.CultureInfo.InvariantCulture);
    private static string AttendanceCredential362(Actor actor) => Hashing.Sha256Hex(CanonicalJson(new JsonObject {
        ["hash"]=Text(actor.User,"passwordHash"),["password"]=Text(actor.User,"password"),
        ["passwordVersion"]=Text(actor.User,"passwordVersion"),["sessionVersion"]=Text(actor.User,"sessionVersion") }));
    private static byte[]? AttendanceSigningKey362()
    {
        // A school token is known to clients; it cannot authenticate issuance by
        // the server. Reuse the existing private server secret without exporting it.
        var secret=SecretConfiguration.Read("SCHOOL_BOOTSTRAP_KEY");
        return string.IsNullOrEmpty(secret)?null:SHA256.HashData(Encoding.UTF8.GetBytes(secret));
    }
    private static string AttendanceLease362(Actor actor,JsonObject request)
    {
        var key=AttendanceSigningKey362();if(key is null)return "";
        var device=Text(request,"installationId");if(device.Length==0)device=Text(request,"deviceId");
        var payload=new JsonObject{["school"]=actor.SchoolId,["user"]=actor.UserId,["device"]=Hashing.Sha256Hex(device),
            ["issued"]=DateTimeOffset.UtcNow.ToUnixTimeSeconds(),["credential"]=AttendanceCredential362(actor)}.ToJsonString();
        var encoded=Convert.ToBase64String(Encoding.UTF8.GetBytes(payload));
        return encoded+"."+Convert.ToHexString(HMACSHA256.HashData(key,Encoding.UTF8.GetBytes(encoded))).ToLowerInvariant();
    }
    private static bool AttendanceLeaseValid362(Actor actor,JsonObject request,JsonObject operation,JsonObject data)
    {
        var lease=Text(operation,"attendanceLease");if(lease.Length>2048)return false;
        var parts=lease.Split('.');if(parts.Length!=2)return false;
        var key=AttendanceSigningKey362();if(key is null)return false;
        var expected=Convert.ToHexString(HMACSHA256.HashData(key,Encoding.UTF8.GetBytes(parts[0]))).ToLowerInvariant();
        if(!Hashing.FixedEqualsHex(parts[1],expected))return false;
        try
        {
            var payload=JsonNode.Parse(Encoding.UTF8.GetString(Convert.FromBase64String(parts[0]))) as JsonObject;
            var device=Text(request,"installationId");if(device.Length==0)device=Text(request,"deviceId");
            if(payload is null||Text(payload,"school")!=actor.SchoolId||Text(payload,"user")!=actor.UserId||
                Text(payload,"device")!=Hashing.Sha256Hex(device)||Text(payload,"credential")!=AttendanceCredential362(actor))return false;
            if(!DateTimeOffset.TryParse(Text(operation,"createdAt"),System.Globalization.CultureInfo.InvariantCulture,System.Globalization.DateTimeStyles.None,out var captured))return false;
            var issued=Number(payload,"issued");var now=DateTimeOffset.UtcNow;
            if(issued<=0||issued>now.ToUnixTimeSeconds()+300||captured.ToUnixTimeSeconds()<issued||captured>now.AddMinutes(5))return false;
            var zone=AttendanceZone362(data);
            var day=TimeZoneInfo.ConvertTime(captured,zone).ToString("yyyy-MM-dd",System.Globalization.CultureInfo.InvariantCulture);
            return day==Text(operation["payload"],"date")&&string.CompareOrdinal(day,TimeZoneInfo.ConvertTime(now,zone).ToString("yyyy-MM-dd",System.Globalization.CultureInfo.InvariantCulture))<=0;
        }
        catch(Exception ex) when(ex is FormatException or System.Text.Json.JsonException or InvalidOperationException or ArgumentException){return false;}
    }
}
