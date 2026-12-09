using System.Net;
using System.Reflection;
using System.Security.Authentication;
using System.Text;
using System.Text.Json;
using SchoolManagement.Mobile;
using SchoolSetup;

var passed=new List<string>();var failed=new List<string>();
async Task Case(string name,Func<Task> run)
{
    try{await run();passed.Add(name);Console.WriteLine("PASS "+name);}
    catch(Exception error){failed.Add(name+": "+error);Console.Error.WriteLine("FAIL "+name+": "+error.Message);}
}
void Check(bool value,string message){if(!value)throw new InvalidOperationException(message);}
async Task Refuse<T>(Func<Task> run)where T:Exception
{
    try{await run();}catch(Exception error)when(error is T){return;}
    throw new InvalidOperationException("Expected "+typeof(T).Name);
}
var profile=new HybridProfile435{SchoolId="SCH-REMOTEAB",AuthorityId="LAN435-"+new string('a',32),CertificateSha256=new string('b',64),
    LocalEndpoint="https://192.168.73.2:7443/api/sync",PrivateEndpoint="https://100.73.8.9:7443/api/sync",CloudEndpoint=""};
var packet=Encoding.UTF8.GetBytes("{\"action\":\"sync_operations\",\"schoolId\":\"SCH-REMOTEAB\",\"token\":\"SyntheticOriginalToken731\",\"username\":\"original-admin\",\"operations\":[{\"id\":\"OP-731-ORIGINAL\",\"revision\":37,\"payload\":{\"note\":\"original payload\"}}]}");
(object Clients,Boundary731 Lan,Boundary731 Vpn) Install(HybridProfile435 p)
{
    var clients=typeof(HybridHttpTransport435).GetMethod("Get",BindingFlags.Static|BindingFlags.NonPublic)!.Invoke(null,new object[]{p})!;
    var lan=new Boundary731(p,new Uri(p.LocalEndpoint)){Down=true};
    var vpn=new Boundary731(p,new Uri(p.PrivateEndpoint??"https://100.73.8.9:7443/api/sync"));
    void Put(string field,object? value)=>clients.GetType().GetField(field,BindingFlags.Instance|BindingFlags.NonPublic)!.SetValue(clients,value);
    Put("Local",new HttpClient(lan));Put("Private",p.PrivateEndpoint is null?null:new HttpClient(vpn));
    Put("Cloud",new HttpClient(new Never731()));Put("Selected",null);HybridHttpTransport435.InvalidateRoutes436();
    HybridLanDiscovery437.Calls=0;return(clients,lan,vpn);
}
async Task Send(HybridProfile435 p)
{
    using var body=new ByteArrayContent(packet);body.Headers.ContentType=new("application/json");
    using var response=await HybridHttpTransport435.SendAsync(p,body,default);
    Check(response.IsSuccessStatusCode,"Synthetic transport did not return its response.");
}

