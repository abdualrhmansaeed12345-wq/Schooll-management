using System.Text.Json.Nodes;
using Npgsql;

namespace SchoolManagement.SyncApi.Services;

internal sealed partial class NativeSyncService
{
    private static async Task AddMutationAuditWitnesses470Async(NpgsqlConnection db,NpgsqlTransaction tx,Actor actor,JsonObject data,JsonArray changes,Dictionary<string,HashSet<string>> touched,CancellationToken ct)
    {
        var targets=new HashSet<(string Table,string Id)>();
        foreach(var c in changes.OfType<JsonObject>())
        {
            if(c["path"] is not JsonArray {Count:3} p||p[0]?.ToString()!="v12"||p[1]?.ToString()!="operationLedger"||Yes(c,"beforeExists")||!Yes(c,"afterExists")||
                c["after"] is not JsonObject audit||Text(audit,"kind")!="financialManagement292"||Text(p[2],"id")!=Text(audit,"id")||audit["before"] is not JsonObject auditedBefore)continue;
            var table=Text(audit,"table");var id=Text(audit,"recordId");
            if(!(table=="financialPolicies292"&&Text(audit,"action")=="configure"||table=="financialCostCenters292"&&Text(audit,"action")=="archive"))continue;
            var prior=Rows(data,table).SingleOrDefault(r=>Text(r,"id")==id);
            if(prior is null||JsonNode.DeepEquals(prior["updatedAt"],auditedBefore["updatedAt"]))continue;
            var original=prior.DeepClone().AsObject();var expected=auditedBefore.DeepClone().AsObject();original.Remove("updatedAt");expected.Remove("updatedAt");
            if(JsonNode.DeepEquals(original,expected))targets.Add((table,id));
        }
        if(targets.Count==0)return;
        // Read at most one persisted witness per affected definition. Never load
        // the school's full ledger or use a client audit as historical proof.
        const string sql="""
            WITH targets AS (SELECT * FROM unnest(@tables::text[],@records::text[]) AS t(table_name,record_id))
            SELECT DISTINCT ON (r.payload->>'table',r.payload->>'recordId') r.entity_id
            FROM school_records r JOIN targets t ON r.payload->>'table'=t.table_name AND r.payload->>'recordId'=t.record_id
            WHERE r.school_id=@school AND r.collection_path='["v12","operationLedger"]'
                AND r.payload->>'kind'='financialManagement292'
            ORDER BY r.payload->>'table',r.payload->>'recordId',r.position DESC
            """;
        var pairs=targets.ToArray();
        await using var cmd=Command(db,tx,sql,("school",actor.SchoolId),("tables",pairs.Select(t=>t.Table).ToArray()),("records",pairs.Select(t=>t.Id).ToArray()));
        await using var reader=await cmd.ExecuteReaderAsync(ct);
        const string key="[\"v12\",\"operationLedger\"]";
        if(!touched.TryGetValue(key,out var ids))touched[key]=ids=new(StringComparer.Ordinal);
        while(await reader.ReadAsync(ct))ids.Add(reader.GetString(0));
    }

    // A capability hint for the existing original-ID retry path, never an ACK.
    // Applied/prepared receipts, conflicts, locks and other failures stay exact.
    private static bool FeeMutationReceipt470(JsonObject row) =>
        Text(row, "status") == "Failed" && Text(row, "phase") == "Failed" &&
        Number(row, "revision") == 0 && Text(row, "errorCode") == "BUSINESS_RULE_REJECTED" &&
        Text(row, "message") is
            "نهاية تدقيق الرسوم لا تطابق التعريف المحفوظ." or
            "سلسلة تعديلات الرسوم لا تطابق القيمة السابقة." or
            "نوع تعديل تعريف الرسوم غير صالح." or
            "نوع تعديل سياسة الرسوم غير صالح." or
            "تدقيق الرقابة المالية لا يطابق نتيجة القواعد: configure" or
            "تدقيق الرقابة المالية لا يطابق نتيجة القواعد: archive" or
            "خطة الأقساط لا تطابق فاتورتها: version" or
            "تغيير خطة الأقساط يحتاج خطة فعالة متحققة." or
            "إصدار خطة الأقساط يجب أن يتزايد مع التعديل المحلي." or
            "أثر التسجيل غير مطابق: discount" or
            "أثر التسجيل غير مطابق: freeTuition" or
            // Recheck a pre-513 enrollment rejection using its original ID/hash.
            // The complete registration and financial guards still decide acceptance.
            "التسجيل لا يطابق النتيجة والرسوم والسعة والطالب والمستندات المرتبطة." or
            "أثر التسجيل غير مطابق: paid" or
            "مزامنة القاعات والأدوار تقبل حاليًا حذف سجل موجود غير مرتبط فقط؛ الإنشاء والتعديل يحتاجان حارسهما." or
            "تعريف الشعبة لا يطابق الحارس والتدقيق." or
            "حقل تكليف مشرف الدور لا يطابق عقده المعتمد: floorId" or
            "القاعة المحددة غير موجودة أو موقوفة.";
}
