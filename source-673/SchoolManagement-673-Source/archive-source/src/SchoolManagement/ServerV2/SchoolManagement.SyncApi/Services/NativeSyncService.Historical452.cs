using System.Globalization;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using System.Text.RegularExpressions;
using Npgsql;
using SchoolManagement.SyncApi.Infrastructure;

namespace SchoolManagement.SyncApi.Services;

internal sealed partial class NativeSyncService
{
    private static readonly HashSet<string> HistoricalRoots452 = new(new[] {
        "years","classes","subjects","classSubjects","students","enrollments","grades",
        "academicHistory","historicalResultImports","guardians","studentGuardians292"
    },StringComparer.Ordinal);

    // This selector only chooses a bounded read. Authoritative identity, exact
    // request/receipt and every business effect are rechecked by the shared core.
    private static JsonArray? HistoricalCommands452(JsonArray changes)
    {
        static bool Reserved(JsonNode? node) => node?.ToString().StartsWith("HIST452-",StringComparison.Ordinal)==true;
        var selected=changes.OfType<JsonObject>().Where(c=>c["path"] is JsonArray {Count:>=2} p&&p[0]?.ToString()=="v12"&&p[1]?.ToString()=="operationLedger"&&
            (c["after"] is JsonObject afterReceipt452&&Text(afterReceipt452,"kind")=="historicalResults452"||c["before"] is JsonObject beforeReceipt452&&Text(beforeReceipt452,"kind")=="historicalResults452"||p.Count>2&&p[2] is JsonObject key&&Reserved(key["id"]))).ToArray();
        var historicalRows=changes.OfType<JsonObject>().Any(c=>c["path"]?[0]?.ToString() is "academicHistory" or "historicalResultImports"&&!EmptyInitialization(c));
        if(selected.Length==0)
        {
            if(historicalRows&&!YearCreationGraph389(changes)&&!changes.OfType<JsonObject>().Any(c=>c["path"]?[0]?.ToString()=="v12"&&c["path"]?[1]?.ToString() is "yearClosings" or "yearReopenings"))throw new ApiProblemException(409,"HISTORICAL_IMPORT_GUARD_REQUIRED","السجل التاريخي يحتاج أمر اعتماد النتائج المتحقق كاملًا.");
            return null;
        }
        if(selected.Length>32)throw new ApiProblemException(413,"HISTORICAL_IMPORT_TOO_LARGE","الدفعة التاريخية تتجاوز 32 اعتمادًا.");
        var requests=new JsonArray();long requestBytes=0;
        foreach(var selectedChange in selected)
        {
            if(selectedChange["path"] is not JsonArray {Count:3} path||path[2] is not JsonObject {Count:1} id||
               !Reserved(id["id"])||Yes(selectedChange,"beforeExists")||!Yes(selectedChange,"afterExists")||selectedChange["after"] is not JsonObject receipt||
               Text(receipt,"kind")!="historicalResults452"||Text(receipt,"action")!="importHistoricalResults"||Text(receipt,"id")!=Text(id,"id")||receipt["request"] is not JsonObject request||Text(request,"commandId")!=Text(receipt,"id"))
                throw new ApiProblemException(409,"HISTORICAL_IMPORT_GUARD_REQUIRED","هوية اعتماد النتائج التاريخية أو نطاقها غير صالح.");
            var size=Encoding.UTF8.GetByteCount(request.ToJsonString(new JsonSerializerOptions{Encoder=System.Text.Encodings.Web.JavaScriptEncoder.UnsafeRelaxedJsonEscaping}));requestBytes+=size;
            if(size>2*1024*1024||requestBytes>8*1024*1024)throw new ApiProblemException(413,"HISTORICAL_IMPORT_TOO_LARGE","حجم طلب الاستيراد يتجاوز ميزانية الاعتماد؛ قسم الكشوف قبل الحفظ.");
            requests.Add(request.DeepClone());
        }
        foreach(var item in changes)
        {
            if(item is not JsonObject change||change["path"] is not JsonArray {Count:>0} p)
                throw new ApiProblemException(400,"INVALID_CHANGE","مسار الاستيراد غير صالح.");
            var root=p[0]?.ToString()??"";
            if(root=="users")
            {
                if(p.Count==3&&p[1] is JsonObject {Count:1} userKey&&Text(userKey,"id").Length>0&&p[2]?.ToString() is "studentIds" or "guardianId"&&Yes(change,"afterExists"))continue;
                throw new ApiProblemException(409,"HISTORICAL_IMPORT_USER_SCOPE","الاستيراد لا ينشئ حسابًا أو يغير صلاحياته؛ يُحدّث روابط الأسرة المتحققة فقط.");
            }
            if(HistoricalRoots452.Contains(root)||root is "v6AuditLog" or "v6StudentClassSnapshot"||root=="v12"&&p.Count>1&&p[1]?.ToString() is "operationLedger" or "auditChain" or "operationCount" or "schoolLicenseUsage")continue;
            throw new ApiProblemException(409,"HISTORICAL_IMPORT_MIXED_DOMAIN","لا يدمج اعتماد النتائج التاريخية حسابات أو إعدادات أو عمليات مالية.");
        }
        return requests;
    }

