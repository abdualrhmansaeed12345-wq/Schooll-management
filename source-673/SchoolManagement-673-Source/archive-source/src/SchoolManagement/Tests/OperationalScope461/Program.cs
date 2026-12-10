using System.Diagnostics;
using System.Reflection;
using System.Text.Encodings.Web;
using System.Text.Json;
using System.Text.Json.Nodes;
using Jint;
var sourceRoot = Path.GetFullPath(args[0]);
var output = Path.Combine(sourceRoot, "artifacts", "SyncRepair461-20261027", "OperationalScope461");
var fixtures = JsonNode.Parse(File.ReadAllText(Path.Combine(output, "fixtures.json")))!.AsObject();
var asm = Assembly.Load("SchoolManagement.SyncApi");
var type = asm.GetType("SchoolManagement.SyncApi.Infrastructure.NativeRules", true)!;
var instance = Activator.CreateInstance(type, true)!;
var method = type.GetMethod("OperationalAccountScope461", BindingFlags.NonPublic | BindingFlags.Static)!;
var run = type.GetMethod("RunAsync", BindingFlags.NonPublic | BindingFlags.Instance)!;
var sources = (Prepared<Acornima.Ast.Script>[])type.GetField("_sources", BindingFlags.NonPublic | BindingFlags.Instance)!.GetValue(instance)!;
var serializer = new JsonSerializerOptions { Encoder = JavaScriptEncoder.UnsafeRelaxedJsonEscaping };
JsonObject Copy(JsonObject value) => value.DeepClone().AsObject();
JsonObject Scope(JsonObject value) => (JsonObject)method.Invoke(null, new object[] { value })!;
async Task<JsonObject> Validate(JsonObject value) => await (Task<JsonObject>)run.Invoke(instance, new object[] { "validate", value, CancellationToken.None })!;
JsonObject Raw(JsonObject value)
{
 var engine=new Engine(options=>options.LimitMemory(320L*1024*1024).TimeoutInterval(TimeSpan.FromSeconds(12)).MaxStatements(12_000_000).LimitRecursion(100));
 engine.Execute("globalThis.window=globalThis;globalThis.__nativeMicrotasks346=[];globalThis.queueMicrotask=function(f){__nativeMicrotasks346.push(f);};globalThis.structuredClone=function(v){return v===undefined?undefined:JSON.parse(JSON.stringify(v));};");
 foreach(var script in sources)engine.Execute(script);
 engine.SetValue("__scopeInput461",value.ToJsonString(serializer));
 return JsonNode.Parse(engine.Evaluate("JSON.stringify(SchoolNativeApi337.validate(JSON.parse(__scopeInput461)))").AsString())!.AsObject();
}
JsonObject Accounts(JsonObject input,int count=6,int modules=8)
{
 var x=Copy(input);
 JsonObject Rights(){var rights=new JsonObject();for(var j=0;j<modules;j++)rights["module"+j]=new JsonObject{["view"]=true,["add"]=false,["edit"]=false,["delete"]=false,["print"]=true,["export"]=false,["approve"]=false,["publish"]=false};return rights;}
 foreach(var side in new[]{"before","after"}){
  var users=x[side]!["users"]!.AsArray();
  for(var i=1;i<count;i++)users.Add(new JsonObject{["id"]="OTHER"+i,["username"]="synthetic"+i,["role"]="parent",["guardianId"]="G"+i,["studentId"]="ST"+i,["active"]=true,["permissions"]=Rights(),["v12Permissions"]=Rights(),["permissionsV1393T"]=Rights(),["officePermissions"]=new JsonObject{["canView"]=false}});
  users[0]!["permissions"]=Rights();users[0]!["v12Permissions"]=Rights();users[0]!["permissionsV1393T"]=Rights();
 }
 x["actor"]=x["before"]!["users"]![0]!.DeepClone();return x;
}
int passed=0;var failures=new List<string>();
void Check(string name,bool ok){if(ok){passed++;Console.WriteLine("PASS "+name);}else{failures.Add(name);Console.WriteLine("FAIL "+name);}}
foreach(var(name,node)in fixtures){
 var x=Accounts(node!.AsObject());var original=x.ToJsonString(serializer);var view=Scope(x);
 Check(name+" uses a private scoped view",!ReferenceEquals(x,view));
 Check(name+" preserves every original byte",x.ToJsonString(serializer)==original);
 Check(name+" preserves full actor rights",JsonNode.DeepEquals(view["before"]!["users"]![0],x["before"]!["users"]![0])&&JsonNode.DeepEquals(view["actor"],x["actor"]));
 Check(name+" keeps identities and nonlegacy policy",view["before"]!["users"]![1]!["guardianId"]!.ToString()=="G1"&&view["before"]!["users"]![1]!["officePermissions"] is JsonObject&&!view["before"]!["users"]![1]!.AsObject().ContainsKey("permissions"));
 Check(name+" retains delta and business graph",JsonNode.DeepEquals(view["changes"],x["changes"])&&JsonNode.DeepEquals(view["before"]!["invoices"],x["before"]!["invoices"]));
 try{var raw=Raw(Copy(x));var actual=await Validate(Copy(x));Check(name+" agrees with all original Jint guards",JsonNode.DeepEquals(raw,actual));}catch(Exception ex){Check(name+" agrees with all original Jint guards",false);Console.WriteLine("RULE_ERROR "+name+" "+ex);}
}
var sample=Accounts(fixtures["profile"]!.AsObject());
void Refuse(string name,Action<JsonObject> change){var x=Copy(sample);change(x);Check(name,ReferenceEquals(x,Scope(x)));}
Refuse("unknown compact mode retains full input",x=>x["compactValidation350"]=false);
Refuse("missing actor retains full input",x=>x["actor"]!["id"]="MISSING");
Refuse("duplicate account identities retain full input",x=>{x["before"]!["users"]![1]!["id"]="ADM";x["after"]!["users"]![1]!["id"]="ADM";});
Refuse("account additions retain full input",x=>x["after"]!["users"]!.AsArray().Add(new JsonObject{["id"]="NEW"}));
Refuse("hidden permission edits retain full input",x=>x["after"]!["users"]![1]!["permissions"]!["module0"]!["view"]=false);
Refuse("hidden identity edits retain full input",x=>x["after"]!["users"]![1]!["guardianId"]="CHANGED");
foreach(var name in new[]{"users","students","grades","monthlyAssessments","yearTransitions","guardians","classSubjects"})
 Refuse("unrelated "+name+" retains full input",x=>x["changes"]!.AsArray().Add(new JsonObject{["path"]=new JsonArray(name,new JsonObject{["id"]="X"})}));
