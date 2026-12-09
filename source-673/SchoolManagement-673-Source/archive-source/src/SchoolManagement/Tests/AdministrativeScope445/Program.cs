using System.Reflection;
using System.Text.Json.Nodes;
using SchoolManagement.SyncApi.Services;

var passed=0;var failures=new List<string>();var selector=typeof(NativeSyncService).GetMethod("NativeAdministrativeActorRead445",BindingFlags.Static|BindingFlags.NonPublic);
JsonObject C(params JsonNode?[] path)=>new(){["path"]=new JsonArray(path),["beforeExists"]=true,["afterExists"]=true,["after"]="Synthetic"};
JsonObject Row(string table)=>C(table,new JsonObject{["id"]="SYNTHETIC"});
void Check(string name,JsonArray changes,bool expected){var json=changes.ToJsonString();var actual=selector?.Invoke(null,new object[]{changes}) is true;if(actual!=expected||json!=changes.ToJsonString()){failures.Add(name);Console.WriteLine("FAIL "+name);}else{passed++;Console.WriteLine("PASS "+name);}}
foreach(var root in new[]{"settings","v12"})foreach(var field in new[]{"phone","email","name","address","portalPhone","portalContactNote"})Check("typed profile "+root+"/"+field,new(C(root,"schoolProfile",field)),true);
foreach(var field in new[]{"weekend","dayStart","weekDays","weekStart","breakAfter","breakMinutes","lessonMinutes","lessonsPerDay"})Check("typed calendar "+field,new(C("v12","schoolCalendar",field)),true);
foreach(var table in new[]{"staffYears","classCurricula","classSubjects","timetable"})Check("keyed academic "+table,new(Row(table)),true);
foreach(var field in new[]{"yearIds","branchIds"}){Check("audited subject linkage "+field,new(Row("classSubjects"),C("subjects",new JsonObject{["id"]="SUB1"},field),Row("v6AuditLog"),C("v12","academicStructureAudit292",new JsonObject{["id"]="AUDIT1"})),true);Check("subject linkage without academic origin "+field,new(C("subjects",new JsonObject{["id"]="SUB1"},field)),false);}
foreach(var table in new[]{"users","staff","teachers","classes","subjects","years","financialYears","grades","monthlyAssessments","attendance","schoolActivities","studentBehaviors","lessonPlans","invoices","financialVouchers","stockTransfers","unknown"})Check("mixed protected root "+table,new(Row("timetable"),Row(table)),false);
foreach(var extension in new[]{"leaveRequests","dataChangeRequests","portalFeedback","gradeSubmissions","unlockRequests","roleTemplates250","roleTemplates","roleAudit292","yearClosings","yearReopenings","journalEntries","ledger250","schoolLicense","unknown"})Check("mixed protected extension "+extension,new(Row("timetable"),C("v12",extension,new JsonObject{["id"]="X"})),false);
foreach(var field in new[]{"educationGender","educationLayout306","genderPolicy404","principalPersonRef","schoolCode","unknown"})Check("profile semantic/identity field "+field,new(C("v12","schoolProfile",field)),false);
foreach(var field in new[]{"baseCurrency","attendancePolicy","staffAttendancePolicy","academicYearId","unknown"})Check("unrelated settings "+field,new(C("settings",field)),false);
foreach(var root in new[]{"settings","v12"})Check("whole profile "+root,new(C(root,"schoolProfile")),false);
Check("whole settings",new(C("settings")),false);Check("whole calendar",new(C("v12","schoolCalendar")),false);Check("whole v12",new(C("v12")),false);Check("whole academic array",new(C("timetable")),false);
foreach(var extension in new[]{"academicStructureAudit292","operationLedger","notifications","auditChain","operationCount","schoolLicenseUsage"}){Check("academic with retained audit "+extension,new(Row("timetable"),C("v12",extension,new JsonObject{["id"]="A"})),true);Check("audit alone "+extension,new(C("v12",extension,new JsonObject{["id"]="A"})),false);}
Check("malformed change",new(JsonValue.Create(5)),false);Check("empty changes",new(),false);Check("scalar academic row path",new(C("classSubjects","NOT-KEYED")),false);
if(args.Length==1){var scenarios=JsonNode.Parse(File.ReadAllText(args[0]))!["cases"]!.AsArray();foreach(var scenario in scenarios){if(scenario?["shapeChanges"] is not JsonArray changes)throw new Exception("Missing generated scenario changes");Check("actual generated shape "+scenario["name"],changes,scenario["selectorExpected"]!.GetValue<bool>());}}
Console.WriteLine(System.Text.Json.JsonSerializer.Serialize(new{passed,failed=failures.Count,failures}));Environment.ExitCode=failures.Count>0?1:0;
namespace SchoolManagement.SyncApi.Services { internal sealed partial class NativeSyncService {} }
