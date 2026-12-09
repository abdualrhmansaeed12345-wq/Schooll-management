using System.Text.Json.Nodes;
using Npgsql;
using SchoolManagement.SyncApi.Infrastructure;
namespace SchoolManagement.SyncApi.Services;
internal sealed partial class NativeSyncService
{
    // Account eligibility follows the authoritative current-year cadre, not the
    // existence of a historical staff row. Do not modify credentials or history.
    private static async Task RequireAnnualStaff594Async(NpgsqlConnection db, NpgsqlTransaction tx, Actor actor, CancellationToken ct)
    {
        var role = Text(actor.User,"role").Trim().ToLowerInvariant();
        if (role is not ("teacher" or "employee" or "معلم" or "مدرس" or "موظف")) return;
        var store = await SchoolDocumentStore.OpenAsync(db,tx,actor.SchoolId,ct);
        var roster = await store.ReadAsync(path => path.Length == 1 && path[0] is "staff" or "staffYears" or "years",ct);
        if (AnnualStaffAllowed594(roster,actor.User)) return;
        throw new ApiProblemException(403,"STAFF_NOT_IN_ACTIVE_YEAR594","هذا الحساب غير مرتبط بكادر فعال في السنة الدراسية الحالية؛ راجع إدارة المدرسة لإضافته إلى الكادر. لم تُحذف بياناته.");
    }
    internal static bool AnnualStaffAllowed594(JsonObject roster, JsonObject user)
    {
        var year = Text(roster["settings"],"academicYearId");
        if (year.Length == 0) year = Rows(roster,"years").FirstOrDefault(r=>Yes(r,"active"))?["id"]?.ToString() ?? "";
        if (year.Length == 0 || roster["staffYears"] is not JsonArray) return true;
        string First(JsonObject row, params string[] fields) => fields.Select(f=>Text(row,f)).FirstOrDefault(s=>s.Length>0)??"";
        var selected = Rows(roster,"staffYears").Where(r=>First(r,"yearId","academicYearId")==year).ToArray();
        if (selected.Length == 0 && Text(roster["settings"],"academicBoundariesVersion").Length == 0) return true; // untouched legacy workspace
        var id = First(user,"staffId","teacherId","employeeId");
        if (id.Length == 0)
        {
            var linked=Rows(roster,"staff").Where(r=>First(r,"userId","accountUserId")==Text(user,"id")).ToArray();
            if(linked.Length==1)id=Text(linked[0],"id");
        }
        if (id.Length==0) return false;
        var inactive = new HashSet<string>(StringComparer.OrdinalIgnoreCase) {"archived","deleted","stopped","withdrawn","inactive","cancelled","notcopied","excluded","terminated","resigned","retired","suspended","draft","rejected","pending","مؤرشف","محذوف","موقوف","منسحب","غير منسوخ","مستبعد","منتهي الخدمة","منتهية خدماته","مفصول","مستقيل","متقاعد","معلق","غير معتمد"};
        bool Live(JsonObject row) => !string.Equals(Text(row,"active"),"false",StringComparison.OrdinalIgnoreCase) && !string.Equals(Text(row,"approved"),"false",StringComparison.OrdinalIgnoreCase) && !Yes(row,"deleted") && !Yes(row,"archived") && !Yes(row,"cancelled") && new[]{"deletedAt","cancelledAt","terminatedAt","serviceEndedAt","suspendedAt"}.All(k=>Text(row,k).Length==0) && new[]{"status","employmentStatus","serviceStatus","approvalStatus"}.All(k=>!inactive.Contains(Text(row,k).Trim()));
        return Rows(roster,"staff").Any(r=>Text(r,"id")==id&&Live(r)) && selected.Any(r=>First(r,"staffId","teacherId","employeeId")==id&&Live(r));
    }
}
