using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using SchoolManagement.Mobile;

if(args.Length==3 && args[0]=="--read731")
{
    var path731=SchoolSqliteWorkspaceStore.DatabasePath(Path.Combine(Path.GetFullPath(args[1]),"original"),WorkspacePolicy.OfficialFile);
    var actual731=SchoolSqliteWorkspaceStore.TryRead(path731)??throw new InvalidDataException("Synthetic workspace missing");
    using var document731=JsonDocument.Parse(actual731);
    if(WorkspacePolicy.School(document731.RootElement)!="SCH-BACKUPAB")throw new InvalidDataException("Synthetic school only");
    await File.WriteAllBytesAsync(args[2],actual731);
    Console.WriteLine("PORTABLE731_ORIGINAL_SQLITE_READ_PASSED");
    return;
}

// Synthetic HTTP recovery adapter: the input is the exact original fixture or
// the exact snapshot downloaded from the isolated test server. No connection
// identity is rewritten here and no native/server acknowledgement is invented.
if(args.Length==4 && args[0]=="--roundtrip731")
{
    var work731=Path.GetFullPath(args[1]);
    if(Directory.Exists(work731))throw new InvalidDataException("Fresh synthetic roundtrip directory required");
    var bytes731=File.ReadAllBytes(args[2]);
    if(bytes731.LongLength>32L*1024*1024)throw new InvalidDataException("Bounded synthetic fixture required");
    var input731=JsonNode.Parse(bytes731)!.AsObject();
    if(input731["settings"]?["schoolCode"]?.ToString()!="SCH-BACKUPAB" ||
       input731["users"] is not JsonArray users731 ||
       !users731.Any(user=>user?["username"]?.ToString()=="qaadmin"))
        throw new InvalidDataException("Synthetic recovery school only");
    Directory.CreateDirectory(work731);
    SchoolStorage.AppDataDirectory=Path.Combine(work731,"original");
    Directory.CreateDirectory(SchoolStorage.AppDataDirectory);
    var original731=SchoolSqliteWorkspaceStore.DatabasePath(SchoolStorage.AppDataDirectory,WorkspacePolicy.OfficialFile);
    SchoolSqliteWorkspaceStore.Save(original731,bytes731,"SCH-BACKUPAB",false,"synthetic-roundtrip731");
    var committed731=SchoolSqliteWorkspaceStore.ReadCommittedBackup403(original731,"SCH-BACKUPAB",32L*1024*1024);
    var archive731=Path.Combine(work731,"School_Backup_731.smedb");
    using(var plain731=new MemoryStream(committed731.Bytes,false))
    using(var encoded731=new FileStream(archive731,FileMode.CreateNew,FileAccess.Write,FileShare.None))
        BackupCodec.EncodeTo723(plain731,encoded731,committed731.Bytes.LongLength,32L*1024*1024);
    var endpoint731=input731["settings"]?["syncUrl"]?.ToString();
    var restored731=LegacyRecovery387.RestoreSeparate(archive731,Path.Combine(work731,"restored"),32L*1024*1024,false,"SCH-BACKUPAB",endpoint731);
    var actual731=SchoolSqliteWorkspaceStore.TryRead(SchoolSqliteWorkspaceStore.DatabasePath(restored731.Path,WorkspacePolicy.OfficialFile))!;
    if(!JsonNode.DeepEquals(input731,JsonNode.Parse(actual731)))
        throw new InvalidDataException("Exact downloaded/original school differs after SQLite restore");
    if(!JsonNode.DeepEquals(input731,JsonNode.Parse(SchoolSqliteWorkspaceStore.TryRead(original731)!)))
        throw new InvalidDataException("Original SQLite workspace changed during separate restore");
    await File.WriteAllBytesAsync(args[3],actual731);
    Console.WriteLine("PORTABLE731_EXACT_SQLITE_ROUNDTRIP_PASSED");
    return;
}

