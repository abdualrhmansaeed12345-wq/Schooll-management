using System.Text.Json.Nodes;

namespace SchoolManagement.SyncApi.Infrastructure;

internal sealed partial class NativeRules
{
    private static JsonObject RegistrationScope402(JsonObject input)
    {
        if (input["compactValidation350"]?.ToString() != "true" || input["changes"] is not JsonArray changes ||
            input["before"] is not JsonObject before || input["after"] is not JsonObject after ||
            before["users"] is not JsonArray oldUsers || after["users"] is not JsonArray newUsers)
            return input;
        static bool Registration(JsonNode? node) => node?["path"] is JsonArray { Count: 3 } path &&
            path[0]?.ToString() == "v12" && path[1]?.ToString() == "registrationRequests" &&
            node["beforeExists"]?.ToString() == "false" && node["after"]?["source"]?.ToString() == "management" &&
            node["after"]?["status"]?.ToString() == "approved";
        static bool Allowed(JsonNode? node) => node?["path"] is JsonArray { Count: > 0 } path &&
            (path[0]?.ToString() is "students" or "enrollments" or "invoices" or "users" or "v6AuditLog" ||
             path.Count > 1 && path[0]?.ToString() == "v12" && path[1]?.ToString() is
             "registrationRequests" or "studentStatusHistory" or "journalEntries" or "journalLines" or
             "notifications" or "operationLedger" or "installmentPlans" or "auditChain");
        if (!changes.Any(Registration) || !changes.All(Allowed)) return input;
        // Creating a family account together with its first registration is a
        // valid existing workflow. Keep the full account guards for that case.
        if (changes.Any(node => node?["path"] is JsonArray { Count: 2 } path &&
            path[0]?.ToString() == "users" &&
            (node["beforeExists"]?.ToString() == "false" || node["afterExists"]?.ToString() == "false"))) return input;

        // Registration replay checks the manager/office permissions and family
        // identity links. It does not read other accounts' three legacy module
        // trees. Prove those full trees unchanged before removing them from the
        // internal JS view. Parsing both full images of unrelated permission
        // trees consumes the bounded engine before the registration replay.
        // Actor, reviewer office/template permissions, identity and account
        // edits remain complete. SQL still commits the full original images.
        var frozen = new[] { "permissions", "v12Permissions", "permissionsV1393T" };
        static ApiProblemException Invalid() => new(409, "BUSINESS_RULE_REJECTED", "تسجيل الطلاب لا يغيّر صلاحيات الحسابات أو قائمة الحسابات.");
        Dictionary<string, JsonObject> Index(JsonArray users)
        {
            var index = new Dictionary<string, JsonObject>(StringComparer.Ordinal);
            foreach (var node in users)
                if (node is not JsonObject user || user["id"] is null || !index.TryAdd(user["id"]!.ToString(), user)) throw Invalid();
            return index;
        }
        var oldById = Index(oldUsers); var newById = Index(newUsers);
        if (oldById.Count != newById.Count) throw Invalid();
        foreach (var (id, old) in oldById)
        {
            if (!newById.TryGetValue(id, out var current)) throw Invalid();
            foreach (var key in frozen)
                if (old.ContainsKey(key) != current.ContainsKey(key) || !JsonNode.DeepEquals(old[key], current[key])) throw Invalid();
        }
        var actorId = input["actor"]?["id"]?.ToString();
        if (string.IsNullOrEmpty(actorId) || !oldById.ContainsKey(actorId)) return input;
        var view = input.DeepClone().AsObject();
        foreach (var side in new[] { "before", "after" })
            foreach (var user in view[side]!["users"]!.AsArray().OfType<JsonObject>())
                if (user["id"]?.ToString() != actorId)
                    foreach (var key in frozen) user.Remove(key);
        return view;
    }
}
