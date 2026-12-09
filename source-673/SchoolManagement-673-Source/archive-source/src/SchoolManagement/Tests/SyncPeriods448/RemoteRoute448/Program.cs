using System.Diagnostics;
using System.Net;
using System.Net.Http;
using System.Net.Security;
using System.Net.Sockets;
using System.Reflection;
using System.Security.Authentication;
using System.Security.Cryptography;
using System.Security.Cryptography.X509Certificates;
using System.Text;
using System.Text.Json;
using SchoolManagement.Mobile;

if (args.Length == 2 && args[0] == "--make-fixture-tls")
{
    var folder = Path.GetFullPath(args[1]); Directory.CreateDirectory(folder);
    using var rsa = RSA.Create(2048);
    var req = new CertificateRequest("CN=Synthetic School Sync 448 QA Only", rsa, HashAlgorithmName.SHA256, RSASignaturePadding.Pkcs1);
    var san = new SubjectAlternativeNameBuilder(); san.AddIpAddress(IPAddress.Loopback); san.AddIpAddress(IPAddress.Parse("10.0.2.2")); san.AddDnsName("localhost");
    req.CertificateExtensions.Add(san.Build());
    req.CertificateExtensions.Add(new X509BasicConstraintsExtension(false, false, 0, true));
    req.CertificateExtensions.Add(new X509KeyUsageExtension(X509KeyUsageFlags.DigitalSignature | X509KeyUsageFlags.KeyEncipherment, true));
    req.CertificateExtensions.Add(new X509EnhancedKeyUsageExtension(new OidCollection { new("1.3.6.1.5.5.7.3.1") }, false));
    using var fixtureCert = req.CreateSelfSigned(DateTimeOffset.UtcNow.AddMinutes(-5), DateTimeOffset.UtcNow.AddDays(2));
    void NewFile(string name,string content) { using var file = new FileStream(Path.Combine(folder,name),FileMode.CreateNew,FileAccess.Write,FileShare.None); file.Write(Encoding.UTF8.GetBytes(content)); file.Flush(true); }
    NewFile("fixture448-cert.pem", fixtureCert.ExportCertificatePem());
    NewFile("fixture448-key.pem", rsa.ExportPkcs8PrivateKeyPem());
    var meta = new { syntheticOnly=true, productionKey=false, certificateSha256=fixtureCert.GetCertHashString(HashAlgorithmName.SHA256).ToLowerInvariant(), certificate=Path.Combine(folder,"fixture448-cert.pem"), key=Path.Combine(folder,"fixture448-key.pem"), validUntilUtc=fixtureCert.NotAfter.ToUniversalTime(), san=new[]{"127.0.0.1","10.0.2.2","localhost"} };
    NewFile("TLS_FIXTURE448.json", JsonSerializer.Serialize(meta,new JsonSerializerOptions { WriteIndented=true }));
    Console.WriteLine(JsonSerializer.Serialize(meta)); return 0;
}
if (args.Length != 1) throw new ArgumentException("Pass one new result file path");
var output = Path.GetFullPath(args[0]); if(File.Exists(output))throw new IOException("Preserve prior test result instead of overwriting it");
Directory.CreateDirectory(Path.GetDirectoryName(output)!);
SchoolStorage.Root = Path.Combine(Path.GetDirectoryName(output)!,"Work-"+Guid.NewGuid().ToString("N"));
var checks = new List<string>();
var report = new Dictionary<string,object?> { ["startedAtUtc"]=DateTime.UtcNow,["networkBoundarySimulated"]=true,["actualRemotePinnedTls"]=true,["expiryInjected"]=true,["runtimeAndroid"]=false,["productionTouched"]=false,["checks"]=checks,["success"]=false };
void Check(bool condition,string text) { if(!condition)throw new Exception(text); checks.Add(text); }
using var key = RSA.Create(2048);
var request = new CertificateRequest("CN=Remote route 448 synthetic only",key,HashAlgorithmName.SHA256,RSASignaturePadding.Pkcs1);
using var generated = request.CreateSelfSigned(DateTimeOffset.UtcNow.AddMinutes(-5),DateTimeOffset.UtcNow.AddHours(3));
using var cert = X509CertificateLoader.LoadPkcs12(generated.Export(X509ContentType.Pfx),null,X509KeyStorageFlags.Exportable);
using var wrongKey = RSA.Create(2048);
var wrongRequest = new CertificateRequest("CN=Wrong synthetic pin",wrongKey,HashAlgorithmName.SHA256,RSASignaturePadding.Pkcs1);
using var wrongGenerated = wrongRequest.CreateSelfSigned(DateTimeOffset.UtcNow.AddMinutes(-5),DateTimeOffset.UtcNow.AddHours(3));
using var wrongCert = X509CertificateLoader.LoadPkcs12(wrongGenerated.Export(X509ContentType.Pfx),null,X509KeyStorageFlags.Exportable);
var profile = new HybridProfile435 { SchoolId="SCH-QAREMOTE",AuthorityId="LAN435-"+new string('a',32),LocalEndpoint="https://192.168.254.254:17448/api/sync",PrivateEndpoint="https://100.64.0.2:17449/api/sync",CertificateSha256=cert.GetCertHashString(HashAlgorithmName.SHA256).ToLowerInvariant() };
await using var server = new TlsPrimary(cert,profile);
object Clients(HybridProfile435 p)=>typeof(HybridHttpTransport435).GetMethod("Get",BindingFlags.Static|BindingFlags.NonPublic)!.Invoke(null,new object[]{p})!;
FieldInfo Field(object client,string name)=>client.GetType().GetField(name,BindingFlags.Instance|BindingFlags.NonPublic)??throw new MissingFieldException(name);
void Expire(object client)=>Field(client,"LocalVerifiedUntil").SetValue(client,0L);
void Due(object client)=>Field(client,"LocalRetryAfter448").SetValue(client,0L);
long RetryAt(object client)=>(long)Field(client,"LocalRetryAfter448").GetValue(client)!;
var clients=Clients(profile);
LocalBoundary Attach(object state,HybridProfile435 p)
{
    var local = new LocalBoundary(p); ((HttpClient)Field(state,"Local").GetValue(state)!).Dispose(); Field(state,"Local").SetValue(state,new HttpClient(local));
    var remote=(HttpClient)Field(state,"Private").GetValue(state)!;
    var handler=(SocketsHttpHandler)typeof(HttpMessageInvoker).GetField("_handler",BindingFlags.Instance|BindingFlags.NonPublic)!.GetValue(remote)!;
    if(handler.SslOptions.RemoteCertificateValidationCallback is null)throw new Exception("Original TLS pin validation is missing");
    // Redirect only the test socket boundary; preserve the actual transport TLS callback.
    handler.ConnectCallback=async(context,ct)=>
    {
        var expected=new Uri(p.PrivateEndpoint!);
        if(context.DnsEndPoint.Host!=expected.Host||context.DnsEndPoint.Port!=expected.Port)throw new AuthenticationException("Unexpected synthetic endpoint");
        var socket=new Socket(AddressFamily.InterNetwork,SocketType.Stream,ProtocolType.Tcp);
        try{await socket.ConnectAsync(IPAddress.Loopback,server.Port,ct);return new NetworkStream(socket,true);}catch{socket.Dispose();throw;}
    };
    local.Remote = new RemoteBoundary(handler);
    Field(state,"Private").SetValue(state,new HttpClient(local.Remote){Timeout=remote.Timeout});
    return local;
}
var original=Attach(clients,profile);
async Task<bool> Refused(Func<Task> action){try{await action();return false;}catch(Exception e)when(e is HttpRequestException or AuthenticationException or IOException or OperationCanceledException){return true;}}
async Task PrivateAgain()
{
    original.Ready=false;server.DropIdentity=false;server.WrongAuthority=false;server.Certificate=cert;
    HybridHttpTransport435.InvalidateRoutes436(); Check(await HybridHttpTransport435.VerifyAsync(profile,default)=="private","remote route is established after modeled LAN loss");
}
try
{
    var cold=Stopwatch.StartNew();
    Check(await HybridHttpTransport435.VerifyLoginCard462Async(profile,default)=="private","initial SCH1 proof reaches the actual pinned TLS primary through the private route");
    cold.Stop(); report["coldMilliseconds"]=cold.Elapsed.TotalMilliseconds;
    Check(original.Requests==1&&HybridLanDiscovery437.Calls==1&&server.Identities==1,"initial remote selection checks the unavailable LAN and bounded discovery once");
    var localBefore=original.Requests;var discoveryBefore=HybridLanDiscovery437.Calls;
    var retryField=clients.GetType().GetField("LocalRetryAfter448",BindingFlags.Instance|BindingFlags.NonPublic);
    var deadlineBefore=retryField?.GetValue(clients);
    var warm=Stopwatch.StartNew();
    for(var i=0;i<3;i++){Expire(clients);Check(await HybridHttpTransport435.VerifyAsync(profile,default)=="private","remote identity refresh "+(i+1)+" stays on the trusted primary");}
    warm.Stop();report["warmMilliseconds"]=warm.Elapsed.TotalMilliseconds;report["warmLocalProbeIncrease"]=original.Requests-localBefore;report["warmDiscoveryIncrease"]=HybridLanDiscovery437.Calls-discoveryBefore;
    Check(original.Requests==localBefore&&HybridLanDiscovery437.Calls==discoveryBefore,"warm remote identity refreshes must not repeat dead LAN probes or UDP discovery");
    Check(RetryAt(clients)==(long)deadlineBefore!,"remote refresh does not postpone the bounded next LAN recovery check");
    var horizon=RetryAt(clients)-Environment.TickCount64;Check(horizon>0&&horizon<=60000,"LAN retry horizon is bounded to at most sixty seconds");
    original.Ready=true;Due(clients);Expire(clients);
    Check(await HybridHttpTransport435.VerifyAsync(profile,default)=="local"&&original.Requests==localBefore+1,"periodic LAN check restores local priority on the same network");
    Check(RetryAt(clients)==0,"local recovery clears the remote retry horizon");
    await PrivateAgain();original.Ready=true;Due(clients);var beforeDue=original.Requests;
    Check((long)Field(clients,"LocalVerifiedUntil").GetValue(clients)!>Environment.TickCount64,"remote identity remains fresh at the modeled LAN deadline boundary");
    Check(await HybridHttpTransport435.VerifyAsync(profile,default)=="local"&&original.Requests==beforeDue+1,"a still-fresh remote identity cannot postpone the due LAN check");
    await PrivateAgain();original.Ready=true;var beforeMove=original.Requests;HybridHttpTransport435.InvalidateRoutes436();
    Check(await HybridHttpTransport435.VerifyAsync(profile,default)=="local"&&original.Requests==beforeMove+1,"network generation change bypasses the remote grace period and checks LAN first");
    await PrivateAgain();original.Ready=true;server.DropIdentity=true;Expire(clients);
    Check(await HybridHttpTransport435.VerifyAsync(profile,default)=="local","a failed private refresh recovers through a working LAN immediately");
    await PrivateAgain();server.DropIdentity=true;Expire(clients);var identities=server.Identities;var remoteCalls=original.Remote!.Calls;
    Check(await Refused(async()=>{await HybridHttpTransport435.VerifyAsync(profile,default);}),"both unavailable routes return failure without false route success");
    report["failedRemoteHttpIdentityRequests"]=server.Identities-identities;
    report["failedRemoteProbeInvocations"]=original.Remote.Calls-remoteCalls;
    Check(original.Remote.Calls==remoteCalls+1,"an unavailable remembered private route is not probed twice in the same resolution");
    await PrivateAgain();server.Certificate=wrongCert;Expire(clients);var noLeak=server.HttpRequests;var noLan=original.Requests;
    Check(await Refused(async()=>{await HybridHttpTransport435.VerifyAsync(profile,default);}),"a changed private certificate is rejected by the original TLS pin check");
    Check(server.HttpRequests==noLeak&&original.Requests==noLan,"private TLS trust rejection sends no HTTP and triggers no same-call fallback");
    await PrivateAgain();server.WrongAuthority=true;Expire(clients);noLan=original.Requests;
    Check(await Refused(async()=>{await HybridHttpTransport435.VerifyAsync(profile,default);})&&original.Requests==noLan,"a wrong school authority is rejected before business traffic or fallback");
    await PrivateAgain();server.DropNextPost=true;var posts=server.Posts;var localPosts=original.Posts;
    using(var body=new StringContent("{\"action\":\"synthetic_once\",\"operationId\":\"OP-SYNTHETIC-448\"}",Encoding.UTF8,"application/json"))
        Check(await Refused(async()=>{using var response=await HybridHttpTransport435.SendAsync(profile,body,default);})&&server.Posts==posts+1&&original.Posts==localPosts,"a lost POST response is not resent to LAN or another remote endpoint");
    noLan=original.Requests;
    Check(await HybridHttpTransport435.VerifyAsync(profile,default)=="private"&&original.Requests==noLan,"identity revalidation after a lost POST retains the healthy remote route without replay");
    using(var cancel=new CancellationTokenSource()){cancel.Cancel();identities=server.Identities;noLan=original.Requests;Check(await Refused(async()=>{await HybridHttpTransport435.VerifyAsync(profile,cancel.Token);})&&server.Identities==identities&&original.Requests==noLan,"cancellation sends no extra route probes");}
    var other=profile with{SchoolId="SCH-OTHERQA"};var otherState=Clients(other);var otherLocal=Attach(otherState,other);
    Check(await Refused(async()=>{await HybridHttpTransport435.VerifyAsync(other,default);})&&otherLocal.Requests==1,"another school cannot reuse a warm route as proof of its identity");
    var repinned=profile with{CertificateSha256=wrongCert.GetCertHashString(HashAlgorithmName.SHA256).ToLowerInvariant()};var repinnedState=Clients(repinned);Attach(repinnedState,repinned);noLeak=server.HttpRequests;
    Check(await Refused(async()=>{await HybridHttpTransport435.VerifyAsync(repinned,default);})&&server.HttpRequests==noLeak,"a changed profile pin obtains a separate client and cannot reuse old trust");
    HybridInternetPolicy461.SaveVerified(profile,()=>true);HybridHttpTransport435.InvalidateRoutes436();original.Ready=true;noLan=original.Requests;
    Check(await HybridHttpTransport435.VerifyAsync(profile,default)=="private"&&original.Requests==noLan,"explicit InternetOnly remains independent and performs no LAN probes");
    report["success"]=true;
}
catch(Exception error){report["error"]=error.ToString();}
finally{report["finishedAtUtc"]=DateTime.UtcNow;report["checksPassed"]=checks.Count;File.WriteAllText(output,JsonSerializer.Serialize(report,new JsonSerializerOptions{WriteIndented=true}));Console.WriteLine(JsonSerializer.Serialize(report));}
return (bool)report["success"]!?0:1;

