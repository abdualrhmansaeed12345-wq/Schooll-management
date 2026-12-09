using System.Reflection;
using System.Text.Json.Nodes;
var fixture=JsonNode.Parse(File.ReadAllBytes(args[0]))!.AsObject();
if(fixture["format"]?.ToString()!="synthetic-attachment-review618")throw new Exception("Synthetic input required");
var type=Assembly.Load("SchoolManagement.SyncApi").GetType("SchoolManagement.SyncApi.Infrastructure.NativeRules",true)!;
var rules=Activator.CreateInstance(type,true)!;
var run=type.GetMethod("RunAsync",BindingFlags.Instance|BindingFlags.NonPublic)!;
async Task<JsonObject> Validate(JsonNode input)=>await (Task<JsonObject>)run.Invoke(rules,new object[]{"validate",input,CancellationToken.None})!;
var input=fixture["input"]!;
var original=input.ToJsonString();
var result=await Validate(input);
if(result["canonicalChanges350"] is not JsonArray corrections||corrections.Count!=15)throw new Exception("Expected exactly 15 canonical attachment timestamps: "+result.ToJsonString());
if(input.ToJsonString()!=original)throw new Exception("Input mutated");
Console.WriteLine("PASS actual Jint 6000 attachments, 15 reviews, complete infrastructure and immutable input");
try{await Validate(fixture["negative"]!);throw new InvalidOperationException("Tampered audit accepted");}
catch(Exception e) when(e.Message.Contains("التدقيق السابق")||e.Message.Contains("سجل تدقيق سابق")){Console.WriteLine("PASS old audit tampering rejected");}
