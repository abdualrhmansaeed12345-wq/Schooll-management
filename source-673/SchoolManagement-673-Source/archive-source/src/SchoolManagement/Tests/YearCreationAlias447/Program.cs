using System.Reflection;
using System.Text.Json.Nodes;
using SchoolManagement.SyncApi.Infrastructure;
var checks=new List<string>();
JsonArray Users()=>JsonNode.Parse("""[{"id":"SYNTHETIC-ADMIN","username":"admin","role":"مدير","isFullAdmin":true,"active":true,"permissions":{"years":{"add":true}},"v12Permissions":{"system":{"configure":true}}},{"id":"SYNTHETIC-TEACHER","role":"teacher","active":true}]""")!.AsArray();
var method=typeof(NativeRules).GetMethod("YearProtectedRoleAlias447",BindingFlags.Static|BindingFlags.NonPublic)!;
int Alias(JsonNode? a,JsonNode? b){try{return (int)method.Invoke(null,new object?[]{a,b})!;}catch(TargetInvocationException e){throw e.InnerException!;}}
void Check(bool result,string name){if(!result)throw new Exception(name);checks.Add(name);}
void Reject(string name,Action<JsonArray,JsonArray> alter){var a=Users();var b=a.DeepClone().AsArray();b[0]!["role"]="admin";alter(a,b);try{Alias(a,b);throw new Exception("Accepted forbidden account edit: "+name);}catch(ApiProblemException e){Check(e.Code=="BUSINESS_RULE_REJECTED",name);}}
var before=Users();var after=before.DeepClone().AsArray();after[0]!["role"]="admin";var originalBefore=before.ToJsonString();var originalAfter=after.ToJsonString();
Check(Alias(before,after)==0,"exact protected legacy alias admitted");
Check(before.ToJsonString()==originalBefore&&after.ToJsonString()==originalAfter,"guard preserves both original full account arrays");
Check(Alias(before,before.DeepClone())==-1,"unchanged full account bodies retain prior behavior");
Reject("unprotected isFullAdmin=false",(a,b)=>{a[0]!["isFullAdmin"]=false;b[0]!["isFullAdmin"]=false;});
Reject("missing protection cannot be added",(a,b)=>a[0]!.AsObject().Remove("isFullAdmin"));
Reject("string protection does not impersonate boolean",(a,b)=>{a[0]!["isFullAdmin"]="true";b[0]!["isFullAdmin"]="true";});
Reject("noncanonical admin username",(a,b)=>{a[0]!["username"]="manager";b[0]!["username"]="manager";});
Reject("disabled full admin",(a,b)=>{a[0]!["active"]=false;b[0]!["active"]=false;});
Reject("deleted full admin",(a,b)=>{a[0]!["deletedAt"]="2026-01-01";b[0]!["deletedAt"]="2026-01-01";});
Reject("branch scope cannot gain global role",(a,b)=>{a[0]!["branchId"]="SYNTHETIC-BRANCH";b[0]!["branchId"]="SYNTHETIC-BRANCH";});
Reject("other role aliases are not admitted",(a,b)=>a[0]!["role"]="manager");
Reject("reverse alias is not admitted",(a,b)=>{a[0]!["role"]="admin";b[0]!["role"]="مدير";});
Reject("permissions edit remains rejected",(a,b)=>b[0]!["permissions"]!["years"]!["delete"]=true);
Reject("v12 permissions edit remains rejected",(a,b)=>b[0]!["v12Permissions"]!["system"]!["approve"]=true);
Reject("identity edit remains rejected",(a,b)=>b[0]!["id"]="DIFFERENT-ID");
Reject("username edit remains rejected",(a,b)=>b[0]!["username"]="admin2");
Reject("extra account field remains rejected",(a,b)=>b[0]!["extra"]=1);
Reject("other account edit remains rejected",(a,b)=>b[1]!["role"]="admin");
Reject("account reorder remains rejected",(a,b)=>{var row=b[0]!.DeepClone();b.RemoveAt(0);b.Add(row);});
Reject("account addition remains rejected",(a,b)=>b.Add(new JsonObject{["id"]="NEW"}));
Reject("account deletion remains rejected",(a,b)=>b.RemoveAt(1));
Reject("second protected alias remains rejected",(a,b)=>{var old=a[0]!.DeepClone();old["id"]="SYNTHETIC-ADMIN2";a.Add(old);var next=old.DeepClone();next["role"]="admin";b.Add(next);});
Reject("non-string target role remains rejected",(a,b)=>b[0]!["role"]=1);
Reject("missing old role remains rejected",(a,b)=>a[0]!.AsObject().Remove("role"));
foreach(var table in new[]{"grades","monthlyAssessments","v12.gradeSubmissions"}){
 var a=new JsonObject{["settings"]=new JsonObject{["academicYearId"]=1},["years"]=new JsonArray(new JsonObject{["id"]=1,["active"]=true}),["users"]=Users(),["grades"]=new JsonArray(),["monthlyAssessments"]=new JsonArray(),["v12"]=new JsonObject{["gradeSubmissions"]=new JsonArray()}};
 JsonArray Rows(JsonObject image)=>(table.StartsWith("v12.")?image["v12"]!["gradeSubmissions"]:image[table])!.AsArray();
 Rows(a).Add(new JsonObject{["id"]="SYNTHETIC-GRADE",["studentId"]="SYNTHETIC-STUDENT",["yearId"]=1,["score"]=10,["status"]="approved"});var b=a.DeepClone().AsObject();b["years"]!.AsArray().Add(new JsonObject{["id"]=2});b["users"]![0]!["role"]="admin";Rows(b)[0]!["score"]=11;
 try{await new NativeRules().PrepareYearCreation389Async(a,b,new JsonArray(),CancellationToken.None);throw new Exception("Accepted historical mark change: "+table);}catch(ApiProblemException e){Check(e.Code=="BUSINESS_RULE_REJECTED","protected alias still rejects historical mark/workflow body edit: "+table);}
}
Console.WriteLine(new JsonObject{["ok"]=true,["syntheticOnly"]=true,["productionDataRead"]=false,["count"]=checks.Count,["checks"]=new JsonArray(checks.Select(s=>(JsonNode?)JsonValue.Create(s)).ToArray())}.ToJsonString());
namespace SchoolManagement.SyncApi.Infrastructure {
 internal sealed partial class NativeRules {
  // These tests exercise the production account guard, not a rule witness.
  internal Task<JsonObject> RunAsync(string method,JsonObject input,CancellationToken ct)=>throw new InvalidOperationException("Rule engines are not stub-approved by this guard test.");
 }
}
