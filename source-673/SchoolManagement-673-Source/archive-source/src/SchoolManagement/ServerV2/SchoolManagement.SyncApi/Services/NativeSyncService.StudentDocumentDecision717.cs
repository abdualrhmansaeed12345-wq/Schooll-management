using System.Text.Json.Nodes;
using Npgsql;
using SchoolManagement.SyncApi.Infrastructure;

namespace SchoolManagement.SyncApi.Services;

internal sealed partial class NativeSyncService
{
    private static readonly (string Table,string Name,string Id)[] RequestGeography717 =
        [("countries","country","countryId"),("governorates","governorate","governorateId"),("directorates","district","directorateId"),("uzlas","subdistrict","uzlaId")];
    private static bool AddressField717(string? field) => field is "country" or "governorate" or "district" or "subdistrict" or "residence" or "street" or "address" or
        "countryId" or "governorateId" or "directorateId" or "uzlaId" or "directorate" or "uzla" or "districtId" or "uzlahId" or "addressDetails";
    // The client can identify a candidate request, never the authoritative pupil, parent or approver.
    private static string? StudentDocumentDecision717(JsonArray changes)
    {
        string? requestId = null;
        var approval = false;
        foreach (var change in changes)
        {
            if (change?["path"] is not JsonArray p) return null;
            if(p.Count==2 && RequestGeography717.Any(g=>g.Table==p[0]?.ToString()) && p[1] is JsonObject {Count:1} selector &&
               change?["beforeExists"]?.ToString()=="false" && change["after"] is JsonObject place && Text(place,"id")==Text(selector,"id"))continue;
            if(p.Count==3 && p[0]?.ToString()=="students" && p[1] is JsonObject {Count:1} student && Text(student,"id").Length>0 && AddressField717(p[2]?.ToString()))continue;
            if (p.Count == 3 && (p[0]?.ToString() is "students" or "users") && p[1] is JsonObject {Count:1} target &&
                Text(target,"id").Length > 0 && p[2]?.ToString() is ("portalDocuments313" or "updatedBy" or "updatedAt" or "name" or "fullName" or "phone" or "mobile" or "surname" or "address" or "country" or "governorate" or "district" or "subdistrict" or "residence" or "street")) continue;
            if (p.Count != 4 || p[0]?.ToString() != "v12" || p[1]?.ToString() != "dataChangeRequests" ||
                p[2] is not JsonObject {Count:1} key || Text(key,"id").Length == 0) return null;
            var id=Text(key,"id");
            if(requestId != null && requestId != id) return null;
            requestId=id;
            if(p[3]?.ToString() is not ("status" or "appliedAt" or "appliedBy" or "approvedBy" or "approvedByName" or "decidedAt" or "field" or "fieldCode" or "targetId" or "targetType" or "previousValue" or "requestedValue")) return null;
            if(p[3]?.ToString()=="status" && (change?["after"]?.ToString() is "معتمد" or "approved" or "موافق" or "مقبول")) approval=true;
        }
        return approval ? requestId : null;
    }

