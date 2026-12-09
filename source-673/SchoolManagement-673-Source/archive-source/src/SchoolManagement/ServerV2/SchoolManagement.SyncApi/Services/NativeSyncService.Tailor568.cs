using System.Text.Json.Nodes;
using Npgsql;
using SchoolManagement.SyncApi.Infrastructure;

namespace SchoolManagement.SyncApi.Services;

internal sealed partial class NativeSyncService
{
    private static bool TailorRole568(JsonObject user) => Text(user,"role").Trim().ToLowerInvariant() is "tailor" or "خياط" or "الخياط";
    private static bool TailorActive568(JsonObject row) => !Text(row,"active").Equals("false",StringComparison.OrdinalIgnoreCase) &&
        Text(row,"deletedAt")=="" && Text(row,"cancelledAt")=="" && Text(row,"status").ToLowerInvariant() is not ("deleted" or "cancelled" or "disabled");

    // This validator runs in the same transaction as the existing account
    // audit, session invalidation and account-index updates.
    private static void ValidateTailorAccounts568(JsonObject before,JsonObject after,HashSet<string> roots)
    {
        if(!roots.Contains("users"))return;
        var previous=Rows(before,"users").ToDictionary(u=>Text(u,"id"),StringComparer.Ordinal);
        foreach(var user in Rows(after,"users"))
        {
            previous.TryGetValue(Text(user,"id"),out var old);
            if(old is not null && JsonNode.DeepEquals(old,user))continue;
            if(old is not null && TailorRole568(old)!=TailorRole568(user))
                throw new ApiProblemException(409,"TAILOR_ACCOUNT_CONVERSION568","أنشئ حسابًا مستقلًا للخياط؛ لا تحول دور حساب قائم.");
            if(!TailorRole568(user))continue;
            var supplier=Text(user,"tailorSupplierId");
            if(Text(user,"role")!="tailor" || Text(user,"username").Equals("admin",StringComparison.OrdinalIgnoreCase) ||
                Yes(user,"isFullAdmin") || Text(user,"dataScope")!="assigned" ||
                new[]{"branchId","staffId","studentId","guardianId","teacherId","employeeId","classId","financialAccountId","cashboxId","assignedFinancialAccountId","roleTemplateId"}.Any(k=>Text(user,k)!="") ||
                user["allowedFinancialAccountIds"] is JsonArray accounts && accounts.Count>0 ||
                user["studentIds"] is JsonArray students && students.Count>0)
                throw new ApiProblemException(409,"TAILOR_SCOPE_INVALID568","حساب الخياط لا يحمل صلاحيات المدير أو حسابات مالية أو روابط طلاب عامة.");
            if(supplier.Length==0 || TailorActive568(user) && !Rows(after,"suppliers").Any(s=>Text(s,"id")==supplier&&TailorActive568(s)))
                throw new ApiProblemException(409,"TAILOR_SUPPLIER_REQUIRED568","حساب الخياط يحتاج موردًا فعالًا مرتبطًا به.");
            if(TailorActive568(user) && Rows(after,"users").Any(other=>Text(other,"id")!=Text(user,"id")&&TailorRole568(other)&&TailorActive568(other)&&Text(other,"tailorSupplierId")==supplier))
                throw new ApiProblemException(409,"TAILOR_ACCOUNT_DUPLICATE568","يوجد حساب فعال لهذا المورد.");
        }
    }

