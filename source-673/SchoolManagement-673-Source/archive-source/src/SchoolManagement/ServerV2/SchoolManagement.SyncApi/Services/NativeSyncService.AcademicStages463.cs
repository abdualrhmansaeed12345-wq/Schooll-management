using System.Text.Json.Nodes;
namespace SchoolManagement.SyncApi.Services;
internal sealed partial class NativeSyncService
{
    private static bool AcademicStageUnsupportedReceipt463(JsonObject row) =>
        Text(row,"status")=="Failed" && Text(row,"phase")=="Failed" &&
        row["revision"] is JsonValue value && value.TryGetValue<long>(out var revision) && revision==0 &&
        Text(row,"errorCode")=="DOMAIN_GUARD_NOT_PORTED" &&
        Text(row,"message").StartsWith("حارس هذا النوع من السجلات لم يكتمل بعد؛ العملية المحلية محفوظة: academicStages292.",StringComparison.Ordinal);
    private static bool InventorySettingsUnsupportedReceipt463(JsonObject row) =>
        Text(row,"status")=="Failed" && Text(row,"phase")=="Failed" &&
        row["revision"] is JsonValue value && value.TryGetValue<long>(out var revision) && revision==0 &&
        Text(row,"errorCode")=="DOMAIN_GUARD_NOT_PORTED" &&
        new[]{"inventoryPolicies292","inventoryCategories292","inventoryUnits292"}.Any(root=>
            Text(row,"message").StartsWith("حارس هذا النوع من السجلات لم يكتمل بعد؛ العملية المحلية محفوظة: "+root+".",StringComparison.Ordinal));

    private static bool ActivityUnsupportedReceipt475(JsonObject row) {
        if(Text(row,"status")!="Failed"||Text(row,"phase")!="Failed"||row["revision"] is not JsonValue value||!value.TryGetValue<long>(out var revision)||revision!=0||Text(row,"errorCode")!="DOMAIN_GUARD_NOT_PORTED")return false;
        const string prefix="حارس هذا النوع من السجلات لم يكتمل بعد؛ العملية المحلية محفوظة: ";
        var message=Text(row,"message");
        return new[]{"radioPrograms","radioSegments","v12.morningAssembly"}.Any(domain=>message==prefix+domain||message.StartsWith(prefix+domain+".",StringComparison.Ordinal));
    }

}
