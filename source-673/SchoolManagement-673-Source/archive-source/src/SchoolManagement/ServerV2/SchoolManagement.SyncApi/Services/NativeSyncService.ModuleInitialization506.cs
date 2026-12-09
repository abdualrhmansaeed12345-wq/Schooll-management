using System.Text.Json.Nodes;

namespace SchoolManagement.SyncApi.Services;

internal sealed partial class NativeSyncService
{
    // Read-only scope selection, NOT an authorization or validation bypass.
    // Inventory.init() can initialize a settings-only request from an existing
    // authoritative INV-POLICY-292 row. The original native JS must see that
    // row even when this batch does not include a domain record or its audit.
    // Otherwise a partial image could mistake saved policy for a fresh school.
    private static bool InventorySettingsRead506(JsonArray changes) => changes.OfType<JsonObject>().Any(change =>
        change["path"] is JsonArray { Count: > 0 } path &&
        path[0] is JsonValue root && root.TryGetValue<string>(out var name) && name == "settings" &&
        (path.Count == 1 || path[1] is JsonValue field && field.TryGetValue<string>(out var key) && key == "inventoryManagement292"));

    // A scalar edit under a keyed phone-policy row must load that complete
    // stored collection as its preimage, not just the final field name.
    private static bool PhonePoliciesRead506(JsonArray changes) => changes.OfType<JsonObject>().Any(change =>
        change["path"] is JsonArray { Count: > 0 } path &&
        path[0] is JsonValue root && root.TryGetValue<string>(out var name) && name == "settings" &&
        (path.Count == 1 || path[1] is JsonValue field && field.TryGetValue<string>(out var key) && key == "phonePolicies250"));

    // accounting-chart-repair292 runs automatically after a full-admin login.
    // Its GL link can be coalesced into the original first-cash CREATE before
    // the first sync. Accept ONLY that literal link to an already stored,
    // unchanged canonical chart row. This cannot remap a fund, create a chart,
    // change an opening balance or authorize any operational financial record.
    // SeedMainCash504 still proves the entire cash record, admin, actual
    // absence, no-business witnesses and absence of conflicting audit data.
    private static bool SeedFirstCashGlLink506(JsonObject before, JsonObject after, JsonObject fund)
    {
        if(fund["glAccountId"] is not JsonValue link || !link.TryGetValue<string>(out var id) || id != "1101-CASH")return false;
        var expected = JsonNode.Parse("""
            {"id":"1101-CASH","code":"1101","name":"الصناديق والنقدية","type":"asset","active":true,"system":true,"level":5,"parentId":"G250-1.01.01.01","posting":true,"legacyCode":"1101"}
            """)!.AsObject();
        foreach(var image in new[]{before,after})
        {
            if(image["v12"] is not JsonObject extension || extension["accounts"] is not JsonArray accounts)return false;
            var rows = accounts.OfType<JsonObject>().Where(row=>Text(row,"id")==id).ToArray();
            if(rows.Length != 1 || !JsonNode.DeepEquals(rows[0],expected))return false;
        }
        return true;
    }
}
