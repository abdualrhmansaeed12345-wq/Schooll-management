using System.Diagnostics;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using Microsoft.Data.Sqlite;
using Microsoft.Maui.Storage;
using SchoolManagement.Mobile;

var root=Path.Combine(Path.GetTempPath(),"school-selection723-"+Guid.NewGuid().ToString("N"));Directory.CreateDirectory(root);
var checks=new List<string>();var watch=Stopwatch.StartNew();
void Check(bool okay,string label){if(!okay)throw new Exception(label);checks.Add(label);}
async Task Reject(Func<Task> action,string label)
{try{await action();}catch(Exception e)when(e is InvalidDataException or InvalidOperationException or IOException){checks.Add(label);return;}throw new Exception(label);}
string Snapshot(string path)
{using var db=new SqliteConnection("Data Source="+path+";Mode=ReadOnly;Pooling=False");db.Open();using var q=db.CreateCommand();q.CommandText="SELECT sha256 FROM workspace_snapshot WHERE slot=1";return (string)q.ExecuteScalar()!;}
byte[] Bytes(JsonNode value)=>Encoding.UTF8.GetBytes(value.ToJsonString());
const string school=LazyWorkspaceFixture723.School;
SchoolStorage.AppDataDirectory=root;SchoolDataBinding476.Allowed.Add(school);
var admin=LazyWorkspaceFixture723.NewAdmin();
var path=SchoolSqliteWorkspaceStore.DatabasePath(root,WorkspacePolicy.OfficialFile);
var bodyBytes=LazyWorkspaceFixture723.Create(path,args.Contains("--large")?8192:256,args.Contains("--large")?48*1024:1024,admin:admin);
var original=Snapshot(path);var selected=SchoolSqliteWorkspaceStore.ReadSelectionMetadata723(path)!;
Check(selected.SnapshotSha==original&&WorkspacePolicy.ManagerId720(selected.Metadata,admin.Username)=="LAZY723-MANAGER","selection binds verified original school and manager identity");
Check(!selected.Metadata.TryGetProperty("studentAttachments292",out _)&&!selected.Metadata.GetProperty("_localSync302").TryGetProperty("baseDatabase",out _),"selection omits documents and sync baselines");
Check(!selected.Metadata.GetRawText().Contains("$schoolLazyBlob723")&&!selected.Metadata.GetRawText().Contains("$schoolBlob303"),"selection contains no lazy or storage markers");
var savedUser=selected.Metadata.GetProperty("users")[0];
var password=Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(savedUser.GetProperty("passwordSalt").GetString()+"|"+admin.Password))).ToLowerInvariant();
Check(password==savedUser.GetProperty("passwordHash").GetString(),"saved credential verifier is retained exactly");

JsonObject Transfer(JsonObject response)=>new(){["schoolId"]=school,["username"]=admin.Username,["password"]=admin.Password,["workspaceFile"]=response["workspaceFile"]!.DeepClone(),["cacheToken723"]=response["cacheToken723"]!.DeepClone(),["cacheHash"]="",["expectedCacheHash"]="",["cachedManager"]=true};
var page=new MainPage();var read=await page.Read(school,admin.Username);
Check(read["selectionMetadata723"] is JsonObject&&read["database"] is null&&read["cacheHash"] is null,"Android cache response is explicitly metadata-only");
Check(read["cacheToken723"]!.GetValue<string>().Length==64&&read["workspaceFile"]!.GetValue<string>()==WorkspacePolicy.OfficialFile,"selection returns exact existing filename and distinct token");
await page.Login(Transfer(read));
Check(page.Saves==0&&page.Loads==1&&page.Mounted==WorkspacePolicy.OfficialFile&&Snapshot(path)==original,"cached manager mounts original file without saving metadata or changing snapshot");
Check(page.FullReads==0,"cached manager selection never invokes the full reader on an existing SQLite school");

