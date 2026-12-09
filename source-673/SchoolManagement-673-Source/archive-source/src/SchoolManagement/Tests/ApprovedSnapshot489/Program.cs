using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using Microsoft.Data.Sqlite;
using SchoolManagement.Mobile;

var home489=Path.GetFullPath(args.Length>0?args[0]:Path.Combine(Path.GetTempPath(),"ApprovedSnapshot489-"+Guid.NewGuid().ToString("N")));
var data489=Path.Combine(home489,"original");var work489=Path.Combine(home489,"work");var spaces489=Path.Combine(home489,"restored");
Directory.CreateDirectory(data489);Directory.CreateDirectory(work489);SchoolStorage.AppDataDirectory=data489;
const string school="SCH-SNAPSHOT489",other="SCH-OTHER489",endpoint="https://snapshot.fixture.invalid/api/sync";
var key=Convert.ToBase64String(RandomNumberGenerator.GetBytes(48));var checks=new List<string>();
void Check(bool valid,string message){if(!valid)throw new Exception(message);checks.Add(message);Console.WriteLine("PASS "+message);}
void Reject(Action action,string message){try{action();}catch(Exception e)when(e is IOException or InvalidDataException or CryptographicException or JsonException or OperationCanceledException){Check(true,message);return;}throw new Exception("Expected refusal: "+message);}
var change=new JsonObject{["path"]=new JsonArray("users",new JsonObject{["id"]="TEACHER489"},"name"),["beforeExists"]=true,["before"]="Old",["afterExists"]=true,["after"]="Local pending"};
var payload=new JsonObject{["changes"]=new JsonArray(change)};var wire=payload.ToJsonString();
var document=new JsonObject{
 ["settings"]=new JsonObject{["schoolCode"]=school,["syncUrl"]=endpoint,["workspaceOfficialAuthenticated"]=true},
 ["users"]=new JsonArray(new JsonObject{["id"]="ADMIN489",["username"]="manager489",["role"]="admin",["active"]=true},new JsonObject{["id"]="TEACHER489",["username"]="teacher489",["role"]="teacher",["name"]="Local pending"}),
 ["students"]=new JsonArray(new JsonObject{["id"]="ST489",["name"]="Original student"}),
 ["v12"]=new JsonObject{["tenant"]=new JsonObject{["schoolId"]=school,["endpoint"]=endpoint,["registered"]=true,["revision"]=1},["operationCount"]=5},
 ["_localSyncAck317"]=new JsonObject{["version"]=1,["schoolId"]=school,["endpoint"]=endpoint,["userId"]="ADMIN489",["deviceId"]="DEVICE489",["operations"]=new JsonArray(new JsonObject{["operationId"]="OP489-ORIGINAL",["entityType"]="users",["entityId"]="TEACHER489",["action"]="Update",["payload"]=payload,["payloadJson"]=wire,["payloadHash"]=Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(wire))).ToLowerInvariant(),["createdAt"]="2026-11-04T00:00:00Z",["baseRevision"]=1,["status"]="RetryWaiting"}),["groups"]=new JsonArray(new JsonObject{["operationIds"]=new JsonArray("OP489-ORIGINAL"),["changes"]=new JsonArray(change.DeepClone()),["kind"]="data",["completed"]=false})}
};
var activePath=SchoolSqliteWorkspaceStore.DatabasePath(data489,"official-489.json");var otherPath=SchoolSqliteWorkspaceStore.DatabasePath(data489,"other-489.json");
SchoolSqliteWorkspaceStore.Save(activePath,Encoding.UTF8.GetBytes(document.ToJsonString()),school,false,"approved-before489");
var foreign=document.DeepClone();foreign["settings"]!["schoolCode"]=other;foreign["v12"]!["tenant"]!["schoolId"]=other;foreign["_localSyncAck317"]!["schoolId"]=other;foreign["users"]![1]!["name"]="OTHER SCHOOL PRIVATE SENTINEL 489";
SchoolSqliteWorkspaceStore.Save(otherPath,Encoding.UTF8.GetBytes(foreign.ToJsonString()),other,false,"other-school489");
var foreignBefore=SHA256.HashData(SchoolSqliteWorkspaceStore.TryRead(otherPath)!);
// Keep WAL open while reading the real committed transaction. The helper must
// not copy raw .db/-wal files independently or mix school snapshots.
using var held=new SqliteConnection(new SqliteConnectionStringBuilder{DataSource=activePath,Pooling=false}.ToString());held.Open();
using(var wal=held.CreateCommand()){wal.CommandText="PRAGMA journal_mode=WAL; PRAGMA wal_autocheckpoint=0;";wal.ExecuteNonQuery();}
using var heldSnapshot=held.BeginTransaction(deferred:true);
using(var heldRead=held.CreateCommand()){heldRead.Transaction=heldSnapshot;heldRead.CommandText="SELECT count(*) FROM workspace_snapshot";heldRead.ExecuteScalar();}
document["students"]![0]!["name"]="Newest committed WAL student";
SchoolSqliteWorkspaceStore.Save(activePath,Encoding.UTF8.GetBytes(document.ToJsonString()),school,false,"committed-in-wal489");
Check(File.Exists(activePath+"-wal")&&new FileInfo(activePath+"-wal").Length>32,"latest committed school edit remains in an actual uncheckpointed WAL while backup reads");
var read=SchoolSqliteWorkspaceStore.ReadCommittedBackup403(activePath,school,32L*1024*1024);
Check(JsonNode.DeepEquals(JsonNode.Parse(read.Bytes),document),"WAL-backed committed snapshot equals the current school document");
var receipt=ApprovedSnapshotBackup489.Create(data489,work489,key,read.Bytes,school,"ADMIN489",endpoint,3);
var archive=Path.Combine(data489,"RecoveryBackups387",receipt.BackupId+".smrec");
Check(File.Exists(archive)&&receipt.Files==1,"retained encrypted archive contains exactly one scoped portable workspace");
Check(ApprovedSnapshotBackup489.Read(data489,receipt.BackupId,school)==receipt,"archive bytes and SHA are checked against their retained index");
var extracted=RecoveryArchive387.RestoreSeparate(archive,Path.Combine(home489,"inspection"),key);
Check(Directory.EnumerateFiles(extracted.Path,"*",SearchOption.AllDirectories).Select(Path.GetFileName).SequenceEqual(new[]{"SchoolWorkspace.smedb"}),"archive contains no other-school database or shared AppData files");
using(var input=File.OpenRead(Path.Combine(extracted.Path,"SchoolWorkspace.smedb"))){var portable=BackupCodec.DecodeStream411(input,32L*1024*1024);Check(JsonNode.DeepEquals(JsonNode.Parse(portable),document),"decrypted backup contains the original whole school and immutable pending outbox");CryptographicOperations.ZeroMemory(portable);}
// The rollback archive must remain portable when its payload crosses several
// authenticated frames. Inspect the saved artifact through the existing reader,
// including its mandatory final authentication tag, rather than a helper mock.
var framedDocument730=document.DeepClone();framedDocument730["syntheticPayload730"]=new string('q',2*1024*1024+17);
var framedPlain730=Encoding.UTF8.GetBytes(framedDocument730.ToJsonString());
try
{
 var framedReceipt730=ApprovedSnapshotBackup489.Create(data489,work489,key,framedPlain730,school,"ADMIN489",endpoint,3);
 var framedArchive730=Path.Combine(data489,"RecoveryBackups387",framedReceipt730.BackupId+".smrec");
 var framedExtract730=RecoveryArchive387.RestoreSeparate(framedArchive730,Path.Combine(home489,"framed-inspection730"),key);
 var framedPath730=Path.Combine(framedExtract730.Path,"SchoolWorkspace.smedb");
 using(var input=File.OpenRead(framedPath730))
 {
  var header730=new byte[8];input.ReadExactly(header730);Check(header730.AsSpan().SequenceEqual("SMEDB406"u8),"rollback payload uses the existing authenticated streaming backup format");input.Position=0;
  var decoded730=BackupCodec.DecodeStream411(input,framedPlain730.LongLength);
  try{Check(decoded730.AsSpan().SequenceEqual(framedPlain730),"multi-frame rollback preserves every portable byte including the original pending journal");}finally{CryptographicOperations.ZeroMemory(decoded730);}
 }
 using(var truncated730=new FileStream(framedPath730,FileMode.Open,FileAccess.Write,FileShare.None))truncated730.SetLength(truncated730.Length-1);
 Reject(()=>{using var input=File.OpenRead(framedPath730);BackupCodec.DecodeStream411(input,framedPlain730.LongLength);},"missing final authentication bytes cannot become an accepted rollback payload");
}
finally{CryptographicOperations.ZeroMemory(framedPlain730);}
var newer=document.DeepClone();newer["students"]!.AsArray().Add(new JsonObject{["id"]="ST-NEWER489",["name"]="Created after backup"});newer["users"]![1]!["name"]="Newest local work";
SchoolSqliteWorkspaceStore.Save(activePath,Encoding.UTF8.GetBytes(newer.ToJsonString()),school,false,"newer-work489");
var newerHash=SHA256.HashData(SchoolSqliteWorkspaceStore.TryRead(activePath)!);
var restored=ApprovedSnapshotBackup489.RestoreSeparate(data489,work489,spaces489,key,receipt.BackupId,school,endpoint,32L*1024*1024);
var restoredPath=SchoolSqliteWorkspaceStore.DatabasePath(restored.Path,WorkspacePolicy.OfficialFile);var reopened=SchoolSqliteWorkspaceStore.TryRead(restoredPath)!;
Check(JsonNode.DeepEquals(JsonNode.Parse(reopened),document),"restored SQLite is actually reopened and matches the complete pre-download snapshot");
Check(JsonNode.DeepEquals(JsonNode.Parse(reopened)!["_localSyncAck317"],document["_localSyncAck317"]),"operation ID, payload bytes, hash, status, group and base revision survive restore unchanged");
Check(SHA256.HashData(SchoolSqliteWorkspaceStore.TryRead(activePath)!).SequenceEqual(newerHash),"separate restore retains all newer work in the original database");
Check(SHA256.HashData(SchoolSqliteWorkspaceStore.TryRead(otherPath)!).SequenceEqual(foreignBefore),"other school SQLite data is unchanged");
Reject(()=>ApprovedSnapshotBackup489.RestoreSeparate(data489,work489,spaces489,key,receipt.BackupId,other,endpoint,32L*1024*1024),"wrong-school restoration is refused");
Reject(()=>ApprovedSnapshotBackup489.RestoreSeparate(data489,work489,spaces489,key,receipt.BackupId,school,"https://foreign.fixture.invalid/api/sync",32L*1024*1024),"foreign endpoint cannot inherit recovered authority");
Reject(()=>ApprovedSnapshotBackup489.RestoreSeparate(data489,work489,spaces489,Convert.ToBase64String(RandomNumberGenerator.GetBytes(48)),receipt.BackupId,school,endpoint,32L*1024*1024),"wrong encryption key cannot restore any database");
Reject(()=>ApprovedSnapshotBackup489.Create(data489,work489,key,read.Bytes,school,"ADMIN489",endpoint,3,availableBytes:1),"insufficient space rejects before publication or any source change");
var publishedBefore730=Directory.EnumerateFiles(Path.Combine(data489,"RecoveryBackups387"),"*.json").Count();
using(var cancelled=new CancellationTokenSource()){cancelled.Cancel();Reject(()=>ApprovedSnapshotBackup489.Create(data489,work489,key,read.Bytes,school,"ADMIN489",endpoint,3,cancelled.Token),"cancellation never reports a completed backup");}
Check(Directory.EnumerateFiles(Path.Combine(data489,"RecoveryBackups387"),"*.json").Count()==publishedBefore730,"cancelled streaming backup does not publish a partial rollback receipt");
var archiveBytes=File.ReadAllBytes(archive);archiveBytes[^5]^=0x31;File.WriteAllBytes(archive,archiveBytes);
Reject(()=>ApprovedSnapshotBackup489.RestoreSeparate(data489,work489,spaces489,key,receipt.BackupId,school,endpoint,32L*1024*1024),"tampered archive fails its byte hash before restoration");
Check(SHA256.HashData(SchoolSqliteWorkspaceStore.TryRead(activePath)!).SequenceEqual(newerHash)&&SchoolStorage.AppDataDirectory==data489,"all failure paths preserve current SQLite and selected workspace");
Check(!Directory.EnumerateDirectories(Path.Combine(work489,"RecoveryWork387")).Any(),"temporary plaintext/portable staging is removed after success and failure");
File.WriteAllText(Path.Combine(home489,"results489.json"),JsonSerializer.Serialize(new{passed=checks.Count,checks},new JsonSerializerOptions{WriteIndented=true}));
Console.WriteLine("APPROVED_SNAPSHOT_489_PASS "+checks.Count);
