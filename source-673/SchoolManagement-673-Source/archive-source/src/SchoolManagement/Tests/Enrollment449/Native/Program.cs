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

Console.OutputEncoding=new UTF8Encoding(false);
if(args.Length!=2)throw new ArgumentException("prepare|verify evidence-directory");
var area=Path.GetFullPath(args[1]);Directory.CreateDirectory(area);
var requestPath=Path.Combine(area,"NATIVE_SIGN_REQUEST449.json");
var proofPath=Path.Combine(area,"NATIVE_ATTESTATIONS449.json");
var certificatePath=Path.Combine(area,"SYNTHETIC_ONLY_CERTIFICATE449.pfx");
var options=new JsonSerializerOptions{WriteIndented=true};
if(args[0]=="prepare")
{
    if(File.Exists(requestPath)||File.Exists(certificatePath))throw new IOException("Preserve previous native fixture; choose a new evidence directory");
    var address=NetworkInterface.GetAllNetworkInterfaces().Where(x=>x.OperationalStatus==OperationalStatus.Up).SelectMany(x=>x.GetIPProperties().UnicastAddresses).Select(x=>x.Address).First(x=>HybridProfile435.PrivateV4(x.ToString()));
    var listener=new TcpListener(address,0);listener.Start();var port=((IPEndPoint)listener.LocalEndpoint).Port;listener.Stop();
    using var rsa=RSA.Create(2048);
    using var generated=new CertificateRequest("CN=Synthetic Enrollment449 TLS only",rsa,HashAlgorithmName.SHA256,RSASignaturePadding.Pkcs1).CreateSelfSigned(DateTimeOffset.UtcNow.AddMinutes(-5),DateTimeOffset.UtcNow.AddHours(12));
    File.WriteAllBytes(certificatePath,generated.Export(X509ContentType.Pfx));
    var pin=generated.GetCertHashString(HashAlgorithmName.SHA256).ToLowerInvariant();
    var names=new[]{"TLSAAAAA","VPNAAAAA","BADPINAA","BADAUTHH","STALEAAA","CACHEAAA","LANAAAAA","SETUPAAA","SETUPBAD","COALAAAA","MISMATCH","WRONGAAA","MALFORMA","EXTRAAAA"};
    var fixtures=names.Select((name,i)=>new Fixture(name,"SCH-QA"+name,1,new HybridProfile435{
        SchoolId="SCH-QA"+name,AuthorityId="LAN435-"+i.ToString("x32"),LocalEndpoint=$"https://{address}:{port}/api/sync",CloudEndpoint="",CertificateSha256=pin,Mode="local-relay",
        PrivateEndpoint=name=="VPNAAAAA"?"https://100.72.12.4:7443/api/sync":null
    })).ToArray();
    fixtures=fixtures.Select(x=>x.name=="BADPINAA"?x with{profile=x.profile with{CertificateSha256=new string('f',64)}}:x).ToArray();
    File.WriteAllText(requestPath,JsonSerializer.Serialize(new{protocol=1,purpose="synthetic-native-tests",fixtures},options));
    Console.WriteLine(JsonSerializer.Serialize(new{ready=true,requestPath,proofPath,fixtures=fixtures.Length,syntheticCertificateOnly=true}));return;
}
if(args[0]!="verify")throw new ArgumentException("Unsupported test mode");
using var requests=JsonDocument.Parse(File.ReadAllText(requestPath));
var fixturesRead=requests.RootElement.GetProperty("fixtures").EnumerateArray().Select(x=>JsonSerializer.Deserialize<Fixture>(x.GetRawText())!).ToDictionary(x=>x.name);
using var attestations=JsonDocument.Parse(File.ReadAllText(proofPath));
var proofs=attestations.RootElement.GetProperty("fixtures").EnumerateArray().ToDictionary(x=>x.GetProperty("name").GetString()!,x=>x.GetProperty("attestation").GetString()!);
var checks=new List<string>();
void Check(bool condition,string label){if(!condition)throw new Exception(label);checks.Add(label);Console.WriteLine("PASS "+label);}
void Refuse(Action action,string label){try{action();}catch(Exception e)when(e is InvalidDataException or InvalidOperationException){Check(true,label);return;}throw new Exception("Expected refusal: "+label);}
object State(HybridProfile435? p=null,bool logged=false,bool manager=false,bool pending=false,bool linked=false)=>new{school=p?.SchoolId??"",endpoint=p?.LocalEndpoint??"",logged,manager,pending,linked,locked=false,records=false,demo=false,actorKey=logged?"synthetic-actor":""};
bool Ok(JsonElement value)=>value.TryGetProperty("ok",out var ok)&&ok.ValueKind==JsonValueKind.True;
string Value(JsonElement value,string key)=>value.TryGetProperty(key,out var field)&&field.ValueKind==JsonValueKind.String?field.GetString()??"":"";
HybridProfile435 P(string name)=>fixturesRead[name].profile;
CryptoChecks449.Run(Check,P("TLSAAAAA"));
foreach(var f in fixturesRead.Values)
{
    var verified=SchoolRouteAttestation449.Verify(proofs[f.name],f.schoolId);
    Check(verified.ProfileHash==SchoolRouteAttestation449.ProfileHash(JsonSerializer.Serialize(f.profile)),"actual publisher signature fixture "+f.name);
}
var rootProof=SchoolRouteAttestation449.Verify(proofs["TLSAAAAA"],P("TLSAAAAA").SchoolId);
Refuse(()=>SchoolRouteAttestation449.Verify(proofs["TLSAAAAA"],P("TLSAAAAA").SchoolId,DateTimeOffset.FromUnixTimeSeconds(rootProof.ExpiresAtUnix+1)),"actual publisher proof expires for new first login");

