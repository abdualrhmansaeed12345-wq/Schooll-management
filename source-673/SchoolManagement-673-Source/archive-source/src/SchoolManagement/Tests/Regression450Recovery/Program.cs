using System.Diagnostics;
using System.Security.AccessControl;
using System.Security.Principal;
using System.Text.Json;
using Microsoft.Maui.Storage;
using SchoolManagement.Mobile;

if (!OperatingSystem.IsWindows()) throw new InvalidOperationException("Actual Windows ACL tests are required.");
var area = Path.GetFullPath(args[0]);
if (!area.StartsWith(Path.GetFullPath(Path.GetTempPath()), StringComparison.OrdinalIgnoreCase) || !Path.GetFileName(area).StartsWith("SchoolManagement-Regression450-", StringComparison.Ordinal))
    throw new InvalidOperationException("Owned TEMP fixture area required.");
Directory.CreateDirectory(area);
if (args.Length == 4 && args[1] == "--parallel-child") { Console.WriteLine(WindowsSchoolData450.Resolve(args[2], args[3])); return; }
var passed = new List<string>();
void Check(string name, Action test) { test(); passed.Add(name); Console.WriteLine("PASS " + name); }
void Assert(bool value, string? detail = null) { if (!value) throw new Exception(detail ?? "Assertion failed."); }
void Reject(Action test) { try { test(); } catch (Exception e) when (e is InvalidDataException or UnauthorizedAccessException or IOException) { return; } throw new Exception("Invalid path was accepted."); }
Fixture New() => new(area);
void Junction(string link,string target){
    var start=new ProcessStartInfo(Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.System),"cmd.exe")){RedirectStandardOutput=true,RedirectStandardError=true,UseShellExecute=false};
    foreach(var value in new[]{"/d","/c","mklink","/J",link,target})start.ArgumentList.Add(value);
    using var child=Process.Start(start)!;var output=child.StandardOutput.ReadToEnd();var error=child.StandardError.ReadToEnd();
    Assert(child.WaitForExit(10000)&&child.ExitCode==0,error+output);
    Assert((File.GetAttributes(link)&FileAttributes.ReparsePoint)!=0);
}

