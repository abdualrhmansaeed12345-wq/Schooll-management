using System;
using System.IO;
using System.Linq;
using System.Text.Json;
using System.Text.RegularExpressions;
namespace SchoolManagement.Mobile;

// The only caller is the native verified HTTPS login transport. This helper
// validates identity; it is not a public admission endpoint or a license key.
internal static class HostedLoginAdmission588
{
    private static string Text(JsonElement obj,string field)=>WorkspacePolicy.Text(obj,field);
    private static bool Yes(JsonElement obj,string field)=>obj.ValueKind==JsonValueKind.Object&&obj.TryGetProperty(field,out var value)&&value.ValueKind==JsonValueKind.True;
    private static bool No(JsonElement obj,string field)=>obj.ValueKind==JsonValueKind.Object&&obj.TryGetProperty(field,out var value)&&value.ValueKind==JsonValueKind.False;
    private static bool Same(string a,string b)=>string.Equals(a,b,StringComparison.OrdinalIgnoreCase);
    private static bool Active(JsonElement u)=>u.ValueKind==JsonValueKind.Object&&Text(u,"id").Length>0&&!No(u,"active")&&!Yes(u,"deleted")&&Text(u,"deletedAt").Length==0;
    private static bool ManagerGrant(JsonElement r,JsonElement user)=>WorkspacePolicy.Manager495(user)&&Yes(r,"adminKeyVerified")&&Yes(r,"syncAuthorized")&&Text(r,"passwordOnlyLogin461Version")=="1"&&Text(r,"managerFirstDeviceKey499Version")=="1"&&Text(r,"managerCredential375Version")=="1"&&Regex.IsMatch(Text(r,"managerCredential375"),@"\AMG375-[a-f0-9]{64}\z");
    // Public routing metadata must never require an admission for a school's data.
    // Only exact, credential-free requests qualify; all other actions keep the gate.
    internal static bool PublicDiscovery635(string request)
    {
        using var doc=JsonDocument.Parse(request);
        var q=doc.RootElement;
        if(q.ValueKind!=JsonValueKind.Object || q.EnumerateObject().Any(p=>p.Name is not ("action" or "schoolId"))) return false;
        var action=Text(q,"action");var school=Text(q,"schoolId");
        if(action=="health")return school.Length==0||WorkspacePolicy.ValidSchool(school);
        return action=="account_route"&&WorkspacePolicy.ValidSchool(school);
    }
    internal static bool IsIdentityOrAuthorizationOnly(string response)
    {
        using var parsed=JsonDocument.Parse(response);var r=parsed.RootElement;
        return Yes(r,"ok")&&Yes(r,"accountAuthenticated")&&
            !r.TryGetProperty("database",out _)&&!r.TryGetProperty("data",out _)&&!r.TryGetProperty("pagedBootstrap",out _)&&!r.TryGetProperty("transfer",out _)&&
            ((No(r,"syncAuthorized")&&Text(r,"access")=="admin-account-only")||(Yes(r,"syncAuthorized")&&Yes(r,"authorizationOnly")));
    }
    internal static void AssertResponse(string request,string response,string school)
    {
        using var qdoc=JsonDocument.Parse(request);using var rdoc=JsonDocument.Parse(response);
        var q=qdoc.RootElement;var r=rdoc.RootElement;
        var username=Text(q,"username").Trim();
        if(Text(q,"action")!="account_login"||Text(q,"schoolId")!=school||Text(r,"schoolId")!=school||
            Text(q,"password").Length==0||username.Length==0||!Yes(r,"ok")||!Yes(r,"accountAuthenticated")||
            !r.TryGetProperty("user",out var user)||!Active(user)||!Same(Text(user,"username").Trim(),username))
            throw new InvalidDataException("استجابة اعتماد الاستضافة لا تطابق الحساب والمدرسة.");
        if(IsIdentityOrAuthorizationOnly(response))
        {
            if(!WorkspacePolicy.Manager495(user)||Yes(r,"authorizationOnly")&&!ManagerGrant(r,user))
                throw new InvalidDataException("لم يثبت الخادم اعتماد حساب المدير.");
            return;
        }
        if(!Yes(r,"syncAuthorized")||(!Yes(r,"scoped")&&!No(r,"scoped"))||
            (No(r,"scoped")&&!ManagerGrant(r,user))||(Yes(r,"scoped")&&WorkspacePolicy.Manager495(user)))
            throw new InvalidDataException("لم يثبت الخادم نطاق الحساب أو اعتماد المدير.");
        if(r.TryGetProperty("database",out var data))
        {
            if(data.ValueKind!=JsonValueKind.Object||WorkspacePolicy.Demo(data)||WorkspacePolicy.School(data)!=school||
                !data.TryGetProperty("users",out var users)||users.ValueKind!=JsonValueKind.Array||
                !users.EnumerateArray().Any(u=>Active(u)&&Text(u,"id")==Text(user,"id")&&Same(Text(u,"username").Trim(),username)))
                throw new InvalidDataException("نسخة الاستضافة لا تطابق الحساب والمدرسة.");
        }
        else if(!No(r,"scoped")||!r.TryGetProperty("pagedBootstrap",out var manifest)||manifest.ValueKind!=JsonValueKind.Object)
            throw new InvalidDataException("لم تصل نسخة استضافة متحققة.");
    }
}