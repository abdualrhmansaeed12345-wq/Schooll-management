using System.Net;
using System.Reflection;
using System.Security.Authentication;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using SchoolManagement.Mobile;

if(args.Length!=2)throw new ArgumentException("prior-signed-synthetic-fixture-directory result-path");
var fixtureDir=Path.GetFullPath(args[0]);var resultPath=Path.GetFullPath(args[1]);
if(File.Exists(resultPath))throw new IOException("Preserve prior result");
using var requests=JsonDocument.Parse(File.ReadAllText(Path.Combine(fixtureDir,"NATIVE_SIGN_REQUEST449.json")));
using var attestations=JsonDocument.Parse(File.ReadAllText(Path.Combine(fixtureDir,"NATIVE_ATTESTATIONS449.json")));
var fixtures=requests.RootElement.GetProperty("fixtures").EnumerateArray().ToDictionary(x=>x.GetProperty("name").GetString()!,x=>JsonSerializer.Deserialize<HybridProfile435>(x.GetProperty("profile").GetRawText())!);
var proofs=attestations.RootElement.GetProperty("fixtures").EnumerateArray().ToDictionary(x=>x.GetProperty("name").GetString()!,x=>x.GetProperty("attestation").GetString()!);
var published=fixtures["VPNAAAAA"];var original=published with{PrivateEndpoint=null};
var proof=SchoolRouteAttestation449.Verify(proofs["VPNAAAAA"],published.SchoolId);
var checks=new List<string>();
void Check(bool yes,string name){if(!yes)throw new Exception(name);checks.Add(name);Console.WriteLine("PASS "+name);}
async Task Refuse(Func<Task> action,string name){try{await action();}catch(Exception e)when(e is HttpRequestException or InvalidDataException or AuthenticationException or HybridConnectionProblem436 or OperationCanceledException){Check(true,name);return;}throw new Exception("Expected refusal "+name);}
void Clear(Type type,string field){var obj=type.GetField(field,BindingFlags.NonPublic|BindingFlags.Static)!.GetValue(null)!;obj.GetType().GetMethod("Clear")!.Invoke(obj,null);}
object Pair(HybridProfile435 p)=>typeof(HybridHttpTransport435).GetMethod("Get",BindingFlags.NonPublic|BindingFlags.Static)!.Invoke(null,new object[]{p})!;
void Replace(HybridProfile435 p,string field,HttpMessageHandler handler)=>Pair(p).GetType().GetField(field,BindingFlags.NonPublic|BindingFlags.Instance)!.SetValue(Pair(p),new HttpClient(handler));
var directory=new Directory450(published,proofs["VPNAAAAA"],proof.Revision);
var dc=(HttpClient)typeof(SchoolDirectory449).GetField("Client",BindingFlags.NonPublic|BindingFlags.Static)!.GetValue(null)!;
typeof(HttpMessageInvoker).GetField("_handler",BindingFlags.NonPublic|BindingFlags.Instance)!.SetValue(dc,directory);
Primary450 oldLocal=null!,newLocal=null!,vpn=null!;
void Reset(HybridProfile435? old=null)
{
 Clear(typeof(HybridHttpTransport435),"Pool");Clear(typeof(SchoolDirectory449),"Cache");Clear(typeof(SchoolRouteRefresh450),"Cache");
 directory.Count=0;directory.Mode="good";directory.SecretSeen=false;directory.Delay=0;
 oldLocal=new Primary450(old??original){Unavailable=true};newLocal=new Primary450(published){Unavailable=true};vpn=new Primary450(published);
 Replace(old??original,"Local",oldLocal);Replace(published,"Local",newLocal);Replace(published,"Private",vpn);
}
StringContent Body()=>new("{\"action\":\"sync_push\",\"schoolId\":\""+original.SchoolId+"\",\"username\":\"synthetic-owner\",\"password\":\"synthetic-secret-never-directory\",\"operations\":[{\"id\":\"OP-SYNTHETIC450\"}]}",Encoding.UTF8,"application/json");
object State(HybridProfile435 p)=>new{school=p.SchoolId,endpoint=p.LocalEndpoint,logged=false,manager=false,pending=true,linked=true,locked=true,records=false,demo=false,actorKey=""};
bool Ok(JsonElement value)=>value.TryGetProperty("ok",out var v)&&v.ValueKind==JsonValueKind.True;
try
{
 Reset();using(var content=Body())await Refuse(async()=>{using var response=await HybridHttpTransport435.SendAsync(original,content,default);},"old saved LAN-only transport cannot find later VPN route");
 Check(vpn.Posts==0&&directory.Count==0,"baseline failure sent no business request");
 using(var content=Body())using(var response=await SchoolRouteRefresh450.SendAsync(original,content,default))
 Check(response.IsSuccessStatusCode&&vpn.Posts==1,"new signed same-school VPN route sends one successful POST");
 Check(directory.Count==1&&!directory.SecretSeen&&oldLocal.Posts==0&&newLocal.Posts==0,"directory lookup receives school code only; no credential POST to failed LAN");
 Check(original.PrivateEndpoint==null,"logical saved profile and Outbox endpoint remain unchanged");
 var oldGets=oldLocal.Gets;for(var i=0;i<5;i++)using(var content=Body())using(var response=await SchoolRouteRefresh450.SendAsync(original,content,default))Check(response.IsSuccessStatusCode,"cached route POST "+i);
 Check(oldLocal.Gets==oldGets&&directory.Count==1,"successful verified route avoids repeated old-LAN waits and publisher requests");
 var manual=published with{PrivateEndpoint="https://100.72.12.5:7443/api/sync"};var manualServer=new Primary450(manual);Replace(manual,"Local",manualServer);
 var manualResult=await SchoolRouteRefresh450.PrepareAsync(manual,default);
 Check(manualResult==manual&&manualServer.Gets==1&&directory.Count==1,"new explicit trusted route is checked itself instead of older cached route");
 SchoolRouteRefresh450.AssertFreshForSave(original,published);Check(true,"cached signed route is reverified immediately before durable save");
 await Refuse(()=>{SchoolRouteRefresh450.AssertFreshForSave(original,manual);return Task.CompletedTask;},"different route cannot reuse another cached proof for durable save");
 Reset();directory.Delay=40;
 await Task.WhenAll(Enumerable.Range(0,8).Select(async _=>{using var content=Body();using var response=await SchoolRouteRefresh450.SendAsync(original,content,default);if(!response.IsSuccessStatusCode)throw new Exception("Concurrent POST");}));
 Check(directory.Count==1&&vpn.Posts==8,"concurrent requests share one route refresh, each business POST exactly once");

 Reset();using(var c=Body())using(var response=await SchoolRouteRefresh450.SendAsync(original,c,default)){}
 vpn.FailPost=true;var sent=vpn.Posts;var looked=directory.Count;
 using(var c=Body())await Refuse(async()=>{using var response=await SchoolRouteRefresh450.SendAsync(original,c,default);},"lost business ACK propagates to original Outbox");
 Check(vpn.Posts==sent+1&&directory.Count==looked,"failed POST is never replayed or followed by a route-change POST");
 Reset();vpn.OmitAlias=true;using(var c=Body())await Refuse(async()=>{using var response=await SchoolRouteRefresh450.SendAsync(original,c,default);},"updated route requires current primary to advertise VPN alias");
 Check(vpn.Posts==0,"unadvertised VPN alias receives no password or business operation");

 foreach(var kind in new[]{"authority","pin","endpoint"})
 {
  var old=kind switch{"authority"=>original with{AuthorityId="LAN435-"+new string('e',32)},"pin"=>original with{CertificateSha256=new string('d',64)},_=>original with{LocalEndpoint="https://10.254.245.20:64449/api/sync"}};
  Reset(old);using var c=Body();await Refuse(async()=>{using var response=await SchoolRouteRefresh450.SendAsync(old,c,default);},"publisher cannot replace saved "+kind);
  Check(vpn.Gets==0&&vpn.Posts==0,"changed "+kind+" rejected before candidate server contact");
 }
 Reset();directory.Mode="tampered";using(var c=Body())await Refuse(async()=>{using var response=await SchoolRouteRefresh450.SendAsync(original,c,default);},"tampered publisher proof fails closed");Check(vpn.Posts==0,"tampered proof sends no business request");
 Reset();directory.Mode="missing";using(var c=Body())await Refuse(async()=>{using var response=await SchoolRouteRefresh450.SendAsync(original,c,default);},"unpublished legacy route preserves original network failure");
 var count=directory.Count;using(var c=Body())await Refuse(async()=>{using var response=await SchoolRouteRefresh450.SendAsync(original,c,default);},"repeat missing-route request remains a failure");
 Check(directory.Count==count&&vpn.Posts==0,"failed public lookup is bounded and never fabricates success");
 Reset();using(var cancel=new CancellationTokenSource()){cancel.Cancel();using var c=Body();await Refuse(async()=>{using var response=await SchoolRouteRefresh450.SendAsync(original,c,cancel.Token);},"cancellation stops before discovery");}
 Check(directory.Count==0&&oldLocal.Gets==0&&vpn.Posts==0,"cancelled request performs no networking");
 Reset();oldLocal.Unavailable=false;
 using(var c=Body())using(var response=await SchoolRouteRefresh450.SendAsync(original,c,default))Check(response.IsSuccessStatusCode,"working saved LAN still sends normally");
 Check(directory.Count==0&&vpn.Posts==0&&oldLocal.Posts==1,"working original route never depends on internet directory");

 Reset();HybridProfileStore435.Save(original);
 var saved=await new MainPage().Invoke(new{action="login-profile",schoolId=original.SchoolId},State(original));
 Check(Ok(saved)&&directory.Count==0&&oldLocal.Gets==0,"cached login opens with no online preflight");
 using(var c=Body())using(var response=await SyncHttpTransport.PostAsync(new Uri(original.LocalEndpoint),c,new SyncTlsDiagnostics()))
 Check(response.IsSuccessStatusCode&&vpn.Posts==1,"actual SyncHttpTransport pipeline learns new VPN before sending");
 Check(HybridProfileStore435.Read(original.SchoolId)==original,"background request does not rewrite workspace profile");
 Reset();HybridProfileStore435.Save(original);
 var checkedLogin=await new MainPage().Invoke(new{action="login-check",schoolId=original.SchoolId},State(original));
 Check(Ok(checkedLogin)&&checkedLogin.GetProperty("remoteConfigured").GetBoolean(),"actual explicit login-check reports refreshed remote route");
 Check(HybridProfileStore435.Read(original.SchoolId)==published&&vpn.Posts==1,"explicit check persists same-school route after identity and registration proof");
 _=await SchoolRouteRefresh450.PrepareAsync(published,default);
 var cache=typeof(SchoolRouteRefresh450).GetField("Cache",BindingFlags.NonPublic|BindingFlags.Static)!.GetValue(null)!;
 Check((int)cache.GetType().GetProperty("Count")!.GetValue(cache)! == 1&&directory.Count==1,"persisted refreshed profile retains one stable authority cache and its revision history");
 Reset();HybridProfileStore435.Save(original);
 var stale=new MainPage{ChangedState=JsonSerializer.Serialize(State(original))+" "};
 var staleResult=await stale.Invoke(new{action="login-check",schoolId=original.SchoolId},State(original));
 Check(!Ok(staleResult)&&HybridProfileStore435.Read(original.SchoolId)==original&&vpn.Posts==0,"workspace change during refresh prevents profile save and registration POST");
 Reset();
 var signedLookup=new SchoolDirectory449.Lookup(published,"SCHOOL_ROUTE_RESOLVED","fixture",proofs["VPNAAAAA"]);
 await Refuse(()=>{_ = SchoolRouteRefresh450.ValidateCandidate(original,signedLookup,proof.Revision+1,"",out _);return Task.CompletedTask;},"older signed revision cannot replace newer verified route");
 await Refuse(()=>{_ = SchoolRouteRefresh450.ValidateCandidate(original,signedLookup,proof.Revision,new string('e',64),out _);return Task.CompletedTask;},"same revision cannot change canonical profile");
 var output=new{ok=true,checks=checks.Count,tests=checks,sourceBehavior="actual SyncHttpTransport/MainPage/route refresh and signature verifier",networkBoundary="isolated in-memory HTTP handlers; no real service/UDP requests",actualPhysicalPhone=false,productionTouched=false,signedFixtureKey="actual compiled publisher public key; existing synthetic attestations only",resultUtc=DateTimeOffset.UtcNow};
 Directory.CreateDirectory(Path.GetDirectoryName(resultPath)!);File.WriteAllText(resultPath,JsonSerializer.Serialize(output,new JsonSerializerOptions{WriteIndented=true}));Console.WriteLine(JsonSerializer.Serialize(new{ok=true,checks=checks.Count,resultPath}));
}
catch(Exception e){Console.Error.WriteLine(e);var fail=resultPath+".failed";File.WriteAllText(fail,JsonSerializer.Serialize(new{ok=false,tests=checks,error=e.ToString(),productionTouched=false}));Environment.ExitCode=1;}

