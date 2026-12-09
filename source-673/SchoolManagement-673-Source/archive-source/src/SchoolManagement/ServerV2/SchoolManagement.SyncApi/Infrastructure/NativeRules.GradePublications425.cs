using System.Text.Json;
using System.Text.Json.Nodes;

namespace SchoolManagement.SyncApi.Infrastructure;

internal sealed partial class NativeRules
{
    // Partition only private verification, never transport, receipts or SQL.
    // Full account permissions and wildcard locks survive every partition.
    private static List<(JsonObject Change,string Student)>? GradePublications425(JsonObject input)
    {
        if(input["gradePublicationPartition425"]?.ToString()=="true" || input["compactValidation350"]?.ToString()!="true" ||
           input["before"] is not JsonObject || input["after"] is not JsonObject || input["changes"] is not JsonArray changes)return null;
        var result=new List<(JsonObject,string)>();var cycles=0;
        foreach(var node in changes)
        {
            if(node is not JsonObject change || change["path"] is not JsonArray {Count:3} p || p[0]?.ToString()!="v12" || p[2] is not JsonObject ||
               change["after"] is not JsonObject next || string.IsNullOrEmpty(next["studentId"]?.ToString()))return null;
            if(p[1]?.ToString()=="gradeSubmissions")
            {
                if(change["beforeExists"]?.ToString()!="true" || change["afterExists"]?.ToString()!="true" || change["before"] is not JsonObject old ||
                   old["status"]?.ToString()!="approved" || next["status"]?.ToString()!="published" || old["studentId"]?.ToString()!=next["studentId"]?.ToString())return null;
                cycles++;
            }
            else if(p[1]?.ToString()!="operationLedger" || change["beforeExists"]?.ToString()!="false" || change["afterExists"]?.ToString()!="true" ||
                    next["kind"]?.ToString()!="gradeWorkflow326" || next["action"]?.ToString()!="publish")return null;
            result.Add((change,next["studentId"]!.ToString()));
        }
        // Leave the already-small path unchanged; partition only workloads
        // large enough to need a fresh bounded evaluator per pupil cohort.
        var before=input["before"]!.AsObject();
        var witnesses=new[]{"grades","monthlyAssessments","termStates"}.Sum(k=>(before[k] as JsonArray)?.Count??0)
            +new[]{"gradeSubmissions","gradeReopenGrants","operationLedger"}.Sum(k=>(before["v12"]?[k] as JsonArray)?.Count??0);
        return cycles>0&&(cycles>=64||witnesses>=2000)?result:null;
    }
    private async Task<JsonObject> ValidateGradePublications425Async(JsonObject input,List<(JsonObject Change,string Student)> partition,CancellationToken ct)
    {
        var after=input["after"]!.AsObject();var original=after["v12"]?["notifications"] as JsonArray;
        var notices=original?.DeepClone().AsArray()??new JsonArray();
        var known=notices.OfType<JsonObject>().ToDictionary(n=>n["id"]!.ToString(),StringComparer.Ordinal);
        var originalIds=known.Keys.ToHashSet(StringComparer.Ordinal);var generated=new HashSet<string>(StringComparer.Ordinal);
        var firstSubjects=new Dictionary<string,JsonNode?>(StringComparer.Ordinal);
        foreach(var (change,_) in partition)
            if(change["path"]?[1]?.ToString()=="gradeSubmissions" && change["after"] is JsonObject row)
                firstSubjects.TryAdd("N337-"+input["operationId"]+"-"+string.Join('|',new[]{"publish",row["by"]?.ToString(),row["yearId"]?.ToString(),row["classId"]?.ToString(),row["term"]?.ToString(),row["mode"]?.ToString(),row["month"]?.ToString()??""}),row["subjectId"]);
        var students=partition.Select(x=>x.Student).Distinct(StringComparer.Ordinal).ToArray();var width=GradePartitionWidth484(partition);
        for(var offset=0;offset<students.Length;)
        {
            ct.ThrowIfCancellationRequested();var group=students.Skip(offset).Take(width).ToArray();var selected=group.ToHashSet(StringComparer.Ordinal);
            JsonObject View(JsonObject image)
            {
                var view=GradeImportScope393(image,selected,input["actor"]!["id"]!.ToString());
                // Publication calls can(grades/notifications) for families. Do
                // not replace their actual permissions with role defaults.
                view["users"]=image["users"]?.DeepClone();return view;
            }
            var scoped=new JsonObject { ["before"]=View(input["before"]!.AsObject()),["after"]=View(after),["actor"]=input["actor"]!.DeepClone(),
                ["operationId"]=input["operationId"]!.DeepClone(),["compactValidation350"]=true,["gradePublicationPartition425"]=true,
                ["changes"]=new JsonArray(partition.Where(x=>selected.Contains(x.Student)).Select(x=>(JsonNode)x.Change.DeepClone()).ToArray()),
                ["livePublicationAccounts404"]=input["livePublicationAccounts404"]?.DeepClone() };
            var rendered=scoped["after"]!.AsObject();
            var prior=(rendered["v12"]?["notifications"] as JsonArray??[]).OfType<JsonObject>().ToDictionary(n=>n["id"]!.ToString(),n=>n.DeepClone(),StringComparer.Ordinal);
            JsonObject verified;
            try { verified=await RunAsync("validate",scoped,ct); }
            catch(ApiProblemException error) when(group.Length>1&&error.Code is ("RULE_MEMORY_BUDGET_EXCEEDED" or "RULE_WORK_BUDGET_EXCEEDED" or "RULE_TIME_BUDGET_EXCEEDED")) { width=Math.Max(1,group.Length/2);continue; }
            foreach(var change in (verified["canonicalChanges350"] as JsonArray??[]).OfType<JsonObject>())
            {
                if(change["path"] is not JsonArray p || p.Count<2 || p[0]?.ToString()!="v12" || p[1]?.ToString()!="notifications")
                    throw new InvalidDataException("Unexpected side effect in publication verification.");
                JsonDelta.Apply(rendered,JsonSerializer.SerializeToElement(change));
            }
            foreach(var row in (rendered["v12"]?["notifications"] as JsonArray??[]).OfType<JsonObject>())
            {
                var id=row["id"]!.ToString();if(prior.TryGetValue(id,out var oldScoped)&&JsonNode.DeepEquals(oldScoped,row))continue;
                if(firstSubjects.TryGetValue(id,out var subject))row["subjectId"]=subject?.DeepClone();
                if(generated.Contains(id))
                {
                    var left=known[id].DeepClone().AsObject();var right=row.DeepClone().AsObject();left.Remove("createdAt");right.Remove("createdAt");
                    if(!JsonNode.DeepEquals(left,right))throw new InvalidDataException("Conflicting publication notification scopes.");continue;
                }
                if(known.TryGetValue(id,out var oldNotice))
                {
                    var index=notices.IndexOf(oldNotice);var value=row.DeepClone().AsObject();notices[index]=value;known[id]=value;
                }
                else {var value=row.DeepClone().AsObject();notices.Add(value);known[id]=value;}
                generated.Add(id);
            }
            offset+=group.Length;
        }
        // Plan the teacher notice once, after every pupil has passed validation.
        // A partition is not the whole request. The small projection carries
        // no marks, family/account data or historical audit payloads.
        JsonObject Project427(JsonObject row)
        {
            var lean = new JsonObject();
            foreach (var key in new[] {"id","studentId","by","yearId","classId","term","mode","month","teacherRequestId424","teacherRequestCount424","submittedBatchId336","teacherBatchId336","publishedBatchId336","status","published","publishedAt","approvedAt","active","deletedAt"})
                if(row.TryGetPropertyValue(key,out var value)) lean[key]=value?.DeepClone();
            return lean;
        }
        var noticeInput427 = new JsonObject {
            ["database"]=new JsonObject {
                ["classes"]=after["classes"]?.DeepClone(),
                ["v12"]=new JsonObject {
                    ["gradeSubmissions"]=new JsonArray((after["v12"]?["gradeSubmissions"] as JsonArray??[]).OfType<JsonObject>().Select(r=>(JsonNode)Project427(r)).ToArray()),
                    ["notifications"]=new JsonArray(known.Values.Select(n=> {
                        var lean=new JsonObject();
                        foreach(var key in new[]{"id","type","workflowAction326","teacherRequestId424","yearId","public","recipients"})
                            if(n.TryGetPropertyValue(key,out var value))lean[key]=value?.DeepClone();
                        return (JsonNode)lean;
                    }).ToArray()) } },
            ["touched"]=new JsonArray(partition.Where(p=>p.Change["path"]?[1]?.ToString()=="gradeSubmissions").Select(p=>(JsonNode)Project427(p.Change["after"]!.AsObject())).ToArray()),
            ["actor"]=new JsonObject{["id"]=input["actor"]!["id"]!.DeepClone()} };
        var plan427 = await RunAsync("gradeNotices427",noticeInput427,ct);
        foreach(var row in (plan427["notifications"] as JsonArray??[]).OfType<JsonObject>())
            if(!known.ContainsKey(row["id"]!.ToString())) {var value=row.DeepClone().AsObject();notices.Add(value);known[value["id"]!.ToString()]=value;}
        var effects=new JsonArray();if(!JsonNode.DeepEquals(original,notices))effects.Add(new JsonObject{["path"]=new JsonArray("v12","notifications"),["beforeExists"]=original is not null,["before"]=original?.DeepClone(),["afterExists"]=true,["after"]=notices});
        return new JsonObject{["canonicalChanges350"]=effects,["gradePublicationScope425Version"]=1};
    }
}
