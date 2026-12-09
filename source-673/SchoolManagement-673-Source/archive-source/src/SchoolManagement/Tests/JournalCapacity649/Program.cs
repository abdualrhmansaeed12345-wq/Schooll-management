using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using Microsoft.Data.Sqlite;
using SchoolManagement.Mobile;

const string school = "SCH-SYNTHETIC649", endpoint = "https://127.0.0.1:58593/api/sync";
var folder = Path.Combine(Path.GetTempPath(), "SchoolJournal649-" + Guid.NewGuid().ToString("N"));
Directory.CreateDirectory(folder);
string Hash(string s) => Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(s))).ToLowerInvariant();
void Check(bool ok, string message) { if (!ok) throw new Exception(message); }
byte[] Bytes(JsonNode node) => Encoding.UTF8.GetBytes(node.ToJsonString());
string Snapshot(string path) { using var c = new SqliteConnection("Data Source=" + path + ";Mode=ReadOnly;Pooling=False"); c.Open(); using var q = c.CreateCommand(); q.CommandText = "SELECT sha256 FROM workspace_snapshot WHERE slot=1"; return (string)q.ExecuteScalar()!; }
long Count(string path) { using var c = new SqliteConnection("Data Source=" + path + ";Mode=ReadOnly;Pooling=False"); c.Open(); using var q = c.CreateCommand(); q.CommandText = "SELECT COUNT(*) FROM SyncAckOutbox317"; return Convert.ToInt64(q.ExecuteScalar()); }
byte[] Request(string sha, string id, int counter) => Bytes(new JsonObject { ["version"]=1, ["requestId"]=id, ["baseSha"]=sha, ["schoolId"]=school, ["isDemo"]=false, ["changes"]=new JsonArray(new JsonObject { ["path"]=new JsonArray("settings","counter"), ["kind"]="replace", ["json"]=counter.ToString() }) });
bool Valid(JsonElement root) => root.GetProperty("settings").GetProperty("schoolCode").GetString()==school;
try
{
    var file = Path.Combine(folder, "journal.db3");
    var body = "data:application/pdf;base64," + new string('A', 1024 * 1024);
    var ops = new JsonArray();
    for (int i=0; i<52; i++)
    {
        var payload = new JsonObject { ["transactionId"]="TX-"+i, ["changes"]=new JsonArray(new JsonObject { ["id"]="DOC-"+i, ["data"]=body }) };
        var json = payload.ToJsonString();
        ops.Add(new JsonObject { ["operationId"]="OP-"+i, ["entityType"]="studentAttachments292", ["entityId"]="DOC-"+i, ["action"]="Create", ["payload"]=payload, ["payloadJson"]=json, ["payloadHash"]=Hash(json), ["status"]="Pending", ["retryCount"]=0 });
    }
    var data = new JsonObject { ["settings"]=new JsonObject { ["schoolCode"]=school, ["counter"]=0 }, ["_localSyncAck317"]=new JsonObject { ["version"]=1, ["schoolId"]=school, ["endpoint"]=endpoint, ["operations"]=ops, ["groups"]=new JsonArray() } };
    Check(Bytes(ops).LongLength > 96L*1024*1024, "fixture must exceed the Android full-save hydration bound");
    var sha = SchoolSqliteWorkspaceStore.Save(file, Bytes(data), school, false, "1");
    // Large payloadJson strings are now stored by content hash, not duplicated
    // into a page whose compressed representation could hide a huge expansion.
    using (var c = new SqliteConnection("Data Source=" + file + ";Mode=ReadOnly;Pooling=False"))
    {
        c.Open(); using var q = c.CreateCommand();
        q.CommandText = "SELECT MAX(bytes) FROM workspace_parts311";
        Check(Convert.ToInt64(q.ExecuteScalar()) < 1024*1024, "650 packed journal page stays compact");
    }
    var request = Request(sha, "large-page649", 1);
    var saved = SchoolSqliteWorkspaceStore.SaveParts403(file, request, school, false, "2", Valid);
    Check(saved.Sha != sha && Count(file)==52, "large journal page saves and retains all originals");
    Check(SchoolSqliteWorkspaceStore.SaveParts403(file,request,school,false,"3",Valid).AlreadyApplied, "exact retry remains idempotent");
    data["settings"]!["counter"]=1;
    Check(JsonNode.DeepEquals(JsonNode.Parse(SchoolSqliteWorkspaceStore.TryRead(file)!),data),"reopened logical data equals original plus the edit");
    // Check the exact on-disk operation original, not merely the visible object.
    var exact = ops[0]!["payloadJson"]!.GetValue<string>();
    using (var c = new SqliteConnection("Data Source=" + file + ";Mode=ReadOnly;Pooling=False"))
    {
        c.Open(); using var q = c.CreateCommand();
        q.CommandText = "SELECT payload_json FROM SyncAckOutbox317 WHERE operation_id='OP-0'";
        Check(Encoding.UTF8.GetString((byte[])q.ExecuteScalar()!) == exact, "650 exact immutable payload preserved");
    }
    var document = Path.Combine(SchoolSqliteWorkspaceStore.DocumentsDirectory(file), Hash(body)+".gz");
    File.WriteAllBytes(document, new byte[]{1,2,3});
    var rejected=false;try { SchoolSqliteWorkspaceStore.SaveParts403(file,Request(saved.Sha,"corrupt649",2),school,false,"4",Valid); } catch(Exception error) when(error is IOException or InvalidDataException){rejected=true;}
    Check(rejected && Snapshot(file)==saved.Sha && Count(file)==52,"corrupted media never advances the durable save or deletes operations");
    Console.WriteLine("650 >96 MiB logical journal, compact packed pages, exact originals, partial save, retry and corruption regression passed.");
}
finally { Directory.Delete(folder,true); }
