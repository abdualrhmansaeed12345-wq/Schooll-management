using System.Text.Json.Nodes;

namespace SchoolManagement.SyncApi.Infrastructure;

// Repairs only the legacy first-run, unbound, unused trial marker. This is not
// an activation API, reset, entitlement transfer or counter reconciliation.
internal static class LicenseUsageScope514
{
    private static readonly HashSet<string> Allowed = new(StringComparer.Ordinal)
        { "schoolId", "licenseId", "trialUsed", "licenseUsed", "history", "version", "updatedAt" };
    private static string Text(JsonNode? value) => value is JsonValue v && v.TryGetValue<string>(out var s) ? s : "";
    private static bool Zero(JsonNode? value) => value?.ToJsonString() == "0";
    private static bool AbsentOrZero(JsonNode? value) => value is null || Zero(value);
    private static bool Empty(JsonObject value) =>
        value.All(x => Allowed.Contains(x.Key)) && Zero(value["trialUsed"]) && Zero(value["licenseUsed"]) &&
        value["history"] is JsonArray { Count: 0 } &&
        (value["licenseId"] is null || value["licenseId"] is JsonValue id && id.TryGetValue<string>(out var text) && text == "") &&
        (value["version"] is null || value["version"]?.ToJsonString() == "2");

    internal static bool BindEmpty(JsonObject before, JsonObject after, JsonObject change, string schoolId, bool admin)
    {
        if (!admin || string.IsNullOrWhiteSpace(schoolId) ||
            change["path"] is not JsonArray { Count: 3 } path ||
            path[0]?.ToString() != "v12" || path[1]?.ToString() != "schoolLicenseUsage" || path[2]?.ToString() != "schoolId" ||
            change["afterExists"]?.ToJsonString() != "true" ||
            before["v12"]?["schoolLicenseUsage"] is not JsonObject prior ||
            after["v12"]?["schoolLicenseUsage"] is not JsonObject next || !Empty(prior) || !Empty(next)) return false;
        // Only a missing/null/empty JSON string is unbound; non-string data or
        // a different school's identity is not an eligible bootstrap marker.
        if (prior["schoolId"] is not null && !(prior["schoolId"] is JsonValue value && value.TryGetValue<string>(out var oldId) && oldId == "")) return false;
        if (Text(next["schoolId"]) != schoolId || Text(change["after"]) != schoolId ||
            !string.Equals(Text(before["settings"]?["schoolCode"]), schoolId, StringComparison.OrdinalIgnoreCase) ||
            !string.Equals(Text(after["settings"]?["schoolCode"]), schoolId, StringComparison.OrdinalIgnoreCase)) return false;
        if (change["beforeExists"]?.ToJsonString() != (prior.ContainsKey("schoolId") ? "true" : "false") ||
            !JsonNode.DeepEquals(change["before"], prior["schoolId"])) return false;
        if (!AbsentOrZero(before["v12"]?["operationCount"]) || !AbsentOrZero(after["v12"]?["operationCount"]) ||
            before["v12"]?["schoolLicense"] is not null || after["v12"]?["schoolLicense"] is not null) return false;
        var expected = prior.DeepClone().AsObject(); expected["schoolId"] = schoolId;
        return JsonNode.DeepEquals(expected, next);
    }
}
