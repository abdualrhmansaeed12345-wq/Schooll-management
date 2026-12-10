using System.Text.Json.Nodes;

namespace SchoolManagement.SyncApi.Infrastructure;

internal sealed partial class NativeRules
{
    private static JsonObject RegistrationReplay395(JsonObject input)
    {
        if (input["compactValidation350"]?.ToString() != "true" || input["changes"] is not JsonArray changes ||
            input["before"] is not JsonObject before || input["after"] is not JsonObject after ||
            before["users"] is not JsonArray oldUsers || after["users"] is not JsonArray newUsers)
            return input;
        static bool Period(JsonNode? node) => node?["path"] is JsonArray path && path.Count > 2 &&
            path[0]?.ToString() == "v12" && path[1]?.ToString() == "registrationPeriods";
        static bool Allowed(JsonNode? node) => node?["path"] is JsonArray path && path.Count > 0 &&
            (path[0]?.ToString() is "users" or "v6AuditLog" || path.Count > 1 && path[0]?.ToString() == "v12" &&
             path[1]?.ToString() is "registrationPeriods" or "operationLedger" or "notifications" or "auditChain");
        if (!changes.Any(Period) || !changes.All(Allowed)) return input;

        // savePeriod never reads or writes these three legacy permission trees.
        // Prove their exact equality on the complete images BEFORE removing them
        // from the internal JS view. Reviewer office/role-template permissions,
        // account status/role/identity and the authenticated actor remain intact.
        // The caller still commits its complete original image, not this view.
        var frozen = new[] { "permissions", "v12Permissions", "permissionsV1393T" };
        static ApiProblemException Invalid() => new(409, "BUSINESS_RULE_REJECTED",
            "حفظ فترة التسجيل لا يغيّر هوية الحسابات أو صلاحياتها الأخرى.");
        Dictionary<string, JsonObject> Index(JsonArray users)
        {
            var result = new Dictionary<string, JsonObject>(StringComparer.Ordinal);
            foreach (var node in users)
                if (node is not JsonObject user || user["id"] is null || !result.TryAdd(user["id"]!.ToString(), user))
                    throw Invalid();
            return result;
        }
        var oldById = Index(oldUsers); var newById = Index(newUsers);
        if (oldById.Count != newById.Count) throw Invalid();
        foreach (var (id, old) in oldById)
        {
            if (!newById.TryGetValue(id, out var current)) throw Invalid();
            foreach (var key in frozen)
                if (old.ContainsKey(key) != current.ContainsKey(key) || !JsonNode.DeepEquals(old[key], current[key]))
                    throw Invalid();
        }
        var view = (JsonObject)input.DeepClone();
        foreach (var side in new[] { "before", "after" })
            foreach (var user in view[side]!["users"]!.AsArray().OfType<JsonObject>())
                foreach (var key in frozen) user.Remove(key);
        return view;
    }
}
