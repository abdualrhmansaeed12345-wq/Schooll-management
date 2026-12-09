using System.Diagnostics;
using System.Security.Cryptography;
using System.Text;
using System.Text.Encodings.Web;
using System.Text.Json;
using System.Text.Json.Nodes;
using Microsoft.Data.Sqlite;
using SchoolManagement.Mobile;

var root = Path.GetFullPath(Path.Combine(AppContext.BaseDirectory,"../../../../../"));
if (!File.Exists(Path.Combine(root,"SchoolManagement.Mobile.csproj"))) throw new Exception("Project root not found.");
var owned = Path.Combine(root,"artifacts/Sync447/StartupManifestSynthetic-"+Guid.NewGuid().ToString("N"));
Directory.CreateDirectory(owned);
EmptySchema719.Verify(owned);
if (args.Contains("--empty-schema719")) return;
const string school="SCH-STARTUP447";const long maximum=96L*1024*1024;
var checks=new List<string>();
var options=new JsonSerializerOptions{Encoder=JavaScriptEncoder.UnsafeRelaxedJsonEscaping};
void Check(bool pass,string name){if(!pass)throw new Exception(name);checks.Add(name);}
void Throws(Action action,string name){try{action();}catch(InvalidDataException){checks.Add(name);return;}throw new Exception(name);}
SqliteConnection Open(string path){var c=new SqliteConnection(new SqliteConnectionStringBuilder{DataSource=path,Pooling=false}.ToString());c.Open();return c;}
string Sha(byte[] bytes)=>Convert.ToHexString(SHA256.HashData(bytes)).ToLowerInvariant();
JsonObject Data()=>new(){["settings"]=new JsonObject{["schoolCode"]=school,["counter"]=0},["students"]=new JsonArray(Enumerable.Range(0,300).Select(i=>(JsonNode)new JsonObject{["id"]="S"+i,["name"]="Synthetic student "+i}).ToArray()),["v12"]=new JsonObject{["operationLedger"]=new JsonArray(),["empty"]=new JsonArray()},["_localSync302"]=new JsonObject{["schoolId"]=school,["endpoint"]="https://127.0.0.1:7463/api/sync",["revision"]=0,["changes"]=new JsonArray(),["baseDatabase"]=new JsonObject{["settings"]=new JsonObject{["schoolCode"]=school},["students"]=new JsonArray()}},["_localSyncAck317"]=new JsonObject{["version"]=1,["schoolId"]=school,["endpoint"]="https://127.0.0.1:7463/api/sync",["operations"]=new JsonArray(),["groups"]=new JsonArray(new JsonObject{["operationIds"]=new JsonArray(),["changes"]=new JsonArray()}),["history"]=new JsonArray()}};
string Seed(string name,JsonObject data){var path=Path.Combine(owned,name+".db3");SchoolSqliteWorkspaceStore.Save(path,JsonSerializer.SerializeToUtf8Bytes(data,options),school,false,"7");return path;}
string CurrentSha(string path){using var db=Open(path);using var q=db.CreateCommand();q.CommandText="SELECT sha256 FROM workspace_snapshot WHERE slot=1";return (string)q.ExecuteScalar()!;}
JsonObject Plan(SchoolSqliteWorkspaceStore.UiRead447 read,bool edit=false,bool editStudent=false,bool editAttachment=false){var input=Path.Combine(owned,Guid.NewGuid().ToString("N")+"-input.json");var output=Path.Combine(owned,Guid.NewGuid().ToString("N")+"-output.json");File.WriteAllText(input,JsonSerializer.Serialize(new{database=JsonNode.Parse(read.JsonBytes),seed=read.Seed,edit,editStudent,editAttachment},options));using var process=Process.Start(new ProcessStartInfo("node"){ArgumentList={Path.Combine(root,"Tests/StartupManifest447/plan.cjs"),input,output},RedirectStandardError=true,UseShellExecute=false,CreateNoWindow=true})!;var error=process.StandardError.ReadToEnd();process.WaitForExit();if(process.ExitCode!=0)throw new Exception(error);return JsonNode.Parse(File.ReadAllText(output))!.AsObject();}
void SavePlan(string path,JsonObject plan,string sequence="8")=>SchoolSqliteWorkspaceStore.SaveParts403(path,Encoding.UTF8.GetBytes(plan["request"]!.ToJsonString(options)),school,false,sequence,_=>true);
var path=Seed("cold",Data());var beforeSha=CurrentSha(path);
var read=SchoolSqliteWorkspaceStore.TryReadForUi447(path,maximum)!;
Check(read.Seed is not null,"storage311 returns a startup planning seed");
Check(read.Seed!.receipt.sha==beforeSha&&read.Seed.receipt.sequence=="7"&&read.Seed.receipt.schoolId==school&&!read.Seed.receipt.isDemo,"startup receipt is the exact stored snapshot identity");
Check(CurrentSha(path)==beforeSha,"startup read does not write or revise the snapshot");
var noChange=Plan(read);Check(noChange["request"]!["changes"]!.AsArray().Count==0,"actual JS planner sees no cold-start changes");
var small=Plan(read,edit:true);Check(small["request"]!["changes"]!.AsArray().Count==1&&(int)small["changedBytes"]!<512,"cold-start scalar edit is one tiny partial change");
SavePlan(path,small);using(var result=JsonDocument.Parse(SchoolSqliteWorkspaceStore.TryRead(path,maximum)!))Check(result.RootElement.GetProperty("settings").GetProperty("counter").GetInt32()==1,"cold-start tiny edit commits via the existing SQLite partial writer");
var stale=Plan(read,editStudent:true);Throws(()=>SavePlan(path,stale),"stale native snapshot SHA refuses a later writer's partial request");
Check(read.Seed.manifest.entries.Count>10,"nested baseline and ACK408 containers have individual manifest paths");
var blob=Data();blob["students"]![0]!["photo"]="data:image/png;base64,"+new string('A',2048);var blobPath=Seed("blob",blob);var blobRead=SchoolSqliteWorkspaceStore.TryReadForUi447(blobPath,maximum)!;var blobPlan=Plan(blobRead);Check(blobPlan["request"]!["changes"]!.AsArray().Count==0,"verified hydrated blob page is retained without unnecessary full rewrite");SavePlan(blobPath,blobPlan);Check(SchoolSqliteWorkspaceStore.TryRead(blobPath,maximum)!.Length>0,"conservative blob rewrite remains valid");
var attachmentFixture=Data();attachmentFixture["studentAttachments292"]=new JsonArray(Enumerable.Range(0,128).Select(i=>(JsonNode)new JsonObject{["id"]="ATT-"+i,["status"]="pending_review",["data"]="data:application/pdf;base64,"+new string((char)('A'+i%26),256*1024)}).ToArray());
var attachmentPath=Seed("large-attachment-page",attachmentFixture);var attachmentRead=SchoolSqliteWorkspaceStore.TryReadForUi447(attachmentPath,maximum)!;
var approved=Plan(attachmentRead,editAttachment:true);var changes617=approved["request"]!["changes"]!.AsArray();Check(changes617.Count==1&&(int)approved["changedBytes"]!<65536,"32MiB attachment page approval sends only metadata and retained body references");
var forged617=approved.DeepClone().AsObject();var page617=forged617["request"]!["changes"]![0]!["pages"]![0]!;var rows617=JsonNode.Parse(page617["json"]!.GetValue<string>())!.AsArray();rows617[0]!["data"]=rows617[1]!["data"]!.DeepClone();page617["json"]=rows617.ToJsonString(options);
var original617=CurrentSha(attachmentPath);Throws(()=>SavePlan(attachmentPath,forged617),"cross-record attachment reference is rejected");Check(CurrentSha(attachmentPath)==original617,"failed reference leaves snapshot intact");
SavePlan(attachmentPath,approved);attachmentFixture["studentAttachments292"]![0]!["status"]="approved";Check(JsonNode.DeepEquals(JsonNode.Parse(SchoolSqliteWorkspaceStore.TryRead(attachmentPath,maximum)!),attachmentFixture),"large metadata-only approval preserves every original attachment byte");
// Metadata-only changes now reuse existing blobs on pages below 8 MiB too.
var small639=Data();small639["studentAttachments292"]=new JsonArray(Enumerable.Range(0,128).Select(i=>(JsonNode)new JsonObject{["id"]="ATT639-"+i,["status"]="pending_review",["data"]="data:application/pdf;base64,"+new string((char)('A'+i%26),32*1024)}).ToArray());
var smallPath639=Seed("small-attachment-page639",small639);var smallRead639=SchoolSqliteWorkspaceStore.TryReadForUi447(smallPath639,maximum)!;
var smallPlan639=Plan(smallRead639,editAttachment:true);var smallPage639=smallPlan639["request"]!["changes"]![0]!["pages"]![0]!;
Check(smallPage639["reuseMedia617"]?.GetValue<bool>()==true&&(int)smallPlan639["changedBytes"]!<65536,"4MiB page approval reuses exact saved media");
SavePlan(smallPath639,smallPlan639);small639["studentAttachments292"]![0]!["status"]="approved";
Check(JsonNode.DeepEquals(JsonNode.Parse(SchoolSqliteWorkspaceStore.TryRead(smallPath639,maximum)!),small639),"SQLite small-page approval preserves every attachment byte");
var rawPath=Seed("numeric",Data());
var strange="{\"settings\":{\"schoolCode\":\""+school+"\",\"counter\":0,\"a\":1.0,\"b\":-0,\"c\":1e+21,\"d\":9007199254740993,\"name\":\"عربي\\u2028\\u000a\"},\"students\":[{\"id\":\"S0\",\"name\":\"عربي\\u2028\",\"a\":1.0,\"b\":-0,\"c\":1e+21,\"d\":9007199254740993}]}";
SchoolSqliteWorkspaceStore.Save(rawPath,Encoding.UTF8.GetBytes(strange),school,false,"9");var numericRead=SchoolSqliteWorkspaceStore.TryReadForUi447(rawPath,maximum)!;var numericPlan=Plan(numericRead,editStudent:true);Check(numericPlan["request"]!["changes"]!.AsArray().Any(change=>change!["path"]![0]!.GetValue<string>()=="students"),"number and Unicode round-trip differences cannot hide a modified page");SavePlan(rawPath,numericPlan,"10");using(var result=JsonDocument.Parse(SchoolSqliteWorkspaceStore.TryRead(rawPath,maximum)!))Check(result.RootElement.GetProperty("students")[0].GetProperty("name").GetString()=="Changed synthetic student","numeric and Unicode fixture preserves the user's actual changed value");
var corruptPath=Seed("corrupt",Data());using(var db=Open(corruptPath)){using var q=db.CreateCommand();q.CommandText="UPDATE workspace_parts311 SET data_gzip=$bad WHERE sha256=(SELECT sha256 FROM workspace_parts311 LIMIT 1)";q.Parameters.AddWithValue("$bad",new byte[]{1,2,3});q.ExecuteNonQuery();}Throws(()=>SchoolSqliteWorkspaceStore.TryReadForUi447(corruptPath,maximum),"corrupt stored part cannot produce a startup receipt");
var missingPath=Seed("missing",Data());using(var db=Open(missingPath)){using var q=db.CreateCommand();q.CommandText="DELETE FROM workspace_parts311 WHERE sha256=(SELECT sha256 FROM workspace_parts311 LIMIT 1)";q.ExecuteNonQuery();}Throws(()=>SchoolSqliteWorkspaceStore.TryReadForUi447(missingPath,maximum),"missing stored part cannot produce a startup receipt");
var badShaPath=Seed("sha",Data());using(var db=Open(badShaPath)){using var q=db.CreateCommand();q.CommandText="UPDATE workspace_snapshot SET sha256=$bad";q.Parameters.AddWithValue("$bad",new string('0',64));q.ExecuteNonQuery();}Throws(()=>SchoolSqliteWorkspaceStore.TryReadForUi447(badShaPath,maximum),"corrupt snapshot SHA cannot seed a save base");
var historyData=Data();var historyPath=Seed("sha-with-valid-history",historyData);historyData["settings"]!["counter"]=1;
SchoolSqliteWorkspaceStore.Save(historyPath,JsonSerializer.SerializeToUtf8Bytes(historyData,options),school,false,"8");
using(var db=Open(historyPath)){using var q=db.CreateCommand();q.CommandText="UPDATE workspace_snapshot SET sha256=$bad";q.Parameters.AddWithValue("$bad",new string('0',64));q.ExecuteNonQuery();}
Throws(()=>SchoolSqliteWorkspaceStore.TryReadForUi447(historyPath,maximum),"current SHA corruption never seeds even when a valid historical snapshot exists");
using(var recovered=JsonDocument.Parse(SchoolSqliteWorkspaceStore.TryRead(historyPath,maximum)!))Check(recovered.RootElement.GetProperty("settings").GetProperty("counter").GetInt32()==0,"existing reader still recovers the exact verified history after strict startup-seed rejection");
Check(CurrentSha(historyPath)==new string('0',64),"reading verified history does not replace or bless the corrupt current snapshot");
var limitRefused=false;try{SchoolSqliteWorkspaceStore.TryReadForUi447(path,1);}catch(IOException){limitRefused=true;}
Check(limitRefused,"startup hydration limit remains an IOException rather than an optional seed-validation failure");
var legacyPath=Seed("legacy",Data());var legacyBytes=JsonSerializer.SerializeToUtf8Bytes(Data(),options);using(var db=Open(legacyPath)){using var q=db.CreateCommand();q.CommandText="UPDATE workspace_snapshot SET payload_json=$raw,sha256=$sha";q.Parameters.AddWithValue("$raw",legacyBytes);q.Parameters.AddWithValue("$sha",Sha(legacyBytes));q.ExecuteNonQuery();}Check(SchoolSqliteWorkspaceStore.TryReadForUi447(legacyPath,maximum) is null,"non311 snapshot retains the existing migration reader instead of an invented seed");
var unsafeData=Data();unsafeData["settings"]!["constructor"]=1;var unsafePath=Seed("unsafe-path",unsafeData);var unsafeRead=SchoolSqliteWorkspaceStore.TryReadForUi447(unsafePath,maximum)!;Check(unsafeRead.Seed is null&&unsafeRead.JsonBytes.Length>0,"unsupported planner path keeps verified data readable without a receipt");
var large=Data();large["_localSyncAck317"]!["groups"]=new JsonArray(new JsonObject{["description"]=new string('x',17*1024*1024)});var largePath=Seed("large-retained-group",large);var largeRead=SchoolSqliteWorkspaceStore.TryReadForUi447(largePath,maximum)!;var largePlan=Plan(largeRead,edit:true);Check(largePlan["request"]!["changes"]!.AsArray().Count==1&&(int)largePlan["changedBytes"]!<512,"unchanged historical group over16MiB is retained on the first cold partial save");SavePlan(largePath,largePlan);Check(SchoolSqliteWorkspaceStore.TryReadForUi447(largePath,maximum)!.Seed is not null,"large retained historical page still validates after a tiny committed change");
var capped=Data();var many=new JsonObject();for(var i=0;i<65536;i++)many["field"+i]=i;capped["v12"]=many;var capPath=Seed("manifest-cap",capped);var capRead=SchoolSqliteWorkspaceStore.TryReadForUi447(capPath,maximum)!;Check(capRead.Seed is null&&capRead.JsonBytes.Length>0,"manifest over65536 entries declines the seed without losing readable data");
Console.WriteLine(JsonSerializer.Serialize(new{ok=true,syntheticOnly=true,productionDataRead=false,count=checks.Count,checks,fixture=owned}));
