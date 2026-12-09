using System.Text.Json.Nodes;

namespace SchoolManagement.SyncApi.Services;

internal sealed partial class NativeSyncService
{
    // This is a status capability only. Replaying the exact saved ID/hash
    // still runs authentication, original-create/parent/no-business proofs,
    // native business rules and final storage validation. Other failures,
    // prepared/applied operations and nonzero revisions are never reclassified.
    private static bool GeographySeedRecheck505(JsonObject receipt) =>
        Text(receipt,"status")=="Failed" && Text(receipt,"phase")=="Failed" &&
        receipt["revision"] is JsonValue revision && revision.TryGetValue<long>(out var value) && value==0 &&
        Text(receipt,"errorCode")=="BUSINESS_RULE_REJECTED" &&
        Text(receipt,"message")=="الموقع الجديد لا يخص طلب عنوان محفوظاً.";
}
