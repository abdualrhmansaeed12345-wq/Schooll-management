using System.Diagnostics;
using System.Reflection;
using System.Text.Json;
using System.Text.Json.Nodes;

if(args.Length!=2)throw new Exception("Usage: HistoricalBackend452 <synthetic fixture.json> <report.json>");
var fixtures=JsonNode.Parse(File.ReadAllBytes(args[0]))!.AsObject();
if(fixtures["format"]?.ToString()!="synthetic-historical-backend452"||fixtures["syntheticOnly"]?.ToString()!="true")throw new Exception("Synthetic historical fixtures required");
var assembly=Assembly.Load("SchoolManagement.SyncApi");var type=assembly.GetType("SchoolManagement.SyncApi.Infrastructure.NativeRules",true)!;var service=assembly.GetType("SchoolManagement.SyncApi.Services.NativeSyncService",true)!;
var rules=Activator.CreateInstance(type,true)!;var run=type.GetMethod("RunAsync",BindingFlags.Instance|BindingFlags.NonPublic)!;
var financial=service.GetMethod("ValidateFinancial",BindingFlags.Static|BindingFlags.NonPublic)!;
var actorType=service.GetNestedType("Actor",BindingFlags.NonPublic)!;
var selector=service.GetMethod("HistoricalCommands452",BindingFlags.Static|BindingFlags.NonPublic)!;
var names=type.GetMethod("HistoricalStudents452",BindingFlags.Static|BindingFlags.NonPublic)!;
var snapshot=assembly.GetType("SchoolManagement.SyncApi.Infrastructure.SnapshotValidator",true)!.GetMethod("ValidateHistorical452",BindingFlags.Static|BindingFlags.NonPublic)!;
var checks=new JsonArray();var failed=0;
void Check(string name,bool ok,string? details=null){checks.Add(new JsonObject{["name"]=name,["ok"]=ok,["details"]=details});Console.WriteLine((ok?"PASS ":"FAIL ")+name);if(!ok)failed++;}
Exception Unwrap(Exception error){while(error is TargetInvocationException&&error.InnerException is not null)error=error.InnerException;return error;}
string Code(Exception error)=>error.GetType().GetProperty("Code",BindingFlags.Public|BindingFlags.NonPublic|BindingFlags.Instance)?.GetValue(error)?.ToString()??"";
async Task<JsonObject> Run(JsonObject value)=>(JsonObject)await (Task<JsonObject>)run.Invoke(rules,new object[]{"validate",value,CancellationToken.None})!;
foreach(var (name,node)in fixtures["cases"]!.AsObject())
{
 var value=node!.DeepClone().AsObject();var original=value.ToJsonString();var clock=Stopwatch.StartNew();
 try{var result=await Run(value);Check("complete native historical replay "+name,result["historicalImport452"]?.ToString()=="true"&&result["canonicalChanges350"] is JsonArray{Count:0},clock.Elapsed.TotalMilliseconds+"ms");}
 catch(Exception error){Check("complete native historical replay "+name,false,Unwrap(error).Message);}
 try{var actor=Activator.CreateInstance(actorType,BindingFlags.Instance|BindingFlags.Public|BindingFlags.NonPublic,null,new object[]{value["schoolId452"]!.ToString(),"Synthetic school",0L,value["actor"]!.AsObject(),true,"synthetic"},null)!;financial.Invoke(null,new object[]{value["before"]!,value["after"]!,value["changes"]!,actor,false,false,false});var roots=value["changes"]!.AsArray().OfType<JsonObject>().Select(c=>c["path"]![0]!.ToString()).Distinct().ToArray();snapshot.Invoke(null,new object?[]{value["after"]!,roots,value["before"]!});Check("native snapshot and financial invariants "+name,true);}
 catch(Exception error){Check("native snapshot and financial invariants "+name,false,Unwrap(error).Message);}
 Check("native historical input immutable "+name,value.ToJsonString()==original);
}
foreach(var sample in fixtures["negative"]!.AsArray().OfType<JsonObject>())
{
 var name=sample["name"]!.ToString();var value=sample["input"]!.DeepClone().AsObject();var original=value.ToJsonString();
 try{await Run(value);Check("native historical rejection "+name,false,"Unexpected acceptance");}
 catch(Exception error){var actual=Unwrap(error);Check("native historical rejection "+name,Code(actual)=="BUSINESS_RULE_REJECTED",Code(actual)+": "+actual.Message);}
 Check("native rejected input immutable "+name,value.ToJsonString()==original);
}
JsonArray Changes(string name)=>fixtures["cases"]![name]!["changes"]!.DeepClone().AsArray();
try{Check("single command selects narrow native scope",((JsonArray)selector.Invoke(null,new object[]{Changes("create_old_year")})!).Count==1);}catch(Exception error){Check("single command selects narrow native scope",false,Unwrap(error).Message);}
try{Check("dependent offline commands select one coherent scope",((JsonArray)selector.Invoke(null,new object[]{Changes("correction_offline")})!).Count==3);}catch(Exception error){Check("dependent offline commands select one coherent scope",false,Unwrap(error).Message);}
try{var mixed=fixtures["negative"]!.AsArray().OfType<JsonObject>().Single(n=>n["name"]!.ToString()=="mixed_invoice");selector.Invoke(null,new object[]{mixed["input"]!["changes"]!.DeepClone()});Check("native selector rejects mixed finance",false);}catch(Exception error){Check("native selector rejects mixed finance",Code(Unwrap(error))=="HISTORICAL_IMPORT_MIXED_DOMAIN");}
try{
 var request=fixtures["cases"]!["create_old_year"]!["after"]!["v12"]!["operationLedger"]![0]!["request"]!.DeepClone().AsObject();request["sheets"]![0]!["students"]![0]!["name"]="أَحمــدُ عَلِيّ";
 var students=new JsonArray(new JsonObject{["id"]="MATCH1",["name"]="احمد علي"},new JsonObject{["id"]="MATCH2",["fullName"]="أحمد،علي"},new JsonObject{["id"]="OTHER",["name"]="طالب آخر"});
 var result=(string[])names.Invoke(null,new object[]{students,new JsonArray(request),CancellationToken.None})!;Check("native selector uses exact shared Arabic Unicode normalization",result.OrderBy(s=>s).SequenceEqual(new[]{"MATCH1","MATCH2"}));
}catch(Exception error){Check("native selector uses exact shared Arabic Unicode normalization",false,Unwrap(error).Message);}
Check("fixture covers at least one thousand historical grades",fixtures["cases"]!["hundred_pupils_thousand_grades"]!["after"]!["grades"]!.AsArray().Count>=1001);
var inactive=fixtures["cases"]!["inactive_existing_pupil"]!;
Check("archived pupil is never activated by the import",inactive["after"]!["students"]![0]!["active"]?.ToString()=="false"&&inactive["after"]!["students"]![0]!["status"]?.ToString()=="archived");
try{var invalid=inactive["after"]!.DeepClone();invalid["students"]=new JsonArray();snapshot.Invoke(null,new object?[]{invalid,new[]{"academicHistory","studentGuardians292"},inactive["before"]!});Check("historical membership remains strict when no pupils are present",false);}catch(Exception error){Check("historical membership remains strict when no pupils are present",new[]{"GUARDIAN_LINK_INVALID","HISTORY_STUDENT_INVALID"}.Contains(Code(Unwrap(error))));}
var expected=fixtures["expectedChecks"]!.GetValue<int>();if(checks.Count!=expected)throw new Exception($"Historical native count mismatch {checks.Count}/{expected}");
var report=new JsonObject{["protocol"]=1,["ok"]=failed==0,["syntheticOnly"]=true,["productionTouched"]=false,["compiledNativeRules"]=true,["passed"]=checks.Count-failed,["failed"]=failed,["checks"]=checks};
Directory.CreateDirectory(Path.GetDirectoryName(Path.GetFullPath(args[1]))!);File.WriteAllText(args[1],report.ToJsonString(new JsonSerializerOptions{WriteIndented=true}));Console.WriteLine(report.ToJsonString());Environment.ExitCode=failed==0?0:1;
