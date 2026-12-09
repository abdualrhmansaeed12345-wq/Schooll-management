using System.Reflection;
using System.Runtime.Loader;
using System.Text.Json.Nodes;
var backend=Path.GetFullPath(Environment.GetEnvironmentVariable("SCHOOL_SCOPE452_BACKEND")??throw new Exception("Explicit candidate backend required"));
if(!backend.Contains(Path.Combine("artifacts","Build435","BackendWindows-Scope452","Backend"),StringComparison.OrdinalIgnoreCase))throw new Exception("Explicit Scope452 candidate required");
AssemblyLoadContext.Default.Resolving+=(_,name)=>File.Exists(Path.Combine(backend,name.Name+".dll"))?AssemblyLoadContext.Default.LoadFromAssemblyPath(Path.Combine(backend,name.Name+".dll")):null;
var assembly=AssemblyLoadContext.Default.LoadFromAssemblyPath(Path.Combine(backend,"SchoolManagement.SyncApi.dll"));
var method=assembly.GetType("SchoolManagement.SyncApi.Services.NativeSyncService",true)!.GetMethod("DefinitionOnly452",BindingFlags.Static|BindingFlags.NonPublic)??throw new Exception("Actual compiled predicate missing");
bool Select(JsonArray changes)=>(bool)method.Invoke(null,[changes])!;
JsonArray Original()=>JsonNode.Parse("""[{"path":["classes",{"id":"C"},"active"],"beforeExists":true,"before":true,"afterExists":true,"after":false},{"path":["v12","academicStructureAudit292",{"id":"A"}],"beforeExists":false,"afterExists":true,"after":{"id":"A","entity":"classes","action":"archiveClass"}},{"path":["v12","operationLedger",{"id":"A"}],"beforeExists":false,"afterExists":true,"after":{"id":"A","kind":"academicStructure292","table":"classes"}}]""")!.AsArray();
var checks=0;void Check(bool value,string name){if(!value)throw new Exception(name);checks++;Console.WriteLine("PASS "+name);}
Check(Select(Original()),"actual compiled selector permits audited keyed class archive");
foreach(var root in new[]{"grades","monthlyAssessments","financialVouchers","invoices","users","years","settings","classSubjects","classCurricula","staff","schoolRooms","yearSnapshots","openingBalances"}){var x=Original();x.Add(new JsonObject{["path"]=new JsonArray(root,new JsonObject{["id"]="OTHER"}),["beforeExists"]=false,["afterExists"]=true,["after"]=new JsonObject{["id"]="OTHER"}});Check(!Select(x),"reject unrelated or historical root "+root);}
foreach(var extension in new[]{"gradeSubmissions","yearClosings","notifications","journalEntries","roleAudit"}){var x=Original();x.Add(new JsonObject{["path"]=new JsonArray("v12",extension,new JsonObject{["id"]="OTHER"}),["beforeExists"]=false,["afterExists"]=true,["after"]=new JsonObject{["id"]="OTHER"}});Check(!Select(x),"reject unrelated extension "+extension);}
var change=Original();change[2]!["after"]!["kind"]="financial";Check(!Select(change),"financial ledger cannot enter definition-only scope");
change=Original();change[2]!["beforeExists"]=true;Check(!Select(change),"old ledger edit cannot enter append-only scope");
change=Original();change[1]!["beforeExists"]=true;Check(!Select(change),"old academic audit edit stays strict");
change=Original();change[1]!["after"]!["action"]="updateClass";Check(!Select(change),"archive witness required");
change=Original();change[0]!["path"]=new JsonArray("classes");Check(!Select(change),"whole class replacement remains outside narrowed scope");
change=Original();change[0]!["path"]![1]!["id"]=true;Check(!Select(change),"boolean ID selector rejected");
change=Original();change[0]!["path"]![1]!["extra"]="wrong";Check(!Select(change),"selector cannot carry hidden properties");
Check(!Select(new JsonArray()),"empty changes never select definition replay");
foreach(var extension in new[]{"v6AuditLog","auditChain"}){var x=Original();x.Add(new JsonObject{["path"]=extension=="v6AuditLog"?new JsonArray(extension,new JsonObject{["id"]="LOG"}):new JsonArray("v12",extension,new JsonObject{["id"]="LOG"}),["beforeExists"]=false,["afterExists"]=true,["after"]=new JsonObject{["id"]="LOG"}});Check(Select(x),"original appended audit companion retained "+extension);}
Console.WriteLine($"PASS {checks} actual compiled definition-scope checks");
