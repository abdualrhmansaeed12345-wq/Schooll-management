using System.Buffers.Binary;
using System.IO.Compression;
using System.Reflection.Metadata;
using System.Reflection.PortableExecutable;
using System.Security.Cryptography;
using System.Text.Json;

var root = Path.GetFullPath(Environment.GetEnvironmentVariable("SCHOOL436_ROOT") ?? throw new Exception("Project root required"));
string At(string relative) { var p=Path.GetFullPath(Path.Combine(root,relative));if(!p.StartsWith(root+Path.DirectorySeparatorChar,StringComparison.OrdinalIgnoreCase))throw new Exception("Outside project");return p; }
byte[] Bytes(Stream s) { using var m=new MemoryStream();s.CopyTo(m);return m.ToArray(); }
Dictionary<string,byte[]> Resources(byte[] dll)
{
    using var pe=new PEReader(new MemoryStream(dll));var md=pe.GetMetadataReader();
    var block=pe.GetSectionData(pe.PEHeaders.CorHeader!.ResourcesDirectory.RelativeVirtualAddress).GetContent().AsSpan();
    var result=new Dictionary<string,byte[]>();
    foreach(var h in md.ManifestResources){var r=md.GetManifestResource(h);if(!r.Implementation.IsNil)continue;var offset=checked((int)r.Offset);var length=BinaryPrimitives.ReadInt32LittleEndian(block.Slice(offset,4));if(length<0||length>64*1024*1024)throw new Exception("Resource limit");result.Add(md.GetString(r.Name),block.Slice(offset+4,length).ToArray());}
    return result;
}
string Hash(byte[] data)=>Convert.ToHexString(SHA256.HashData(data)).ToLowerInvariant();
var windows=At("artifacts/Build435/Windows-TeacherSync436/Windows/SchoolManagement.Mobile.dll");
var android=At("artifacts/Build435/Android-TeacherSync436/com.alhumairi.schoolmanagement-Signed.apk");
var androidDll=File.ReadAllBytes(At("artifacts/Build435/Android-TeacherSync436/bin/Debug/net10.0-android36.0/SchoolManagement.Mobile.dll"));
var winBytes=File.ReadAllBytes(windows);var win=Resources(winBytes);var phone=Resources(androidDll);
var profile=File.ReadAllBytes(At("school-connection.public.json"));const string profileName="SchoolPackaged/school-connection.public.json";
if(!win[profileName].SequenceEqual(profile)||!phone[profileName].SequenceEqual(profile))throw new Exception("Public identity mismatch");
using var zip=ZipFile.OpenRead(android);var raw=At("Resources/Raw");var count=0;
foreach(var file in Directory.GetFiles(raw,"*",SearchOption.AllDirectories).Where(f=>new[]{".js",".css",".html"}.Contains(Path.GetExtension(f))))
{
    var relative=Path.GetRelativePath(raw,file).Replace('\\','/');var expected=File.ReadAllBytes(file);
    var key=win.Keys.SingleOrDefault(k=>k.Replace('\\','/')=="SchoolEmbedded/"+relative)??throw new Exception("Missing Windows asset: "+relative);
    if(!win[key].SequenceEqual(expected))throw new Exception("Stale Windows asset: "+relative);
    using var stream=(zip.GetEntry("assets/"+relative)??throw new Exception("Missing Android asset: "+relative)).Open();
    if(!Bytes(stream).SequenceEqual(expected))throw new Exception("Stale Android asset: "+relative);count++;
}
var architectures=0;
foreach(var entry in zip.Entries.Where(e=>e.FullName.EndsWith("/lib_SchoolManagement.Mobile.dll.so",StringComparison.Ordinal)))
{
    using var stream=entry.Open();var wrapper=Bytes(stream);var start=wrapper.AsSpan().IndexOf(androidDll.AsSpan(0,64));
    if(start<0||wrapper.Length-start<androidDll.Length||!wrapper.AsSpan(start,androidDll.Length).SequenceEqual(androidDll))throw new Exception("Android compiled assembly mismatch: "+entry.FullName);
    architectures++;
}
if(architectures!=2)throw new Exception("Expected both ARM64 and x64");
var privateFiles=zip.Entries.Where(e=>e.FullName.Contains("SchoolData/",StringComparison.OrdinalIgnoreCase)||e.FullName.EndsWith(".private")||e.FullName.EndsWith(".db3")||e.FullName.EndsWith("server-key.pem")).Select(e=>e.FullName).ToArray();
if(privateFiles.Length>0)throw new Exception("Private runtime files in APK");
var oldProfileFound=false;string? oldSchool=null;bool? oldPinMatches=null;bool oldInspected=false;
var old=At("artifacts/TeacherSync4353/phone-installed-base.apk");
if(File.Exists(old))
{
    using var prior=ZipFile.OpenRead(old);
    foreach(var entry in prior.Entries.Where(e=>e.FullName.EndsWith("/lib_SchoolManagement.Mobile.dll.so",StringComparison.Ordinal)).Take(1))
    {
        using var stream=entry.Open();var wrapper=Bytes(stream);
        for(var offset=0;offset<wrapper.Length-128;offset++)
        {
            if(wrapper[offset]!=77||wrapper[offset+1]!=90)continue;
            var peOffset=BinaryPrimitives.ReadInt32LittleEndian(wrapper.AsSpan(offset+60,4));
            if(peOffset<64||peOffset>1024*1024||offset+peOffset+4>=wrapper.Length||BinaryPrimitives.ReadUInt32LittleEndian(wrapper.AsSpan(offset+peOffset,4))!=0x00004550)continue;
            try{var resources=Resources(wrapper.AsSpan(offset).ToArray());oldInspected=true;if(resources.TryGetValue(profileName,out var rawProfile)){oldProfileFound=true;using var p=JsonDocument.Parse(rawProfile);oldSchool=p.RootElement.GetProperty("schoolId").GetString();using var expected=JsonDocument.Parse(profile);oldPinMatches=p.RootElement.GetProperty("certificateSha256").GetString()==expected.RootElement.GetProperty("certificateSha256").GetString();}break;}catch(BadImageFormatException){ }
        }
    }
}
var result=new {patch="TeacherSync436",version="13.10.244",resourcesMatched=true,resourcesChecked=count,assemblySha256=Hash(winBytes),androidAssemblySha256=Hash(androidDll),apk=android,apkSha256=Hash(File.ReadAllBytes(android)),architecturesVerified=architectures,publicProfileMatches=true,privateFilesIncluded=false,oldInstalledAppInspected=oldInspected,oldInstalledPublicProfilePresent=oldProfileFound,oldInstalledSchoolId=oldSchool,oldInstalledPinMatches=oldPinMatches,applicationLaunched=false,physicalPhoneLoginTested=false};
var report=JsonSerializer.Serialize(result,new JsonSerializerOptions{WriteIndented=true});File.WriteAllText(At("artifacts/TeacherSync4353/PACKAGE_VERIFIED.json"),report);Console.WriteLine(report);