// Counts native Probe invocations outside SocketsHttpHandler's own safe GET retry.
sealed class RemoteBoundary(HttpMessageHandler inner):DelegatingHandler(inner)
{
    internal int Calls;
    protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request,CancellationToken ct){Calls++;return base.SendAsync(request,ct);}
}
sealed class LocalBoundary(HybridProfile435 p):HttpMessageHandler
{
    internal int Requests,Posts;internal bool Ready;internal RemoteBoundary? Remote;
    protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request,CancellationToken ct)
    {
        ct.ThrowIfCancellationRequested();Requests++;if(request.Method==HttpMethod.Post)Posts++;
        if(!Ready){await Task.Delay(250,ct);throw new HttpRequestException("Synthetic unreachable LAN boundary");}
        var data=new{ok=true,hybridProtocol=435,schoolId=p.SchoolId,authorityId=p.AuthorityId,role="local",backendReady=true,cloudReplicaReady=false,cloudEndpoint=p.CloudEndpoint,privateEndpoint=p.PrivateEndpoint};
        return new HttpResponseMessage(HttpStatusCode.OK){Content=new StringContent(JsonSerializer.Serialize(data))};
    }
}
sealed class TlsPrimary: IAsyncDisposable
{
    readonly TcpListener listener=new(IPAddress.Loopback,0);readonly CancellationTokenSource stop=new();readonly Task serving;readonly HybridProfile435 profile;
    internal X509Certificate2 Certificate;internal int Identities,Posts,HttpRequests;internal bool WrongAuthority,DropNextPost,DropIdentity;
    internal int Port=>((IPEndPoint)listener.LocalEndpoint).Port;
    internal TlsPrimary(X509Certificate2 cert,HybridProfile435 p){Certificate=cert;profile=p;listener.Start();serving=Run();}
    async Task Run(){var active=new List<Task>();try{while(!stop.IsCancellationRequested)active.Add(Respond(await listener.AcceptTcpClientAsync(stop.Token)));}catch(OperationCanceledException){}finally{await Task.WhenAll(active);}}
    async Task Respond(TcpClient client)
    {
        using(client)using(var tls=new SslStream(client.GetStream()))
        try
        {
            await tls.AuthenticateAsServerAsync(Certificate);using var reader=new StreamReader(tls,Encoding.UTF8,false,4096,true);
            var first=await reader.ReadLineAsync();if(first is null)return;Interlocked.Increment(ref HttpRequests);
            string? header;var length=0;while((header=await reader.ReadLineAsync()) is {Length:>0})if(header.StartsWith("Content-Length:",StringComparison.OrdinalIgnoreCase))length=int.Parse(header.Split(':')[1]);
            string body;
            if(first.StartsWith("GET ")){Interlocked.Increment(ref Identities);if(DropIdentity)return;body=JsonSerializer.Serialize(new{ok=true,hybridProtocol=435,schoolId=profile.SchoolId,authorityId=WrongAuthority?"LAN435-"+new string('b',32):profile.AuthorityId,role="local",backendReady=true,cloudReplicaReady=false,cloudEndpoint=profile.CloudEndpoint,privateEndpoint=profile.PrivateEndpoint});}
            else{var data=new char[length];await reader.ReadBlockAsync(data);Interlocked.Increment(ref Posts);if(DropNextPost){DropNextPost=false;return;}body="{\"ok\":true,\"synthetic\":true}";}
            var payload=Encoding.UTF8.GetBytes(body);var headers=Encoding.ASCII.GetBytes($"HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nContent-Length: {payload.Length}\r\nConnection: close\r\nX-School-Authority435: {profile.AuthorityId}\r\n\r\n");
            await tls.WriteAsync(headers);await tls.WriteAsync(payload);await tls.FlushAsync();
        }
        catch(Exception e)when(e is IOException or AuthenticationException){Console.Error.WriteLine("Synthetic TLS connection ended: "+e.GetType().Name);}
    }
    public async ValueTask DisposeAsync(){stop.Cancel();listener.Stop();await serving;stop.Dispose();}
}
namespace SchoolManagement.Mobile
{
    internal static class SchoolStorage{internal static string Root="";internal static string AppDataDirectory=>Root;}
    internal static class HybridLanDiscovery437
    {
        internal static int Calls;
        internal static async Task<IReadOnlyList<Uri>> FindAsync(HybridProfile435 p,CancellationToken ct){ct.ThrowIfCancellationRequested();Calls++;await Task.Delay(100,ct);return Array.Empty<Uri>();}
    }
}
