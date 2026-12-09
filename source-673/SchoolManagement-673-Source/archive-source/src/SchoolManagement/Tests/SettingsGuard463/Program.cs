using System.Reflection;
using System.Runtime.Loader;
using System.Text.Json.Nodes;
var root=Path.GetFullPath(args[0]);
var area=Path.Combine(root,"artifacts","SettingsGuard463");
var backend=Environment.GetEnvironmentVariable("SCHOOL_GUARD463_BACKEND")??Path.Combine(area,"Backend");
AssemblyLoadContext.Default.Resolving+=(_,name)=>File.Exists(Path.Combine(backend,name.Name+".dll"))?AssemblyLoadContext.Default.LoadFromAssemblyPath(Path.Combine(backend,name.Name+".dll")):null;
foreach(var f in Directory.GetFiles(Path.Combine(backend,"BusinessRules"))){Directory.CreateDirectory(Path.Combine(AppContext.BaseDirectory,"BusinessRules"));File.Copy(f,Path.Combine(AppContext.BaseDirectory,"BusinessRules",Path.GetFileName(f)),true);}
var asm=AssemblyLoadContext.Default.LoadFromAssemblyPath(Path.Combine(backend,"SchoolManagement.SyncApi.dll"));
var type=asm.GetType("SchoolManagement.SyncApi.Infrastructure.NativeRules",true)!;
var instance=Activator.CreateInstance(type,true)!;
var run=type.GetMethod("RunAsync",BindingFlags.Instance|BindingFlags.NonPublic)!;
var service=asm.GetType("SchoolManagement.SyncApi.Services.NativeSyncService",true)!;
var financial=service.GetMethod("ValidateFinancial",BindingFlags.Static|BindingFlags.NonPublic)!;
var retry=service.GetMethod("AcademicStageUnsupportedReceipt463",BindingFlags.Static|BindingFlags.NonPublic)!;
var rows=JsonNode.Parse(File.ReadAllText(Path.Combine(area,"fixtures.json")))!.AsArray();foreach(var x in JsonNode.Parse(File.ReadAllText(Path.Combine(root,"Tests","SyncAudit463","inventory-native463.json")))!.AsArray())rows.Add(x!.DeepClone());
var jsonDelta=asm.GetType("SchoolManagement.SyncApi.Infrastructure.JsonDelta",true)!.GetMethod("ApplyBatch432",BindingFlags.Public|BindingFlags.NonPublic|BindingFlags.Static)!;
var results=new JsonArray();var checks=0;
Exception Cause(Exception e){while(e is TargetInvocationException&&e.InnerException is not null)e=e.InnerException;return e;}
void Check(bool value,string name){if(!value)throw new Exception(name);checks++;Console.WriteLine("PASS "+name);}
foreach(var f in rows.OfType<JsonObject>()){
 var input=f["input"]!.DeepClone().AsObject();var name=f["name"]!.ToString();var expected=f["accept"]!.GetValue<bool>();JsonObject? output=null;string? error=null;
 try{var wireAfter=input["before"]!.DeepClone().AsObject();var wireElements=input["changes"]!.AsArray().Select(c=>System.Text.Json.JsonDocument.Parse(c!.ToJsonString()).RootElement.Clone()).ToArray();jsonDelta.Invoke(null,[wireAfter,wireElements]);input["after"]=wireAfter;output=await (Task<JsonObject>)run.Invoke(instance,["validate",input,CancellationToken.None])!;
 financial.Invoke(null,[input["before"]!.AsObject(),input["after"]!.AsObject(),input["changes"]!.AsArray(),output["lifecycle349"]?.ToString()=="true",output["gradeMigration349"]?.ToString()=="true"]);}
 catch(Exception ex){error=Cause(ex).Message;}
 Check((error is null)==expected,name+(error is null?" accepted":" rejected: "+error));
 results.Add(new JsonObject{["name"]=name,["ok"]=true,["accepted"]=error is null,["message"]=error});
 if(expected&&name.StartsWith("admission-"))Check(output!["gradeMigration349"]?.ToString()=="true",name+" receives proven initialization commit flag");
}
var sample=rows[0]!["input"]!.AsObject();
var failChanges=sample["changes"]!.DeepClone().AsArray();
failChanges.Add(new JsonObject{["path"]=new JsonArray("unknownDomain463"),["beforeExists"]=false,["afterExists"]=true,["after"]=new JsonArray()});
try{financial.Invoke(null,[sample["before"]!.AsObject(),sample["after"]!.AsObject(),failChanges,false,true]);throw new Exception("Unknown domain was accepted");}
catch(TargetInvocationException ex){Check(Cause(ex).Message.Contains("حارس"),"unknown domain still fails closed");}
var receipt=new JsonObject{["status"]="Failed",["phase"]="Failed",["revision"]=0L,["errorCode"]="DOMAIN_GUARD_NOT_PORTED",["message"]="حارس هذا النوع من السجلات لم يكتمل بعد؛ العملية المحلية محفوظة: academicStages292."};
bool Eligible(JsonObject row)=>(bool)retry.Invoke(null,[row])!;
Check(Eligible(receipt),"only exact old failed stage receipt may advertise retry");
var stageSelectorReceipt=receipt.DeepClone().AsObject();stageSelectorReceipt["message"]=stageSelectorReceipt["message"]!.ToString()+"{\"id\":\"STAGE-SELECTOR463\"}";Check(Eligible(stageSelectorReceipt),"old stage record-selector receipt advertises guarded retry");
foreach(var (key,value) in new (string,JsonNode?)[]{("status",JsonValue.Create("Applied")),("phase",JsonValue.Create("Applied")),("revision",JsonValue.Create(1L)),("errorCode",JsonValue.Create("BUSINESS_RULE_REJECTED")),("message",JsonValue.Create("حارس هذا النوع من السجلات لم يكتمل بعد؛ العملية المحلية محفوظة: other.")),("revision",JsonValue.Create("0"))}){
 var r=receipt.DeepClone().AsObject();r[key]=value;Check(!Eligible(r),"no retry for altered receipt "+key+"="+value);
}
var historical=service.GetMethod("HistoricalCommands452",BindingFlags.Static|BindingFlags.NonPublic)!;
Check(historical.Invoke(null,[sample["changes"]!.AsArray()]) is null,"real whole-array bootstrap is not a historical command and cannot throw 500");
foreach(var body in new JsonNode?[]{new JsonArray(),JsonValue.Create("not-a-ledger-row")}){var c=new JsonArray(new JsonObject{["path"]=new JsonArray("v12","operationLedger"),["beforeExists"]=false,["afterExists"]=true,["after"]=body});Check(historical.Invoke(null,[c]) is null,"non-object ledger initializer stays outside historical classifier");}
var reserved=new JsonArray(new JsonObject{["path"]=new JsonArray("v12","operationLedger",new JsonObject{["id"]="HIST452-MALFORMED463"}),["beforeExists"]=false,["afterExists"]=true,["after"]=new JsonArray()});try{historical.Invoke(null,[reserved]);throw new Exception("Malformed reserved receipt accepted");}catch(TargetInvocationException ex){Check(Cause(ex).GetType().Name=="ApiProblemException","malformed reserved historical ID is rejected as domain error instead of 500");}
var inventoryRetry=service.GetMethod("InventorySettingsUnsupportedReceipt463",BindingFlags.Static|BindingFlags.NonPublic)!;
bool InventoryEligible(JsonObject r)=>(bool)inventoryRetry.Invoke(null,[r])!;
foreach(var root463 in new[]{"inventoryPolicies292","inventoryCategories292","inventoryUnits292"}){var r=receipt.DeepClone().AsObject();r["message"]="حارس هذا النوع من السجلات لم يكتمل بعد؛ العملية المحلية محفوظة: "+root463+".";Check(InventoryEligible(r),"old inventory receipt retry capability "+root463);r["message"]=r["message"]!.ToString()+"{\"id\":\"EXISTING463\"}";Check(InventoryEligible(r),"old keyed inventory receipt recognized "+root463);r["revision"]=1L;Check(!InventoryEligible(r),"already committed inventory cannot be retried "+root463);}
Check(!InventoryEligible(receipt),"inventory capability never applies to unrelated stages");
var scope=type.GetMethod("OperationalAccountScope461",BindingFlags.Static|BindingFlags.NonPublic)!;
JsonObject Scoped(JsonObject x)=>(JsonObject)scope.Invoke(null,[x])!;
var proof=sample.DeepClone().AsObject();
foreach(var side in new[]{"before","after"})proof[side]!["users"]!.AsArray().Add(new JsonObject{["id"]="SCOPE463-OTHER",["role"]="parent",["active"]=true,["permissions"]=new JsonObject{["grades"]=new JsonObject{["view"]=false}},["officePermissions"]=new JsonObject{["canView"]=false}});
var savedProof=proof.ToJsonString();var projected=Scoped(proof);
Check(!ReferenceEquals(projected,proof),"settings with structural companions selects equal-account projection");
Check(proof.ToJsonString()==savedProof,"scope never changes original input or wire bodies");
Check(JsonNode.DeepEquals(projected["before"]!["users"]![0],proof["before"]!["users"]![0]),"actor full permission tree remains exact");
Check(projected["before"]!["users"]![1]!["permissions"] is null&&JsonNode.DeepEquals(projected["before"]!["users"]![1]!["officePermissions"],proof["before"]!["users"]![1]!["officePermissions"]),"only unrelated permission copies leave private view");
var altered=proof.DeepClone().AsObject();altered["after"]!["users"]![1]!["permissions"]!["grades"]!["view"]=true;Check(ReferenceEquals(Scoped(altered),altered),"permission changes cannot enter equal-account projection");
altered=proof.DeepClone().AsObject();altered["changes"]!.AsArray().Add(new JsonObject{["path"]=new JsonArray("v12","roleTemplates250",new JsonObject{["id"]="ROLE463"}),["beforeExists"]=false,["afterExists"]=true,["after"]=new JsonObject{["id"]="ROLE463"}});Check(ReferenceEquals(Scoped(altered),altered),"role templates with stage cannot enter settings projection");
altered=proof.DeepClone().AsObject();var filtered=new JsonArray(altered["changes"]!.AsArray().OfType<JsonObject>().Where(c=>c["path"]?[0]?.ToString()!="settings").Select(c=>(JsonNode?)c.DeepClone()).ToArray());filtered.Add(new JsonObject{["path"]=new JsonArray("bookDistributions",new JsonObject{["id"]="BOOK463"}),["beforeExists"]=false,["afterExists"]=true,["after"]=new JsonObject{["id"]="BOOK463"}});altered["changes"]=filtered;Check(ReferenceEquals(Scoped(altered),altered),"structural companions require settings even when book primary exists");
altered=proof.DeepClone().AsObject();altered["changes"]!.AsArray().Add(new JsonObject{["path"]=new JsonArray("settings","unknownSetting463"),["beforeExists"]=false,["afterExists"]=true,["after"]=true});Check(ReferenceEquals(Scoped(altered),altered),"unknown settings remain outside narrowed projection");
File.WriteAllText(Path.Combine(area,"NATIVE_SETTINGS463.json"),new JsonObject{["ok"]=true,["checks"]=checks,["wireReplay"]=true,["fixtures"]=results,["backend"]=backend,["productionTouched"]=false}.ToJsonString(new(){WriteIndented=true}));
Console.WriteLine("PASS "+checks+" actual compiled C#/Jint checks");
