using System.Text.Json;
using System.Text.Json.Nodes;
using SchoolManagement.SyncApi.Infrastructure;

namespace SchoolManagement.SyncApi.Services;

internal sealed partial class NativeSyncService
{
    private static void ValidateProtectedAdministrators720(JsonObject before,JsonObject after,Actor actor)
    {
        var old=Rows(before,"users").ToDictionary(u=>Text(u,"id"),StringComparer.Ordinal);
        var next=Rows(after,"users").ToDictionary(u=>Text(u,"id"),StringComparer.Ordinal);
        foreach(var (id,prior) in old)
        {
            if(!SystemAdministrator720(prior))continue;
            if(!next.TryGetValue(id,out var account) || !SystemAdministrator720(account) ||
               !string.Equals(Text(prior,"branchId"),Text(account,"branchId"),StringComparison.Ordinal) ||
               !string.Equals(Text(prior,"role"),Text(account,"role"),StringComparison.Ordinal) &&
                    !(Text(account,"role")=="admin" && Text(prior,"role") is "مدير" or "مدير النظام") ||
               Yes(prior,"isFullAdmin") && !Yes(account,"isFullAdmin") ||
               Text(prior,"dataScope").Length>0 && Text(prior,"dataScope")!=Text(account,"dataScope") ||
               prior["active"]?.GetValueKind()!=JsonValueKind.False && account["active"]?.GetValueKind()==JsonValueKind.False ||
               !Yes(prior,"disabled") && Yes(account,"disabled") ||
               Text(prior,"deletedAt").Length==0 && Text(account,"deletedAt").Length>0 ||
               Text(prior,"accountStatus")!=Text(account,"accountStatus") && Text(account,"accountStatus") is "blocked" or "disabled" or "deleted" ||
               Text(prior,"blockedUntil")!=Text(account,"blockedUntil") && DateTimeOffset.TryParse(Text(account,"blockedUntil"),out var until) && until>DateTimeOffset.UtcNow ||
               Yes(prior,"schoolKeyFirstDevice720") && !Yes(account,"schoolKeyFirstDevice720"))
                throw new ApiProblemException(409,"PROTECTED_ADMIN_ACCOUNT","لا يمكن تعطيل حساب مدير النظام المحمي أو تغيير هويته أو دوره.");
            if(id!=actor.UserId && (!string.Equals(Text(prior,"username"),Text(account,"username"),StringComparison.OrdinalIgnoreCase) ||
               !JsonNode.DeepEquals(prior["passwordHash"],account["passwordHash"]) || !JsonNode.DeepEquals(prior["passwordSalt"],account["passwordSalt"])))
                throw new ApiProblemException(403,"PROTECTED_ADMIN_CREDENTIAL","يغيّر مدير النظام بيانات دخوله من حسابه.");
        }
        foreach(var (id,account) in next)
            if(Text(account,"username").Equals("admin",StringComparison.OrdinalIgnoreCase) && old.Count>0 &&
               (!old.TryGetValue(id,out var prior) || !Text(prior,"username").Equals("admin",StringComparison.OrdinalIgnoreCase)))
                throw new ApiProblemException(409,"RESERVED_ADMIN_USERNAME","اسم الدخول admin محجوز لحساب الإدارة الأصلي.");
    }
}
