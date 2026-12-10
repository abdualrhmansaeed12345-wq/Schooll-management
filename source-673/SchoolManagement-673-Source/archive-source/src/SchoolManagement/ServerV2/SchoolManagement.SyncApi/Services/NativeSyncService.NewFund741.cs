using System.Text.Json.Nodes;
using Npgsql;
using SchoolManagement.SyncApi.Infrastructure;

namespace SchoolManagement.SyncApi.Services;

internal sealed partial class NativeSyncService
{
    private static string? FundKey741(JsonNode? value)
    {
        if (value is not JsonValue key) return null;
        if (key.TryGetValue<string>(out var text)) return text;
        return key.TryGetValue<long>(out var number) && number is >= 0 and <= 9007199254740991L
            ? number.ToString(System.Globalization.CultureInfo.InvariantCulture) : null;
    }

    // A new zero-balance fund does not change existing movements. Edits, deletes,
    // first-run initialization and composite business transactions keep their full guards.
    private static async Task<JsonObject?> ReadNewFund741Async(NpgsqlConnection db, NpgsqlTransaction tx,
        Actor actor, SchoolDocumentStore store, JsonArray changes, CancellationToken ct)
    {
        if (changes.Count is < 1 or > 2) return null;
        string? fundId = null;
        JsonObject? witness = null;
        foreach (var item in changes)
        {
            if (item is not JsonObject c || c["beforeExists"]?.ToString() != "false" ||
                c["before"] is not null || !Yes(c, "afterExists") || c["after"] is not JsonObject row ||
                c["path"] is not JsonArray p || p.Count < 2 || p[^1] is not JsonObject { Count: 1 } key ||
                FundKey741(key["id"]) is not { Length: > 0 and <= 180 } id || FundKey741(row["id"]) != id)
                return null;
            if (p.Count == 2 && p[0]?.ToString() == "financialAccounts" && fundId is null &&
                id != "1" && !Yes(row, "isDefault"))
                fundId = id;
            else if (p.Count == 3 && p[0]?.ToString() == "v12" && p[1]?.ToString() == "operationLedger" &&
                     witness is null && id.StartsWith("BANKCFG-", StringComparison.Ordinal) && Text(row, "kind") == "bankSettings" && Text(row, "table") == "financialAccounts" &&
                     Text(row, "action") == "add" && row["before"] is null)
                witness = row;
            else return null;
        }
        if (fundId is null || witness is not null && Text(witness, "recordId") != fundId) return null;
        var scope = await store.ReadAsync(p => p[^1] is "users" or "financialAccounts" or "branches" or "branches250" or "roleTemplates250", ct);
        if (scope["financialAccounts"] is not JsonArray funds || funds.Any(f => f is not JsonObject r || FundKey741(r["id"]) is not { } existing || existing == fundId)) return null;
        var inlineLedger = scope["v12"]?["operationLedger"];
        if (inlineLedger is not null && inlineLedger is not JsonArray { Count: 0 }) return null;
        // Check both the index and the stored identity before declaring the audit new.
        // The full domain replay checks actor, before/after, zero opening balance and branch.
        if (witness is not null)
        {
            var prior = await ReadRowsAsync(db, tx, actor.SchoolId, SchoolDocumentStore.Key(["v12", "operationLedger"]),
                "entity_id=@id OR payload->>'id'=@id", ct, ("id", Text(witness, "id")));
            if (prior.Count != 0) return null;
        }
        scope["v12"] ??= new JsonObject();
        scope["v12"]!["operationLedger"] = new JsonArray();
        return scope;
    }
}
