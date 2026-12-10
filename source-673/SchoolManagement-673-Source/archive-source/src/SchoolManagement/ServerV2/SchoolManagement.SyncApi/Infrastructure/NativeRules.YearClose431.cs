using System.Text.Json.Nodes;

namespace SchoolManagement.SyncApi.Infrastructure;

internal sealed partial class NativeRules
{
    // Capture reads actual references only; the independent host comparison
    // below still receives every original field and row. Keep raw identities,
    // row order and presence exact, without interpreting legacy ID coercions.
    private static JsonArray YearCloseCaptureFields445(JsonArray fields)
    {
        string[] matched=["partyType","partyId","accountId","amount","side","currency","baseAmount","baseCurrency","exchangeRate","valuationSource","description"];
        static JsonNode? Project445(JsonNode? value,IEnumerable<string> keys) {
            if(value is not JsonArray rows||rows.Any(r=>r is not JsonObject))return value?.DeepClone();
            var wanted=keys.ToHashSet(StringComparer.Ordinal);
            return new JsonArray(rows.OfType<JsonObject>().Select(row=>(JsonNode)new JsonObject(row.Where(p=>wanted.Contains(p.Key)).Select(p=>KeyValuePair.Create(p.Key,p.Value?.DeepClone())))).ToArray());
        }
        var result=fields.DeepClone().AsArray();
        foreach(var field in result.OfType<JsonObject>()) {
            if(field["path"] is not JsonArray path||field["exists"]?.ToString()!="true"||!field.ContainsKey("value"))continue;
            var name=string.Join('.',path.Select(p=>p?.ToString()));
            if(name=="openingBalances")field["value"]=Project445(field["value"],new[]{"id","closingBatchId","sourceYearId","yearId","createdAt","deviceOperationId","operationRevision"}.Concat(matched));
            else if(name=="v12.journalEntries")field["value"]=Project445(field["value"],["id"]);
            else if(name=="v12.journalLines")field["value"]=Project445(field["value"],["id","journalId","openingBalanceId326"]);
            else if(name=="v12.yearClosingReports") {
                // A malformed legacy report retains its complete shape so its
                // existing failure/alias behavior cannot be hidden by projection.
                if(field["value"] is not JsonArray reports||reports.Any(r=>r is not JsonObject row||row["openingBalances"] is not JsonArray opening||opening.Any(o=>o is not JsonObject)))continue;
                var projected=Project445(reports,["id","policy","openingBalances","academicFinalVersion533"])!.AsArray();
                foreach(var report in projected.OfType<JsonObject>())report["openingBalances"]=Project445(report["openingBalances"],new[]{"id"}.Concat(matched));
                field["value"]=projected;
            }
        }
        return result;
    }

