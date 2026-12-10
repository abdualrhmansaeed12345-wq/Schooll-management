using System.Reflection;
using System.Runtime.Loader;
using System.Text.Json;
using System.Text.Json.Nodes;
if(args.Length!=2)throw new Exception("Usage: CashScope445 <project-root> <isolated-built-backend>");
var root=Path.GetFullPath(args[0]);var backend=Path.GetFullPath(args[1]);
if(!backend.StartsWith(Path.Combine(root,"artifacts")+Path.DirectorySeparatorChar,StringComparison.OrdinalIgnoreCase))throw new Exception("Isolated artifact backend required");
AssemblyLoadContext.Default.Resolving+=(_,name)=>File.Exists(Path.Combine(backend,name.Name+".dll"))?AssemblyLoadContext.Default.LoadFromAssemblyPath(Path.Combine(backend,name.Name+".dll")):null;
var assembly=AssemblyLoadContext.Default.LoadFromAssemblyPath(Path.Combine(backend,"SchoolManagement.SyncApi.dll"));var type=assembly.GetType("SchoolManagement.SyncApi.Services.NativeSyncService",true)!;
var gate=type.GetMethod("CashSessionRead445",BindingFlags.Static|BindingFlags.NonPublic)!;var projection=type.GetMethod("ProjectCashRows445",BindingFlags.Static|BindingFlags.NonPublic)!;
var fields=(Dictionary<string,string[]>)type.GetField("CashFields445",BindingFlags.Static|BindingFlags.NonPublic)!.GetValue(null)!;
var passed=0;var failures=new List<string>();void Check(string name,bool result){if(result)passed++;else failures.Add(name);}
bool Accept(JsonArray changes)=>(bool)gate.Invoke(null,new object[]{changes})!;
JsonObject Change(JsonArray path,JsonNode? after,bool before=false)=>new(){["path"]=path,["beforeExists"]=before,["afterExists"]=true,["after"]=after};
JsonObject Audit(string action,string id="CS1")=>Change(new JsonArray("v12","operationLedger",new JsonObject{["id"]="A-"+action}),new JsonObject{["id"]="A-"+action,["kind"]="financialManagement292",["table"]="cashSessions292",["action"]=action,["recordId"]=id,["after"]=new JsonObject{["id"]=id}});
JsonArray Open()=>new(Change(new JsonArray("cashSessions292",new JsonObject{["id"]="CS1"}),new JsonObject{["id"]="CS1"}),Audit("openCashSession"));
Check("pure keyed open",Accept(Open()));
var close=new JsonArray(Change(new JsonArray("cashSessions292",new JsonObject{["id"]="CS1"},"status"),JsonValue.Create("closed"),true),Audit("closeCashSession"));Check("scalar close",Accept(close));
var both=Open();both.Add(Audit("closeCashSession"));Check("coalesced open and close",Accept(both));
foreach(var table in new[]{"financialPolicies292","financialCostCenters292","financialApprovals292","cashSessions292","bankReconciliations292","financialTransfers292","financialAttachments292"}) {
 var init=Open();init.Add(Change(new JsonArray(table),new JsonArray()));Check("exact absent empty initializer "+table,Accept(init));
 var existing=Open();existing.Add(Change(new JsonArray(table),new JsonArray(),true));Check("existing initializer falls back "+table,!Accept(existing));
 var nonempty=Open();nonempty.Add(Change(new JsonArray(table),new JsonArray(new JsonObject{["id"]="OTHER"})));Check("nonempty initializer falls back "+table,!Accept(nonempty));
}
var cfg=Open();cfg.Add(Change(new JsonArray("settings","financeManagement292"),new JsonObject{["mode"]="simple"}));Check("absent management config is read candidate only",Accept(cfg));
cfg[^1]!["beforeExists"]=true;Check("existing management config falls back",!Accept(cfg));
foreach(var table in new[]{"invoices","payments","expenses","financialVouchers","bookPurchases","financialAccounts","users","years","openingBalances","unknown"}){var c=Open();c.Add(Change(new JsonArray(table,new JsonObject{["id"]="OTHER"}),new JsonObject{["id"]="OTHER"}));Check("mixed root falls back "+table,!Accept(c));}
foreach(var table in new[]{"journalEntries","journalLines","ledger250","yearClosings","notifications"}){var c=Open();c.Add(Change(new JsonArray("v12",table,new JsonObject{["id"]="OTHER"}),new JsonObject{["id"]="OTHER"}));Check("mixed extension falls back "+table,!Accept(c));}
var second=Open();second.Add(Audit("closeCashSession","CS2"));Check("second session falls back",!Accept(second));
var noAudit=Open();noAudit.RemoveAt(1);Check("no audit falls back",!Accept(noAudit));
var oldAudit=Open();oldAudit[1]!["beforeExists"]=true;Check("old audit falls back",!Accept(oldAudit));
var deletion=Open();deletion[0]!["afterExists"]=false;Check("session deletion falls back",!Accept(deletion));
var badId=Open();badId[0]!["after"]!["id"]="OTHER";Check("keyed identity mismatch falls back",!Accept(badId));
var duplicate=Open();duplicate.Add(duplicate[1]!.DeepClone());Check("duplicate path falls back",!Accept(duplicate));
var unknown=Open();unknown[1]!["after"]!["action"]="transfer";Check("other management action falls back",!Accept(unknown));
var missing=Open();missing[1]!["after"]!.AsObject().Remove("recordId");Check("missing audit reference falls back",!Accept(missing));
var flags=Open();flags[0]!["beforeExists"]="false";Check("string flags fall back",!Accept(flags));
var whole=Open();whole[0]!["path"]=new JsonArray("cashSessions292");whole[0]!["after"]=new JsonArray(new JsonObject{["id"]="CS1"});Check("whole session collection write falls back",!Accept(whole));
var note=close.DeepClone().AsArray();note[0]!["path"]![2]="openingCounted";Check("non-close scalar falls back",!Accept(note));
Check("empty change set falls back",!Accept(new JsonArray()));Check("nonobject change falls back",!Accept(new JsonArray(3)));
var rows=new JsonArray(new JsonObject{["id"]="A",["amount"]="12.50",["active"]=false,["status"]=null,["extra"]=new JsonObject{["private"]="unread"}},null,7,"legacy",new JsonObject{["amount"]=0},new JsonObject{["id"]=9007199254740993L,["amount"]=2});
var original=rows.ToJsonString();var projected=(JsonArray)projection.Invoke(null,new object[]{rows,fields["financialVouchers"]})!;
Check("projection keeps every position",projected.Count==rows.Count);Check("projection preserves raw numeric identity",JsonNode.DeepEquals(projected[^1]!["id"],rows[^1]!["id"]));
Check("projection preserves primitive/null rows",JsonNode.DeepEquals(projected[1],rows[1])&&JsonNode.DeepEquals(projected[2],rows[2])&&JsonNode.DeepEquals(projected[3],rows[3]));
Check("projection preserves raw amount type",projected[0]!["amount"]!.GetValue<string>()=="12.50");Check("projection preserves null property presence",projected[0]!.AsObject().ContainsKey("status")&&projected[0]!["status"] is null);
Check("projection preserves absent identity",!projected[4]!.AsObject().ContainsKey("id"));Check("projection omits only configured unread field",!projected[0]!.AsObject().ContainsKey("extra"));Check("projection never mutates original",original==rows.ToJsonString());
var home=Path.Combine(root,"artifacts","Network437","Integration-d627246a136f41478ee5c44f9a355019");
var journal=JsonNode.Parse(File.ReadAllBytes(Path.Combine(home,"history445-operations-initialized.private")))!;
if(journal["format"]?.ToString()!="synthetic-five-year-operations445")throw new Exception("Synthetic-only originals required");
var actual=journal["originals"]!.AsArray().OfType<JsonObject>().Single(g=>g["label"]?.ToString()=="large"&&g["name"]?.ToString()=="current-cash-reconciliation");
var changes=new JsonArray(actual["ops"]!.AsArray().SelectMany(o=>o!["payload"]!["changes"]!.AsArray()).Select(c=>c!.DeepClone()).ToArray());
Check("exact first-use original b88 passes selector",Accept(changes));
var fixture=JsonNode.Parse(File.ReadAllBytes(Path.Combine(home,"history445-large-initialized.synthetic.json")))!;
if(fixture["format"]?.ToString()!="synthetic-five-year445"||fixture["metrics"]?["syntheticDataOnly"]?.GetValue<bool>()!=true)throw new Exception("Synthetic fixture required");
var data=fixture["database"]!.DeepClone().AsObject();var counts=new JsonObject();
foreach(var (name,keep) in fields){var path=name.Split('.');var parent=path.Length==1?data:data["v12"]!.AsObject();if(parent[path[^1]] is JsonArray a){var p=(JsonArray)projection.Invoke(null,new object[]{a,keep})!;counts[name]=a.Count;Check("all historic rows/order preserved "+name,p.Count==a.Count&&p.Select((r,i)=>r is JsonObject o&&a[i] is JsonObject b?JsonNode.DeepEquals(o["id"],b["id"]):JsonNode.DeepEquals(r,a[i])).All(x=>x));parent[path[^1]]=p;}}
var output=Path.Combine(root,"artifacts","Sync445");Directory.CreateDirectory(output);var options=new JsonSerializerOptions{Encoder=System.Text.Encodings.Web.JavaScriptEncoder.UnsafeRelaxedJsonEscaping};
File.WriteAllText(Path.Combine(output,"cash-projected.synthetic.json"),data.ToJsonString(options));File.WriteAllText(Path.Combine(output,"CASH_FIELDS445.json"),JsonSerializer.Serialize(fields));
var report=new{passed,failed=failures.Count,failures,actualCompiledGateAndProjection=true,actualFirstUseOriginal=true,counts,syntheticOnly=true,noSql=true,noAckClaim=true,backendSha256=Convert.ToHexString(System.Security.Cryptography.SHA256.HashData(File.ReadAllBytes(Path.Combine(backend,"SchoolManagement.SyncApi.dll")))).ToLowerInvariant()};
File.WriteAllText(Path.Combine(output,"CASH_SCOPE_SELECTORS445.json"),JsonSerializer.Serialize(report,new JsonSerializerOptions{WriteIndented=true}));Console.WriteLine(JsonSerializer.Serialize(report));if(failures.Count>0)Environment.ExitCode=1;
