using System.Text.Json.Nodes;
using SchoolManagement.Mobile;
const string school="SCH-AAAAAA";
const string other="SCH-BBBBBB";
const string endpoint="https://host.fixture.invalid/api/sync";
var req=new JsonObject{["action"]="account_login",["schoolId"]=school,["username"]="owner588",["password"]="Synthetic-Test-Only"};
JsonObject Manager()=>new(){["id"]="QA588",["username"]="owner588",["role"]="admin",["active"]=true};
JsonObject Response(bool scoped=false){
 var u=Manager();if(scoped)u["role"]="teacher";
 return new JsonObject{["ok"]=true,["accountAuthenticated"]=true,["syncAuthorized"]=true,["adminKeyVerified"]=!scoped,["schoolId"]=school,["scoped"]=scoped,["user"]=u.DeepClone(),
 ["database"]=new JsonObject{["settings"]=new JsonObject{["schoolCode"]=school},["users"]=new JsonArray(u.DeepClone()),["v12"]=new JsonObject{["tenant"]=new JsonObject{["schoolId"]=school}}},
 ["passwordOnlyLogin461Version"]=1,["managerFirstDeviceKey499Version"]=1,["managerCredential375Version"]=1,["managerCredential375"]=scoped?"":"MG375-"+new string('a',64)};
}
int checks=0;
void Check(bool value,string label){if(!value)throw new Exception(label);checks++;}
void Accept(JsonObject r){HostedLoginAdmission588.AssertResponse(req.ToJsonString(),r.ToJsonString(),school);checks++;}
void Reject(JsonObject r){try{HostedLoginAdmission588.AssertResponse(req.ToJsonString(),r.ToJsonString(),school);}catch(InvalidDataException){checks++;return;}throw new Exception("Invalid response accepted: "+r.ToJsonString());}
var manager=Response();Accept(manager);Accept(Response(true));
var proof=new NativeLoginProof();var observed=proof.Observe(req.ToJsonString(),manager.ToJsonString(),endpoint,"QA588");
Check(observed.School==school&&observed.Username=="owner588"&&proof.VerifiedManager495,"Native manager proof");
foreach(var field in new[]{"accountAuthenticated","syncAuthorized","adminKeyVerified"}){var r=Response();r[field]=false;Reject(r);}
{var r=Response();r["managerCredential375"]="";Reject(r);}
{var r=Response();r["schoolId"]=other;Reject(r);}
{var r=Response();r["user"]!["username"]="different";Reject(r);}
{var r=Response();r["user"]!["active"]=false;Reject(r);}
{var r=Response();r["database"]!["settings"]!["schoolCode"]=other;Reject(r);}
{var r=Response();r["database"]!["users"]![0]!["id"]="OTHER";Reject(r);}
{var r=Response();r["scoped"]=true;Reject(r);}
{var r=Response(true);r["scoped"]=false;Reject(r);}
var identity=Response();identity.Remove("database");identity["syncAuthorized"]=false;identity["adminKeyVerified"]=false;identity["access"]="admin-account-only";identity["managerCredential375"]="";Accept(identity);
Check(HostedLoginAdmission588.IsIdentityOrAuthorizationOnly(identity.ToJsonString()),"Identity can continue authorization but not open local data");
Check(new NativeLoginProof().Observe(req.ToJsonString(),identity.ToJsonString(),endpoint,"QA588").School=="","Identity only has no native data proof");
var auth=Response();auth.Remove("database");auth["authorizationOnly"]=true;Accept(auth);
Check(HostedLoginAdmission588.IsIdentityOrAuthorizationOnly(auth.ToJsonString()),"Authorization-only grant cannot establish data admission");
var unauth=Response();unauth.Remove("database");Reject(unauth);

// Discovery before the first remote login never grants access to school data.
foreach(var action in new[]{"health","account_route"})
{
    var publicRequest=new JsonObject{["action"]=action,["schoolId"]=school};
    Check(HostedLoginAdmission588.PublicDiscovery635(publicRequest.ToJsonString()),"Public discovery before admission "+action);
    foreach(var field in new[]{"password","username","token","database","operations","adminKey"})
    {
        var unsafeRequest=(JsonObject)publicRequest.DeepClone();unsafeRequest[field]="synthetic";
        Check(!HostedLoginAdmission588.PublicDiscovery635(unsafeRequest.ToJsonString()),"Discovery rejects extra field "+field);
    }
}
Check(HostedLoginAdmission588.PublicDiscovery635(new JsonObject{["action"]="health"}.ToJsonString()),"Public health without school");
foreach(var action in new[]{"account_login","login","bootstrap","pull","push","sync_status","hosted_register489"})
    Check(!HostedLoginAdmission588.PublicDiscovery635(new JsonObject{["action"]=action,["schoolId"]=school}.ToJsonString()),"Data action remains gated "+action);
Check(!HostedLoginAdmission588.PublicDiscovery635(new JsonObject{["action"]="account_route",["schoolId"]="invalid"}.ToJsonString()),"Invalid route school rejected");
Console.WriteLine("HostedAdmission588: "+checks+" checks passed");