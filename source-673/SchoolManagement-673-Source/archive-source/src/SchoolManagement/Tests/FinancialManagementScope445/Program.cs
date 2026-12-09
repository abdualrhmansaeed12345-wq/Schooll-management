using System.Reflection;
using System.Text.Json.Nodes;
using SchoolManagement.SyncApi.Services;

var passed=0;var failures=new List<string>();
JsonObject C(params JsonNode?[] path)=>new(){["path"]=new JsonArray(path),["beforeExists"]=false,["afterExists"]=true,["after"]=new JsonObject{["id"]="SYNTHETIC"}};
JsonObject R(string root)=>C(root,new JsonObject{["id"]="SYNTHETIC"});
bool Invoke(string method,JsonArray changes)=>(bool)typeof(NativeSyncService).GetMethod(method,BindingFlags.NonPublic|BindingFlags.Static)!.Invoke(null,new object[]{changes})!;
void Check(string name,JsonArray changes,bool expected){var original=changes.ToJsonString();var actual=Invoke("FinancialAccountRead431",changes);if(actual!=expected||original!=changes.ToJsonString()){failures.Add(name);Console.WriteLine("FAIL "+name);}else{passed++;Console.WriteLine("PASS "+name);}}
foreach(var table in new[]{"financialPolicies292","financialCostCenters292","financialApprovals292","cashSessions292","bankReconciliations292","financialTransfers292","financialAttachments292"}){
 Check("management actor projection "+table,new(R(table)),true);
 Check("management audit remains scoped "+table,new(R(table),C("v12","operationLedger",new JsonObject{["id"]="A1"})),true);
 Check("management policy remains scoped "+table,new(R(table),C("settings","financeManagement292","mode")),true);
 Check("mixed user body retains permissions "+table,new(R(table),R("users")),false);
}
foreach(var table in new[]{"users","staff","students","grades","monthlyAssessments","schoolActivities","studentBehaviors","unknown"})Check("mixed root "+table,new(R("financialTransfers292"),R(table)),false);
foreach(var extension in new[]{"roleTemplates250","roleTemplates","gradeSubmissions","leaveRequests","yearClosings","unknown"})Check("mixed extension "+extension,new(R("financialTransfers292"),C("v12",extension,new JsonObject{["id"]="X"})),false);
Check("mixed role change stays full",new(R("financialPolicies292"),C("users",new JsonObject{["id"]="U1"},"role")),false);
Check("whole settings stays full",new(R("financialPolicies292"),C("settings")),false);
Check("unrelated financial settings stays full",new(R("financialPolicies292"),C("settings","baseCurrency")),false);
Check("settings alone stays full",new(C("settings","financeManagement292","mode")),false);
Check("existing invoice projection preserved",new(R("invoices")),true);
Check("existing account edit stays full",new(R("financialAccounts")),false);
Check("empty changes stays full",new(),false);
Check("malformed change stays full",new(JsonValue.Create(3)),false);
Console.WriteLine(System.Text.Json.JsonSerializer.Serialize(new{passed,failed=failures.Count,failures}));Environment.ExitCode=failures.Count>0?1:0;
namespace SchoolManagement.SyncApi.Services {internal sealed partial class NativeSyncService {private static readonly HashSet<string> TransportCollections=new(StringComparer.Ordinal);}}
