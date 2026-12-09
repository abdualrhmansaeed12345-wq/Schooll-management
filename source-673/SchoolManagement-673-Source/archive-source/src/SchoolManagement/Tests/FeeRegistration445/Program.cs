using System.Reflection;
using System.Runtime.Loader;
using System.Text.Json;
using System.Text.Json.Nodes;
if(args.Length!=3)throw new Exception("Usage: FeeRegistration445 <project-root> <built-backend> <synthetic-history-originals>");
var root=Path.GetFullPath(args[0]);var backend=Path.GetFullPath(args[1]);var input=Path.GetFullPath(args[2]);
if(!backend.StartsWith(Path.Combine(root,"artifacts","Build435")+Path.DirectorySeparatorChar,StringComparison.OrdinalIgnoreCase)||!input.StartsWith(Path.Combine(root,"artifacts","Network437","Integration-"),StringComparison.OrdinalIgnoreCase))throw new Exception("Explicit isolated artifacts only");
var journal=JsonNode.Parse(File.ReadAllBytes(input))!;if(journal["format"]?.ToString()!="synthetic-five-year-operations445")throw new Exception("Synthetic history originals required");
AssemblyLoadContext.Default.Resolving+=(_,name)=>File.Exists(Path.Combine(backend,name.Name+".dll"))?AssemblyLoadContext.Default.LoadFromAssemblyPath(Path.Combine(backend,name.Name+".dll")):null;var assembly=AssemblyLoadContext.Default.LoadFromAssemblyPath(Path.Combine(backend,"SchoolManagement.SyncApi.dll"));var type=assembly.GetType("SchoolManagement.SyncApi.Services.NativeSyncService",true)!;
bool Fee(JsonArray changes){var values=new object?[]{changes,null,null,null};return(bool)type.GetMethod("FeeRegistration431",BindingFlags.Static|BindingFlags.NonPublic)!.Invoke(null,values)!;}
bool Account(JsonArray changes)=>(bool)type.GetMethod("RegistrationAccountRead431",BindingFlags.Static|BindingFlags.NonPublic)!.Invoke(null,new object[]{changes})!;
bool Init(JsonObject c,string name)=>c["path"] is JsonArray{Count:2} p&&p[0]?.ToString()=="v12"&&p[1]?.ToString()==name&&c["after"] is JsonArray;
JsonObject Request(JsonArray a)=>a.OfType<JsonObject>().Single(c=>c["path"] is JsonArray{Count:3} p&&p[0]?.ToString()=="v12"&&p[1]?.ToString()=="registrationRequests");
JsonObject Invoice(JsonArray a)=>a.OfType<JsonObject>().Single(c=>c["path"] is JsonArray{Count:2} p&&p[0]?.ToString()=="invoices");
var passed=0;var failed=new List<string>();void Check(string name,bool ok){if(ok){passed++;Console.WriteLine("PASS "+name);}else{failed.Add(name);Console.WriteLine("FAIL "+name);}}
var originals=journal["originals"]!.AsArray().OfType<JsonObject>().Where(g=>g["name"]?.ToString()=="management-registration-and-fee-invoice").ToArray();if(originals.Length!=2||originals.Any(g=>!g["schoolId"]!.ToString().StartsWith("SCH-QAHIST445",StringComparison.Ordinal)))throw new Exception("Two synthetic school originals required");
foreach(var g in originals){var original=new JsonArray(g["ops"]!.AsArray().SelectMany(o=>o!["payload"]!["changes"]!.AsArray()).Select(c=>c!.DeepClone()).ToArray());var label=g["label"]!.ToString();Check(label+" actual16 includes first-use initializers",original.Count==16&&Account(original)&&Fee(original));var noInit=new JsonArray(original.OfType<JsonObject>().Where(c=>!(Init(c,"registrationPeriods")||Init(c,"registrationRequests")||Init(c,"onlinePaymentRequests"))).Select(c=>(JsonNode)c.DeepClone()).ToArray());Check(label+" existing initialized selector remains eligible",Account(noInit)&&Fee(noInit));}
var basis=new JsonArray(originals[0]["ops"]!.AsArray().SelectMany(o=>o!["payload"]!["changes"]!.AsArray()).Select(c=>c!.DeepClone()).ToArray());
void Negative(string name,Action<JsonArray> mutate){var changes=basis.DeepClone().AsArray();mutate(changes);Check(name,!Fee(changes));}
foreach(var name in new[]{"registrationPeriods","registrationRequests","onlinePaymentRequests"}){
 Negative(name+" whole populated list rejected",a=>a.OfType<JsonObject>().Single(c=>Init(c,name))["after"]=new JsonArray(new JsonObject{["id"]="SYNTHETIC-OTHER"}));
 Negative(name+" existing empty list replacement rejected",a=>{var c=a.OfType<JsonObject>().Single(c=>Init(c,name));c["beforeExists"]=true;c["before"]=new JsonArray();});
 Negative(name+" deletion rejected",a=>a.OfType<JsonObject>().Single(c=>Init(c,name))["afterExists"]=false);
}
foreach(var rootName in new[]{"users","roles","grades","schoolBooks","bookDistributions","financialVouchers"})Negative("unsafe mixed "+rootName,a=>a.Add(new JsonObject{["path"]=new JsonArray(rootName,new JsonObject{["id"]="SYNTHETIC-OTHER"}),["beforeExists"]=false,["afterExists"]=true,["after"]=new JsonObject{["id"]="SYNTHETIC-OTHER"}}));
Negative("whole v12 write rejected",a=>a.Add(new JsonObject{["path"]=new JsonArray("v12"),["beforeExists"]=true,["afterExists"]=true,["before"]=new JsonObject(),["after"]=new JsonObject()}));
Negative("paid management request rejected",a=>Request(a)["after"]!["paidAmount"]=1);
Negative("pending management request rejected",a=>Request(a)["after"]!["status"]="pending");
Negative("existing request edit rejected",a=>Request(a)["beforeExists"]=true);
Negative("book invoice remains full-scope",a=>Invoice(a)["after"]!["items"]![0]!["type"]="book");
Negative("transport invoice remains full-scope",a=>Invoice(a)["after"]!["items"]![0]!["isTransport"]=true);
Negative("bus linked invoice remains full-scope",a=>Invoice(a)["after"]!["items"]![0]!["busId"]="SYNTHETIC-BUS");
Negative("existing invoice edit remains full-scope",a=>Invoice(a)["beforeExists"]=true);
Negative("initializer alone cannot qualify",a=>{var row=Request(a);a.Remove(row);});
Console.WriteLine(JsonSerializer.Serialize(new{passed,failed=failed.Count,failures=failed,actualCompiledSelectors=true,syntheticOnly=true,productionDataTouched=false}));if(failed.Count>0)Environment.ExitCode=1;
