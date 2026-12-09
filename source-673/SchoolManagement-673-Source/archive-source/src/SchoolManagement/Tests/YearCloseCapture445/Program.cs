using System.Reflection;
using System.Runtime.Loader;
using System.Text.Json.Nodes;

var backend=Path.GetFullPath(args.Single());
AssemblyLoadContext.Default.Resolving+=(_,name)=>File.Exists(Path.Combine(backend,name.Name+".dll"))?AssemblyLoadContext.Default.LoadFromAssemblyPath(Path.Combine(backend,name.Name+".dll")):null;
var assembly=AssemblyLoadContext.Default.LoadFromAssemblyPath(Path.Combine(backend,"SchoolManagement.SyncApi.dll"));
var method=assembly.GetType("SchoolManagement.SyncApi.Infrastructure.NativeRules",true)!.GetMethod("YearCloseCaptureFields445",BindingFlags.NonPublic|BindingFlags.Static)??throw new Exception("Compiled projection method missing");
int passed=0;
void Check(bool value,string label){if(!value)throw new Exception(label);passed++;Console.WriteLine("PASS "+label);}
JsonObject Field(string[] path,JsonNode? value,bool exists=true)=>new(){["path"]=new JsonArray(path.Select(p=>(JsonNode?)JsonValue.Create(p)).ToArray()),["exists"]=exists,["value"]=value};
JsonArray Run(JsonArray fields)=>(JsonArray)method.Invoke(null,new object[]{fields})!;
JsonObject Project(string[] path,JsonNode? value)=>(JsonObject)Run(new JsonArray(Field(path,value)))[0]!;
bool Equal(JsonNode? a,JsonNode? b)=>JsonNode.DeepEquals(a,b);