if(args.Length==3 && args[0]=="--restore689")
{
    var spaces=Path.GetFullPath(args[2]);
    var archive=Path.GetFullPath(args[1]);
    const long max=512L*1024*1024;
    var size=new FileInfo(archive).Length;
    var restored689=LegacyRecovery387.RestoreSeparate(archive,spaces,max,false,"SCH-BACKUPAB",credentials576:new("qaadmin","SyntheticOwnerPassword576!","SyntheticOldRecoveryToken576-12345"));
    var school689=LegacyRecovery387.PrepareForReconnect574(restored689.Path,max);
    if(school689!="SCH-BACKUPAB")throw new InvalidDataException();
    var path=SchoolSqliteWorkspaceStore.DatabasePath(restored689.Path,WorkspacePolicy.OfficialFile);
    var snapshot689=SchoolSqliteWorkspaceStore.TryReadForUi447(path,max)??throw new InvalidDataException("No startup snapshot689");
    using var recovered689=JsonDocument.Parse(snapshot689.JsonBytes);
    var root=recovered689.RootElement;
    var docs=root.GetProperty("studentDocuments");
    if(docs.GetArrayLength()!=size/(1024*1024)||root.GetProperty("students")[0].GetProperty("id").GetString()!="ST-461"||
       root.GetProperty("invoices")[0].GetProperty("paid").GetInt32()!=40||root.GetProperty("_localSyncAck317").GetProperty("operations").GetArrayLength()!=2)
       throw new InvalidDataException("Incorrect data after local restore");
    Console.WriteLine($"Verified local SQLite restore, original school689, pending queue and UI startup: {size} bytes");
    return;
}
// Synthetic integration bridge: produce and restore the actual portable file
// before passing its verified data to the isolated PostgreSQL acceptance test.
if(args.Length==4 && args[0]=="--roundtrip570")
{
    var work=Path.GetFullPath(args[1]);Directory.CreateDirectory(work);
    var input=JsonNode.Parse(File.ReadAllBytes(args[2]))!.AsObject();
    const string fixtureSchool="SCH-RESTOREZZ";
    if(input["settings"]?["schoolCode"]?.ToString()!=fixtureSchool)throw new InvalidDataException("Synthetic fixture only");
    var originalFolder=Path.Combine(work,"original");Directory.CreateDirectory(originalFolder);
    var path=SchoolSqliteWorkspaceStore.DatabasePath(originalFolder,WorkspacePolicy.OfficialFile);
    SchoolSqliteWorkspaceStore.Save(path,Encoding.UTF8.GetBytes(input.ToJsonString()),fixtureSchool,false,"source570");
    var committed=SchoolSqliteWorkspaceStore.ReadCommittedBackup403(path,fixtureSchool,64L*1024*1024);
    var file=Path.Combine(work,"School_Backup_570.smedb");await VerifiedDocumentWrite461.WriteAtomicAsync(file,BackupCodec.Encode(committed.Bytes));
    var restored570=LegacyRecovery387.RestoreSeparate(file,Path.Combine(work,"restored"),64L*1024*1024,false,fixtureSchool,"https://synthetic.invalid/api/sync");
    var actual=SchoolSqliteWorkspaceStore.TryRead(SchoolSqliteWorkspaceStore.DatabasePath(restored570.Path,WorkspacePolicy.OfficialFile))!;
    if(!JsonNode.DeepEquals(input,JsonNode.Parse(actual)))throw new InvalidDataException("Complete restored school differs");
    await File.WriteAllBytesAsync(args[3],actual);
    Console.WriteLine("PORTABLE570_COMPLETE_SQLITE_ROUNDTRIP_PASSED");
    return;
}
// Test-only encoder for independently packed synthetic recovery fixtures.
if(args.Length==3 && args[0]=="--encode578")
{
    var json=File.ReadAllBytes(args[1]);
    using var doc=JsonDocument.Parse(json);
    if(doc.RootElement.GetProperty("settings").GetProperty("schoolCode").GetString()!="SCH-BACKUPAB")throw new InvalidDataException("Synthetic fixture only");
    File.WriteAllBytes(args[2],BackupCodec.Encode(json));return;
}
var directory=Path.GetFullPath(args.Length>0?args[0]:Path.Combine(Path.GetTempPath(),"SchoolBackup461-"+Guid.NewGuid().ToString("N")));
Directory.CreateDirectory(directory);SchoolStorage.AppDataDirectory=Path.Combine(directory,"original");Directory.CreateDirectory(SchoolStorage.AppDataDirectory);
var results=new List<string>();void Check(bool value,string name){if(!value)throw new Exception(name);results.Add(name);Console.WriteLine("PASS "+name);}
async Task Throws(Func<Task> action,string name){try{await action();}catch(Exception e)when(e is IOException or InvalidDataException or InvalidOperationException or CryptographicException or JsonException){Check(true,name);return;}throw new Exception("Expected rejection: "+name);}
var school="SCH-BACKUPAB";var logical="https://192.168.41.20:47435/api/sync";
var data=new JsonObject{
 ["settings"]=new JsonObject{["schoolCode"]=school,["schoolName"]="Synthetic backup school",["workspaceOfficialAuthenticated"]=true,["syncUrl"]=logical,["offlineAccount"]=new JsonObject{["schoolId"]=school,["username"]="qaadmin"}},
 ["users"]=new JsonArray(new JsonObject{["id"]="admin",["username"]="qaadmin",["role"]="admin",["active"]=true}),
 ["invoices"]=new JsonArray(new JsonObject{["id"]="INV-461",["studentId"]="ST-461",["total"]=100,["paid"]=40}),
 ["payments"]=new JsonArray(new JsonObject{["id"]="PAY-461",["invoiceId"]="INV-461",["amount"]=40}),
 ["financialVouchers"]=new JsonArray(new JsonObject{["id"]="RV-461",["kind"]="receipt",["amount"]=40}),
 ["v12"]=new JsonObject{["tenant"]=new JsonObject{["schoolId"]=school,["endpoint"]=logical,["registered"]=true,["revision"]=4},["operationCount"]=8},
 ["_localSyncAck317"]=new JsonObject{["schoolId"]=school,["endpoint"]=logical,["deviceId"]="SYNTHETIC-RESTORE-DEVICE",["operations"]=new JsonArray(
 new JsonObject{["operationId"]="OP-461-PENDING",["payloadHash"]=new string('a',64),["status"]="Pending",["baseRevision"]=3,["entity"]="financialVouchers",["recordId"]="RV-PENDING"},
 new JsonObject{["operationId"]="OP-461-OLD-ACK",["payloadHash"]=new string('b',64),["status"]="Acknowledged",["serverRevision"]=4,["entity"]="payments",["recordId"]="PAY-461"})}
};
foreach(var op in data["_localSyncAck317"]!["operations"]!.AsArray().OfType<JsonObject>())
{
    op["payload"]=new JsonObject{["transactionId"]="SYNTHETIC-TX-"+op["operationId"],["changes"]=new JsonArray(new JsonObject{["type"]="set",["path"]=new JsonArray("financialVouchers"),["value"]=data["financialVouchers"]!.DeepClone()})};
    op["payloadJson"]=op["payload"]!.ToJsonString();
    op["payloadHash"]=Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(op["payloadJson"]!.ToString()))).ToLowerInvariant();
}
// 576: the existing original fixture remains unchanged. Make a separate
// password-protected test identity with the same real backup codec.
var secured576=(JsonObject)data.DeepClone();
var originalToken576="SyntheticOldRecoveryToken576-12345";
var pass576="SyntheticOwnerPassword576!";
var salt576="0123456789abcdef0123456789abcdef";
secured576["settings"]!["fixedSecurityCode"]=originalToken576;
secured576["settings"]!["syncToken"]=originalToken576;
secured576["users"]![0]!["passwordSalt"]=salt576;
secured576["users"]![0]!["passwordHash"]="PBKDF2-SHA256$600000$"+Convert.ToHexString(Rfc2898DeriveBytes.Pbkdf2(pass576,Encoding.UTF8.GetBytes(salt576),600000,HashAlgorithmName.SHA256,32)).ToLowerInvariant();
var credentialBackup576=Path.Combine(directory,"credential576.smedb");
File.WriteAllBytes(credentialBackup576,BackupCodec.Encode(Encoding.UTF8.GetBytes(secured576.ToJsonString())));
File.WriteAllText(Path.Combine(directory,"synthetic-credentials578.json"),secured576.ToJsonString());
var right576=new RecoveryCredentials576.Input("qaadmin",pass576,originalToken576);
foreach(var bad576 in new[]{right576 with {Username="teacher"},right576 with {Password="wrong"},right576 with {SecurityCode="WrongOriginalToken576-12345"}})
{
    var refused576=Path.Combine(directory,"refused576-"+Guid.NewGuid().ToString("N"));
    bool rejected576=false;
    try{LegacyRecovery387.RestoreSeparate(credentialBackup576,refused576,32L*1024*1024,false,credentials576:bad576);}
    catch(UnauthorizedAccessException){rejected576=true;}
    Check(rejected576&&!Directory.Exists(refused576),"576 wrong manager/password/security code is refused before writing a workspace");
}
var verified576=LegacyRecovery387.RestoreSeparate(credentialBackup576,Path.Combine(directory,"verified576"),32L*1024*1024,false,credentials576:right576);
Check(JsonNode.DeepEquals(secured576,JsonNode.Parse(SchoolSqliteWorkspaceStore.TryRead(SchoolSqliteWorkspaceStore.DatabasePath(verified576.Path,WorkspacePolicy.OfficialFile))!)),"576 correct original manager/password/security code restores exact full school without dropping old journals");
var scoped576=(JsonObject)secured576.DeepClone();scoped576["settings"]!["officeScoped"]=true;
using(var scopedDoc576=JsonDocument.Parse(scoped576.ToJsonString()))
{
    bool refused=false;try{RecoveryCredentials576.Assert(scopedDoc576.RootElement,right576);}catch(InvalidDataException){refused=true;}
    Check(refused,"576 scoped account copy cannot become a full-school recovery");
}
var bytes=Encoding.UTF8.GetBytes(data.ToJsonString());var originalDb=SchoolSqliteWorkspaceStore.DatabasePath(SchoolStorage.AppDataDirectory,WorkspacePolicy.OfficialFile);
SchoolSqliteWorkspaceStore.Save(originalDb,bytes,school,false,"synthetic-before");var original=SchoolSqliteWorkspaceStore.TryRead(originalDb)!;var originalHash=SHA256.HashData(original);
var snapshot=SchoolSqliteWorkspaceStore.ReadCommittedBackup403(originalDb,school,32L*1024*1024);
var encoded=BackupCodec.Encode(snapshot.Bytes);var backup=Path.Combine(directory,"School_Backup.smedb");await VerifiedDocumentWrite461.WriteAtomicAsync(backup,encoded);
var restored=LegacyRecovery387.RestoreSeparate(backup,Path.Combine(directory,"spaces"),32L*1024*1024,false,school);
var read=SchoolSqliteWorkspaceStore.TryRead(SchoolSqliteWorkspaceStore.DatabasePath(restored.Path,WorkspacePolicy.OfficialFile))!;
Check(JsonNode.DeepEquals(data,JsonNode.Parse(read)),"actual SQLite backup/restore preserves complete snapshot");
var recovered=JsonNode.Parse(read)!;
Check(JsonNode.DeepEquals(data["_localSyncAck317"],recovered["_localSyncAck317"]),"old ACK and pending operation IDs/hashes/revisions survive unchanged");
Check(JsonNode.DeepEquals(data["payments"],recovered["payments"])&&JsonNode.DeepEquals(data["financialVouchers"],recovered["financialVouchers"]),"restoration does not create or replay financial entries");
await Throws(()=>Task.Run(()=>LegacyRecovery387.RestoreSeparate(backup,Path.Combine(directory,"wrong-school"),32L*1024*1024,false,"SCH-OTHERAB")),"different-school backup is rejected before activation");
var inconsistent=data.DeepClone();inconsistent["v12"]!["tenant"]!["schoolId"]="SCH-OTHERAB";var inconsistentFile=Path.Combine(directory,"inconsistent.smedb");await File.WriteAllBytesAsync(inconsistentFile,BackupCodec.Encode(Encoding.UTF8.GetBytes(inconsistent.ToJsonString())));
await Throws(()=>Task.Run(()=>LegacyRecovery387.RestoreSeparate(inconsistentFile,Path.Combine(directory,"inconsistent"),32L*1024*1024,false,school)),"inconsistent internal school identities are rejected");
var publicEndpoint="https://school-a.fixture.invalid/api/sync";
var publicData=data.DeepClone();publicData["settings"]!["syncUrl"]=publicEndpoint;publicData["v12"]!["tenant"]!["endpoint"]=publicEndpoint;publicData["_localSyncAck317"]!["endpoint"]=publicEndpoint;
var publicBackup=Path.Combine(directory,"public-school.smedb");await File.WriteAllBytesAsync(publicBackup,BackupCodec.Encode(Encoding.UTF8.GetBytes(publicData.ToJsonString())));
var publicRestore=LegacyRecovery387.RestoreSeparate(publicBackup,Path.Combine(directory,"public-valid"),32L*1024*1024,false,school,publicEndpoint);
Check(JsonNode.DeepEquals(publicData,JsonNode.Parse(SchoolSqliteWorkspaceStore.TryRead(SchoolSqliteWorkspaceStore.DatabasePath(publicRestore.Path,WorkspacePolicy.OfficialFile))!)),"public school without Hybrid metadata restores at its verified current endpoint");
var wrongPublicSpaces=Path.Combine(directory,"public-rejected-"+Guid.NewGuid().ToString("N"));var currentDirectory=SchoolStorage.AppDataDirectory;
await Throws(()=>Task.Run(()=>LegacyRecovery387.RestoreSeparate(publicBackup,wrongPublicSpaces,32L*1024*1024,false,school,"https://school-b.fixture.invalid/api/sync")),"same school with a different public endpoint is rejected before SQLite creation");
Check(!Directory.Exists(wrongPublicSpaces)&&SchoolStorage.AppDataDirectory==currentDirectory&&SHA256.HashData(SchoolSqliteWorkspaceStore.TryRead(originalDb)!).SequenceEqual(originalHash),"endpoint rejection leaves original database and active workspace unchanged");
var genericRecovery=LegacyRecovery387.RestoreSeparate(publicBackup,Path.Combine(directory,"standalone-recovery"),32L*1024*1024,false);
Check(Directory.Exists(genericRecovery.Path),"standalone StartupRecovery retains its explicit unbound recovery contract");
var independentSchool = LegacyRecovery387.PrepareForReconnect574(genericRecovery.Path,32L*1024*1024);
var independentlyRestored = JsonNode.Parse(SchoolSqliteWorkspaceStore.TryRead(SchoolSqliteWorkspaceStore.DatabasePath(genericRecovery.Path,WorkspacePolicy.OfficialFile))!)!;
Check(independentSchool==school&&independentlyRestored["settings"]!["schoolCode"]!.ToString()==school&&independentlyRestored["settings"]!["syncUrl"]!.ToString()==publicEndpoint,"disaster recovery keeps the backup identity and historic endpoint instead of adopting the current school");
Check(independentlyRestored["settings"]!["localRestoreAwaitingSyncSetup"]!.GetValue<bool>()&&!independentlyRestored["settings"]!["syncEnabled"]!.GetValue<bool>()&&!independentlyRestored["settings"]!["autoSync"]!.GetValue<bool>(),"independent recovery suspends sync until explicit reconnect");
foreach(var key in new[]{"users","invoices","payments","financialVouchers","v12","_localSyncAck317"})Check(JsonNode.DeepEquals(publicData[key],independentlyRestored[key]),"independent recovery retains complete "+key);
Check(SHA256.HashData(SchoolSqliteWorkspaceStore.TryRead(originalDb)!).SequenceEqual(originalHash),"independent recovery preserves previous workspace");
LegacyRecovery387.PrepareForReconnect574(genericRecovery.Path,32L*1024*1024);
var repeated = JsonNode.Parse(SchoolSqliteWorkspaceStore.TryRead(SchoolSqliteWorkspaceStore.DatabasePath(genericRecovery.Path,WorkspacePolicy.OfficialFile))!);
Check(JsonNode.DeepEquals(independentlyRestored,repeated),"recovery preparation is idempotent and keeps old sync preference");

