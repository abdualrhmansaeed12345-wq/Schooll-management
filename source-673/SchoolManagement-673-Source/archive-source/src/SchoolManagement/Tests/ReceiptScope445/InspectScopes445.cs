using System.Reflection;
using System.Runtime.Loader;
using System.Text.Json;
using System.Text.Json.Nodes;
using Npgsql;
if(args.Length!=3)throw new Exception("Usage: InspectScopes445 <project-root> <built-backend> <synthetic-receipt-journal>");
var root=Path.GetFullPath(args[0]);var backend=Path.GetFullPath(args[1]);var journalFile=Path.GetFullPath(args[2]);
var home=Path.Combine(root,"artifacts","Network437","Integration-d627246a136f41478ee5c44f9a355019");
if((!backend.StartsWith(Path.Combine(root,"artifacts","Build435")+Path.DirectorySeparatorChar,StringComparison.OrdinalIgnoreCase)&&!backend.Equals(Path.Combine(root,"artifacts","Sync445","ReceiptScopeCompile","bin"),StringComparison.OrdinalIgnoreCase))||!Path.GetDirectoryName(journalFile)!.Equals(home,StringComparison.OrdinalIgnoreCase)||!System.Text.RegularExpressions.Regex.IsMatch(Path.GetFileName(journalFile),"^receiptScope445-[a-f0-9-]{36}\\.private$"))throw new Exception("Named isolated artifacts only");
var journal=JsonNode.Parse(File.ReadAllBytes(journalFile))!;if(journal["format"]?.ToString()!="synthetic-receipt-scope445")throw new Exception("Synthetic receipt journal required");
var connection=File.ReadAllText(Path.Combine(home,"connection.private")).Trim();if(!System.Text.RegularExpressions.Regex.IsMatch(connection,"^Host=127\\.0\\.0\\.1;Port=5355;Database=qa_network437;Username=school_runtime437;Password=[a-f0-9]{64}$"))throw new Exception("Isolated PostgreSQL only");
AssemblyLoadContext.Default.Resolving+=(_,n)=>File.Exists(Path.Combine(backend,n.Name+".dll"))?AssemblyLoadContext.Default.LoadFromAssemblyPath(Path.Combine(backend,n.Name+".dll")):null;
var assembly=AssemblyLoadContext.Default.LoadFromAssemblyPath(Path.Combine(backend,"SchoolManagement.SyncApi.dll"));var service=assembly.GetType("SchoolManagement.SyncApi.Services.NativeSyncService",true)!;var actorType=service.GetNestedType("Actor",BindingFlags.NonPublic)!;var storeType=assembly.GetType("SchoolManagement.SyncApi.Infrastructure.SchoolDocumentStore",true)!;var loader=service.GetMethod("ReadOrdinaryReceiptScope445Async",BindingFlags.Static|BindingFlags.NonPublic)!;
var checks=new List<string>();void Check(bool ok,string name){if(!ok)throw new Exception(name);checks.Add(name);}
IEnumerable<JsonObject> Rows(JsonObject? scope,string key)=>scope?[key] is JsonArray a?a.OfType<JsonObject>():Array.Empty<JsonObject>();
IEnumerable<JsonObject> Nested(JsonObject? scope,string key)=>scope?["v12"]?[key] is JsonArray a?a.OfType<JsonObject>():Array.Empty<JsonObject>();
await using var db=new NpgsqlConnection(connection);await db.OpenAsync();
foreach(var item in journal["states"]!.AsArray().OfType<JsonObject>()){
 var name=item["name"]!.ToString();var school=item["schoolId"]!.ToString();Check(school.StartsWith("SCH-QARECEIPT445",StringComparison.Ordinal),name+" synthetic school only");var changes=item["op"]!["payload"]!["changes"]!.DeepClone().AsArray();
 await using var tx=await db.BeginTransactionAsync();await using(var ro=new NpgsqlCommand("SET TRANSACTION READ ONLY",db,tx))await ro.ExecuteNonQueryAsync();
 JsonObject user;await using(var cmd=new NpgsqlCommand("SELECT payload::text FROM school_records WHERE school_id=@school AND collection_path='[\"users\"]' AND entity_id='ADM'",db,tx)){cmd.Parameters.AddWithValue("school",school);user=JsonNode.Parse((string)(await cmd.ExecuteScalarAsync()??throw new Exception("Synthetic actor missing")))!.AsObject();}
 var actor=Activator.CreateInstance(actorType,BindingFlags.Instance|BindingFlags.Public|BindingFlags.NonPublic,null,new object[]{school,"Synthetic receipt scope",0L,user,true,""},null)!;var open=(Task)storeType.GetMethod("OpenAsync",BindingFlags.Static|BindingFlags.NonPublic)!.Invoke(null,new object[]{db,tx,school,CancellationToken.None})!;await open;var store=open.GetType().GetProperty("Result")!.GetValue(open)!;
 var scope=await(Task<JsonObject?>)loader.Invoke(null,new object[]{db,tx,actor,store,changes,CancellationToken.None})!;
 if(name is "allocation-uses-full-validation" or "mixed-payment-uses-full-validation" or "strict-stock-school-uses-full-validation" or "forged-source-rejected" or "allocated-amount-forged-rejected" or "allocated-target-forged-rejected")Check(scope is null,name+" exact read selector/proof falls back");
 else if(name=="numeric-invoice-id-fallback"){
  Check(scope is null,"numeric legacy invoice ID forces full-scope fallback");
  await using var cmd=new NpgsqlCommand("SELECT count(*) FILTER(WHERE payload->'id'='9007199254740993'::jsonb),count(*) FILTER(WHERE payload->'id'=to_jsonb('9007199254740992'::text)),(SELECT count(*) FROM native_operations WHERE school_id=@school) FROM school_records WHERE school_id=@school AND collection_path='[\"invoices\"]'",db,tx);cmd.Parameters.AddWithValue("school",school);await using var r=await cmd.ExecuteReaderAsync();await r.ReadAsync();Check(r.GetInt64(0)==1&&r.GetInt64(1)==1,"SQL preserves distinct raw numeric and string invoice IDs");Check(r.GetInt64(2)==0,"numeric identity proof sends no operation");
 }else{
  Check(scope is not null,name+" uses bounded ordinary receipt witnesses");
  if(name=="prior-allocated-receipt-retained")Check(Rows(scope,"financialVouchers").Any(v=>v["id"]?.ToString()=="PRIOR-RECEIPT445"&&v["allocations"] is JsonArray{Count:1}),"prior allocated voucher retained in scope");
  if(name=="prior-credit-application-retained")Check(Nested(scope,"studentCreditApplications326").Any(v=>v["id"]?.ToString()=="CREDIT-APPLY445"&&v["targetBaseAmount326"]?.GetValue<decimal>()==50),"prior credit target and exact book value retained");
  if(name=="historical-fx-book-value-retained"){
   var invoice=Rows(scope,"invoices").Single(v=>v["id"]?.ToString()==item["invoiceId"]!.ToString());var entry=Nested(scope,"journalEntries").Single(v=>v["sourceType"]?.ToString()=="invoice"&&v["sourceId"]?.ToString()==item["invoiceId"]!.ToString());Check(Nested(scope,"journalLines").Where(l=>l["journalId"]?.ToString()==entry["id"]?.ToString()&&l["accountId"]?.ToString()=="1103-AR").Sum(l=>l["debit"]!.GetValue<decimal>())==invoice["total"]!.GetValue<decimal>()*2,"historical invoice AR book value retained at original rate two");
  }
  if(name is "uppercase-global-number" or "kelvin-global-number" or "numeric-json-rounding-global-number")Check(Rows(scope,"expenses").Any(v=>v["id"]?.ToString()=="LEGACY-NUMBER445"),name+" global legacy number witness retained");
  if(name=="numeric-json-rounding-global-number")Check(Rows(scope,"expenses").Single(v=>v["id"]?.ToString()=="LEGACY-NUMBER445")["number"]?.ToString()=="9007199254740993","raw numeric collision witness reaches Jint before rounding");
  if(name=="legacy-invoice-object-number-peer")Check(Rows(scope,"invoices").Any(v=>v["id"]?.ToString()=="PEER-OBJECT445"&&v["number"] is JsonObject),"global legacy object invoice number peer retained");
 }
 await tx.RollbackAsync();Console.WriteLine(name+" read-only proof complete");
}
var report=new{ok=true,checksPassed=checks.Count,checks,actualCompiledScopeLoader=true,nativeRulesExecuted=false,readOnlyTransaction=true,backendDirectory=backend,backendAssemblySha256=Convert.ToHexString(System.Security.Cryptography.SHA256.HashData(File.ReadAllBytes(Path.Combine(backend,"SchoolManagement.SyncApi.dll")))).ToLowerInvariant(),originalsJournal=Path.GetFileName(journalFile),syntheticOnly=true,productionDataTouched=false,checkedUtc=DateTime.UtcNow};var output=Path.Combine(root,"artifacts","Sync445","RECEIPT_SCOPE_INSPECT445-"+Path.GetFileNameWithoutExtension(journalFile)+".json");File.WriteAllText(output,JsonSerializer.Serialize(report,new JsonSerializerOptions{WriteIndented=true}));Console.WriteLine(JsonSerializer.Serialize(new{ok=true,checks=checks.Count,output}));