var opening=JsonNode.Parse("""[{"id":"A","closingBatchId":"B","sourceYearId":"Y1","yearId":"Y2","createdAt":"stamp","deviceOperationId":"OP","operationRevision":2,"partyType":"student","partyId":"P","accountId":"AC","amount":25.5,"side":"debit","currency":"SAR","baseAmount":51,"baseCurrency":"YER","exchangeRate":2,"valuationSource":"journal","description":{"raw":[1,null,true]},"unread":"large body"},{"id":9007199254740993,"amount":null,"partyId":{"legacy":"id"},"unread":2}]""")!.AsArray();
var source=new JsonArray(Field(["openingBalances"],opening.DeepClone()));var before=source.ToJsonString();var after=Run(source);var rows=after[0]!["value"]!.AsArray();
Check(source.ToJsonString()==before,"caller original manifest unchanged");
Check(rows.Count==opening.Count,"all opening rows retained");
Check(Equal(rows[0]!["id"],opening[0]!["id"])&&Equal(rows[1]!["id"],opening[1]!["id"]),"raw identities and row order retained");
Check(rows[1]!["id"]!.ToJsonString()=="9007199254740993","unsafe numeric identity preserved without coercion");
Check(!rows[0]!.AsObject().ContainsKey("unread")&&!rows[1]!.AsObject().ContainsKey("unread"),"only unread opening fields omitted");
foreach(var key in new[]{"closingBatchId","sourceYearId","yearId","createdAt","deviceOperationId","operationRevision","partyType","partyId","accountId","amount","side","currency","baseAmount","baseCurrency","exchangeRate","valuationSource","description"})Check(Equal(rows[0]![key],opening[0]![key]),"opening required "+key);
Check(rows[1]!.AsObject().ContainsKey("amount")&&rows[1]!["amount"] is null&&!rows[1]!.AsObject().ContainsKey("currency"),"null and missing opening fields remain distinct");
rows[0]!["description"]!["raw"]!.AsArray().Add(3);Check(source.ToJsonString()==before,"projected values are detached from input");
var duplicate=JsonNode.Parse("""[{"id":"D","unread":1},{"id":"D","unread":2},{"id":null,"unread":3},{"unread":4}]""")!;
var entries=Project(["v12","journalEntries"],duplicate)["value"]!.AsArray();
Check(entries.Count==4&&Equal(entries[0]!["id"],entries[1]!["id"]),"duplicate journal IDs and positions preserved");
Check(entries[2]!.AsObject().ContainsKey("id")&&!entries[3]!.AsObject().ContainsKey("id"),"null and missing journal identities preserved");
var line=Project(["v12","journalLines"],JsonNode.Parse("""[{"id":"L","journalId":42,"openingBalanceId326":null,"unread":"money"}]"""))["value"]![0]!.AsObject();
Check(line.Count==3&&line["journalId"]!.ToJsonString()=="42"&&line.ContainsKey("openingBalanceId326"),"journal line alias fields retain raw types and presence");
var reports=JsonNode.Parse("""[{"id":"R","policy":{"students":true,"unknownPolicyFlag":1},"openingBalances":[{"id":"A","amount":5,"description":"memo","unread":1}],"unread":"historic report"}]""")!;
var report=Project(["v12","yearClosingReports"],reports)["value"]![0]!.AsObject();
Check(report.Count==3&&!report.ContainsKey("unread"),"only capture report fields retained");
Check(Equal(report["policy"],reports[0]!["policy"]),"complete policy including invalid extra fields retained for guard");
Check(!report["openingBalances"]![0]!.AsObject().ContainsKey("unread")&&report["openingBalances"]![0]!["amount"]!.ToString()=="5","report declared opening values retained");
foreach(var malformed in new JsonNode?[]{null,JsonValue.Create("legacy"),new JsonObject{["length"]=2},JsonNode.Parse("""[{"id":"A","unread":1},null]"""),JsonNode.Parse("""[{"id":"A","unread":1},42]""")}){
 var saved=malformed?.DeepClone();Check(Equal(Project(["openingBalances"],malformed)["value"],saved),"malformed opening shape retains full original");
}
foreach(var malformed in new[]{"""[{"id":"R","unread":1}]""","""[{"id":"R","openingBalances":null,"unread":1}]""","""[{"id":"R","openingBalances":[42],"unread":1}]"""}){
 var raw=JsonNode.Parse(malformed)!;Check(Equal(Project(["v12","yearClosingReports"],raw.DeepClone())["value"],raw),"malformed report declaration retains full original");
}
var closings=JsonNode.Parse("""[{"id":"C","status":"reopened","openingBalanceIds":["A"],"unknown":1}]""")!;
Check(Equal(Project(["v12","yearClosings"],closings.DeepClone())["value"],closings),"closing and reopen discovery rows remain full");
var removed=Field(["v12","journalEntries"],JsonNode.Parse("""[{"id":"J","unread":1}]"""),false);Check(Equal(Run(new JsonArray(removed.DeepClone()))[0],removed),"removed field shape unchanged");
var unknown=Field(["settings"],new JsonObject{["unknown"]=1});Check(Equal(Run(new JsonArray(unknown.DeepClone()))[0],unknown),"unrelated manifest fields remain unchanged");
var rowMethod=assembly.GetType("SchoolManagement.SyncApi.Infrastructure.NativeRules",true)!.GetMethod("YearCloseCaptureRows445",BindingFlags.NonPublic|BindingFlags.Static)??throw new Exception("Compiled row projection missing");
JsonArray ReadRows(JsonObject prior,JsonArray fields)=>(JsonArray)rowMethod.Invoke(null,new object[]{prior,fields})!;
var priorRows=JsonNode.Parse("""{"openingBalances":[{"id":"OLD-DECLARED"},{"id":"OLD-OTHER"}],"v12":{"journalEntries":[{"id":"OLD-J"}],"journalLines":[{"id":"OLD-L"}],"yearClosings":[{"id":"OLD-C","status":"posted"}],"yearClosingReports":[{"id":"OLD-R","openingBalances":[]}]}}""")!.AsObject();
var rowFields=new JsonArray(
 Field(["openingBalances"],JsonNode.Parse("""[{"id":"OLD-DECLARED"},{"id":"OLD-OTHER"},{"id":"A","closingBatchId":"BATCH","sourceYearId":1,"yearId":2},{"id":"DECLARED-OTHER-BATCH","closingBatchId":"OTHER"},{"id":"SAME-BATCH-OTHER-YEAR","closingBatchId":"BATCH","sourceYearId":{"raw":1},"yearId":99},{"id":"UNRELATED","closingBatchId":"OTHER"}]""")),
 Field(["v12","journalEntries"],JsonNode.Parse("""[{"id":"OLD-J"},{"id":"CURRENT-J"},{"id":"CURRENT-J"}]""")),
 Field(["v12","journalLines"],JsonNode.Parse("""[{"id":"OLD-L","journalId":"OLD-J"},{"id":"L1","journalId":"CURRENT-J","openingBalanceId326":"A"},{"id":"L2","journalId":"CURRENT-J"}]""")),
 Field(["v12","yearClosings"],JsonNode.Parse("""[{"id":"OLD-C","status":"posted"},{"id":"C","reportId":"R","openingJournalId":"CURRENT-J","closingBatchId":"BATCH","fromYearId":1,"toYearId":2,"openingBalanceIds":["A","DECLARED-OTHER-BATCH","OLD-DECLARED"]}]""")),
 Field(["v12","yearClosingReports"],JsonNode.Parse("""[{"id":"OLD-R","openingBalances":[]},{"id":"R","policy":{"invalid":"preserved"},"openingBalances":[{"id":"A"},{"id":"DECLARED-OTHER-BATCH"},{"id":"OLD-DECLARED"}]}]""")));
