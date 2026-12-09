using System.Text.Json;
using System.Text.Json.Nodes;

namespace SchoolManagement.SyncApi.Infrastructure;

internal static class JsonDelta
{
    private static readonly HashSet<string> ForbiddenNames = new(StringComparer.Ordinal) { "__proto__", "prototype", "constructor" };

    internal static JsonNode Apply(JsonNode snapshot, JsonElement change)
        => Apply(snapshot,change,null);

    // One synchronous replay owns its indexes. They never survive a transaction,
    // merge, school switch or external write, and retain first-match semantics
    // even for malformed legacy collections containing duplicate IDs.
    internal static JsonNode ApplyBatch432(JsonNode snapshot,IEnumerable<JsonElement> changes)
    {
        var indexes=new Dictionary<JsonArray,Dictionary<string,int>>(ReferenceEqualityComparer.Instance);
        foreach(var change in changes)Apply(snapshot,change,indexes);
        return snapshot;
    }

    private static JsonNode Apply(JsonNode snapshot,JsonElement change,Dictionary<JsonArray,Dictionary<string,int>>? indexes)
    {
        if (change.ValueKind != JsonValueKind.Object || !change.TryGetProperty("path", out var path) || path.ValueKind != JsonValueKind.Array)
            throw new ApiProblemException(400, "INVALID_CHANGE", "مسار التغيير غير صالح.");
        var parts = path.EnumerateArray().ToArray();
        if (parts.Length is < 1 or > 20) throw new ApiProblemException(400, "INVALID_CHANGE_PATH", "مسار التغيير خارج الحدود المسموحة.");

        var parent = snapshot;
        for (var i = 0; i < parts.Length - 1; i++) parent = Step(parent, parts[i], create: false,indexes);
        var last = parts[^1];
        var beforeExists = change.TryGetProperty("beforeExists", out var be) && be.ValueKind == JsonValueKind.True;
        var afterExists = change.TryGetProperty("afterExists", out var ae) && ae.ValueKind == JsonValueKind.True;
        var ensureCollection = change.TryGetProperty("ensureCollection", out var ec) && ec.ValueKind == JsonValueKind.True;
        var before = change.TryGetProperty("before", out var b) ? JsonNode.Parse(b.GetRawText()) : null;
        var after = change.TryGetProperty("after", out var a) ? JsonNode.Parse(a.GetRawText()) : null;

        if (last.ValueKind == JsonValueKind.String)
        {
            var name = last.GetString() ?? "";
            GuardName(name);
            if (parent is not JsonObject obj) throw new ApiProblemException(409, "OPERATION_CONFLICT", "أصل التغيير لم يعد كائناً.");
            var exists = obj.TryGetPropertyValue(name, out var current);
            if (ensureCollection && !beforeExists && afterExists && after is JsonArray { Count: 0 } && current is JsonArray) return snapshot;
            if (exists == afterExists && (!exists || JsonEqual(current, after))) return snapshot;
            if (exists != beforeExists || exists && !JsonEqual(current, before)) throw Conflict(path);
            if (afterExists) obj[name] = after?.DeepClone(); else obj.Remove(name);
            if(name=="id")indexes?.Clear();
            return snapshot;
        }

        if (last.ValueKind != JsonValueKind.Object || !last.TryGetProperty("id", out var idNode))
            throw new ApiProblemException(400, "INVALID_CHANGE_PATH", "معرف سجل التغيير غير صالح.");
        if (parent is not JsonArray array) throw new ApiProblemException(409, "OPERATION_CONFLICT", "مجموعة السجلات تغيرت قبل الاعتماد.");
        var id = idNode.ToString();
        var index = FindById(array, id,indexes);
        var existsRow = index >= 0;
        var currentRow = existsRow ? array[index] : null;
        if (existsRow == afterExists && (!existsRow || JsonEqual(currentRow, after))) return snapshot;
        if (existsRow != beforeExists || existsRow && !JsonEqual(currentRow, before)) throw RecordConflict(path, parts, currentRow, beforeExists ? before : after);
        if (afterExists)
        {
            if (after is not JsonObject afterObject || !afterObject.TryGetPropertyValue("id", out var afterId) || afterId?.ToString() != id)
                throw new ApiProblemException(400, "IMMUTABLE_ID", "لا يمكن إنشاء أو تغيير سجل بمعرف مختلف عن مسار العملية.");
            if (existsRow) array[index] = after.DeepClone(); else {
                array.Add(after.DeepClone());
                if(indexes is not null&&indexes.TryGetValue(array,out var lookup))lookup.TryAdd(id,array.Count-1);
            }
        }
        else if (existsRow) {array.RemoveAt(index);indexes?.Remove(array);}
        return snapshot;
    }