internal sealed class Directory450(HybridProfile435 profile,string attestation,long revision):HttpMessageHandler
{
 internal int Count,Delay;internal bool SecretSeen;internal string Mode="good";
 protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request,CancellationToken ct)
 {
  Count++;if(request.Method!=HttpMethod.Post||request.RequestUri?.AbsoluteUri!=SchoolDirectory449.ResolveEndpoint)throw new Exception("Directory destination");
  var body=await request.Content!.ReadAsStringAsync(ct);using var q=JsonDocument.Parse(body);
  SecretSeen|=q.RootElement.EnumerateObject().Count()!=1||!q.RootElement.TryGetProperty("schoolId",out _);if(Delay>0)await Task.Delay(Delay,ct);
  if(Mode=="missing")return new(HttpStatusCode.NotFound){Content=new StringContent("{\"ok\":false,\"code\":\"SCHOOL_ROUTE_NOT_FOUND\",\"message\":\"synthetic missing\",\"httpStatus\":404}",Encoding.UTF8,"application/json")};
  var proof=Mode=="tampered"?attestation[..^8]+"AAAAAAAA":attestation;
  return new(HttpStatusCode.OK){Content=new StringContent(JsonSerializer.Serialize(new{ok=true,protocol=1,schoolId=profile.SchoolId,revision,profile,attestation=proof}),Encoding.UTF8,"application/json")};
 }
}
internal sealed class Primary450(HybridProfile435 profile):HttpMessageHandler
{
 internal bool Unavailable,FailPost,OmitAlias;internal int Gets,Posts;
 protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request,CancellationToken ct)
 {
  ct.ThrowIfCancellationRequested();
  if(request.Method==HttpMethod.Get){Gets++;if(Unavailable)throw new HttpRequestException("Synthetic primary unreachable");return new(HttpStatusCode.OK){Content=new StringContent(JsonSerializer.Serialize(new{ok=true,hybridProtocol=435,schoolId=profile.SchoolId,authorityId=profile.AuthorityId,role="local",backendReady=true,cloudReplicaReady=false,cloudEndpoint=profile.CloudEndpoint,privateEndpoint=OmitAlias?"":profile.PrivateEndpoint??""}),Encoding.UTF8,"application/json")};}
  Posts++;if(FailPost)throw new HttpRequestException("Synthetic ACK lost after business request");
  var payload=await request.Content!.ReadAsStringAsync(ct);
  var result=new HttpResponseMessage(HttpStatusCode.OK){Content=new StringContent(JsonSerializer.Serialize(new{ok=true,schoolId=profile.SchoolId,accepted=true}),Encoding.UTF8,"application/json")};
  result.Headers.TryAddWithoutValidation("X-School-Authority435",profile.AuthorityId);return result;
 }
}
