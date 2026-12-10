using System.Net;
using System.Reflection;
using System.Security.Authentication;
using System.Text;
using System.Text.Json;
using SchoolManagement.Mobile;
var checks=new List<string>();
void Check(bool value,string name){if(!value)throw new Exception(name);checks.Add(name);Console.WriteLine("PASS "+name);}
async Task Rejected(Func<Task> run,string name){try{await run();}catch(Exception e)when(e is HttpRequestException or AuthenticationException or HybridConnectionProblem436 or OperationCanceledException){Check(true,name);return;}throw new Exception("Expected rejection: "+name);}
var p=new HybridProfile435{SchoolId="SCH-ROUTEAB",AuthorityId="LAN435-"+new string('a',32),CertificateSha256=new string('b',64),LocalEndpoint="https://192.168.55.1:47435/api/sync",PrivateEndpoint="https://100.64.55.1:47435/api/sync",CloudEndpoint="https://relay.fixture.invalid/hybrid435/SCH-ROUTEAB/api/sync"};
var clients=typeof(HybridHttpTransport435).GetMethod("Get",BindingFlags.NonPublic|BindingFlags.Static)!.Invoke(null,new object[]{p})!;
void Set(object pair,string field,object value)=>pair.GetType().GetField(field,BindingFlags.Instance|BindingFlags.NonPublic)!.SetValue(pair,value);
var local=new Boundary(p,false);var remote=new Boundary(p,false);var cloud=new Boundary(p,true);
Set(clients,"Local",new HttpClient(local));Set(clients,"Private",new HttpClient(remote));Set(clients,"Cloud",new HttpClient(cloud));
HybridProfileStore435.Save(p);
Check(!HybridInternetPolicy461.Enabled(p)&&await HybridHttpTransport435.VerifyAsync(p,default)=="local","existing trusted profile remains on its working route until remote mode is verified");
Check(await HybridHttpTransport435.VerifyInternet461Async(p,default)=="relay"&&!HybridInternetPolicy461.Enabled(p),"credential-free remote verification alone does not mutate the current mode");
HybridInternetPolicy461.SaveVerified(p,()=>true);
Check(await HybridHttpTransport435.VerifyAsync(p,default)=="relay"&&local.Identities==1,"enabled internet mode ignores a previously cached LAN route");
Check(HybridProfileStore435.Read(p.SchoolId)==p,"internet mode preserves school authority and logical outbox endpoint");
cloud.DropPost=true;
await Rejected(async()=>{using var content=new StringContent("synthetic-write");using var response=await HybridHttpTransport435.SendAsync(p,content,default);},"lost remote POST response remains an uncertain result for the outbox");
Check(cloud.Posts==1&&remote.Posts==0&&local.Posts==0,"a business operation is never replayed onto another route");
cloud.DropPost=false;cloud.NetworkFailure=true;
Check(await HybridHttpTransport435.VerifyAsync(p,default)=="private"&&local.Identities==1&&HybridLanDiscovery437.Calls==0,"remote outage uses only the already trusted private route");
remote.NetworkFailure=true;HybridHttpTransport435.InvalidateRoutes436();
await Rejected(()=>HybridHttpTransport435.VerifyAsync(p,default),"both remote routes unavailable do not fall back to LAN");
Check(local.Identities==1&&HybridLanDiscovery437.Calls==0,"internet mode performs no LAN probe or UDP discovery");
cloud.NetworkFailure=false;cloud.TrustFailure=true;remote.NetworkFailure=false;var before=remote.Identities;
await Rejected(()=>HybridHttpTransport435.VerifyAsync(p,default),"TLS trust failure blocks fallback");
Check(remote.Identities==before&&local.Identities==1,"certificate failure cannot authorize a different route");
cloud.TrustFailure=false;cloud.WrongAuthority=true;
await Rejected(()=>HybridHttpTransport435.VerifyAsync(p,default),"wrong school authority is rejected before business requests");
cloud.WrongAuthority=false;cloud.Replica=true;
await Rejected(()=>HybridHttpTransport435.VerifyAsync(p,default),"an independent replica cannot masquerade as the paired primary relay");
cloud.Replica=false;
await Rejected(()=>HybridHttpTransport435.VerifyAsync(p with{AuthorityId="LAN435-"+new string('c',32)},default),"saved internet mode is bound to the exact trusted profile");
var noRemote=p with{SchoolId="SCH-LOCALAB",CloudEndpoint="",PrivateEndpoint=null};
await Rejected(()=>HybridHttpTransport435.VerifyInternet461Async(noRemote,default),"missing remote configuration is explicit and cannot enable internet mode");
Check(!HybridInternetPolicy461.Enabled(noRemote),"failed configuration leaves the existing installation mode unchanged");
using var cancellation=new CancellationTokenSource();cancellation.Cancel();var cloudBefore=cloud.Identities;
await Rejected(()=>HybridHttpTransport435.VerifyInternet461Async(p,cancellation.Token),"cancelled route check sends no request");
Check(cloud.Identities==cloudBefore,"cancellation precedes transport activity");
Console.WriteLine(JsonSerializer.Serialize(new{passed=checks.Count,checks,networkBoundarySimulated=true,actualResolverAndIdentityValidation=true,productionDataTouched=false}));
sealed class Boundary(HybridProfile435 p,bool relay):HttpMessageHandler
{
 internal int Identities,Posts;internal bool NetworkFailure,TrustFailure,WrongAuthority,Replica,DropPost;
 protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request,CancellationToken ct)
 {
  ct.ThrowIfCancellationRequested();if(TrustFailure)throw new AuthenticationException("Synthetic TLS rejection");if(NetworkFailure)throw new HttpRequestException("Synthetic remote unavailable");
  string body;
  if(request.Method==HttpMethod.Post){Posts++;if(DropPost)throw new HttpRequestException("Synthetic response loss");body="{\"ok\":true}";}
  else{Identities++;body=JsonSerializer.Serialize(new{ok=true,hybridProtocol=435,schoolId=p.SchoolId,authorityId=WrongAuthority?"LAN435-"+new string('d',32):p.AuthorityId,role=relay?"relay":"local",cloudEndpoint=p.CloudEndpoint,privateEndpoint=p.PrivateEndpoint,backendReady=true,cloudReplicaReady=Replica});}
  var response=new HttpResponseMessage(HttpStatusCode.OK){Content=new StringContent(body,Encoding.UTF8,"application/json")};response.Headers.Add("X-School-Authority435",p.AuthorityId);return Task.FromResult(response);
 }
}
namespace SchoolManagement.Mobile
{
 internal static class SchoolStorage{internal static string AppDataDirectory{get;}=Path.Combine(Path.GetTempPath(),"SchoolInternet461-"+Guid.NewGuid().ToString("N"));}
 internal static class HybridLanDiscovery437{internal static int Calls;internal static Task<IReadOnlyList<Uri>> FindAsync(HybridProfile435 p,CancellationToken ct){Calls++;throw new Exception("Unexpected LAN discovery");}}
}
