using System.Reflection;
using System.Runtime.Loader;
using System.Text.Json;
using System.Text.Json.Nodes;
if(args.Length!=3)throw new Exception("Usage: ReceiptScope445 <project-root> <built-backend> <synthetic-history-originals>");
var root=Path.GetFullPath(args[0]);var backend=Path.GetFullPath(args[1]);var input=Path.GetFullPath(args[2]);
if((!backend.StartsWith(Path.Combine(root,"artifacts","Build435")+Path.DirectorySeparatorChar,StringComparison.OrdinalIgnoreCase)&&!backend.Equals(Path.Combine(root,"artifacts","Sync445","ReceiptScopeCompile","bin"),StringComparison.OrdinalIgnoreCase))||!input.StartsWith(Path.Combine(root,"artifacts","Network437","Integration-"),StringComparison.OrdinalIgnoreCase))throw new Exception("Explicit isolated artifacts only");
var journal=JsonNode.Parse(File.ReadAllBytes(input))!;if(journal["format"]?.ToString()!="synthetic-five-year-operations445")throw new Exception("Synthetic history originals required");
AssemblyLoadContext.Default.Resolving+=(_,name)=>File.Exists(Path.Combine(backend,name.Name+".dll"))?AssemblyLoadContext.Default.LoadFromAssemblyPath(Path.Combine(backend,name.Name+".dll")):null;
var assembly=AssemblyLoadContext.Default.LoadFromAssemblyPath(Path.Combine(backend,"SchoolManagement.SyncApi.dll"));var type=assembly.GetType("SchoolManagement.SyncApi.Services.NativeSyncService",true)!;
var method=type.GetMethod("OrdinaryReceipt445",BindingFlags.Static|BindingFlags.NonPublic);
var passed=0;var failed=new List<string>();void Check(string name,bool ok){if(ok){passed++;Console.WriteLine("PASS "+name);}else{failed.Add(name);Console.WriteLine("FAIL "+name);}}
bool Eligible(JsonArray changes){if(method is null)return false;var values=new object?[]{changes,null,null,null,null,null};return(bool)method.Invoke(null,values)!;}
JsonArray Changes(JsonObject group)=>new(group["ops"]!.AsArray().SelectMany(o=>o!["payload"]!["changes"]!.AsArray()).Select(c=>c!.DeepClone()).ToArray());
JsonObject Insert(JsonArray a,string table)=>a.OfType<JsonObject>().Single(c=>c["path"] is JsonArray{Count:2} p&&p[0]?.ToString()==table);
JsonObject Entry(JsonArray a)=>a.OfType<JsonObject>().Single(c=>c["path"] is JsonArray{Count:3} p&&p[0]?.ToString()=="v12"&&p[1]?.ToString()=="journalEntries");
JsonObject Line(JsonArray a)=>a.OfType<JsonObject>().First(c=>c["path"] is JsonArray{Count:3} p&&p[0]?.ToString()=="v12"&&p[1]?.ToString()=="journalLines");
JsonObject New(string[] path)=>new(){["path"]=new JsonArray(path.Select(s=>(JsonNode?)JsonValue.Create(s)).ToArray()),["beforeExists"]=false,["afterExists"]=true,["after"]=new JsonObject{["id"]="SYNTHETIC-OTHER"}};
var originals=journal["originals"]!.AsArray().OfType<JsonObject>().Where(g=>g["name"]?.ToString()=="current-receipt-with-history").ToArray();
if(originals.Length!=2||originals.Any(g=>!g["schoolId"]!.ToString().StartsWith("SCH-QAHIST445",StringComparison.Ordinal)))throw new Exception("Two canonical synthetic receipt originals required");
Check("actual compiled predicate exists",method is not null);
foreach(var group in originals){var changes=Changes(group);Check(group["label"]+" exact canonical ten-change receipt qualifies",changes.Count==10&&Eligible(changes));}
var basis=Changes(originals[0]);
void Negative(string name,Action<JsonArray> mutate){var a=basis.DeepClone().AsArray();mutate(a);Check(name,!Eligible(a));}
Check("empty delta does not qualify",!Eligible(new JsonArray()));
Negative("non-object change rejected",a=>a.Add(JsonValue.Create("bad")));
Negative("missing receipt rejected",a=>a.Remove(Insert(a,"financialVouchers")));
Negative("missing payment mirror rejected",a=>a.Remove(Insert(a,"payments")));
Negative("existing voucher edit rejected",a=>Insert(a,"financialVouchers")["beforeExists"]=true);
Negative("voucher deletion rejected",a=>Insert(a,"financialVouchers")["afterExists"]=false);
Negative("payment edit rejected",a=>Insert(a,"payments")["beforeExists"]=true);
Negative("payment deletion rejected",a=>Insert(a,"payments")["afterExists"]=false);
Negative("payment type cannot use receipt scope",a=>Insert(a,"financialVouchers")["after"]!["type"]="payment");
Negative("unposted voucher rejected",a=>Insert(a,"financialVouchers")["after"]!["status"]="draft");
Negative("purchase target rejected",a=>Insert(a,"financialVouchers")["after"]!["purchaseId"]="PURCHASE-OTHER");
Negative("staff target rejected",a=>Insert(a,"financialVouchers")["after"]!["staffId"]="STAFF-OTHER");
Negative("staff repayment rejected",a=>Insert(a,"financialVouchers")["after"]!["receiptKind"]="staffRepayment");
Negative("explicit empty allocations rejected",a=>Insert(a,"financialVouchers")["after"]!["allocations"]=new JsonArray());
Negative("allocation receipt rejected",a=>Insert(a,"financialVouchers")["after"]!["allocations"]=new JsonArray(new JsonObject{["targetType"]="invoice",["targetId"]="OTHER",["amount"]=1}));
Negative("non-ASCII new number falls back",a=>Insert(a,"financialVouchers")["after"]!["number"]="سند-1");
Negative("voucher keyed identity mismatch rejected",a=>Insert(a,"financialVouchers")["after"]!["id"]="OTHER");
Negative("mirror voucher link mismatch rejected",a=>Insert(a,"payments")["after"]!["voucherId"]="OTHER");
Negative("mirror ID mismatch rejected",a=>Insert(a,"payments")["after"]!["id"]="OTHER");
Negative("mirror invoice mismatch rejected",a=>Insert(a,"payments")["after"]!["invoiceId"]="OTHER");
Negative("mirror student mismatch rejected",a=>Insert(a,"payments")["after"]!["studentId"]="OTHER");
Negative("journal source mismatch rejected",a=>Entry(a)["after"]!["sourceId"]="OTHER");
Negative("journal source type mismatch rejected",a=>Entry(a)["after"]!["sourceType"]="manualJournal");
foreach(var value in new string?[]{"OLD","",null}){
 Negative("journal sourceDocumentId alias presence falls back: "+(value??"null"),a=>Entry(a)["after"]!["sourceDocumentId"]=value);
 Negative("journal line entryId alias presence falls back: "+(value??"null"),a=>Line(a)["after"]!["entryId"]=value);
}
Negative("existing journal edit rejected",a=>Entry(a)["beforeExists"]=true);
Negative("journal line parent mismatch rejected",a=>Line(a)["after"]!["journalId"]="OTHER");
Negative("existing journal line rejected",a=>Line(a)["beforeExists"]=true);
Negative("invoice non-settlement field rejected",a=>a.Add(new JsonObject{["path"]=new JsonArray("invoices",new JsonObject{["id"]=Insert(a,"financialVouchers")["after"]!["invoiceId"]!.DeepClone()},"total"),["beforeExists"]=true,["before"]=1000,["afterExists"]=true,["after"]=1}));
Negative("invoice settlement deletion rejected",a=>a.OfType<JsonObject>().First(c=>c["path"]?[0]?.ToString()=="invoices")["afterExists"]=false);
Negative("second invoice scalar rejected",a=>a.Add(new JsonObject{["path"]=new JsonArray("invoices",new JsonObject{["id"]="OTHER"},"paid"),["beforeExists"]=true,["before"]=0,["afterExists"]=true,["after"]=1}));
foreach(var name in new[]{"settings","users","financialAccounts","expenses","salaryTransactions","bookPurchases","bookDistributions","stockTransfers","financialTransfers292","cashSessions292","years","openingBalances"})Negative("mixed "+name+" falls back",a=>a.Add(New(new[]{name})));
foreach(var name in new[]{"studentCreditApplications326","yearClosings","ledger250","operationLedger","notifications"})Negative("mixed v12/"+name+" falls back",a=>a.Add(New(new[]{"v12",name})));
var identityMethod=type.GetMethod("ReceiptStringIdentities445",BindingFlags.Static|BindingFlags.NonPublic);
Check("actual stored identity predicate exists",identityMethod is not null);
bool Identity(JsonArray rows)=>identityMethod is not null&&(bool)identityMethod.Invoke(null,new object[]{rows})!;
Check("empty identity witness collection allowed",Identity(new JsonArray()));
Check("string identity witness allowed",Identity(new JsonArray(new JsonObject{["id"]="EXACT445"})));
foreach(var value in new JsonNode?[]{null,JsonValue.Create(9007199254740993L),JsonValue.Create(true),new JsonObject{["id"]="nested"},new JsonArray("nested"),JsonValue.Create("")})Check("non-string/empty identity witness falls back: "+(value?.ToJsonString()??"null"),!Identity(new JsonArray(new JsonObject{["id"]=value?.DeepClone()})));
Check("missing identity witness falls back",!Identity(new JsonArray(new JsonObject())));
Check("one invalid identity among valid witnesses falls back",!Identity(new JsonArray(new JsonObject{["id"]="VALID445"},new JsonObject{["id"]=9007199254740993L})));
Console.WriteLine(JsonSerializer.Serialize(new{passed,failed=failed.Count,failures=failed,predicatePresent=method is not null,actualCompiledPredicate=true,syntheticOnly=true,productionDataTouched=false}));if(failed.Count>0)Environment.ExitCode=1;
