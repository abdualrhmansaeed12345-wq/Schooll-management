using System.Reflection;
using System.Runtime.Loader;
using System.Text.Json;
using System.Text.Json.Nodes;

var backend=Path.GetFullPath(args[0]);
AssemblyLoadContext.Default.Resolving+=(_,name)=>File.Exists(Path.Combine(backend,name.Name+".dll"))?AssemblyLoadContext.Default.LoadFromAssemblyPath(Path.Combine(backend,name.Name+".dll")):null;
Directory.CreateDirectory(Path.Combine(AppContext.BaseDirectory,"BusinessRules"));
foreach(var f in Directory.GetFiles(Path.Combine(backend,"BusinessRules")))File.Copy(f,Path.Combine(AppContext.BaseDirectory,"BusinessRules",Path.GetFileName(f)),true);
var assembly=AssemblyLoadContext.Default.LoadFromAssemblyPath(Path.Combine(backend,"SchoolManagement.SyncApi.dll"));
var type=assembly.GetType("SchoolManagement.SyncApi.Infrastructure.NativeRules",true)!;
var instance=Activator.CreateInstance(type,true)!;
var run=type.GetMethod("RunAsync",BindingFlags.Instance|BindingFlags.NonPublic)!;
var service=assembly.GetType("SchoolManagement.SyncApi.Services.NativeSyncService",true)!;
var financial=service.GetMethod("ValidateFinancial",BindingFlags.Static|BindingFlags.NonPublic)!;
var retry=service.GetMethod("FeeMutationReceipt470",BindingFlags.Static|BindingFlags.NonPublic)!;
var apply=assembly.GetType("SchoolManagement.SyncApi.Infrastructure.JsonDelta",true)!.GetMethod("ApplyBatch432",BindingFlags.Static|BindingFlags.NonPublic)!;
var report=new JsonArray();var failed=0;
Exception Cause(Exception e){while(e is TargetInvocationException&&e.InnerException is not null)e=e.InnerException;return e;}
foreach(var row in JsonNode.Parse(File.ReadAllText(args[1]))!.AsArray().OfType<JsonObject>())
{
    var input=row["input"]!.DeepClone().AsObject();var wire=input["changes"]!.ToJsonString();string? error=null;
    try
    {
        var after=input["before"]!.DeepClone().AsObject();
        var changes=input["changes"]!.AsArray().Select(c=>JsonDocument.Parse(c!.ToJsonString()).RootElement.Clone()).ToArray();
        apply.Invoke(null,[after,changes]);input["after"]=after;
        var output=await (Task<JsonObject>)run.Invoke(instance,["validate",input,CancellationToken.None])!;
        financial.Invoke(null,[input["before"]!.AsObject(),after,input["changes"]!.AsArray(),output["lifecycle349"]?.ToString()=="true",output["gradeMigration349"]?.ToString()=="true"]);
    }
    catch(Exception ex){error=Cause(ex).Message;}
    var ok=(error is null)==row["accept"]!.GetValue<bool>()&&wire==input["changes"]!.ToJsonString();
    if(!ok)failed++;
    report.Add(new JsonObject{["name"]=row["name"]!.DeepClone(),["ok"]=ok,["accepted"]=error is null,["error"]=error});
    Console.WriteLine((ok?"PASS ":"FAIL ")+row["name"]+" "+error);
}
var receipt=new JsonObject{["status"]="Failed",["phase"]="Failed",["revision"]=0,["errorCode"]="BUSINESS_RULE_REJECTED",["message"]="نهاية تدقيق الرسوم لا تطابق التعريف المحفوظ."};
foreach(var (name,key,value) in new(string,string,JsonNode?)[]{("exact","message",receipt["message"]!.DeepClone()),("applied","status",JsonValue.Create("Applied")),("prepared","phase",JsonValue.Create("Prepared")),("nonzero","revision",JsonValue.Create(1)),("conflict","errorCode",JsonValue.Create("OPERATION_CONFLICT")),("retired","errorCode",JsonValue.Create("OPERATION_RETIRED461")),("other-rejection","message",JsonValue.Create("السنة الدراسية مقفلة"))})
{
    var r=receipt.DeepClone().AsObject();r[key]=value;var allowed=(bool)retry.Invoke(null,[r])!;var ok=allowed==(name=="exact");if(!ok)failed++;
    report.Add(new JsonObject{["name"]="receipt-"+name,["ok"]=ok,["retryable"]=allowed});
}
var result=new JsonObject{["ok"]=failed==0,["checks"]=report.Count,["failed"]=failed,["backendSha256"]=Convert.ToHexString(System.Security.Cryptography.SHA256.HashData(File.ReadAllBytes(Path.Combine(backend,"SchoolManagement.SyncApi.dll")))) .ToLowerInvariant(),["actualCSharpJint"]=true,["actualJsonDelta"]=true,["syntheticOnly"]=true,["productionDataTouched"]=false,["results"]=report};
File.WriteAllText(args[2],result.ToJsonString(new JsonSerializerOptions{WriteIndented=true}));
Console.WriteLine(JsonSerializer.Serialize(new{ok=failed==0,checks=report.Count,failed}));
if(failed>0)Environment.ExitCode=1;
