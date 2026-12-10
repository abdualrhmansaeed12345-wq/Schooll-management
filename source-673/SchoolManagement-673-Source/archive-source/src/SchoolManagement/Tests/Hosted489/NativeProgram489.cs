using System.Text.Json;
using System.Text.Json.Nodes;
using SchoolManagement.Mobile;
var root=Path.GetFullPath(args[0]);if(!root.Contains(Path.Combine("artifacts","Update489"))||Directory.Exists(root)&&Directory.EnumerateFileSystemEntries(root).Any())throw new Exception("Test path must be new and isolated");Directory.CreateDirectory(root);SchoolStorage.AppDataDirectory=root;
const string ep="https://synthetic-host.example/api/sync",school="SCH-BBBBBB",username="owner489";int checks=0;
void Check(bool pass,string name){checks++;if(!pass)throw new Exception(name);}
void Denied(Action action,string name){checks++;try{action();}catch(InvalidDataException){return;}catch(InvalidOperationException){return;}throw new Exception("Not denied: "+name);}
JsonElement Element(JsonNode node)=>JsonSerializer.SerializeToElement(node);
JsonObject Request(string action)=>new(){["action"]=action,["endpoint"]=ep,["schoolId"]=school,["username"]=username};
var fixturePath=Path.Combine(root,"..","HostedClient489Fixture.json");var fixture=JsonNode.Parse(File.ReadAllText(fixturePath))!.AsObject();var draft=fixture["database"]!.DeepClone().AsObject();var originalId=draft["settings"]!["schoolCode"]!.ToString();
void SetSchool(JsonObject x,string id){x["settings"]!["schoolCode"]=id;x["settings"]!["fixedSchoolCode"]=id;x["settings"]!["hostedDraft489"]!["schoolId"]=id;x["settings"]!["hostedPrimary489"]!["schoolId"]=id;x["settings"]!["syncV6"]!["schoolId"]=id;x["v12"]!["tenant"]!["schoolId"]=id;}
SetSchool(draft,school);
Check(HostedSchoolProfile489.Https("https://SYNTHETIC-HOST.example/prefix/api/sync/")=="https://synthetic-host.example/prefix/api/sync","canonical subpath");
foreach(var bad in new[]{"http://synthetic-host.example/api/sync","https://127.0.0.1/api/sync","https://school.local/api/sync","https://user@x.example/api/sync","https://x.example/api/sync?x=1","https://x.example/api/sync#x","https://x.example\\path/api/sync","https://x.example/other.php"})Denied(()=>HostedSchoolProfile489.Https(bad),"endpoint");
var profile=HostedSchoolProfile489.From(school,ep);
Check(HostedSchoolProfile489.DraftFile(ep,username)==HostedSchoolProfile489.DraftFile(ep,username.ToUpperInvariant()),"draft key stable");
Check(HostedSchoolProfile489.DraftFile(ep,username)!=HostedSchoolProfile489.DraftFile("https://other.example/api/sync",username),"endpoint distinct");
Denied(()=>HostedSchoolProfile489.DraftFile(ep,"../other"),"draft path injection");
HostedSchoolProfile489.AssertDraft(Element(draft),ep,username);Check(true,"actual client draft accepted");
foreach(var change in new Action<JsonObject>[]{
 x=>x["students"]=new JsonArray(new JsonObject{["id"]=999}),x=>x["users"]!.AsArray().Add(x["users"]![0]!.DeepClone()),
 x=>x["users"]![0]!["password"]="not-allowed",x=>x["settings"]!["registrationInvite489"]="do-not-store",
 x=>x["settings"]!["hostedDraft489"]!["version"]=2,x=>x["v12"]!["tenant"]!["revision"]=1,
 x=>x["v12"]!["tenant"]!["token"]="other",x=>x["settings"]!["syncApiUrl"]="https://other.example/api/sync",
 x=>x["settings"]!["schoolCode"]="SCH-CCCCCC",x=>x["_localSyncAck317"]=new JsonObject{["operations"]=new JsonArray(new JsonObject{["id"]="pending"})}
}){var bad=draft.DeepClone().AsObject();change(bad);Denied(()=>HostedSchoolProfile489.AssertDraft(Element(bad),ep,username),"draft guard");}
var primary=Path.Combine(root,WorkspacePolicy.OfficialFile);var original="{\"settings\":{\"schoolCode\":\"SCH-AAAAAA\",\"syncUrl\":\"https://original.example/api/sync\"},\"students\":[{\"id\":77}],\"_localSyncAck317\":{\"operations\":[{\"id\":\"original\",\"status\":\"Rejected\"}]}}";File.WriteAllText(primary,original);
var page=new MainPage();var missing=await page.Hosted(Request("draft-read"));Check(missing?["ok"]?.GetValue<bool>()==true&&missing["database"] is null,"empty draft read");
var save=Request("draft-save");save["database"]=draft.DeepClone();var denied=await page.Hosted(save);Check(denied?["ok"]?.GetValue<bool>()==false&&page.Approvals==1&&page.Saves==1&&denied["database"] is null&&page.Loads==0&&SyncHttpTransport.Calls==0&&SchoolDataBinding476.Allowed.Count==0,"pending draft persists but stays unreadable and unadmitted before signed approval");
SchoolDataBinding476.Allowed.Add(school);var saved=await page.Hosted(save);Check(saved?["ok"]?.GetValue<bool>()==true&&page.Saves==1,"durable isolated draft");
Check(File.ReadAllText(primary)==original,"source unchanged");
var read=await page.Hosted(Request("draft-read"));Check(JsonNode.DeepEquals(saved!["database"],read!["database"]),"restart draft exact");
var changed=save.DeepClone().AsObject();changed["database"]!["settings"]!["schoolName"]="Changed";var changedReply=await page.Hosted(changed);Check(changedReply?["ok"]?.GetValue<bool>()==false&&page.Saves==1,"no changed draft overwrite");
SyncHttpTransport.Calls=0;HybridProfileStore435.Paired.Add(school);var paired=await page.Hosted(Request("trust"));Check(paired?["ok"]?.GetValue<bool>()==false&&SyncHttpTransport.Calls==0,"LAN cannot convert to hosted");HybridProfileStore435.Paired.Clear();
var target=Path.Combine(root,WorkspacePolicy.SchoolFile(school));File.WriteAllText(target,"{\"settings\":{\"schoolCode\":\""+school+"\",\"syncUrl\":\"https://other.example/api/sync\"}}");
var wrongTarget=await page.Hosted(Request("trust"));Check(wrongTarget?["ok"]?.GetValue<bool>()==false&&SyncHttpTransport.Calls==0,"target endpoint conflict blocks before HTTP");File.Delete(target);
foreach(var fault in new[]{"endpoint","version","readonly","route","tls"}){
 SyncHttpTransport.Responder=(uri,request)=>{
  if(fault=="tls")throw new System.Security.Authentication.AuthenticationException("Synthetic TLS failure");
  if(WorkspacePolicy.Text(request,"action")=="account_route")return Task.FromResult(SyncHttpTransport.Json(new{ok=true,schoolId=fault=="route"?"SCH-CCCCCC":school}));
  return Task.FromResult(SyncHttpTransport.Json(new{ok=true,hostedPrimary489Version=fault=="version"?0:1,hostedEndpoint489=fault=="endpoint"?"https://other.example/api/sync":ep,storageWritable=fault!="readonly",syncAckVersion=317}));};
 var rejected=await page.Hosted(Request("trust"));Check(rejected?["ok"]?.GetValue<bool>()==false&&HostedSchoolProfileStore489.Read(school) is null,"untrusted provider "+fault);
}
SyncHttpTransport.Responder=null;var good=await page.Hosted(Request("trust"));Check(good?["ok"]?.GetValue<bool>()==true&&HostedSchoolProfileStore489.Read(school)==profile,"verified public hosted profile");Check(page.Loads==0&&File.ReadAllText(primary)==original,"trust never mounts or changes database");
var beforeCalls=SyncHttpTransport.Calls;var remembered=await page.Hosted(Request("profile"));Check(remembered?["profile"]?["schoolId"]?.ToString()==school&&SyncHttpTransport.Calls==beforeCalls,"offline remembered profile");
HostedSchoolProfileStore489.Save(profile);Denied(()=>HostedSchoolProfileStore489.Save(profile with{Endpoint="https://other.example/api/sync"}),"immutable hosted authority");
var publicText=File.ReadAllText(Path.Combine(root,"HostedSchoolProfiles489",school+".json"));Check(!publicText.Contains("password")&&!publicText.Contains("token")&&!publicText.Contains("invite"),"public profile excludes secrets");
var other=new MainPage();other.LogIn();var logged=await other.Hosted(Request("draft-read"));Check(logged?["ok"]?.GetValue<bool>()==false,"logged in cannot create");
var late=new MainPage();var lateSchool="SCH-CCCCCC";SyncHttpTransport.Responder=(uri,request)=>{late.ChangeEpoch();return Task.FromResult(SyncHttpTransport.Json(new{ok=true,hostedPrimary489Version=1,hostedEndpoint489=ep,storageWritable=true,syncAckVersion=317}));};
var lateRequest=Request("trust");lateRequest["schoolId"]=lateSchool;await late.Hosted(lateRequest);Check(HostedSchoolProfileStore489.Read(lateSchool) is null,"late response cannot persist target trust");
Check(File.ReadAllText(primary)==original,"all test source queues unchanged");
var recovered=Path.Combine(root,"Recovered");Directory.CreateDirectory(recovered);File.WriteAllText(Path.Combine(recovered,WorkspacePolicy.OfficialFile),draft.ToJsonString());
await HostedRestoreTrust489.PrepareAsync(root,recovered,school,16*1024*1024,()=>true);
Check(File.ReadAllText(Path.Combine(recovered,"HostedSchoolProfiles489",school+".json"))==publicText,"restore exact admitted hosted profile");
Check(Directory.GetFiles(Path.Combine(recovered,"HostedSchoolProfiles489")).Length==1,"restore only current school profile");
var badRecovery=Path.Combine(root,"BadRecovery");Directory.CreateDirectory(badRecovery);
var restoreWrong=draft.DeepClone().AsObject();restoreWrong["settings"]!["syncUrl"]="https://other.example/api/sync";File.WriteAllText(Path.Combine(badRecovery,WorkspacePolicy.OfficialFile),restoreWrong.ToJsonString());
Denied(()=>HostedRestoreTrust489.PrepareAsync(root,badRecovery,school,16*1024*1024,()=>true).GetAwaiter().GetResult(),"restore endpoint immutable");
Check(!Directory.Exists(Path.Combine(badRecovery,"HostedSchoolProfiles489")),"invalid restore cannot write trust");
Denied(()=>HostedRestoreTrust489.PrepareAsync(root,recovered,school,16*1024*1024,()=>false).GetAwaiter().GetResult(),"stale restore");
Denied(()=>HostedRestoreTrust489.PrepareAsync(badRecovery,recovered,school,16*1024*1024,()=>true).GetAwaiter().GetResult(),"foreign source restore");
Check(File.ReadAllText(primary)==original,"recovery source unchanged");
var raceOne=draft.DeepClone().AsObject();SetSchool(raceOne,"SCH-RRRRRR");raceOne["users"]![0]!["username"]="race489";raceOne["settings"]!["hostedDraft489"]!["username"]="race489";
var raceTwo=raceOne.DeepClone().AsObject();SetSchool(raceTwo,"SCH-SSSSSS");SchoolDataBinding476.Allowed.Add("SCH-SSSSSS");
var raceFile=Path.Combine(root,HostedSchoolProfile489.DraftFile(ep,"race489"));
var racePage=new MainPage();racePage.AfterWorkspaceRead=file=>{if(file!=HostedSchoolProfile489.DraftFile(ep,"race489"))return;racePage.AfterWorkspaceRead=null;File.WriteAllText(raceFile,raceOne.ToJsonString());};var raceRequest=Request("draft-save");raceRequest["username"]="race489";raceRequest["database"]=raceTwo;
var raced=await racePage.Hosted(raceRequest);Check(raced?["ok"]?.GetValue<bool>()==false&&racePage.Saves==0&&File.ReadAllText(raceFile)==raceOne.ToJsonString(),"competing draft committed before creation-lock reread is never overwritten");
using(var held=new FileStream(raceFile+".creation489.lock",FileMode.OpenOrCreate,FileAccess.ReadWrite,FileShare.None)){var locked=await racePage.Hosted(raceRequest);Check(locked?["ok"]?.GetValue<bool>()==false&&racePage.Saves==0,"competing native process creation lock blocks write");}
var result=new{ok=true,checks,actualHostedNativeSource=true,actualClientFixture=true,syntheticHttpAndStorage=true,noProductionData=true};
File.WriteAllText(Path.Combine(root,"result.json"),JsonSerializer.Serialize(result,new JsonSerializerOptions{WriteIndented=true}));Console.WriteLine(JsonSerializer.Serialize(new{ok=true,checks}));
