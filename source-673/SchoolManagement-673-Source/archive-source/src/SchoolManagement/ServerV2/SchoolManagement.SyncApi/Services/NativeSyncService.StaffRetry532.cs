using System.Text.Json.Nodes;
namespace SchoolManagement.SyncApi.Services;
internal sealed partial class NativeSyncService
{
    // A public status hint for this repaired witness omission. Original
    // user/ID/hash/preconditions and every business guard still run on push.
    private static bool StaffDayWitnessReceipt532(JsonObject row) =>
        Text(row,"status")=="Failed" && Text(row,"phase")=="Failed" &&
        row["revision"] is JsonValue value && value.TryGetValue<long>(out var revision) && revision==0 &&
        Text(row,"errorCode")=="BUSINESS_RULE_REJECTED" &&
        Text(row,"message")=="موظف غير متاح أو سطر مكرر في الحافظة.";
}
