// Synthetic inputs only. Exercise the unchanged actual C# partition/capture/compare
// route and the same Jint rules used by the HTTP API, without a production school.
using System.Reflection;
using System.Text.Json.Nodes;
if(args.Length!=2)throw new ArgumentException("Supply synthetic case JSON and an explicit evidence path.");
var packet=JsonNode.Parse(File.ReadAllText(args[0]))!.AsObject();if(packet["syntheticOnly"]?.ToString()!="true")throw new InvalidDataException("Synthetic fixture required.");
var assembly=Assembly.Load("SchoolManagement.SyncApi");var type=assembly.GetType("SchoolManagement.SyncApi.Infrastructure.NativeRules",true)!;var service=assembly.GetType("SchoolManagement.SyncApi.Services.NativeSyncService",true)!;
var flags=BindingFlags.NonPublic|BindingFlags.Public|BindingFlags.Instance;var staticFlags=BindingFlags.NonPublic|BindingFlags.Static;var checks=new JsonArray();
foreach(var row in packet["cases"]!.AsArray().OfType<JsonObject>()){
 var input=row["input"]!.AsObject();var before=input["before"]!.DeepClone().AsObject();var after=input["after"]!.DeepClone().AsObject();var changes=input["changes"]!.DeepClone().AsArray();var expected=row["accepted"]!.GetValue<bool>();var accepted=false;string? error=null;
 var rules=Activator.CreateInstance(type,true)!;
 try{
  var scope=await (Task<JsonObject>)type.GetMethod("PrepareYearLifecycle391Async",flags)!.Invoke(rules,[before,after,changes,CancellationToken.None,null])!;
  var manifest=(JsonObject)service.GetMethod("YearCreationAfter389",staticFlags)!.Invoke(null,[scope["after"]!.AsObject(),changes])!;
  var actual=new JsonObject{["before"]=scope["before"]!.DeepClone(),["actor"]=input["actor"]!.DeepClone(),["changes"]=changes.DeepClone(),["yearLifecycleAfter391"]=manifest,["yearCloseEvidence391"]=scope["evidence"]!.DeepClone(),["compactValidation350"]=true};
  var result=await (Task<JsonObject>)type.GetMethod("RunAsync",flags)!.Invoke(rules,["validate",actual,CancellationToken.None])!;accepted=result["lifecycle349"]?.ToString()=="true";
 }catch(Exception ex){error=ex.GetBaseException().Message;}
 var check=new JsonObject{["name"]=row["name"]!.DeepClone(),["ok"]=expected==accepted,["accepted"]=accepted,["message"]=error};checks.Add(check);
 if(expected!=accepted)throw new InvalidDataException(check.ToJsonString());
}
var report=new JsonObject{["ok"]=true,["checks"]=checks,["passed"]=checks.Count,["actualNativeCSharpYearPartitionAndGuard"]=true,["syntheticOnly"]=true,["productionSchoolAccessed"]=false};
var output=Path.GetFullPath(args[1]);Directory.CreateDirectory(Path.GetDirectoryName(output)!);File.WriteAllText(output,report.ToJsonString());Console.WriteLine("Native year scope533: "+checks.Count+" passed.");
