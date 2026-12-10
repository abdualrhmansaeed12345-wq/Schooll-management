using System.Reflection;
using System.Runtime.Loader;
using System.Text.Json;
using System.Text.Json.Nodes;
using System.Diagnostics;
var backend=Path.GetFullPath(args[0]);var fixture=Path.GetFullPath(args[1]);var output=Path.GetFullPath(args[2]);
if(File.Exists(output))throw new Exception("Refuse overwriting report");
AssemblyLoadContext.Default.Resolving+=(context,name)=>{var file=Path.Combine(backend,name.Name+".dll");return File.Exists(file)?context.LoadFromAssemblyPath(file):null;};
var assembly=AssemblyLoadContext.Default.LoadFromAssemblyPath(Path.Combine(backend,"SchoolManagement.SyncApi.dll"));
var type=assembly.GetType("SchoolManagement.SyncApi.Infrastructure.NativeRules",true)!;
var runner=Activator.CreateInstance(type,true)!;var method=type.GetMethod("RunAsync",BindingFlags.NonPublic|BindingFlags.Instance)!;
var results=new JsonArray();
foreach(var name in new[]{"small","load"}){
 var inputs=JsonNode.Parse(File.ReadAllText(Path.Combine(fixture,name+".json")))!.AsObject();
 foreach(var item in inputs){
  var clock=Stopwatch.StartNew();var r=new JsonObject{["fixture"]=name,["case"]=item.Key,["accepted"]=false};
  try{var result=await (Task<JsonObject>)method.Invoke(runner,new object[]{"validate",item.Value!.DeepClone().AsObject(),CancellationToken.None})!;r["accepted"]=true;r["canonicalChanges"]=result["canonicalChanges350"]?.AsArray().Count??0;}
  catch(Exception ex){while(ex is TargetInvocationException&&ex.InnerException is not null)ex=ex.InnerException;r["type"]=ex.GetType().Name;r["code"]=ex.GetType().GetProperty("Code",BindingFlags.Public|BindingFlags.NonPublic|BindingFlags.Instance)?.GetValue(ex)?.ToString();r["message"]=ex.Message;}
  r["ms"]=clock.ElapsedMilliseconds;results.Add(r);Console.WriteLine(r.ToJsonString());
  File.WriteAllText(output,new JsonObject{["syntheticOnly"]=true,["backend"]=backend,["fixture"]=fixture,["results"]=results.DeepClone()}.ToJsonString(new JsonSerializerOptions{WriteIndented=true}));
 }
}
