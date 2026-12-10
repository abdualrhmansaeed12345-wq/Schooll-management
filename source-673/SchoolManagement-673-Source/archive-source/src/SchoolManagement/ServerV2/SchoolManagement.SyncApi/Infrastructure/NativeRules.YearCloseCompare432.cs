using System.Text.Json.Nodes;

namespace SchoolManagement.SyncApi.Infrastructure;

internal sealed partial class NativeRules
{
    private async Task<JsonArray> CanonicalYearClose432Async(JsonObject before,JsonObject after,CancellationToken ct)
    {
        var result=new JsonArray();
        JsonObject Slice(JsonObject image,string? parent,string key,JsonNode? replacement=null,bool replace=false){var owner=parent is null?image:image[parent] as JsonObject;var part=new JsonObject();if(owner is null||!owner.ContainsKey(key))return part;var value=replace?replacement:owner[key];if(parent is null)part[key]=value?.DeepClone();else part[parent]=new JsonObject{[key]=value?.DeepClone()};return part;}
        static string? Id432(JsonNode? node){if(node is not JsonObject row||row["id"] is not JsonValue id)return null;if(id.TryGetValue<string>(out var text))return text;if(id.TryGetValue<double>(out var number)&&double.IsFinite(number)&&number==Math.Truncate(number)&&Math.Abs(number)<=9007199254740991d)return ((long)number).ToString(System.Globalization.CultureInfo.InvariantCulture);return null;}
        static Dictionary<string,JsonNode>? Index432(JsonNode? node){if(node is not JsonArray rows)return null;var map=new Dictionary<string,JsonNode>(StringComparer.Ordinal);foreach(var row in rows){var id=Id432(row);if(id is null||!map.TryAdd(id,row!))return null;}return map;}
        async Task Diff432(JsonObject b,JsonObject a){ct.ThrowIfCancellationRequested();var delta=await RunAsync("canonicalDiff432",new JsonObject{["before"]=b,["after"]=a,["lifecycle349"]=true,["yearLinks391"]=true},ct);foreach(var change in delta["canonicalChanges350"]!.AsArray())result.Add(change?.DeepClone());}
        foreach(var parent in new string?[]{null,"v12"}) {
            var b=parent is null?before:before[parent] as JsonObject??new JsonObject();var a=parent is null?after:after[parent] as JsonObject??new JsonObject();
            foreach(var key in b.Select(p=>p.Key).Concat(a.Select(p=>p.Key)).Distinct(StringComparer.Ordinal)) {
                if(parent is null&&key=="v12")continue;
                if(b.ContainsKey(key)==a.ContainsKey(key)&&JsonNode.DeepEquals(b[key],a[key]))continue;
                var bi=Index432(b[key]);var ai=Index432(a[key]);
                if(bi is not null&&ai is not null) {
                    var changed=bi.Keys.Concat(ai.Keys).Distinct(StringComparer.Ordinal).Where(id=>!bi.ContainsKey(id)||!ai.ContainsKey(id)||!JsonNode.DeepEquals(bi[id],ai[id])).ToArray();
                    foreach(var ids in changed.Chunk(100))await Diff432(Slice(before,parent,key,new JsonArray(ids.Where(bi.ContainsKey).Select(id=>bi[id].DeepClone()).ToArray()),true),Slice(after,parent,key,new JsonArray(ids.Where(ai.ContainsKey).Select(id=>ai[id].DeepClone()).ToArray()),true));
                } else await Diff432(Slice(before,parent,key),Slice(after,parent,key));
            }
        }
        return result;
    }
    private async Task<JsonObject> CompareYearClose432Async(JsonObject input,CancellationToken ct)
    {
        var expected=input["expected"]!.AsObject();var actual=input["after"]!.AsObject();var before=input["before"]!.AsObject();
        var paths=new List<(string? Parent,string Key)>();
        foreach(var key in expected.Select(p=>p.Key).Concat(actual.Select(p=>p.Key)).Concat(before.Select(p=>p.Key)).Distinct(StringComparer.Ordinal)) {
            if(key!="v12"){paths.Add((null,key));continue;}
            foreach(var name in new[]{expected,actual,before}.SelectMany(d=>(d["v12"] as JsonObject??new JsonObject()).Select(p=>p.Key)).Distinct(StringComparer.Ordinal))paths.Add(("v12",name));
        }
        JsonNode? Value(JsonObject d,(string? Parent,string Key) p)=>(p.Parent is null?d:d[p.Parent] as JsonObject)?[p.Key];
        JsonObject Slice(JsonObject d,(string? Parent,string Key) p){var result=new JsonObject();var owner=p.Parent is null?d:d[p.Parent] as JsonObject;if(owner is null||!owner.ContainsKey(p.Key))return result;if(p.Parent is null)result[p.Key]=owner[p.Key]?.DeepClone();else result[p.Parent]=new JsonObject{[p.Key]=owner[p.Key]?.DeepClone()};return result;}
        void Include(JsonObject slice,JsonObject d,string table){if(d["v12"] is JsonObject extension&&extension.ContainsKey(table)){slice["v12"]??=new JsonObject();slice["v12"]![table]=extension[table]?.DeepClone();}}
        // These scalar fields are retained by stable431 and never substituted
        // as generated IDs/clocks. A matching alias candidate must match them;
        // keep every possible match, including ambiguous duplicates.
        string[][] discriminators432=[["partyId"],["studentId"],["after","studentId"],["supplierId"],["staffId"],["financialAccountId"],["partyType"],["kind"],["action"],["table"],["yearId"],["amount"],["after","yearId"],["after","amount"]];
        static (bool Exists,JsonNode? Value) Leaf432(JsonObject row,string[] path){JsonNode? value=row;foreach(var key in path){if(value is not JsonObject owner||!owner.TryGetPropertyValue(key,out value))return(false,null);}return(true,value);}
        JsonArray Candidates432(JsonArray candidates,JsonArray selected){var targets=selected.OfType<JsonObject>().ToArray();if(targets.Length!=selected.Count)return candidates.DeepClone().AsArray();return new JsonArray(candidates.Where(row=>row is not JsonObject value||targets.Any(target=>discriminators432.All(path=>{var e=Leaf432(target,path);var a=Leaf432(value,path);return e.Exists==a.Exists&&(!e.Exists||e.Value is JsonObject or JsonArray||a.Value is JsonObject or JsonArray||JsonNode.DeepEquals(e.Value,a.Value));}))).Select(r=>r?.DeepClone()).ToArray());}
        JsonArray aliases=input["repairedLinks431"]!.DeepClone().AsArray(),paired=[],clocks=[],reused=[];
        var clocksVerified432=false;
        JsonObject Envelope(JsonObject e,JsonObject a,JsonObject b)=>new(){["expected"]=e,["after"]=a,["before"]=b,["actor"]=input["actor"]!.DeepClone(),["event"]=input["event"]!.DeepClone(),["stamp"]=input["stamp"]!.DeepClone(),["closing431"]=input["closing431"]!.DeepClone(),["repairedLinks431"]=input["repairedLinks431"]!.DeepClone(),["aliases432"]=aliases.DeepClone(),["paired432"]=paired.DeepClone(),["openingClocks432"]=clocks.DeepClone(),["reusedIds432"]=reused.DeepClone()};
        string Name((string? Parent,string Key) p)=>p.Parent is null?p.Key:p.Parent+"."+p.Key;
        string[] priority=["openingBalances","v12.journalEntries","v12.journalLines","v12.yearClosings","v12.operationLedger"];
        var independent=new HashSet<string>(["v6AuditLog","v12.auditChain","v12.operationCount","v12.schoolLicenseUsage","v12.notifications"],StringComparer.Ordinal);
        foreach(var path in paths.Where(p=>Value(expected,p) is JsonArray&&!independent.Contains(Name(p))).OrderBy(p=>{var order=Array.IndexOf(priority,Name(p));return order<0?10:order;})) {
            var rows=Value(expected,path)!.AsArray();
            for(var start=0;start<rows.Count;start+=100) {
                ct.ThrowIfCancellationRequested();var e=Slice(expected,path);var chunk=new JsonArray(rows.Skip(start).Take(100).Select(r=>r?.DeepClone()).ToArray());
                if(path.Parent is null)e[path.Key]=chunk;else e[path.Parent]![path.Key]=chunk;
                var a=Slice(actual,path);var b=Slice(before,path);
                if(Value(actual,path) is JsonArray candidates){var selectedCandidates432=Candidates432(candidates,chunk);if(path.Parent is null)a[path.Key]=selectedCandidates432;else a[path.Parent]![path.Key]=selectedCandidates432;}
                Include(b,before,"operationLedger");var envelope=Envelope(e,a,b);envelope["aliasOffset432"]=start;
                envelope["clocksVerified432"]=clocksVerified432;if(!clocksVerified432&&actual.ContainsKey("openingBalances"))envelope["clockOpening432"]=actual["openingBalances"]?.DeepClone();
                var proof=await RunAsync("yearCloseAliases432",envelope,ct);
                aliases=proof["aliases432"]!.DeepClone().AsArray();paired=proof["paired432"]!.DeepClone().AsArray();clocks=proof["openingClocks432"]!.DeepClone().AsArray();reused=proof["reusedIds432"]!.DeepClone().AsArray();
                clocksVerified432=true;
            }
        }
        foreach(var path in paths) {
            ct.ThrowIfCancellationRequested();var e=Slice(expected,path);var a=Slice(actual,path);var b=Slice(before,path);Include(b,before,"operationLedger");
            var proof=await RunAsync("yearCloseValues432",Envelope(e,a,b),ct);if(proof["ok"]?.ToString()!="true")throw new InvalidDataException("Closing value comparison proof is missing.");
        }
        return new JsonObject{["ok"]=true};
    }
}