try
{
    await Case("installer export and native import preserve the exact VPN route and authority",()=>
    {
        var code=SchoolLoginCode462.Create(JsonSerializer.Serialize(profile),profile.SchoolId,"Synthetic school");
        Check(SchoolLoginCard462.Parse(code)==profile,"Installer/native public-card round trip lost a route or trust anchor.");
        return Task.CompletedTask;
    });
    await Case("a later installed VPN route fills only the same trusted profile's missing route",()=>
    {
        var original=profile with{PrivateEndpoint=null};
        Check(PackagedSchoolConnection435.RefreshRoutes(original)==profile,"The installed route was not added to its matching authority.");
        var changed=original with{CertificateSha256=new string('c',64)};
        Check(PackagedSchoolConnection435.RefreshRoutes(changed)==changed,"A different certificate inherited package routing.");
        var manual=profile with{PrivateEndpoint="https://100.73.8.10:7443/api/sync"};
        Check(PackagedSchoolConnection435.RefreshRoutes(manual)==manual,"An explicit private route was overwritten.");
        return Task.CompletedTask;
    });
    await Case("unreachable LAN resolves to advertised VPN and sends exact original bytes once",async()=>
    {
        var f=Install(profile);HybridProfileStore435.Save(profile);
        Check(await HybridHttpTransport435.VerifyPackagedPrimaryAsync(profile,default)=="private","An available VPN was not selected.");
        await Send(profile);
        Check(f.Lan.Posts.Count==0&&f.Vpn.Posts.Count==1&&f.Vpn.Posts[0].SequenceEqual(packet),"A credential or original operation was lost, changed or sent to LAN.");
        Check(HybridProfileStore435.Read(profile.SchoolId)==profile,"Transport rewrote the logical outbox URL or school profile.");
        Check(f.Vpn.IdentityPaths.All(p=>p=="/hybrid435/identity"),"VPN identity was requested as a public relay.");
    });
    await Case("remembered remote route avoids repeated LAN probes and discovery",async()=>
    {
        var f=Install(profile);await Send(profile);int lan=f.Lan.Gets,discovery=HybridLanDiscovery437.Calls;
        // Expire only the short identity cache, preserving the actual remote retry window.
        f.Clients.GetType().GetField("LocalVerifiedUntil",BindingFlags.Instance|BindingFlags.NonPublic)!.SetValue(f.Clients,0L);
        await Send(profile);
        Check(f.Lan.Gets==lan&&HybridLanDiscovery437.Calls==discovery,"Remote identity refresh re-probed LAN before its retry window.");
        Check(f.Vpn.Posts.Count==2&&f.Vpn.Posts.All(p=>p.SequenceEqual(packet)),"Remote refresh altered or replayed a packet.");
    });
    await Case("lost VPN response is returned without replay on another route",async()=>
    {
        var f=Install(profile);f.Vpn.DropPost=true;
        await Refuse<HttpRequestException>(()=>Send(profile));
        Check(f.Vpn.Posts.Count==1&&f.Vpn.Posts[0].SequenceEqual(packet)&&f.Lan.Posts.Count==0,"The transport replayed or rewrote an uncertain operation.");
    });
    await Case("VPN school mismatch receives no credentials or operation",async()=>
    {
        var f=Install(profile);f.Vpn.WrongSchool=true;
        await Refuse<AuthenticationException>(()=>Send(profile));
        Check(f.Vpn.Posts.Count==0&&f.Lan.Posts.Count==0,"Wrong school received a business packet.");
    });
    await Case("unadvertised VPN route is rejected before sending credentials",async()=>
    {
        var f=Install(profile);f.Vpn.OmitPrivate=true;
        await Refuse<AuthenticationException>(()=>Send(profile));
        Check(f.Vpn.Posts.Count==0,"A server that omitted the expected private route received a packet.");
    });
    await Case("remote trust failure cannot authorize another request route",async()=>
    {
        var f=Install(profile);f.Vpn.TrustFailure=true;
        await Refuse<AuthenticationException>(()=>Send(profile));
        Check(f.Vpn.Posts.Count==0&&f.Lan.Posts.Count==0,"A trust failure was bypassed.");
    });
    await Case("missing remote configuration has a specific refreshable diagnosis",async()=>
    {
        var local=profile with{PrivateEndpoint=null};var f=Install(local);
        try{await Send(local);throw new Exception("An unavailable local-only profile succeeded.");}
        catch(HybridConnectionProblem436 error)
        {
            Check(error.Code=="INTERNET_ROUTE_REQUIRED"&&error.Message.Contains("VPN"),"The missing route was concealed behind a generic LAN error.");
            Check(error.InnerException is HttpRequestException,"The original network failure was discarded from diagnostics.");
            Check(HybridHttpTransport435.MayRefreshPublishedRoute450(error,default),"The diagnosis blocked normal signed route refresh.");
        }
        Check(f.Lan.Posts.Count==0&&f.Vpn.Posts.Count==0,"A local-only failure sent a business packet.");
    });
    await Case("canceled route preparation sends no request",async()=>
    {
        var f=Install(profile);using var cancel=new CancellationTokenSource();cancel.Cancel();
        await Refuse<OperationCanceledException>(()=>HybridHttpTransport435.VerifyAsync(profile,cancel.Token));
        Check(f.Lan.Gets==0&&f.Vpn.Gets==0&&f.Vpn.Posts.Count==0,"Canceled preparation contacted a server.");
    });
    await Case("verified remote-only mode never probes LAN after a network change",async()=>
    {
        var f=Install(profile);
        Check(await HybridHttpTransport435.VerifyInternet461Async(profile,default)=="private","The saved remote route was not verified.");
        HybridInternetPolicy461.SaveVerified(profile,()=>true);HybridHttpTransport435.InvalidateRoutes436();
        await Send(profile);
        Check(f.Lan.Gets==0&&HybridLanDiscovery437.Calls==0&&f.Vpn.Posts.Count==1,"Remote-only mode used a LAN address or discovery.");
    });
}
finally{if(Directory.Exists(SchoolStorage.AppDataDirectory))Directory.Delete(SchoolStorage.AppDataDirectory,true);}
Console.WriteLine(JsonSerializer.Serialize(new{suite="remote-vpn731",passed=passed.Count,failed=failed.Count,cases=passed,failures=failed,
    actualProductionResolver=true,actualInstallerExportAndNativeImport=true,httpBoundarySimulated=true,actualTlsHandshake=false,
    actualVpnUsed=false,productionTouched=false}));
