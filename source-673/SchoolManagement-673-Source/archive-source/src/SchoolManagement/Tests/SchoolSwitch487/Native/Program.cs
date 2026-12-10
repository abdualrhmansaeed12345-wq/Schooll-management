using System.Text.Json;
using System.Text.Json.Nodes;
using SchoolManagement.Mobile;

var checks=new List<object>();
JsonObject School(string code="SCH-BBBBBB") => new() {
 ["settings"]=new JsonObject {["schoolCode"]=code},["users"]=new JsonArray(new JsonObject {["id"]="P1",["username"]="guardian",["role"]="parent",["active"]=true}),
 ["v12"]=new JsonObject {["portalQueue"]=new JsonArray(new JsonObject {["id"]="ORIGINAL",["userId"]="P1",["payload"]=new JsonObject {["date"]="2026-11-04",["reason"]="Synthetic"}})}
};
void Case(string name,Action action,bool reject=false) {bool threw=false;try {action();} catch(InvalidOperationException){threw=true;}var ok=threw==reject;checks.Add(new{name,ok});Console.WriteLine((ok?"PASS ":"FAIL ")+name);if(!ok)Environment.ExitCode=1;}
void Replacement(JsonNode old,JsonNode next) {using var a=JsonDocument.Parse(old.ToJsonString(new JsonSerializerOptions{WriteIndented=true}));using var b=JsonDocument.Parse(next.ToJsonString());WorkspacePolicy.AssertParentReplacement487(a.RootElement,b.RootElement,"guardian");}
Case("same parent preserves commands despite JSON whitespace",()=>{var old=School();Replacement(old,old.DeepClone());});
Case("different school denied",()=>Replacement(School(),School("SCH-CCCCCC")),true);
Case("missing queue denied",()=>{var next=School();next["v12"]!.AsObject().Remove("portalQueue");Replacement(School(),next);},true);
Case("changed command denied",()=>{var next=School();next["v12"]!["portalQueue"]![0]!["payload"]!["reason"]="Changed";Replacement(School(),next);},true);
Case("reordered command properties are equivalent",()=>{var next=School();next["v12"]!["portalQueue"]![0]!["payload"]=new JsonObject {["reason"]="Synthetic",["date"]="2026-11-04"};Replacement(School(),next);});
foreach(var field in new[]{"deletedAt","accountStatus","active","role"})
 Case("inactive parent blocked "+field,()=>{var next=School();next["users"]![0]![field]=field switch {"active"=>JsonValue.Create(false),"role"=>JsonValue.Create("admin"),"accountStatus"=>JsonValue.Create("disabled"),_=>JsonValue.Create("2026-11-04")};Replacement(School(),next);},true);
foreach(var status in new[]{"Pending","RetryWaiting","Failed","Prepared"})
 Case("unresolved management operation blocked "+status,()=>{var old=School();old["_localSyncAck317"]=new JsonObject{["operations"]=new JsonArray(new JsonObject{["status"]=status})};Replacement(old,School());},true);
Case("unfinished management group blocked",()=>{var old=School();old["_localSyncAck317"]=new JsonObject{["groups"]=new JsonArray(new JsonObject{["completed"]=false})};Replacement(old,School());},true);
Case("legacy changes blocked",()=>{var old=School();old["_localSync302"]=new JsonObject{["changes"]=new JsonArray(new JsonObject{["id"]="L1"})};Replacement(old,School());},true);
Case("completed journal allowed",()=>{var old=School();old["_localSyncAck317"]=new JsonObject{["operations"]=new JsonArray(new JsonObject{["status"]="Acknowledged"}),["groups"]=new JsonArray(new JsonObject{["completed"]=true})};Replacement(old,School());});
Case("separate school filenames",()=>{if(WorkspacePolicy.SchoolFile("SCH-AAAAAA")==WorkspacePolicy.SchoolFile("SCH-BBBBBB"))throw new Exception("collision");});
Case("school filename rejects path injection",()=>WorkspacePolicy.SchoolFile("../SCH-AAAAAA"),true);
if(args.Length>0)File.WriteAllText(args[0],JsonSerializer.Serialize(new{ok=Environment.ExitCode==0,synthetic=true,checks},new JsonSerializerOptions{WriteIndented=true}));
