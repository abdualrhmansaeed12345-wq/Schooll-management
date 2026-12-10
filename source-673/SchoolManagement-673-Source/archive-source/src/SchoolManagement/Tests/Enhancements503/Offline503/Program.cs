using System.Net.Http;
using System.Reflection;
using System.Security.Cryptography;
using System.Text.Json;
using System.Text.Json.Nodes;
using SchoolManagement.Mobile;

internal static class Independent488
{
    static readonly Type Provision = Assembly.Load("SchoolSetup").GetType("SchoolSetup.Provisioning449", true)!;
    static int checks;
    static void Check(bool ok, string message) { if (!ok) throw new Exception(message); checks++; }
    static object? Call(string method, params object?[] args) {
        try { return Provision.GetMethod(method, BindingFlags.Static | BindingFlags.NonPublic)!.Invoke(null, args); }
        catch (TargetInvocationException e) when (e.InnerException != null) { System.Runtime.ExceptionServices.ExceptionDispatchInfo.Capture(e.InnerException).Throw(); throw; }
    }
    static async Task<object> Reserve(string root) { var task=(Task)Call("ReserveAsync",root,CancellationToken.None,null)!; await task; return task.GetType().GetProperty("Result")!.GetValue(task)!; }
    static string School(object receipt)=> (string)receipt.GetType().GetProperty("SchoolId")!.GetValue(receipt)!;
    static string Fingerprint(object receipt)=> (string)receipt.GetType().GetProperty("OwnerKeyFingerprint")!.GetValue(receipt)!;
    static string Private(string root,string name)=>Path.Combine(root,"Provisioning449",name);
    static string Hash(string file)=>Convert.ToHexString(SHA256.HashData(File.ReadAllBytes(file)));
    static async Task Reject(Func<Task> action,string message) { try { await action(); } catch { checks++;return; } throw new Exception(message); }
    static string Profile(string school,string remote="",string vpn="")=>JsonSerializer.Serialize(new {version=1,schoolId=school,authorityId="LAN435-"+new string('a',32),localEndpoint="https://192.168.19.2:17443/api/sync",cloudEndpoint=remote,privateEndpoint=vpn,certificateSha256=new string('b',64),mode="local-relay"});
    static void WriteProfile(string root,string school,string profile) {
        var bridge=Path.Combine(root,"artifacts","LocalHost435",school,"bridge");Directory.CreateDirectory(bridge);
        Directory.CreateDirectory(Path.Combine(root,"Public")); Directory.CreateDirectory(Path.Combine(root,"Client"));
        File.WriteAllText(Path.Combine(bridge,"school-connection.public.json"),profile);
        File.WriteAllText(Path.Combine(root,"Public","school-connection.public.json"),profile);
        File.WriteAllText(Path.Combine(root,"artifacts","LocalHost435","selected-school.json"),JsonSerializer.Serialize(new{schoolId=school}));
        foreach(var f in new[]{"SchoolSetup.exe","payload-manifest.json","school-release.json"})File.WriteAllText(Path.Combine(root,f),"Synthetic fixture only");
    }
    public static async Task<int> Main(string[] args) {
        Console.OutputEncoding=System.Text.Encoding.UTF8;
        if(args.Length!=1)throw new Exception("Unique isolated fixture root required");
        var area=Path.GetFullPath(args[0]);if(Directory.Exists(area))throw new Exception("Refusing existing fixture");Directory.CreateDirectory(area);
        SchoolStorage.AppDataDirectory=Path.Combine(area,"AppData");Directory.CreateDirectory(SchoolStorage.AppDataDirectory);
        var root=Path.Combine(area,"school-a");
        try {
            Check((string)Provision.GetField("DirectoryBase",BindingFlags.Static|BindingFlags.NonPublic)!.GetValue(null)! == "https://schools.alhumairischoolmanagement.com/api/school-directory/v1/","Fixed directory preserves offline creation");
            var first=await Reserve(root);var school=School(first);
            Check(System.Text.RegularExpressions.Regex.IsMatch(school,"^SCH-[A-HJ-NP-Z2-9]{24}$"),"120-bit base32 school code");
            var ownerHash=Hash(Private(root,"owner.dpapi"));var intentHash=Hash(Private(root,"local-identity488.json"));var receiptBytes=File.ReadAllBytes(Private(root,"reservation.json"));
            for(var i=0;i<5;i++)Check(School(await Reserve(root))==school,"Resume changed school");
            Check(Hash(Private(root,"owner.dpapi"))==ownerHash && Hash(Private(root,"local-identity488.json"))==intentHash,"Resume changed owner or signed intent");
            Check(!File.Exists(Private(root,"reserve-request.json")),"Offline setup created network reservation");
            // Simulate process death after durable intent but before its final receipt.
            File.Delete(Private(root,"reservation.json"));
            Check(School(await Reserve(root))==school,"Interrupted setup generated new school");
            Check(Hash(Private(root,"local-identity488.json"))==intentHash,"Recovery rewrote original signed intent");
            // Tampering with a local receipt cannot choose another school.
            var altered=JsonNode.Parse(receiptBytes)!;altered["schoolId"]="SCH-ANOTHER";File.WriteAllText(Private(root,"reservation.json"),altered.ToJsonString());
            await Reject(()=>Reserve(root),"Tampered receipt accepted");File.WriteAllBytes(Private(root,"reservation.json"),receiptBytes);
            var originalIntent=File.ReadAllBytes(Private(root,"local-identity488.json"));var broken=JsonNode.Parse(originalIntent)!;broken["signature"]=new string('A',512);File.WriteAllText(Private(root,"local-identity488.json"),broken.ToJsonString());
            await Reject(()=>Reserve(root),"Tampered signature accepted");File.WriteAllBytes(Private(root,"local-identity488.json"),originalIntent);
            File.Move(Private(root,"owner.dpapi"),Private(root,"owner.saved"));
            await Reject(()=>Reserve(root),"Lost owner regenerated");Check(!File.Exists(Private(root,"owner.dpapi")),"Lost owner replaced");File.Move(Private(root,"owner.saved"),Private(root,"owner.dpapi"));
            var second=await Reserve(Path.Combine(area,"school-b"));Check(School(second)!=school && Fingerprint(second)!=Fingerprint(first),"Independent schools share identity");
            var interrupted=Path.Combine(area,"old-unresolved");await Reserve(interrupted);File.Delete(Private(interrupted,"reservation.json"));File.Delete(Private(interrupted,"local-identity488.json"));File.WriteAllText(Private(interrupted,"reserve-request.json"),"{\"old\":true}");
            var pendingHash=Hash(Private(interrupted,"reserve-request.json"));await Reject(()=>Reserve(interrupted),"Unresolved old reservation assigned new code");Check(!File.Exists(Private(interrupted,"reservation.json")) && pendingHash==Hash(Private(interrupted,"reserve-request.json")),"Old pending request changed");
            var existing=Path.Combine(area,"existing");Directory.CreateDirectory(Path.Combine(existing,"Client","SchoolData"));File.WriteAllText(Path.Combine(existing,"Client","SchoolData","database.json"),"{\"schoolId\":\"SCH-RESTORED\"}");
            await Reject(()=>Reserve(existing),"Existing school overwritten");Check(!Directory.Exists(Private(existing,"")),"Created owner over restored data");
            using(var cancelled=new CancellationTokenSource()) {cancelled.Cancel();var target=Path.Combine(area,"cancelled");await Reject(async()=>{await (Task)Call("ReserveAsync",target,cancelled.Token,null)!;},"Cancelled provisioning mutated state");Check(!Directory.Exists(target),"Cancelled setup created files");}
            var p=Profile(school);WriteProfile(root,school,p);Call("WriteSeedAfterPrepare",root,school);
            var seed=SchoolProvisioning449.ReadInstallation(Path.Combine(root,"Client"))!;
            Check(seed.SchoolId==school && seed.OwnerKeyFingerprint==Fingerprint(first),"Installed client seed changed identity");
            var originalPin=seed.Profile.CertificateSha256;var originalAuthority=seed.Profile.AuthorityId;var originalEndpoint=seed.Profile.LocalEndpoint;
            var pending=JsonSerializer.Serialize(new{operationId="OP-IMMUTABLE",payloadHash="HASH-UNCHANGED",status="Pending",schoolId=school,endpoint=originalEndpoint});
            var q=Path.Combine(root,"Client","SchoolData");Directory.CreateDirectory(q);var queue=Path.Combine(q,"queue-fixture.json");File.WriteAllText(queue,pending);
            foreach(var mode in new[]{"lan","vpn","https","both"}) {
                var cloud=mode is "https" or "both" ? "https://school.example/hybrid435/"+school+"/api/sync" : "";
                var vpn=mode is "vpn" or "both" ? "https://100.90.19.2:17443/api/sync" : "";
                p=Profile(school,cloud,vpn);WriteProfile(root,school,p);Call("WriteSeedAfterPrepare",root,school);
                var installed=SchoolProvisioning449.ReadInstallation(Path.Combine(root,"Client"))!;
                Check(installed.SchoolId==school && installed.Profile.AuthorityId==originalAuthority && installed.Profile.CertificateSha256==originalPin && installed.Profile.LocalEndpoint==originalEndpoint,"Route addition changed identity");
                Check(installed.Profile.CloudEndpoint==cloud && installed.Profile.PrivateEndpoint==vpn,"Selected routes not retained");
                var cardType=Assembly.Load("SchoolSetup").GetType("SchoolSetup.SchoolLoginCode462",true)!;
                var card=(string)cardType.GetMethod("Create",BindingFlags.Static|BindingFlags.NonPublic)!.Invoke(null,new object[]{p,school,"Synthetic"})!;
                var parsed=SchoolLoginCard462.Parse(card);Check(parsed==(installed.Profile with {PrivateEndpoint=string.IsNullOrEmpty(installed.Profile.PrivateEndpoint)?null:installed.Profile.PrivateEndpoint}),"Public card does not carry current exact profile");
                SchoolLoginCard462.AssertBinding(parsed,seed.Profile,school,originalEndpoint,true,true);
                Check(File.ReadAllText(queue)==pending,"Route change touched pending operations");
                Check(School(await Reserve(root))==school && Hash(Private(root,"owner.dpapi"))==ownerHash,"Route change changed code or key");
            }
            var changed=HybridProfile435.Parse(p) with {CertificateSha256=new string('c',64)};
            await Reject(()=>Task.Run(()=>SchoolLoginCard462.AssertBinding(changed,seed.Profile,school,originalEndpoint,true,true)),"Trust pin rotation accepted");
            var method=Provision.GetMethod("PublishIfReadyAsync",BindingFlags.Static|BindingFlags.NonPublic)!;
            var probeType=method.GetParameters()[4].ParameterType;
            var readyType=Provision.GetNestedType("LocalReadiness",BindingFlags.NonPublic)!;
            var ready=Activator.CreateInstance(readyType,true,true)!;
            var task=typeof(Task).GetMethod("FromResult")!.MakeGenericMethod(readyType).Invoke(null,new[]{ready})!;
            var probe=System.Linq.Expressions.Expression.Lambda(probeType,System.Linq.Expressions.Expression.Constant(task),System.Linq.Expressions.Expression.Parameter(typeof(string)),System.Linq.Expressions.Expression.Parameter(typeof(CancellationToken))).Compile();
            using var handler=new NoNetwork503();using var client=new HttpClient(handler){BaseAddress=new Uri("https://directory.invalid/")};
            await Reject(async()=>await (Task)Call("PublishIfReadyAsync",root,school,CancellationToken.None,client,probe)!,"Unapproved host was published");
            Check(handler.Calls==0,"Missing signed host proof attempted public publication");
            Check(!File.Exists(Private(root,"publish-request.json")),"Missing host proof saved an unverified intent");
            Check(Hash(Private(root,"owner.dpapi"))==ownerHash && File.ReadAllText(queue)==pending,"Final ownership or queue changed");
            var fixtureType=Assembly.Load("SchoolSetup").GetType("SchoolSetup.SchoolLoginCode462",true)!;
            var fixtureProfile=Profile("SCH-QACODEBBB","","https://100.72.1.2:7443/api/sync").Replace(":17443/",":7443/");
            var fixtureCode=(string)fixtureType.GetMethod("Create",BindingFlags.Static|BindingFlags.NonPublic)!.Invoke(null,new object[]{fixtureProfile,"SCH-QACODEBBB","Synthetic QA"})!;
            File.WriteAllText(Path.Combine(area,"login-code-results488.json"),JsonSerializer.Serialize(new{code=fixtureCode}));
            var result=new{ok=true,checks,networkRequired=false,syntheticOnly=true};
            File.WriteAllText(Path.Combine(area,"result.json"),JsonSerializer.Serialize(result,new JsonSerializerOptions{WriteIndented=true}));Console.WriteLine(JsonSerializer.Serialize(result));return 0;
        } catch(Exception e) {File.WriteAllText(Path.Combine(area,"failure.txt"),e.ToString());Console.Error.WriteLine(e);return 1;}
    }
}
namespace SchoolManagement.Mobile { internal static class SchoolStorage {internal static string AppDataDirectory {get;set;}="";} }

internal sealed class NoNetwork503:System.Net.Http.HttpMessageHandler {internal int Calls;protected override Task<System.Net.Http.HttpResponseMessage> SendAsync(System.Net.Http.HttpRequestMessage r,CancellationToken ct){Calls++;throw new Exception("Unexpected network request");}}
