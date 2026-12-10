using System.Reflection;
using System.Runtime.Loader;
using System.Text.Json.Nodes;
using System.Security.Cryptography;
using System.Text;
var backend=Path.GetFullPath(args[0]);
AssemblyLoadContext.Default.Resolving+=(_,n)=>File.Exists(Path.Combine(backend,n.Name+".dll"))?AssemblyLoadContext.Default.LoadFromAssemblyPath(Path.Combine(backend,n.Name+".dll")):null;
var asm=AssemblyLoadContext.Default.LoadFromAssemblyPath(Path.Combine(backend,"SchoolManagement.SyncApi.dll"));
var type=asm.GetType("SchoolManagement.SyncApi.Services.NativeSyncService",true)!;
object? Call(string method,params object[] values)=>type.GetMethod(method,BindingFlags.Static|BindingFlags.NonPublic)!.Invoke(null,values);
var checks=new List<string>();
void Check(bool ok,string name){if(!ok)throw new Exception(name);checks.Add(name);Console.WriteLine("PASS "+name);}
string Hash(string value)=>Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(value))).ToLowerInvariant();
var family=new JsonObject{["role"]="parent"};
var primary="SYNTHETIC471-PRIMARY";var extra="SYNTHETIC471-EXTRA";var third="SYNTHETIC471-THIRD";
JsonObject Binding()=>new(){["deviceHash"]=Hash(primary),["active"]=true,["boundAt"]="2026-10-01T00:00:00Z",["maxDevices"]=3,["passwordAuthenticatedDevices461"]=true,["additionalDevices"]=new JsonArray(new JsonObject{["deviceHash"]=Hash(extra),["active"]=true,["boundAt"]="2026-10-03T00:00:00Z"})};
JsonObject Approval(string id="PERMISSION471",string status="approved")=>new(){["id"]=id,["status"]=status,["reviewedBy"]="SYNTHETIC471-MANAGER",["reviewedAt"]="2026-10-02T00:00:00Z",["maxDevicesAfter"]=2};
bool Match(JsonObject binding,string install)=> (bool)Call("DeviceMatchesRole471",family,"sha256:"+Hash(primary),binding,install)!;
foreach(var role in new[]{"parent","guardian","student","ولي الأمر","ولي-امر","طالب"})Check((bool)Call("FamilyAccount471",new JsonObject{["role"]=role})!,"authoritative family role "+role);
foreach(var role in new[]{"teacher","admin","manager","classhead"})Check(!(bool)Call("FamilyAccount471",new JsonObject{["role"]=role})!,"existing non-family role "+role);
var b=Binding();Check(Match(b,primary),"primary remains valid with old unlimited metadata");Check(!Match(b,extra),"old additional phone needs approval despite maxDevices=3");
foreach(var status in new[]{"pending","rejected"}){b=Binding();b["requests357"]=new JsonArray(Approval(status:status));Check(!Match(b,extra),status+" is not approval");}
b=Binding();b["requests357"]=new JsonArray(Approval());Check(Match(b,extra),"genuine legacy approved extra survives");
Call("StampFamilyApprovals471",b);var stamp=b.ToJsonString();Call("StampFamilyApprovals471",b);Check(b.ToJsonString()==stamp,"legacy migration stamping is idempotent");
Check(!(bool)Call("ClaimFamilyDevice471",b,Hash(third))!,"legacy permission cannot grant a second extra");
b["additionalDevices"]![0]!["active"]=false;Check(!Match(b,extra),"revoked approved phone stays denied");Check(!(bool)Call("ClaimFamilyDevice471",b,Hash(third))!,"revoked permission remains consumed");
b=Binding();b["additionalDevices"]=new JsonArray();var a=Approval();a["claimedDeviceHash471"]=Hash(extra);b["requests357"]=new JsonArray(a);Check(!(bool)Call("ClaimFamilyDevice471",b,Hash(third))!,"orphaned claimed permission cannot be recycled");
b=Binding();a=Approval();a["reviewedAt"]="2026-10-04T00:00:00Z";b["requests357"]=new JsonArray(a);Check(!Match(b,extra),"old phone before approval does not inherit permission");var before=b["additionalDevices"]![0]!["boundAt"]!.ToString();Check((bool)Call("ClaimFamilyDevice471",b,Hash(extra))!,"explicit later approval can authorize that phone");Check(Match(b,extra),"new claimed phone is authorized");Check(b["additionalDevices"]![0]!["previousBoundAt471"]!.ToString()==before,"historical phone binding time is retained");Check(!(bool)Call("ClaimFamilyDevice471",b,Hash(third))!,"new permission is consumed once");
b=Binding();a=Approval();a["reviewedAt"]="invalid";b["requests357"]=new JsonArray(a);Check(!Match(b,extra),"malformed approval cannot authorize a phone");
Check(!(bool)Call("FamilyAccount471",new JsonObject{["role"]="parent",["isFullAdmin"]=true})!,"stored full administrator retains manager behavior");
foreach(var role in new[]{"teacher","معلم","مدرس"}){
 var teacher=new JsonObject{["role"]=role};Check((bool)Call("ApprovalBoundAccount502",teacher)!,"teacher role requires approval "+role);
 var binding=Binding();Check((bool)Call("DeviceMatchesRole471",teacher,"sha256:"+Hash(primary),binding,primary)!,"teacher primary retained "+role);
 Check(!(bool)Call("DeviceMatchesRole471",teacher,"sha256:"+Hash(primary),binding,extra)!,"teacher unapproved legacy extra denied "+role);
 binding["requests357"]=new JsonArray(Approval());Check((bool)Call("DeviceMatchesRole471",teacher,"sha256:"+Hash(primary),binding,extra)!,"teacher genuine legacy approval retained "+role);
 teacher["isFullAdmin"]=true;Check(!(bool)Call("ApprovalBoundAccount502",teacher)!,"full administrator keeps existing behavior "+role);
}
File.WriteAllText(args[1],new JsonObject{["ok"]=true,["checks"]=checks.Count,["syntheticOnly"]=true,["backendSha256"]=HashFile(),["results"]=new JsonArray(checks.Select(x=>(JsonNode?)JsonValue.Create(x)).ToArray())}.ToJsonString());
string HashFile()=>Convert.ToHexString(SHA256.HashData(File.ReadAllBytes(Path.Combine(backend,"SchoolManagement.SyncApi.dll")))).ToLowerInvariant();