var missingEndpoint=data.DeepClone();missingEndpoint["settings"]!.AsObject().Remove("syncUrl");missingEndpoint["v12"]!["tenant"]!.AsObject().Remove("endpoint");
var missingFile=Path.Combine(directory,"missing-endpoint.smedb");await File.WriteAllBytesAsync(missingFile,BackupCodec.Encode(Encoding.UTF8.GetBytes(missingEndpoint.ToJsonString())));
var missingSpaces=Path.Combine(directory,"missing-endpoint-"+Guid.NewGuid().ToString("N"));
await Throws(()=>Task.Run(()=>LegacyRecovery387.RestoreSeparate(missingFile,missingSpaces,32L*1024*1024,false,school,logical)),"bound restore rejects missing active endpoint even when an outbox endpoint exists");
var blankEndpoint=missingEndpoint.DeepClone();blankEndpoint["settings"]!["syncUrl"]="";blankEndpoint["settings"]!["syncApiUrl"]="";blankEndpoint["settings"]!["syncV6"]=new JsonObject{["endpoint"]=""};blankEndpoint["v12"]!["tenant"]!["endpoint"]="";blankEndpoint["_localSyncAck317"]!["endpoint"]="";
var blankFile=Path.Combine(directory,"blank-endpoint.smedb");await File.WriteAllBytesAsync(blankFile,BackupCodec.Encode(Encoding.UTF8.GetBytes(blankEndpoint.ToJsonString())));
var blankSpaces=Path.Combine(directory,"blank-endpoint-"+Guid.NewGuid().ToString("N"));
await Throws(()=>Task.Run(()=>LegacyRecovery387.RestoreSeparate(blankFile,blankSpaces,32L*1024*1024,false,school,logical)),"bound restore rejects blank endpoint declarations before SQLite creation");
Check(!Directory.Exists(missingSpaces)&&!Directory.Exists(blankSpaces)&&SchoolStorage.AppDataDirectory==currentDirectory&&SHA256.HashData(SchoolSqliteWorkspaceStore.TryRead(originalDb)!).SequenceEqual(originalHash),"missing and blank endpoint rejection preserve original data and workspace");
var emptyUnbound=LegacyRecovery387.RestoreSeparate(publicBackup,Path.Combine(directory,"empty-unbound-recovery"),32L*1024*1024,false,school,"");
Check(Directory.Exists(emptyUnbound.Path),"explicit empty unbound recovery retains its previous compatibility");
var corrupt=(byte[])encoded.Clone();corrupt[^5]^=0x31;var bad=Path.Combine(directory,"corrupt.smedb");await File.WriteAllBytesAsync(bad,corrupt);
await Throws(()=>Task.Run(()=>LegacyRecovery387.RestoreSeparate(bad,Path.Combine(directory,"corrupt"),32L*1024*1024,false,school)),"corrupted authenticated backup is rejected");
var truncated=Path.Combine(directory,"truncated.smedb");await File.WriteAllBytesAsync(truncated,encoded.AsSpan(0,encoded.Length-11).ToArray());
await Throws(()=>Task.Run(()=>LegacyRecovery387.RestoreSeparate(truncated,Path.Combine(directory,"truncated"),32L*1024*1024,false,school)),"truncated backup is rejected");
var oldFile=Path.Combine(directory,"atomic.smedb");await File.WriteAllBytesAsync(oldFile,encoded);var attempts=0;
await Throws(()=>VerifiedDocumentWrite461.WriteAtomicAsync(oldFile,BackupCodec.Encode(bytes),()=>++attempts<4),"workspace change during save cancels before atomic replacement");
Check(SHA256.HashData(await File.ReadAllBytesAsync(oldFile)).SequenceEqual(SHA256.HashData(encoded)),"failed replacement retains prior complete backup");
Check(!Directory.EnumerateFiles(directory,"atomic.smedb.*.tmp").Any(),"interrupted temporary file is cleaned");
await Throws(()=>VerifiedDocumentWrite461.WriteProviderAsync(()=>new MemoryStream(),()=>new MemoryStream(encoded.AsSpan(0,encoded.Length-1).ToArray()),encoded),"provider truncation fails read-back verification");
await Throws(()=>VerifiedDocumentWrite461.WriteProviderAsync(()=>new FailingWriteStream(),()=>new MemoryStream(encoded),encoded),"provider write failure is explicit");
Check(SHA256.HashData(SchoolSqliteWorkspaceStore.TryRead(originalDb)!).SequenceEqual(originalHash),"failed backups/restores leave original SQLite data unchanged");
var large=data.DeepClone();large["attachment"]="Z".PadRight(9*1024*1024,'Q');var largeBytes=Encoding.UTF8.GetBytes(large.ToJsonString());var largeEncoded=BackupCodec.Encode(largeBytes);
var largeFile=Path.Combine(directory,"chunked.smedb");await File.WriteAllBytesAsync(largeFile,largeEncoded);var largeRestored=LegacyRecovery387.RestoreSeparate(largeFile,Path.Combine(directory,"chunked"),32L*1024*1024,false,school);
Check(JsonNode.DeepEquals(large,JsonNode.Parse(SchoolSqliteWorkspaceStore.TryRead(SchoolSqliteWorkspaceStore.DatabasePath(largeRestored.Path,WorkspacePolicy.OfficialFile))!)),"large chunked format restores with full authenticated round-trip");
var profile=new HybridProfile435{SchoolId=school,AuthorityId="LAN435-"+new string('a',32),LocalEndpoint=logical,PrivateEndpoint="https://100.64.41.20:47435/api/sync",CertificateSha256=new string('b',64)};
HybridProfileStore435.Save(profile);
Check(HybridRestoreTrust461.PairedEndpoint747(school,logical)==null,"a saved VPN address alone does not authorize a backup endpoint");
SchoolApprovedAlias459.Confirm(profile);
Check(HybridRestoreTrust461.PairedEndpoint747(school,profile.PrivateEndpoint!)==logical,"the confirmed VPN route resolves to this installation's local school endpoint");
var vpnData=data.DeepClone();
vpnData["settings"]!["syncUrl"]=profile.PrivateEndpoint;vpnData["v12"]!["tenant"]!["endpoint"]=profile.PrivateEndpoint;
var vpnBytes=BackupCodec.Encode(Encoding.UTF8.GetBytes(vpnData.ToJsonString()));
using(var input=new MemoryStream(vpnBytes))
{
    var vpn=LegacyRecovery387.RestoreFromStream747(input,Path.Combine(directory,"vpn"),32L*1024*1024,false,school,logical,pairedEndpoint:HybridRestoreTrust461.PairedEndpoint747(school,logical));
    await HybridRestoreTrust461.PrepareAsync(SchoolStorage.AppDataDirectory,vpn.Path,school,32L*1024*1024,()=>true);
    var saved=JsonNode.Parse(SchoolSqliteWorkspaceStore.TryRead(SchoolSqliteWorkspaceStore.DatabasePath(vpn.Path,WorkspacePolicy.OfficialFile))!);
    Check(JsonNode.DeepEquals(saved,vpnData),"a VPN backup opened locally retains its records, original queue endpoint and ACKs");
}
await HybridRestoreTrust461.PrepareAsync(SchoolStorage.AppDataDirectory,restored.Path,school,32L*1024*1024,()=>true);
var previousDirectory=SchoolStorage.AppDataDirectory;SchoolStorage.AppDataDirectory=restored.Path;
Check(HybridProfileStore435.Read(school)==profile&&SchoolApprovedAlias459.Matches(profile),"same-school restore carries existing verified native trust and alias");
Check(!HybridInternetPolicy461.Enabled(profile),"restore does not enable an unverified internet mode");
SchoolStorage.AppDataDirectory=previousDirectory;
var foreignEndpoint=data.DeepClone();foreignEndpoint["settings"]!["syncUrl"]="https://192.168.41.22:47435/api/sync";var foreignFile=Path.Combine(directory,"wrong-endpoint.smedb");
await File.WriteAllBytesAsync(foreignFile,BackupCodec.Encode(Encoding.UTF8.GetBytes(foreignEndpoint.ToJsonString())));
var foreign=LegacyRecovery387.RestoreSeparate(foreignFile,Path.Combine(directory,"foreign-endpoint"),32L*1024*1024,false,school);
await Throws(()=>HybridRestoreTrust461.PrepareAsync(previousDirectory,foreign.Path,school,32L*1024*1024,()=>true),"same code with foreign endpoint cannot inherit trusted authority");
int reads=0;DocumentDestinationService.Pick=()=>Task.FromResult<Uri?>(null);
await AutomaticBackupService.ChooseCommitted406Async(false,school,()=>{reads++;return Task.FromResult((bytes.ToArray(),8L));},()=>true);
Check(reads==0,"cancelled destination picker performs no database read or encoding");
var picker=new TaskCompletionSource<Uri?>();DocumentDestinationService.Pick=()=>picker.Task;
var choose=AutomaticBackupService.ChooseCommitted406Async(false,school,()=>{reads++;return Task.FromResult((bytes.ToArray(),8L));},()=>true);
Check(reads==0&&!choose.IsCompleted,"destination opens before committed snapshot work");
picker.SetResult(new Uri(Path.Combine(directory,"chosen.smedb")));await choose;
Check(reads==1&&AutomaticBackupService.Enabled,"selected destination is verified before automatic backup becomes enabled");
await File.WriteAllTextAsync(Path.Combine(directory,"results.json"),JsonSerializer.Serialize(new{passed=results.Count,checks=results},new JsonSerializerOptions{WriteIndented=true}));
Console.WriteLine("BACKUP_RESTORE_461_PASS "+results.Count);
sealed class FailingWriteStream:MemoryStream
{
 public override ValueTask WriteAsync(ReadOnlyMemory<byte> buffer,CancellationToken cancellationToken=default)=>ValueTask.FromException(new IOException("Synthetic provider failure"));
}
