using System.Text.Json.Nodes;

namespace SchoolManagement.SyncApi.Infrastructure;

internal sealed partial class NativeRules
{
    // Only keyed updates to existing accounts and their audit side effects
    // qualify. Other domain guards may consult a recipient's permissions.
    // This view is private to Jint: the caller's complete images, SQL writes,
    // credential index, original payload/hash and ACK are never changed.
    private static JsonObject AccountScope460(JsonObject input)
    {
        if (input["compactValidation350"]?.ToString() != "true" ||
            input["changes"] is not JsonArray { Count: > 0 } changes ||
            input["before"] is not JsonObject before || input["after"] is not JsonObject after ||
            before["users"] is not JsonArray oldUsers || after["users"] is not JsonArray newUsers)
            return input;
        var actorId = input["actor"]?["id"]?.ToString();
        if (string.IsNullOrEmpty(actorId)) return input;
        var retained = new HashSet<string>(StringComparer.Ordinal) { actorId };
        var accountEdit = false;
        foreach (var item in changes)
        {
            if (item is not JsonObject change || change["path"] is not JsonArray { Count: > 0 } path)
                return input;
            if (path[0]?.ToString() == "users")
            {
                if (path.Count < 2 || path[1] is not JsonObject { Count: 1 } selector ||
                    string.IsNullOrEmpty(selector["id"]?.ToString())) return input;
                // A field may be added/removed, but the complete account must
                // exist on both sides. Whole-account create/delete is not scoped.
                if (path.Count == 2 && (change["beforeExists"]?.ToString() != "true" ||
                    change["afterExists"]?.ToString() != "true")) return input;
                retained.Add(selector["id"]!.ToString()); accountEdit = true; continue;
            }
            if (path[0]?.ToString() == "v6AuditLog") continue;
            if (path[0]?.ToString() == "v12" && path.Count > 1 &&
                path[1]?.ToString() is "roleAudit" or "roleAudit250" or "roleAudit292" or
                    "rolePermissionAudit292" or "operationLedger" or "auditChain" or
                    "operationCount" or "schoolLicenseUsage") continue;
            return input;
        }
        if (!accountEdit || oldUsers.Count != newUsers.Count) return input;
        Dictionary<string, JsonObject>? Index(JsonArray rows)
        {
            var result = new Dictionary<string, JsonObject>(StringComparer.Ordinal);
            foreach (var item in rows)
                if (item is not JsonObject user || string.IsNullOrEmpty(user["id"]?.ToString()) ||
                    !result.TryAdd(user["id"]!.ToString(), user)) return null;
            return result;
        }
        var previous = Index(oldUsers); var current = Index(newUsers);
        if (previous is null || current is null ||
            retained.Any(id => !previous.ContainsKey(id) || !current.ContainsKey(id))) return input;
        foreach (var (id, old) in previous)
            if (!current.TryGetValue(id, out var next) ||
                !retained.Contains(id) && !JsonNode.DeepEquals(old, next)) return input;

        static bool LegacyTree(string key) =>
            key is "permissions" or "v12Permissions" or "permissionsV1393T";
        JsonObject ProjectImage(JsonObject image)
        {
            var result = new JsonObject();
            foreach (var (key, value) in image)
            {
                if (key != "users") { result[key] = value?.DeepClone(); continue; }
                var accounts = new JsonArray();
                foreach (var user in ((JsonArray)value!).OfType<JsonObject>())
                {
                    var account = new JsonObject();
                    var keep = retained.Contains(user["id"]!.ToString());
                    foreach (var (field, body) in user)
                        if (keep || !LegacyTree(field)) account[field] = body?.DeepClone();
                    accounts.Add(account);
                }
                result[key] = accounts;
            }
            return result;
        }
        var view = new JsonObject();
        foreach (var (key, value) in input)
            view[key] = key is "before" or "after" ? ProjectImage(value!.AsObject()) : value?.DeepClone();
        return view;
    }
}
