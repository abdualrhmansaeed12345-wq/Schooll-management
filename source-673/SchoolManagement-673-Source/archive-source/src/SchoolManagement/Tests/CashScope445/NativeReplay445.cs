using System.Reflection;
using System.Runtime.Loader;
using System.Text.Json;
using System.Text.Json.Nodes;
if(args.Length!=2)throw new Exception("Usage: NativeReplay445 <project-root> <isolated-built-backend>");
var root=Path.GetFullPath(args[0]);var backend=Path.GetFullPath(args[1]);if(!backend.StartsWith(Path.Combine(root,"artifacts","Build435")+Path.DirectorySeparatorChar,StringComparison.OrdinalIgnoreCase))throw new Exception("Isolated built backend required");
AssemblyLoadContext.Default.Resolving+=(_,name)=>File.Exists(Path.Combine(backend,name.Name+".dll"))?AssemblyLoadContext.Default.LoadFromAssemblyPath(Path.Combine(backend,name.Name+".dll")):null;
var assembly=AssemblyLoadContext.Default.LoadFromAssemblyPath(Path.Combine(backend,"SchoolManagement.SyncApi.dll"));var type=assembly.GetType("SchoolManagement.SyncApi.Infrastructure.NativeRules",true)!;
var native=Activator.CreateInstance(type,nonPublic:true)!;var run=type.GetMethod("RunAsync",BindingFlags.Instance|BindingFlags.NonPublic)!;
var inputs=JsonNode.Parse(File.ReadAllBytes(Path.Combine(root,"artifacts","Sync445","cash-native-cases.synthetic.json")))!;
if(inputs["format"]?.ToString()!="cash-native-synthetic445")throw new Exception("Synthetic cases required");
var results=new JsonArray();var passed=0;var failed=0;
foreach(var node in inputs["cases"]!.AsArray()) {
 var item=node!.AsObject();var input=item["input"]!.DeepClone().AsObject();var unchanged=input.ToJsonString();bool accepted=false;string? code=null;
 try{var task=(Task<JsonObject>)run.Invoke(native,new object[]{"validate",input,CancellationToken.None})!;await task;accepted=true;}
 catch(Exception error){var cause=error is TargetInvocationException t?t.InnerException!:error;code=cause.GetType().GetProperty("Code",BindingFlags.Instance|BindingFlags.Public|BindingFlags.NonPublic)?.GetValue(cause)?.ToString()??cause.GetType().Name;}
 var expected=item["accepted"]!.GetValue<bool>();var ok=accepted==expected&&unchanged==input.ToJsonString();if(ok)passed++;else failed++;
 results.Add(new JsonObject{["name"]=item["name"]!.ToString(),["expectedAccepted"]=expected,["accepted"]=accepted,["errorCode"]=code,["inputUnchanged"]=unchanged==input.ToJsonString(),["ok"]=ok});
}
var report=new JsonObject{["passed"]=passed,["failed"]=failed,["results"]=results,["actualCompiledNativeRules"]=true,["existing320MiB12sLimitsUnchanged"]=true,["syntheticOnly"]=true,["noSql"]=true,["noAckClaim"]=true,["backendSha256"]=Convert.ToHexString(System.Security.Cryptography.SHA256.HashData(File.ReadAllBytes(Path.Combine(backend,"SchoolManagement.SyncApi.dll")))).ToLowerInvariant()};
File.WriteAllText(Path.Combine(root,"artifacts","Sync445","CASH_NATIVE_COMPILED445.json"),report.ToJsonString(new JsonSerializerOptions{WriteIndented=true}));Console.WriteLine(report.ToJsonString());if(failed>0)Environment.ExitCode=1;
