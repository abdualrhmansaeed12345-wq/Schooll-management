using System.Reflection;
using System.Text.Json.Nodes;
var service=Assembly.Load("SchoolManagement.SyncApi").GetType("SchoolManagement.SyncApi.Services.NativeSyncService",true)!;
var actorType=service.GetNestedType("Actor",BindingFlags.NonPublic)!;
var method=service.GetMethod("ValidateHealth610",BindingFlags.NonPublic|BindingFlags.Static)!;
object Actor(bool admin)=>Activator.CreateInstance(actorType,BindingFlags.Instance|BindingFlags.Public|BindingFlags.NonPublic,null,new object[]{"SCH-QA610","QA",1L,new JsonObject{["id"]="A"},admin,""},null)!;
JsonObject Data(JsonObject? row=null)=>new(){["students"]=new JsonArray(new JsonObject{["id"]="S1"},new JsonObject{["id"]="S2"}),["studentHealth292"]=row is null?new JsonArray():new JsonArray(row.DeepClone())};
var health=new JsonObject{["id"]="H1",["studentId"]="S1",["active"]=true,["createdBy"]="A",["updatedBy"]="A",["createdAt"]="2026-11-28T00:00:00Z",["updatedAt"]="2026-11-28T00:00:00Z",["bloodType"]="A+"};
JsonArray Change(string id="H1",string? field=null){var p=new JsonArray("studentHealth292",new JsonObject{["id"]=id});if(field is not null)p.Add(field);return new JsonArray(new JsonObject{["path"]=p,["beforeExists"]=true,["afterExists"]=true,["after"]=health.DeepClone()});}
void Check(string name,JsonObject before,JsonObject after,JsonArray delta,bool admin,string? reject=null){
 try{method.Invoke(null,new object[]{before,after,delta,Actor(admin)});if(reject is not null)throw new Exception("Accepted: "+name);}
 catch(TargetInvocationException e){if(reject is null)throw;var code=e.InnerException?.GetType().GetProperty("Code",BindingFlags.Instance|BindingFlags.Public|BindingFlags.NonPublic)?.GetValue(e.InnerException)?.ToString();if(code!=reject)throw new Exception(name+": "+code,e);}
 Console.WriteLine("PASS "+name);
}
Check("create",Data(),Data(health),Change(),true);
var next=(JsonObject)health.DeepClone();next["allergies"]="synthetic";
Check("edit",Data(health),Data(next),Change(field:"allergies"),true);
Check("unauthorized",Data(health),Data(next),Change(),false,"STUDENT_HEALTH_ADMIN_REQUIRED");
Check("delete",Data(health),Data(),Change(),true,"STUDENT_HEALTH_DELETE_FORBIDDEN");
var rebind=(JsonObject)health.DeepClone();rebind["studentId"]="S2";
Check("rebind",Data(health),Data(rebind),Change(),true,"STUDENT_HEALTH_IDENTITY_IMMUTABLE");
var duplicate=Data(health);var dup=(JsonObject)health.DeepClone();dup["id"]="H2";duplicate["studentHealth292"]!.AsArray().Add(dup);
Check("duplicate",Data(health),duplicate,Change("H2"),true,"STUDENT_HEALTH_DUPLICATE");
var missing=(JsonObject)health.DeepClone();missing["studentId"]="MISSING";
Check("missing student",Data(),Data(missing),Change(),true,"STUDENT_HEALTH_INVALID");
var large=(JsonObject)health.DeepClone();large["medicalNotes"]=new string('x',4001);
Check("oversized",Data(health),Data(large),Change(),true,"STUDENT_HEALTH_TEXT_INVALID");
