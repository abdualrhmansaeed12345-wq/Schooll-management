using System.Reflection;
using System.Text.Json.Nodes;

// Compare real server projection methods against the unchanged original 540
// logic. The test uses reflection: no mocks or replacement of production code.
var type=Type.GetType("SchoolManagement.SyncApi.Infrastructure.NativeRules, SchoolManagement.SyncApi",throwOnError:true)!;
const BindingFlags flags=BindingFlags.NonPublic|BindingFlags.Static;
var project=type.GetMethod("YearEvidenceLight432",flags)??throw new Exception("Server year projector not found");
var scope=type.GetMethod("YearEvidenceScope432",flags)??throw new Exception("Server cohort projector not found");
JsonObject Projection(JsonObject source)=>(JsonObject)(project.Invoke(null,[source])??throw new Exception("Projection failed"));
JsonObject Slice(JsonObject source,HashSet<string> students)=>(JsonObject)(scope.Invoke(null,[source,students])??throw new Exception("Cohort failed"));
var baseJson=JsonNode.Parse("""
{"settings":{"academicYearId":"Y2","schoolProfile":{"schoolCode":"TEST"}},
"years":[{"id":"Y1","closed":true},{"id":"Y2","active":true}],
"students":[{"id":"S1","name":"أحمد"},{"id":"S2","name":"سارة"}],
"enrollments":[{"yearId":"Y1","studentId":"S1"},{"yearId":"Y2","studentId":"S2"}],
"academicHistory":[{"studentId":"S1","yearId":"Y1"}],
"classes":[{"id":"C1","yearId":"Y1","branchId":"BOYS"},{"id":"C2","yearId":"Y2","branchId":"GIRLS"}],
"classCurricula":[{"id":"CR1","classId":"C1"}],
"grades":[{"id":"GR1","studentId":"S1","score":95}],
"v6AuditLog":[{"id":"A1","immutable":true}],
"v12":{"schoolProfile":{"genderPolicy404":{"boysBranchId":"BOYS","girlsBranchId":"GIRLS"}},
"branches250":[{"id":"BOYS","gender":"boys"},{"id":"GIRLS","gender":"girls"}],
"yearClosings":[{"id":"YCL1","fromYearId":"Y1","toYearId":"Y2"}],
"gradeSubmissions":[{"id":"GS1","studentId":"S1"}],
"auditChain":[{"id":"AUD1"}],"operationLedger":[{"id":"LED1"}]}}
""")!.AsObject();
var checks=0;
for(var variant=0;variant<5;variant++)
{
 var school=(JsonObject)baseJson.DeepClone();
 if(variant==1)school.Remove("v12");
 if(variant==2)school["v12"]=new JsonObject();
 if(variant==3)school.Remove("grades");
 if(variant==4)school["v12"]!["schoolProfile"]!["genderPolicy404"]!["boysBranchId"]="B2";
 var huge=new JsonArray();
 for(var i=0;i<1500;i++)huge.Add(new JsonObject{["id"]="FIN"+i,["note"]=new string('X',240)});
 school["financialVouchers"]=huge.DeepClone();
 if(school["v12"] is JsonObject x)x["financialVouchers"]=huge.DeepClone();
 var snapshot=school.ToJsonString();
 var previous=Original540(school);
 var current=Projection(school);
 if(current.ContainsKey("financialVouchers")||current.ContainsKey("v6AuditLog")
    || current["v12"] is JsonObject v && (v.ContainsKey("financialVouchers")||v.ContainsKey("auditChain")||v.ContainsKey("operationLedger")))
     throw new Exception("Large unrelated or historical data leaked into year cohort");
 if(current.ToJsonString().Length>=previous.ToJsonString().Length/2)
     throw new Exception("Bounded projection did not reduce unrelated cloned bytes");
 foreach(var ids in new[]{new HashSet<string>(["S1"]),new HashSet<string>(["S2"]),new HashSet<string>(["S1","S2"]),new HashSet<string>()})
 {
   if(!JsonNode.DeepEquals(Slice(previous,ids),Slice(current,ids)))
     throw new Exception($"Year evidence diverged: variant {variant}; cohort {string.Join(',',ids)}");
   checks++;
 }
 if(school.ToJsonString()!=snapshot)throw new Exception("School data or historic audit was mutated");
}
Console.WriteLine($"PASS: {checks} actual C# production-method comparisons, immutable source, excluded unrelated financial/audit payloads.");
static JsonObject Original540(JsonObject image)
{
 var result=new JsonObject();
 foreach(var field in image)
 {
  if(field.Key=="v6AuditLog")continue;
  if(field.Key=="v12" && field.Value is JsonObject extension)
    result[field.Key]=new JsonObject(extension.Where(p=>p.Key is not ("notifications" or "operationLedger" or "auditChain"))
      .Select(p=>KeyValuePair.Create(p.Key,p.Value?.DeepClone())));
  else result[field.Key]=field.Value?.DeepClone();
 }
 return result;
}
