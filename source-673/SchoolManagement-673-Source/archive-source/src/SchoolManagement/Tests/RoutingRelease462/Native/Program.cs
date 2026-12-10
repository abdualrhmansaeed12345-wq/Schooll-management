using System.Net;
using System.Net.NetworkInformation;
using System.Net.Security;
using System.Net.Sockets;
using System.Reflection;
using System.Security.Authentication;
using System.Security.Cryptography;
using System.Security.Cryptography.X509Certificates;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using SchoolManagement.Mobile;

var checks=new List<string>();
void Check(bool value,string label){if(!value)throw new Exception(label);checks.Add(label);Console.WriteLine("PASS "+label);}
void Reject(Action action,string label){try{action();}catch(Exception e)when(e is InvalidDataException or InvalidOperationException){Check(true,label);return;}throw new Exception("Expected refusal: "+label);}
async Task RejectAsync(Func<Task> action,string label){try{await action();}catch(Exception e)when(e is HttpRequestException or AuthenticationException or IOException or OperationCanceledException or InvalidOperationException){Check(true,label);return;}throw new Exception("Expected refusal: "+label);}
string Encode(string json)=>"SCH1."+Convert.ToBase64String(Encoding.UTF8.GetBytes(json)).TrimEnd('=').Replace('+','-').Replace('/','_');
string Card(HybridProfile435 p)=>Encode(JsonSerializer.Serialize(new{v=1,e=p.LocalEndpoint,s=p.SchoolId,n="Synthetic QA",u="",h=p}));
object State(HybridProfile435? p=null,bool logged=false,bool manager=false,bool linked=false,bool pending=false,bool records=false)=>new{school=p?.SchoolId??"",endpoint=p?.LocalEndpoint??"",logged,manager,linked,pending,records,locked=false,demo=false,actorKey=logged?"synthetic-local-owner":""};
bool Ok(JsonElement x)=>x.TryGetProperty("ok",out var ok)&&ok.ValueKind==JsonValueKind.True;
string Prop(JsonElement x,string name)=>x.TryGetProperty(name,out var q)?q.GetString()??"":"";
var publicCode=JsonNode.Parse(File.ReadAllText(args[0]))!["code"]!.GetValue<string>();
var fixtureProfile=SchoolLoginCard462.Parse(publicCode);
Check(fixtureProfile.SchoolId=="SCH-QACODEBBB"&&fixtureProfile.PrivateEndpoint=="https://100.72.1.2:7443/api/sync","SchoolSetup formatter round-trips through native SCH1 parser");
Check(SchoolLoginCard462.Parse(Card(fixtureProfile))==fixtureProfile,"blank username retains all exact public routing fields");
var raw=Encoding.UTF8.GetString(Convert.FromBase64String(publicCode[5..].Replace('-','+').Replace('_','/')+new string('=',(4-publicCode[5..].Length%4)%4)));
foreach(var mutation in new Action<JsonObject>[] {
 d=>d["v"]="1",d=>d["v"]=2,d=>d["s"]="SCH-OTHERSAA",d=>d["e"]="https://192.168.90.2:7443/api/sync",
 d=>d["password"]="not-public",d=>d["h"]!["serverSecret"]="not-public",d=>d["h"]!["cloudEndpoint"]=null,
 d=>d["h"]!["schoolId"]=null,d=>d["h"]!["version"]="1",d=>d["h"]!["privateEndpoint"]=false
}) {var json=JsonNode.Parse(raw)!.AsObject();mutation(json);Reject(()=>SchoolLoginCard462.Parse(Encode(json.ToJsonString())),"malformed, secret-bearing or inconsistent descriptor "+(checks.Count+1)+" refused");}
Reject(()=>SchoolLoginCard462.Parse(Encode(raw[..^1]+",\"v\":1}")),"duplicate descriptor properties refused");
Reject(()=>SchoolLoginCard462.Parse("SCH1.!"),"invalid base64url refused");
Reject(()=>SchoolLoginCard462.Parse("SCH1."+new string('a',6000)),"oversized code refused");
Reject(()=>SchoolLoginCard462.AssertBinding(fixtureProfile,fixtureProfile with{CertificateSha256=new string('e',64)},fixtureProfile.SchoolId,fixtureProfile.LocalEndpoint,false,false),"stored certificate cannot be replaced");
Reject(()=>SchoolLoginCard462.AssertBinding(fixtureProfile,fixtureProfile with{AuthorityId="LAN435-"+new string('e',32)},fixtureProfile.SchoolId,fixtureProfile.LocalEndpoint,false,false),"stored authority cannot be replaced");
Reject(()=>SchoolLoginCard462.AssertBinding(fixtureProfile,null,"SCH-OTHERAAA",fixtureProfile.LocalEndpoint,true,false),"protected school and offline queue cannot be redirected");
Reject(()=>SchoolLoginCard462.AssertBinding(fixtureProfile,null,fixtureProfile.SchoolId,"https://192.168.88.3:7443/api/sync",true,true),"linked logical endpoint remains stable");
object Clients(HybridProfile435 p)=>typeof(HybridHttpTransport435).GetMethod("Get",BindingFlags.NonPublic|BindingFlags.Static)!.Invoke(null,new object[]{p})!;
void Set(object pair,string key,object value)=>pair.GetType().GetField(key,BindingFlags.Instance|BindingFlags.NonPublic)!.SetValue(pair,value);
(HybridProfile435 P,object Pair,Boundary Local,Boundary Vpn,Boundary Cloud) Routes(string id){
 var p=fixtureProfile with{SchoolId=id,CloudEndpoint=""};var pair=Clients(p);var local=new Boundary(p,false);var vpn=new Boundary(p,false);var cloud=new Boundary(p,true);
 Set(pair,"Local",new HttpClient(local));Set(pair,"Private",new HttpClient(vpn));Set(pair,"Cloud",new HttpClient(cloud));return(p,pair,local,vpn,cloud);
}
var a=Routes("SCH-LANAAAAA");var page=new MainPage();
var entered=await page.Invoke(new{action="login-card",card=Card(a.P)},State());
Check(Ok(entered)&&Prop(entered,"route")=="local"&&page.Dialogs==0,"fresh native login accepts public code after pinned LAN identity with no extra approval");
Check(a.Local.Identities==1&&a.Vpn.Attempts==0&&a.Local.Posts==0,"LAN is preferred and initial trust sends no account credentials or POST");
Check(HybridProfileStore435.Read(a.P.SchoolId)==a.P&&SchoolApprovedAlias459.Matches(a.P),"verified public trust and explicit VPN alias persist exactly");
Check(!HybridInternetPolicy461.Enabled(a.P),"fresh generic installation defaults to automatic LAN/VPN");
using(var body=new StringContent("synthetic-login"))using(var response=await HybridHttpTransport435.SendAsync(a.P,body,default))Check(response.IsSuccessStatusCode&&a.Local.Identities==1&&a.Local.Posts==1,"following login reuses verified route without repeating LAN probe");
var vpnCase=Routes("SCH-VPNAAAAA");vpnCase.Local.NetworkFailure=true;
var vpnResult=await new MainPage().Invoke(new{action="login-card",card=Card(vpnCase.P)},State());
Check(Ok(vpnResult)&&Prop(vpnResult,"route")=="private"&&vpnCase.Vpn.Identities==1,"fresh remote device uses only code-authorized pinned VPN after LAN outage");
var aliases=Routes("SCH-ALIASAAA");aliases.Local.NetworkFailure=true;aliases.Vpn.OmitAlias=true;
var aliasesResult=await new MainPage().Invoke(new{action="login-card",card=Card(aliases.P)},State());
Check(Ok(aliasesResult)&&SchoolApprovedAlias459.Matches(aliases.P),"existing bridge with blank VPN advertisement uses supplied and proved alias");
var collision=Routes("SCH-COLLISAA");collision.Local.TrustFailure=true;var discoveryBefore=HybridLanDiscovery437.Calls;
var collisionResult=await new MainPage().Invoke(new{action="login-card",card=Card(collision.P)},State());
Check(Ok(collisionResult)&&Prop(collisionResult,"route")=="private"&&collision.Local.Posts==0&&collision.Vpn.Posts==0,"unrelated LAN certificate receives no credentials while correct pinned VPN permits login");
Check(HybridLanDiscovery437.Calls==discoveryBefore&&collision.Cloud.Attempts==0,"LAN trust failure tries no discovered endpoint or relay");
Set(collision.Pair,"LocalVerifiedUntil",0L);
Check(await HybridHttpTransport435.VerifyAsync(collision.P,default)=="private","normal sync survives colliding LAN IP after route cache expiry");
var wrongSchool=Routes("SCH-IDSAAAAA");wrongSchool.Local.WrongSchool=true;
Check(await HybridHttpTransport435.VerifyLoginCard462Async(wrongSchool.P,default)=="private"&&wrongSchool.Local.Posts==0,"local school identity collision only falls through to correctly identified VPN");
var badPin=Routes("SCH-BADPINAA");badPin.Local.NetworkFailure=true;badPin.Vpn.TrustFailure=true;
var badPinResult=await new MainPage().Invoke(new{action="login-card",card=Card(badPin.P)},State());
Check(!Ok(badPinResult)&&HybridProfileStore435.Read(badPin.P.SchoolId)==null&&badPin.Vpn.Posts==0,"VPN certificate rejection saves no trust and sends no password");
var badAuthority=Routes("SCH-BADAUTHH");badAuthority.Local.NetworkFailure=true;badAuthority.Vpn.WrongAuthority=true;
var badAuthorityResult=await new MainPage().Invoke(new{action="login-card",card=Card(badAuthority.P)},State());
Check(!Ok(badAuthorityResult)&&HybridProfileStore435.Read(badAuthority.P.SchoolId)==null,"VPN authority mismatch cannot establish trust");
var bothBad=Routes("SCH-BOTHBADD");bothBad.Local.TrustFailure=true;bothBad.Vpn.TrustFailure=true;
await RejectAsync(()=>HybridHttpTransport435.VerifyLoginCard462Async(bothBad.P,default),"local and VPN wrong pins fail without relay fallback");
var relayOnly=fixtureProfile with{SchoolId="SCH-RELAYAAA",PrivateEndpoint=null,CloudEndpoint="https://relay.fixture.invalid/hybrid435/SCH-RELAYAAA/api/sync"};
var relayPair=Clients(relayOnly);var dead=new Boundary(relayOnly,false){NetworkFailure=true};var relay=new Boundary(relayOnly,true);Set(relayPair,"Local",new HttpClient(dead));Set(relayPair,"Cloud",new HttpClient(relay));
Check(await HybridHttpTransport435.VerifyLoginCard462Async(relayOnly,default)=="relay","explicit school card can establish first HTTPS route after LAN outage");
Check(relay.Identities==1&&relay.Posts==0&&dead.Posts==0,"first HTTPS proof contains no credentials or business POST");
using(var body=new StringContent("synthetic-https-login"))using(var response=await HybridHttpTransport435.SendAsync(relayOnly,body,default))Check(response.IsSuccessStatusCode&&relay.Posts==1,"HTTPS login uses the exact proven relay");
relay.DropPost=true;var relayPosts=relay.Posts;
await RejectAsync(async()=>{using var body=new StringContent("synthetic-https-once");using var response=await HybridHttpTransport435.SendAsync(relayOnly,body,default);},"lost HTTPS reply stays uncertain for original outbox");
Check(relay.Posts==relayPosts+1&&dead.Posts==0,"lost HTTPS POST is never replayed on LAN");
foreach(var failure in new[]{"identity","authority","certificate"}) {
 var id=failure=="identity"?"SCH-HTTPSIDAA":failure=="authority"?"SCH-HTTPSAUTA":"SCH-HTTPSCERT";
 var p=relayOnly with{SchoolId=id,CloudEndpoint="https://mine.fixture.invalid/hybrid435/"+id+"/api/sync"};
 var pair=Clients(p);var off=new Boundary(p,false){NetworkFailure=true};var bad=new Boundary(p,true){WrongSchool=failure=="identity",WrongAuthority=failure=="authority",TrustFailure=failure=="certificate"};
 Set(pair,"Local",new HttpClient(off));Set(pair,"Cloud",new HttpClient(bad));
 var result=await new MainPage().Invoke(new{action="login-card",card=Card(p)},State());
 Check(!Ok(result)&&bad.Posts==0&&HybridProfileStore435.Read(id)==null,"HTTPS "+failure+" mismatch cannot persist trust or submit credentials");
}
var forbiddenParent=await new MainPage().Invoke(new{action="parent-login-card488",card=Card(relayOnly)},State());
if(OperatingSystem.IsWindows())Check(!Ok(forbiddenParent),"Windows native host rejects cross-school parent-card action");
var stale=Routes("SCH-STALEAAA");var stalePage=new MainPage{ChangedState=JsonSerializer.Serialize(State(stale.P))};
var staleResult=await stalePage.Invoke(new{action="login-card",card=Card(stale.P)},State());
Check(!Ok(staleResult)&&HybridProfileStore435.Read(stale.P.SchoolId)==null,"state change during real native proof prevents trust persistence");
var guard=Routes("SCH-GUARDAAA");var wrongContext=fixtureProfile with{SchoolId="SCH-OTHERAAA"};
var guardResult=await new MainPage().Invoke(new{action="login-card",card=Card(guard.P)},State(wrongContext,pending:true));
Check(!Ok(guardResult)&&guard.Local.Attempts==0&&guard.Vpn.Attempts==0,"native pending-school guard rejects before network");
var admin=Routes("SCH-ADMINAAA");var adminPage=new MainPage();
var adminResult=await adminPage.Invoke(new{action="pair-card",card=Card(admin.P)},State(admin.P,logged:true,manager:true));
Check(Ok(adminResult)&&adminPage.Dialogs==0&&admin.Local.Posts==0,"local manager prepares code before registration without server-account login or approval dialog");
var nonAdmin=Routes("SCH-NONADMIN");
var nonAdminResult=await new MainPage().Invoke(new{action="pair-card",card=Card(nonAdmin.P)},State(nonAdmin.P,logged:true));
Check(!Ok(nonAdminResult)&&nonAdmin.Local.Attempts==0,"native administrative action independently requires manager");
var extraField=await new MainPage().Invoke(new{action="login-card",card=Card(nonAdmin.P),password="synthetic-never-send"},State());
Check(!Ok(extraField)&&nonAdmin.Local.Attempts==0,"native action rejects credential fields rather than forwarding");
a.Local.NetworkFailure=true;a.Vpn.NetworkFailure=true;var attemptsBefore=a.Local.Attempts;
var shortResult=await new MainPage().Invoke(new{action="login-profile",schoolId=a.P.SchoolId},State(a.P));
Check(Ok(shortResult)&&shortResult.GetProperty("profile").GetProperty("schoolId").GetString()==a.P.SchoolId&&a.Local.Attempts==attemptsBefore,"trusted short code reopens profile without Internet");
// Isolate the new publisher HTTP boundary; this legacy regression must never call a real directory.
var directoryClient449=(HttpClient)typeof(SchoolDirectory449).GetField("Client",BindingFlags.NonPublic|BindingFlags.Static)!.GetValue(null)!;
var directoryHandler449=typeof(HttpMessageInvoker).GetField("_handler",BindingFlags.NonPublic|BindingFlags.Instance)!;
var savedDirectoryHandler449=directoryHandler449.GetValue(directoryClient449);
directoryHandler449.SetValue(directoryClient449,new MissingDirectory449());
var unknown=await new MainPage().Invoke(new{action="login-profile",schoolId="SCH-UNKNOWNN"},State());
directoryHandler449.SetValue(directoryClient449,savedDirectoryHandler449);
Check(Ok(unknown)&&unknown.GetProperty("ready").ValueKind==JsonValueKind.False&&unknown.GetProperty("directoryLookup").ValueKind==JsonValueKind.True,"unknown short code preserves approved directory without UDP trust");
vpnCase.Vpn.DropPost=true;var postsBefore=vpnCase.Vpn.Posts;
await RejectAsync(async()=>{using var body=new StringContent("synthetic-write-once");using var response=await HybridHttpTransport435.SendAsync(vpnCase.P,body,default);},"lost VPN POST reply is uncertain for original outbox");
Check(vpnCase.Vpn.Posts==postsBefore+1&&vpnCase.Local.Posts==0&&vpnCase.Cloud.Posts==0,"no POST replay on another route after response loss");
using(var cancelled=new CancellationTokenSource()){cancelled.Cancel();var n=guard.Local.Attempts;await RejectAsync(()=>HybridHttpTransport435.VerifyLoginCard462Async(guard.P,cancelled.Token),"cancelled code proof aborts before HTTP");Check(guard.Local.Attempts==n,"cancellation leaves network untouched");}
var address=NetworkInterface.GetAllNetworkInterfaces().Where(n=>n.OperationalStatus==OperationalStatus.Up).SelectMany(n=>n.GetIPProperties().UnicastAddresses).Select(n=>n.Address).FirstOrDefault(x=>HybridProfile435.PrivateV4(x.ToString()))??throw new Exception("Private IPv4 required for actual TLS");
using var rsa=RSA.Create(2048);
using var generated=new CertificateRequest("CN=Synthetic SCH1 QA only",rsa,HashAlgorithmName.SHA256,RSASignaturePadding.Pkcs1).CreateSelfSigned(DateTimeOffset.UtcNow.AddMinutes(-5),DateTimeOffset.UtcNow.AddHours(1));
using var certificate=X509CertificateLoader.LoadPkcs12(generated.Export(X509ContentType.Pfx),null,X509KeyStorageFlags.Exportable);
await using var tls=new TlsPrimary(address,certificate,fixtureProfile with{SchoolId="SCH-TLSAAAAA",PrivateEndpoint=null,CloudEndpoint="",CertificateSha256=certificate.GetCertHashString(HashAlgorithmName.SHA256).ToLowerInvariant()});
var tampered=tls.Profile with{SchoolId="SCH-TLSBADAA",CertificateSha256=new string('f',64)};
var tamperedResult=await new MainPage().Invoke(new{action="login-card",card=Card(tampered)},State());
Check(!Ok(tamperedResult)&&tls.Identities==0&&tls.Posts==0&&HybridProfileStore435.Read(tampered.SchoolId)==null,"actual TLS rejects modified pin before HTTP or trust write");
var tlsResult=await new MainPage().Invoke(new{action="login-card",card=Card(tls.Profile)},State());
Check(Ok(tlsResult)&&tls.Identities==1&&tls.Posts==0,"actual native first login proves exact SHA-256 self-signed primary");
tls.WrongAuthority=true;var badTls=tls.Profile with{SchoolId="SCH-TLSIDAAA"};
var tlsBad=await new MainPage().Invoke(new{action="login-card",card=Card(badTls)},State());
Check(!Ok(tlsBad)&&tls.Posts==0&&HybridProfileStore435.Read(badTls.SchoolId)==null,"actual TLS with mismatching authority cannot persist school trust");
Console.WriteLine(JsonSerializer.Serialize(new{passed=checks.Count,checks,actualNativeMainPageHandler=true,actualPinnedTls=true,routeFailureBoundariesSimulated=true,physicalVpnMoveTested=false,physicalPhoneTested=false,productionDataTouched=false}));

