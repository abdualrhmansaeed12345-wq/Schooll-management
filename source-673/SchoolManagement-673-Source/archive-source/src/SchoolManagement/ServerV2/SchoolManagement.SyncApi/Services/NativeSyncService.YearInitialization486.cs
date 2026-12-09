using System.Text.Json.Nodes;
namespace SchoolManagement.SyncApi.Services;

internal sealed partial class NativeSyncService
{
    private static bool YearEmptyInitializationReceipt486(JsonObject row)
    {
        if(Text(row,"status")!="Failed" || Text(row,"phase")!="Failed" ||
           row["revision"] is not JsonValue value || !value.TryGetValue<long>(out var revision) || revision!=0) return false;
        var code=Text(row,"errorCode");var message=Text(row,"message");
        // Only known obsolete messages qualify for reconsideration. A nonempty
        // import or altered history is still rejected by the unchanged guard.
        return new[]{"officialResultImports","examSchedules","termExamSchedules","examResults","homework","homeworkAssignments","promotions","teacherAssignments","yearSnapshots","yearTransitions","classFees"}
            .Any(root=> code=="DOMAIN_GUARD_NOT_PORTED" && message=="حارس هذا النوع من السجلات لم يكتمل بعد؛ العملية المحلية محفوظة: "+root+"."
                || code=="BUSINESS_RULE_REJECTED" && message=="إنشاء السنة يتضمن تغييرًا خارج انتقالها المتحقق؛ لم تتغير الدرجات أو المستندات التاريخية. نطاق المقارنة: "+root);
    }
}
