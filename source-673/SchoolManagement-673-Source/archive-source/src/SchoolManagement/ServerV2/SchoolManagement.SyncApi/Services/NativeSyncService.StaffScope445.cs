using System.Text.Json.Nodes;
using Npgsql;

namespace SchoolManagement.SyncApi.Services;

internal sealed partial class NativeSyncService
{
    // This is a read optimization, never an authorization or business guard.
    // No account/template edit or unrelated request may use the lean account
    // view. The actor remains complete and native staff/request replay still runs.
    private static bool StaffAccountReadShape445(JsonArray changes,out string[] requestIds)
    {
        requestIds=[];var ids=new HashSet<string>(StringComparer.Ordinal);var staff=false;
        foreach(var item in changes)
        {
            if(item is not JsonObject c||c["path"] is not JsonArray {Count:>0} p)return false;
            var root=p[0]?.ToString();
            if(root is "staffAttendance" or "staffAttendanceDays" or "staffDeductions" or "leaves")
            {
                if(!(c["beforeExists"]?.ToString()=="false"&&c["afterExists"]?.ToString()=="true"&&c["after"] is JsonArray {Count:0}))staff=true;
                continue;
            }
            if(root!="v12"||p.Count<2)return false;
            if(p[1]?.ToString()=="leaveRequests")
            {
                // Scalar decisions carry no trusted staff identity. Prove it
                // from the stored request in the same school transaction below.
                if(p.Count!=4||p[2] is not JsonObject key||string.IsNullOrWhiteSpace(key["id"]?.ToString())||
                   p[3]?.ToString() is not ("status" or "approvedBy" or "approvedByName" or "decidedAt"))return false;
                ids.Add(key["id"]!.ToString());continue;
            }
            if(p[1]?.ToString() is not ("operationLedger" or "notifications" or "auditChain" or "operationCount" or "schoolLicenseUsage"))return false;
        }
        requestIds=ids.ToArray();return staff||requestIds.Length>0;
    }

    private static async Task<bool> StaffAccountRead445Async(NpgsqlConnection db,NpgsqlTransaction tx,Actor actor,JsonArray changes,CancellationToken ct)
    {
        if(!StaffAccountReadShape445(changes,out var ids))return false;
        if(ids.Length==0)return true;
        var requests=await ReadRowsAsync(db,tx,actor.SchoolId,"[\"v12\",\"leaveRequests\"]","entity_id=ANY(@ids)",ct,("ids",ids));
        if(requests.Count!=ids.Length)return false;
        var expected=ids.ToHashSet(StringComparer.Ordinal);
        foreach(var request in requests)
            if(request is not JsonObject r||string.IsNullOrWhiteSpace(r["staffId"]?.ToString())||!string.IsNullOrEmpty(r["studentId"]?.ToString())||!expected.Remove(r["id"]?.ToString()??""))return false;
        return expected.Count==0;
    }
}
