
using System.Reflection;
using System.Runtime.Loader;
using System.Text.Json;
using System.Text.Json.Nodes;
using System.Security.Cryptography;
var dll=Path.GetFullPath(args[0]);var resolver=new AssemblyDependencyResolver(dll);
AssemblyLoadContext.Default.Resolving+=(_,name)=>{var file=resolver.ResolveAssemblyToPath(name);return file is null?null:AssemblyLoadContext.Default.LoadFromAssemblyPath(file);};
var asm=AssemblyLoadContext.Default.LoadFromAssemblyPath(dll);
var method=asm.GetType("SchoolManagement.SyncApi.Services.NativeSyncService",true)!.GetMethod("ActivityNotificationScope485",BindingFlags.NonPublic|BindingFlags.Static)!;
if(method is null)throw new Exception("Production scope method missing");
var checks=new List<string>();
void Test(string label,JsonArray path,JsonNode? before,JsonNode? after,bool expected){
 var changes=new JsonArray(new JsonObject{["path"]=path,["before"]=before?.DeepClone(),["after"]=after?.DeepClone()});
 var bytes=changes.ToJsonString();var actual=(bool)method.Invoke(null,new object[]{changes})!;
 if(actual!=expected||changes.ToJsonString()!=bytes)throw new Exception(label);
 checks.Add(label);
}
JsonArray Row()=>new("v12","notifications",new JsonObject{["id"]="N485"});
JsonArray Leaf()=>new("v12","notifications",new JsonObject{["id"]="N485"},"deletedAt");
var values=new (string Name,JsonNode? Node,bool Radio)[]{
 ("missing",null,false),("text",JsonValue.Create("2026-11-03"),false),("boolean",JsonValue.Create(true),false),("number",JsonValue.Create(2),false),
 ("empty-list",new JsonArray(),false),("text-list",new JsonArray("A","B"),false),("empty-object",new JsonObject(),false),
 ("ordinary",JsonNode.Parse("""{"sourceType":"yearOpened312","type":"notice"}"""),false),
 ("radio-source",JsonNode.Parse("""{"sourceType":"radioProgram475"}"""),true),
 ("radio-type",JsonNode.Parse("""{"type":"الإذاعة المدرسية"}"""),true),
 ("radio-list",JsonNode.Parse("""[null,1,{"sourceType":"radioProgram475"}]"""),true)
};
foreach(var a in values)foreach(var b in values){
 Test("row "+a.Name+" -> "+b.Name,Row(),a.Node,b.Node,a.Radio||b.Radio);
 Test("collection "+a.Name+" -> "+b.Name,new JsonArray("v12","notifications"),a.Node,b.Node,a.Radio||b.Radio);
 Test("leaf "+a.Name+" -> "+b.Name,Leaf(),a.Node,b.Node,true);
 Test("unrelated "+a.Name+" -> "+b.Name,new JsonArray("v12","operationLedger"),a.Node,b.Node,false);
}
Test("nested recipients array",new JsonArray("v12","notifications",new JsonObject{["id"]="N485"},"recipients",0),"A","B",true);
Test("ordinary boolean leaf",new JsonArray("v12","notifications",new JsonObject{["id"]="N485"},"active"),true,false,true);
if((bool)method.Invoke(null,new object[]{new JsonArray()})!)throw new Exception("empty batch");
checks.Add("empty batch");
var result=new{ok=true,checks=checks.Count,backendSha256=Convert.ToHexString(SHA256.HashData(File.ReadAllBytes(dll))).ToLowerInvariant(),cases=checks};
File.WriteAllText(args[1],JsonSerializer.Serialize(result,new JsonSerializerOptions{WriteIndented=true}));Console.WriteLine("PASS production scope cases: "+checks.Count);
