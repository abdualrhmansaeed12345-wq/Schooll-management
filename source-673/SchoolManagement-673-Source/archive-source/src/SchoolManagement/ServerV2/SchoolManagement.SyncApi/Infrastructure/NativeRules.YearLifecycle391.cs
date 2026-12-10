using System.Text.Json.Nodes;

namespace SchoolManagement.SyncApi.Infrastructure;

internal sealed partial class NativeRules
{
    internal async Task<JsonObject> PrepareYearLifecycle391Async(JsonObject before,JsonObject after,JsonArray changes,CancellationToken ct,Func<string[],CancellationToken,Task<JsonObject>>? readAcademic431=null)
    {
        var oldClosings=YearTable389(before,"v12.yearClosings") as JsonArray ?? [];
        var ids=oldClosings.Select(r=>YearText389(r,"id")).ToHashSet(StringComparer.Ordinal);
        var added=(YearTable389(after,"v12.yearClosings") as JsonArray??[]).OfType<JsonObject>().Where(r=>!ids.Contains(YearText389(r,"id"))).ToArray();
        var reopened=(YearTable389(after,"v12.yearClosings") as JsonArray??[]).OfType<JsonObject>().Where(r=>YearText389(r,"status")=="reopened"&&oldClosings.Any(old=>YearText389(old,"id")==YearText389(r,"id")&&YearText389(old,"status")=="posted")).ToArray();
        if(added.Length+reopened.Length!=1)throw new ApiProblemException(409,"BUSINESS_RULE_REJECTED","الإقفال أو إعادة الفتح يحتاجان معاملة سنة واحدة كاملة.");
        var closing=added.FirstOrDefault()??reopened.Single();var sourceId=YearText389(closing,"fromYearId");var targetId=YearText389(closing,"toYearId");
        // Only unchanged academic bodies are partitioned. Financial documents,
        // all historical identities and every actual wire precondition stay exact.
        foreach(var key in YearAcademicTables389)
            if(!JsonNode.DeepEquals(YearTable389(before,key),YearTable389(after,key)))
                throw new ApiProblemException(409,"BUSINESS_RULE_REJECTED","الإقفال وإعادة الفتح لا يغيران الدرجات أو قرارات اعتمادها التاريخية.");
        if(!JsonNode.DeepEquals(before["users"],after["users"]))throw YearHistoryProblem389();
        var light=YearLight389(before);
        var report533=(YearTable389(after,"v12.yearClosingReports") as JsonArray??[]).OfType<JsonObject>().FirstOrDefault(r=>YearText389(r,"id")==YearText389(closing,"reportId"));
        var archive533=added.Length==1&&report533?["academicFinalVersion533"] is JsonValue version533&&version533.TryGetValue<int>(out var finalVersion533)&&finalVersion533==1;
        var finalRows533=new Dictionary<string,JsonObject>(StringComparer.Ordinal);
        if(added.Length==1)
        {
            var evidenceLight432=YearEvidenceLight432(light);
            var cohorts=new HashSet<string>(StringComparer.Ordinal);
            foreach(var row in before["enrollments"] as JsonArray??[])cohorts.Add(YearText389(row,"studentId"));
            foreach(var key in YearAcademicTables389)foreach(var row in YearTable389(before,key) as JsonArray??[])cohorts.Add(YearText389(row,"studentId"));
            // The certificate engine also decides eligibility for legacy pupils
            // without an explicit enrollment, inside the same bounded cohorts.
            if(archive533)foreach(var row in before["students"] as JsonArray??[])cohorts.Add(YearText389(row,"id"));
            if(cohorts.Count==0)cohorts.Add("");
            foreach(var cohort in cohorts.Chunk(12))
            {
                ct.ThrowIfCancellationRequested();var selected=cohort.ToHashSet(StringComparer.Ordinal);var batch=YearEvidenceScope432(evidenceLight432,selected);
                var stored431=readAcademic431 is null?null:await readAcademic431(cohort,ct);
                foreach(var key in YearAcademicTables389)
                {
                    var table=YearTable389(stored431??before,key);
                    // Readiness matches this explicit year or legacy wildcard
                    // workflow rows. Other-year bodies remain immutable in SQL
                    // and cannot contribute a mark/approval to this year.
                    YearSet389(batch,key,table is JsonArray rows?new JsonArray(rows.Where(r=>(YearText389(r,"studentId")==""||selected.Contains(YearText389(r,"studentId")))&&(YearText389(r,"yearId")==""||YearText389(r,"yearId")==sourceId)).Select(r=>r?.DeepClone()).ToArray()):table?.DeepClone());
                }
                var result=await RunAsync("yearCloseEvidence391",new JsonObject{["before"]=batch,["sourceYearId"]=sourceId,["cohort"]=new JsonArray(cohort.Select(s=>(JsonNode?)JsonValue.Create(s)).ToArray()),["archiveAcademic533"]=archive533},ct);
                if(result["ready"]?.ToString()!="true"||YearText389(result,"sourceYearId")!=sourceId)throw YearHistoryProblem389();
                if(archive533) {
                    if(result["academicResults533"] is not JsonArray finals533)throw YearHistoryProblem389();
                    foreach(var item533 in finals533) {
                        if(item533 is not JsonObject record533||YearText389(record533,"yearId")!=sourceId||!selected.Contains(YearText389(record533,"studentId"))||!finalRows533.TryAdd(YearText389(record533,"studentId"),record533.DeepClone().AsObject()))throw YearHistoryProblem389();
                    }
                }
            }
        }
        // The full academic bodies were proven unchanged above and readiness was
        // checked with the original policy in bounded cohorts. They contribute
        // no closing write; keep them outside the financial replay rather than
        // asking its generic array comparisons to revisit thousands of rows.
        foreach(var key in YearAcademicTables389)if(YearTable389(before,key) is JsonArray)YearSet389(light,key,new JsonArray());
        var projectedAfter=(JsonObject)light.DeepClone();
        JsonDelta.ApplyBatch432(projectedAfter,changes.Select(change=>System.Text.Json.JsonSerializer.SerializeToElement(change)));
        YearNotificationBodies432(light,projectedAfter);
        var evidence533=new JsonObject{["ready"]=true,["sourceYearId"]=sourceId,["targetYearId"]=targetId,["reopening"]=reopened.Length==1};
        if(archive533){evidence533["academicFinal533Version"]=1;evidence533["academicResults533"]=new JsonArray(finalRows533.OrderBy(p=>p.Key,StringComparer.Ordinal).Select(p=>(JsonNode?)p.Value).ToArray());}
        return new JsonObject{["before"]=light,["after"]=projectedAfter,["evidence"]=evidence533};
    }
}