return failed.Count==0?0:1;

internal sealed class Boundary731(HybridProfile435 profile,Uri endpoint):HttpMessageHandler
{
    internal bool Down,WrongSchool,OmitPrivate,TrustFailure,DropPost;internal int Gets;
    internal readonly List<byte[]> Posts=new();internal readonly List<string> IdentityPaths=new();
    protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request,CancellationToken token)
    {
        token.ThrowIfCancellationRequested();
        if(request.RequestUri?.Authority!=endpoint.Authority)throw new Exception("Route crossed the selected endpoint authority.");
        if(TrustFailure)throw new AuthenticationException("Synthetic TLS boundary refusal.");
        if(request.Method==HttpMethod.Get)
        {
            Gets++;IdentityPaths.Add(request.RequestUri.AbsolutePath);
            if(Down)throw new HttpRequestException("Synthetic LAN unavailable.");
            if(request.Content is not null)throw new Exception("Identity probe carried a request body.");
            return new(HttpStatusCode.OK){Content=new StringContent(JsonSerializer.Serialize(new{ok=true,hybridProtocol=435,
                schoolId=WrongSchool?"SCH-OTHERABC":profile.SchoolId,authorityId=profile.AuthorityId,role="local",backendReady=true,
                cloudReplicaReady=false,cloudEndpoint=profile.CloudEndpoint,privateEndpoint=OmitPrivate?"":profile.PrivateEndpoint??""}),Encoding.UTF8,"application/json")};
        }
        Posts.Add(await request.Content!.ReadAsByteArrayAsync(token));
        if(DropPost)throw new HttpRequestException("Synthetic ACK loss after receiving original packet.");
        var response=new HttpResponseMessage(HttpStatusCode.OK){Content=new StringContent("{\"ok\":true}",Encoding.UTF8,"application/json")};
        response.Headers.Add("X-School-Authority435",profile.AuthorityId);return response;
    }
}
internal sealed class Never731:HttpMessageHandler
{
    protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request,CancellationToken token)=>throw new Exception("Unconfigured relay contacted.");
}
namespace SchoolManagement.Mobile
{
    internal static class SchoolStorage{internal static string AppDataDirectory{get;}=Path.Combine(Path.GetTempPath(),"school-remote731-"+Guid.NewGuid().ToString("N"));}
    internal static class HybridLanDiscovery437
    {
        internal static int Calls;
        internal static Task<IReadOnlyList<Uri>> FindAsync(HybridProfile435 profile,CancellationToken token)
        {token.ThrowIfCancellationRequested();Calls++;return Task.FromResult<IReadOnlyList<Uri>>(Array.Empty<Uri>());}
    }
}
