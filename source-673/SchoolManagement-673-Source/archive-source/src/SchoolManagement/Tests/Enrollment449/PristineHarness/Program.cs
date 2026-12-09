using System.Text.Json;
using SchoolManagement.Mobile;

var area = Path.GetFullPath(args.Single());
Directory.CreateDirectory(area);
var passed = new List<string>();
void Check(string name, Action body) { body(); passed.Add(name); Console.WriteLine("PASS " + name); }
void Assert(bool value) { if (!value) throw new Exception("Assertion failed"); }
void Reject(Action action) { try { action(); } catch (Exception e) when (e is InvalidDataException or IOException or JsonException) { return; } throw new Exception("Invalid descriptor was accepted"); }
Fixture New() => new(area);
Check("generic directory has no installer identity", () => Assert(SchoolProvisioning449.ReadInstallation(area) is null));
Check("fresh installed metadata matches reserved school", () => { var f=New(); var p=SchoolProvisioning449.ReadInstallation(f.Client)!; Assert(p.SchoolId==Fixture.School && p.Profile==f.Profile); });
Check("same primary may acquire a VPN route", () => { var f=New(); var p=f.Profile with { PrivateEndpoint="https://100.80.71.62:7463/api/sync" }; f.WriteProfile(p); Assert(SchoolProvisioning449.ReadInstallation(f.Client)!.Profile==p); });
foreach (var field in new[] { "school", "authority", "pin", "local" }) Check("reject replaced primary " + field, () => {
    var f=New(); var p=field switch {
        "school"=>f.Profile with { SchoolId="SCH-QABBBBBBBB22" },
        "authority"=>f.Profile with { AuthorityId="LAN435-"+new string('b',32) },
        "pin"=>f.Profile with { CertificateSha256=new string('b',64) },
        _=>f.Profile with { LocalEndpoint="https://10.80.71.63:7463/api/sync" }
    }; f.WriteProfile(p); Reject(()=>SchoolProvisioning449.ReadInstallation(f.Client));
});
Check("selected school cannot be silently reassigned", () => { var f=New(); File.WriteAllText(f.Selected,"{\"schoolId\":\"SCH-QABBBBBBBB22\"}"); Reject(()=>SchoolProvisioning449.ReadInstallation(f.Client)); });
Check("unknown seed fields rejected", () => { var f=New(); File.WriteAllText(f.Seed,File.ReadAllText(f.Seed).Replace("{\"protocol\":1,","{\"protocol\":1,\"override\":true,")); Reject(()=>SchoolProvisioning449.ReadInstallation(f.Client)); });
Check("duplicate seed identity rejected", () => { var f=New(); File.WriteAllText(f.Seed,File.ReadAllText(f.Seed).Replace("{\"protocol\":1,","{\"protocol\":1,\"schoolId\":\"SCH-QABBBBBBBB22\",")); Reject(()=>SchoolProvisioning449.ReadInstallation(f.Client)); });
Check("duplicate profile identity rejected", () => { var f=New(); File.WriteAllText(f.Connection,File.ReadAllText(f.Connection).Replace("{\"version\":1,","{\"version\":1,\"schoolId\":\"SCH-QABBBBBBBB22\",")); Reject(()=>SchoolProvisioning449.ReadInstallation(f.Client)); });
Check("protocol must be numeric", () => { var f=New(); File.WriteAllText(f.Seed,File.ReadAllText(f.Seed).Replace("\"protocol\":1","\"protocol\":\"1\"")); Reject(()=>SchoolProvisioning449.ReadInstallation(f.Client)); });
Check("profile version must be numeric", () => { var f=New(); File.WriteAllText(f.Connection,File.ReadAllText(f.Connection).Replace("\"version\":1","\"version\":\"1\"")); Reject(()=>SchoolProvisioning449.ReadInstallation(f.Client)); });
Check("missing receipt stops initial seeding", () => { var f=New(); File.Move(Path.Combine(f.Root,"school-release.json"),Path.Combine(f.Root,"school-release.removed-test")); Reject(()=>SchoolProvisioning449.ReadInstallation(f.Client)); });
Check("bounded descriptor read rejects oversized input", () => { var f=New(); File.WriteAllText(f.Seed,new string(' ',16385)); Reject(()=>SchoolProvisioning449.ReadInstallation(f.Client)); });
Check("native seed gate preserves existing/demo/recovery workspaces", () => {
    Assert(SchoolProvisioning449.MaySeed(true,false,false,false,"","",false,Fixture.School));
    Assert(SchoolProvisioning449.MaySeed(true,false,false,false,"",Fixture.School,false,Fixture.School));
    Assert(!SchoolProvisioning449.MaySeed(false,false,false,false,"","",false,Fixture.School));
    Assert(!SchoolProvisioning449.MaySeed(true,true,false,false,"","",false,Fixture.School));
    Assert(!SchoolProvisioning449.MaySeed(true,false,true,false,"","",false,Fixture.School));
    Assert(!SchoolProvisioning449.MaySeed(true,false,false,true,"","",false,Fixture.School));
    Assert(!SchoolProvisioning449.MaySeed(true,false,false,false,"recovery","",false,Fixture.School));
    Assert(!SchoolProvisioning449.MaySeed(true,false,false,false,"","",true,Fixture.School));
    Assert(!SchoolProvisioning449.MaySeed(true,false,false,false,"","SCH-QABBBBBBBB22",false,Fixture.School));
});
var receipt=new { ok=true,checks=passed.Count,passed };
File.WriteAllText(Path.Combine(area,"PRISTINE_NATIVE449.json"),JsonSerializer.Serialize(receipt,new JsonSerializerOptions{WriteIndented=true}));
Console.WriteLine(JsonSerializer.Serialize(new { ok=true,checks=passed.Count }));

sealed class Fixture {
    internal const string School="SCH-QAAAAAAAAB22";
    internal string Root {get;}
    internal string Client=>Path.Combine(Root,"Client");
    internal string Seed=>Path.Combine(Root,"Public","school-provisioning449.public.json");
    internal string Connection=>Path.Combine(Root,"Public","school-connection.public.json");
    internal string Selected=>Path.Combine(Root,"artifacts","LocalHost435","selected-school.json");
    internal HybridProfile435 Profile {get;}=new(){SchoolId=School,AuthorityId="LAN435-"+new string('a',32),CertificateSha256=new string('a',64),LocalEndpoint="https://10.80.71.62:7463/api/sync"};
    internal Fixture(string area){
        Root=Path.Combine(area,"fixture-"+Guid.NewGuid().ToString("N"));
        Directory.CreateDirectory(Client);Directory.CreateDirectory(Path.Combine(Root,"Public"));Directory.CreateDirectory(Path.GetDirectoryName(Selected)!);
        foreach(var name in new[]{"SchoolSetup.exe","payload-manifest.json","school-release.json"})File.WriteAllText(Path.Combine(Root,name),"{}");
        File.WriteAllText(Selected,JsonSerializer.Serialize(new{schoolId=School}));
        WriteProfile(Profile);
        File.WriteAllText(Seed,JsonSerializer.Serialize(new{protocol=1,schoolId=School,ownerKeyFingerprint=new string('a',64),reserved=true,profile=Profile}));
    }
    internal void WriteProfile(HybridProfile435 value)=>File.WriteAllText(Connection,JsonSerializer.Serialize(value));
}
namespace SchoolManagement.Mobile { internal static class SchoolStorage { internal static string AppDataDirectory=>Path.Combine(Path.GetTempPath(),"Pristine449-unused"); } }
