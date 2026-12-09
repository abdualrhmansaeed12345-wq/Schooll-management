using System.Text.Json.Nodes;
using SchoolManagement.Mobile;

var checks = new List<string>();
void Check(bool value,string name) { if (!value) throw new Exception(name);checks.Add(name); }
var uri = new Uri("https://school.fixture.invalid/api/sync");
const string installation="APP-SYNTHETIC-INSTALLATION499";
var request = new JsonObject { ["action"]="account_login",["schoolId"]="SCH-AAAAAA",["username"]="Admin499",["password"]="synthetic-only",["installationId"]=installation,["managerFirstDeviceKey499Version"]=1,["token"]=new string('k',32) };
var credential = "MG375-"+new string('a',64);
var response = new JsonObject { ["ok"]=true,["schoolId"]="SCH-AAAAAA",["accountAuthenticated"]=true,["adminKeyVerified"]=true,["syncAuthorized"]=true,["managerFirstDeviceKey499Version"]=1,["managerCredential375"]=credential,["user"]=new JsonObject { ["id"]="ADMIN499",["username"]="admin499",["active"]=true } };
var store=new Dictionary<string,string>();
Task<string?> Read(string key)=>Task.FromResult(store.GetValueOrDefault(key));
Task Write(string key,string value){store[key]=value;return Task.CompletedTask;}
async Task Remember(JsonObject q,JsonObject r,bool current=true)=>await SchoolManagerTrust499.RememberAsync(q.ToJsonString(),r.ToJsonString(),uri,installation,Read,Write,()=>current);
await Remember(request,response);
Check(store.Count==1&&store.Values.Single()==credential,"Only the verified opaque grant is stored; no password or security key");
var fresh=(JsonObject)request.DeepClone();fresh["token"]="";
var restored=JsonNode.Parse(await SchoolManagerTrust499.RestoreAsync(fresh.ToJsonString(),uri,installation,Read))!;
Check(restored["managerCredential375"]?.ToString()==credential,"A fresh workspace on the same installation recovers trust");
foreach(var field in new[]{"schoolId","username","installationId"}){
 var altered=(JsonObject)fresh.DeepClone();altered[field]=field=="schoolId"?"SCH-BBBBBB":"OTHER-SYNTHETIC499";
 Check(await SchoolManagerTrust499.RestoreAsync(altered.ToJsonString(),uri,installation,Read)==altered.ToJsonString(),"No trust crosses "+field);
}
Check(await SchoolManagerTrust499.RestoreAsync(fresh.ToJsonString(),new Uri("https://other.fixture.invalid/api/sync"),installation,Read)==fresh.ToJsonString(),"No trust crosses servers");
var explicitKey=(JsonObject)request.DeepClone();explicitKey["verifySchoolKey425"]=true;
Check(await SchoolManagerTrust499.RestoreAsync(explicitKey.ToJsonString(),uri,installation,Read)==explicitKey.ToJsonString(),"Explicit key verification is never replaced by cached trust");
store.Clear();await Remember(fresh,response);Check(store.Count==0,"A password-only response cannot establish first-device trust");
await Remember(request,response,false);Check(store.Count==0,"An obsolete workspace cannot establish trust");
foreach(var field in new[]{"schoolId","adminKeyVerified","managerFirstDeviceKey499Version","syncAuthorized"}){
 var invalid=(JsonObject)response.DeepClone();invalid[field]=field=="schoolId"?JsonValue.Create("SCH-BBBBBB"):field=="managerFirstDeviceKey499Version"?JsonValue.Create(0):JsonValue.Create(false);
 await Remember(request,invalid);Check(store.Count==0,"Unverified response rejected: "+field);
}
var failed=false;try{await SchoolManagerTrust499.RememberAsync(request.ToJsonString(),response.ToJsonString(),uri,installation,_=>Task.FromResult<string?>(null),(_,_)=>Task.CompletedTask,()=>true);}catch(IOException){failed=true;}
Check(failed,"Missing durable readback reports an explicit save failure");
Console.WriteLine(System.Text.Json.JsonSerializer.Serialize(new{ok=true,checks=checks.Count,passed=checks}));