sealed class Boundary(HybridProfile435 profile,bool relay):HttpMessageHandler {
 internal int Attempts,Identities,Posts;internal bool NetworkFailure,TrustFailure,WrongAuthority,WrongSchool,OmitAlias,DropPost;
 protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request,CancellationToken ct){
  ct.ThrowIfCancellationRequested();Attempts++;if(TrustFailure)throw new AuthenticationException("Synthetic wrong pin");if(NetworkFailure)throw new HttpRequestException("Synthetic unreachable");string body;
  if(request.Method==HttpMethod.Post){Posts++;if(DropPost)throw new HttpRequestException("Synthetic lost POST response");body="{\"ok\":true}";}
  else{Identities++;body=JsonSerializer.Serialize(new{ok=true,hybridProtocol=435,schoolId=WrongSchool?"SCH-UNRELATED":profile.SchoolId,authorityId=WrongAuthority?"LAN435-"+new string('d',32):profile.AuthorityId,role=relay?"relay":"local",cloudEndpoint=profile.CloudEndpoint,privateEndpoint=OmitAlias?"":profile.PrivateEndpoint,backendReady=true,cloudReplicaReady=false});}
  var result=new HttpResponseMessage(HttpStatusCode.OK){Content=new StringContent(body,Encoding.UTF8,"application/json")};result.Headers.Add("X-School-Authority435",profile.AuthorityId);return Task.FromResult(result);
 }
}
sealed class TlsPrimary:IAsyncDisposable {
 readonly TcpListener listener;readonly CancellationTokenSource stopping=new();readonly Task serving;readonly X509Certificate2 certificate;
 internal HybridProfile435 Profile{get;}internal int Identities,Posts;internal bool WrongAuthority;
 internal TlsPrimary(IPAddress address,X509Certificate2 certificate,HybridProfile435 p){this.certificate=certificate;listener=new TcpListener(address,0);listener.Start();Profile=p with{LocalEndpoint=$"https://{address}:{((IPEndPoint)listener.LocalEndpoint).Port}/api/sync"};serving=Run();}
 async Task Run(){var active=new List<Task>();try{while(!stopping.IsCancellationRequested)active.Add(Respond(await listener.AcceptTcpClientAsync(stopping.Token)));}catch(OperationCanceledException){}finally{await Task.WhenAll(active);}}
 async Task Respond(TcpClient client){using(client)using(var tls=new SslStream(client.GetStream())){try{
  await tls.AuthenticateAsServerAsync(certificate);using var reader=new StreamReader(tls,Encoding.UTF8,false,4096,true);var request=await reader.ReadLineAsync();if(request==null)return;while((await reader.ReadLineAsync()) is {Length:>0}){}
  if(request.StartsWith("GET "))Interlocked.Increment(ref Identities);else Interlocked.Increment(ref Posts);
  var bytes=JsonSerializer.SerializeToUtf8Bytes(new{ok=true,hybridProtocol=435,schoolId=Profile.SchoolId,authorityId=WrongAuthority?"LAN435-"+new string('c',32):Profile.AuthorityId,role="local",backendReady=true,cloudReplicaReady=false,cloudEndpoint=""});
  var headers=Encoding.ASCII.GetBytes($"HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nContent-Length: {bytes.Length}\r\nConnection: close\r\nX-School-Authority435: {Profile.AuthorityId}\r\n\r\n");await tls.WriteAsync(headers);await tls.WriteAsync(bytes);await tls.FlushAsync();
 }catch(Exception e)when(e is IOException or AuthenticationException){Console.Error.WriteLine("Synthetic TLS ended: "+e.GetType().Name);}}}
 public async ValueTask DisposeAsync(){stopping.Cancel();listener.Stop();await serving;stopping.Dispose();}
}