var directory=new DirectoryBoundary(fixturesRead,proofs);
var client=(HttpClient)typeof(SchoolDirectory449).GetField("Client",BindingFlags.NonPublic|BindingFlags.Static)!.GetValue(null)!;
// Test-only replacement of the HTTP boundary. Production has no endpoint/key switch.
typeof(HttpMessageInvoker).GetField("_handler",BindingFlags.NonPublic|BindingFlags.Instance)!.SetValue(client,directory);
using var certificate=X509CertificateLoader.LoadPkcs12FromFile(certificatePath,null,X509KeyStorageFlags.Exportable);
await using var tls=new PrimaryTls449(certificate,P("TLSAAAAA"));

var fresh=new MainPage();var good=await fresh.Invoke(new{action="login-profile",schoolId=P("TLSAAAAA").SchoolId},State());
Check(Ok(good)&&Value(good,"route")=="local"&&fresh.Dialogs==0,"fresh short code uses actual publisher proof and real pinned TLS without approval");
Check(tls.Identities==1&&tls.Posts==0,"native resolution sends no account credential request");
Check(HybridProfileStore435.Read(P("TLSAAAAA").SchoolId)==P("TLSAAAAA"),"verified exact profile persists after primary proof");
var calls=directory.Count(P("TLSAAAAA").SchoolId);directory.Offline=true;
var cached=await new MainPage().Invoke(new{action="login-profile",schoolId=P("TLSAAAAA").SchoolId},State(P("TLSAAAAA")));
Check(Ok(cached)&&directory.Count(P("TLSAAAAA").SchoolId)==calls,"saved school profile reopens without publisher or internet");directory.Offline=false;

