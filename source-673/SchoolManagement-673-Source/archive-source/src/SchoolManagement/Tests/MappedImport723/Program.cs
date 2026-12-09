using System.Diagnostics;
using System.Security.Cryptography;
using System.Text;
using System.Text.Encodings.Web;
using System.Text.Json;
using System.Text.Json.Nodes;
using SchoolManagement.Mobile;

if(!Environment.Is64BitProcess)throw new PlatformNotSupportedException("The mapped 1 GiB test requires a 64-bit process.");
const long MiB=1024L*1024;
var maximum=SchoolNativeSaveCodec335.MappedImportBudget723(android:true,process64:true);
if(maximum!=LegacyRecovery387.MaximumMappedBytes723||maximum!=1536*MiB||SchoolNativeSaveCodec335.MappedImportBudget723(true,false)!=512*MiB||SchoolNativeSaveCodec335.MappedImportBudget723(false,true)!=512*MiB||SchoolNativeSaveCodec335.LogicalLimit720!=512*MiB)
    throw new Exception("Mapped import policy changed an in-memory or unsupported platform budget.");
var root=Directory.CreateTempSubdirectory("school-mapped-import723-").FullName;
var plain=Path.Combine(root,"school.json");var archive=Path.Combine(root,"school.smedb");var spaces=Path.Combine(root,"recovered");
const string school="SCH-MAPPEDQA",name="mapped-qa-manager";
var password=Convert.ToHexString(RandomNumberGenerator.GetBytes(20));var security=Convert.ToHexString(RandomNumberGenerator.GetBytes(24));var salt=Convert.ToHexString(RandomNumberGenerator.GetBytes(16));
var user=new{id="MAPPED723-MANAGER",username=name,name="QA",role="admin",isFullAdmin=true,active=true,passwordSalt=salt,passwordHash=Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(salt+"|"+password))).ToLowerInvariant()};
var credentials=new RecoveryCredentials576.Input(name,password,security);var clock=Stopwatch.StartNew();const int rows=16384;
try
{
    using(var file=File.Create(plain))
    using(var writer=new Utf8JsonWriter(file,new JsonWriterOptions{Encoder=JavaScriptEncoder.UnsafeRelaxedJsonEscaping}))
    {
        writer.WriteStartObject();writer.WritePropertyName("settings");JsonSerializer.Serialize(writer,new{schoolCode=school,fixedSecurityCode=security,workspaceOfficialAuthenticated=true,counter=0});
        writer.WritePropertyName("users");JsonSerializer.Serialize(writer,new[]{user});
        writer.WritePropertyName("students");JsonSerializer.Serialize(writer,new[]{new{id="MAPPED723-S1",name="طالب اختبار فقط"}});
        writer.WritePropertyName("studentAttachments292");writer.WriteStartArray();
        for(int i=0;i<rows;i++)
        {
            var body="data:application/octet-stream;base64,"+Convert.ToBase64String(RandomNumberGenerator.GetBytes(48*1024));
            writer.WriteStartObject();writer.WriteString("id","MAPPED-ATT-"+i);writer.WriteString("studentId","MAPPED723-S1");writer.WriteString("data",body);writer.WriteEndObject();writer.Flush();
        }
        writer.WriteEndArray();writer.WriteEndObject();
    }
    var length=new FileInfo(plain).Length;
    if(length<1024*MiB||length>maximum)throw new Exception("Fixture is not an actual school above one GiB.");
    using(var input=File.OpenRead(plain))using(var output=File.Create(archive))BackupCodec.EncodeTo723(input,output,length,maximum);
    Console.WriteLine(JsonSerializer.Serialize(new{phase="actual-one-gib-archive",plainBytes=length,encryptedBytes=new FileInfo(archive).Length,distinctAttachments=rows}));
    // A wrong school must fail before a recovery destination becomes visible.
    try{LegacyRecovery387.RestoreSeparate(archive,spaces,maximum,false,"SCH-OTHER",credentials576:credentials);throw new Exception("Wrong school accepted.");}
    catch(InvalidDataException){}
    if(Directory.Exists(spaces))throw new Exception("Rejected import created a school destination.");
    var restored=LegacyRecovery387.RestoreSeparate(archive,spaces,maximum,false,school,credentials576:credentials);
    var databasePath=SchoolSqliteWorkspaceStore.DatabasePath(restored.Path,WorkspacePolicy.OfficialFile);
    using(var input=File.OpenRead(plain))
    {
        var expected=SHA256.HashData(input);
        using var hash=SHA256.Create();using var sink=new CryptoStream(Stream.Null,hash,CryptoStreamMode.Write,true);
        SchoolSqliteWorkspaceStore.WriteVerified720(databasePath,sink,maximum);sink.FlushFinalBlock();
        if(!CryptographicOperations.FixedTimeEquals(expected,hash.Hash!))throw new Exception("The complete one-GiB imported school differs from the authenticated archive.");
    }
    GC.Collect();var before=GC.GetTotalMemory(true);long progress=0;
    var projected=SchoolSqliteWorkspaceStore.TryReadForUi447(databasePath,96*MiB,true,n=>progress+=n)!;
    var retained=GC.GetTotalMemory(true)-before;
    using(var document=JsonDocument.Parse(projected.JsonBytes))
    {
        if(RecoveryCredentials576.Assert(document.RootElement,credentials).SchoolId!=school||document.RootElement.GetProperty("studentAttachments292").GetArrayLength()!=rows)
            throw new Exception("Imported credentials, identity or rows changed at lazy cold reopen.");
    }
    if(projected.Seed is null||projected.LazyBlobs723?.Count!=rows||projected.JsonBytes.LongLength>32*MiB||retained>96*MiB||progress<1024*MiB)
        throw new Exception("Imported school did not reopen through a bounded verified projection.");
    var image=JsonNode.Parse(projected.JsonBytes)!;
    var changed=new JsonObject{["version"]=1,["requestId"]="MAPPED723-"+Guid.NewGuid().ToString("N"),["baseSha"]=projected.Seed.receipt.sha,["schoolId"]=school,["isDemo"]=false,["changes"]=new JsonArray(new JsonObject{["path"]=new JsonArray("settings","counter"),["kind"]="replace",["json"]="1"})};
    SchoolSqliteWorkspaceStore.SaveParts403(databasePath,Encoding.UTF8.GetBytes(changed.ToJsonString()),school,false,"after-import",e=>e.GetProperty("settings").GetProperty("schoolCode").GetString()==school);
    var reopen=SchoolSqliteWorkspaceStore.TryReadForUi447(databasePath,96*MiB,true)!;
    if(JsonNode.Parse(reopen.JsonBytes)!["settings"]!["counter"]!.GetValue<int>()!=1||reopen.LazyBlobs723!.Count!=rows)throw new Exception("Imported school could not save and cold reopen safely.");
    var lastSha=image["studentAttachments292"]![rows-1]!["data"]!["$schoolLazyBlob723"]!.GetValue<string>();
    if(Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(SchoolSqliteWorkspaceStore.ReadUiBlob723(databasePath,school,false,reopen.LazyBlobs723,lastSha)))).ToLowerInvariant()!=lastSha)
        throw new Exception("Imported attachment changed after a metadata save.");
    var count=Directory.GetDirectories(spaces).Length;
    using(var bad=new FileStream(archive,FileMode.Open,FileAccess.Write))bad.SetLength(bad.Length-1);
    try{LegacyRecovery387.RestoreSeparate(archive,spaces,maximum,false,school,credentials576:credentials);throw new Exception("Truncated one-GiB backup accepted.");}
    catch(Exception error)when(error is EndOfStreamException or InvalidDataException){}
    if(Directory.GetDirectories(spaces).Length!=count||!File.Exists(databasePath))throw new Exception("Truncated recovery changed a committed school.");
    Console.WriteLine(JsonSerializer.Serialize(new{ok=true,syntheticOnly=true,productionDataRead=false,plainBytes=length,rows,projectionBytes=projected.JsonBytes.LongLength,retainedManagedBytes=Math.Max(0,retained),peakWorkingSetBytes=Process.GetCurrentProcess().PeakWorkingSet64,elapsedSeconds=clock.Elapsed.TotalSeconds,scope="One GiB authenticated mapped restore, full hash, original credential, lazy cold reopen, metadata save and truncation rollback; no five-GiB import claim"}));
}
finally{Directory.Delete(root,true);}