    // A fresh close reads only these after references during capture. Keep the
    // complete before and host actual images; uncertain legacy identity shapes
    // retain the complete field projection instead of interpreting JS coercion.
    private static JsonArray YearCloseCaptureRows445(JsonObject before,JsonArray fields)
    {
        static bool Text445(JsonObject row,string key,out string value,bool optional=false) {
            value="";if(!row.ContainsKey(key))return optional;
            return row[key] is JsonValue v&&v.TryGetValue<string>(out value!)&&(optional||value.Length>0);
        }
        static bool Rows445(JsonArray? list,params string[] refs)=>list is not null&&list.All(row=>row is JsonObject obj&&Text445(obj,"id",out _)&&refs.All(key=>Text445(obj,key,out _,true)));
        string[] names=["openingBalances","journalEntries","journalLines","yearClosings","yearClosingReports"];
        var actual=new Dictionary<string,JsonArray>(StringComparer.Ordinal);var fieldNames=new Dictionary<JsonObject,string>();
        foreach(var node in fields) {
            if(node is not JsonObject field||field["path"] is not JsonArray path||path.Any(n=>n is not JsonValue v||!v.TryGetValue<string>(out _))||field["exists"] is not JsonValue exists||!exists.TryGetValue<bool>(out var present)||!present||field["value"] is not JsonArray rows)return fields;
            var name=path.Count==1&&path[0]!.GetValue<string>()=="openingBalances"?"openingBalances":path.Count==2&&path[0]!.GetValue<string>()=="v12"?path[1]!.GetValue<string>():"";
            if(!names.Contains(name,StringComparer.Ordinal)||!actual.TryAdd(name,rows))return fields;fieldNames.Add(field,name);
        }
        JsonArray? Prior445(string name)=>name=="openingBalances"?before[name] as JsonArray:before["v12"]?[name] as JsonArray;
        if(names.Any(name=>!actual.ContainsKey(name)||!Rows445(Prior445(name))||!Rows445(actual[name])))return fields;
        if(!Rows445(actual["journalLines"],"journalId","openingBalanceId326")||!Rows445(actual["openingBalances"],"closingBatchId"))return fields;
        var oldClosings=Prior445("yearClosings")!.OfType<JsonObject>().GroupBy(row=>row["id"]!.GetValue<string>()).ToDictionary(group=>group.Key,group=>group.Last(),StringComparer.Ordinal);
        var added=actual["yearClosings"].OfType<JsonObject>().Where(row=>!oldClosings.ContainsKey(row["id"]!.GetValue<string>())).ToArray();
        var reopened=actual["yearClosings"].OfType<JsonObject>().Any(row=>oldClosings.TryGetValue(row["id"]!.GetValue<string>(),out var old)&&old["status"]?.ToString()=="posted"&&row["status"]?.ToString()=="reopened");
        if(added.Length!=1||reopened)return fields;
        var closing=added[0];
        if(new[]{"reportId","openingJournalId","closingBatchId"}.Any(key=>!Text445(closing,key,out _))||closing["openingBalanceIds"] is not JsonArray ids||ids.Any(n=>n is not JsonValue v||!v.TryGetValue<string>(out var id)||id.Length==0))return fields;
        var report=actual["yearClosingReports"].OfType<JsonObject>().FirstOrDefault(row=>row["id"]!.GetValue<string>()==closing["reportId"]!.GetValue<string>());
        if(report?["openingBalances"] is not JsonArray declared||!Rows445(declared))return fields;
        var declaredIds=declared.OfType<JsonObject>().Select(row=>row["id"]!.GetValue<string>()).Concat(ids.Select(id=>id!.GetValue<string>())).ToHashSet(StringComparer.Ordinal);
        var oldOpenings=Prior445("openingBalances")!.OfType<JsonObject>().Select(row=>row["id"]!.GetValue<string>()).ToHashSet(StringComparer.Ordinal);
        var result=new JsonArray();
        foreach(var field in fields.OfType<JsonObject>()) {
            var name=fieldNames[field];var copy=field.DeepClone().AsObject();
            bool Keep445(JsonObject row) {
                var id=row["id"]!.GetValue<string>();
                // Overinclude all fresh batch rows. Source/year values and their
                // coercions remain entirely in the original JS predicate.
                if(name=="openingBalances")return declaredIds.Contains(id)||!oldOpenings.Contains(id)&&row["closingBatchId"]?.GetValue<string>()==closing["closingBatchId"]!.GetValue<string>();
                if(name=="yearClosingReports")return id==closing["reportId"]!.GetValue<string>();
                if(name=="journalEntries")return id==closing["openingJournalId"]!.GetValue<string>();
                if(name=="journalLines")return row["journalId"]?.GetValue<string>()==closing["openingJournalId"]!.GetValue<string>();
                return true;
            }
            copy["value"]=new JsonArray(actual[name].OfType<JsonObject>().Where(Keep445).Select(row=>row.DeepClone()).ToArray());result.Add(copy);
        }
        return result;
    }

