using System.Text.Json.Nodes;
using SchoolManagement.SyncApi.Infrastructure;
namespace SchoolManagement.SyncApi.Services;
internal sealed partial class NativeSyncService
{
    private static readonly HashSet<string> InventorySettingsRoots463 = InventorySettingsShape463.Roots;
    private static bool InventorySettingsOperation463(JsonArray changes) => InventorySettingsShape463.Matches(changes);
    private static bool InventoryBookReceiptOperation495(JsonArray changes) => InventoryBookReceiptShape495.Matches(changes);
    private static bool InventoryCatalogUnsupportedReceipt495(JsonObject row) =>
        Text(row,"status")=="Failed"&&Text(row,"phase")=="Failed"&&row["revision"] is JsonValue value&&value.TryGetValue<long>(out var revision)&&revision==0&&Text(row,"errorCode")=="DOMAIN_GUARD_NOT_PORTED"&&
        (Text(row,"message").StartsWith("حارس هذا النوع من السجلات لم يكتمل بعد؛ العملية المحلية محفوظة: schoolSupplies.",StringComparison.Ordinal) ||
         Text(row,"message").StartsWith("حارس هذا النوع من السجلات لم يكتمل بعد؛ العملية المحلية محفوظة: warehousePermissions292.",StringComparison.Ordinal));
}
