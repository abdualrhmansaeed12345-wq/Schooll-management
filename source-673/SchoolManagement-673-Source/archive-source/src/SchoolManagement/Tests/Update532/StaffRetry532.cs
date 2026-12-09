using System.Text.Json.Nodes;
using SchoolManagement.SyncApi.Services;
JsonObject Fixture()=>new(){["status"]="Failed",["phase"]="Failed",["revision"]=0L,["errorCode"]="BUSINESS_RULE_REJECTED",["message"]="موظف غير متاح أو سطر مكرر في الحافظة."};
int checks=0;void Check(bool good){checks++;if(!good)throw new Exception("exact failed-original capability");}
var original=Fixture();var exact=original.ToJsonString();Check(NativeSyncService.Test532(original));Check(original.ToJsonString()==exact);
foreach(var change in new Action<JsonObject>[]{r=>r["status"]="Applied",r=>r["phase"]="Prepared",r=>r["revision"]=1L,r=>r["revision"]="0",r=>r["errorCode"]="OPERATION_ID_REUSED_WITH_DIFFERENT_PAYLOAD",r=>r["message"]="موظف آخر غير متاح"}){var row=Fixture();change(row);Check(!NativeSyncService.Test532(row));}
Console.WriteLine(System.Text.Json.JsonSerializer.Serialize(new{ok=true,checks,actualNativeRetryPredicate=true,syntheticOnly=true}));
namespace SchoolManagement.SyncApi.Services { internal sealed partial class NativeSyncService { private static string Text(JsonNode? n,string key)=>n?[key]?.ToString()??"";internal static bool Test532(JsonObject row)=>StaffDayWitnessReceipt532(row); } }
