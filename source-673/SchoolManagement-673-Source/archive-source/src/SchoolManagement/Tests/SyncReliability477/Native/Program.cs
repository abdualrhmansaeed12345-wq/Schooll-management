using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using Microsoft.Data.Sqlite;
using SchoolManagement.Mobile;

SQLitePCL.Batteries_V2.Init();
var area=Path.GetFullPath(args[0]);Directory.CreateDirectory(area);
var checks=new List<object>();
var school="SCH-RECEIPT477";var endpoint="https://fixture.invalid/api/sync";
string Text(JsonNode row,string key)=>row[key]?.ToString()??"";
JsonObject Operation(int i)
{
    var payload=new JsonObject{["changes"]=new JsonArray(new JsonObject{["path"]=new JsonArray("years",new JsonObject{["id"]="Y477-"+i},"name"),["beforeExists"]=true,["before"]="Old",["afterExists"]=true,["after"]="Updated"})};
    var json=payload.ToJsonString();
    return new(){["operationId"]="OP477-"+i,["entityType"]="years",["entityId"]="Y477-"+i,["action"]="Update",["payload"]=payload,["payloadJson"]=json,["payloadHash"]=Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(json))).ToLowerInvariant(),["createdAt"]="2026-11-02T00:00:00Z",["baseRevision"]=1,["status"]="RetryWaiting",["retryCount"]=1};
}
JsonObject Applied(JsonNode op)=>new(){["operationId"]=Text(op,"operationId"),["status"]="Applied",["phase"]="Applied",["revision"]=2,["payloadHash"]=Text(op,"payloadHash")};
void Run(string name,Action<JsonArray> change,string[] expected,string action="sync_status")
{
    var file=Path.Combine(area,name+".sqlite");if(File.Exists(file))throw new Exception("Retain previous QA attempts: "+file);
    var originals=new JsonArray(Operation(0),Operation(1));
    using(var db=new SqliteConnection("Data Source="+file+";Pooling=False"))
    { db.Open();SchoolSqliteSyncOutbox.EnsureSchema(db);using var tx=db.BeginTransaction();using var json=JsonDocument.Parse(originals.ToJsonString());SchoolSqliteSyncOutbox.SaveAckRows408(db,tx,school,endpoint,json.RootElement.EnumerateArray());tx.Commit(); }
    var rows=new JsonArray(originals.Select(op=>(JsonNode)Applied(op!)).ToArray());change(rows);
    var request=new JsonObject{["action"]=action,["schoolId"]=school,["operationIds"]=new JsonArray("OP477-0","OP477-1")};
    var response=new JsonObject{["ok"]=true,["schoolId"]=school,["operations"]=rows};
    if(action=="sync_push") { request["operations"]=originals.DeepClone();response["acknowledgedOperationIds"]=new JsonArray("OP477-0","OP477-1");response["serverRevision"]=2; }
    SchoolSqliteSyncOutbox.Confirm(file,endpoint,request.ToJsonString(),response.ToJsonString());
    using var verify=new SqliteConnection("Data Source="+file+";Pooling=False");verify.Open();using var q=verify.CreateCommand();q.CommandText="SELECT operation_id,status,payload_hash,payload_json FROM SyncAckOutbox317 ORDER BY operation_id";using var reader=q.ExecuteReader();var actual=new List<string>();bool payloads=true;var n=0;
    while(reader.Read()){actual.Add(reader.GetString(1));payloads&=reader.GetString(2)==Text(originals[n]!,"payloadHash")&&Encoding.UTF8.GetString((byte[])reader[3])==Text(originals[n]!,"payloadJson");n++;}
    var ok=actual.SequenceEqual(expected)&&payloads&&n==2;checks.Add(new{name,ok,expected,actual,payloads});Console.WriteLine((ok?"PASS ":"FAIL ")+name);
}
var pending=new[]{"RetryWaiting","RetryWaiting"};
Run("complete-applied",_=>{},new[]{"Acknowledged","Acknowledged"});
foreach(var phase in new[]{"","PreparedButNotCommitted","Failed"})Run("invalid-phase-"+(phase.Length==0?"empty":phase),rows=>rows[1]!["phase"]=phase,pending);
Run("missing-phase",rows=>rows[1]!.AsObject().Remove("phase"),pending);
Run("missing-row",rows=>rows.RemoveAt(1),pending);
Run("duplicate-row",rows=>rows.Add(rows[0]!.DeepClone()),pending);
Run("foreign-row",rows=>rows[1]!["operationId"]="OP-OTHER477",pending);
Run("mismatched-hash",rows=>rows[1]!["payloadHash"]=new string('0',64),pending);
Run("zero-applied-revision",rows=>rows[1]!["revision"]=0,pending);
Run("fractional-revision",rows=>rows[1]!["revision"]=2.5,pending);
Run("prepared-stays-pending",rows=>rows[1]!["phase"]="Prepared",new[]{"Acknowledged","RetryWaiting"});
Run("not-found-stays-pending",rows=>rows[1]=new JsonObject{["operationId"]="OP477-1",["status"]="NotFound"},new[]{"Acknowledged","RetryWaiting"});
Run("failed-stays-pending",rows=>{rows[1]!["status"]="Failed";rows[1]!["phase"]="Failed";rows[1]!["revision"]=0;},new[]{"Acknowledged","RetryWaiting"});
Run("bad-failed-hash-rejects-page",rows=>{rows[1]!["status"]="Failed";rows[1]!["phase"]="Failed";rows[1]!["revision"]=0;rows[1]!["payloadHash"]=new string('f',64);},pending);
Run("push-prepared-compatibility",rows=>{foreach(var row in rows){row!["serverRevision"]=1;row["status"]="Prepared";}},new[]{"Acknowledged","Acknowledged"},"sync_push");
var ok=checks.All(x=>(bool)x.GetType().GetProperty("ok")!.GetValue(x)!);
File.WriteAllText(Path.Combine(area,"NATIVE_RECEIPTS477.json"),JsonSerializer.Serialize(new{ok,synthetic=true,checks},new JsonSerializerOptions{WriteIndented=true}));
Environment.ExitCode=ok?0:1;
