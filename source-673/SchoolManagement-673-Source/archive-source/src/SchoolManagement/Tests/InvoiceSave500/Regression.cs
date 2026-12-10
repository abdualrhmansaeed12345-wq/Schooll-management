using System.Security.Cryptography;
using System.IO.Compression;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using Microsoft.Data.Sqlite;
using SchoolManagement.Mobile;

if(args.Length!=1)throw new Exception("An owned synthetic output name is required");
var area=Path.GetFullPath(Path.Combine(Environment.CurrentDirectory,"artifacts/InvoiceSave500"));
if(!System.Text.RegularExpressions.Regex.IsMatch(args[0],"^[a-z0-9-]+$"))throw new Exception("Invalid output name");
var owned=Path.Combine(area,args[0]);if(Directory.Exists(owned))throw new Exception("Preserve prior results");Directory.CreateDirectory(owned);
const string school="SCH-SYNTHETIC500",endpoint="https://127.0.0.1:58593/api/sync";var checks=new List<string>();var states=new SortedDictionary<string,string>();
string Hash(byte[] b)=>Convert.ToHexString(SHA256.HashData(b)).ToLowerInvariant();
void Check(bool condition,string name){if(!condition)throw new Exception(name);checks.Add(name);}
SqliteConnection Open(string file){var c=new SqliteConnection(new SqliteConnectionStringBuilder{DataSource=file,Pooling=false}.ToString());c.Open();return c;}
JsonObject Op(string id="OP1",string status="Pending",bool blob=false){var payload=new JsonObject{["transactionId"]="T"+id,["changes"]=new JsonArray(new JsonObject{["id"]="I500",["value"]=blob?"data:text/plain;base64,SGVsbG8=":"Synthetic invoice"})};var json=payload.ToJsonString();return new(){["operationId"]=id,["entityType"]="invoice",["entityId"]="I500",["action"]="Create",["payload"]=payload,["payloadJson"]=json,["payloadHash"]=Hash(Encoding.UTF8.GetBytes(json)),["createdAt"]="2026-11-07T00:00:00Z",["status"]=status,["retryCount"]=1,["serverRevision"]=null,["lastError"]=null};}
JsonObject Data(JsonArray ops)=>new(){["settings"]=new JsonObject{["schoolCode"]=school,["counter"]=0},["invoices"]=new JsonArray(new JsonObject{["id"]="I500",["total"]=1000}),["_localSyncAck317"]=new JsonObject{["version"]=1,["schoolId"]=school,["endpoint"]=endpoint,["operations"]=ops,["groups"]=new JsonArray()}};
byte[] Encode(JsonNode n)=>Encoding.UTF8.GetBytes(n.ToJsonString());
byte[] Request(string sha,string id,JsonArray? changes=null)=>Encode(new JsonObject{["version"]=1,["baseSha"]=sha,["requestId"]=id,["schoolId"]=school,["isDemo"]=false,["changes"]=changes??new JsonArray(new JsonObject{["path"]=new JsonArray("settings","counter"),["kind"]="replace",["json"]="1"})});
bool Valid(JsonElement root)=>root.GetProperty("settings").GetProperty("schoolCode").GetString()==school;
string State(string file){using var db=Open(file);using var q=db.CreateCommand();q.CommandText="SELECT operation_id,school_id,endpoint,entity_type,entity_id,action,hex(payload_json),payload_hash,created_at,retry_count,last_attempt_at,status,last_error,server_revision,server_phase,transaction_id FROM SyncAckOutbox317 ORDER BY operation_id";using var reader=q.ExecuteReader();var rows=new List<object[]>();while(reader.Read()){var row=new object[reader.FieldCount];reader.GetValues(row);rows.Add(row);}return JsonSerializer.Serialize(rows);}
foreach(var status in new[]{"Pending","RetryWaiting","Acknowledged","Failed","Skipped"})foreach(var next in new[]{"Pending","RetryWaiting","Acknowledged","Failed","Skipped"}){
 var name=status+"-"+next;var file=Path.Combine(owned,name+".db3");var op=Op(status:status);op["lastError"]=new JsonObject{["code"]="OLD"};
 var data=Data(new JsonArray(op));SchoolSqliteWorkspaceStore.Save(file,Encode(data),school,false,"1");
 op["status"]=next;op["retryCount"]=3;op["lastAttemptAt"]="2026-11-07T01:00:00Z";op["serverRevision"]=7;op["lastError"]=new JsonObject{["code"]="NEW"};
 var sha=SchoolSqliteWorkspaceStore.Save(file,Encode(data),school,false,"2");var saved=State(file);states[name]=saved;
 var request=Request(sha,"R-"+name);var result=SchoolSqliteWorkspaceStore.SaveParts403(file,request,school,false,"3",Valid);
 var partial=State(file);states[name+"-partial"]=partial;var row=JsonNode.Parse(partial)![0]!;
 Check(row[11]!.GetValue<string>()==(status=="Acknowledged"?status:next)&&row[9]!.GetValue<int>()==3&&row[13]!.GetValue<int>()==7,name+" partial save preserves monotonic receipt state");
 Check(row[6]!.GetValue<string>()==JsonNode.Parse(saved)![0]![6]!.GetValue<string>(),name+" immutable financial payload unchanged");
 Check(SchoolSqliteWorkspaceStore.SaveParts403(file,request,school,false,"4",Valid).AlreadyApplied,name+" exact retry is idempotent");
 Check(State(file)==partial,name+" retry never duplicates or rewinds a receipt");
 using var reopened=JsonDocument.Parse(SchoolSqliteWorkspaceStore.TryRead(file)!);Check(reopened.RootElement.GetProperty("invoices").GetArrayLength()==1,name+" invoice reopens once");
}
foreach(var blob in new[]{false,true}){
 var file=Path.Combine(owned,"new-"+blob+".db3");var data=Data(new JsonArray(Op(blob:blob)));var sha=SchoolSqliteWorkspaceStore.Save(file,Encode(data),school,false,"1");
 var second=Op("OP2",blob:blob);var ops=data["_localSyncAck317"]!["operations"]!.AsArray();ops.Add(second);
 var change=new JsonArray(new JsonObject{["path"]=new JsonArray("_localSyncAck317","operations"),["kind"]="replace",["json"]=ops.ToJsonString()});
 SchoolSqliteWorkspaceStore.SaveParts403(file,Request(sha,"append",change),school,false,"2",Valid);var state=State(file);states["append-"+blob]=state;
 Check(JsonNode.Parse(state)!.AsArray().Count==2,"new operation inserted with legacy blob="+blob);
 using var reopened=JsonDocument.Parse(SchoolSqliteWorkspaceStore.TryRead(file)!);Check(reopened.RootElement.GetProperty("_localSyncAck317").GetProperty("operations")[1].GetProperty("payloadJson").GetString()==second["payloadJson"]!.GetValue<string>(),"payload preserved with legacy blob="+blob);
}
foreach(var failure in new[]{"hash","reuse","corrupt","missing","duplicate","oversize","context"}){
 var file=Path.Combine(owned,"fail-"+failure+".db3");var data=Data(new JsonArray(Op()));var sha=SchoolSqliteWorkspaceStore.Save(file,Encode(data),school,false,"1");var original=State(file);JsonArray? changes=null;
 if(failure is "hash" or "reuse"){
  var op=Op();if(failure=="hash")op["payloadHash"]=new string('0',64);else{op["payloadJson"]="{\"transactionId\":\"OTHER\"}";op["payloadHash"]=Hash(Encoding.UTF8.GetBytes(op["payloadJson"]!.GetValue<string>()));}
  changes=new JsonArray(new JsonObject{["path"]=new JsonArray("_localSyncAck317","operations"),["kind"]="replace",["json"]=new JsonArray(Op("OP-NEW"),op).ToJsonString()});
 }
 if(failure is "corrupt" or "missing" or "duplicate" or "oversize"){
  using var db=Open(file);using var read=db.CreateCommand();read.CommandText="SELECT payload_json FROM workspace_snapshot";var envelope=JsonNode.Parse((byte[])read.ExecuteScalar()!)!;var page=envelope["database"]!["_localSyncAck317"]!["operations"]!["$schoolArray311"]![0]!.GetValue<string>();
  using var q=db.CreateCommand();q.Parameters.AddWithValue("$sha",page);
  if(failure=="missing")q.CommandText="DELETE FROM workspace_parts311 WHERE sha256=$sha";
  else if(failure=="oversize")q.CommandText="UPDATE workspace_parts311 SET bytes=33554432 WHERE sha256=$sha";
  else if(failure=="corrupt"){q.CommandText="UPDATE workspace_parts311 SET data_gzip=X'010203' WHERE sha256=$sha";}
  else{
   var duplicate=Encoding.UTF8.GetBytes("["+Op().ToJsonString().Replace("\"operationId\":\"OP1\"","\"operationId\":\"OP1\",\"operationId\":\"OP1\"")+"]");var newSha=Hash(duplicate);using var memory=new MemoryStream();using(var zip=new GZipStream(memory,CompressionLevel.Optimal,true))zip.Write(duplicate);
   q.CommandText="INSERT INTO workspace_parts311(sha256,data_gzip,bytes) VALUES($new,$data,$length)";q.Parameters.AddWithValue("$new",newSha);q.Parameters.AddWithValue("$data",memory.ToArray());q.Parameters.AddWithValue("$length",duplicate.Length);q.ExecuteNonQuery();
   envelope["database"]!["_localSyncAck317"]!["operations"]!["$schoolArray311"]![0]=newSha;var bytes=Encode(envelope);sha=Hash(bytes);using var update=db.CreateCommand();update.CommandText="UPDATE workspace_snapshot SET payload_json=$data,sha256=$sha";update.Parameters.AddWithValue("$data",bytes);update.Parameters.AddWithValue("$sha",sha);update.ExecuteNonQuery();
  }
  if(failure!="duplicate")q.ExecuteNonQuery();
 }
 var rejected=false;try{SchoolSqliteWorkspaceStore.SaveParts403(file,Request(sha,"failure",changes),school,false,"2",failure=="context"?_=>false:Valid);}catch(Exception error) when(error is InvalidDataException or IOException or JsonException){rejected=true;}
 Check(rejected,failure+" rejects unsafe save");Check(State(file)==original,failure+" rolls back all Outbox rows");
 using(var db=Open(file)){using var q=db.CreateCommand();q.CommandText="SELECT sha256 FROM workspace_snapshot";Check((string)q.ExecuteScalar()! ==sha,failure+" does not advance local receipt");}
}
var report=new{ok=true,syntheticOnly=true,count=checks.Count,checks,states};File.WriteAllText(Path.Combine(owned,"RESULT.json"),JsonSerializer.Serialize(report,new JsonSerializerOptions{WriteIndented=true}));Console.WriteLine(JsonSerializer.Serialize(new{ok=true,count=checks.Count,output=owned}));
