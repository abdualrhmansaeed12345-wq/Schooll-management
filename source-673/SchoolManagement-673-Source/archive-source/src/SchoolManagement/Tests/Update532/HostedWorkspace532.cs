using System.Text.Json;
using System.Text.Json.Nodes;
using SchoolManagement.Mobile;
const string school="SCH-BBBBBB",endpoint="https://fixture532.invalid/api/sync";
int checks=0;
void Check(bool good,string label){checks++;if(!good)throw new Exception(label);}
JsonObject Fixture()=>new(){["settings"]=new JsonObject{["schoolCode"]=school,["syncUrl"]=endpoint,["syncApiUrl"]=endpoint,["workspaceOfficialAuthenticated"]=true,["syncV6"]=new JsonObject{["schoolId"]=school,["endpoint"]=endpoint}},["v12"]=new JsonObject{["tenant"]=new JsonObject{["schoolId"]=school,["endpoint"]=endpoint,["registered"]=true}}};
HostedSchoolProfile489? Read(JsonObject d)=>HostedSchoolProfile489.FromWorkspace532(JsonSerializer.SerializeToElement(d),school);
var original=Fixture();var bytes=original.ToJsonString();Check(Read(original)?.Endpoint==endpoint,"recover exact authenticated endpoint");Check(original.ToJsonString()==bytes,"read never changes workspace");
foreach(var change in new Action<JsonObject>[]{d=>d["settings"]!["workspaceOfficialAuthenticated"]=false,d=>d["settings"]!["demoOffline"]=true,d=>d["v12"]!["tenant"]!["registered"]=false,d=>d["settings"]!["schoolCode"]="SCH-CCCCCC",d=>d["settings"]!["hybridLink435"]=new JsonObject(),d=>d["settings"]!["localWorkspace435"]=true}){var d=Fixture();change(d);Check(Read(d)==null,"unclaimed/demo/other school/local workspace cannot become hosted");}
foreach(var change in new Action<JsonObject>[]{d=>d["settings"]!["fixedSchoolCode"]="SCH-CCCCCC",d=>d["settings"]!["syncApiUrl"]="https://other.invalid/api/sync",d=>d["v12"]!["tenant"]!["schoolId"]="SCH-CCCCCC",d=>d["settings"]!["syncV6"]!["endpoint"]="https://other.invalid/api/sync"}){var d=Fixture();change(d);bool denied=false;try{Read(d);}catch(InvalidDataException){denied=true;}Check(denied,"conflicting identity/endpoint is rejected");}
Console.WriteLine(JsonSerializer.Serialize(new{ok=true,checks,actualNativeSources=true,syntheticOnly=true}));
namespace SchoolManagement.Mobile { internal static class SchoolStorage {internal static string AppDataDirectory=>throw new Exception("No disk access in parser tests");} }
