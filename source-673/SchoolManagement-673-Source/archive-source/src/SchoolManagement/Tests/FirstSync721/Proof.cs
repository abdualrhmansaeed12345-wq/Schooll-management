using SchoolManagement.Mobile;
using System.Security.Cryptography;
using System.Reflection;
using System.Text;
using System.Text.Json;
const string school="SCH-LARGEQA",username="fixture",endpoint="https://fixture.invalid/api/sync",epoch="E";
var manager=new{id="u",username,role="admin",active=true,isFullAdmin=true};
var observer=new NativeLoginProof();
(string Username,string School) Observe(object q,object r)
{
    var query=JsonSerializer.Serialize(q);
    return observer.Observe(query,JsonSerializer.Serialize(r),endpoint,epoch,observer.BeginRequest(query,endpoint,epoch));
}
var login=new{action="account_login",schoolId=school,username,deviceId="qa-device",installationId="qa-installation"};
var manifest=new{ok=true,schoolId=school,revision=1,scoped=false,user=manager,accountAuthenticated=true,adminKeyVerified=true,syncAuthorized=true,
    pagedBootstrap=new{version=1,revision=1,metadata=new{settings=new{schoolCode=school},users=Array.Empty<object>()},collections=new[]{new{path=new[]{"users"},count=1}}}};
var flags=BindingFlags.NonPublic|BindingFlags.Instance;
object Pending()=>typeof(NativeLoginProof).GetField("_paged",flags)!.GetValue(observer)??throw new Exception("No authorized pending download");
FieldInfo Expiry(object pending)=>pending.GetType().GetField("Expires",flags)!;
var page=new{action="admin_bootstrap_page",schoolId=school,username,login.deviceId,login.installationId,path=new[]{"users"},expectedRevision=1,afterPosition=-1};
var json=JsonSerializer.Serialize(manager);
var response=new{ok=true,schoolId=school,revision=1,path=page.path,records=new[]{new{position=0,json,sha256=Convert.ToHexStringLower(SHA256.HashData(Encoding.UTF8.GetBytes(json)))}},hasMore=false,nextPosition=0};
var end=new{action="admin_bootstrap_check",schoolId=school,username,login.deviceId,login.installationId,expectedRevision=1};
var complete=new{ok=true,schoolId=school,revision=1,bootstrapComplete=true};
Observe(login,manifest);
var p=Pending();var field=Expiry(p);
field.SetValue(p,DateTimeOffset.UtcNow.AddSeconds(10));
Observe(page,response);
var renewed=(DateTimeOffset)field.GetValue(p)!;
if(renewed<DateTimeOffset.UtcNow.AddMinutes(9))throw new Exception("Progress failed to renew the grant");
Observe(page,response);
if((DateTimeOffset)field.GetValue(p)!=renewed)throw new Exception("A replay renewed the grant");
if(Observe(end,complete)!=(username,school))throw new Exception("Complete manager login not proved");
Observe(login,manifest);p=Pending();Expiry(p).SetValue(p,DateTimeOffset.UtcNow.AddSeconds(-1));
Observe(page,response);
if(Observe(end,complete).Username.Length!=0)throw new Exception("Expired download received a proof");
Console.WriteLine("Verified progress, replay, expiry and final school/manager proof");