var bad=await new MainPage().Invoke(new{action="login-profile",schoolId=P("BADPINAA").SchoolId},State());
Check(!Ok(bad)&&HybridProfileStore435.Read(P("BADPINAA").SchoolId)==null&&tls.Posts==0,"publisher metadata cannot bypass actual TLS pin rejection");
tls.Profile=P("BADAUTHH");tls.WrongAuthority=true;
var authority=await new MainPage().Invoke(new{action="login-profile",schoolId=P("BADAUTHH").SchoolId},State());
Check(!Ok(authority)&&HybridProfileStore435.Read(P("BADAUTHH").SchoolId)==null,"correct TLS certificate with wrong authority does not save trust");tls.WrongAuthority=false;
tls.Profile=P("STALEAAA");var stale=new MainPage{ChangedState=JsonSerializer.Serialize(State(P("STALEAAA"),pending:true))};
var staleResult=await stale.Invoke(new{action="login-profile",schoolId=P("STALEAAA").SchoolId},State());
Check(!Ok(staleResult)&&HybridProfileStore435.Read(P("STALEAAA").SchoolId)==null,"workspace change during directory lookup prevents trust persistence");
var before=directory.Total;var foreign=await new MainPage().Invoke(new{action="login-profile",schoolId=P("CACHEAAA").SchoolId},State(P("TLSAAAAA"),pending:true));
Check(!Ok(foreign)&&directory.Total==before,"foreign pending workspace rejects before any directory or primary request");
var extra=await new MainPage().Invoke(new{action="login-profile",schoolId=P("EXTRAAAA").SchoolId,password="synthetic-never-forward"},State());
Check(!Ok(extra)&&directory.Count(P("EXTRAAAA").SchoolId)==0,"native lookup refuses credential-bearing bridge payload");

object Clients(HybridProfile435 p)=>typeof(HybridHttpTransport435).GetMethod("Get",BindingFlags.NonPublic|BindingFlags.Static)!.Invoke(null,new object[]{p})!;
void Replace(object pair,string field,HttpMessageHandler handler)=>pair.GetType().GetField(field,BindingFlags.NonPublic|BindingFlags.Instance)!.SetValue(pair,new HttpClient(handler));
var vpnPair=Clients(P("VPNAAAAA"));var dead=new PrimaryBoundary449(P("VPNAAAAA")){Unavailable=true};var vpn=new PrimaryBoundary449(P("VPNAAAAA")){OmitAlias=true};Replace(vpnPair,"Local",dead);Replace(vpnPair,"Private",vpn);
var remote=await new MainPage().Invoke(new{action="login-profile",schoolId=P("VPNAAAAA").SchoolId},State());
Check(Ok(remote)&&Value(remote,"route")=="private"&&vpn.Gets==1&&vpn.Posts==0,"new remote short-code login proves only publisher-authorized VPN primary");
Check(SchoolApprovedAlias459.Matches(P("VPNAAAAA")),"proved first VPN alias persists after trusted profile");

directory.DelayMs=80;var concurrentBefore=directory.Count(P("COALAAAA").SchoolId);
var concurrent=await Task.WhenAll(Enumerable.Range(0,5).Select(_=>SchoolDirectory449.ResolveAsync(P("COALAAAA").SchoolId,default)));
Check(concurrent.All(x=>x.Profile==P("COALAAAA"))&&directory.Count(P("COALAAAA").SchoolId)==concurrentBefore+1,"concurrent same-school resolutions coalesce to one public request");directory.DelayMs=0;
using(var cancellation=new CancellationTokenSource()){cancellation.Cancel();before=directory.Total;try{await SchoolDirectory449.ResolveAsync("SCH-QACANCELA",cancellation.Token);throw new Exception("Cancellation ignored");}catch(OperationCanceledException){Check(directory.Total==before,"cancelled caller starts no public request");}}