    // No grades, parents, account balances, photos or full school snapshot
    // are queried. The authenticated account selects the supplier; request
    // packets cannot change that selection. The JS projector repeats scope
    // and returns only explicitly whitelisted display fields.
    private static async Task<JsonObject> ReadTailorPortal568Async(NpgsqlConnection db,NpgsqlTransaction tx,Actor actor,CancellationToken ct)
    {
        var store=await SchoolDocumentStore.OpenAsync(db,tx,actor.SchoolId,ct);
        var data=await store.ReadAsync(path=>false,ct);
        data["users"]=new JsonArray(actor.User.DeepClone());
        data["v12"]=new JsonObject();
        foreach(var key in new[]{"suppliers","schoolSupplies","inventoryRequests292","students","invoices","bookPurchases"})data[key]=new JsonArray();
        var supplier=Text(actor.User,"tailorSupplierId");
        var year=Text(data["settings"],"academicYearId");
        if(supplier.Length==0||year.Length==0||Text(actor.User,"dataScope")!="assigned"||Yes(actor.User,"isFullAdmin"))return data;
        data["suppliers"]=await ReadRowsAsync(db,tx,actor.SchoolId,SchoolDocumentStore.Key(["suppliers"]),"entity_id=@supplier",ct,("supplier",supplier));
        if(!Rows(data,"suppliers").Any(TailorActive568))return data;
        var parents=await ReadRowsAsync(db,tx,actor.SchoolId,SchoolDocumentStore.Key(["schoolSupplies"]),
            "payload->>'type'='uniform' AND COALESCE(payload->>'parentItemId','')='' AND payload->>'tailorSupplierId'=@supplier",ct,("supplier",supplier));
        var parentIds=parents.OfType<JsonObject>().Where(TailorActive568).Select(r=>Text(r,"id")).ToArray();
        var components=await ReadRowsAsync(db,tx,actor.SchoolId,SchoolDocumentStore.Key(["schoolSupplies"]),
            "payload->>'type'='uniform' AND payload->>'parentItemId'=ANY(@parents)",ct,("parents",parentIds));
        var items=new JsonArray();
        foreach(var row in parents.OfType<JsonObject>().Concat(components.OfType<JsonObject>()).Where(TailorActive568))items.Add(row.DeepClone());
        data["schoolSupplies"]=items;
        var itemIds=Rows(data,"schoolSupplies").Select(r=>Text(r,"id")).ToArray();
        data["inventoryRequests292"]=await ReadRowsAsync(db,tx,actor.SchoolId,SchoolDocumentStore.Key(["inventoryRequests292"]),
            "payload->>'itemType'='supply' AND payload->>'itemId'=ANY(@items) AND year_id=@year AND payload->>'kind'=ANY(@kinds) AND payload->>'status'=ANY(@statuses)",ct,
            ("items",itemIds),("year",year),("kinds",new[]{"parent_size","student_order"}),("statuses",new[]{"approved","ready","completed"}));
        data["invoices"]=await ReadRowsAsync(db,tx,actor.SchoolId,SchoolDocumentStore.Key(["invoices"]),
            "year_id=@year AND EXISTS (SELECT 1 FROM jsonb_array_elements(CASE WHEN jsonb_typeof(payload->'items')='array' THEN payload->'items' ELSE '[]'::jsonb END) AS item WHERE item->'uniform571'->>'supplierId'=@supplier AND item->'uniform571'->>'version'='571')",ct,("year",year),("supplier",supplier));
        var invoiceIds=Rows(data,"invoices").Where(TailorActive568).Select(r=>Text(r,"id")).ToArray();
        data["bookPurchases"]=await ReadRowsAsync(db,tx,actor.SchoolId,SchoolDocumentStore.Key(["bookPurchases"]),
            "year_id=@year AND payload->>'supplierId'=@supplier AND payload->>'uniformInvoiceId571'=ANY(@invoiceIds)",ct,("year",year),("supplier",supplier),("invoiceIds",invoiceIds));
        var studentIds=Rows(data,"inventoryRequests292").Concat(Rows(data,"invoices")).Where(TailorActive568).Select(r=>Text(r,"studentId")).Where(id=>id.Length>0).Distinct().ToArray();
        data["students"]=await ReadRowsAsync(db,tx,actor.SchoolId,SchoolDocumentStore.Key(["students"]),"entity_id=ANY(@students)",ct,("students",studentIds));
        data["years"]=await ReadRowsAsync(db,tx,actor.SchoolId,SchoolDocumentStore.Key(["years"]),"entity_id=@year",ct,("year",year));
        data["v12"]!["tailorProgress591"]=await ReadRowsAsync(db,tx,actor.SchoolId,SchoolDocumentStore.Key(["v12","tailorProgress591"]),"year_id=@year AND payload->>'supplierId'=@supplier",ct,("year",year),("supplier",supplier));
        return data;
    }
}
