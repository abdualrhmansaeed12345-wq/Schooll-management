using System.Reflection;
using System.Text.Json.Nodes;
using SchoolManagement.SyncApi.Services;

var passed=0;var failures=new List<string>();
JsonObject C(string path)=>new(){["path"]=new JsonArray(path),["beforeExists"]=false,["afterExists"]=true,["after"]=new JsonArray(),["ensureCollection"]=true};
void Check(string name,JsonObject change,bool expected){var original=change.ToJsonString();var actual=(bool)typeof(NativeSyncService).GetMethod("EmptyInitialization",BindingFlags.NonPublic|BindingFlags.Static)!.Invoke(null,new object[]{change})!;if(actual!=expected||change.ToJsonString()!=original){failures.Add(name);Console.WriteLine("FAIL "+name);}else{passed++;Console.WriteLine("PASS "+name);}}
foreach(var path in new[]{"certificates","historicalResultImports","permissionAudit","deletedYears"}){
 Check("first absent empty collection "+path,C(path),true);
 var noEnsure=C(path);noEnsure.Remove("ensureCollection");Check("existing predicate does not require ensureCollection "+path,noEnsure,true);
 var existing=C(path);existing["beforeExists"]=true;Check("existing collection is not initializer "+path,existing,false);
 var deletion=C(path);deletion["afterExists"]=false;Check("collection deletion rejected "+path,deletion,false);
 var row=C(path);row["after"]=new JsonArray(new JsonObject{["id"]="SYNTHETIC"});Check("nonempty row remains guarded "+path,row,false);
 var value=C(path);value["after"]=new JsonObject();Check("object is not empty list "+path,value,false);
 var nullValue=C(path);nullValue["after"]=null;Check("null is not empty list "+path,nullValue,false);
 var keyed=C(path);keyed["path"]=new JsonArray(path,new JsonObject{["id"]="SYNTHETIC"});Check("keyed record remains guarded "+path,keyed,false);
 var nested=C(path);nested["path"]=new JsonArray("v12",path);Check("another location is not initialized "+path,nested,false);
 var scalar=C(path);scalar["path"]=new JsonArray(path,"field");Check("field edit remains guarded "+path,scalar,false);
}
Check("legacy library empty initializer retained",C("schoolLibrary"),true);
var library=C("schoolLibrary");library["after"]=new JsonArray(new JsonObject{["id"]="BOOK1"});Check("legacy library nonempty stays guarded",library,false);
Check("unknown domain still rejected",C("unknownDomain445"),false);
var noPath=C("certificates");noPath.Remove("path");Check("missing path rejected",noPath,false);
var emptyPath=C("certificates");emptyPath["path"]=new JsonArray();Check("empty path rejected",emptyPath,false);
Console.WriteLine(System.Text.Json.JsonSerializer.Serialize(new{passed,failed=failures.Count,failures}));Environment.ExitCode=failures.Count>0?1:0;
namespace SchoolManagement.SyncApi.Services {
 internal sealed partial class NativeSyncService {
  private static readonly HashSet<string> FinancialCollections=new(StringComparer.Ordinal);
  private static IEnumerable<JsonObject> Rows(JsonObject data,string key)=>(data[key] as JsonArray??[]).OfType<JsonObject>();
  private static IEnumerable<JsonObject> NestedRows(JsonObject data,string key)=>(data["v12"]?[key] as JsonArray??[]).OfType<JsonObject>();
  private static decimal Money(JsonNode? node)=>decimal.Parse(node!.ToString(),System.Globalization.CultureInfo.InvariantCulture);
  private static bool Yes(JsonNode? node,string key)=>(node?[key]?.ToString()??"").Equals("true",StringComparison.OrdinalIgnoreCase);
 }
}