var malformedCases=new[]{"json","duplicate","wrongschool","mismatch","revision","badproof","oversize","redirect","contenttype"};
foreach(var kind in malformedCases)
{
    // Use signed fixtures for semantic mutations so each test reaches the
    // intended hash/revision check instead of an earlier school mismatch.
    var id=kind switch{"wrongschool"=>P("WRONGAAA").SchoolId,"mismatch"=>P("MISMATCH").SchoolId,"revision"=>P("EXTRAAAA").SchoolId,"badproof"=>P("MALFORMA").SchoolId,_=>"SCH-QA"+kind.ToUpperInvariant()};
    directory.Custom[id]=kind;
    var result=await new MainPage().Invoke(new{action="login-profile",schoolId=id},State());
    Check(!Ok(result)&&Value(result,"code")=="SCHOOL_DIRECTORY_RESPONSE_INVALID"&&HybridProfileStore435.Read(id)==null,"malformed trusted directory "+kind+" fails closed");
}
directory.Custom["SCH-QAMISSINGA"]="missing";
var missing=await new MainPage().Invoke(new{action="login-profile",schoolId="SCH-QAMISSINGA"},State());
Check(Ok(missing)&&Value(missing,"directoryStatus")=="SCHOOL_ROUTE_NOT_FOUND"&&missing.GetProperty("profile").ValueKind==JsonValueKind.Null,"publisher404 remains typed missing for historical provider fallback");
var missCalls=directory.Count("SCH-QAMISSINGA");await SchoolDirectory449.ResolveAsync("SCH-QAMISSINGA",default);
Check(directory.Count("SCH-QAMISSINGA")==missCalls,"duplicate immediate missing lookup uses short bounded cache");
directory.Custom["SCH-QATEMPAAA"]="unavailable";
var unavailable=await new MainPage().Invoke(new{action="login-profile",schoolId="SCH-QATEMPAAA"},State());
Check(Ok(unavailable)&&Value(unavailable,"directoryStatus")=="SCHOOL_DIRECTORY_UNAVAILABLE","publisher outage stays distinct from unknown school");

var nonce=new string('a',32);var localIp=IPAddress.Parse(new Uri(P("LANAAAAA").LocalEndpoint).Host);var mask=IPAddress.Parse("255.255.255.0");
byte[] Packet(string? proof)=>JsonSerializer.SerializeToUtf8Bytes(proof==null?(object)new{protocol="school-bootstrap459",nonce,schoolId=P("LANAAAAA").SchoolId,profile=P("LANAAAAA")} : new{protocol="school-bootstrap459",nonce,schoolId=P("LANAAAAA").SchoolId,profile=P("LANAAAAA"),attestation=proof});
var unsigned=SchoolFirstConnection459.Parse(Packet(null),new IPEndPoint(localIp,47459),localIp,mask,nonce,P("LANAAAAA").SchoolId);
Check(unsigned!=null&&SchoolFirstConnection459.Attested449(unsigned,P("LANAAAAA").SchoolId)==null,"legacy unsigned LAN hint never authorizes first login");
var signed=SchoolFirstConnection459.Parse(Packet(proofs["LANAAAAA"]),new IPEndPoint(localIp,47459),localIp,mask,nonce,P("LANAAAAA").SchoolId);
Check(signed!=null&&SchoolFirstConnection459.Attested449(signed,P("LANAAAAA").SchoolId)!=null,"signed LAN parser verifies actual publisher proof and full profile binding");
Check(SchoolFirstConnection459.Parse(Packet(proofs["TLSAAAAA"]),new IPEndPoint(localIp,47459),localIp,mask,nonce,P("LANAAAAA").SchoolId)==null,"another school's signed LAN proof rejected");
Check(SchoolFirstConnection459.Parse(Packet(proofs["LANAAAAA"]),new IPEndPoint(localIp,47459),localIp,mask,new string('b',32),P("LANAAAAA").SchoolId)==null,"signed LAN nonce mismatch rejected");
var corrupted=Packet(proofs["LANAAAAA"]);var json=JsonNode.Parse(corrupted)!.AsObject();json["profile"]!["certificateSha256"]=new string('e',64);
Check(SchoolFirstConnection459.Parse(Encoding.UTF8.GetBytes(json.ToJsonString()),new IPEndPoint(localIp,47459),localIp,mask,nonce,P("LANAAAAA").SchoolId)==null,"signed LAN profile tampering rejected before primary request");

