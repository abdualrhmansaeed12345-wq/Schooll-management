using System.Reflection;
using System.Text.Json.Nodes;
using SchoolManagement.SyncApi.Services;

var passed=0;var failed=new List<string>();
JsonObject Change(JsonArray path,JsonNode? after=null,bool before=false)=>new(){["path"]=path,["beforeExists"]=before,["afterExists"]=true,["after"]=after};
JsonObject Staff(string table="staffAttendance")=>Change(new(table,new JsonObject{["id"]="QA-STAFF-ROW"}),new JsonObject{["id"]="QA-STAFF-ROW",["staffId"]="QA-STAFF"});
JsonObject Decision(string id="QA-REQUEST",string field="status")=>Change(new("v12","leaveRequests",new JsonObject{["id"]=id},field),JsonValue.Create("Synthetic decision"),field=="status");
JsonObject Stored(string id="QA-REQUEST",string staff="QA-STAFF",string student="")=>new(){["id"]=id,["staffId"]=staff,["studentId"]=student};
async Task Check(string name,JsonArray changes,JsonArray stored,bool expected,int? expectedQueries=null){
 var wire=changes.ToJsonString();NativeSyncService.Stored=stored;NativeSyncService.Queries=0;
 var method=typeof(NativeSyncService).GetMethod("StaffAccountRead445Async",BindingFlags.NonPublic|BindingFlags.Static);
 var result=method is not null&&await(Task<bool>)method.Invoke(null,new object[]{new Npgsql.NpgsqlConnection(),new Npgsql.NpgsqlTransaction(),new NativeSyncService.Actor("SCH-SYNTHETIC445"),changes,CancellationToken.None})!;
 if(result!=expected||wire!=changes.ToJsonString()||method is not null&&expectedQueries is not null&&NativeSyncService.Queries!=expectedQueries){failed.Add(name+": expected="+expected+", actual="+result+", queries="+NativeSyncService.Queries);Console.WriteLine("FAIL "+failed[^1]);}else{passed++;Console.WriteLine("PASS "+name);}
}
await Check("exact scalar staff decision with correlated staff rows",new(Decision(),Decision(field:"approvedBy"),Decision(field:"approvedByName"),Decision(field:"decidedAt"),Staff(),Staff("leaves")),new(Stored()),true,1);
foreach(var table in new[]{"staffAttendance","staffAttendanceDays","staffDeductions","leaves"})await Check("staff root "+table,new(Staff(table)),new(),true,0);
await Check("staff-only decision requires stored staff proof",new(Decision()),new(Stored()),true,1);
await Check("missing request fails closed",new(Staff(),Decision()),new(),false,1);
await Check("student request fails closed",new(Staff(),Decision()),new(Stored(staff:"",student:"QA-STUDENT")),false,1);
await Check("ambiguous staff and student request fails closed",new(Staff(),Decision()),new(Stored(student:"QA-STUDENT")),false,1);
await Check("duplicate stored request fails closed",new(Staff(),Decision()),new(Stored(),Stored()),false,1);
await Check("wrong stored request fails closed",new(Staff(),Decision()),new(Stored(id:"QA-OTHER")),false,1);
await Check("two request IDs must both have stored staff proof",new(Staff(),Decision(),Decision("QA-SECOND")),new(Stored(),Stored("QA-SECOND")),true,1);
await Check("one unproved request blocks projection",new(Staff(),Decision(),Decision("QA-SECOND")),new(Stored()),false,1);
foreach(var root in new[]{"users","settings","students","grades","monthlyAssessments","invoices","financialVouchers","roleTemplates250","unknown"})await Check("mixed root "+root+" stays full",new(Staff(),Change(new(root),new JsonArray())),new(),false,0);
foreach(var extension in new[]{"dataChangeRequests","registrationRequests","gradeSubmissions","roleTemplates250","schoolLicense"})await Check("mixed extension "+extension+" stays full",new(Staff(),Change(new("v12",extension),new JsonArray())),new(),false,0);
foreach(var field in new[]{"staffId","studentId","userId","reason","from","to"})await Check("request identity or body edit "+field+" stays full",new(Staff(),Decision(field:field)),new(Stored()),false,0);
await Check("new full request stays full",new(Staff(),Change(new("v12","leaveRequests",new JsonObject{["id"]="QA-REQUEST"}),Stored())),new(Stored()),false,0);
await Check("whole request collection stays full",new(Staff(),Change(new("v12","leaveRequests"),new JsonArray(Stored()))),new(Stored()),false,0);
await Check("metadata alone stays full",new(Change(new("v12","operationCount"),JsonValue.Create(1))),new(),false,0);
await Check("empty changes stay full",new(),new(),false,0);
await Check("malformed change stays full",new(JsonValue.Create(7)),new(),false,0);
await Check("empty staff initializer alone is not durable business evidence",new(Change(new("staffAttendance"),new JsonArray())),new(),false,0);
Console.WriteLine(System.Text.Json.JsonSerializer.Serialize(new{passed,failed=failed.Count,failures=failed}));Environment.ExitCode=failed.Count>0?1:0;

namespace Npgsql { internal sealed class NpgsqlConnection {} internal sealed class NpgsqlTransaction {} }
namespace SchoolManagement.SyncApi.Services {
 internal sealed partial class NativeSyncService {
  internal sealed record Actor(string SchoolId);
  internal static JsonArray Stored=new();internal static int Queries;
  private static Task<JsonArray> ReadRowsAsync(Npgsql.NpgsqlConnection db,Npgsql.NpgsqlTransaction tx,string school,string path,string filter,CancellationToken ct,params (string Name,object Value)[] args){
   if(school!="SCH-SYNTHETIC445"||path!="[\"v12\",\"leaveRequests\"]"||filter!="entity_id=ANY(@ids)"||args.Length!=1||args[0].Name!="ids"||args[0].Value is not string[] ids||ids.Length==0)throw new Exception("Unexpected scope query");Queries++;return Task.FromResult(Stored.DeepClone().AsArray());
  }
 }
}
