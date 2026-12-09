using System.Globalization;
using System.Text.Json.Nodes;

namespace SchoolManagement.SyncApi.Infrastructure;

internal sealed partial class NativeRules
{
    // A compact clear changes a school cutoff and an append-only audit. Ordinary
    // notice bodies are immutable witnesses, not Jint inputs needed by this rule.
    // Prove equality in the host, retaining every changed, declared or selected row.
    // SQL images, original changes/hash, ACKs and caller objects remain complete.
    private static JsonObject NotificationClearScope461(JsonObject input)
    {
        if (input["compactValidation350"]?.ToString() != "true" ||
            input["before"] is not JsonObject before || input["after"] is not JsonObject after ||
            before["settings"] is not JsonObject oldSettings || after["settings"] is not JsonObject newSettings ||
            before["v12"] is not JsonObject oldExtension || after["v12"] is not JsonObject newExtension ||
            oldExtension["operationLedger"] is not JsonArray oldLedger || newExtension["operationLedger"] is not JsonArray ledger ||
            input["changes"] is not JsonArray { Count: > 0 } changes ||
            newSettings["notificationClearedBefore312"] is not JsonValue cutoffValue ||
            !cutoffValue.TryGetValue<string>(out var cutoff) ||
            !DateTimeOffset.TryParseExact(cutoff, "yyyy-MM-dd'T'HH:mm:ss.fff'Z'", CultureInfo.InvariantCulture,
                DateTimeStyles.AssumeUniversal | DateTimeStyles.AdjustToUniversal, out _) ||
            string.IsNullOrEmpty(input["actor"]?["id"]?.ToString()))
            return input;

        static string? Id(JsonNode? node)
        {
            if (node is not JsonValue value) return null;
            if (value.TryGetValue<string>(out var text)) return string.IsNullOrEmpty(text) ? null : text;
            if (value.TryGetValue<long>(out var number)) return number.ToString(CultureInfo.InvariantCulture);
            return null;
        }
        static string? Selector(JsonNode? node) =>
            node is JsonObject { Count: 1 } selector ? Id(selector["id"]) : null;
        static bool Append(JsonObject change, JsonArray path, int offset) =>
            path.Count == offset + 1 && Selector(path[offset]) is { } id &&
            change["beforeExists"]?.ToString() == "false" && change["afterExists"]?.ToString() == "true" &&
            change["after"] is JsonObject row && Id(row["id"]) == id;
        static bool FieldMatches(JsonObject change, JsonObject old, JsonObject next, string key)
        {
            var had = old.ContainsKey(key); var has = next.ContainsKey(key);
            return change["beforeExists"]?.ToString() == (had ? "true" : "false") &&
                change["afterExists"]?.ToString() == (has ? "true" : "false") &&
                (!had || JsonNode.DeepEquals(change["before"], old[key])) &&
                (!has || JsonNode.DeepEquals(change["after"], next[key]));
        }
        var edits = new Dictionary<string, Dictionary<string, Dictionary<string, JsonObject>>>(StringComparer.Ordinal)
        {
            ["n:"] = new(StringComparer.Ordinal), ["a:"] = new(StringComparer.Ordinal)
        };
        JsonObject? audit = null;
        var cutoffChanges = 0;
        foreach (var item in changes)
        {
            if (item is not JsonObject change || change["path"] is not JsonArray { Count: > 0 } path)
                return input;
            var root = path[0]?.ToString();
            if (root == "settings")
            {
                if (path.Count != 2 || path[1]?.ToString() != "notificationClearedBefore312" ||
                    change["afterExists"]?.ToString() != "true" ||
                    !FieldMatches(change, oldSettings, newSettings, "notificationClearedBefore312")) return input;
                cutoffChanges++; continue;
            }
            if (root == "v6AuditLog")
            { if (!Append(change, path, 1)) return input; continue; }
            if (root == "v12" && path.Count > 1)
            {
                var key = path[1]?.ToString();
                if (key is "operationCount" or "schoolLicenseUsage") continue; // Full counters and guards stay in the view.
                if (key == "auditChain")
                { if (!Append(change, path, 2)) return input; continue; }
                if (key == "operationLedger")
                {
                    if (audit is not null || !Append(change, path, 2) ||
                        change["after"] is not JsonObject added || added["kind"]?.ToString() != "notificationLifecycle312" ||
                        added["action"]?.ToString() != "clearAll" || added["after"]?["mode"]?.ToString() != "cutoff461")
                        return input;
                    audit = added; continue;
                }
            }
            var prefix = root == "announcements" ? "a:" :
                root == "v12" && path.Count > 1 && path[1]?.ToString() == "notifications" ? "n:" : null;
            var offset = prefix == "a:" ? 1 : 2;
            if (prefix is null || path.Count != offset + 2 || Selector(path[offset]) is not { } rowId ||
                path[^1] is not JsonValue fieldValue || !fieldValue.TryGetValue<string>(out var field) ||
                field is not ("deletedAt" or "deletedBy" or "deletedReason" or "updatedAt") ||
                change["afterExists"]?.ToString() != "true") return input;
            if (!edits[prefix].TryGetValue(rowId, out var fields)) edits[prefix][rowId] = fields = new(StringComparer.Ordinal);
            if (!fields.TryAdd(field, change)) return input;
        }
        if (cutoffChanges != 1 || audit is null || audit["after"] is not JsonObject summary ||
            summary["cutoff"]?.ToString() != cutoff || summary["futureNotificationIds"] is not JsonArray futureIds ||
            summary["count"] is not JsonValue countValue || !countValue.TryGetValue<long>(out var knownCount) ||
            knownCount < futureIds.Count || knownCount > 9_007_199_254_740_991L ||
            ledger.Count != oldLedger.Count + 1 || !JsonNode.DeepEquals(ledger[^1], audit)) return input;

        // Preserve the complete ordered audit history; only one newly appended
        // clear may select this view. Legacy clears take the original full path.
        var auditIds = new HashSet<string>(StringComparer.Ordinal);
        for (var i = 0; i < ledger.Count; i++)
        {
            if (ledger[i] is not JsonObject row || Id(row["id"]) is not { } id || !auditIds.Add(id) ||
                i < oldLedger.Count && !JsonNode.DeepEquals(oldLedger[i], row)) return input;
        }
        var selected = new Dictionary<string, HashSet<string>>(StringComparer.Ordinal)
        { ["n:"] = new(StringComparer.Ordinal), ["a:"] = new(StringComparer.Ordinal) };
        foreach (var node in futureIds)
        {
            if (node is not JsonValue value || !value.TryGetValue<string>(out var id) || id.Length < 3 ||
                id[..2] is not ("n:" or "a:") || !selected[id[..2]].Add(id[2..])) return input;
        }

        var retained = new Dictionary<string, HashSet<string>>(StringComparer.Ordinal);
        var removed = 0;
        bool VerifyRows(string prefix, JsonNode? left, JsonNode? right)
        {
            retained[prefix] = new(StringComparer.Ordinal);
            if (left is null && right is null) return selected[prefix].Count == 0 && edits[prefix].Count == 0;
            if (left is not JsonArray previous || right is not JsonArray current || previous.Count != current.Count) return false;
            var identities = new HashSet<string>(StringComparer.Ordinal);
            for (var i = 0; i < previous.Count; i++)
            {
                if (previous[i] is not JsonObject old || current[i] is not JsonObject next ||
                    Id(old["id"]) is not { } id || Id(next["id"]) != id || !identities.Add(id)) return false;
                var fields = edits[prefix].GetValueOrDefault(id);
                if (fields is not null && fields.Any(pair => !FieldMatches(pair.Value, old, next, pair.Key))) return false;
                var different = !JsonNode.DeepEquals(old, next);
                if (different)
                {
                    if (fields is null) return false; // An undeclared edit must never disappear.
                    foreach (var key in old.Select(x => x.Key).Union(next.Select(x => x.Key), StringComparer.Ordinal))
                        if (!fields.ContainsKey(key) &&
                            (old.ContainsKey(key) != next.ContainsKey(key) || !JsonNode.DeepEquals(old[key], next[key]))) return false;
                }
                if (different || fields is not null || selected[prefix].Contains(id)) retained[prefix].Add(id);
                else removed++;
            }
            return selected[prefix].All(identities.Contains) && edits[prefix].Keys.All(identities.Contains);
        }
        if (!VerifyRows("n:", oldExtension["notifications"], newExtension["notifications"]) ||
            !VerifyRows("a:", before["announcements"], after["announcements"]) || removed == 0) return input;

        JsonNode? ProjectRows(JsonNode? value, string prefix) =>
            value is JsonArray rows ? new JsonArray(rows.OfType<JsonObject>().Where(row => retained[prefix].Contains(Id(row["id"])!))
                .Select(row => (JsonNode?)row.DeepClone()).ToArray()) : value?.DeepClone();
        JsonObject ProjectImage(JsonObject image)
        {
            var view = new JsonObject();
            foreach (var (key, value) in image)
            {
                if (key == "announcements") { view[key] = ProjectRows(value, "a:"); continue; }
                if (key != "v12") { view[key] = value?.DeepClone(); continue; }
                var extension = new JsonObject();
                foreach (var (field, body) in value!.AsObject())
                    extension[field] = field == "notifications" ? ProjectRows(body, "n:") : body?.DeepClone();
                view[key] = extension;
            }
            return view;
        }
        var result = new JsonObject();
        foreach (var (key, value) in input)
            result[key] = key is "before" or "after" ? ProjectImage(value!.AsObject()) : value?.DeepClone();
        return result;
    }
}