    internal static IReadOnlyList<string> StringPath(JsonElement change)
    {
        if (!change.TryGetProperty("path", out var path) || path.ValueKind != JsonValueKind.Array) return Array.Empty<string>();
        return path.EnumerateArray().Select(x => x.ValueKind == JsonValueKind.String ? x.GetString() ?? "" : x.ValueKind == JsonValueKind.Object && x.TryGetProperty("id", out var id) ? "#" + id : "").ToArray();
    }

    private static JsonNode Step(JsonNode node, JsonElement part, bool create,Dictionary<JsonArray,Dictionary<string,int>>? indexes)
    {
        if (part.ValueKind == JsonValueKind.String)
        {
            var name = part.GetString() ?? ""; GuardName(name);
            if (node is not JsonObject obj) throw new ApiProblemException(409, "OPERATION_CONFLICT", "مسار التغيير لم يعد موجوداً.");
            if (obj[name] is null && create) obj[name] = new JsonObject();
            return obj[name] ?? throw new ApiProblemException(409, "OPERATION_CONFLICT", "مسار التغيير لم يعد موجوداً.");
        }
        if (part.ValueKind == JsonValueKind.Object && part.TryGetProperty("id", out var idNode))
        {
            if (node is not JsonArray array) throw new ApiProblemException(409, "OPERATION_CONFLICT", "مجموعة السجلات تغيرت.");
            var index = FindById(array, idNode.ToString(),indexes);
            if (index < 0) throw new ApiProblemException(409, "OPERATION_CONFLICT", "السجل المشار إليه لم يعد موجوداً.");
            return array[index] ?? throw new ApiProblemException(409, "OPERATION_CONFLICT", "السجل المشار إليه فارغ.");
        }
        throw new ApiProblemException(400, "INVALID_CHANGE_PATH", "جزء من مسار التغيير غير صالح.");
    }

    private static int FindById(JsonArray array, string id,Dictionary<JsonArray,Dictionary<string,int>>? indexes)
    {
        if(indexes is not null) {
            if(!indexes.TryGetValue(array,out var lookup)) {
                lookup=new Dictionary<string,int>(StringComparer.Ordinal);
                for(var i=0;i<array.Count;i++)if(array[i] is JsonObject row&&row.TryGetPropertyValue("id",out var value)&&value is not null)lookup.TryAdd(value.ToString(),i);
                indexes.Add(array,lookup);
            }
            return lookup.GetValueOrDefault(id,-1);
        }
        for (var i = 0; i < array.Count; i++)
            if (array[i] is JsonObject row && row.TryGetPropertyValue("id", out var node) && string.Equals(node?.ToString(), id, StringComparison.Ordinal)) return i;
        return -1;
    }

    private static void GuardName(string name)
    {
        if (string.IsNullOrWhiteSpace(name) || ForbiddenNames.Contains(name)) throw new ApiProblemException(400, "INVALID_CHANGE_PATH", "اسم حقل غير مسموح في مسار التغيير.");
    }

    private static bool JsonEqual(JsonNode? left, JsonNode? right) => JsonNode.DeepEquals(left, right);
    private static ApiProblemException RecordConflict(JsonElement path, JsonElement[] parts, JsonNode? current, JsonNode? expected)
    {
        if (parts.Length != 3 || parts[0].ToString() != "v12" || parts[1].ToString() != "branches250" ||
            current is not JsonObject server || expected is not JsonObject local)
            return Conflict(path);

        // Only disclose recognized branch field names. Never include either record's values.
        string[] fields = ["name", "code", "managerUserId", "controllerUserId", "active", "isMain", "updatedAt"];
        var changed = fields.Where(key => server.ContainsKey(key) != local.ContainsKey(key) ||
            !JsonNode.DeepEquals(server[key], local[key])).ToArray();
        if (changed.Length == 0) return Conflict(path);
        return new ApiProblemException(409, "OPERATION_CONFLICT",
            "تعارض سجل الفرع. المسار: " + path.GetRawText() + "؛ حقول مختلفة: " + string.Join("، ", changed) +
            ". اعرض نسخة الخادم والأصل المحلي في مركز المزامنة قبل التصحيح.");
    }

    private static ApiProblemException Conflict(JsonElement path) => new(409, "OPERATION_CONFLICT", "تعارض فعلي في السجل نفسه؛ لم تُحذف أي نسخة. المسار: " + path.GetRawText());
}