    private static string HistoricalYearKey452(string name)
    {
        name=Regex.Replace(name,"[٠-٩۰-۹]",m=>(m.Value[0]>='۰'?m.Value[0]-'۰':m.Value[0]-'٠').ToString(CultureInfo.InvariantCulture));
        var match=Regex.Match(name.Trim(),@"^((?:19|20)\d{2})\s*[/-]\s*((?:19|20)\d{2})$");
        return match.Success?match.Groups[1].Value+"/"+match.Groups[2].Value:"";
    }

    private static async Task SyncHistoricalFamilyAccounts452Async(NpgsqlConnection db,NpgsqlTransaction tx,Actor actor,JsonObject before,JsonObject after,JsonArray changes,CancellationToken ct)
    {
        // Called only after the trusted replay returns historicalImport452.
        // The generic account rebuild deliberately accepts complete snapshots;
        // it must never receive this read-only permission/credential projection.
        // Existing authentication columns and every unrelated account stay put.
        var old=Rows(before,"users").ToDictionary(user=>Text(user,"id"),StringComparer.Ordinal);
        var current=Rows(after,"users").ToDictionary(user=>Text(user,"id"),StringComparer.Ordinal);
        var patches=new Dictionary<string,JsonObject>(StringComparer.Ordinal);
        foreach(var change in changes.OfType<JsonObject>().Where(change=>change["path"]?[0]?.ToString()=="users"))
        {
            if(change["path"] is not JsonArray {Count:3} path||path[1] is not JsonObject {Count:1} key||
               path[2]?.ToString() is not ("studentIds" or "guardianId")||!Yes(change,"afterExists"))
                throw new ApiProblemException(409,"HISTORICAL_IMPORT_USER_SCOPE","اعتماد النتائج لا يغيّر حسابًا خارج روابط أسرته المتحققة.");
            var id=Text(key,"id");var field=path[2]!.ToString();
            if(!old.ContainsKey(id)||!current.TryGetValue(id,out var user)||!user.ContainsKey(field)||!JsonNode.DeepEquals(user[field],change["after"]))
                throw new ApiProblemException(409,"HISTORICAL_IMPORT_USER_SCOPE","مرآة علاقة الأسرة لا تطابق الحساب الموجود.");
            if(!patches.TryGetValue(id,out var patch))patches[id]=patch=new JsonObject();patch[field]=user[field]?.DeepClone();
        }
        foreach(var (id,patch) in patches)
        {
            await using var command=Command(db,tx,"UPDATE school_accounts SET payload=payload||@patch::jsonb WHERE school_id=@school AND user_id=@user",("school",actor.SchoolId),("user",id),("patch",patch.ToJsonString()));
            var count=await command.ExecuteNonQueryAsync(ct);var user=current[id];
            if(count!=1&&Text(user,"deletedAt").Length==0&&(!user.ContainsKey("active")||Yes(user,"active")))
                throw new ApiProblemException(409,"HISTORICAL_ACCOUNT_MIRROR_MISSING","فهرس الحساب المرتبط بالأسرة غير مكتمل؛ لم تُعتمد نتائج جزئية.");
        }
    }