int counter=0;
void Change()
{
    var settings=new JsonObject{["schoolCode"]=school,["counter"]=++counter,["fixedSecurityCode"]=admin.SecurityCode,["workspaceOfficialAuthenticated"]=true};
    var request=new JsonObject{["version"]=1,["requestId"]="SELECTION-"+Guid.NewGuid().ToString("N"),["baseSha"]=Snapshot(path),["schoolId"]=school,["isDemo"]=false,["changes"]=new JsonArray(new JsonObject{["path"]=new JsonArray("settings"),["kind"]="replace",["json"]=settings.ToJsonString()})};
    SchoolSqliteWorkspaceStore.SaveParts403(path,Bytes(request),school,false,"selection-test",_=>true);
}
page=new MainPage();read=await page.Read(school,admin.Username);Change();
await Reject(()=>page.Login(Transfer(read)),"a changed business field invalidates a previously issued selection token");
Check(page.Saves==0&&page.Loads==0&&!page.Busy,"stale selection cannot write or mount and releases its switch gate");
page=new MainPage();read=await page.Read(school,admin.Username);page.OnFlush=Change;
await Reject(()=>page.Login(Transfer(read)),"target mutation during source flush invalidates the mount");
Check(page.Saves==0&&page.Loads==0,"post-flush token validation preserves changed target");
page=new MainPage();read=await page.Read(school,admin.Username);page.InvalidateBeforeFlush();
await Reject(()=>page.Login(Transfer(read)),"stale document cannot finish selection");
foreach(var mutation in new Action<JsonObject>[]
{
    t=>t["database"]=read["selectionMetadata723"]!.DeepClone(),
    t=>t["streamDatabase721"]=true,
    t=>t["cachedManager"]=false,
    t=>t["cacheHash"]=t["cacheToken723"]!.DeepClone(),
    t=>t["workspaceFile"]=WorkspacePolicy.SchoolFile(school),
    t=>t["cacheToken723"]=new string('0',64)
})
{
    page=new MainPage();read=await page.Read(school,admin.Username);var t=Transfer(read);mutation(t);
    await Reject(()=>page.Login(t),"mixed, redirected or forged selection envelope is rejected");
    Check(page.Saves==0&&page.Loads==0,"invalid selection writes no data");
}
SchoolDataBinding476.Allowed.Remove(school);page=new MainPage();
await Reject(async()=>{await page.Read(school,admin.Username);},"school admission still precedes metadata disclosure");
SchoolDataBinding476.Allowed.Add(school);

// A separate small fixture exercises the exact existing ownership precedence:
// unfinished ACK groups, then legacy audit actor, then stored manager grant.
var ownerRoot=Path.Combine(root,"ownership");Directory.CreateDirectory(ownerRoot);SchoolStorage.AppDataDirectory=ownerRoot;
var sharedPath=SchoolSqliteWorkspaceStore.DatabasePath(ownerRoot,WorkspacePolicy.OfficialFile);
JsonObject Ownership()=>new()
{
    ["settings"]=new JsonObject{["schoolCode"]=school,["workspaceOfficialAuthenticated"]=true,["managerCredential375"]=new JsonObject{["userId"]="M2"}},
    ["users"]=new JsonArray(new JsonObject{["id"]="M1",["username"]="first",["role"]="admin",["active"]=true},new JsonObject{["id"]="M2",["username"]="second",["role"]="admin",["active"]=true}),
    ["_localSyncAck317"]=new JsonObject{["schoolId"]=school,["userId"]="M1",["operations"]=new JsonArray(),["groups"]=new JsonArray(new JsonObject{["id"]="PENDING-ORIGINAL",["completed"]=false})},
    ["_localSync302"]=new JsonObject{["changes"]=new JsonArray(new JsonObject{["path"]=new JsonArray("v12","auditChain",0),["after"]=new JsonObject{["userId"]="M1",["payloadJson"]="body must not enter the selection"}})}
};
var owned=Ownership();SchoolSqliteWorkspaceStore.Save(sharedPath,Bytes(owned),school,false,"ownership");
selected=SchoolSqliteWorkspaceStore.ReadSelectionMetadata723(sharedPath)!;
Check(WorkspacePolicy.ManagerOwner720(selected.Metadata)=="M1","pending ACK actor remains the native workspace owner");
Check(!selected.Metadata.GetProperty("_localSync302").GetProperty("changes")[0].GetProperty("after").TryGetProperty("payloadJson",out _),"ownership inspection excludes immutable operation bodies");
page=new MainPage();var other=await page.Read(school,"second");
Check(other["workspaceFile"]!.GetValue<string>()==WorkspacePolicy.ManagerFile720(school,"M2")&&other["selectionMetadata723"] is null,"another manager cannot claim an existing owner's pending operations");
owned["_localSyncAck317"]!["groups"]![0]!["completed"]=true;SchoolSqliteWorkspaceStore.Save(sharedPath,Bytes(owned),school,false,"legacy-owner");
Check(WorkspacePolicy.ManagerOwner720(SchoolSqliteWorkspaceStore.ReadSelectionMetadata723(sharedPath)!.Metadata)=="M1","legacy audit actor keeps ownership after ACK groups complete");
var managerFile=WorkspacePolicy.ManagerFile720(school,"M2");var managerPath=SchoolSqliteWorkspaceStore.DatabasePath(ownerRoot,managerFile);
var own=Ownership();own["users"]=new JsonArray(own["users"]![1]!.DeepClone());own.Remove("_localSync302");own.Remove("_localSyncAck317");
SchoolSqliteWorkspaceStore.Save(managerPath,Bytes(own),school,false,"own-manager");
Preferences.Default.Set("school.workspace.manager-alias.v720."+WorkspacePolicy.AccountFile495(school,"second"),"M2");
page=new MainPage();other=await page.Read(school,"second");
Check(other["workspaceFile"]!.GetValue<string>()==managerFile&&other["selectionMetadata723"] is not null,"remembered manager alias resolves its exact existing file");
var ownTransfer=new JsonObject{["schoolId"]=school,["username"]="second",["password"]="synthetic-only",["workspaceFile"]=managerFile,["cacheToken723"]=other["cacheToken723"]!.DeepClone(),["cachedManager"]=true};
await page.Login(ownTransfer);
Check(page.Mounted==managerFile&&page.Saves==0,"manager alias is mounted in place without copying shared school data");

