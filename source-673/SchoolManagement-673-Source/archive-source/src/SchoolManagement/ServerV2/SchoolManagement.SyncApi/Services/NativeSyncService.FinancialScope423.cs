using System.Text.Json.Nodes;

namespace SchoolManagement.SyncApi.Services;

internal sealed partial class NativeSyncService
{
    private static bool FinancialAccountRead431(JsonArray changes) =>
        FinancialRecordsOnly423(changes) && changes.OfType<JsonObject>().All(c =>
            c["path"]?[0]?.ToString() is not ("users" or "purchaseReturns" or "studentInvoiceReturns" or "stockTransfers"));

    private static bool InventoryAccountRead432(JsonArray changes) =>
        FinancialRecordsOnly423(changes) && changes.OfType<JsonObject>().Any(c =>
            c["path"]?[0]?.ToString() is "schoolBooks" or "schoolWarehouses" or "suppliers" or "bookDistributions" or "purchaseReturns" or "studentInvoiceReturns" or "stockTransfers") &&
        changes.OfType<JsonObject>().All(c => c["path"]?[0]?.ToString() != "users");

    private static bool StockTransferOnly432(JsonArray changes) =>
        changes.Count>0 && changes.OfType<JsonObject>().Count()==changes.Count &&
        changes.OfType<JsonObject>().Any(c=>c["path"]?[0]?.ToString()=="stockTransfers") &&
        changes.OfType<JsonObject>().All(c=>c["path"] is JsonArray {Count:>0} p &&
            (p[0]?.ToString() is "stockTransfers" or "v6AuditLog" || p.Count>1 && p[0]?.ToString()=="v12" &&
             p[1]?.ToString() is "notifications" or "operationLedger" or "auditChain" or "operationCount" or "schoolLicenseUsage"));

    // Financial records never consult marks or their workflow history. Only this
    // explicit, closed set can omit that unrelated graph; mixed imports retain
    // the existing full validation scope and all financial guards still run.
    private static bool FinancialRecordsOnly423(JsonArray changes)
    {
        var money = false;
        foreach (var item in changes)
        {
            if (item is not JsonObject change || change["path"] is not JsonArray { Count: > 0 } p) return false;
            var root = p[0]?.ToString();
            // These cores read the full authenticated actor, not another user's
            // permission trees. Mixed account/role/settings edits still fail
            // the positive selector and retain the original complete read.
            if(root is "financialPolicies292" or "financialCostCenters292" or "financialApprovals292" or "cashSessions292" or "bankReconciliations292" or "financialTransfers292" or "financialAttachments292") { money=true; continue; }
            if(root=="settings"&&p.Count>1&&p[1]?.ToString()=="financeManagement292")continue;
            if (root is "invoices" or "financialVouchers" or "payments" or "expenses" or "salaryTransactions" or "bookPurchases" or "purchaseReturns" or "studentInvoiceReturns" or "stockTransfers" or "schoolBooks" or "schoolWarehouses" or "suppliers" or "bookDistributions")
            { money = true; continue; }
            // Subscription invoices and cancellations replay the complete
            // transport graph. None of its guards read academic marks.
            if (root is not null && TransportCollections.Contains(root)) continue;
            if (root == "v6AuditLog") continue;
            if (root == "users" && p.Count >= 3 && p[1] is JsonObject &&
                (p.Count == 3 && p[2]?.ToString() == "role" || p[2]?.ToString() is "permissions" or "v12Permissions" or "permissionsV1393T")) continue;
            if (root == "v12" && p.Count > 1 && p[1]?.ToString() == "onlinePaymentRequests") { money = true; continue; }
            if (root == "v12" && p.Count > 1 && p[1]?.ToString() == "ledger250") { money = true; continue; }
            if (root == "v12" && p.Count > 1 && p[1]?.ToString() is "auditChain" or "notifications" or "operationLedger" or "journalEntries" or "journalLines" or "installmentPlans" or "operationCount" or "schoolLicenseUsage") continue;
            return false;
        }
        return money;
    }
}