Check("writable portable fresh workspace retains adjacent path", () => {
    var f=New(); Assert(WindowsSchoolData450.Resolve(f.Client,f.Local)==f.Legacy && Directory.Exists(f.Legacy)); Assert(!Directory.Exists(f.Container));
});
Check("existing corrupt database and pending journal never moved or overwritten", () => {
    var f=New();Directory.CreateDirectory(f.Legacy);
    File.WriteAllText(Path.Combine(f.Legacy,"school-management-v1393.db3"),"deliberately unreadable sqlite fixture");
    File.WriteAllText(Path.Combine(f.Legacy,"unacknowledged-operation.fixture"),"{\"operationId\":\"OP-FIXTURE-PENDING\",\"acked\":false}");
    var before=Directory.GetFiles(f.Legacy).ToDictionary(x=>x,File.ReadAllBytes);
    Assert(WindowsSchoolData450.Resolve(f.Client,f.Local)==f.Legacy);
    foreach(var x in before)Assert(File.ReadAllBytes(x.Key).AsSpan().SequenceEqual(x.Value));
    Assert(!Directory.Exists(f.Container));
});
Check("fresh protected installation reproduces old failure then permits durable local storage", () => {
    var f=New();using var denied=new DeniedCreate(f.Client);
    Reject(()=>Directory.CreateDirectory(f.Legacy));Assert(!Directory.Exists(f.Legacy));
    var actual=WindowsSchoolData450.Resolve(f.Client,f.Local);
    Assert(actual==f.UserData&&Directory.Exists(actual)&&File.Exists(f.Selector));
    File.WriteAllText(Path.Combine(actual,"can-save.fixture"),"durable");
    Assert(File.ReadAllText(Path.Combine(actual,"can-save.fixture"))=="durable");
});
Check("deleted protected adjacent data no longer blocks storage and preserved fixture stays intact", () => {
    var f=New();Directory.CreateDirectory(f.Legacy);File.WriteAllText(Path.Combine(f.Legacy,"history.fixture"),"preserved");
    Directory.Move(f.Legacy,f.Legacy+".removed-fixture");
    using var denied=new DeniedCreate(f.Client);
    Assert(WindowsSchoolData450.Resolve(f.Client,f.Local)==f.UserData);
    Assert(File.ReadAllText(Path.Combine(f.Legacy+".removed-fixture","history.fixture"))=="preserved");
});
Check("sticky selector survives elevation and updater recreating empty adjacent folder", () => {
    var f=New();string chosen;using(var denied=new DeniedCreate(f.Client))chosen=WindowsSchoolData450.Resolve(f.Client,f.Local);
    File.WriteAllText(Path.Combine(chosen,"pending.fixture"),"one unacknowledged operation");Directory.CreateDirectory(f.Legacy);
    Assert(WindowsSchoolData450.Resolve(f.Client,f.Local)==chosen);
    Assert(File.ReadAllText(Path.Combine(chosen,"pending.fixture"))=="one unacknowledged operation");
    Assert(!Directory.EnumerateFileSystemEntries(f.Legacy).Any());
});
Check("deleted selected user folder reopens same path without another fallback", () => {
    var f=New();using var denied=new DeniedCreate(f.Client);
    var chosen=WindowsSchoolData450.Resolve(f.Client,f.Local);
    File.WriteAllText(Path.Combine(chosen,"history.fixture"),"preserved");Directory.Move(chosen,chosen+".removed-fixture");
    Assert(WindowsSchoolData450.Resolve(f.Client,f.Local)==chosen&&Directory.Exists(chosen));
    Assert(File.ReadAllText(Path.Combine(chosen+".removed-fixture","history.fixture"))=="preserved");
});
Check("existing protected adjacent data never falls back", () => {
    var f=New();Directory.CreateDirectory(f.Legacy);File.WriteAllText(Path.Combine(f.Legacy,"data.fixture"),"old");
    using var denied=new DeniedCreate(f.Legacy);
    Assert(WindowsSchoolData450.Resolve(f.Client,f.Local)==f.Legacy);
    Assert(!Directory.Exists(f.Container)&&File.ReadAllText(Path.Combine(f.Legacy,"data.fixture"))=="old");
});
Check("file occupying adjacent directory fails closed", () => {
    var f=New();File.WriteAllText(f.Legacy,"not-a-directory");Reject(()=>WindowsSchoolData450.Resolve(f.Client,f.Local));
    Assert(File.ReadAllText(f.Legacy)=="not-a-directory"&&!Directory.Exists(f.Container));
});
Check("invalid selector cannot route to an empty workspace", () => {
    var f=New();Directory.CreateDirectory(f.Container);File.WriteAllText(f.Selector,"tampered");
    Directory.CreateDirectory(f.UserData);File.WriteAllText(Path.Combine(f.UserData,"preserve.fixture"),"saved");
    Reject(()=>WindowsSchoolData450.Resolve(f.Client,f.Local));
    Assert(File.ReadAllText(Path.Combine(f.UserData,"preserve.fixture"))=="saved"&&!Directory.Exists(f.Legacy));
});
Check("foreign installation selector is rejected", () => {
    var a=New();var b=New();using(var denied=new DeniedCreate(a.Client))WindowsSchoolData450.Resolve(a.Client,a.Local);
    Directory.CreateDirectory(b.Container);File.Copy(a.Selector,b.Selector);
    Reject(()=>WindowsSchoolData450.Resolve(b.Client,b.Local));Assert(!Directory.Exists(b.Legacy)&&!Directory.Exists(b.UserData));
});
Check("orphaned fallback data without selector is preserved instead of adopted", () => {
    var f=New();Directory.CreateDirectory(f.UserData);File.WriteAllText(Path.Combine(f.UserData,"history.fixture"),"private");
    using var denied=new DeniedCreate(f.Client);Reject(()=>WindowsSchoolData450.Resolve(f.Client,f.Local));
    Assert(!File.Exists(f.Selector)&&File.ReadAllText(Path.Combine(f.UserData,"history.fixture"))=="private");
});
Check("per-install hash isolates installations and normalizes path casing", () => {
    var a=New();var b=New();Assert(WindowsSchoolData450.InstallationKey(a.Client)==WindowsSchoolData450.InstallationKey(a.Client.ToUpperInvariant()+"\\"));
    Assert(WindowsSchoolData450.UserContainer(a.Client,a.Local)!=WindowsSchoolData450.UserContainer(b.Client,a.Local));
});
Check("four processes commit one selector and choose one workspace", () => {
    var f=New();using var denied=new DeniedCreate(f.Client);
    var processes=Enumerable.Range(0,4).Select(_=>{
        var start=new ProcessStartInfo(Environment.ProcessPath!){RedirectStandardOutput=true,RedirectStandardError=true,UseShellExecute=false};
        foreach(var value in new[]{area,"--parallel-child",f.Client,f.Local})start.ArgumentList.Add(value);
        return Process.Start(start)!;
    }).ToArray();
    foreach(var process in processes){
        var output=process.StandardOutput.ReadToEnd();var error=process.StandardError.ReadToEnd();
        Assert(process.WaitForExit(15000)&&process.ExitCode==0&&output.Trim()==f.UserData,error);process.Dispose();
    }
    Assert(File.Exists(f.Selector)&&Directory.Exists(f.UserData)&&!Directory.EnumerateFiles(f.Container,"*.tmp").Any());
});
Check("reparse fallback ancestor cannot redirect writes", () => {
    var f=New();var target=Path.Combine(f.Root,"link-target");Directory.CreateDirectory(target);
    Junction(Path.Combine(f.Local,"SchoolManagement"),target);
    using var denied=new DeniedCreate(f.Client);Reject(()=>WindowsSchoolData450.Resolve(f.Client,f.Local));
    Assert(!Directory.EnumerateFileSystemEntries(target).Any());
});
Check("reparse selector cannot redirect selection reads", () => {
    var f=New();Directory.CreateDirectory(f.Container);var target=Path.Combine(f.Root,"selector-target");Directory.CreateDirectory(target);File.WriteAllText(Path.Combine(target,"private.fixture"),"private");
    Junction(f.Selector,target);Reject(()=>WindowsSchoolData450.Resolve(f.Client,f.Local));
    Assert(File.ReadAllText(Path.Combine(target,"private.fixture"))=="private");
});
Check("actual storage returns from stale recovery preference to original login workspace", () => {
    const string key="school.recovery.directory.v387",selected="school.workspace.selected-school.v289";
    var original=SchoolStorage.BaseDataDirectory;
    Preferences.Default.Set(key,Guid.NewGuid().ToString("N"));Preferences.Default.Set(key+".original-school406","SCH-RESTORED452");
    Preferences.Default.Set(selected,"SCH-RECOVERY452");Reject(()=>{_=SchoolStorage.AppDataDirectory;});
    SchoolStorage.UseOriginalDirectory387();
    Assert(!SchoolStorage.RecoveredWorkspace387&&SchoolStorage.AppDataDirectory==original);
    Assert(Preferences.Default.Get(selected,"")=="SCH-RESTORED452");
    Assert(WorkspacePolicy.Selected427(original,Preferences.Default.Get(selected,""))=="");
});
Check("existing recovered workspace and history remain selectable", () => {
    var original=SchoolStorage.BaseDataDirectory;var recovered=Path.Combine(original,"RecoverySpaces387",Guid.NewGuid().ToString("N"));
    Directory.CreateDirectory(recovered);File.WriteAllText(Path.Combine(recovered,"history.fixture"),"restored-history");
    SchoolStorage.UseRecoveredDirectory387(recovered);Assert(SchoolStorage.AppDataDirectory==recovered);
    SchoolStorage.UseOriginalDirectory387();
    Assert(SchoolStorage.AppDataDirectory==original&&File.ReadAllText(Path.Combine(recovered,"history.fixture"))=="restored-history");
});
Check("fallback leaves installer school identity and pinned profile unchanged", () => {
    var f=New();f.PrepareSchool();using var denied=new DeniedCreate(f.Client);
    Assert(WindowsSchoolData450.Resolve(f.Client,f.Local)==f.UserData);
    var prepared=SchoolProvisioning449.ReadInstallation(f.Client)!;
    Assert(prepared.SchoolId==Fixture.School&&prepared.Profile==f.Profile);
});
var receipt=new{ok=true,checks=passed.Count,passed,actualWindowsAcl=true,productionSchoolDataTouched=false,realUiOpened=false};
File.WriteAllText(Path.Combine(area,"RECOVERY450_RESULT.json"),JsonSerializer.Serialize(receipt,new JsonSerializerOptions{WriteIndented=true}));
Console.WriteLine(JsonSerializer.Serialize(receipt));

