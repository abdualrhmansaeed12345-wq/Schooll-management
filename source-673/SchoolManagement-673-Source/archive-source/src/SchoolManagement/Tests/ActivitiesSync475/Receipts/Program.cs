using System.Reflection;
using System.Runtime.Loader;
using System.Text.Json.Nodes;
using System.Text.Json;

var backend=Path.GetFullPath(args[0]);
AssemblyLoadContext.Default.Resolving+=(_,name)=>File.Exists(Path.Combine(backend,name.Name+".dll"))?AssemblyLoadContext.Default.LoadFromAssemblyPath(Path.Combine(backend,name.Name+".dll")):null;
var assembly=AssemblyLoadContext.Default.LoadFromAssemblyPath(Path.Combine(backend,"SchoolManagement.SyncApi.dll"));
var service=assembly.GetType("SchoolManagement.SyncApi.Services.NativeSyncService",true)!;
var guard=service.GetMethod("ActivityUnsupportedReceipt475",BindingFlags.Static|BindingFlags.NonPublic)!;
const string prefix="حارس هذا النوع من السجلات لم يكتمل بعد؛ العملية المحلية محفوظة: ";
var rows=new JsonArray();
void Check(string name,JsonObject receipt,bool expected){var actual=(bool)guard.Invoke(null,[receipt])!;rows.Add(new JsonObject{["name"]=name,["ok"]=actual==expected,["retryable"]=actual});}
// Match the Int64 revision read by the service from PostgreSQL.
JsonObject Receipt(string domain)=>new(){["status"]="Failed",["phase"]="Failed",["revision"]=0L,["errorCode"]="DOMAIN_GUARD_NOT_PORTED",["message"]=prefix+domain};
foreach(var domain in new[]{"radioPrograms","radioPrograms.","radioPrograms.topics","radioSegments","radioSegments.","radioSegments.name","v12.morningAssembly","v12.morningAssembly.topics","v12.morningAssembly.deletedAt"})Check(domain,Receipt(domain),true);
foreach(var (key,value) in new(string,JsonNode?)[]{("status",JsonValue.Create("Applied")),("phase",JsonValue.Create("Prepared")),("revision",JsonValue.Create(1)),("revision",JsonValue.Create("0")),("revision",null),("errorCode",JsonValue.Create("OPERATION_RETIRED461")),("errorCode",JsonValue.Create("BUSINESS_RULE_REJECTED")),("message",JsonValue.Create(prefix+"radioProgramsForged.topics")),("message",JsonValue.Create(prefix+"unknown")),("message",JsonValue.Create("السنة مقفلة"))}){var receipt=Receipt("radioPrograms.topics");receipt[key]=value;Check("deny-"+key+"-"+value,receipt,false);}
var report=new JsonObject{["ok"]=rows.OfType<JsonObject>().All(r=>r["ok"]!.GetValue<bool>()),["checks"]=rows.Count,["actualCompiledGuard"]=true,["syntheticOnly"]=true,["productionDataTouched"]=false,["backendSha256"]=Convert.ToHexString(System.Security.Cryptography.SHA256.HashData(File.ReadAllBytes(Path.Combine(backend,"SchoolManagement.SyncApi.dll")))).ToLowerInvariant(),["results"]=rows};
File.WriteAllText(args[1],report.ToJsonString(new JsonSerializerOptions{WriteIndented=true}));
Console.WriteLine(JsonSerializer.Serialize(new{ok=report["ok"]!.GetValue<bool>(),checks=rows.Count}));
if(!report["ok"]!.GetValue<bool>())Environment.ExitCode=1;