tls.Profile=P("LANAAAAA");directory.Custom[P("LANAAAAA").SchoolId]="unavailable";
var actualSignedLanUdp=false;string? signedLanBlocked=null;
try
{
    await using var udp=new SignedUdp449(P("LANAAAAA"),proofs["LANAAAAA"]);
    var lan=await new MainPage().Invoke(new{action="login-profile",schoolId=P("LANAAAAA").SchoolId},State());
    Check(Ok(lan)&&Value(lan,"route")=="local"&&udp.Responses>0,"actual signed LAN discovery supports first login while publisher is unavailable");
    actualSignedLanUdp=true;
}
catch(SocketException error) when(error.SocketErrorCode==SocketError.AddressAlreadyInUse)
{
    // Never stop or share an unrelated real school listener to make a test pass.
    // This is an explicit blocked test, not a successful LAN verification.
    signedLanBlocked="UDP47459 is occupied by an existing process; exclusive synthetic test was not run.";
    Console.WriteLine("BLOCKED "+signedLanBlocked);
}

PackagedSchoolConnection435.Profiles[P("SETUPAAA").SchoolId]=P("SETUPAAA");tls.Profile=P("SETUPAAA");
var setupPage=new MainPage();var setup=await setupPage.Invoke(new{action="setup-profile449",schoolId=P("SETUPAAA").SchoolId},State(P("SETUPAAA"),logged:true,manager:true));
Check(Ok(setup)&&setupPage.Dialogs==0&&tls.Posts==0,"installed new-school manager prepares pinned registration transport without extra approval or credentials");
before=tls.Identities;var teacher=await new MainPage().Invoke(new{action="setup-profile449",schoolId=P("SETUPAAA").SchoolId},State(P("SETUPAAA"),logged:true));
Check(!Ok(teacher)&&tls.Identities==before,"teacher cannot invoke native installation provisioning action");
var foreignSetup=await new MainPage().Invoke(new{action="setup-profile449",schoolId=P("SETUPAAA").SchoolId},State(P("LANAAAAA"),logged:true,manager:true,pending:true));
Check(!Ok(foreignSetup)&&tls.Identities==before,"installer preparation preserves foreign school pending state");
var noInstalled=await new MainPage().Invoke(new{action="setup-profile449",schoolId=P("CACHEAAA").SchoolId},State(P("CACHEAAA"),logged:true,manager:true));
Check(!Ok(noInstalled),"JS manager marker cannot create missing native installation trust");
PackagedSchoolConnection435.Profiles[P("SETUPBAD").SchoolId]=P("SETUPBAD") with{CertificateSha256=new string('d',64)};
var setupPin=await new MainPage().Invoke(new{action="setup-profile449",schoolId=P("SETUPBAD").SchoolId},State(P("SETUPBAD"),logged:true,manager:true));
Check(!Ok(setupPin)&&HybridProfileStore435.Read(P("SETUPBAD").SchoolId)==null,"installed metadata does not bypass actual primary pin verification");
Check(directory.PublicOnly&&directory.FixedEndpointOnly,"all directory traffic contains only schoolId and uses fixed publisher URL");
Check(tls.Posts==0&&vpn.Posts==0,"all pre-login trust checks remain credential-free");
File.WriteAllText(Path.Combine(area,"NATIVE449_RESULT.json"),JsonSerializer.Serialize(new{ok=true,passed=checks.Count,checks,actualMainPage=true,actualPublisherKey=true,actualPrimaryTls=true,actualSignedLanUdp,signedLanBlocked,directoryHttpBoundarySimulated=true,physicalPhoneTested=false,physicalVpnMoveTested=false,productionDataTouched=false},options));
Console.WriteLine(JsonSerializer.Serialize(new{ok=true,passed=checks.Count,area}));

