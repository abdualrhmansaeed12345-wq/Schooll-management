using System.Text.Json.Nodes;

namespace SchoolManagement.SyncApi.Infrastructure;

internal sealed partial class NativeRules
{
    private static JsonObject FinancialAccounts423(JsonObject input)
    {
        if (input["compactValidation350"]?.ToString() != "true" || input["changes"] is not JsonArray { Count: > 0 } changes ||
            input["before"] is not JsonObject before || input["after"] is not JsonObject after ||
            before["users"] is not JsonArray oldUsers || after["users"] is not JsonArray newUsers) return input;
        var money = false;
        var retained = new HashSet<string>(StringComparer.Ordinal) { input["actor"]?["id"]?.ToString() ?? "" };
        foreach (var change in changes)
        {
            if (change?["path"] is not JsonArray { Count: > 0 } p) return input;
            var root = p[0]?.ToString();
            if (root is "invoices" or "financialVouchers" or "payments" or "expenses" or "salaryTransactions" or "bookPurchases")
            { money = true; continue; }
            if (root == "v6AuditLog") continue;
            if (root == "users" && p.Count >= 3 && p[1] is JsonObject &&
                (p.Count == 3 && p[2]?.ToString() == "role" || p[2]?.ToString() is "permissions" or "v12Permissions" or "permissionsV1393T"))
            { retained.Add(p[1]!["id"]?.ToString() ?? ""); continue; }
            if (root == "v12" && p.Count > 1 && p[1]?.ToString() == "onlinePaymentRequests") { money = true; continue; }
            if (root == "v12" && p.Count > 1 && p[1]?.ToString() is "auditChain" or "notifications" or "operationLedger" or "journalEntries" or "journalLines" or "installmentPlans" or "operationCount" or "schoolLicenseUsage") continue;
            return input;
        }
        if (!money || retained.Contains("") || oldUsers.Count != newUsers.Count) return input;
        var oldById = new Dictionary<string, JsonObject>(StringComparer.Ordinal);
        foreach (var user in oldUsers)
            if (user is not JsonObject u || u["id"] is null || !oldById.TryAdd(u["id"]!.ToString(), u)) return input;
        var seen = new HashSet<string>(StringComparer.Ordinal);
        foreach (var user in newUsers)
        {
            if (user is not JsonObject u || u["id"] is null || !seen.Add(u["id"]!.ToString()) || !oldById.TryGetValue(u["id"]!.ToString(), out var old)) return input;
            if (!retained.Contains(u["id"]!.ToString()) && !JsonNode.DeepEquals(old, u)) return input;
        }
        // Only after proving every other account is identical, omit its legacy
        // permission copies from this internal evaluator. Actor/touched accounts
        // keep every right. SQL images, notification bindings and original wires
        // remain complete and are never rewritten from this validation view.
        var view = input.DeepClone().AsObject();
        foreach (var side in new[] { "before", "after" })
            foreach (var user in view[side]!["users"]!.AsArray().OfType<JsonObject>())
                if (!retained.Contains(user["id"]!.ToString()))
                    foreach (var key in new[] { "permissions", "v12Permissions", "permissionsV1393T" }) user.Remove(key);
        return view;
    }
}