var priorSaved=priorRows.ToJsonString();var fieldsSaved=rowFields.ToJsonString();var reduced=ReadRows(priorRows,rowFields);
Check(priorRows.ToJsonString()==priorSaved&&rowFields.ToJsonString()==fieldsSaved,"row selection never mutates full before or host manifest");
JsonArray Value445(JsonArray fields,string name)=>fields.OfType<JsonObject>().Single(f=>f["path"]!.AsArray()[^1]!.ToString()==name)["value"]!.AsArray();
Check(Value445(reduced,"openingBalances").Select(r=>r!["id"]!.ToString()).SequenceEqual(new[]{"OLD-DECLARED","A","DECLARED-OTHER-BATCH","SAME-BATCH-OTHER-YEAR"}),"all declared known IDs and fresh batch rows retained in original order");
Check(Value445(reduced,"openingBalances")[3]!["sourceYearId"] is JsonObject&&Value445(reduced,"openingBalances")[3]!["yearId"]!.ToString()=="99","year and source values are not interpreted for row selection");
Check(Value445(reduced,"journalEntries").Count==2&&Value445(reduced,"journalEntries").All(r=>r!["id"]!.ToString()=="CURRENT-J"),"all duplicate current journal identities retained");
Check(Value445(reduced,"journalLines").Count==2&&Value445(reduced,"journalLines")[0]!["id"]!.ToString()=="L1","all current journal lines retained in order");
Check(Equal(Value445(reduced,"yearClosings"),Value445(rowFields,"yearClosings")),"all closing discovery rows retained");
Check(Value445(reduced,"yearClosingReports").Count==1&&Equal(Value445(reduced,"yearClosingReports")[0],Value445(rowFields,"yearClosingReports")[1]),"full selected report policy and declarations retained");
void Fallback445(string name,Action<JsonObject,JsonArray> alter){var b=priorRows.DeepClone().AsObject();var f=rowFields.DeepClone().AsArray();alter(b,f);var saved=f.DeepClone();Check(Equal(ReadRows(b,f),saved),name);}
foreach(var badId in new JsonNode?[]{null,JsonValue.Create(9007199254740993L),new JsonObject{["id"]=1},JsonValue.Create("")}){
 Fallback445("legacy before identity retains full after",(b,f)=>b["openingBalances"]![0]!["id"]=badId?.DeepClone());
 Fallback445("legacy after identity retains full after",(b,f)=>Value445(f,"journalEntries")[0]!["id"]=badId?.DeepClone());
 Fallback445("legacy declared identity retains full after",(b,f)=>Value445(f,"yearClosingReports")[1]!["openingBalances"]![0]!["id"]=badId?.DeepClone());
}
foreach(var reference in new[]{"journalId","openingBalanceId326"})foreach(var badRef in new JsonNode?[]{null,JsonValue.Create(42),new JsonObject{["raw"]=1}})Fallback445("legacy line reference keeps full after",(b,f)=>Value445(f,"journalLines")[0]![reference]=badRef?.DeepClone());
Fallback445("legacy opening batch keeps full after",(b,f)=>Value445(f,"openingBalances")[0]!["closingBatchId"]=42);
Fallback445("missing row identity keeps full after",(b,f)=>Value445(f,"journalLines")[0]!.AsObject().Remove("id"));
Fallback445("missing selected report keeps full after",(b,f)=>Value445(f,"yearClosingReports").RemoveAt(1));
Fallback445("missing declared array keeps full after",(b,f)=>Value445(f,"yearClosingReports")[1]!.AsObject().Remove("openingBalances"));
Fallback445("nonstring closing reference keeps full after",(b,f)=>Value445(f,"yearClosings")[1]!["reportId"]=42);
Fallback445("reopen keeps established full after path",(b,f)=>Value445(f,"yearClosings")[0]!["status"]="reopened");
Fallback445("multiple closes keep full after",(b,f)=>Value445(f,"yearClosings").Add(new JsonObject{["id"]="SECOND"}));
Fallback445("unknown manifest path keeps full after",(b,f)=>f.Add(Field(["settings"],new JsonObject())));
Fallback445("duplicate manifest paths keep full after",(b,f)=>f.Add(f[0]!.DeepClone()));
Fallback445("removed collection keeps full after",(b,f)=>f[0]!["exists"]=false);
Fallback445("malformed row keeps full after",(b,f)=>Value445(f,"journalEntries").Add(1));
Fallback445("missing prior table keeps full after",(b,f)=>b["v12"]!.AsObject().Remove("journalLines"));
Console.WriteLine($"YEAR_CLOSE_CAPTURE445 {passed}/{passed} PASS");
