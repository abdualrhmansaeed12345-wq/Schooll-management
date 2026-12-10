using System.Reflection;
using System.Text.Json.Nodes;
if(args.Length!=2)throw new ArgumentException("Synthetic cases JSON and evidence output are required.");
var packet=JsonNode.Parse(File.ReadAllText(args[0]))!.AsObject();if(packet["syntheticOnly"]?.ToString()!="true")throw new InvalidDataException("Synthetic data required.");
var type=Assembly.Load("SchoolManagement.SyncApi").GetType("SchoolManagement.SyncApi.Infrastructure.NativeRules",true)!;var flags=BindingFlags.NonPublic|BindingFlags.Public|BindingFlags.Instance;var checks=new JsonArray();
foreach(var c in packet["cases"]!.AsArray().OfType<JsonObject>()){
 var original535 = c["input"]!.ToJsonString();
 bool actual=false;string? error=null;var rules=Activator.CreateInstance(type,true)!;
 try{await (Task<JsonObject>)type.GetMethod("RunAsync",flags)!.Invoke(rules,["validate",c["input"]!.DeepClone().AsObject(),CancellationToken.None])!;actual=true;}catch(Exception ex){error=ex.GetBaseException().Message;}
 var expected=c["accepted"]!.GetValue<bool>();
 if(c["input"]!.ToJsonString()!=original535) throw new Exception("Validation mutated the original input.");
 if(c["inspectMedia535"]?.ToString()=="true"){
  var scope=type.GetMethod("ProfileMediaScope535",BindingFlags.NonPublic|BindingFlags.Static)!.Invoke(null,[c["input"]]);
  if(scope is null)throw new Exception("The unchanged-media fixture was not reduced.");
  var scoped=(JsonObject)scope.GetType().GetProperty("Input",flags)!.GetValue(scope)!;
  if(scoped.ToJsonString().Length>=original535.Length/10)throw new Exception("Media scope did not reduce input.");
  var token=scoped["before"]!["students"]!.AsArray().OfType<JsonObject>().First(r=>r["id"]?.ToString()=="MEDIA535-0")["photo"]!.GetValue<string>();
  var assertOutput=scope.GetType().GetMethod("AssertOutput",flags)!;
  bool blocked=false;try{assertOutput.Invoke(scope,[new JsonObject{["canonicalChanges350"]=new JsonArray(new JsonObject{["after"]=token})}]);}catch(TargetInvocationException){blocked=true;}
  if(!blocked)throw new Exception("Private media token was allowed to escape into canonical output.");
 }
 checks.Add(new JsonObject{["name"]=c["name"]!.DeepClone(),["passed"]=actual==expected,["accepted"]=actual,["error"]=error});
}
var ok=checks.OfType<JsonObject>().All(c=>c["passed"]!.GetValue<bool>());var report=new JsonObject{["ok"]=ok,["syntheticOnly"]=true,["actualCSharpJint"]=true,["checks"]=checks};Directory.CreateDirectory(Path.GetDirectoryName(Path.GetFullPath(args[1]))!);File.WriteAllText(args[1],report.ToJsonString());Console.WriteLine($"NativeCases535: {checks.Count(c=>c!["passed"]!.GetValue<bool>())}/{checks.Count}");return ok?0:1;
