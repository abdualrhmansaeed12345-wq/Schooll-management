using System.Text.Json.Nodes;
using Npgsql;
using SchoolManagement.SyncApi.Infrastructure;

namespace SchoolManagement.SyncApi.Services;

internal sealed partial class NativeSyncService
{
    private static readonly string[] RegistrationDefinitions399 = ["registrationPeriods","gradeLevels292","academicStages292","classCurricula","feePlans","feeRangePlans","schoolBooks","bookPriceRules","schoolWarehouses","buses","routes","currencies"];
    private static async Task ReadRegistrationContext399Async(NpgsqlConnection db,NpgsqlTransaction tx,Actor actor,SchoolDocumentStore store,JsonObject data,string[] students,CancellationToken ct,string excludeRequest="")
    {
        var definitions=await store.ReadAsync(path=>RegistrationDefinitions399.Contains(path[^1]),ct);
        foreach(var key in RegistrationDefinitions399)
        {
            var parent=key=="registrationPeriods"?data["v12"]!.AsObject():data;
            parent[key]=(key=="registrationPeriods"?definitions["v12"]?[key]:definitions[key])?.DeepClone()??new JsonArray();
        }
        // Previous-year eligibility reads only this family's pupils. Public
        // projections return the result, never unpublished historical grades.
        if(Text(data["settings"],"usagePolicy617")=="financial-administrative")
        {
            var targetYears=NestedRows(data,"registrationPeriods").Select(p=>Text(p,"yearId")).Where(id=>id.Length>0).Distinct().ToArray();
            var sourceYears=NestedRows(data,"registrationPeriods").Select(p=>Text(p,"previousYearId")).Where(id=>id.Length>0).Distinct().ToArray();
            data["yearTransitions"]=await ReadRowsAsync(db,tx,actor.SchoolId,SchoolDocumentStore.Key(["yearTransitions"]),
                "student_id=ANY(@students) AND payload->>'targetYearId'=ANY(@targetYears) AND payload->>'sourceYearId'=ANY(@sourceYears)",
                ct,("students",students),("targetYears",targetYears),("sourceYears",sourceYears));
        }
        else
        {
            foreach(var key in new[]{"grades","monthlyAssessments"})
                data[key]=await ReadRowsAsync(db,tx,actor.SchoolId,SchoolDocumentStore.Key([key]),"student_id=ANY(@students)",ct,("students",students));
        }
        // Closure status influences historical grade policy. Read its small
        // authoritative flags, never its financial report or school snapshot.
        await using(var cmd=Command(db,tx,"SELECT jsonb_build_object('id',payload->'id','fromYearId',payload->'fromYearId','status',payload->'status','active',payload->'active','deletedAt',payload->'deletedAt')::text FROM school_records WHERE school_id=@school AND collection_path='[\"v12\",\"yearClosings\"]' ORDER BY position",("school",actor.SchoolId)))
        {
            var closings=new JsonArray();await using var reader=await cmd.ExecuteReaderAsync(ct);while(await reader.ReadAsync(ct))closings.Add(JsonNode.Parse(reader.GetString(0)));data["v12"]!["yearClosings"]=closings;
        }
        const string occupied="""
            SELECT year_id,class_id,count(DISTINCT student_id) FROM (
              SELECT year_id,class_id,student_id FROM school_records WHERE school_id=@school AND collection_path='["enrollments"]'
                AND COALESCE(payload->>'active','true')<>'false' AND COALESCE(payload->>'cancelled','false')<>'true'
                AND COALESCE(payload->>'cancelledAt','')='' AND COALESCE(payload->>'deletedAt','')=''
                AND lower(trim(COALESCE(payload->>'status',''))) NOT IN ('cancelled','canceled','voided','deleted','excluded','notcopied','ملغى','ملغي','محذوف','غير منسوخ')
              UNION
              SELECT year_id,class_id,student_id FROM school_records WHERE school_id=@school AND collection_path='["v12","registrationRequests"]'
                AND payload->>'status'='pending' AND entity_id<>@exclude
            ) seats WHERE student_id<>'' GROUP BY year_id,class_id
            """;
        var counts=new JsonObject();
        await using(var cmd=Command(db,tx,occupied,("school",actor.SchoolId),("exclude",excludeRequest)))
        {
            await using var reader=await cmd.ExecuteReaderAsync(ct);
            while(await reader.ReadAsync(ct)){var year=reader.GetString(0);counts[year]??=new JsonObject();counts[year]![reader.GetString(1)]=reader.GetInt64(2);}
        }
        // Explicit zeroes prevent a fallback to partial enrollment lists.
        foreach(var period in NestedRows(data,"registrationPeriods"))foreach(var clazz in Rows(data,"classes"))
        {var year=Text(period,"yearId");counts[year]??=new JsonObject();counts[year]![Text(clazz,"id")]??=JsonValue.Create(0);}
        data["v12"]!["registrationSeatCounts"]=counts;
        // Projection may quote a family's own pending request again. A seat
        // is subtractable only when that request is its sole school-wide
        // witness; the family's partial enrollment/request lists cannot prove
        // this. These internal witnesses are never stored or projected.
        var credits404=new JsonObject();
        var openYears404=NestedRows(data,"registrationPeriods")
            .Where(period=>Yes(period,"open")&&Text(period,"deletedAt")==""&&!Text(period,"active").Equals("false",StringComparison.OrdinalIgnoreCase))
            .Select(period=>Text(period,"yearId")).Where(id=>id.Length>0).Distinct().ToArray();
        if(excludeRequest.Length==0&&students.Length>0&&openYears404.Length>0)
        {
            const string seatCredits404="""
                SELECT r.entity_id, CASE WHEN r.student_id<>'' AND r.year_id<>'' AND r.class_id<>''
                  AND NOT EXISTS (
                    SELECT 1 FROM school_records e WHERE e.school_id=r.school_id
                      AND e.student_id=r.student_id AND e.year_id=r.year_id AND e.class_id=r.class_id
                      AND e.collection_path='["enrollments"]'
                      AND COALESCE(e.payload->>'active','true')<>'false' AND COALESCE(e.payload->>'cancelled','false')<>'true'
                      AND COALESCE(e.payload->>'cancelledAt','')='' AND COALESCE(e.payload->>'deletedAt','')=''
                      AND lower(trim(COALESCE(e.payload->>'status',''))) NOT IN ('cancelled','canceled','voided','deleted','excluded','notcopied','ملغى','ملغي','محذوف','غير منسوخ')
                  ) AND NOT EXISTS (
                    SELECT 1 FROM school_records q WHERE q.school_id=r.school_id
                      AND q.student_id=r.student_id AND q.year_id=r.year_id AND q.class_id=r.class_id
                      AND q.collection_path='["v12","registrationRequests"]'
                      AND q.payload->>'status'='pending' AND q.entity_id<>r.entity_id
                  ) THEN 1 ELSE 0 END
                FROM school_records r WHERE r.school_id=@school
                  AND r.collection_path='["v12","registrationRequests"]' AND r.payload->>'status'='pending'
                  AND r.payload->>'userId'=@user AND r.student_id=ANY(@students)
                  -- Canonical requests reserve a year/class seat and do not store periodId.
                  AND r.year_id=ANY(@years)
                """;
            await using var cmd=Command(db,tx,seatCredits404,("school",actor.SchoolId),("user",actor.UserId),("students",students),("years",openYears404));
            await using var reader=await cmd.ExecuteReaderAsync(ct);
            while(await reader.ReadAsync(ct))credits404[reader.GetString(0)]=reader.GetInt32(1);
        }
        data["v12"]!["registrationSeatCredits404"]=credits404;
    }
    private static async Task<string> RegistrationProof399Async(NpgsqlConnection db,NpgsqlTransaction tx,Actor actor,JsonObject operation,JsonObject before,CancellationToken ct)
    {
        var payload=operation["payload"] as JsonObject??new JsonObject();
        if(Text(operation,"type")=="registration_cancel"||!decimal.TryParse(Text(payload,"paidAmount"),System.Globalization.NumberStyles.Number,System.Globalization.CultureInfo.InvariantCulture,out var paid)||paid<=0)return "";
        if(Text(payload,"proofData").Length>0)return await StorePaymentProof361Async(db,tx,actor,operation,ct);
        var prior=NestedRows(before,"registrationRequests").SingleOrDefault(r=>Text(r,"id")==Text(payload,"requestId"));
        if(Text(operation,"type")!="registration_edit"||prior is null||Text(prior,"userId")!=actor.UserId||Text(prior,"status")!="pending"||Text(prior,"proofId")!=Text(payload,"proofId"))
            throw new ApiProblemException(400,"PAYMENT_PROOF_INVALID","أرفق إثبات التحويل المطابق لطلب التسجيل.");
        await using var cmd=Command(db,tx,"SELECT 1 FROM native_online_proofs WHERE school_id=@school AND proof_id=@id",("school",actor.SchoolId),("id",Text(prior,"proofId")));
        if(await cmd.ExecuteScalarAsync(ct) is null)throw new ApiProblemException(400,"PAYMENT_PROOF_NOT_FOUND","إثبات التحويل الأصلي غير موجود؛ أرفقه قبل تعديل الطلب.");
        return Text(prior,"proofId");
    }
}
