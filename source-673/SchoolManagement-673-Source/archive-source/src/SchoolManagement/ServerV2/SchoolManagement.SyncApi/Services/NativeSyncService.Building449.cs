using System.Text.Json.Nodes;
using Npgsql;
using SchoolManagement.SyncApi.Infrastructure;

namespace SchoolManagement.SyncApi.Services;

internal sealed partial class NativeSyncService
{
    private static async Task ValidateBuildingCapacity474Async(NpgsqlConnection db,NpgsqlTransaction tx,Actor actor,JsonObject after,JsonArray changes,CancellationToken ct)
    {
        var ids=changes.OfType<JsonObject>().Where(c=>c["path"] is JsonArray{Count:>=2} p&&p[0]?.ToString()=="schoolRooms"&&p[1] is JsonObject)
            .Select(c=>Text(c["path"]![1],"id")).Distinct(StringComparer.Ordinal);
        // Do not load student bodies/photos to validate a room. Count the
        // authoritative persisted enrolments (legacy students as fallback)
        // under the same school lock as the write. The native guard separately
        // checks every new/changed class in the candidate transaction image.
        const string sql="""
            WITH linked AS (
                SELECT payload FROM school_records WHERE school_id=@school AND collection_path='["classes"]'
                AND payload->>'roomId'=@room AND COALESCE(payload->>'active','true')<>'false'
                AND COALESCE(payload->>'deletedAt','')='' AND COALESCE(payload->>'deleted','false')<>'true'
            ), required AS (
                SELECT c.payload,
                (SELECT COUNT(DISTINCT e.payload->>'studentId') FROM school_records e
                    WHERE e.school_id=@school AND e.collection_path='["enrollments"]'
                    AND e.payload->>'classId'=c.payload->>'id'
                    AND (COALESCE(e.payload->>'yearId','')='' OR e.payload->>'yearId'=COALESCE(c.payload->>'yearId',c.payload->>'academicYearId'))
                    AND COALESCE(e.payload->>'active','true')<>'false' AND COALESCE(e.payload->>'deletedAt','')=''
                    AND COALESCE(e.payload->>'status','') NOT IN ('archived','deleted','cancelled','مؤرشف','محذوف')) AS enrolled,
                (SELECT COUNT(*) FROM school_records s WHERE s.school_id=@school AND s.collection_path='["students"]'
                    AND COALESCE(NULLIF(s.payload->>'classId',''),s.payload->>'classroomId')=c.payload->>'id'
                    AND COALESCE(s.payload->>'active','true')<>'false' AND COALESCE(s.payload->>'deletedAt','')=''
                    AND COALESCE(s.payload->>'status','') NOT IN ('archived','deleted','cancelled','مؤرشف','محذوف')) AS legacy_students
                FROM linked c
            ) SELECT COALESCE(MAX(GREATEST(
                CASE WHEN payload->>'capacity' ~ '^[0-9]+([.][0-9]+)?$' THEN (payload->>'capacity')::numeric ELSE 0 END,
                CASE WHEN enrolled>0 THEN enrolled ELSE legacy_students END)),0) FROM required
            """;
        foreach(var id in ids)
        {
            var room=Rows(after,"schoolRooms").SingleOrDefault(r=>Text(r,"id")==id);if(room is null)continue;
            await using var cmd=Command(db,tx,sql,("school",actor.SchoolId),("room",id));
            var required=Convert.ToDecimal(await cmd.ExecuteScalarAsync(ct),System.Globalization.CultureInfo.InvariantCulture);
            if(Money(room["capacity"])<required)throw new ApiProblemException(409,"BUILDING_CAPACITY_IN_USE","سعة القاعة أقل من سعة شعبتها أو عدد طلابها المحفوظين؛ عدّل ربط الشعبة أو سعتها أولًا.");
        }
    }

