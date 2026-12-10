using System.Diagnostics;
using System.Reflection;
using System.Text.Json;
using System.Text.Json.Nodes;

if (args.Length < 1) throw new Exception("Usage: Backend452 <synthetic-backend452.json> [report.json] [synthetic-timetable452.json]");
var fixtures=JsonNode.Parse(File.ReadAllBytes(args[0]))!.AsObject();
if(fixtures["format"]?.ToString()!="synthetic-backend452")throw new Exception("Synthetic backend452 fixtures required");
var assembly=Assembly.Load("SchoolManagement.SyncApi");
var service=assembly.GetType("SchoolManagement.SyncApi.Services.NativeSyncService",true)!;
var rulesType=assembly.GetType("SchoolManagement.SyncApi.Infrastructure.NativeRules",true)!;
var rules=Activator.CreateInstance(rulesType,true)!;
var invoke=rulesType.GetMethod("RunAsync",BindingFlags.Instance|BindingFlags.NonPublic)!;
var financial=service.GetMethod("ValidateFinancial",BindingFlags.Static|BindingFlags.NonPublic)!;
var actorRead=service.GetMethod("NativeAdministrativeActorRead445",BindingFlags.Static|BindingFlags.NonPublic)!;
var checks=new JsonArray();var failed=0;
void Check(string name,bool ok,string? details=null){checks.Add(new JsonObject{["name"]=name,["ok"]=ok,["details"]=details});Console.WriteLine((ok?"PASS ":"FAIL ")+name);if(!ok)failed++;}
Exception Unwrap(Exception error){while(error is TargetInvocationException&&error.InnerException is not null)error=error.InnerException;return error;}
string Code(Exception error)=>error.GetType().GetProperty("Code",BindingFlags.Public|BindingFlags.NonPublic|BindingFlags.Instance)?.GetValue(error)?.ToString()??"";
void Financial(JsonObject value)=>financial.Invoke(null,new object[]{value["before"]!,value["after"]!,value["changes"]!,false,false});
async Task<JsonObject> Run(string method,JsonObject value)=>(JsonObject)await (Task<JsonObject>)invoke.Invoke(rules,new object[]{method,value,CancellationToken.None})!;
foreach(var (name,node) in fixtures["cases"]!.AsObject()){
 var value=node!.DeepClone().AsObject();var original=value.ToJsonString();var clock=Stopwatch.StartNew();
 try{Financial(value);var result=await Run("validate",value);Check("compiled domain and complete Jint "+name,result["canonicalChanges350"] is JsonArray&&value.ToJsonString()==original,clock.Elapsed.TotalMilliseconds+"ms");}
 catch(Exception error){Check("compiled domain and complete Jint "+name,false,Unwrap(error).Message);}
}
foreach(var sample in fixtures["negative"]!.AsArray().OfType<JsonObject>()){
 var name=sample["name"]!.ToString();var value=sample["input"]!.DeepClone().AsObject();var original=value.ToJsonString();
 try{Financial(value);await Run("validate",value);Check("typed rejection "+name,false,"Unexpected acceptance");}
 catch(Exception error){var actual=Unwrap(error);var code=Code(actual);var expected=code=="BUSINESS_RULE_REJECTED"||name=="salary_closed_year"&&code=="FINANCIAL_YEAR_CLOSED"||name=="salary_imbalance"&&code=="JOURNAL_UNBALANCED"||name=="salary_duplicate_source"&&code=="DUPLICATE_FINANCIAL_SOURCE";Check("typed rejection "+name,expected&&value.ToJsonString()==original,code+": "+actual.Message);}
}
var floor=fixtures["cases"]!["floor_create"]!.DeepClone().AsObject();
bool ActorRead(JsonArray changes)=>(bool)actorRead.Invoke(null,new object[]{changes})!;
Check("keyed floor contract uses full actor and lean unchanged accounts",ActorRead(floor["changes"]!.AsArray()));
var mixed=floor["changes"]!.DeepClone().AsArray();mixed.Add(new JsonObject{["path"]=new JsonArray("users",new JsonObject{["id"]="TU1"},"role"),["beforeExists"]=true,["before"]="teacher",["afterExists"]=true,["after"]="admin"});
Check("mixed user authorization edit cannot use floor account projection",!ActorRead(mixed));
var whole=new JsonArray(new JsonObject{["path"]=new JsonArray("floorAssignments"),["beforeExists"]=true,["before"]=new JsonArray(),["afterExists"]=true,["after"]=floor["after"]!["floorAssignments"]!.DeepClone()});
Check("whole floor list cannot use keyed account projection",!ActorRead(whole));
var salary=fixtures["salary"]!["input"]!.DeepClone().AsObject();
var salaryClock=Stopwatch.StartNew();
try{Financial(salary);var result=await Run("validate",salary);Check("1000 manual journals retain complete salary validation",result["canonicalChanges350"] is JsonArray,salaryClock.Elapsed.TotalMilliseconds+"ms");}
catch(Exception error){Check("1000 manual journals retain complete salary validation",false,Unwrap(error).Message);}
foreach(var group in fixtures["salary"]!["groups"]!.AsArray().OfType<JsonObject>()){
 try{Financial(group);await Run("validate",group.DeepClone().AsObject());Check("independent salary/counter group retains every financial guard",true);}
 catch(Exception error){Check("independent salary/counter group retains every financial guard",false,Unwrap(error).Message);}
}
JsonNode? Pointer(JsonNode? value,string pointer){foreach(var raw in pointer.Split('/').Skip(1)){var key=raw.Replace("~1","/").Replace("~0","~");value=value is JsonArray array?array[int.Parse(key)]:value?[key];}return value;}
if(args.Length>2){
 var extra=JsonNode.Parse(File.ReadAllBytes(args[2]))!.AsObject();if(extra["format"]?.ToString()!="synthetic-timetable452"||extra["syntheticOnly"]?.ToString()!="true")throw new Exception("Synthetic timetable452 fixtures required");
 foreach(var sample in extra["cases"]!.AsArray().OfType<JsonObject>()){
  var name=sample["name"]!.ToString();var method=sample["method"]!.ToString();if(method is not ("project" or "validate"))throw new Exception("Unexpected extra fixture method");
  try{
   var value=sample["input"]!.DeepClone().AsObject();var original=value.ToJsonString();if(method=="validate")Financial(value);var result=await Run(method,value);
   Check("timetable input remains immutable "+name,original==value.ToJsonString());
   foreach(var assertion in sample["assertions"]!.AsArray().OfType<JsonObject>()){
    var label=name+" "+(assertion["path"]?.ToString()??("excludes "+assertion["forbiddenText"]));
    if(assertion["forbiddenText"] is JsonNode forbidden){Check(label,!result.ToJsonString().Contains(forbidden.ToString(),StringComparison.Ordinal));continue;}
    var actual=Pointer(result,assertion["path"]!.ToString());var ok=true;
    if(assertion.ContainsKey("equals"))ok&=JsonNode.DeepEquals(actual,assertion["equals"]);
    if(assertion["count"] is JsonNode count)ok&=actual is JsonArray array&&array.Count==count.GetValue<int>();
    if(assertion["type"]?.ToString()=="array")ok&=actual is JsonArray;
    if(assertion["keys"] is JsonArray keys)ok&=actual is JsonObject obj&&obj.Select(p=>p.Key).OrderBy(k=>k,StringComparer.Ordinal).SequenceEqual(keys.Select(k=>k!.ToString()).OrderBy(k=>k,StringComparer.Ordinal));
    Check(label,ok);
   }
  }catch(Exception error){Check("timetable compiled registry "+name,false,Unwrap(error).Message);}
 }
}
var report=new JsonObject{["protocol"]=1,["ok"]=failed==0,["passed"]=checks.Count-failed,["failed"]=failed,["compiledNativeRules"]=true,["syntheticOnly"]=true,["productionTouched"]=false,["checks"]=checks};
if(args.Length>1){Directory.CreateDirectory(Path.GetDirectoryName(Path.GetFullPath(args[1]))!);File.WriteAllText(args[1],report.ToJsonString(new JsonSerializerOptions{WriteIndented=true}));}
Console.WriteLine(report.ToJsonString());Environment.ExitCode=failed==0?0:1;
