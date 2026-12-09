using System.Text.Json.Nodes;

namespace SchoolManagement.SyncApi.Services;

internal sealed partial class NativeSyncService
{
    // A shape gate for the COMPLETE assembled native transaction, never an
    // authorization or a general announcement-write permission. ReadValidationScope
    // runs after multipart Assemble; actual values, actor, cutoff and every
    // notification effect still pass SchoolNotificationYear312.validateClear461.
    private static bool NotificationClearAnnouncementGroup461(JsonArray changes)
    {
        static bool Flag(JsonObject change, string key, bool expected) =>
            change[key] is JsonValue value && value.TryGetValue<bool>(out var flag) && flag == expected;
        static string? Key(JsonNode? node)
        {
            if (node is not JsonObject { Count: 1 } selector || selector["id"] is not JsonValue id) return null;
            if (id.TryGetValue<string>(out var text)) return string.IsNullOrEmpty(text) ? null : text;
            return id.TryGetValue<long>(out var number) ? number.ToString(System.Globalization.CultureInfo.InvariantCulture) : null;
        }
        static bool Append(JsonObject change, JsonArray path, int offset) =>
            path.Count == offset + 1 && Key(path[offset]) is { } id &&
            Flag(change, "beforeExists", false) && Flag(change, "afterExists", true) &&
            change["after"] is JsonObject row && row["id"]?.ToString() == id;
        var cutoff = 0; var audit = 0; var announcements = 0;
        foreach (var item in changes)
        {
            if (item is not JsonObject change || change["path"] is not JsonArray { Count: > 0 } path ||
                path[0] is not JsonValue rootValue || !rootValue.TryGetValue<string>(out var root)) return false;
            if (root == "settings")
            {
                if (path.Count != 2 || path[1]?.ToString() != "notificationClearedBefore312" ||
                    !Flag(change, "afterExists", true) || change["after"] is not JsonValue value ||
                    !value.TryGetValue<string>(out var stamp) || string.IsNullOrEmpty(stamp)) return false;
                cutoff++; continue;
            }
            if (root == "v6AuditLog")
            { if (!Append(change, path, 1)) return false; continue; }
            if (root == "v12" && path.Count > 1)
            {
                var extension = path[1]?.ToString();
                if (extension is "operationCount" or "schoolLicenseUsage") continue; // Existing counter/epoch guards still run.
                if (extension == "auditChain")
                { if (!Append(change, path, 2)) return false; continue; }
                if (extension == "operationLedger")
                {
                    if (!Append(change, path, 2) || change["after"] is not JsonObject entry ||
                        entry["kind"]?.ToString() != "notificationLifecycle312" || entry["action"]?.ToString() != "clearAll" ||
                        entry["after"] is not JsonObject summary || summary["mode"]?.ToString() != "cutoff461" ||
                        summary["futureNotificationIds"] is not JsonArray) return false;
                    audit++; continue;
                }
            }
            var announcement = root == "announcements";
            var notification = root == "v12" && path.Count > 1 && path[1]?.ToString() == "notifications";
            var offset = announcement ? 1 : 2;
            if ((!announcement && !notification) || path.Count != offset + 2 || Key(path[offset]) is null ||
                path[^1] is not JsonValue field || !field.TryGetValue<string>(out var name) ||
                name is not ("deletedAt" or "deletedBy" or "deletedReason" or "updatedAt") ||
                !Flag(change, "afterExists", true)) return false;
            if (announcement) announcements++;
        }
        return cutoff == 1 && audit == 1 && announcements > 0;
    }
}
