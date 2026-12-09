using System.Text.Json.Nodes;

namespace SchoolManagement.SyncApi.Infrastructure;

internal sealed partial class NativeRules
{
    private static readonly string[] YearAcademicTables389 = ["grades", "monthlyAssessments", "v12.gradeSubmissions"];
    private static JsonNode? YearTable389(JsonObject image,string key) => key.StartsWith("v12.") ? image["v12"]?[key[4..]] : image[key];
    private static string YearText389(JsonNode? row,string key) => (row as JsonObject)?[key]?.ToString() ?? "";
    private static void YearSet389(JsonObject image,string key,JsonNode? value)
    {
        if(key.StartsWith("v12.")) image["v12"]!.AsObject()[key[4..]]=value;
        else image[key]=value;
    }
    private static JsonObject YearLight389(JsonObject image)
    {
        // Bodies remain in the transaction store. Only these three unchanged
        // academic tables are projected for canonical year effects below.
        var light=new JsonObject();
        foreach(var field in image)
        {
            if(YearAcademicTables389.Contains(field.Key)||field.Key=="users")continue;
            if(field.Key=="v12"&&field.Value is JsonObject extension)
                light[field.Key]=new JsonObject(extension.Where(p=>!YearAcademicTables389.Contains("v12."+p.Key)).Select(p=>KeyValuePair.Create(p.Key,p.Value?.DeepClone())));
            else light[field.Key]=field.Value?.DeepClone();
        }
        if(image["users"] is JsonArray users)
            light["users"]=new JsonArray(users.Select(row=>row is JsonObject user ? (JsonNode)new JsonObject(user.Where(p=>p.Key is "id" or "username" or "role" or "active" or "deletedAt" or "isFullAdmin" or "branchId" or "name" or "fullName").Select(p=>KeyValuePair.Create(p.Key,p.Value?.DeepClone()))) : row?.DeepClone()).ToArray());
        else if(image.ContainsKey("users"))light["users"]=image["users"]?.DeepClone();
        return light;
    }
    // Explicit exact inputs used by YearEvidenceScope432. Financial accounts,
    // inventory, credentials, audit history and transaction ledgers must never
    // be duplicated just to be discarded in each academic-year cohort.
    private static readonly HashSet<string> YearEvidenceRoots541 = new(
        ["settings","years","classes","subjects","classSubjects","classCurricula",
         "gradeLevels292","academicStages292","terms","termStates","schoolRooms",
         "guardians","countries","governorates","directorates","branches",
         "grades","monthlyAssessments","gradeSubmissions","gradeReopenGrants",
         "gradePublicationEvents","certificates","annualResults","examResults",
         "results","savedResults","resultSummaries","students","enrollments",
         "academicHistory"], StringComparer.Ordinal);
    private static readonly HashSet<string> YearEvidenceV12Roots541 = new(
        ["grades","monthlyAssessments","gradeSubmissions","gradeReopenGrants",
         "gradePublicationEvents","certificates","annualResults","examResults",
         "results","savedResults","resultSummaries","unlockRequests",
         "yearClosings","schoolProfile","branches250"], StringComparer.Ordinal);
    private static JsonObject YearEvidenceLight432(JsonObject image)
    {
        // Previously the full school was deeply cloned, even though the next
        // cohort stage discards every other root. This projects only the exact
        // existing cohort input dependencies without modifying the source.
        // Wire preconditions, full year replay and immutable audit guards still
        // validate the complete original before/after before any SQL commit.
        var result=new JsonObject();
        foreach(var field in image)
        {
            if(field.Key=="v12"&&field.Value is JsonObject extension)
                result[field.Key]=new JsonObject(extension.Where(p=>YearEvidenceV12Roots541.Contains(p.Key))
                    .Select(p=>KeyValuePair.Create(p.Key,p.Value?.DeepClone())));
            else if(YearEvidenceRoots541.Contains(field.Key))
                result[field.Key]=field.Value?.DeepClone();
        }
        return result;
    }
    private static JsonObject YearEvidenceScope432(JsonObject image,HashSet<string> students)
    {
        // Only P.newYearDefaults326/readiness, Certificate.annualSummary and
        // AcademicStructure.nextClass run on this view. Their complete policy,
        // curriculum, legacy history and wildcard workflow dependencies remain.
        // Full financial/operational readiness and exact replay use YearLight389.
        string[] academic=["grades","monthlyAssessments","gradeSubmissions","gradeReopenGrants","gradePublicationEvents","certificates","annualResults","examResults","results","savedResults","resultSummaries"];
        string[] definitions=["settings","years","classes","subjects","classSubjects","classCurricula","gradeLevels292","academicStages292","terms","termStates","schoolRooms","guardians","countries","governorates","directorates","branches"];
        var result=new JsonObject();
        foreach(var key in definitions.Concat(academic))if(image.ContainsKey(key))result[key]=image[key]?.DeepClone();
        foreach(var key in new[]{"students","enrollments","academicHistory"})if(image[key] is JsonArray rows)
            result[key]=new JsonArray(rows.Where(r=>students.Contains(YearText389(r,key=="students"?"id":"studentId"))||YearText389(r,key=="students"?"id":"studentId")=="").Select(r=>r?.DeepClone()).ToArray());
        if(image["v12"] is JsonObject extension)result["v12"]=new JsonObject(extension.Where(p=>academic.Contains(p.Key)||p.Key is "unlockRequests" or "yearClosings" or "schoolProfile" or "branches250").Select(p=>KeyValuePair.Create(p.Key,p.Value?.DeepClone())));
        return result;
    }
    private static void YearNotificationBodies432(JsonObject prior,JsonObject actual)
    {
        // beginYear only writes these four archive fields. Prove every other
        // old field against the complete actual image before omitting bodies
        // unused by recordYear/system/removeRows from the bounded replay.
        var writable=new HashSet<string>(["deletedAt","deletedBy","deletedReason","updatedAt"],StringComparer.Ordinal);
        var needed=new HashSet<string>(["id","sourceType","type","yearId","academicYearId","classId","invoiceId","sourceId","date","createdAt"],StringComparer.Ordinal);
        foreach(var table in new[]{"announcements","v12.notifications"}) {
            if(YearTable389(prior,table) is not JsonArray before||YearTable389(actual,table) is not JsonArray after)continue;
            var next=new Dictionary<string,JsonObject>(StringComparer.Ordinal);var seen=new HashSet<string>(StringComparer.Ordinal);
            foreach(var row in after)if(row is not JsonObject item||!next.TryAdd(YearText389(item,"id"),item))throw YearNotificationProblem432();
            foreach(var row in before) {
                if(row is not JsonObject old||!seen.Add(YearText389(old,"id"))||!next.TryGetValue(YearText389(old,"id"),out var current))throw YearNotificationProblem432();
                foreach(var key in old.Select(p=>p.Key).Concat(current.Select(p=>p.Key)).Distinct(StringComparer.Ordinal).ToArray()) {
                    if(writable.Contains(key))continue;
                    if(old.ContainsKey(key)!=current.ContainsKey(key)||!JsonNode.DeepEquals(old[key],current[key]))throw YearNotificationProblem432();
                    if(!needed.Contains(key)){old.Remove(key);current.Remove(key);}
                }
            }
        }
    }
    private static ApiProblemException YearNotificationProblem432()=>new(409,"BUSINESS_RULE_REJECTED","دورة السنة تؤرشف التنبيهات السابقة دون تغيير محتواها أو مستلميها أو حذف سجلها التاريخي.");
    private static int YearProtectedRoleAlias447(JsonNode? before,JsonNode? after)
    {
        if(JsonNode.DeepEquals(before,after))return -1;
        if(before is not JsonArray prior||after is not JsonArray current||prior.Count!=current.Count)throw YearHistoryProblem389();
        var alias=-1;
        for(var i=0;i<prior.Count;i++)
        {
            if(JsonNode.DeepEquals(prior[i],current[i]))continue;
            if(alias>=0||prior[i] is not JsonObject old||current[i] is not JsonObject value||
                old["role"] is not JsonValue oldRole||!oldRole.TryGetValue<string>(out var sourceRole)||sourceRole!="مدير"||
                value["role"] is not JsonValue newRole||!newRole.TryGetValue<string>(out var targetRole)||targetRole!="admin"||
                old["isFullAdmin"] is not JsonValue full||!full.TryGetValue<bool>(out var isFull)||!isFull||
                !YearText389(old,"username").Trim().Equals("admin",StringComparison.OrdinalIgnoreCase)||
                YearText389(old,"active")=="false"||YearText389(old,"deletedAt")!=""||YearText389(old,"branchId")!="")throw YearHistoryProblem389();
            if(old.Count!=value.Count||old.Any(field=>field.Key!="role"&&
                (!value.ContainsKey(field.Key)||!JsonNode.DeepEquals(field.Value,value[field.Key]))))throw YearHistoryProblem389();
            alias=i;
        }
        return alias;
    }
    internal async Task<JsonObject> PrepareYearCreation389Async(JsonObject before,JsonObject after,JsonArray changes,CancellationToken ct,Func<string[],CancellationToken,Task<JsonObject>>? readAcademic431=null,JsonObject? actor453=null)
    {
        var oldYears=before["years"] as JsonArray ?? [];
        var ids=oldYears.Select(y=>YearText389(y,"id")).ToHashSet(StringComparer.Ordinal);
        var fresh=(after["years"] as JsonArray ?? []).OfType<JsonObject>().Where(y=>!ids.Contains(YearText389(y,"id"))).ToArray();
        var source=oldYears.OfType<JsonObject>().FirstOrDefault(y=>YearText389(y,"id")==YearText389(before["settings"],"academicYearId")) ?? oldYears.OfType<JsonObject>().FirstOrDefault(y=>y["active"]?.ToString()=="true");
        if(fresh.Length!=1||source is null)throw new ApiProblemException(409,"BUSINESS_RULE_REJECTED","إنشاء السنة يحتاج سنة مصدر وسنة جديدة واحدة.");
        var sourceId=YearText389(source,"id");
        // Old clients normalized this one protected system-account role while
        // saving the year. Prove the authoritative account was already full
        // admin, and every other full body/ACL/identity remains exactly equal.
        var protectedAlias447=YearProtectedRoleAlias447(before["users"],after["users"]);
        var cohortIds=new HashSet<string>(StringComparer.Ordinal);
        foreach(var row in (before["students"] as JsonArray ?? []))cohortIds.Add(YearText389(row,"id"));
        foreach(var row in (before["enrollments"] as JsonArray ?? []))cohortIds.Add(YearText389(row,"studentId"));
        foreach(var key in YearAcademicTables389)
        {
            var old=YearTable389(before,key);var next=YearTable389(after,key);
            if(old is not JsonArray list)continue; // The authoritative JS guard rejects malformed tables.
            if(next is not JsonArray updated||list.Count!=updated.Count)throw YearHistoryProblem389();
            for(var i=0;i<list.Count;i++)
            {
                cohortIds.Add(YearText389(list[i],"studentId"));
                if(JsonNode.DeepEquals(list[i],updated[i]))continue;
                // The existing wizard stamps legacy rows missing yearId. No
                // grade, workflow decision, identity or old body may change.
                if(list[i] is not JsonObject prior||updated[i] is not JsonObject value||YearText389(prior,"yearId")!="")throw YearHistoryProblem389();
                var expected=(JsonObject)prior.DeepClone();expected["yearId"]=source["id"]?.DeepClone();
                if(!JsonNode.DeepEquals(expected,value))throw YearHistoryProblem389();
            }
        }
        if(cohortIds.Count==0)cohortIds.Add("");
        var light=YearLight389(before);
        // Only the role proven above is canonicalized in the trusted replay.
        // Full original wire preconditions already ran on before/after; this
        // projection cannot authorize a new permission or any account field.
        if(protectedAlias447>=0)light["users"]![protectedAlias447]!["role"]="admin";
        JsonArray prelude453=[];JsonArray archived453=[];
        if(changes.OfType<JsonObject>().Any(c=>c["path"]?[0]?.ToString()=="classes"&&c["path"]!.AsArray().Count>2))
        {
            var verified=await RunAsync("yearDefinitionPrelude453",new JsonObject{["before"]=light.DeepClone(),["changes"]=changes.DeepClone(),["actor"]=actor453?.DeepClone()},ct);
            prelude453=verified["changes"]!.AsArray();archived453=verified["archivedClasses350"]!.AsArray();
        }
        // Wire preconditions already ran against the original SQL image. Only
        // this internally verified definition prelude changes the evidence view.
        var staged453=(JsonObject)light.DeepClone();
        JsonDelta.ApplyBatch432(staged453,prelude453.Select(c=>System.Text.Json.JsonSerializer.SerializeToElement(c)));
        var evidenceLight432=YearEvidenceLight432(staged453);var outcomes=new JsonArray();
        var oldTransitions=(before["yearTransitions"] as JsonArray ?? []).Select(t=>YearText389(t,"id")).ToHashSet(StringComparer.Ordinal);
        var auto=(after["yearTransitions"] as JsonArray ?? []).Where(t=>!oldTransitions.Contains(YearText389(t,"id"))&&YearText389(t,"action")=="auto").Select(t=>YearText389(t,"studentId")).ToHashSet(StringComparer.Ordinal);
        foreach(var cohort in cohortIds.Chunk(12))
        {
            ct.ThrowIfCancellationRequested();var selected=cohort.ToHashSet(StringComparer.Ordinal);var batch=YearEvidenceScope432(evidenceLight432,selected);
            var stored431=readAcademic431 is null?null:await readAcademic431(cohort,ct);
            foreach(var key in YearAcademicTables389)
            {
                var table=YearTable389(stored431??before,key);
                YearSet389(batch,key,table is JsonArray rows ? new JsonArray(rows.Where(r=>YearText389(r,"studentId")==""||selected.Contains(YearText389(r,"studentId"))).Select(r=>r?.DeepClone()).ToArray()) : table?.DeepClone());
            }
            var evidence=await RunAsync("yearEvidence389",new JsonObject{["before"]=batch,["target"]=fresh[0].DeepClone(),["sourceYearId"]=sourceId,["cohort"]=new JsonArray(cohort.Select(s=>(JsonNode?)JsonValue.Create(s)).ToArray()),["autoStudents"]=new JsonArray(cohort.Where(auto.Contains).Select(s=>(JsonNode?)JsonValue.Create(s)).ToArray())},ct);
            if(evidence["ready"]?.ToString()!="true"||YearText389(evidence,"sourceYearId")!=sourceId||YearText389(evidence,"targetYearId")!=YearText389(fresh[0],"id"))throw YearHistoryProblem389();
            foreach(var outcome in evidence["outcomes"]!.AsArray())outcomes.Add(outcome?.DeepClone());
        }
        // Every full academic body was checked in its stored cohort. The final
        // replay only needs identities whose missing legacy year is stamped;
        // retaining tens of thousands of untouched IDs would repeat that work
        // inside the bounded engine without authorizing any additional effect.
        var touchedAcademic431=YearAcademicTables389.ToDictionary(k=>k,_=>new HashSet<string>(StringComparer.Ordinal));
        foreach(var c in changes.OfType<JsonObject>()) {
            var p=c["path"]!.AsArray();var key=p[0]?.ToString()=="v12"&&p.Count>1?"v12."+p[1]:p[0]!.ToString();
            if(touchedAcademic431.TryGetValue(key,out var selected))foreach(var id in p.OfType<JsonObject>())selected.Add(YearText389(id,"id"));
        }
        JsonNode? Project(JsonNode? table,string key) => table is JsonArray rows ? new JsonArray(rows.Where(r=>touchedAcademic431[key].Contains(YearText389(r,"id"))).Select(r=>r is JsonObject row ? (JsonNode)new JsonObject(row.Where(p=>p.Key is "id" or "yearId" or "academicYearId").Select(p=>KeyValuePair.Create(p.Key,p.Value?.DeepClone()))) : r?.DeepClone()).ToArray()) : table?.DeepClone();
        foreach(var key in YearAcademicTables389)YearSet389(light,key,Project(YearTable389(before,key),key));
        // Reapply every original change on the projected image. Immutable body
        // equality was checked above against the full stored rows before any
        // projection; the full after image is what PostgreSQL saves.
        var projectedAfter=(JsonObject)light.DeepClone();
        JsonDelta.ApplyBatch432(projectedAfter,changes.OfType<JsonObject>().Where(c=>{
            var p=c["path"]!.AsArray();var key=p[0]?.ToString()=="v12"&&p.Count>1?"v12."+p[1]:p[0]!.ToString();
            return !YearAcademicTables389.Contains(key);
        }).Select(c=>System.Text.Json.JsonSerializer.SerializeToElement(c)));
        foreach(var key in YearAcademicTables389)YearSet389(projectedAfter,key,Project(YearTable389(after,key),key));
        YearNotificationBodies432(light,projectedAfter);
        JsonDelta.ApplyBatch432(light,prelude453.Select(c=>System.Text.Json.JsonSerializer.SerializeToElement(c)));
        return new JsonObject{["before"]=light,["after"]=projectedAfter,["archivedClasses350"]=archived453.DeepClone(),["evidence"]=new JsonObject{["ready"]=true,["sourceYearId"]=sourceId,["targetYearId"]=fresh[0]["id"]?.DeepClone(),["outcomes"]=outcomes}};
    }
    private static ApiProblemException YearHistoryProblem389() => new(409,"BUSINESS_RULE_REJECTED","إنشاء السنة لا يغير الدرجات أو قرارات اعتمادها أو هوياتها التاريخية.");
}
