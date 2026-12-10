using System.Text.Json;
using SchoolManagement.Mobile;
using System.Security.Cryptography;
using System.Text;
using System.Reflection;
Console.InputEncoding=new UTF8Encoding(false,true);
Console.OutputEncoding=new UTF8Encoding(false);
var input=JsonDocument.Parse(Console.In.ReadToEnd());
var scenarios=new List<object>();
foreach(var scenario in input.RootElement.GetProperty("scenarios").EnumerateArray()){
 var observer=new NativeLoginProof();var steps=new List<object>();string verifiedUser="",verifiedSchool="";
 var scopes=new Dictionary<string,object?>();
 foreach(var packet in scenario.GetProperty("packets").EnumerateArray()){
  if(packet.TryGetProperty("kind",out var kind)){
   var action=kind.GetString();
   if(action is "capture" or "begin"){
    var request=packet.GetProperty("request").GetString()!;var endpoint=packet.GetProperty("endpoint").GetString()!;var epoch=packet.GetProperty("epoch").GetString()!;
    var scope=action=="begin"?observer.BeginRequest(request,endpoint,epoch):observer.CapturePending(request,endpoint,epoch);
    scopes[packet.GetProperty("label").GetString()!]=scope;steps.Add(new{eventKind=action,captured=scope!=null});continue;
   }
   if(action=="cancel"){observer.CancelPending(scopes[packet.GetProperty("label").GetString()!]);steps.Add(new{eventKind=action});continue;}
   if(action=="expire"){
    var count=0;foreach(var name in new[]{"_paged","_pending"}){
     var pending=typeof(NativeLoginProof).GetField(name,BindingFlags.Instance|BindingFlags.NonPublic)!.GetValue(observer);
     if(pending!=null){pending.GetType().GetField("Expires",BindingFlags.Instance|BindingFlags.NonPublic|BindingFlags.Public)!.SetValue(pending,DateTimeOffset.UtcNow.AddMinutes(-1));count++;}
    }steps.Add(new{eventKind=action,expired=count});continue;
   }
   throw new InvalidOperationException("Unknown synthetic harness event");
  }
  var req=packet.GetProperty("request").GetString()!;var res=packet.GetProperty("response").GetString()!;var ep=packet.GetProperty("endpoint").GetString()!;var epochValue=packet.GetProperty("epoch").GetString()!;
  using var q=JsonDocument.Parse(req);using var r=JsonDocument.Parse(res);
  var nativeScope=packet.TryGetProperty("scope",out var named)?scopes[named.GetString()!]:observer.BeginRequest(req,ep,epochValue);
  var skipped=!observer.IsPendingResponse(nativeScope);
  (string Username,string School) proof=("","");
  if(!skipped){
   if(r.RootElement.TryGetProperty("ok",out var ok)&&ok.ValueKind==JsonValueKind.False)observer.CancelPending(nativeScope);
   else proof=observer.Observe(req,res,ep,epochValue,nativeScope);
  }
  if(proof.Username.Length>0){verifiedUser=proof.Username;verifiedSchool=proof.School;}
  var pendingCaptured=!skipped&&observer.CapturePending(req,ep,epochValue)!=null;
  steps.Add(new{action=WorkspacePolicy.Text(q.RootElement,"action"),schoolId=WorkspacePolicy.Text(q.RootElement,"schoolId"),responseSchool=WorkspacePolicy.Text(r.RootElement,"schoolId"),requestSha256=Convert.ToHexStringLower(SHA256.HashData(Encoding.UTF8.GetBytes(req))),responseSha256=Convert.ToHexStringLower(SHA256.HashData(Encoding.UTF8.GetBytes(res))),hasDatabase=r.RootElement.TryGetProperty("database",out _),hasPagedBootstrap=r.RootElement.TryGetProperty("pagedBootstrap",out _),pendingCaptured,skipped,replyAllowed=observer.IsLatestAttempt(nativeScope),proofUser=proof.Username,proofSchool=proof.School});
 }
 scenarios.Add(new{name=scenario.GetProperty("name").GetString(),accepted=verifiedUser.Length>0,verifiedUser,verifiedSchool,steps});
}
Console.WriteLine(JsonSerializer.Serialize(new{success=true,implementation="Linked current product NativeLoginProof.cs and WorkspacePolicy.cs with native request scopes",scenarios}));