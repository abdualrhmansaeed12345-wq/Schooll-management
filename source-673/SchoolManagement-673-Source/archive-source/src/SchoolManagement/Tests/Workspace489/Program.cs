using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using SchoolManagement.Mobile;
internal static class Program489 {
 const string A="SCH-AAAAAA",B="SCH-BBBBBB";static int checks;
 static void Check(bool yes,string label){if(!yes)throw new Exception(label);checks++;}
 static async Task Reject(Func<Task> a,string label){try{await a();}catch(Exception){checks++;return;}throw new Exception(label);}
 static JsonObject Data(string school,string role="teacher")=>JsonNode.Parse(JsonSerializer.Serialize(new{settings=new{schoolCode=school,workspaceOfficialAuthenticated=true},users=new[]{new{id="U489",username="person",role,active=true}},v12=new{tenant=new{schoolId=school,registered=true},portalQueue=new[]{new{id="PENDING",userId="U489",payload=new{date="2026-11-04"}}}},_localSyncAck317=new{operations=new[]{new{operationId="ORIGINAL",payloadHash="KEEP",status="Pending"}},groups=new[]{new{id="TX489",completed=false}}}}))!.AsObject();
 static string Hash(string file)=>Convert.ToHexString(SHA256.HashData(File.ReadAllBytes(file)));
 static JsonObject Transfer(JsonObject d,JsonObject read)=>new(){["schoolId"]=d["settings"]!["schoolCode"]!.GetValue<string>(),["username"]="person",["password"]="synthetic-pass",["database"]=d.DeepClone(),["workspaceFile"]=read["workspaceFile"]!.DeepClone(),["cacheHash"]=read["cacheHash"]?.GetValue<string>()??"",["expectedCacheHash"]=read["cacheHash"]?.GetValue<string>()??""};
 public static async Task<int> Main(string[] args){
  if(args.Length!=1||Directory.Exists(args[0]))throw new Exception("Fresh isolated root required");
  var root=Path.GetFullPath(args[0]);Directory.CreateDirectory(root);SchoolStorage.AppDataDirectory=root;SchoolDataBinding476.Allowed.UnionWith([A,B]);
  string primary=Path.Combine(root,WorkspacePolicy.OfficialFile),secondary=Path.Combine(root,WorkspacePolicy.SchoolFile(B));File.WriteAllText(primary,Data(A,"admin").ToJsonString());File.WriteAllText(secondary,Data(B).ToJsonString());
  try{
   foreach(var role in new[]{"admin","manager","teacher","parent","student","classHead","accountant","custom_control"}){
    using var json=JsonDocument.Parse(Data(B,role).ToJsonString());Check(WorkspacePolicy.Account489(json.RootElement,"person"),"active role "+role);WorkspacePolicy.AssertSchoolAccount489(json.RootElement,B,"person");checks++;
   }
   foreach(var field in new[]{"active","deletedAt","accountStatus"}){
    var bad=Data(B);bad["users"]![0]![field]=field=="active"?JsonValue.Create(false):JsonValue.Create(field=="deletedAt"?"2026-11-04":"disabled");using var json=JsonDocument.Parse(bad.ToJsonString());Check(!WorkspacePolicy.Account489(json.RootElement,"person"),"disabled "+field);
   }
   var mixed=Data(B);mixed["v12"]!["tenant"]!["schoolId"]=A;await Reject(()=>{using var j=JsonDocument.Parse(mixed.ToJsonString());WorkspacePolicy.AssertSchoolAccount489(j.RootElement,B,"person");return Task.CompletedTask;},"mixed identity");
   var p=new MainPage();await p.Read(B);var reply=p.Reply!;Check(reply["cacheHash"]!.GetValue<string>()==Hash(secondary),"hash matches actual target");Check(reply["workspaceFile"]!.GetValue<string>()==WorkspacePolicy.SchoolFile(B),"isolated filename");
   string aHash=Hash(primary),bHash=Hash(secondary);await p.Login(Transfer(reply["database"]!.AsObject(),reply));Check(p.Selected==B&&p.Loads==1&&p.Saves==0,"cached mount without write");Check(Hash(primary)==aHash&&Hash(secondary)==bHash,"all queues and both school bytes unchanged");
   p=new MainPage();p.SetSelected(B);await p.Read(A);reply=p.Reply!;Check(reply["workspaceFile"]!.GetValue<string>()==WorkspacePolicy.OfficialFile,"primary chosen in place");await p.Login(Transfer(reply["database"]!.AsObject(),reply));Check(p.Selected==""&&p.Saves==0,"primary mounted without archive copy");
   p=new MainPage();await p.Read(B);reply=p.Reply!;File.AppendAllText(secondary," ");await Reject(()=>p.Login(Transfer(reply["database"]!.AsObject(),reply)),"concurrent target changed");Check(!p.Busy&&p.Saves==0,"failed switch gate released");
   p=new MainPage();await p.Read(B);reply=p.Reply!;p.OnFlush=()=>File.AppendAllText(secondary," ");await Reject(()=>p.Login(Transfer(reply["database"]!.AsObject(),reply)),"target changed during source flush");Check(p.Saves==0&&p.Loads==0,"flush race cannot overwrite");
   p=new MainPage();p.LogIn();await Reject(()=>p.Read(B),"must log out");
   const string C="SCH-CCCCCC";SchoolDataBinding476.Allowed.Remove(C);p=new MainPage();await Reject(()=>p.Read(C),"new school signed admission first");Check(p.Reply is null,"denied admission releases no cache");
   SchoolDataBinding476.Allowed.Add(C);p=new MainPage();await p.Read(C);reply=p.Reply!;var t=Transfer(Data(C,"manager"),reply);await Reject(()=>p.Login(t),"new cache cannot trust JavaScript only");Check(!File.Exists(Path.Combine(root,WorkspacePolicy.SchoolFile(C))),"unverified target never written");
   p.Proof(C);await p.Login(t);Check(p.Saves==1&&p.Selected==C&&p.Loads==1,"verified new account has independent file");Check(Hash(primary)==aHash,"new school did not change original school");
   p=new MainPage();await p.Read(B);reply=p.Reply!;p.InvalidateBeforeFlush();await Reject(()=>p.Login(Transfer(reply["database"]!.AsObject(),reply)),"stale document cannot mount");Check(p.Loads==0&&p.Saves==0,"stale document writes nothing");
   var outPath=Path.Combine(root,"result.json");File.WriteAllText(outPath,JsonSerializer.Serialize(new{ok=true,checks,actualNativeWorkspaceSource=true,syntheticStorageAndUI=true,noProductionData=true},new JsonSerializerOptions{WriteIndented=true}));Console.WriteLine(JsonSerializer.Serialize(new{ok=true,checks}));return 0;
  }catch(Exception e){File.WriteAllText(Path.Combine(root,"failure.txt"),e.ToString());Console.Error.WriteLine(e);return 1;}
 }
}
