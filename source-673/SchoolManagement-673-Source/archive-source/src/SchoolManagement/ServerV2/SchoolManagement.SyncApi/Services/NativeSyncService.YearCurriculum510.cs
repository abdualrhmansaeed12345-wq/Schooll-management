using System.Text.Json.Nodes;
namespace SchoolManagement.SyncApi.Services;

internal sealed partial class NativeSyncService
{
    // Reconsider only this known obsolete failure, with the same original ID,
    // user and payload hash. The normal push path runs every current guard;
    // this status capability never changes a failed receipt into an ACK.
    private static bool YearCurriculumReceipt510(JsonObject row) =>
        Text(row, "status") == "Failed" && Text(row, "phase") == "Failed" &&
        row["revision"] is JsonValue value && value.TryGetValue<long>(out var revision) && revision == 0 &&
        Text(row, "errorCode") == "BUSINESS_RULE_REJECTED" &&
        Text(row, "message") is
            "أثر إنشاء السنة لا يطابق المحرك المعتمد: classCurricula" or
            "إنشاء السنة يتضمن تغييرًا خارج انتقالها المتحقق؛ لم تتغير الدرجات أو المستندات التاريخية. نطاق المقارنة: v12.operationLedger";
}
