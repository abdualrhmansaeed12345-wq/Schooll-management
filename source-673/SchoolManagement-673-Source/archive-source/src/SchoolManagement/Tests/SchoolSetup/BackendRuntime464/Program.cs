using System.IO.Compression;
using System.Security.Cryptography;
using System.Text.Json;
using System.Text.Json.Nodes;
using SchoolSetup;

var root=Path.GetFullPath(args[0]);
var backendSelfContained=Path.GetFullPath(args[1]);
var frameworkDependent=Path.GetFullPath(args[2]);
var area=Path.Combine(root,"artifacts","RuntimeRepair464","GateTests-"+DateTime.UtcNow.ToString("yyyyMMddHHmmss")+"-"+Guid.NewGuid().ToString("N")[..6]);
Directory.CreateDirectory(area);
var checks=new List<object>();
void Pass(string name){checks.Add(new {name,ok=true});Console.WriteLine("PASS "+name);}
void Accept(Action action,string name){action();Pass(name);}
void Reject(Action action,string name){try{action();}catch(IOException){Pass(name);return;}throw new Exception("Expected rejection: "+name);}
string Hash(string p)=>Convert.ToHexString(SHA256.HashData(File.ReadAllBytes(p))).ToLowerInvariant();
var sourceHashes=Directory.GetFiles(backendSelfContained,"*",SearchOption.AllDirectories).OrderBy(p=>p).ToDictionary(p=>p,Hash);
try{
 Accept(()=>BackendRuntimeRequirements464.ValidateDirectory(backendSelfContained),"Real self-contained backend accepted");
 Reject(()=>BackendRuntimeRequirements464.ValidateDirectory(frameworkDependent),"Real Release18 framework-dependent backend rejected");
 var fixture=Path.Combine(area,"Fixture");Directory.CreateDirectory(fixture);
 foreach(var p in Directory.GetFiles(backendSelfContained,"*",SearchOption.AllDirectories)){var q=Path.Combine(fixture,Path.GetRelativePath(backendSelfContained,p));Directory.CreateDirectory(Path.GetDirectoryName(q)!);File.Copy(p,q);}
 void Without(string relative,Action action){var p=Path.Combine(fixture,relative);File.Move(p,p+".held");try{action();}finally{File.Move(p+".held",p);}}
 Without("hostfxr.dll",()=>Reject(()=>BackendRuntimeRequirements464.ValidateDirectory(fixture),"Missing hostfxr rejected"));
 Without("Microsoft.AspNetCore.Server.Kestrel.Core.dll",()=>Reject(()=>BackendRuntimeRequirements464.ValidateDirectory(fixture),"Missing declared managed ASP.NET runtime asset rejected"));
 var depsFile=Path.Combine(fixture,"SchoolManagement.SyncApi.deps.json");
 var depsOriginal=File.ReadAllBytes(depsFile);
 try{
  var deps=JsonNode.Parse(depsOriginal)!.AsObject();
  var targetName=deps["runtimeTarget"]!["name"]!.GetValue<string>();
  var target=deps["targets"]![targetName]!.AsObject();
  target["gate-fixture/1.0.0"]=new JsonObject {
   ["runtime"]=new JsonObject {["lib/net10.0/SchoolManagement.SyncApi.dll"]=new JsonObject(),["lib/net10.0/_._"]=new JsonObject()},
   ["runtimeTargets"]=new JsonObject {
    ["runtimes/linux-x64/native/missing-linux.so"]=new JsonObject {["rid"]="linux-x64",["assetType"]="native"},
    ["runtimes/win-x64/native/hostfxr.dll"]=new JsonObject {["rid"]="win-x64",["assetType"]="native"}
   }
  };
  File.WriteAllText(depsFile,deps.ToJsonString());
  Accept(()=>BackendRuntimeRequirements464.ValidateDirectory(fixture),"Flattened assets accepted; inactive RID and _._ ignored");
  deps["runtimeTarget"]!["name"]=targetName.Replace("win-x64","win-x86",StringComparison.Ordinal);
  File.WriteAllText(depsFile,deps.ToJsonString());
  Reject(()=>BackendRuntimeRequirements464.ValidateDirectory(fixture),"Incorrect deps RID rejected");
 }finally{File.WriteAllBytes(depsFile,depsOriginal);}
 var native=Path.Combine(fixture,"coreclr.dll");var originalNative=File.ReadAllBytes(native);
 try{var wrong=(byte[])originalNative.Clone();var peOffset=BitConverter.ToInt32(wrong,0x3c);wrong[peOffset+4]=0x4c;wrong[peOffset+5]=0x01;File.WriteAllBytes(native,wrong);Reject(()=>BackendRuntimeRequirements464.ValidateDirectory(fixture),"Non-AMD64 coreclr rejected");}finally{File.WriteAllBytes(native,originalNative);}
 var zipPath=Path.Combine(area,"Backend.zip");
 using(var file=File.Create(zipPath))using(var zip=new ZipArchive(file,ZipArchiveMode.Create)){
  foreach(var p in Directory.GetFiles(fixture,"*",SearchOption.AllDirectories)){var entry=zip.CreateEntry("backend/"+Path.GetRelativePath(fixture,p).Replace('\\','/'),CompressionLevel.NoCompression);using var input=File.OpenRead(p);using var output=entry.Open();input.CopyTo(output);}
 }
 using(var zip=ZipFile.OpenRead(zipPath))Accept(()=>BackendRuntimeRequirements464.ValidateArchive(zip,"backend/"),"Complete self-contained archive accepted");
 using(var file=File.Open(zipPath,FileMode.Open,FileAccess.ReadWrite))using(var zip=new ZipArchive(file,ZipArchiveMode.Update)){zip.GetEntry("backend/hostfxr.dll")!.Delete();}
 using(var zip=ZipFile.OpenRead(zipPath))Reject(()=>BackendRuntimeRequirements464.ValidateArchive(zip,"backend/"),"Archive missing hostfxr rejected independently of manifest");
 if(args.Length>3)Accept(()=>BackendRuntimeRequirements464.ValidateSelfContainedDirectory(Path.GetFullPath(args[3]),"SchoolManagement.Mobile",new[]{"Microsoft.NETCore.App"}),"Generic client self-contained runtime accepted");
 if(sourceHashes.Any(p=>Hash(p.Key)!=p.Value))throw new Exception("Published source changed");
 Pass("Published self-contained files remain byte-identical");
 File.WriteAllText(Path.Combine(area,"RESULT.json"),JsonSerializer.Serialize(new {ok=true,checks=checks.Count,results=checks,backendSelfContained,frameworkDependent,sourceUntouched=true,productionTouched=false,area},new JsonSerializerOptions{WriteIndented=true}));
 Console.WriteLine(JsonSerializer.Serialize(new {ok=true,checks=checks.Count,report=Path.Combine(area,"RESULT.json")}));
}catch(Exception error){
 File.WriteAllText(Path.Combine(area,"RESULT.json"),JsonSerializer.Serialize(new {ok=false,checks=checks.Count,results=checks,error=error.ToString(),productionTouched=false,area},new JsonSerializerOptions{WriteIndented=true}));
 throw;
}