    private async Task<JsonObject> VerifyYearClose431Async(JsonObject input,CancellationToken ct)
    {
        // Canonical replay reads only a lifecycle marker from changes. Every
        // original precondition and the full actual manifest remain verified;
        // the independent guard at the end still receives original changes.
        var replay432=input.DeepClone().AsObject();
        // RunAsync parses this detached JSON into a fresh bounded engine. The
        // capture stage can consume that owned image; host originals and the
        // independent comparison/audit stages remain separate and complete.
        replay432["ownedYearReplay432"]=true;
        // Capture reads actual closing/report/opening references only. Other
        // actual collections are compared in the separate complete host stage,
        // rather than parsing their full duplicates during balance calculation.
        replay432["yearLifecycleAfter391"]!["fields"]=YearCloseCaptureRows445(input["before"]!.AsObject(),YearCloseCaptureFields445(new JsonArray(input["yearLifecycleAfter391"]!["fields"]!.AsArray().OfType<JsonObject>().Where(f=>{
            var p=f["path"]!.AsArray();return p.Count==1&&p[0]?.ToString()=="openingBalances"||p.Count==2&&p[0]?.ToString()=="v12"&&(p[1]?.ToString() is "yearClosings" or "yearClosingReports" or "journalEntries" or "journalLines");
        }).Select(f=>(JsonNode?)f.DeepClone()).ToArray())));
        replay432["changes"]=new JsonArray(input["changes"]!.AsArray().OfType<JsonObject>().Where(c=>c["path"]?[0]?.ToString()=="v12"&&(c["path"]?[1]?.ToString() is "yearClosings" or "yearReopenings")&&!(c["beforeExists"]?.ToString()=="false"&&c["after"] is JsonArray{Count:0})).Select(c=>(JsonNode?)c.DeepClone()).ToArray());
        var plan=await RunAsync("yearCloseReplay431",replay432,ct);
        if(plan["expected"] is not JsonObject expected||plan["event"] is not JsonObject event431)throw new InvalidDataException("Year closing replay is missing.");
        var before=input["before"]!.AsObject();var actual=before.DeepClone().AsObject();
        foreach(var field in input["yearLifecycleAfter391"]!["fields"]!.AsArray().OfType<JsonObject>()) {
            var path=field["path"]!.AsArray();if(path.Count is <1 or >2||path.Count==2&&path[0]?.ToString()!="v12")throw new InvalidDataException("Year closing manifest path is invalid.");
            var owner=path.Count==1?actual:actual["v12"]!.AsObject();var key=path[^1]!.ToString();if(field["exists"]?.ToString()=="true")owner[key]=field["value"]?.DeepClone();else owner.Remove(key);
        }
        var corrections=new JsonArray();
        var aliases=new Dictionary<string,string>(StringComparer.Ordinal);
        foreach(var pair in (plan["repairedLinks431"] as JsonArray??[]).OfType<JsonArray>()){if(pair.Count!=2||pair[0] is null||pair[1] is null||!aliases.TryAdd(pair[0]!.ToString(),pair[1]!.ToString()))throw new InvalidDataException("Closing reference proof is invalid.");}
        static string Text431(JsonNode? row,string key)=>(row as JsonObject)?[key]?.ToString()??"";
        JsonArray Rows431(JsonObject image,string table)=>image["v12"]?[table] as JsonArray??[];
        void Replace431(JsonObject row,string table,string key,JsonNode? value) {
            if(JsonNode.DeepEquals(row[key],value))return;
            var id=row["id"]?.DeepClone()??throw new InvalidDataException("Closing reference record is missing.");
            corrections.Add(new JsonObject{["path"]=new JsonArray("v12",table,new JsonObject{["id"]=id},key),["beforeExists"]=row.ContainsKey(key),["before"]=row[key]?.DeepClone(),["afterExists"]=true,["after"]=value?.DeepClone()});row[key]=value?.DeepClone();
        }
        if(aliases.Count>0) {
            var closing=Rows431(actual,"yearClosings").OfType<JsonObject>().Single(r=>Text431(r,"id")==Text431(event431,"id"));
            if(closing["openingBalanceIds"] is not JsonArray ids)throw new InvalidDataException("Closing balance proof is missing.");
            Replace431(closing,"yearClosings","openingBalanceIds",new JsonArray(ids.Select(id=>aliases.TryGetValue(id?.ToString()??"",out var mapped)?(JsonNode?)JsonValue.Create(mapped):id?.DeepClone()).ToArray()));
            var report=Rows431(actual,"yearClosingReports").OfType<JsonObject>().Single(r=>Text431(r,"id")==Text431(event431,"reportId"));
            var balances=report["openingBalances"]!.DeepClone().AsArray();foreach(var row in balances.OfType<JsonObject>())if(aliases.TryGetValue(Text431(row,"id"),out var mapped))row["id"]=mapped;
            Replace431(report,"yearClosingReports","openingBalances",balances);
            foreach(var row in Rows431(actual,"journalLines").OfType<JsonObject>())if(Text431(row,"journalId")==Text431(event431,"openingJournalId")&&aliases.TryGetValue(Text431(row,"openingBalanceId326"),out var mapped))Replace431(row,"journalLines","openingBalanceId326",JsonValue.Create(mapped));
        }
        var originalExpected=expected.DeepClone().AsObject();var comparisonBefore=before.DeepClone().AsObject();var comparisonActual=actual.DeepClone().AsObject();
        void Trim431(JsonObject e,JsonObject b,JsonObject a,string? parent=null) {
            foreach(var key in e.Select(p=>p.Key).Concat(b.Select(p=>p.Key)).Concat(a.Select(p=>p.Key)).Distinct(StringComparer.Ordinal).ToArray()) {
                if(parent is null&&key=="v12"&&e[key] is JsonObject ee&&b[key] is JsonObject bb&&a[key] is JsonObject aa){Trim431(ee,bb,aa,"v12.");continue;}
                var name=(parent??"")+key;var independent=name is "v6AuditLog" or "v12.auditChain" or "v12.operationCount" or "v12.schoolLicenseUsage" or "v12.notifications";
                if(independent||e.ContainsKey(key)==b.ContainsKey(key)&&a.ContainsKey(key)==b.ContainsKey(key)&&JsonNode.DeepEquals(e[key],b[key])&&JsonNode.DeepEquals(a[key],b[key])){e.Remove(key);b.Remove(key);a.Remove(key);}
            }
        }
        Trim431(originalExpected,comparisonBefore,comparisonActual);
        static bool AliasFree431(JsonNode? value,string key) {
            if(key is "id" or "operationId" or "deviceOperationId" or "recordId" or "journalId" or "entryId" or "openingBalanceId326" or "openingJournalId" or "openingBalanceIds" or "promotedEnrollmentIds")return false;
            if(value is JsonObject obj)return obj.All(p=>AliasFree431(p.Value,p.Key));
            if(value is JsonArray array)return array.All(v=>AliasFree431(v,key));
            return true;
        }
        void TrimRows431(JsonObject e,JsonObject b,JsonObject a,string? parent=null) {
            foreach(var (key,value) in e.ToArray()) {
                if(parent is null&&key=="v12"&&value is JsonObject ee&&b[key] is JsonObject bb&&a[key] is JsonObject aa){TrimRows431(ee,bb,aa,"v12");continue;}
                // Prepared ledger rows are required by alias and clock proofs.
                if(parent=="v12"&&key=="operationLedger"||value is not JsonArray er||b[key] is not JsonArray br||a[key] is not JsonArray ar)continue;
                static Dictionary<string,JsonObject>? Index431(JsonArray list){var map=new Dictionary<string,JsonObject>(StringComparer.Ordinal);foreach(var row in list)if(row is not JsonObject obj||obj["id"] is null||!map.TryAdd(obj["id"]!.ToString(),obj))return null;return map;}
                var ei=Index431(er);var bi=Index431(br);var ai=Index431(ar);if(ei is null||bi is null||ai is null)continue;
                var identical=new HashSet<string>(StringComparer.Ordinal);
                foreach(var (id,row) in ei)if(bi.TryGetValue(id,out var old)&&ai.TryGetValue(id,out var actualRow)) {
                    if(JsonNode.DeepEquals(row,old)&&JsonNode.DeepEquals(row,actualRow)){identical.Add(id);continue;}
                    foreach(var field in row.ToArray())if(old.ContainsKey(field.Key)&&actualRow.ContainsKey(field.Key)&&AliasFree431(field.Value,field.Key)&&JsonNode.DeepEquals(field.Value,old[field.Key])&&JsonNode.DeepEquals(field.Value,actualRow[field.Key])){row.Remove(field.Key);old.Remove(field.Key);actualRow.Remove(field.Key);}
                }
                foreach(var list in new[]{er,br,ar})for(var i=list.Count-1;i>=0;i--)if(identical.Contains(list[i]!["id"]!.ToString()))list.RemoveAt(i);
            }
        }
        // All three complete images are compared before redundant historic
        // bodies leave the bounded JS input. Fresh rows and every changed field
        // still pass the original alias, clock and exact financial comparison.
        TrimRows431(originalExpected,comparisonBefore,comparisonActual);
        var comparison=new JsonObject{["before"]=comparisonBefore,["after"]=comparisonActual,["actor"]=input["actor"]!.DeepClone(),["expected"]=originalExpected,["event"]=event431.DeepClone(),["stamp"]=plan["stamp"]!.DeepClone(),["closing431"]=plan["closing431"]!.DeepClone(),["repairedLinks431"]=plan["repairedLinks431"]!.DeepClone()};
        var verified=await CompareYearClose432Async(comparison,ct);if(verified["ok"]?.ToString()!="true")throw new InvalidDataException("Closing comparison proof is missing.");
        // The unchanged full scope still passes every independent metadata,
        // account, infrastructure, transport and audit guard. The internal flag
        // comes only from this completed replay/comparison, never from the wire.
        var audit=input.DeepClone().AsObject();audit.Remove("yearLifecycleAfter391");audit["after"]=actual;audit["verifiedYearLifecycle431"]=true;audit["captureCanonical432"]=true;
        var result=await RunAsync("validate",audit,ct);
        if(result["canonicalImage432"] is not JsonObject canonical432)throw new InvalidDataException("Independent closing canonical image is missing.");
        var canonicalBefore432=new JsonObject();
        string[] root432=["teachers","classSubjects","classCurricula","transportTripEvents292","transportGps292"];
        var portal432=input["changes"]!.AsArray().OfType<JsonObject>().Any(c=>c["path"]?[0]?.ToString()=="v12"&&(c["path"]?[1]?.ToString() is "dataChangeRequests" or "leaveRequests" or "portalFeedback")||c["path"]?[0]?.ToString() is "schoolActivities" or "studentBehaviors");
        if(portal432)root432=[..root432,"students","guardians","users","staff","attendance","leaves","earlyLeave","staffAttendance","staffAttendanceDays","staffDeductions","countries","governorates","directorates","uzlas"];
        foreach(var key in root432)if(actual.ContainsKey(key))canonicalBefore432[key]=actual[key]?.DeepClone();
        canonicalBefore432["v12"]=new JsonObject();foreach(var key in new[]{"notifications","yearClosings","yearClosingReports","journalLines"})if(actual["v12"] is JsonObject extension&&extension.ContainsKey(key))canonicalBefore432["v12"]![key]=extension[key]?.DeepClone();
        var canonicalResult432=await CanonicalYearClose432Async(canonicalBefore432,canonical432,ct);result.Remove("canonicalImage432");result["canonicalChanges350"]=canonicalResult432;
        var changes=result["canonicalChanges350"] as JsonArray??[];
        foreach(var change in changes)corrections.Add(change?.DeepClone());result["canonicalChanges350"]=corrections;return result;
    }
}