    private static async Task<JsonObject> ReadHistoricalScope452Async(NpgsqlConnection db,NpgsqlTransaction tx,Actor actor,SchoolDocumentStore store,JsonArray changes,JsonArray requests,CancellationToken ct)
    {
        if(!actor.Admin||requests.Any(request=>Text(request,"schoolId")!=actor.SchoolId))
            throw new ApiProblemException(403,"HISTORICAL_IMPORT_FORBIDDEN","اعتماد النتائج يحتاج مدير المدرسة الكامل ورمز مدرسته الموثق.");
        var definitions=new HashSet<string>(new[]{"years","financialYears","classes","subjects","classSubjects","branches","branches250","roleTemplates","roleTemplates250"},StringComparer.Ordinal);
        var data=await store.ReadAsync(path=>definitions.Contains(path[^1]),ct);
        data["users"]=new JsonArray(actor.User.DeepClone());data["v12"]??=new JsonObject();
        var targetIds=requests.Select(request=>Text(request,"yearId")).Where(value=>value.Length>0).ToHashSet(StringComparer.Ordinal);
        var labels=requests.Select(request=>HistoricalYearKey452(Text(request,"newYearLabel"))).Where(value=>value.Length>0).ToHashSet(StringComparer.Ordinal);
        var years=Rows(data,"years").Where(y=>targetIds.Contains(Text(y,"id"))||labels.Contains(HistoricalYearKey452(Text(y,"name")))).Select(y=>Text(y,"id")).Concat(targetIds).Distinct(StringComparer.Ordinal).ToArray();
        var touched=new Dictionary<string,HashSet<string>>(StringComparer.Ordinal);
        foreach(var c in changes.OfType<JsonObject>())
        {
            var p=c["path"]!.AsArray();var nested=p[0]?.ToString()=="v12";var offset=nested?2:1;
            if(p.Count<=offset||p[offset] is not JsonObject key)continue;
            var table=p[offset-1]!.ToString();if(!touched.TryGetValue(table,out var ids))touched[table]=ids=new(StringComparer.Ordinal);ids.Add(Text(key,"id"));
        }
        string[] Ids(string table)=>touched.TryGetValue(table,out var ids)?ids.ToArray():[];
        long bytes=Encoding.UTF8.GetByteCount(data.ToJsonString(new JsonSerializerOptions{Encoder=System.Text.Encodings.Web.JavaScriptEncoder.UnsafeRelaxedJsonEscaping}));
        async Task<JsonArray> Read(string[] path,string expression,string predicate,params (string Name,object Value)[] args)
        {
            using var timing=SyncPerformance425.Measure("scoped_sql");
            await using var cmd=Command(db,tx,"SELECT ("+expression+")::text FROM school_records WHERE school_id=@school AND collection_path=@path AND ("+predicate+") ORDER BY position",[("school",actor.SchoolId),("path",SchoolDocumentStore.Key(path)),..args]);
            var result=new JsonArray();await using var reader=await cmd.ExecuteReaderAsync(ct);
            while(await reader.ReadAsync(ct))
            {
                var wire=reader.GetString(0);bytes+=Encoding.UTF8.GetByteCount(wire)+2;
                if(bytes>64L*1024*1024)throw new ApiProblemException(413,"HISTORICAL_IMPORT_SCOPE_TOO_LARGE","مراجع النتائج التاريخية تتجاوز ميزانية التحقق؛ لم تُعتمد نتائج ناقصة.");
                result.Add(JsonNode.Parse(wire));
            }
            SyncPerformance425.Count("scoped_rows_read",result.Count);return result;
        }
        // Complete name/id/guardian evidence, without immutable image/document
        // bodies. The replay cannot authorize any omitted field; committed Diff
        // patches only the exact fields it changes in existing stored records.
        var chartIds=requests.OfType<JsonObject>()
            .SelectMany(r=>(r["sheets"] as JsonArray??[]).OfType<JsonObject>())
            .Select(sheet=>Text(sheet,"chartAccountId")).Where(id=>id.Length>0).Distinct(StringComparer.Ordinal).ToArray();
        if(chartIds.Length>0)data["v12"]!["accounts"]=await Read(["v12","accounts"],"payload","entity_id=ANY(@ids)",("ids",chartIds));
        var studentFields=new[]{"branchId","gender","sex","id","name","fullName","studentNo","code","active","status","deletedAt","cancelledAt","deleted","cancelled","createdAt","classId","historicalClassId","historicalOnly","excludedFromCurrentYear","guardianId","guardianName","parentName","fatherName","motherName","guardianPhone","parentPhone","fatherPhone","motherPhone","guardianRelation","parentRelation","address","addressDetails","userId"};
        var guardianFields=new[]{"id","name","fullName","phone","altPhone","relation","email","address","active","status","deletedAt","cancelledAt","deleted","cancelled","autoFromStudent","sourceStudentId","provisionKey","createdAt","studentIds","childrenIds","childNames","userId"};
        const string projection="(SELECT COALESCE(jsonb_object_agg(entry.key,entry.value),'{}'::jsonb) FROM jsonb_each(payload) entry WHERE entry.key=ANY(@fields))";
        data["students"]=await Read(["students"],projection,"true",("fields",studentFields));
        data["guardians"]=await Read(["guardians"],projection,"true",("fields",guardianFields));
        var userFields=new[]{"id","username","role","guardianId","studentId","studentIds","active","status","deletedAt","cancelledAt","deleted","cancelled","accountStatus"};
        var users=await Read(["users"],"CASE WHEN entity_id=@actor THEN payload ELSE "+projection+" END","true",("fields",userFields),("actor",actor.UserId));
        data["users"]=users;
        foreach(var table in new[]{"v6AuditLog","auditChain"})
        {
            var nested=table=="auditChain";var path=nested?new[]{"v12",table}:new[]{table};
            var selected=changes.OfType<JsonObject>().Where(c=>c["path"] is JsonArray p&&p.Count>(nested?1:0)&&p[0]?.ToString()==(nested?"v12":table)&&(!nested||p[1]?.ToString()==table)).ToArray();
            var predecessors=selected.Select(c=>Text(c["after"],"prev")).Where(value=>value.Length>0).Distinct(StringComparer.Ordinal).ToArray();
            var audit=await Read(path,"payload","entity_id=ANY(@ids) OR payload->>'hash'=ANY(@predecessors)",("ids",Ids(table)),("predecessors",predecessors));
            if(nested)data["v12"]![table]=audit;else data[table]=audit;
            if(selected.Length==0)continue;
            await using var count=Command(db,tx,"SELECT COALESCE((SELECT record_count FROM school_collections WHERE school_id=@school AND collection_path=@path),0)",("school",actor.SchoolId),("path",SchoolDocumentStore.Key(path)));
            var existing=Convert.ToInt64(await count.ExecuteScalarAsync(ct),CultureInfo.InvariantCulture);
            var existingIds=audit.OfType<JsonObject>().Select(row=>Text(row,"id")).ToHashSet(StringComparer.Ordinal);
            var additions=selected.Where(c=>!Yes(c,"beforeExists")&&Yes(c,"afterExists")&&c["after"] is JsonObject).Select(c=>Text(c["after"],"id")).Distinct(StringComparer.Ordinal).Count(id=>!existingIds.Contains(id));
            if(existing+additions>(nested?10000:3000))throw new ApiProblemException(409,"BUSINESS_RULE_REJECTED","سجل التدقيق تجاوز حد الاحتفاظ المعتمد.");
        }
        var students=NativeRules.HistoricalStudents452(data["students"]!.AsArray(),requests,ct).Concat(Ids("students")).Distinct(StringComparer.Ordinal).ToArray();
        // Both semesters for every authoritative name match are complete. Every
        // incoming keyed ID is fetched separately, so a generated ID collision
        // in an unrelated pupil/year is visible before replay. Missing/forged
        // changed IDs cannot satisfy the exact canonical effect comparison.
        foreach(var table in new[]{"enrollments","grades","academicHistory"})
            data[table]=await Read([table],"payload","(year_id=ANY(@years) AND student_id=ANY(@students)) OR entity_id=ANY(@ids)",("years",years),("students",students),("ids",Ids(table)));
        var files=requests.Select(request=>Text(request,"fileName")).Distinct(StringComparer.Ordinal).ToArray();
        var sheets=requests.OfType<JsonObject>().SelectMany(request=>(request["sheets"] as JsonArray??[]).OfType<JsonObject>()).Select(sheet=>Text(sheet,"name")).Distinct(StringComparer.Ordinal).ToArray();
        data["historicalResultImports"]=await Read(["historicalResultImports"],"payload","(year_id=ANY(@years) AND payload->>'fileName'=ANY(@files) AND payload->>'sheetName'=ANY(@sheets)) OR entity_id=ANY(@ids)",("years",years),("files",files),("sheets",sheets),("ids",Ids("historicalResultImports")));
        // Link repair is restricted to imported pupils. Complete student and
        // guardian identity indexes above still retain every current sibling.
        data["studentGuardians292"]=await Read(["studentGuardians292"],"payload","student_id=ANY(@students) OR entity_id=ANY(@ids)",("students",students),("ids",Ids("studentGuardians292")));
        foreach(var table in new[]{"termStates","gradeSubmissions"})
        {
            var nested=table=="gradeSubmissions";var value=await Read(nested?["v12",table]:[table],"payload","((year_id=ANY(@years) OR year_id IN ('','0','false')) AND (student_id=ANY(@students) OR student_id IN ('','0','false'))) OR entity_id=ANY(@ids)",("years",years),("students",students),("ids",Ids(table)));
            if(nested)data["v12"]![table]=value;else data[table]=value;
        }
        data["v12"]!["operationLedger"]=await Read(["v12","operationLedger"],"payload","entity_id=ANY(@ids)",("ids",Ids("operationLedger")));
        // Keep collection absence truthful so a first import persists its real
        // initializer before any keyed row. Do not invent a stored empty list.
        foreach(var change in changes.OfType<JsonObject>())
        {
            var path=change["path"]!.AsArray().TakeWhile(n=>n is JsonValue).Select(n=>n!.ToString()).ToArray();
            if(path.Length is <1 or >2||store.HasStoredPath361(path))continue;
            if(path.Length==1&&data[path[0]] is JsonArray)data.Remove(path[0]);
            else if(path.Length==2&&data[path[0]] is JsonObject parent&&parent[path[1]] is JsonArray)parent.Remove(path[1]);
        }
        return data;
    }
}