    private static async Task<JsonObject?> ReadStudentDocumentDecision717Async(NpgsqlConnection db,NpgsqlTransaction tx,Actor actor,
        SchoolDocumentStore store,JsonArray changes,string requestId,string operationId,CancellationToken ct)
    {
        Task<JsonArray> Rows(string[] path,string filter,params (string Name,object Value)[] args) =>
            ReadRowsAsync(db,tx,actor.SchoolId,SchoolDocumentStore.Key(path),filter,ct,args);
        var requests=await Rows(["v12","dataChangeRequests"],"entity_id=@id",("id",requestId));
        if(requests.Count!=1 || requests[0] is not JsonObject request || Text(request,"targetType")!="student" ||
           Text(request,"fieldCode") is not ("attachments" or "fullAddress" or "name" or "phone" or "surname" or "address" or "country" or "governorate" or "district" or "subdistrict" or "residence" or "street") || request["attachments"] is not JsonArray {Count:>0 and <=5}) return null;
        var pupil=Text(request,"targetId"); var owner=Text(request,"userId");
        if(pupil.Length==0 || owner.Length==0 || Text(request,"studentId") is {Length:>0} sid && sid!=pupil) return null;
        var users=await Rows(["users"],"entity_id=ANY(@ids) OR payload->>'studentId'=@pupil",("ids",new[]{actor.UserId,owner}),("pupil",pupil));
        var pupilUsers=users.OfType<JsonObject>().Where(u=>Text(u,"studentId")==pupil).Select(u=>Text(u,"id")).ToHashSet(StringComparer.Ordinal);
        var requestedField=Text(request,"fieldCode");
        foreach(var change in changes){
            var path=change!["path"]!.AsArray();
            var place=RequestGeography717.FirstOrDefault(g=>g.Table==path[0]?.ToString());
            if(place.Table is not null && (requestedField!="fullAddress" || Text(request["addressValues"],place.Name).Trim()!=Text(change!["after"],"name")))return null;
            if(path[0]?.ToString() is "students" or "users"){
                var field=path[2]?.ToString();
                if(field is not ("portalDocuments313" or "updatedBy" or "updatedAt") &&
                   !(requestedField=="name" && (field is "name" or "fullName")) &&
                   !(requestedField=="phone" && (field is "phone" or "mobile")) &&
                   !(path[0]?.ToString()=="students" && (field==requestedField || requestedField=="fullAddress" && AddressField717(field))))return null;
            }
            if(path[0]?.ToString()=="students" && Text(path[1],"id")!=pupil ||
               path[0]?.ToString()=="users" && (!pupilUsers.Contains(Text(path[1],"id")) || path[2]?.ToString() is not ("name" or "fullName" or "phone" or "mobile"))) return null;
        }
        var data=await store.ReadAsync(_=>false,ct);
        var year=Text(data["settings"],"academicYearId");if(year.Length==0)return null;
        data["users"]=users;
        data["students"]=await Rows(["students"],"entity_id=@pupil",("pupil",pupil));
        if(requestedField=="fullAddress"){
            if(request["addressValues"] is not JsonObject address || data["students"] is not JsonArray {Count:1} pupils)return null;
            // Match ECMAScript trim exactly when locating an existing place by name. Include old and proposed IDs to detect collisions.
            const string whiteSpace="\u0009\u000a\u000b\u000c\u000d\u0020\u00a0\u1680\u2000\u2001\u2002\u2003\u2004\u2005\u2006\u2007\u2008\u2009\u200a\u2028\u2029\u202f\u205f\u3000\ufeff";
            foreach(var place in RequestGeography717){
                var ids=changes.OfType<JsonObject>().Where(c=>c["path"]?[0]?.ToString()==place.Table)
                    .Select(c=>Text(c["path"]?[1],"id")).Append(Text(pupils[0],place.Id)).Where(x=>x.Length>0).Distinct().ToArray();
                var name=Text(address,place.Name).Trim(whiteSpace.ToCharArray());
                data[place.Table]=await Rows([place.Table],"entity_id=ANY(@ids) OR (@name<>'' AND btrim(payload->>'name',@space)=@name)",("ids",ids),("name",name),("space",whiteSpace));
            }
        }
        var guardian=Text(users.OfType<JsonObject>().SingleOrDefault(u=>Text(u,"id")==owner),"guardianId");
        data["guardians"]=await Rows(["guardians"],"entity_id=@guardian",("guardian",guardian));
        foreach(var table in new[]{"guardianLinks","studentGuardians292"})
            data[table]=await Rows([table],"payload->>'studentId'=@pupil AND payload->>'guardianId'=@guardian",("pupil",pupil),("guardian",guardian));
        data["years"]=await Rows(["years"],"entity_id=@year",("year",year));
        var v12=data["v12"] as JsonObject;if(v12 is null)return null;
        var roles=users.OfType<JsonObject>().Select(u=>Text(u,"role")).Where(role=>role.Length>0).Distinct().ToArray();
        v12["roleTemplates250"]=await Rows(["v12","roleTemplates250"],"entity_id=ANY(@roles)",("roles",roles));
        v12["yearClosings"]=await Rows(["v12","yearClosings"],"payload->>'fromYearId'=@year",("year",year));
        // The one-time name correction rule consults all earlier approved name requests for this pupil.
        v12["dataChangeRequests"]=Text(request,"fieldCode")=="name"?
            await Rows(["v12","dataChangeRequests"],"entity_id=@id OR payload->>'targetType'='student' AND payload->>'targetId'=@pupil AND payload->>'status'=ANY(@approved)",("id",requestId),("pupil",pupil),("approved",new[]{"معتمد","approved","موافق","مقبول"})):requests;
        v12["notifications"]=await Rows(["v12","notifications"],"entity_id=@id OR payload->>'sourceId'=@request",("id","N362-"+operationId+"-"+requestId),("request",requestId));
        return data;
    }
}