foreach(var name in new[]{"roleTemplates250","leaveRequests","dataChangeRequests","gradeSubmissions","registrationPeriods","yearClosings"})
 Refuse("unrelated v12."+name+" retains full input",x=>x["changes"]!.AsArray().Add(new JsonObject{["path"]=new JsonArray("v12",name,new JsonObject{["id"]="X"})}));
Refuse("unknown setting retains full input",x=>x["changes"]!.AsArray().Add(new JsonObject{["path"]=new JsonArray("settings","futurePermissionsPolicy")}));
async Task Rejected(string name,JsonObject x){
 bool oldRejected=false,newRejected=false;try{Raw(Copy(x));}catch(Jint.Runtime.JavaScriptException){oldRejected=true;}
 try{await Validate(Copy(x));}catch(Exception ex){newRejected=ex.GetType().GetProperty("Code",BindingFlags.Instance|BindingFlags.Public|BindingFlags.NonPublic)?.GetValue(ex)?.ToString()=="BUSINESS_RULE_REJECTED";if(!newRejected)Console.WriteLine("UNEXPECTED "+ex);}
 Check(name+" denied by original and scoped guards",oldRejected&&newRejected);
}
var teacher=Accounts(fixtures["profile"]!.AsObject());foreach(var side in new[]{"before","after"}){teacher[side]!["users"]![0]!["role"]="teacher";teacher[side]!["users"]![0]!["isFullAdmin"]=false;}teacher["actor"]=teacher["before"]!["users"]![0]!.DeepClone();await Rejected("teacher editing profile",teacher);
var broken=Accounts(fixtures["transport"]!.AsObject());broken["after"]!["buses"]![0]!["studentCapacity"]=0;await Rejected("invalid bus capacity",broken);
var badBook=Accounts(fixtures["books"]!.AsObject());badBook["after"]!["bookDistributions"]![0]!["studentName"]="FORGED";await Rejected("forged book identity",badBook);
if(args.Contains("--load")){
 var large=Accounts(fixtures["profile"]!.AsObject(),346,80);var full=large.ToJsonString(serializer);var projected=Scope(large).ToJsonString(serializer);
 var timer=Stopwatch.StartNew();string oldStatus;JsonObject? oldResult=null;
 try{oldResult=Raw(Copy(large));oldStatus="accepted";}catch(Jint.Runtime.MemoryLimitExceededException){oldStatus="memory-rejected";}catch(Exception ex){oldStatus=ex.GetType().Name;Console.WriteLine("BASELINE_ERROR "+ex.Message);}timer.Stop();var beforeMs=timer.ElapsedMilliseconds;
 timer.Restart();try{var actual=await Validate(large);Check("large settings passes unchanged memory limit",actual["canonicalChanges350"] is JsonArray);Check("large result agrees or original reaches memory ceiling",oldResult is not null?JsonNode.DeepEquals(oldResult,actual):oldStatus=="memory-rejected");}catch(Exception ex){Check("large settings passes unchanged memory limit",false);Console.WriteLine("LOAD_ERROR "+ex);}timer.Stop();
 Check("large original stays complete after validation",large.ToJsonString(serializer)==full);
 var metrics=new{accounts=346,modulesPerTree=80,beforeUtf8Bytes=System.Text.Encoding.UTF8.GetByteCount(full),scopedUtf8Bytes=System.Text.Encoding.UTF8.GetByteCount(projected),beforeMs,afterMs=timer.ElapsedMilliseconds,beforeStatus=oldStatus};File.WriteAllText(Path.Combine(output,"performance.json"),JsonSerializer.Serialize(metrics));Console.WriteLine(JsonSerializer.Serialize(metrics));
}
Console.WriteLine(JsonSerializer.Serialize(new{passed,failed=failures.Count,failures}));Environment.ExitCode=failures.Count==0?0:1;
