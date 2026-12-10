using System.Diagnostics;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using Microsoft.Data.Sqlite;
using SchoolManagement.Mobile;

var area = Path.GetFullPath(Path.Combine(Environment.CurrentDirectory,"artifacts/InvoiceSave500"));
if (!File.Exists(Path.Combine(Environment.CurrentDirectory,"SchoolManagement.Mobile.csproj"))) throw new Exception("Project cwd required");
var owned=Path.Combine(area,"Synthetic-"+Guid.NewGuid().ToString("N"));Directory.CreateDirectory(owned);
var file=Path.Combine(owned,"workspace.db3");const string school="SCH-SYNTHETIC500",endpoint="https://127.0.0.1:58593/api/sync";
var ops=new JsonArray();var count=args.Length>0?int.Parse(args[0]):3851;
string Hash(byte[] b)=>Convert.ToHexString(SHA256.HashData(b)).ToLowerInvariant();
for(var i=0;i<count;i++){
 var payload=new JsonObject { ["transactionId"]="T"+i,["changes"]=new JsonArray(new JsonObject{["path"]=new JsonArray("syntheticHistory",i),["after"]=new JsonObject{["id"]="ROW"+i,["text"]=new string((char)('a'+i%26),16384)}})};
 var json=payload.ToJsonString();ops.Add(new JsonObject{["operationId"]="OP"+i,["entityType"]="batch",["entityId"]="ROW"+i,["action"]="update",["payload"]=payload,["payloadJson"]=json,["payloadHash"]=Hash(Encoding.UTF8.GetBytes(json)),["createdAt"]="2026-11-07T00:00:00Z",["retryCount"]=0,["status"]=i%3==0?"Pending":"Acknowledged",["serverRevision"]=i%3==0?null:i+1});
}
var data=new JsonObject{["settings"]=new JsonObject{["schoolCode"]=school},["invoices"]=new JsonArray(),["v12"]=new JsonObject{["tenant"]=new JsonObject{["schoolId"]=school}},["_localSyncAck317"]=new JsonObject{["version"]=1,["schoolId"]=school,["endpoint"]=endpoint,["operations"]=ops,["groups"]=new JsonArray()}};
var raw=Encoding.UTF8.GetBytes(data.ToJsonString());Console.WriteLine(JsonSerializer.Serialize(new{count,bytes=raw.Length,owned}));
var report=new List<object>();var watch=Stopwatch.StartNew();var sha=SchoolSqliteWorkspaceStore.Save(file,raw,school,false,"1");report.Add(new{phase="full",ms=watch.ElapsedMilliseconds,profile=Profile500.Take()});
for(var i=0;i<3;i++){
 var request=Encoding.UTF8.GetBytes(new JsonObject{["version"]=1,["schoolId"]=school,["isDemo"]=false,["baseSha"]=sha,["requestId"]="SAVE"+i,["changes"]=new JsonArray(new JsonObject{["path"]=new JsonArray("settings","counter"),["kind"]="replace",["json"]=i.ToString()})}.ToJsonString());
 watch.Restart();sha=SchoolSqliteWorkspaceStore.SaveParts403(file,request,school,false,(i+2).ToString(),v=>v.GetProperty("settings").GetProperty("schoolCode").GetString()==school).Sha;
 var result=new{phase="partial"+i,ms=watch.ElapsedMilliseconds,profile=Profile500.Take()};report.Add(result);Console.WriteLine(JsonSerializer.Serialize(result));
}
using(var db=new SqliteConnection(new SqliteConnectionStringBuilder{DataSource=file,Pooling=false,Mode=SqliteOpenMode.ReadOnly}.ToString())){db.Open();using var q=db.CreateCommand();q.CommandText="SELECT count(*) FROM SyncAckOutbox317";if(Convert.ToInt32(q.ExecuteScalar())!=count)throw new Exception("Lost operations");}
File.WriteAllText(Path.Combine(owned,"PROFILE.json"),JsonSerializer.Serialize(report,new JsonSerializerOptions{WriteIndented=true}));Console.WriteLine("PROFILE="+Path.Combine(owned,"PROFILE.json"));

internal sealed class Profile500 : IDisposable {
 static Dictionary<string,double> phases=new(); readonly string name; readonly Stopwatch watch=Stopwatch.StartNew();
 public Profile500(string name){this.name=name;}public void Dispose(){phases[name]=phases.GetValueOrDefault(name)+watch.Elapsed.TotalMilliseconds;}
 public static void Add(string name,double ms){phases[name]=phases.GetValueOrDefault(name)+ms;}
 public static Dictionary<string,double> Take(){var value=phases;phases=new();return value;}
}
