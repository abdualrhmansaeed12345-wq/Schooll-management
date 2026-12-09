using System.Diagnostics;
using System.Reflection;
using System.Security.Cryptography;
using System.Text;
using System.Text.Encodings.Web;
using System.Text.Json;
using System.Text.Json.Nodes;
var root=Path.GetFullPath(args[0]);var phase=args[1];
var output=Path.Combine(root,"artifacts","SyncPeriods448-20261028","ServerRules");
var fixture=JsonNode.Parse(File.ReadAllText(Path.Combine(output,"fixtures-"+phase+".json")))!.AsObject();
var expectationPath=Path.Combine(output,"fixture-expectations-"+phase+".json");
var expected=File.Exists(expectationPath)?JsonNode.Parse(File.ReadAllText(expectationPath))!.AsObject():new JsonObject();
var asm=Assembly.Load("SchoolManagement.SyncApi");var type=asm.GetType("SchoolManagement.SyncApi.Infrastructure.NativeRules",true)!;
var service=asm.GetType("SchoolManagement.SyncApi.Services.NativeSyncService",true)!;
var instance=Activator.CreateInstance(type,true)!;var run=type.GetMethod("RunAsync",BindingFlags.NonPublic|BindingFlags.Instance)!;
var scope=type.GetMethod("AcademicScope401",BindingFlags.NonPublic|BindingFlags.Static)!;
var sql=service.GetMethod("NativeAdministrativeActorRead445",BindingFlags.NonPublic|BindingFlags.Static)!;
var options=new JsonSerializerOptions{Encoder=JavaScriptEncoder.UnsafeRelaxedJsonEscaping};
string Json(JsonNode x)=>x.ToJsonString(options);
string Hash(JsonNode x)=>Convert.ToHexStringLower(SHA256.HashData(Encoding.UTF8.GetBytes(Json(x))));
JsonObject Copy(JsonObject x)=>x.DeepClone().AsObject();
JsonObject Scope(JsonObject x)=>(JsonObject)scope.Invoke(null,new object[]{x})!;
bool Sql(JsonArray x)=>sql.Invoke(null,new object[]{x}) is true;
bool CanonicalSame(JsonObject input,JsonObject? compact,JsonObject? full){
 if(compact?["canonicalChanges350"] is not JsonArray corrections||full?["database"] is not JsonObject database)return false;
 var image=input["after"]!.DeepClone();
 var delta=asm.GetType("SchoolManagement.SyncApi.Infrastructure.JsonDelta",true)!;
 var apply=delta.GetMethods(BindingFlags.Static|BindingFlags.NonPublic).Single(m=>m.Name=="Apply"&&m.GetParameters().Length==2);
 foreach(var correction in corrections){
  using var document=JsonDocument.Parse(Json(correction!));
  image=(JsonNode)apply.Invoke(null,new object[]{image,document.RootElement})!;
 }
 if(!JsonNode.DeepEquals(image,database))return false;
 foreach(var(key,value)in full)if(key!="database"&&!JsonNode.DeepEquals(value,compact[key]))return false;
 return compact["yearLinkCorrection391"]?.ToString() is null or "false";
}
Exception Unwrap(Exception e){while(e is TargetInvocationException && e.InnerException is not null)e=e.InnerException;return e;}
async Task<(bool accepted,JsonObject? result,string? code,string? error,long elapsedMs)> Execute(JsonObject x){
 var watch=Stopwatch.StartNew();
 try{var result=await (Task<JsonObject>)run.Invoke(instance,new object[]{"validate",x,CancellationToken.None})!;return(true,result,null,null,watch.ElapsedMilliseconds);}
 catch(Exception e){e=Unwrap(e);return(false,null,e.GetType().GetProperty("Code",BindingFlags.Public|BindingFlags.NonPublic|BindingFlags.Instance)?.GetValue(e)?.ToString(),e.Message,watch.ElapsedMilliseconds);}
}
JsonObject Accounts(JsonObject source,int count,int modules){
 var x=Copy(source);
 JsonObject Rights(){var rights=new JsonObject();for(var i=0;i<modules;i++)rights["module"+i]=new JsonObject{["view"]=true,["add"]=false,["edit"]=false,["delete"]=false,["print"]=true,["export"]=false,["approve"]=false,["publish"]=false};return rights;}
 foreach(var side in new[]{"before","after"}){
  var users=x[side]!["users"]!.AsArray();
  for(var i=1;i<count;i++)users.Add(new JsonObject{["id"]="SYNTHETIC-OTHER-"+i,["username"]="synthetic"+i,["role"]="parent",["active"]=true,["guardianId"]="GUARDIAN"+i,["studentId"]="STUDENT"+i,["permissions"]=Rights(),["v12Permissions"]=Rights(),["permissionsV1393T"]=Rights(),["officePermissions"]=new JsonObject{["canView"]=false}});
  users[0]!["permissions"]=Rights();users[0]!["v12Permissions"]=Rights();users[0]!["permissionsV1393T"]=Rights();
 }
 x["actor"]=x["before"]!["users"]![0]!.DeepClone();return x;
}
bool Preserved(JsonObject original,JsonObject projected){
 var actor=original["actor"]!["id"]!.ToString();
 foreach(var(key,value)in original){
  if(key is not ("before" or "after")){if(!JsonNode.DeepEquals(value,projected[key]))return false;continue;}
  foreach(var(field,body)in value!.AsObject()){
   if(field!="users"){if(!JsonNode.DeepEquals(body,projected[key]![field]))return false;continue;}
   var before=body!.AsArray();var after=projected[key]!["users"]!.AsArray();if(before.Count!=after.Count)return false;
   for(var i=0;i<before.Count;i++){
    var user=before[i]!.AsObject();var kept=after[i]!.AsObject();
    foreach(var(name,content)in user){
     bool tree=name is "permissions" or "v12Permissions" or "permissionsV1393T";
     if(user["id"]!.ToString()!=actor&&tree){if(kept.ContainsKey(name))return false;}
     else if(!JsonNode.DeepEquals(content,kept[name]))return false;
    }
   }
  }
 }
 return true;
}
var results=new JsonArray();var metrics=new JsonArray();var boundaries=new JsonArray();var hidden=new JsonArray();var failures=new List<string>();
var baselineAccepted=new HashSet<string>{"calendar_six","calendar_eight","curriculum_six","curriculum_eight","calendar_historical_eighth"};
foreach(var(name,node)in fixture){
 var x=Accounts(node!.AsObject(),4,6);var original=Hash(x);var view=Scope(x);
 var full=Copy(x);full["compactValidation350"]=false;var fullHash=Hash(full);
 var compact=await Execute(x);var unscoped=await Execute(full);
 var accepted=expected[name]?.GetValue<bool>()??baselineAccepted.Contains(name);
 var same=compact.accepted==unscoped.accepted&&compact.code==unscoped.code&&(!compact.accepted||CanonicalSame(x,compact.result,unscoped.result));
 var scopeUsed=!ReferenceEquals(x,view);var sqlUsed=Sql(x["changes"]!.AsArray());
 var unchanged=Hash(x)==original&&Hash(full)==fullHash;var preserved=!scopeUsed||Preserved(x,view);
 var pass=compact.accepted==accepted&&same&&unchanged&&preserved&&(phase!="final"||scopeUsed&&sqlUsed);
 if(!pass)failures.Add(name);
 results.Add(new JsonObject{["name"]=name,["accepted"]=compact.accepted,["expectedAccepted"]=accepted,["error"]=compact.error,["code"]=compact.code,["fullAccepted"]=unscoped.accepted,["fullError"]=unscoped.error,["fullCode"]=unscoped.code,["sameFullValidation"]=same,["sourceUnchanged"]=unchanged,["identitiesActorAndBusinessPreserved"]=preserved,["academicScopeUsed"]=scopeUsed,["sqlActorScope"]=sqlUsed,["pass"]=pass});
 Console.WriteLine((pass?"PASS ":"FAIL ")+name+(compact.code is null?"":" "+compact.code));
}
var exclusionsPath=Path.Combine(output,"scope-exclusions-"+phase+".json");
if(File.Exists(exclusionsPath))foreach(var(name,node)in JsonNode.Parse(File.ReadAllText(exclusionsPath))!.AsObject()){
 var x=Accounts(node!.AsObject(),4,6);var hash=Hash(x);var view=Scope(x);var sqlUsed=Sql(x["changes"]!.AsArray());
 var full=Copy(x);full["compactValidation350"]=false;var compact=await Execute(x);var unscoped=await Execute(full);
 var pass=ReferenceEquals(x,view)&&!sqlUsed&&Hash(x)==hash&&compact.accepted==unscoped.accepted&&compact.code==unscoped.code;
 if(!pass)failures.Add("boundary-"+name);
 boundaries.Add(new JsonObject{["name"]=name,["scopeBypassed"]=ReferenceEquals(x,view),["sqlScopeBypassed"]=!sqlUsed,["compactAccepted"]=compact.accepted,["fullAccepted"]=unscoped.accepted,["sameFullValidation"]=compact.accepted==unscoped.accepted&&compact.code==unscoped.code,["pass"]=pass});
}
if(phase=="final")foreach(var kind in new[]{"legacyRights","identity","otherRights"}){
 var x=Accounts(fixture["calendar_six"]!.AsObject(),4,6);var user=x["after"]!["users"]![1]!;
 if(kind=="legacyRights")user["permissions"]!["module0"]!["view"]=false;
 else if(kind=="identity")user["guardianId"]="CHANGED";
 else user["officePermissions"]!["canView"]=true;
 var hash=Hash(x);bool blocked=false;string? code=null;
 try{Scope(x);}catch(Exception e){e=Unwrap(e);code=e.GetType().GetProperty("Code",BindingFlags.Public|BindingFlags.NonPublic|BindingFlags.Instance)?.GetValue(e)?.ToString();blocked=code=="BUSINESS_RULE_REJECTED";}
 var pass=blocked&&hash==Hash(x);if(!pass)failures.Add("hidden-"+kind);
 hidden.Add(new JsonObject{["kind"]=kind,["blocked"]=blocked,["code"]=code,["sourceUnchanged"]=hash==Hash(x),["pass"]=pass});
}
foreach(var name in new[]{"calendar_six","curriculum_six"}){
 var x=Accounts(fixture[name]!.AsObject(),600,120);var hash=Hash(x);var fullBytes=Encoding.UTF8.GetByteCount(Json(x));
 var projectionWatch=Stopwatch.StartNew();var view=Scope(x);projectionWatch.Stop();var scopeBytes=Encoding.UTF8.GetByteCount(Json(view));
 var preserved=ReferenceEquals(x,view)||Preserved(x,view);var compact=await Execute(x);
 var full=Copy(x);full["compactValidation350"]=false;var unscoped=await Execute(full);
 var same=compact.accepted==unscoped.accepted&&compact.code==unscoped.code&&(!compact.accepted||CanonicalSame(x,compact.result,unscoped.result));var unchanged=Hash(x)==hash;
 var pass=compact.accepted&&same&&preserved&&unchanged&&(phase!="final"||scopeBytes<fullBytes/5);
 if(!pass)failures.Add("large-"+name);
 var metric=new JsonObject{["name"]=name,["accounts"]=600,["modulesPerTree"]=120,["fullUtf8Bytes"]=fullBytes,["scopedUtf8Bytes"]=scopeBytes,["projectionMs"]=projectionWatch.ElapsedMilliseconds,["elapsedMs"]=compact.elapsedMs,["fullElapsedMs"]=unscoped.elapsedMs,["accepted"]=compact.accepted,["error"]=compact.error,["code"]=compact.code,["sameFullValidation"]=same,["identitiesActorAndBusinessPreserved"]=preserved,["sourceUnchanged"]=unchanged,["pass"]=pass};
 metrics.Add(metric);Console.WriteLine(Json(metric));GC.Collect();
}
var summary=new JsonObject{["phase"]=phase,["atUtc"]=DateTime.UtcNow.ToString("O"),["smallCaseCount"]=results.Count,["failures"]=new JsonArray(failures.Select(x=>(JsonNode?)JsonValue.Create(x)).ToArray()),["results"]=results,["scopeBoundaryCases"]=boundaries,["hiddenAccountCases"]=hidden,["largeCases"]=metrics};
var resultPath=Path.Combine(output,"native-"+phase+".json");
File.WriteAllText(resultPath,summary.ToJsonString(new JsonSerializerOptions{WriteIndented=true,Encoder=JavaScriptEncoder.UnsafeRelaxedJsonEscaping}));
Console.WriteLine(JsonSerializer.Serialize(new{result=resultPath,failed=failures.Count,smallCases=results.Count,boundaryCases=boundaries.Count,hiddenAccountCases=hidden.Count,largeCases=metrics.Count}));
Environment.ExitCode=failures.Count>0?1:0;
