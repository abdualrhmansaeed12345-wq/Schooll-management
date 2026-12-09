using System.Text.Json.Nodes;

namespace SchoolManagement.SyncApi.Services;

internal sealed partial class NativeSyncService
{
    // One-way, zero-counter initialization for a *new* school's usage metadata.
    // It cannot reset an existing epoch, transfer entitlement, merge historic
    // counters, install a license or alter any pre-existing usage record.
    // The write still executes the complete SnapshotValidator and JS rules.
    private static bool ZeroUsageBootstrap503(JsonObject before, JsonObject after,
        JsonObject change, Actor actor)
    {
        if (!actor.Admin || change["path"] is not JsonArray path || path.Count != 2 ||
            path[0]?.ToString() != "v12" || path[1]?.ToString() != "schoolLicenseUsage" ||
            Yes(change, "beforeExists") || !Yes(change, "afterExists") ||
            change["after"] is not JsonObject proposed ||
            before["v12"]?["schoolLicenseUsage"] is not null ||
            after["v12"]?["schoolLicenseUsage"] is not JsonObject actual ||
            !JsonNode.DeepEquals(proposed, actual)) return false;

        // Zero is an exact JSON number, not a string, floating value or a
        // negative quantity. A school with prior usage cannot initialize again.
        static bool NumericZero503(JsonNode? value) => value?.ToJsonString() == "0";
        static bool EmptyOrZero503(JsonNode? value) => value is null || NumericZero503(value);
        if (!NumericZero503(proposed["trialUsed"]) || !NumericZero503(proposed["licenseUsed"]) ||
            !EmptyOrZero503(before["v12"]?["operationCount"]) ||
            !EmptyOrZero503(after["v12"]?["operationCount"]) ||
            proposed["history"] is not JsonArray { Count: 0 }) return false;

        if (!string.Equals(Text(proposed, "schoolId").Trim(), actor.SchoolId,
                StringComparison.OrdinalIgnoreCase)) return false;
        var licenseId = Text(proposed, "licenseId");
        if (licenseId.Length > 128 || licenseId.Any(c =>
                !char.IsAsciiLetterOrDigit(c) && c is not '-' and not '_')) return false;

        // v13.10.311 creates the zero-usage object with version=2 and an ISO
        // updatedAt timestamp. Both are inert metadata, never an entitlement.
        // Accept exactly this shape to match the shipped APK; no counters,
        // prior epochs, signed grants, or arbitrary extra fields can pass.
        if (proposed["version"]?.ToJsonString() is not null and not "2") return false;
        if (proposed["updatedAt"] is JsonNode updatedAtNode)
        {
            var updatedAt = updatedAtNode.ToString();
            if (updatedAt.Length != 24 || updatedAt[23] != 'Z' ||
                !DateTimeOffset.TryParseExact(updatedAt,"yyyy-MM-dd'T'HH:mm:ss.fff'Z'",
                    System.Globalization.CultureInfo.InvariantCulture,
                    System.Globalization.DateTimeStyles.AssumeUniversal,out _)) return false;
        }
        // No counters, no history, no externally supplied entitlements.
        // A trial epoch identifier labels a fresh school; it does NOT activate
        // a paid license. A pre-existing signed grant still binds the epoch.
        var allowed = new HashSet<string>(StringComparer.Ordinal)
            { "schoolId", "licenseId", "trialUsed", "licenseUsed", "history", "version", "updatedAt" };
        if (proposed.Any(pair => !allowed.Contains(pair.Key))) return false;
        if (before["v12"]?["schoolLicense"] is not null ||
            after["v12"]?["schoolLicense"] is not null)
        {
            // Do not manufacture, rewrite or downgrade a previously issued
            // signed license through initial usage metadata.
            return false;
        }
        return true;
    }
}
