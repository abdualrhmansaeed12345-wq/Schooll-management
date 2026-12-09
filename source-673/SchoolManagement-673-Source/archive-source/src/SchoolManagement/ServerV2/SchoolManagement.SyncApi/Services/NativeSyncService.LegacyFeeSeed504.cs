using System.Text.Json.Nodes;
using SchoolManagement.SyncApi.Infrastructure;

namespace SchoolManagement.SyncApi.Services;

internal sealed partial class NativeSyncService
{
    // defaultDb() in the shipped APK supplies these three demo definitions.
    // schoolV8Ensure removes them before the manager configures real fees.
    // This proof does NOT authorize editing/deleting arbitrary fee definitions.
    private static JsonArray DefaultFeeSeed504() => new(
        new JsonObject { ["id"] = 1, ["name"] = "الرسوم الدراسية", ["amount"] = 100000, ["mandatory"] = true },
        new JsonObject { ["id"] = 2, ["name"] = "الكتب", ["amount"] = 15000, ["mandatory"] = false },
        new JsonObject { ["id"] = 3, ["name"] = "الباص", ["amount"] = 30000, ["mandatory"] = false });

    private static readonly HashSet<string> LegacyFeeSeedWitnesses504 = new(StringComparer.Ordinal)
    {
        "feeCategories", "invoices", "payments", "expenses", "financialVouchers", "salaryTransactions",
        "bookPurchases", "purchaseReturns", "studentInvoiceReturns", "openingBalances", "feePlans",
        "feeRangePlans", "classFees", "studentDiscounts", "feePolicies250", "installmentPlans",
        "onlinePaymentRequests", "registrationRequests", "journalEntries", "journalLines", "yearClosings",
        "yearReopenings", "inventoryCarryForwards"
    };

    private static bool LegacyFeeSeedRemovalShape504(JsonObject change)
    {
        if (change["path"] is not JsonArray { Count: 2 } path ||
            path[0] is not JsonValue root || !root.TryGetValue<string>(out var rootName) || rootName != "feeCategories" ||
            !DefinitionSelector504(path[1], out var id) ||
            change["beforeExists"] is not JsonValue present || !present.TryGetValue<bool>(out var wasPresent) || !wasPresent ||
            change["afterExists"] is not JsonValue removed || !removed.TryGetValue<bool>(out var remainsPresent) || remainsPresent ||
            change["after"] is not null) return false;
        var expected = DefaultFeeSeed504().OfType<JsonObject>().FirstOrDefault(row => Text(row, "id") == id);
        return expected is not null && JsonNode.DeepEquals(change["before"], expected);
    }

    // The real APK503 planner sends 20 changes per ordinary group. The module
    // startup fixture therefore removes demo fees 1+2, then 3. A prior image
    // may contain the exact ordered remainder, never customized or extra rows.
    private static bool LegacyFeeSeedRemainder504(JsonArray rows)
    {
        var canonical = DefaultFeeSeed504();
        var next = 0;
        foreach (var row in rows)
        {
            while (next < canonical.Count && !JsonNode.DeepEquals(row, canonical[next])) next++;
            if (next == canonical.Count) return false;
            next++;
        }
        return true;
    }

    private static void ValidateLegacyFeeSeedRemoval504(JsonObject before, JsonObject after, JsonArray changes, Actor actor)
    {
        var selected = changes.OfType<JsonObject>().Where(c => c["path"]?[0]?.ToString() == "feeCategories").ToArray();
        if (selected.Length == 0) return;
        RequireAdmin(actor);
        static ApiProblemException Denied504() => new(409, "LEGACY_FEE_SEED_CLEANUP_ONLY", "لا يجوز حذف فئات رسوم قائمة؛ الاستثناء خاص بإزالة تعريفات التجربة الأصلية قبل إعداد الرسوم وأي معاملات.");
        if (selected.Length is < 1 or > 3 || selected.Any(c => !LegacyFeeSeedRemovalShape504(c))) throw Denied504();
        var removedIds = selected.Select(c => Text(c["path"]![1], "id")).ToHashSet(StringComparer.Ordinal);
        if (removedIds.Count != selected.Length || before["feeCategories"] is not JsonArray old ||
            !LegacyFeeSeedRemainder504(old) || after["feeCategories"] is not JsonArray remaining) throw Denied504();
        // Prove the exact packet effect. Unmentioned rows survive unchanged
        // and in order; no extra deletion/addition/edit can join a cleanup.
        // A repeated original packet is harmless when its exact rows are
        // already absent, matching JsonDelta's existing idempotent behavior.
        var expectedRemaining = new JsonArray(old.OfType<JsonObject>()
            .Where(row => !removedIds.Contains(Text(row, "id")))
            .Select(row => (JsonNode?)row.DeepClone()).ToArray());
        if (!JsonNode.DeepEquals(remaining, expectedRemaining)) throw Denied504();
        foreach (var snapshot in new[] { before, after })
        {
            var configured = snapshot["settings"]?["v8"]?["feesConfiguredByManager"];
            if (configured is not null && configured.ToJsonString() != "false") throw Denied504();
            foreach (var key in LegacyFeeSeedWitnesses504.Where(k => k != "feeCategories"))
            {
                // Do not confuse a scoped omission or malformed non-list with
                // evidence of an empty document collection. Read scope loads
                // every listed root/nested collection before this check.
                var root = snapshot[key]; var nested = snapshot["v12"]?[key];
                if (root is not null && root is not JsonArray { Count: 0 } ||
                    nested is not null && nested is not JsonArray { Count: 0 }) throw Denied504();
            }
        }
    }
}
