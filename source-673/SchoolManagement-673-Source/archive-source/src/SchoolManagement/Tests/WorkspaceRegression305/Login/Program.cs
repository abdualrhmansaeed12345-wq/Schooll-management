using System.Text.Json;
using System.Text.Json.Nodes;
using SchoolManagement.Mobile;

if (args.Length == 2 && args[0] == "--fingerprint") { using var fixture = JsonDocument.Parse(File.ReadAllText(args[1])); Console.WriteLine(WorkspacePolicy.StartupFingerprint305(fixture.RootElement)); return; }
if (args.Length != 2 || Directory.Exists(args[0])) throw new Exception("A new synthetic directory and an inspect-empty.cjs fixture are required.");
var directory=Path.GetFullPath(args[0]);Directory.CreateDirectory(directory);SchoolStorage.AppDataDirectory=directory;
const string school="SCH-AAAAAA";SchoolDataBinding476.Allowed.Add(school);
var checks=new List<string>();
void Check(bool pass,string name){if(!pass)throw new Exception(name);checks.Add(name);}
JsonObject Draft(){
 var data=JsonNode.Parse(File.ReadAllText(args[1]))!.AsObject();Bind(data,school);return data;
}
void Bind(JsonObject data,string code){data["settings"]!["schoolCode"]=code;data["settings"]!["fixedSchoolCode"]=code;data["settings"]!["syncV6"]!["schoolId"]=code;data["v12"]!["tenant"]!["schoolId"]=code;data["v12"]!["schoolLicenseUsage"]!["schoolId"]=code;}
var primary=Path.Combine(directory,WorkspacePolicy.OfficialFile);var named=Path.Combine(directory,WorkspacePolicy.SchoolFile(school));
var draft=Draft();File.WriteAllText(primary,draft.ToJsonString());var original=File.ReadAllBytes(primary);
Check(draft["settings"]!["firstRunSetupRequired"]!.GetValue<bool>()==false,"actual untouched startup has firstRunSetupRequired=false; this flag alone is not configuration proof");
var page=new MainPage();await page.Read(school,"manager");Check(page.Reply!["database"] is null,"unverified account cannot read setup data");
await page.Read(school,"admin");Check(page.Reply!["database"] is null,"generated default admin is not mistaken for a cached authenticated administrator");
page.Proof(school,"manager",true);await page.Read(school,"manager",true);var read=page.Reply!;
Check(read["workspaceFile"]!.GetValue<string>()==WorkspacePolicy.SchoolFile(school)&&read["cacheHash"] is null,"verified manager selects empty named workspace instead of treating regenerated setup as an existing administration copy");
var incoming=Draft();incoming["settings"]!["workspaceOfficialAuthenticated"]=true;incoming["users"]=new JsonArray(new JsonObject{["id"]="OWNER",["username"]="manager",["role"]="admin",["active"]=true});incoming["v12"]!["tenant"]!["registered"]=true;
var transfer=new JsonObject{["schoolId"]=school,["username"]="manager",["password"]="SYNTHETIC-305-password",["database"]=incoming,["workspaceFile"]=read["workspaceFile"]!.DeepClone(),["cacheHash"]="",["expectedCacheHash"]=""};
await page.Login(transfer);Check(page.Saves==1&&page.Loads==1&&page.Mounted==WorkspacePolicy.SchoolFile(school),"verified manager mounts existing standard school workspace");Check(original.SequenceEqual(File.ReadAllBytes(primary)),"original setup file preserved byte for byte");
page=new MainPage();await page.Read(school,"manager");Check(page.Reply!["database"]?["users"]?[0]?["id"]?.GetValue<string>()=="OWNER","restart reads the authenticated named school");
// Use separate schools for rejected variants; no test deletes a data file.
var variants=new Action<JsonObject>[] {
 d=>d["settings"]!["workspaceOfficialAuthenticated"]=true,
 d=>d["users"]!.AsArray().Add(new JsonObject{["id"]="OLD",["username"]="other",["role"]="admin"}),
 d=>d["_localSyncAck317"]=new JsonObject{["operations"]=new JsonArray(new JsonObject{["operationId"]="KEEP-EXACT",["status"]="Pending"})},
 d=>d["_localSync302"]=new JsonObject{["changes"]=new JsonArray(new JsonObject{["id"]="UNSENT"})},
 d=>d["students"]!.AsArray().Add(new JsonObject{["id"]="KEEP-STUDENT"}),
 d=>d["v12"]!["journalEntries"]=new JsonArray(new JsonObject{["id"]="KEEP-FINANCE"}),
 d=>d["classes"]![0]!["name"]="Custom class with the same list length",
 d=>d["classes"]![0]!["capacity"]=55,
 d=>d["financialAccounts"]![0]!["openingBalance"]=5000,
 d=>d["v12"]!["accounts"]![0]!["name"]="Custom account",
 d=>d["v12"]!["accounts"]![0]!["newValue"]=5000,
 d=>d["settings"]!["firstRunSchoolSetupCompleted"]=true,
 d=>d["settings"]!["localSetupOwnerId"]=1,
 d=>d["settings"]!["localSetupPending"]=true,
 d=>d["settings"]!["schoolProfile"]!["configured"]=true,
 d=>d["settings"]!["passMark"]=61,
 d=>d["settings"]!["firstRunSetupRequired"]=true,
 d=>d["years"]![0]!["start"]="2026-08-15",
 d=>d["v12"]!["schoolCalendar"]!["dayStart"]="10:00",
 d=>d["classSubjects"]!.AsArray().Add(new JsonObject{["classId"]=1,["subjectId"]=d["subjects"]![4]!["id"]!.DeepClone()}),
 d=>d["subjects"]![4]!["name"]="Custom subject",
 d=>d["v12"]!["tenant"]!["schoolId"]="SCH-FOREIGN",
 d=>{d["years"]![0]!["name"]="2030 / 2031";d["years"]![0]!["start"]="2030-09-01";d["years"]![0]!["end"]="2031-06-30";},
 d=>d["v12"]!["createdAt"]="invalid",
 d=>d["v12"]!.AsObject().Remove("createdAt")
};
for(var i=0;i<variants.Length;i++){
 var code="SCH-TESTAA"+(char)('A'+i);SchoolDataBinding476.Allowed.Add(code);var candidate=Draft();Bind(candidate,code);variants[i](candidate);File.WriteAllText(primary,candidate.ToJsonString());var before=File.ReadAllBytes(primary);
 page=new MainPage();page.Proof(code,"manager",true);await page.Read(code,"manager",true);
 Check(page.Reply!["cacheHash"] is not null&&page.Reply["database"] is null&&page.Saves==0&&before.SequenceEqual(File.ReadAllBytes(primary)),"nonempty/unresolved original remains protected "+i);
}
foreach(var generatedYear in new[]{2025,2030}){
 var older=Draft();older["years"]![0]!["name"]=generatedYear+" / "+(generatedYear+1);older["years"]![0]!["start"]=generatedYear+"-09-01";older["years"]![0]!["end"]=(generatedYear+1)+"-06-30";older["v12"]!["createdAt"]=generatedYear+"-11-06T12:00:00.000Z";
 Check(WorkspacePolicy.UnclaimedSetup495(JsonSerializer.SerializeToElement(older)),"untouched generated year matches its own creation date "+generatedYear);
}
Console.WriteLine(JsonSerializer.Serialize(new{ok=true,count=checks.Count,syntheticStorageAndUI=true,actualWorkspaceController=true,checks}));