sealed class Fixture
{
    internal const string School="SCH-RECOVERY452";
    internal string Root{get;}
    internal string Client=>Path.Combine(Root,"Client");
    internal string Legacy=>Path.Combine(Client,"SchoolData");
    internal string Local=>Path.Combine(Root,"LocalAppData");
    internal string Container=>WindowsSchoolData450.UserContainer(Client,Local);
    internal string Selector=>Path.Combine(Container,"user-data450.selector");
    internal string UserData=>Path.Combine(Container,"SchoolData");
    internal HybridProfile435 Profile{get;}=new(){SchoolId=School,AuthorityId="LAN435-"+new string('a',32),CertificateSha256=new string('a',64),LocalEndpoint="https://10.80.71.62:7463/api/sync"};
    internal Fixture(string area){Root=Path.Combine(area,"fixture-"+Guid.NewGuid().ToString("N"));Directory.CreateDirectory(Client);Directory.CreateDirectory(Local);}
    internal void PrepareSchool(){
        Directory.CreateDirectory(Path.Combine(Root,"Public"));Directory.CreateDirectory(Path.Combine(Root,"artifacts","LocalHost435"));
        foreach(var name in new[]{"SchoolSetup.exe","payload-manifest.json","school-release.json"})File.WriteAllText(Path.Combine(Root,name),"{}");
        File.WriteAllText(Path.Combine(Root,"artifacts","LocalHost435","selected-school.json"),JsonSerializer.Serialize(new{schoolId=School}));
        File.WriteAllText(Path.Combine(Root,"Public","school-connection.public.json"),JsonSerializer.Serialize(Profile));
        File.WriteAllText(Path.Combine(Root,"Public","school-provisioning449.public.json"),JsonSerializer.Serialize(new{protocol=1,schoolId=School,ownerKeyFingerprint=new string('a',64),reserved=true,profile=Profile}));
    }
}
sealed class DeniedCreate:IDisposable
{
    private readonly DirectoryInfo directory;
    private readonly string previous;
    internal DeniedCreate(string path){
        directory=new DirectoryInfo(path);previous=directory.GetAccessControl().GetSecurityDescriptorSddlForm(AccessControlSections.Access);var updated=directory.GetAccessControl();
        updated.AddAccessRule(new FileSystemAccessRule(WindowsIdentity.GetCurrent().User!,FileSystemRights.CreateDirectories,InheritanceFlags.None,PropagationFlags.None,AccessControlType.Deny));
        directory.SetAccessControl(updated);
    }
    public void Dispose(){var restored=new DirectorySecurity();restored.SetSecurityDescriptorSddlForm(previous,AccessControlSections.Access);directory.SetAccessControl(restored);}
}
