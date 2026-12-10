using System.Diagnostics;
using System.Security.Cryptography;
using System.Text;
using System.Text.Encodings.Web;
using System.Text.Json;
using System.Text.Json.Nodes;
using SchoolManagement.Mobile;

if(!Environment.Is64BitProcess)throw new PlatformNotSupportedException("The mapped 1 GiB test requires a 64-bit process.");
const long MiB=1024L*1024;
if(args.Any(x=>x!="--400-mib"))throw new ArgumentException("Supported option: --400-mib");
var sizeMiB=args.Contains("--400-mib")?400:1024;
var maximum=SchoolNativeSaveCodec335.MappedImportBudget723(android:true,process64:true);
if(maximum!=LegacyRecovery387.MaximumMappedBytes723||maximum!=1536*MiB||SchoolNativeSaveCodec335.MappedImportBudget723(true,false)!=512*MiB||SchoolNativeSaveCodec335.MappedImportBudget723(false,true)!=512*MiB||SchoolNativeSaveCodec335.LogicalLimit720!=512*MiB)
    throw new Exception("Mapped import policy changed an in-memory or unsupported platform budget.");
var root=Directory.CreateTempSubdirectory("school-mapped-import723-").FullName;
var plain=Path.Combine(root,"school.json");var archive=Path.Combine(root,"school.smedb");var spaces=Path.Combine(root,"recovered");
const string school="SCH-MAPPEDQA",name="mapped-qa-manager";
var password=Convert.ToHexString(RandomNumberGenerator.GetBytes(20));var security=Convert.ToHexString(RandomNumberGenerator.GetBytes(24));var salt=Convert.ToHexString(RandomNumberGenerator.GetBytes(16));
var user=new{id="MAPPED723-MANAGER",username=name,name="QA",role="admin",isFullAdmin=true,active=true,passwordSalt=salt,passwordHash=Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(salt+"|"+password))).ToLowerInvariant()};
var credentials=new RecoveryCredentials576.Input(name,password,security);var clock=Stopwatch.StartNew();int rows=sizeMiB*16;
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
    if(length<sizeMiB*MiB||length>maximum)throw new Exception("Fixture did not reach the requested school size.");
    using(var input=File.OpenRead(plain))using(var output=File.Create(archive))BackupCodec.EncodeTo723(input,output,length,maximum);
    Console.WriteLine(JsonSerializer.Serialize(new{phase="created-school-archive",sizeMiB,plainBytes=length,encryptedBytes=new FileInfo(archive).Length,distinctAttachments=rows}));
    // A wrong school must fail before a recovery destination becomes visible.
    try{LegacyRecovery387.RestoreSeparate(archive,spaces,maximum,false,"SCH-OTHER",credentials576:credentials);throw new Exception("Wrong school accepted.");}
    catch(InvalidDataException){}
    if(Directory.Exists(spaces))throw new Exception("Rejected import created a school destination.");
    using var selected=File.OpenRead(archive);
    using var provider=new RecoveryCredentials576.ArchivePrefixStream576(selected,Array.Empty<byte>());
    long read=0;bool partial=false;var phases=new List<string>();
    var restored=LegacyRecovery387.RestoreFromStream747(provider,spaces,maximum,false,school,credentials576:credentials,progress:(phase,done,total)=>{
        if(phases.LastOrDefault()!=phase)phases.Add(phase);
        if(total==0)return;
        if(total!=length||done<read||done>total)throw new Exception("Invalid backup progress.");
        partial|=done>0&&done<total;read=done;
    });
    if(!partial||read!=length||phases.Count!=4)throw new Exception("Incomplete read, save or verification progress.");
    var databasePath=SchoolSqliteWorkspaceStore.DatabasePath(restored.Path,WorkspacePolicy.OfficialFile);
    using(var input=File.OpenRead(plain))
    {
        var expected=SHA256.HashData(input);
        using var hash=SHA256.Create();using var sink=new CryptoStream(Stream.Null,hash,CryptoStreamMode.Write,true);
        SchoolSqliteWorkspaceStore.WriteVerified720(databasePath,sink,maximum);sink.FlushFinalBlock();
        if(!CryptographicOperations.FixedTimeEquals(expected,hash.Hash!))throw new Exception("The complete imported school differs from the authenticated archive.");
    }
    GC.Collect();var before=GC.GetTotalMemory(true);long progress=0;
    var projected=SchoolSqliteWorkspaceStore.TryReadForUi447(databasePath,96*MiB,true,n=>progress+=n)!;
    var retained=GC.GetTotalMemory(true)-before;
    using(var document=JsonDocument.Parse(projected.JsonBytes))
    {
        if(RecoveryCredentials576.Assert(document.RootElement,credentials).SchoolId!=school||document.RootElement.GetProperty("studentAttachments292").GetArrayLength()!=rows)
            throw new Exception("Imported credentials, identity or rows changed at lazy cold reopen.");
    }
    if(projected.Seed is null||projected.LazyBlobs723?.Count!=rows||projected.JsonBytes.LongLength>32*MiB||retained>96*MiB||progress<sizeMiB*MiB)
        throw new Exception("Imported school did not reopen through a bounded verified projection.");
    var image=JsonNode.Parse(projected.JsonBytes)!;
    var changed=new JsonObject{["version"]=1,["requestId"]="MAPPED723-"+Guid.NewGuid().ToString("N"),["baseSha"]=projected.Seed.receipt.sha,["schoolId"]=school,["isDemo"]=false,["changes"]=new JsonArray(new JsonObject{["path"]=new JsonArray("settings","counter"),["kind"]="replace",["json"]="1"})};
    SchoolSqliteWorkspaceStore.SaveParts403(databasePath,Encoding.UTF8.GetBytes(changed.ToJsonString()),school,false,"after-import",e=>e.GetProperty("settings").GetProperty("schoolCode").GetString()==school);
    var reopen=SchoolSqliteWorkspaceStore.TryReadForUi447(databasePath,96*MiB,true)!;
    if(JsonNode.Parse(reopen.JsonBytes)!["settings"]!["counter"]!.GetValue<int>()!=1||reopen.LazyBlobs723!.Count!=rows)throw new Exception("Imported school could not save and cold reopen safely.");
    var lastSha=image["studentAttachments292"]![rows-1]!["data"]!["$schoolLazyBlob723"]!.GetValue<string>();
    if(Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(SchoolSqliteWorkspaceStore.ReadUiBlob723(databasePath,school,false,reopen.LazyBlobs723,lastSha)))).ToLowerInvariant()!=lastSha)
        throw new Exception("Imported attachment changed after a metadata save.");
    var cache=Directory.CreateDirectory(Path.Combine(root,"cache")).FullName;
    var exported=await SchoolSqliteWorkspaceStore.StagePortableBackupAsync(databasePath,school,cache,maximum,
        key=>throw new Exception("Unexpected portal attachment reference in this school."));
    using(var encoded=exported.File)
    {
        // Simulate an external document provider, reopen the saved file and verify every decrypted byte.
        var saved=Path.Combine(root,"updated.smedb");
        await VerifiedDocumentWrite461.WriteProviderFile723Async(()=>File.Create(saved),()=>File.OpenRead(saved),encoded.Path,()=>true);
        using var updated=File.OpenRead(saved);
        using var expectedHash=SHA256.Create();using var actualHash=SHA256.Create();
        using var expectedBytes=new CryptoStream(Stream.Null,expectedHash,CryptoStreamMode.Write,true);
        using var actualBytes=new CryptoStream(Stream.Null,actualHash,CryptoStreamMode.Write,true);
        SchoolSqliteWorkspaceStore.WriteVerified720(databasePath,expectedBytes,maximum);
        BackupCodec.DecodeToStream723(updated,actualBytes,maximum);
        expectedBytes.FlushFinalBlock();actualBytes.FlushFinalBlock();
        if(!CryptographicOperations.FixedTimeEquals(expectedHash.Hash!,actualHash.Hash!))throw new Exception("External backup lost committed changes or attachments.");
    }
    if(Directory.EnumerateFileSystemEntries(cache).Any())throw new Exception("Completed export left staging files.");
    var id=Guid.NewGuid().ToString("N");
    string[] leftovers=["IndependentRestore574-"+id+".smedb","PortableRestore406-"+id+".smedb","RecoveryInput387-"+id+".smrec","portable-backup723-"+id+".tmp"];
    string[] preserved=["school.smedb","RecoveryInput387-original.smrec","IndependentRestore574-"+id+".smedb.old","School-Recovery-today.smrec"];
    foreach(var filename in leftovers.Concat(preserved))File.WriteAllText(Path.Combine(cache,filename),"fixture");
    var nested=Directory.CreateDirectory(Path.Combine(cache,"documents")).FullName;
    File.WriteAllText(Path.Combine(nested,leftovers[0]),"user selected file");
    BackupCache.RemoveInterruptedFiles(cache);
    if(leftovers.Any(n=>File.Exists(Path.Combine(cache,n))) || preserved.Any(n=>!File.Exists(Path.Combine(cache,n))) ||
       !File.Exists(Path.Combine(nested,leftovers[0])))throw new Exception("Cold start cleanup crossed its ownership boundary.");
    var count=Directory.GetDirectories(spaces).Length;
    using(var bad=new FileStream(archive,FileMode.Open,FileAccess.Write))bad.SetLength(bad.Length-1);
    try{LegacyRecovery387.RestoreSeparate(archive,spaces,maximum,false,school,credentials576:credentials);throw new Exception("Truncated backup accepted.");}
    catch(Exception error)when(error is EndOfStreamException or InvalidDataException){}
    if(Directory.GetDirectories(spaces).Length!=count||!File.Exists(databasePath))throw new Exception("Truncated recovery changed a committed school.");
    Console.WriteLine(JsonSerializer.Serialize(new{ok=true,syntheticOnly=true,productionDataRead=false,plainBytes=length,rows,projectionBytes=projected.JsonBytes.LongLength,retainedManagedBytes=Math.Max(0,retained),peakWorkingSetBytes=Process.GetCurrentProcess().PeakWorkingSet64,elapsedSeconds=clock.Elapsed.TotalSeconds,sizeMiB,savedBackupVerified=true,cacheOwnershipVerified=true,scope="Authenticated mapped restore, full hash, original credential, lazy cold reopen, metadata save and truncation rollback; no five-GiB import claim"}));
}
finally{Directory.Delete(root,true);}
