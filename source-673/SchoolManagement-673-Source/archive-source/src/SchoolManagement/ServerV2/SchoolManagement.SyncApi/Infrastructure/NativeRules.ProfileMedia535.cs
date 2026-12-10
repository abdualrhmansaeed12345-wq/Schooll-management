using System.Security.Cryptography;
using System.Text;
using System.Text.Json.Nodes;

namespace SchoolManagement.SyncApi.Infrastructure;

internal sealed partial class NativeRules
{
    // An approval reads document references, not the bytes of old portraits.
    // Keep all rows/fields/permissions and every changed value in the sandbox.
    // Only identical, undeclared data-URI strings are replaced in this private
    // validation image. The original SQL image, wire payload and hash stay full.
    private sealed class ProfileMedia535(JsonObject input, string marker)
    {
        internal JsonObject Input { get; } = input;
        internal void AssertOutput(JsonObject result)
        {
            // Fail closed if a future canonicalizer tries to export a private
            // placeholder. No reduced image or media token can become SQL data.
            if (result.ToJsonString().Contains(marker, StringComparison.Ordinal))
                throw new ApiProblemException(409, "PROFILE_MEDIA_SCOPE_CONFLICT", "تضمن التصحيح المشتق بيانات مرفق خارج نطاق الطلب؛ بقيت العملية الأصلية محفوظة للمراجعة.");
        }
    }

    private static ProfileMedia535? ProfileMediaScope535(JsonObject input)
    {
        if (input["compactValidation350"]?.ToString() != "true" ||
            input["before"] is not JsonObject before || input["after"] is not JsonObject after ||
            input["changes"] is not JsonArray { Count: > 0 } changes ||
            before["v12"]?["dataChangeRequests"] is not JsonArray oldRequests ||
            after["v12"]?["dataChangeRequests"] is not JsonArray requests)
            return null;
        // Limit this optimization to an actual existing data-request decision.
        // The normal trusted JS still verifies actor, ownership, requested field,
        // proof references, previous values, status and the complete effects.
        var decision = changes.OfType<JsonObject>().Any(c =>
            c["path"] is JsonArray { Count: 4 } path && path[0]?.ToString() == "v12" &&
            path[1]?.ToString() == "dataChangeRequests" && path[2] is JsonObject selector &&
            path[3]?.ToString() == "status" &&
            oldRequests.OfType<JsonObject>().Any(r => r["id"]?.ToString() == selector["id"]?.ToString()) &&
            requests.OfType<JsonObject>().Any(r => r["id"]?.ToString() == selector["id"]?.ToString()));
        if (!decision) return null;

        static string? Part(JsonNode? p) => p switch {
            JsonValue value => "k:" + value.ToString(),
            JsonObject { Count: 1 } row when row["id"] is JsonValue id => "id:" + id.ToString(),
            _ => null
        };
        var paths = new List<string[]>();
        foreach (var c in changes)
        {
            if (c is not JsonObject change || change["path"] is not JsonArray path) return null;
            var parts = path.Select(Part).ToArray();
            if (parts.Any(p => p is null)) return null;
            paths.Add(parts.Select(p => p!).ToArray());
        }
        bool Touched(List<string> path) => paths.Any(p =>
            p.Take(Math.Min(p.Length, path.Count)).SequenceEqual(path.Take(Math.Min(p.Length, path.Count))));
        static Dictionary<string, JsonObject>? Index(JsonArray rows)
        {
            var result = new Dictionary<string, JsonObject>(StringComparer.Ordinal);
            foreach (var node in rows)
                if (node is not JsonObject row || row["id"] is not JsonValue id ||
                    !result.TryAdd(id.ToString(), row)) return null;
            return result;
        }
        static bool Media(string value) => value.Length >= 16384 &&
            (value.StartsWith("data:image/", StringComparison.OrdinalIgnoreCase) ||
             value.StartsWith("data:application/", StringComparison.OrdinalIgnoreCase)) &&
            value.IndexOf(";base64,", 0, Math.Min(value.Length, 128), StringComparison.OrdinalIgnoreCase) >= 0;
        var marker = "__native_unchanged_media535:" + Guid.NewGuid().ToString("N") + ":";
        JsonObject? projected = null;
        void Walk(JsonNode? left, JsonNode? right, List<string> path, Action<JsonObject, string> replace)
        {
            if (left is JsonValue a && right is JsonValue b && a.TryGetValue<string>(out var old) &&
                b.TryGetValue<string>(out var next) && Media(old) && old == next && !Touched(path))
            {
                projected ??= input.DeepClone().AsObject();
                var digest = Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(old)));
                replace(projected, marker + digest); return;
            }
            if (left is JsonObject l && right is JsonObject r)
                foreach (var (key, value) in l)
                {
                    if (!r.ContainsKey(key)) continue;
                    var field = key;
                    Walk(value, r[key], [..path, "k:" + field], (image, token) => {
                        var oldParent = At(image["before"], path); var newParent = At(image["after"], path);
                        oldParent![field] = token; newParent![field] = token;
                    });
                }
            else if (left is JsonArray la && right is JsonArray ra && Index(la) is { } lm && Index(ra) is { } rm)
                foreach (var (id, row) in lm)
                    if (rm.TryGetValue(id, out var other)) Walk(row, other, [..path, "id:" + id], replace);
        }
        static JsonNode? At(JsonNode? value, List<string> path)
        {
            foreach (var part in path)
                value = part.StartsWith("k:", StringComparison.Ordinal) ? value?[part[2..]] :
                    (value as JsonArray)?.OfType<JsonObject>().SingleOrDefault(r => r["id"]?.ToString() == part[3..]);
            return value;
        }
        Walk(before, after, [], (_, _) => throw new InvalidOperationException("A media value must have an object field."));
        return projected is null ? null : new ProfileMedia535(projected, marker);
    }
}
