using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using SchoolManagement.Mobile;
internal static class Account495
{
 const string School="SCH-AAAAAA",Second="SCH-BBBBBB";static int checks;
 static void Check(bool value,string label){if(!value)throw new Exception(label);checks++;}
 static async Task Reject(Func<Task> action,string label){try{await action();}catch{checks++;return;}throw new Exception(label);}
 static string Hash(string path)=>Convert.ToHexString(SHA256.HashData(File.ReadAllBytes(path)));
 static JsonObject CachedTransfer(JsonObject read,string name,bool manager=false){
  var value=Transfer(read["database"]!.AsObject(),read,name);
  value.Remove("database");value["cachedManager"]=manager;return value;
 }
 static JsonObject User(string name,string role)=>new(){["id"]="U-"+name,["username"]=name,["role"]=role,["active"]=true};
 static JsonObject Data(string name,string role,bool scoped,string school=School)=>new(){
  ["settings"]=new JsonObject{["schoolCode"]=school,["workspaceOfficialAuthenticated"]=true,["officeScoped"]=scoped,["officeBaseline"]=new JsonObject{["grades"]=new JsonArray(new JsonObject{["id"]="G1",["mark"]=10})},["offlineAccount"]=new JsonObject{["schoolId"]=school,["username"]=name,["userId"]="U-"+name,["installationId"]="SYNTHETIC-INSTALL495"}},
  ["users"]=new JsonArray(User(name,role)),["grades"]=new JsonArray(new JsonObject{["id"]="G1",["mark"]=10}),["v12"]=new JsonObject{["scopedBootstrap"]=scoped,["tenant"]=new JsonObject{["schoolId"]=school,["registered"]=true}}};
 static JsonObject Transfer(JsonObject data,JsonObject read,string name)=>new(){["schoolId"]=data["settings"]!["schoolCode"]!.GetValue<string>(),["username"]=name,["password"]="SYNTHETIC-pass495",["database"]=data.DeepClone(),["workspaceFile"]=read["workspaceFile"]!.DeepClone(),["cacheHash"]=read["cacheHash"]?.GetValue<string>()??"",["expectedCacheHash"]=read["cacheHash"]?.GetValue<string>()??""};
 const string Endpoint="https://native-proof495.fixture.invalid/api/sync",Epoch="SYNTHETIC-EPOCH495";
 static string Digest(string value)=>Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(value)));
 static JsonObject Request(string name,string school=School,string action="account_login")=>new(){["action"]=action,["schoolId"]=school,["username"]=name,["installationId"]="SYNTHETIC-INSTALL495",["deviceId"]="SYNTHETIC-DEVICE495"};
 static JsonObject Response(JsonObject data,bool scoped=false)=>new(){["ok"]=true,["schoolId"]=data["settings"]!["schoolCode"]!.DeepClone(),["accountAuthenticated"]=true,["adminKeyVerified"]=true,["syncAuthorized"]=true,["scoped"]=scoped,["revision"]=7,["database"]=data.DeepClone(),["user"]=data["users"]![0]!.DeepClone()};
 static (string Username,string School) Observe(NativeLoginProof observer,JsonObject request,JsonObject response)
 {
  var text=request.ToJsonString();var scope=observer.BeginRequest(text,Endpoint,Epoch);return observer.Observe(text,response.ToJsonString(),Endpoint,Epoch,scope);
 }
 static (string Username,string School,bool Administrative) Direct(string name,string role,bool scoped=false,string school=School)
 {
  var observer=new NativeLoginProof();var proof=Observe(observer,Request(name,school),Response(Data(name,role,scoped,school),scoped));return(proof.Username,proof.School,observer.VerifiedManager495);
 }
 static (string Username,string School,bool Administrative) Transferred(string role,bool scoped=false,bool wrongHash=false,string finalSchool=School)
 {
  var observer=new NativeLoginProof();var request=Request("person");var final=Response(Data("person",role,scoped,finalSchool),scoped).ToJsonString();var bytes=Encoding.UTF8.GetBytes(final);var id=new string('a',64);var secret=new string('b',64);
  var start=new JsonObject{["ok"]=true,["schoolId"]=School,["administrative"]=true,["transfer"]=new JsonObject{["schoolId"]=School,["id"]=id,["secret"]=secret,["sha256"]=wrongHash?new string('0',64):Digest(final),["bytes"]=bytes.Length}};
  var first=Observe(observer,request,start);Check(first.Username==""&&!observer.VerifiedManager495,"transfer descriptor grants no manager before verified bytes "+role);
  var chunk=Request("person",School,"transfer_read");chunk["transferId"]=id;chunk["transferSecret"]=secret;chunk["offset"]=0;
  var result=Observe(observer,chunk,new JsonObject{["ok"]=true,["schoolId"]=School,["offset"]=0,["nextOffset"]=bytes.Length,["data"]=Convert.ToBase64String(bytes)});
  return(result.Username,result.School,observer.VerifiedManager495);
 }
 static (string Username,string School,bool Administrative) Paged(string headerRole,string rowRole,bool cancelPage=false,bool badHash=false)
 {
  var observer=new NativeLoginProof();var request=Request("person");
  var metadata=new JsonObject{["settings"]=new JsonObject{["schoolCode"]=School},["users"]=new JsonArray(),["v12"]=new JsonObject{["tenant"]=new JsonObject{["schoolId"]=School,["registered"]=true}}};
  var response=new JsonObject{["ok"]=true,["schoolId"]=School,["accountAuthenticated"]=true,["adminKeyVerified"]=true,["syncAuthorized"]=true,["scoped"]=false,["user"]=User("person",headerRole),["revision"]=7,["pagedBootstrap"]=new JsonObject{["version"]=1,["revision"]=7,["metadata"]=metadata,["collections"]=new JsonArray(new JsonObject{["path"]=new JsonArray("users"),["count"]=1})}};
  var first=Observe(observer,request,response);Check(first.Username==""&&!observer.VerifiedManager495,"paged metadata grants no manager before complete records "+headerRole+"/"+rowRole);
  var page=Request("person",School,"admin_bootstrap_page");page["expectedRevision"]=7;page["path"]=new JsonArray("users");page["afterPosition"]=-1;
  var json=User("person",rowRole).ToJsonString();var pageReply=new JsonObject{["ok"]=true,["schoolId"]=School,["revision"]=7,["path"]=new JsonArray("users"),["records"]=new JsonArray(new JsonObject{["position"]=0,["json"]=json,["sha256"]=badHash?new string('0',64):Digest(json)}),["nextPosition"]=0,["hasMore"]=false};
  var text=page.ToJsonString();var scope=observer.BeginRequest(text,Endpoint,Epoch);if(cancelPage)observer.CancelPending(scope);var partial=observer.Observe(text,pageReply.ToJsonString(),Endpoint,Epoch,scope);Check(partial.Username==""&&!observer.VerifiedManager495,"page alone cannot publish manager proof "+headerRole+"/"+rowRole);
  var done=Request("person",School,"admin_bootstrap_check");done["expectedRevision"]=7;var proof=Observe(observer,done,new JsonObject{["ok"]=true,["schoolId"]=School,["revision"]=7,["bootstrapComplete"]=true});return(proof.Username,proof.School,observer.VerifiedManager495);
 }
 static void NativeProofCases()
 {
  var admin=Direct("person","admin");Check(admin==("person",School,true),"direct actual native manager proof binds role and school");
  Check(Direct("person","controller",true)==("person",School,false),"direct controller authentication never becomes management");
  Check(Direct("person","manager",true)==("person",School,false),"explicit scoped manager response remains nonadministrative");
  var hint=Response(Data("person","controller",true),true);hint["administrative"]=true;var observer=new NativeLoginProof();var seen=Observe(observer,Request("person"),hint);Check(seen.Username=="person"&&!observer.VerifiedManager495,"caller or response administrative hint cannot replace observed controller role");
  observer=new NativeLoginProof();var wrong=Observe(observer,Request("other"),Response(Data("person","admin",false)));Check(wrong.Username==""&&!observer.VerifiedManager495,"direct proof requires matching requested username");
  wrong=Observe(observer,Request("person"),Response(Data("person","admin",false,Second)));Check(wrong.Username==""&&!observer.VerifiedManager495,"direct proof requires matching school");
  observer=new NativeLoginProof();var request=Request("person").ToJsonString();var old=observer.BeginRequest(request,Endpoint,Epoch);var latest=observer.BeginRequest(request,Endpoint,Epoch);var current=observer.Observe(request,hint.ToJsonString(),Endpoint,Epoch,latest);var stale=observer.Observe(request,Response(Data("person","admin",false)).ToJsonString(),Endpoint,Epoch,old);Check(current.Username=="person"&&stale.Username==""&&!observer.VerifiedManager495,"superseded manager reply cannot elevate latest controller proof");
  var cancelled=observer.BeginRequest(request,Endpoint,Epoch);observer.CancelPending(cancelled);var cancelledReply=observer.Observe(request,Response(Data("person","admin",false)).ToJsonString(),Endpoint,Epoch,cancelled);Check(cancelledReply.Username==""&&!observer.VerifiedManager495,"cancelled direct reply cannot authorize management");
  var moved=observer.BeginRequest(request,Endpoint,Epoch);var movedReply=observer.Observe(request,Response(Data("person","admin",false)).ToJsonString(),Endpoint,"DIFFERENT-EPOCH495",moved);Check(movedReply.Username==""&&!observer.VerifiedManager495,"different document epoch cannot inherit manager proof");
  var manager=Observe(observer,Request("person"),Response(Data("person","admin",false)));Check(manager.Username=="person"&&observer.VerifiedManager495,"new valid administrator proof recovers after cancelled attempts");observer.BeginRequest(request,Endpoint,Epoch);Check(!observer.VerifiedManager495,"starting credentials clears prior observed manager role immediately");
  Check(Transferred("admin")==("person",School,true),"verified complete transfer carries real manager role");Check(Transferred("controller",true)==("person",School,false),"transfer administrative hint cannot elevate scoped decoded user");Check(Transferred("admin",wrongHash:true)==("","",false),"bad transfer hash cannot publish manager proof");Check(Transferred("admin",finalSchool:Second)==("","",false),"foreign transfer body cannot publish manager proof");
  Check(Paged("admin","admin")==("person",School,true),"paged manager requires verified user row and final complete check");Check(Paged("controller","controller")==("","",false),"office role cannot claim full manager paged manifest");Check(Paged("admin","controller")==("","",false),"manager header cannot replace office-only downloaded user row");Check(Paged("admin","admin",cancelPage:true)==("","",false),"cancelled page cannot complete manager proof");Check(Paged("admin","admin",badHash:true)==("","",false),"tampered user row cannot complete manager proof");
 }
 static async Task WorkspaceProofCases(string dir,string primary,string original)
 {
  var role=Direct("person","controller",true);var p=new MainPage();p.Proof(role.School,role.Username,role.Administrative);await Reject(()=>p.Read(School,"person",true),"controller administrative hint cannot read shared full workspace");Check(p.Reply is null&&p.Saves==0&&Hash(primary)==original,"rejected hint reveals no manager database and keeps full original bytes");
  const string Fresh="SCH-CCCCCC",Forged="SCH-DDDDDD",Stale="SCH-EEEEEE";SchoolDataBinding476.Allowed.UnionWith([Fresh,Forged,Stale]);
  role=Direct("person","controller",true,Forged);p=new MainPage();p.Proof(role.School,role.Username,role.Administrative);await p.Read(Forged);var read=p.Reply!;var forged=Transfer(Data("person","admin",false,Forged),read,"person");forged["workspaceFile"]=WorkspacePolicy.SchoolFile(Forged);await Reject(()=>p.Login(forged),"forged incoming admin cannot replace office-only native proof");Check(p.Saves==0&&p.Loads==0&&!File.Exists(Path.Combine(dir,WorkspacePolicy.SchoolFile(Forged)))&&!File.Exists(Path.Combine(dir,WorkspacePolicy.AccountFile495(Forged,"person"))),"forged role writes neither full nor scoped cache");
  p=new MainPage();await Reject(()=>p.Read(Fresh,"newadmin",true),"fresh administrative hint alone cannot choose full workspace");var real=Direct("newadmin","admin",false,Fresh);p.Proof(real.School,real.Username,real.Administrative);await p.Read(Fresh,"newadmin",true);read=p.Reply!;Check(read["workspaceFile"]!.GetValue<string>()==WorkspacePolicy.SchoolFile(Fresh)&&read["database"] is null,"real fresh native manager may select empty school workspace");await p.Login(Transfer(Data("newadmin","admin",false,Fresh),read,"newadmin"));Check(p.Saves==1&&p.Loads==1&&p.SelectedAccount==""&&p.Mounted==WorkspacePolicy.SchoolFile(Fresh),"verified fresh manager mounts full school only after proof");Check(Hash(primary)==original,"fresh independent manager preserves original administration journal bytes");
  var stale=Data("former","manager",false,Stale);stale["_localSyncAck317"]=new JsonObject{["operations"]=new JsonArray(new JsonObject{["operationId"]="IMMUTABLE-STALE-MANAGER495",["payloadHash"]="KEEP-EXACT",["status"]="Pending"})};var staleFile=Path.Combine(dir,WorkspacePolicy.SchoolFile(Stale));File.WriteAllText(staleFile,stale.ToJsonString());var staleHash=Hash(staleFile);
  var observed=Direct("former","controller",true,Stale);p=new MainPage();p.Proof(observed.School,observed.Username,observed.Administrative);await p.Read(Stale,"former");read=p.Reply!;Check(read["workspaceFile"]!.GetValue<string>()==WorkspacePolicy.AccountFile495(Stale,"former")&&read["database"] is null,"fresh observed office proof overrides stale cached manager role without revealing full data");Check(Hash(staleFile)==staleHash&&p.Saves==0,"downgraded account preserves old manager originals for authorized review");
  p=new MainPage();await p.Read(Stale,"former");Check(p.Reply!["workspaceFile"]!.GetValue<string>()==WorkspacePolicy.SchoolFile(Stale),"no fresh proof preserves existing offline manager cache behavior");
 }
 public static async Task<int> Main(string[] args)
 {
  if(args.Length!=1||Directory.Exists(args[0]))throw new Exception("Require fresh isolated test directory");
  var dir=Path.GetFullPath(args[0]);Directory.CreateDirectory(dir);SchoolStorage.AppDataDirectory=dir;SchoolDataBinding476.Allowed.UnionWith([School,Second]);
  try{
   var full=Data("admin","admin",false);full["users"]!.AsArray().Add(User("person","controller"));full["_localSync302"]=new JsonObject{["changes"]=new JsonArray(new JsonObject{["id"]="UNSENT-ADMIN"})};full["_localSyncAck317"]=new JsonObject{["operations"]=new JsonArray(new JsonObject{["operationId"]="ORIGINAL-ADMIN",["status"]="Pending",["payloadHash"]="DO-NOT-CHANGE"}),["groups"]=new JsonArray(new JsonObject{["id"]="GROUP-ADMIN",["completed"]=false})};
   var primary=Path.Combine(dir,WorkspacePolicy.OfficialFile);File.WriteAllText(primary,full.ToJsonString());var original=Hash(primary);
   var p=new MainPage();await p.Read(School);var read=p.Reply!;var accountFile=WorkspacePolicy.AccountFile495(School,"person");
   Check(read["workspaceFile"]!.GetValue<string>()==accountFile,"controller selects independent cache");Check(read["database"] is null&&read["cacheHash"] is null,"full manager data never released as scoped cache");
   var incoming=Data("person","controller",true);var transfer=Transfer(incoming,read,"person");await Reject(()=>p.Login(transfer),"first cache requires native server proof");Check(!File.Exists(Path.Combine(dir,accountFile))&&Hash(primary)==original,"unverified write preserves all manager bytes");
   p.Proof(School,administrative:false);await p.Login(transfer);Check(p.Selected==School&&p.SelectedAccount=="person"&&p.Mounted==accountFile&&p.Saves==1,"verified role mounts independent file");Check(Hash(primary)==original,"first scoped mount preserves manager baseline/outbox bytes");
   incoming["grades"]![0]!["mark"]=20;incoming["settings"]!["officePending"]=new JsonObject{["operationId"]="O-IMMUTABLE495",["payloadHash"]="EXACT",["changes"]=new JsonArray(new JsonObject{["id"]="G1"})};
   var accountPath=Path.Combine(dir,accountFile);File.WriteAllText(accountPath,incoming.ToJsonString());var pendingHash=Hash(accountPath);
   p=new MainPage();await p.Read(School);read=p.Reply!;await p.Login(Transfer(read["database"]!.AsObject(),read,"person"));Check(p.Saves==0&&Hash(accountPath)==pendingHash,"offline cached mount leaves baseline, unsent mark and pending bytes exact");Check(Hash(primary)==original,"cached scope still preserves administration");
   p=new MainPage();await p.Read(School);read=p.Reply!;
   await p.Login(CachedTransfer(read,"person"));
   Check(p.Saves==0&&p.Mounted==accountFile&&Hash(accountPath)==pendingHash&&Hash(primary)==original,"compact scoped mount preserves both files and pending operations");
   foreach(var invalid in new Action<JsonObject>[] {j=>j.Remove("cacheHash"),j=>j["expectedCacheHash"]="stale",j=>j["workspaceFile"]=WorkspacePolicy.OfficialFile,j=>j["cachedManager"]=true,j=>j.Remove("cachedManager") }){
    p=new MainPage();var message=CachedTransfer(read,"person");invalid(message);await Reject(()=>p.Login(message),"invalid cache identity is refused");Check(p.Saves==0&&p.Loads==0&&Hash(accountPath)==pendingHash&&Hash(primary)==original,"failed cache mount preserves both workspaces");
   }
   p=new MainPage();await p.Read(School,"admin");await p.Login(CachedTransfer(p.Reply!,"admin",true));
   Check(p.Mounted==WorkspacePolicy.OfficialFile&&p.Saves==0&&Hash(primary)==original,"compact full manager returns to original file");
   p=new MainPage();await p.Read(School,"admin");read=p.Reply!;Check(read["workspaceFile"]!.GetValue<string>()==WorkspacePolicy.OfficialFile,"manager selects original full workspace");await p.Login(Transfer(read["database"]!.AsObject(),read,"admin"));Check(p.Selected==""&&p.SelectedAccount==""&&p.Saves==0,"manager mount clears selected account without rewriting");Check(Hash(primary)==original&&Hash(accountPath)==pendingHash,"round trip retains both exact journals");
   Check(WorkspacePolicy.SelectedSchool495(dir,School,"PERSON")==School&&WorkspacePolicy.SelectedAccount495(dir,School,"PERSON")=="person","restart recovers account even without shared school filename");Check(WorkspacePolicy.AccountFile495(School," Person ")==accountFile,"case and whitespace share one deterministic account cache");Check(!WorkspacePolicy.AccountFile495(School,"../person").Contains(".."),"username cannot escape account path");Check(WorkspacePolicy.SelectedAccount495(dir,Second,"person")=="","foreign copied preference cannot select missing cache");
   foreach(var alter in new Action<JsonObject>[] {d=>d["settings"]!["offlineAccount"]!["username"]="other",d=>d["settings"]!["offlineAccount"]!["userId"]="FOREIGN",d=>d["_localSync302"]=new JsonObject(),d=>d["users"]!.AsArray().Add(User("admin","admin")),d=>d["users"]![0]!["role"]="admin",d=>d["v12"]!["scopedBootstrap"]=false}){
    var bad=incoming.DeepClone().AsObject();if(bad["v12"]?["scopedBootstrap"] is not null)bad["settings"]!["officeScoped"]=false;alter(bad);using var json=JsonDocument.Parse(bad.ToJsonString());Check(!WorkspacePolicy.AccountCache495(json.RootElement,School,"person"),"foreign or full state denied account cache");
   }
   var disabled=incoming.DeepClone().AsObject();disabled["users"]![0]!["active"]=false;using(var j=JsonDocument.Parse(disabled.ToJsonString()))Check(WorkspacePolicy.AccountCache495(j.RootElement,School,"person"),"revocation can be persisted without granting login");
   p=new MainPage();await p.Read(School);read=p.Reply!;p.OnFlush=()=>File.AppendAllText(accountPath," ");await Reject(()=>p.Login(Transfer(read["database"]!.AsObject(),read,"person")),"concurrent account write during flush detected");Check(p.Saves==0&&p.Loads==0&&Hash(primary)==original,"race neither mounts stale file nor changes manager");
   var legacy=Data("person","parent",true,Second);var legacyFile=Path.Combine(dir,WorkspacePolicy.SchoolFile(Second));File.WriteAllText(legacyFile,legacy.ToJsonString());var legacyHash=Hash(legacyFile);p=new MainPage();await p.Read(Second);read=p.Reply!;Check(read["workspaceFile"]!.GetValue<string>()==WorkspacePolicy.SchoolFile(Second),"intact legacy scope remains reopenable");await p.Login(Transfer(read["database"]!.AsObject(),read,"person"));Check(Hash(legacyFile)==legacyHash&&p.Saves==0,"legacy queue/data never migrated destructively");
   p=new MainPage();await p.Read(Second);await p.Login(CachedTransfer(p.Reply!,"person"));Check(p.Saves==0&&Hash(legacyFile)==legacyHash,"compact read retains a legacy school-named scoped file");
   p=new MainPage();await p.Read(School);read=p.Reply!;p.OnFlush=()=>File.AppendAllText(accountPath," ");await Reject(()=>p.Login(CachedTransfer(read,"person")),"compact mount checks again after source flush");Check(p.Loads==0&&p.Saves==0,"changed target requires a fresh login");
   foreach(var role in new[]{"vicePrincipal","controller","accountant","cashier","archivist","storekeeper"}){using var j=JsonDocument.Parse(User("person",role).ToJsonString());Check(!WorkspacePolicy.Manager495(j.RootElement),"office role not global management "+role);}
   var branch=User("person","manager");branch["branchId"]="B1";using(var j=JsonDocument.Parse(branch.ToJsonString()))Check(!WorkspacePolicy.Manager495(j.RootElement),"branch manager scope matches backend");
   var preservedWorkspaceChecks=checks;NativeProofCases();await WorkspaceProofCases(dir,primary,original);
   var result=new{ok=true,checks,preservedWorkspaceChecks,addedProofChecks=checks-preservedWorkspaceChecks,actualNativeWorkspaceSource=true,actualNativeLoginProofSource=true,syntheticStorageAndUI=true,networkUsed=false,noProductionData=true};File.WriteAllText(Path.Combine(dir,"result.json"),JsonSerializer.Serialize(result,new JsonSerializerOptions{WriteIndented=true}));Console.WriteLine(JsonSerializer.Serialize(result));return 0;
  }catch(Exception e){File.WriteAllText(Path.Combine(dir,"failure.txt"),e.ToString());Console.Error.WriteLine(e);return 1;}
 }
}
