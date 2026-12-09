using System.Text.Json.Nodes;

namespace SchoolManagement.SyncApi.Infrastructure;

internal sealed partial class NativeRules
{
    // Alias discovery and exact value comparison retain the original JS
    // predicates. Each bounded engine sees only its selected collections;
    // every part must pass before the caller can persist any year effect.
    private async Task<JsonObject> VerifyYearParts431Async(JsonObject input,JsonObject plan,JsonObject actual,CancellationToken ct)
    {
        var expected=plan["expected"]!.DeepClone().AsObject();var before=input["before"]!.DeepClone().AsObject();var target=actual.DeepClone().AsObject();
        foreach(var path in (plan["unchanged394"] as JsonArray??[]).OfType<JsonArray>())foreach(var image in new[]{before,target}) {
            if(path.Count==1)image.Remove(path[0]!.ToString());
            else if(path.Count==2&&path[0]?.ToString()=="v12")(image["v12"] as JsonObject)?.Remove(path[1]!.ToString());
            else throw new InvalidDataException("Unexpected year comparison path.");
        }
        var paths=new List<(string? Parent,string Key)>();
        foreach(var key in expected.Select(p=>p.Key).Concat(target.Select(p=>p.Key)).Distinct(StringComparer.Ordinal)) {
            if(key!="v12"){paths.Add((null,key));continue;}
            if(expected[key] is not JsonObject extension||target[key] is not JsonObject current)throw new ApiProblemException(409,"BUSINESS_RULE_REJECTED","امتدادات مقارنة السنة غير صالحة.");
            foreach(var field in extension.Select(p=>p.Key).Concat(current.Select(p=>p.Key)).Distinct(StringComparer.Ordinal))paths.Add(("v12",field));
        }
        JsonNode? Value(JsonObject image,(string? Parent,string Key) path)=>(path.Parent is null?image:image[path.Parent] as JsonObject)?[path.Key];
        JsonObject Slice(JsonObject image,IEnumerable<(string? Parent,string Key)> selected) {
            var part=new JsonObject();foreach(var path in selected){var owner=path.Parent is null?image:image[path.Parent] as JsonObject;if(owner is null||!owner.ContainsKey(path.Key))continue;if(path.Parent is null)part[path.Key]=owner[path.Key]?.DeepClone();else{part[path.Parent]??=new JsonObject();part[path.Parent]![path.Key]=owner[path.Key]?.DeepClone();}}return part;
        }
        IEnumerable<List<(string? Parent,string Key)>> Batches(IEnumerable<(string? Parent,string Key)> selected) {
            var batch=new List<(string? Parent,string Key)>();long bytes=0;
            foreach(var path in selected){var size=new[]{expected,target,before}.Sum(image=>(long)(Value(image,path)?.ToJsonString().Length??8));if(batch.Count>0&&bytes+size>512*1024){yield return batch;batch=[];bytes=0;}batch.Add(path);bytes+=size;}if(batch.Count>0)yield return batch;
        }
        JsonArray aliases=[];
        JsonObject Envelope(List<(string? Parent,string Key)> selected)=>new(){["expected"]=Slice(expected,selected),["actual"]=Slice(target,selected),["before"]=Slice(before,selected),["stamp"]=plan["stamp"]!.DeepClone(),["aliases431"]=aliases.DeepClone()};
        static int Dependency((string? Parent,string Key) path)=>path.Parent is null?path.Key switch{"subjects"=>-2,"classCurricula"=>-1,"schoolBooks"=>1,_=>0}:0;
        // Match the established root-array, then extension-array ordering and
        // dependency order; later aliases cannot change an earlier predicate.
        var tables=paths.Where(p=>Value(expected,p) is JsonArray).OrderBy(p=>p.Parent is null?0:1).OrderBy(Dependency);
        foreach(var batch in Batches(tables)){ct.ThrowIfCancellationRequested();var result=await RunAsync("yearAliases431",Envelope(batch),ct);aliases=result["aliases431"]?.DeepClone().AsArray()??throw new InvalidDataException("Year alias proof is missing.");}
        foreach(var batch in Batches(paths)){ct.ThrowIfCancellationRequested();var result=await RunAsync("yearCompare431",Envelope(batch),ct);if(result["ok"]?.ToString()!="true")throw new InvalidDataException("Year value proof is missing.");}
        var audit=await RunAsync("yearAudit431",input,ct);if(audit["ok"]?.ToString()!="true")throw new InvalidDataException("Year audit proof is missing.");
        // This plan is produced by the private canonical replay, never read
        // from a client request. Only its missing curriculum metadata may be
        // restored after the complete legacy image and audit have matched.
        var corrections=(plan["canonicalChanges350"] as JsonArray??[]).DeepClone().AsArray();
        foreach(var correction in corrections.OfType<JsonObject>()) {
            var path=correction["path"] as JsonArray;
            if(path is null||path.Count!=3||path[0]?.ToString()!="classCurricula"||path[1] is not JsonObject identity||identity["id"] is null||path[2] is not JsonValue||
               path[2]!.ToString() is "id" or "classId" or "yearId" or "subjectId" or "weeklyPeriods" or "active"||
               correction["beforeExists"]?.ToString()!="false"||correction["afterExists"]?.ToString()!="true"||!correction.ContainsKey("after"))
                throw new InvalidDataException("Unexpected year curriculum correction scope.");
        }
        return new JsonObject{["canonicalChanges350"]=corrections,["lifecycle349"]=true,["yearCreate388"]=true,["yearComparison394"]=true};
    }
}