    private static async Task ValidateBuildingDeletion449Async(NpgsqlConnection db,NpgsqlTransaction tx,Actor actor,JsonArray changes,string operationId,string device,CancellationToken ct)
    {
        foreach(var change in changes.OfType<JsonObject>().Where(c=>c["path"]?[0]?.ToString() is "schoolRooms" or "schoolFloors"))
        {
            var path=change["path"]!.AsArray();
            if(path.Count==1&&!Yes(change,"beforeExists")&&Yes(change,"afterExists")&&change["after"] is JsonArray{Count:0})continue;
            // Creation/field edits have passed the complete native building
            // contract. The historical-reference barrier below is for deletion.
            if(Yes(change,"afterExists"))continue;
            if(path.Count!=2||path[1] is not JsonObject selector||selector["id"] is not JsonValue||!Yes(change,"beforeExists")||Yes(change,"afterExists")||change["before"] is not JsonObject original||Text(original,"id")!=Text(selector,"id"))
                throw new ApiProblemException(409,"BUILDING_DELETE_GUARD_REQUIRED","مزامنة القاعات والأدوار تقبل حذف سجل موجود غير مرتبط فقط.");
            var table=path[0]!.ToString();var id=Text(selector,"id");
            if(id.Length is <1 or >200)throw new ApiProblemException(400,"INVALID_BUILDING_ID","هوية القاعة أو الدور غير صالحة.");
            var fields=table=="schoolRooms"?"@.key == \"roomId\" || @.key == \"classroomRoomId\" || @.key == \"roomIds\"":"@.key == \"floorId\" || @.key == \"floorIds\"";
            var query="strict $.** ? (@.type() == \"object\").keyvalue() ? ("+fields+").value.** ? ((@.type() == \"string\" || @.type() == \"number\") && (@ == $id || @ == $number))";
            JsonNode? numeric=null;
            try{var value=JsonNode.Parse(id);if(value is JsonValue number&&number.TryGetValue<System.Text.Json.JsonElement>(out var element)&&element.ValueKind==System.Text.Json.JsonValueKind.Number&&value.ToJsonString()==id)numeric=value;}
            catch(System.Text.Json.JsonException){/* An ordinary nonnumeric identity is matched as its exact string. */}
            var variables=new JsonObject{["id"]=id,["number"]=numeric};
            // The school's existing write lock and transaction protect both the
            // authoritative witness and deletion. No deleted/year filter and no
            // client-provided reference list can hide historical uses. Only a
            // boolean leaves SQL, even when five years of records are present.
            await using(var reference=Command(db,tx,"SELECT EXISTS(SELECT 1 FROM (SELECT payload AS body FROM school_records WHERE school_id=@school UNION ALL SELECT metadata FROM school_documents WHERE school_id=@school UNION ALL SELECT payload FROM audit_log WHERE school_id=@school UNION ALL SELECT changes FROM native_changes WHERE school_id=@school) AS historical WHERE jsonb_path_exists(body,@path::jsonpath,@vars::jsonb))",("school",actor.SchoolId),("path",query),("vars",variables.ToJsonString())))
                if(await reference.ExecuteScalarAsync(ct) is true)
                    throw new ApiProblemException(409,"BUILDING_HISTORICAL_REFERENCE","لا يمكن حذف القاعة أو الدور لوجود ارتباط حالي أو تاريخي؛ احتفظ بالتعريف ولا تحذف مرجع السجلات السابقة.");
            // The legacy audit index is UUID, while native operation IDs are
            // immutable text. Derive only its index UUID; retain the exact
            // native ID/change in the payload and hash/device in its receipt.
            var auditId=new Guid(System.Security.Cryptography.SHA256.HashData(System.Text.Encoding.UTF8.GetBytes(operationId)).AsSpan(0,16));
            var auditPayload=new JsonObject{["nativeOperationId"]=operationId,["change"]=change.DeepClone()};
            await using var audit=Command(db,tx,"INSERT INTO audit_log(school_id,revision,operation_id,user_id,device_id,entity_type,entity_id,action,payload,created_at) VALUES(@school,@revision,@op,@user,@device,@entity,@id,'Delete',@payload::jsonb,now())",("school",actor.SchoolId),("revision",actor.Revision+1),("op",auditId),("user",actor.UserId),("device",device),("entity",table),("id",id),("payload",auditPayload.ToJsonString()));
            await audit.ExecuteNonQueryAsync(ct);
        }
    }
}