internal sealed record Fixture(string name,string schoolId,long revision,HybridProfile435 profile);
internal sealed class DirectoryBoundary(Dictionary<string,Fixture> fixtures,Dictionary<string,string> proofs):HttpMessageHandler
{
    internal bool Offline,PublicOnly=true,FixedEndpointOnly=true;internal int DelayMs;internal readonly Dictionary<string,string> Custom=new();
    private readonly Dictionary<string,int> calls=new();internal int Total{get{lock(calls)return calls.Values.Sum();}}internal int Count(string id){lock(calls)return calls.GetValueOrDefault(id);}
    protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request,CancellationToken ct)
    {
        var body=await request.Content!.ReadAsStringAsync(ct);using var input=JsonDocument.Parse(body);var root=input.RootElement;
        var id=root.GetProperty("schoolId").GetString()!;lock(calls)calls[id]=calls.GetValueOrDefault(id)+1;
        PublicOnly&=root.EnumerateObject().Count()==1&&request.Method==HttpMethod.Post&&request.Headers.Authorization==null;FixedEndpointOnly&=request.RequestUri!.AbsoluteUri==SchoolDirectory449.ResolveEndpoint;
        if(DelayMs>0)await Task.Delay(DelayMs,ct);
        var mode=Custom.GetValueOrDefault(id);if(Offline||mode=="unavailable")throw new HttpRequestException("Synthetic publisher unavailable");
        var fixture=fixtures.Values.FirstOrDefault(x=>x.schoolId==id)??fixtures["TLSAAAAA"];
        var payload=JsonSerializer.Serialize(new{ok=true,protocol=1,schoolId=id,revision=fixture.revision,profile=fixture.profile,attestation=proofs[fixture.name]});
        var status=HttpStatusCode.OK;var media="application/json";
        if(mode=="missing"||mode==null&&!fixtures.Values.Any(x=>x.schoolId==id)){status=HttpStatusCode.NotFound;payload=JsonSerializer.Serialize(new{ok=false,code="SCHOOL_ROUTE_NOT_FOUND",message="Synthetic missing",httpStatus=404});}
        if(mode=="json")payload="{";
        if(mode=="duplicate")payload=payload[..^1]+",\"ok\":true}";
        if(mode=="wrongschool")payload=payload.Replace(id,"SCH-QAOTHERAA",StringComparison.Ordinal);
        if(mode=="mismatch"){var n=JsonNode.Parse(payload)!.AsObject();n["profile"]!["schoolId"]=id;n["profile"]!["certificateSha256"]=new string('a',64);payload=n.ToJsonString();}
        if(mode=="revision"){var n=JsonNode.Parse(payload)!.AsObject();n["revision"]=fixture.revision+1;payload=n.ToJsonString();}
        if(mode=="badproof"){var n=JsonNode.Parse(payload)!.AsObject();n["profile"]!["schoolId"]=id;n["attestation"]="SCHR1.AA.AA";payload=n.ToJsonString();}
        if(mode=="oversize")payload=new string('x',16385);
        if(mode=="redirect")status=HttpStatusCode.TemporaryRedirect;
        if(mode=="contenttype")media="text/html";
        return new HttpResponseMessage(status){Content=new StringContent(payload,Encoding.UTF8,media)};
    }
}
internal sealed class PrimaryBoundary449(HybridProfile435 p):HttpMessageHandler
{
    internal bool Unavailable,OmitAlias;internal int Gets,Posts;
    protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request,CancellationToken ct)
    {
        ct.ThrowIfCancellationRequested();if(Unavailable)throw new HttpRequestException("Synthetic LAN unavailable");
        if(request.Method==HttpMethod.Post)Posts++;else Gets++;
        var body=JsonSerializer.Serialize(new{ok=true,hybridProtocol=435,schoolId=p.SchoolId,authorityId=p.AuthorityId,role="local",cloudEndpoint=p.CloudEndpoint,privateEndpoint=OmitAlias?"":p.PrivateEndpoint,backendReady=true,cloudReplicaReady=false});
        return Task.FromResult(new HttpResponseMessage(HttpStatusCode.OK){Content=new StringContent(body,Encoding.UTF8,"application/json")});
    }
}
internal sealed class PrimaryTls449:IAsyncDisposable
{
    readonly TcpListener listener;readonly X509Certificate2 certificate;readonly CancellationTokenSource stopping=new();readonly Task serving;internal HybridProfile435 Profile;internal int Identities,Posts;internal bool WrongAuthority;
    internal PrimaryTls449(X509Certificate2 certificate,HybridProfile435 profile){this.certificate=certificate;Profile=profile;var uri=new Uri(profile.LocalEndpoint);listener=new TcpListener(IPAddress.Parse(uri.Host),uri.Port);listener.Start();serving=Run();}
    async Task Run(){var active=new List<Task>();try{while(!stopping.IsCancellationRequested)active.Add(Respond(await listener.AcceptTcpClientAsync(stopping.Token)));}catch(OperationCanceledException){}finally{await Task.WhenAll(active);}}
    async Task Respond(TcpClient tcp){using(tcp)using(var tls=new SslStream(tcp.GetStream()))try{
        await tls.AuthenticateAsServerAsync(certificate);using var reader=new StreamReader(tls,Encoding.UTF8,false,4096,true);var line=await reader.ReadLineAsync();if(line==null)return;while((await reader.ReadLineAsync()) is {Length:>0}){}
        if(line.StartsWith("GET "))Interlocked.Increment(ref Identities);else Interlocked.Increment(ref Posts);var p=Profile;
        var bytes=JsonSerializer.SerializeToUtf8Bytes(new{ok=true,hybridProtocol=435,schoolId=p.SchoolId,authorityId=WrongAuthority?"LAN435-"+new string('c',32):p.AuthorityId,role="local",backendReady=true,cloudReplicaReady=false,cloudEndpoint=p.CloudEndpoint,privateEndpoint=p.PrivateEndpoint??""});
        var header=Encoding.ASCII.GetBytes($"HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nContent-Length: {bytes.Length}\r\nConnection: close\r\n\r\n");await tls.WriteAsync(header);await tls.WriteAsync(bytes);await tls.FlushAsync();
    }catch(Exception e)when(e is IOException or AuthenticationException){Console.Error.WriteLine("Expected synthetic TLS end: "+e.GetType().Name);}}
    public async ValueTask DisposeAsync(){stopping.Cancel();listener.Stop();await serving;stopping.Dispose();}
}
internal sealed class SignedUdp449:IAsyncDisposable
{
    readonly UdpClient socket=new(AddressFamily.InterNetwork);readonly CancellationTokenSource stopping=new();readonly Task serving;readonly HybridProfile435 profile;readonly string proof;internal int Responses;
    internal SignedUdp449(HybridProfile435 profile,string proof){this.profile=profile;this.proof=proof;socket.Client.ExclusiveAddressUse=true;socket.Client.Bind(new IPEndPoint(IPAddress.Any,47459));serving=Run();}
    async Task Run(){try{while(!stopping.IsCancellationRequested){var received=await socket.ReceiveAsync(stopping.Token);using var doc=JsonDocument.Parse(received.Buffer);var d=doc.RootElement;if(d.GetProperty("protocol").GetString()!="school-bootstrap459"||d.GetProperty("schoolId").GetString()!=profile.SchoolId)continue;var nonce=d.GetProperty("nonce").GetString();var response=JsonSerializer.SerializeToUtf8Bytes(new{protocol="school-bootstrap459",nonce,schoolId=profile.SchoolId,profile,attestation=proof});await socket.SendAsync(response,received.RemoteEndPoint,stopping.Token);Interlocked.Increment(ref Responses);}}catch(OperationCanceledException){}catch(ObjectDisposedException)when(stopping.IsCancellationRequested){}}
    public async ValueTask DisposeAsync(){stopping.Cancel();socket.Dispose();await serving;stopping.Dispose();}
}
