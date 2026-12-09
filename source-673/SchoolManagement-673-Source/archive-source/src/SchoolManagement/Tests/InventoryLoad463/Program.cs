using System.Reflection;
using System.Runtime.Loader;
using System.Text.Json.Nodes;
var root=Path.GetFullPath(args[0]);var area=Path.Combine(root,"artifacts","SettingsGuard463");var backend=Environment.GetEnvironmentVariable("SCHOOL_GUARD463_BACKEND")??Path.Combine(area,"Backend");
AssemblyLoadContext.Default.Resolving+=(_,n)=>File.Exists(Path.Combine(backend,n.Name+".dll"))?AssemblyLoadContext.Default.LoadFromAssemblyPath(Path.Combine(backend,n.Name+".dll")):null;
Directory.CreateDirectory(Path.Combine(AppContext.BaseDirectory,"BusinessRules"));foreach(var f in Directory.GetFiles(Path.Combine(backend,"BusinessRules")))File.Copy(f,Path.Combine(AppContext.BaseDirectory,"BusinessRules",Path.GetFileName(f)),true);
var asm=AssemblyLoadContext.Default.LoadFromAssemblyPath(Path.Combine(backend,"SchoolManagement.SyncApi.dll"));var type=asm.GetType("SchoolManagement.SyncApi.Infrastructure.NativeRules",true)!;var instance=Activator.CreateInstance(type,true)!;var run=type.GetMethod("RunAsync",BindingFlags.Instance|BindingFlags.NonPublic)!;var scope=type.GetMethod("OperationalAccountScope461",BindingFlags.Static|BindingFlags.NonPublic)!;
var inventoryCases=JsonNode.Parse(File.ReadAllText(Path.Combine(root,"Tests","SyncAudit463","inventory-native463.json")))!.AsArray();var sample=inventoryCases.First(c=>c?["name"]?.ToString()==(args.Length>2?args[2]:"policy_create"))!["input"]!.DeepClone().AsObject();
var users=sample["before"]!["users"]!.AsArray();var pupils=sample["before"]!["students"]!.AsArray();
for(var i=1;i<2000;i++){JsonObject Rights(){var p=new JsonObject();for(var j=0;j<32;j++)p["module"+j]=new JsonObject{["view"]=true,["add"]=false,["edit"]=false,["delete"]=false,["print"]=true,["export"]=false,["approve"]=false,["publish"]=false};return p;}users.Add(new JsonObject{["id"]="LOAD463-U"+i,["username"]="SYNTHETIC"+i,["role"]="parent",["guardianId"]="LOAD463-G"+i,["active"]=true,["permissions"]=Rights(),["v12Permissions"]=Rights(),["permissionsV1393T"]=Rights()});pupils.Add(new JsonObject{["id"]="LOAD463-S"+i,["name"]="Synthetic pupil "+i,["classId"]="C1",["active"]=true});}
sample["after"]!["users"]=users.DeepClone();sample["after"]!["students"]=pupils.DeepClone();
var wireAfter463=sample["before"]!.DeepClone().AsObject();var delta463=asm.GetType("SchoolManagement.SyncApi.Infrastructure.JsonDelta",true)!.GetMethod("ApplyBatch432",BindingFlags.Public|BindingFlags.NonPublic|BindingFlags.Static)!;var elements463=sample["changes"]!.AsArray().Select(c=>System.Text.Json.JsonDocument.Parse(c!.ToJsonString()).RootElement.Clone()).ToArray();delta463.Invoke(null,[wireAfter463,elements463]);sample["after"]=wireAfter463;
var originalHash=System.Security.Cryptography.SHA256.HashData(System.Text.Encoding.UTF8.GetBytes(sample.ToJsonString()));var beforeBytes=System.Text.Encoding.UTF8.GetByteCount(sample.ToJsonString());var projected=(JsonObject)scope.Invoke(null,[sample])!;var afterBytes=System.Text.Encoding.UTF8.GetByteCount(projected.ToJsonString());var clock=System.Diagnostics.Stopwatch.StartNew();string? error=null,code=null;JsonObject? output=null;
try{output=await(Task<JsonObject>)run.Invoke(instance,["validate",sample,CancellationToken.None])!;}catch(Exception ex){while(ex is TargetInvocationException&&ex.InnerException is not null)ex=ex.InnerException;error=ex.Message;code=ex.GetType().GetProperty("Code")?.GetValue(ex)?.ToString();}
var report=new JsonObject{["ok"]=error is null,["wireReplay"]=true,["users"]=users.Count,["students"]=pupils.Count,["beforeBytes"]=beforeBytes,["projectedBytes"]=afterBytes,["scopeSelected"]=!ReferenceEquals(sample,projected),["elapsedMs"]=clock.ElapsedMilliseconds,["errorCode"]=code,["message"]=error,["output"]=output};

var actorId=sample["actor"]!["id"]!.ToString();
report["originalInputUnchanged"]=originalHash.AsSpan().SequenceEqual(System.Security.Cryptography.SHA256.HashData(System.Text.Encoding.UTF8.GetBytes(sample.ToJsonString())));
report["actorPreserved"]=JsonNode.DeepEquals(sample["before"]!["users"]!.AsArray().First(u=>u?["id"]?.ToString()==actorId),projected["before"]!["users"]!.AsArray().First(u=>u?["id"]?.ToString()==actorId));
var tiny=inventoryCases.First(c=>c?["name"]?.ToString()=="policy_create")!["input"]!.DeepClone().AsObject();
var controls=new JsonObject();
void Excluded(string key,Action<JsonObject> mutate){var c=tiny.DeepClone().AsObject();mutate(c);controls[key]=ReferenceEquals(c,scope.Invoke(null,[c]));}
Excluded("accountPermissionDelta",c=>{c["after"]!["users"]![0]!["permissions"]=new JsonObject{["inventory"]=new JsonObject{["manageSettings"]=false}};});
Excluded("roleTemplateDelta",c=>c["changes"]!.AsArray().Add(new JsonObject{["path"]=new JsonArray("v12","roleTemplates250",new JsonObject{["id"]="OTHER"}),["beforeExists"]=false,["afterExists"]=true,["after"]=new JsonObject{["id"]="OTHER"}}));
Excluded("stockMovementDelta",c=>c["changes"]!.AsArray().Add(new JsonObject{["path"]=new JsonArray("inventoryMovements292",new JsonObject{["id"]="OTHER"}),["beforeExists"]=false,["afterExists"]=true,["after"]=new JsonObject{["id"]="OTHER"}}));
Excluded("missingActor",c=>c["actor"]!["id"]="MISSING");
Excluded("duplicateAccount",c=>{var u=c["before"]!["users"]!.AsArray();u.Add(u[0]!.DeepClone());c["after"]!["users"]=u.DeepClone();});
report["excludedControls"]=controls;
var name=args.Length>1?args[1]:"load-baseline";
File.WriteAllText(Path.Combine(area,name+".json"),report.ToJsonString(new(){WriteIndented=true}));Console.WriteLine(report.ToJsonString());
