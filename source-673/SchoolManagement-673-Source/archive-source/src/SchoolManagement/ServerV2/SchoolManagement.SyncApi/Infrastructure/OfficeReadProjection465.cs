using System.Security.Cryptography;
using System.Text.Json.Nodes;
namespace SchoolManagement.SyncApi.Infrastructure;

// Read-only optimization AFTER the bounded SQL reader. Existing JS guards
// decide every account/row/field. Opaque media bodies carry no ACL witnesses.
// Markers live for one invocation and never enter SQL, storage, or an ACK.
internal static class OfficeReadProjection465
{
    private sealed record Body(string Table, string Id, string Field, string Value);

    internal static JsonObject PlanInput495(JsonObject source, JsonObject actor)
    {
        // officePlan403 only selects tables. It reads the actual account, its
        // live role template, reviewer assignments and branch-manager binding.
        // Bulk rosters and media never participate in this permission decision.
        var database = new JsonObject { ["users"] = new JsonArray(actor.DeepClone()) };
        var settings = new JsonObject();
        foreach (var field in new[] { "academicYearId", "financialYearId" })
            if (source["settings"] is JsonObject stored && stored.TryGetPropertyValue(field, out var value))
                settings[field] = value?.DeepClone();
        database["settings"] = settings;
        var version = new JsonObject();
        foreach (var table in new[] { "roleTemplates250", "registrationPeriods", "branches250" })
            if (source["v12"]?[table] is JsonArray rows)
            {
                var selected = table == "roleTemplates250"
                    ? rows.OfType<JsonObject>().Where(row => row["id"]?.ToString() == actor["role"]?.ToString())
                    : table == "branches250"
                        ? rows.OfType<JsonObject>().Where(row => row["id"]?.ToString() == actor["branchId"]?.ToString())
                        : rows.OfType<JsonObject>();
                version[table] = new JsonArray(selected.Select(row => row.DeepClone()).ToArray());
            }
        database["v12"] = version;
        return new JsonObject { ["database"] = database, ["actor"] = actor.DeepClone() };
    }

    internal static async Task<JsonObject> RunAsync(NativeRules rules, JsonObject input, CancellationToken ct)
    {
        var compact = input.DeepClone().AsObject();
        var deferred = new Dictionary<string, Body>(StringComparer.Ordinal);
        void Defer(JsonObject row, string table, string id, IEnumerable<string> fields)
        {
            if (id.Length == 0) return;
            foreach (var field in fields)
                if (row[field] is JsonValue node && node.TryGetValue<string>(out var value) && value.Length > 4096)
                {
                    var token = "office-read465:" + Convert.ToHexString(RandomNumberGenerator.GetBytes(24));
                    deferred.Add(token, new Body(table, id, field, value));
                    row[field] = token;
                }
        }
        foreach (var (table, fields) in new[] {
            ("students", new[] { "photo", "photoData", "photoUrl" }),
            ("studentAttachments292", new[] { "data", "dataUrl" })
        })
            if (compact["database"]?[table] is JsonArray rows)
                foreach (var row in rows.OfType<JsonObject>())
                    Defer(row, table, row["id"]?.ToString() ?? "", fields);
        if (compact["database"]?["settings"] is JsonObject settings)
            Defer(settings, "settings", "school", new[] { "schoolLogo", "logo" });

        var result = await rules.RunAsync("officeProject403", compact, ct);
        // Restore only an exact table/identity/field emitted by the existing
        // authorization projection. A repeated, nested, attacker-supplied or
        // cross-record token-looking string is never interpreted recursively.
        // The original input remains untouched, including on cancellation/error.
        void Restore(JsonObject row, string table, string id, IEnumerable<string> fields)
        {
            foreach (var field in fields)
                if (row[field] is JsonValue node && node.TryGetValue<string>(out var token) &&
                    deferred.TryGetValue(token, out var original) && original.Table == table &&
                    original.Id == id && original.Field == field) row[field] = original.Value;
        }
        foreach (var (table, fields) in new[] {
            ("students", new[] { "photo", "photoData", "photoUrl" }),
            ("studentAttachments292", new[] { "data", "dataUrl" })
        })
            if (result["database"]?[table] is JsonArray projected)
                foreach (var row in projected.OfType<JsonObject>())
                    Restore(row, table, row["id"]?.ToString() ?? "", fields);
        if (result["database"]?["settings"] is JsonObject projectedSettings)
            Restore(projectedSettings, "settings", "school", new[] { "schoolLogo", "logo" });
        return result;
    }
}