// Selection preserves the existing verifier inputs; it never upgrades or
// invents credentials, including the original temporary-password fallback.
var credentials=Ownership();var temporary="legacy-synthetic-"+Guid.NewGuid().ToString("N");
var pbkdfSalt=Convert.ToHexString(RandomNumberGenerator.GetBytes(16)).ToLowerInvariant();
var pbkdfHash="PBKDF2-SHA256$600000$"+Convert.ToHexString(RandomNumberGenerator.GetBytes(32)).ToLowerInvariant();
credentials["users"]![0]!["temporaryPassword"]=temporary;
credentials["users"]![1]!["passwordSalt"]=pbkdfSalt;credentials["users"]![1]!["passwordHash"]=pbkdfHash;credentials["users"]![1]!["passwordAlgorithm"]="pbkdf2-sha256";
var credentialPath=Path.Combine(ownerRoot,"credential-compatibility.db3");
SchoolSqliteWorkspaceStore.Save(credentialPath,Bytes(credentials),school,false,"credential-compatibility");
var credentialSelection=SchoolSqliteWorkspaceStore.ReadSelectionMetadata723(credentialPath)!.Metadata.GetProperty("users");
Check(credentialSelection[0].GetProperty("temporaryPassword").GetString()==temporary&&!credentialSelection[0].TryGetProperty("password",out _)&&!credentialSelection[0].TryGetProperty("passwordHash",out _)&&!credentialSelection[0].TryGetProperty("passwordSalt",out _),"legacy temporary-password-only manager retains the exact original fallback without new credentials");
Check(credentialSelection[1].GetProperty("passwordHash").GetString()==pbkdfHash&&credentialSelection[1].GetProperty("passwordSalt").GetString()==pbkdfSalt&&credentialSelection[1].GetProperty("passwordAlgorithm").GetString()=="pbkdf2-sha256","PBKDF2 hash, salt and algorithm strings survive selection unchanged");

Console.WriteLine(JsonSerializer.Serialize(new{ok=true,checks=checks.Count,assertions=checks,bodyBytes,projectedCredentialBytes=selected.Metadata.GetRawText().Length,elapsedSeconds=watch.Elapsed.TotalSeconds,scope="Production Android selection handler + SQLite; UI and secure-storage boundaries are synthetic"}));
Directory.Delete(root,true);
