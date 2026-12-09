using System.Text.Json.Nodes;

namespace SchoolManagement.SyncApi.Infrastructure;

internal sealed partial class NativeRules
{
    // A completed guardian-phone request has a narrowly defined replay: the
    // stored guardian, its children and linked accounts keep every other field.
    // Only immutable legacy trees are omitted from the private Jint view.
    // Full caller images and the existing canonical-output allowlist stay intact.
    private static JsonObject GuardianContactScope460(JsonObject input)
    {
        if (input["compactValidation350"]?.ToString() != "true" ||
            input["changes"] is not JsonArray { Count: > 0 } changes ||
            input["before"] is not JsonObject before || input["after"] is not JsonObject after ||
            before["users"] is not JsonArray oldUsers || after["users"] is not JsonArray newUsers ||
            before["guardians"] is not JsonArray oldGuardians || after["guardians"] is not JsonArray newGuardians ||
            before["students"] is not JsonArray oldStudents || after["students"] is not JsonArray newStudents ||
            before["v12"]?["dataChangeRequests"] is not JsonArray oldRequests ||
            after["v12"]?["dataChangeRequests"] is not JsonArray newRequests)
            return input;
        var actorId = input["actor"]?["id"]?.ToString();
        if (string.IsNullOrEmpty(actorId)) return input;
        var edits = new Dictionary<string, Dictionary<string, HashSet<string>>>(StringComparer.Ordinal);
        foreach (var name in new[] { "users", "guardians", "students", "dataChangeRequests" })
            edits[name] = new(StringComparer.Ordinal);
        static string? Key(JsonNode? node) =>
            node is JsonObject { Count: 1 } selector && selector["id"] is JsonValue &&
            !string.IsNullOrEmpty(selector["id"]!.ToString()) ? selector["id"]!.ToString() : null;
        static bool Append(JsonObject change, JsonArray path, int index) =>
            path.Count == index + 1 && Key(path[index]) is { } id &&
            change["beforeExists"]?.ToString() == "false" && change["afterExists"]?.ToString() == "true" &&
            change["after"] is JsonObject row && row["id"]?.ToString() == id;
        foreach (var item in changes)
        {
            if (item is not JsonObject change || change["path"] is not JsonArray { Count: > 0 } path)
                return input;
            var root = path[0]?.ToString();
            if (root == "v6AuditLog") { if (!Append(change, path, 1)) return input; continue; }
            if (root == "v12" && path.Count > 1 && path[1]?.ToString() is "readReceipts" or "auditChain")
            { if (!Append(change, path, 2)) return input; continue; }
            var table = root == "v12" && path.Count > 1 ? path[1]?.ToString() : root;
            var offset = root == "v12" ? 2 : 1;
            if (table is null || !edits.ContainsKey(table) ||
                (table == "dataChangeRequests") != (root == "v12") ||
                path.Count != offset + 2 || Key(path[offset]) is not { } id ||
                path[^1] is not JsonValue || change["afterExists"]?.ToString() != "true")
                return input;
            var field = path[^1]!.ToString();
            var allowed = table switch
            {
                "users" => field is "phone" or "mobile",
                "guardians" => field is "phone" or "mobile" or "updatedAt" or "updatedBy",
                "students" => field == "guardianPhone",
                "dataChangeRequests" => field is "status" or "appliedAt" or "appliedBy" or "approvedBy" or "approvedByName" or "decidedAt",
                _ => false
            };
            if (!allowed) return input;
            if (!edits[table].TryGetValue(id, out var fields)) edits[table][id] = fields = new(StringComparer.Ordinal);
            fields.Add(field);
        }
        if (edits["dataChangeRequests"].Count != 1 ||
            !edits["dataChangeRequests"].Single().Value.Contains("status") ||
            edits["guardians"].Count != 1) return input;
        Dictionary<string, JsonObject>? Index(JsonArray rows)
        {
            var map = new Dictionary<string, JsonObject>(StringComparer.Ordinal);
            foreach (var node in rows)
                if (node is not JsonObject row || string.IsNullOrEmpty(row["id"]?.ToString()) ||
                    !map.TryAdd(row["id"]!.ToString(), row)) return null;
            return map;
        }
        bool UnchangedExceptDeclared(string table, JsonArray oldRows, JsonArray newRows)
        {
            if (oldRows.Count != newRows.Count) return false;
            var left = Index(oldRows); var right = Index(newRows);
            if (left is null || right is null || edits[table].Keys.Any(id => !left.ContainsKey(id) || !right.ContainsKey(id)))
                return false;
            // Keyed field updates cannot reorder/create/delete the account or
            // relationship graph. Compare every undeclared field, not just rights.
            for (var i = 0; i < oldRows.Count; i++)
                if (oldRows[i]!["id"]!.ToString() != newRows[i]!["id"]!.ToString()) return false;
            foreach (var (id, old) in left)
            {
                if (!right.TryGetValue(id, out var next)) return false;
                var fields = edits[table].GetValueOrDefault(id);
                foreach (var field in old.Select(p => p.Key).Union(next.Select(p => p.Key), StringComparer.Ordinal))
                    if (fields?.Contains(field) != true &&
                        (old.ContainsKey(field) != next.ContainsKey(field) || !JsonNode.DeepEquals(old[field], next[field]))) return false;
            }
            return true;
        }
        if (!UnchangedExceptDeclared("users", oldUsers, newUsers) ||
            !UnchangedExceptDeclared("guardians", oldGuardians, newGuardians) ||
            !UnchangedExceptDeclared("students", oldStudents, newStudents) ||
            !UnchangedExceptDeclared("dataChangeRequests", oldRequests, newRequests)) return input;
        var users = Index(oldUsers)!; var guardians = Index(oldGuardians)!; var students = Index(oldStudents)!;
        var requestId = edits["dataChangeRequests"].Single().Key;
        var request = Index(oldRequests)![requestId]; var decided = Index(newRequests)![requestId];
        var guardianId = request["targetId"]?.ToString(); var ownerId = request["userId"]?.ToString();
        if (request["targetType"]?.ToString() != "guardian" || request["fieldCode"]?.ToString() != "phone" ||
            request["status"]?.ToString() is not ("قيد المراجعة" or "pending" or "بانتظار المراجعة") ||
            decided["status"]?.ToString() is not ("معتمد" or "approved" or "موافق" or "مقبول") ||
            string.IsNullOrEmpty(guardianId) || string.IsNullOrEmpty(ownerId) || !guardians.ContainsKey(guardianId) ||
            !users.TryGetValue(ownerId, out var owner) || owner["guardianId"]?.ToString() != guardianId ||
            !users.ContainsKey(actorId) || edits["guardians"].Single().Key != guardianId ||
            edits["students"].Keys.Any(id => students[id]["guardianId"]?.ToString() != guardianId) ||
            edits["users"].Keys.Any(id => users[id]["guardianId"]?.ToString() != guardianId)) return input;
        // Keep every linked account, including one omitted by a legacy client's
        // delta. Replay may propose its phone correction; the existing host
        // output guard still decides whether that correction may be committed.
        var retained = users.Where(pair => pair.Value["guardianId"]?.ToString() == guardianId)
            .Select(pair => pair.Key).Append(actorId).Append(ownerId).ToHashSet(StringComparer.Ordinal);
        JsonObject ProjectImage(JsonObject image)
        {
            var copy = new JsonObject();
            foreach (var (key, value) in image)
            {
                if (key != "users") { copy[key] = value?.DeepClone(); continue; }
                var accounts = new JsonArray();
                foreach (var user in ((JsonArray)value!).OfType<JsonObject>())
                {
                    var account = new JsonObject(); var keep = retained.Contains(user["id"]!.ToString());
                    foreach (var (field, body) in user)
                        if (keep || field is not ("permissions" or "v12Permissions" or "permissionsV1393T"))
                            account[field] = body?.DeepClone();
                    accounts.Add(account);
                }
                copy[key] = accounts;
            }
            return copy;
        }
        var view = new JsonObject();
        foreach (var (key, value) in input)
            view[key] = key is "before" or "after" ? ProjectImage(value!.AsObject()) : value?.DeepClone();
        return view;
    }
}
