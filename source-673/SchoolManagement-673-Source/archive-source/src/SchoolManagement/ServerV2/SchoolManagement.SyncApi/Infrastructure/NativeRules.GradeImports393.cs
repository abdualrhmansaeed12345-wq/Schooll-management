using System.Text.Json;
using System.Text.Json.Nodes;

namespace SchoolManagement.SyncApi.Infrastructure;

internal sealed partial class NativeRules
{
    // Validation-only partitions. The caller retains and commits every original
    // change in its one PostgreSQL transaction after all partitions succeed.
    private static List<(JsonObject Change, string Student)>? GradeImports393(JsonObject input)
    {
        // Only the host creates this marker after selecting an exact, complete
        // import partition. Never recursively repartition the same small group.
        if(input["gradeImportPartition431"]?.ToString()=="true")return null;
        if (input["before"] is not JsonObject before || input["after"] is not JsonObject after || input["changes"] is not JsonArray changes) return null;
        var result = new List<(JsonObject, string)>(); var imports = 0;
        var indexes = new Dictionary<(bool After, bool Nested, string Table), Dictionary<string, JsonObject>>();
        JsonObject? Find(bool newest, bool nested, string table, string id)
        {
            var key = (newest, nested, table);
            if (!indexes.TryGetValue(key, out var index))
            {
                var image = newest ? after : before;
                var rows = (nested ? image["v12"]?[table] : image[table]) as JsonArray ?? [];
                index = new Dictionary<string, JsonObject>(StringComparer.Ordinal);
                foreach (var row in rows.OfType<JsonObject>()) index.TryAdd(row["id"]?.ToString() ?? "", row);
                indexes[key] = index;
            }
            return index.GetValueOrDefault(id);
        }
        foreach (var node in changes)
        {
            if (node is not JsonObject change || change["path"] is not JsonArray path) return null;
            var nested = path[0]?.ToString() == "v12"; var offset = nested ? 2 : 1;
            var table = path.Count >= offset ? path[offset - 1]?.ToString() : null;
            if (table is null || path.Count <= offset || path[offset] is not JsonObject key || key["id"] is null) return null;
            if (nested ? table is not ("gradeSubmissions" or "operationLedger") : table is not ("grades" or "monthlyAssessments")) return null;
            var id = key["id"]!.ToString();
            var next = Find(true, nested, table, id); var prior = Find(false, nested, table, id);
            if (next is null || string.IsNullOrEmpty(next["studentId"]?.ToString())) return null;
            if (prior is not null && prior["studentId"]?.ToString() != next["studentId"]?.ToString()) return null;
            if (nested)
            {
                if (prior is not null || path.Count != offset + 1) return null;
                if (table == "gradeSubmissions")
                {
                    if (next["approvalSource"]?.ToString() != "manager_import387" || next["status"]?.ToString() != "approved") return null;
                    imports++;
                }
                else if (next["kind"]?.ToString() != "gradeWorkflow326" || next["action"]?.ToString() != "import_approve387") return null;
            }
            else if (next["importSource332"]?.ToString() != "excel") return null;
            result.Add((change, next["studentId"]!.ToString()));
        }
        return imports >= 128 && result.Select(x => x.Item2).Distinct(StringComparer.Ordinal).Count() > 1 ? result : null;
    }

    private static JsonObject GradeImportScope393(JsonObject original, HashSet<string> students, string actorId)
    {
        // The JavaScript legacy lock matcher treats numeric zero and false as
        // wildcards too; keep those witnesses in every validation partition.
        static bool Wildcard(JsonNode? value) => value is null || value is JsonValue scalar &&
            (scalar.TryGetValue<string>(out var text) && text.Length == 0 || scalar.TryGetValue<double>(out var number) && number == 0 || scalar.TryGetValue<bool>(out var flag) && !flag);
        JsonNode? Filter(JsonNode? value, string field, bool globals)
        {
            if (value is not JsonArray rows) return value?.DeepClone();
            return new JsonArray(rows.Where(r => students.Contains(r?[field]?.ToString() ?? "") || globals && Wildcard(r?[field])).Select(r => r?.DeepClone()).ToArray());
        }
        var image = new JsonObject();
        foreach (var (key, value) in original)
        {
            if (key == "students") image[key] = Filter(value, "id", false);
            // This detector forbids account edits. Import approval reads the
            // executing account and possible staff-linked owners only. Keep
            // every such full row, including disabled/duplicate/class-head
            // accounts: the original core still decides role and eligibility.
            else if (key == "users" && value is JsonArray accounts) image[key] = new JsonArray(accounts.Where(row =>
                row?["id"]?.ToString() == actorId || new[] { "staffId", "teacherId", "employeeId" }.Any(field => row?[field] is not null))
                .Select(row => row?.DeepClone()).ToArray());
            else if (key is "enrollments" or "grades" or "monthlyAssessments" or "attendance" or "termStates") image[key] = Filter(value, "studentId", true);
            else if (key == "v12" && value is JsonObject extension)
            {
                var scoped = new JsonObject();
                foreach (var (name, rows) in extension) scoped[name] = name is "gradeSubmissions" or "gradeReopenGrants" or "unlockRequests" or "operationLedger" or "notifications" ? Filter(rows, "studentId", true) : rows?.DeepClone();
                image[key] = scoped;
            }
            else image[key] = value?.DeepClone();
        }
        return image;
    }

    private async Task<JsonObject> ValidateGradeImports393Async(JsonObject input, List<(JsonObject Change, string Student)> partition, CancellationToken ct)
    {
        var originalAfter = input["after"]!.AsObject();
        var originalNotices = originalAfter["v12"]?["notifications"] as JsonArray;
        var notices = originalNotices is null ? new JsonArray() : (JsonArray)originalNotices.DeepClone();
        var known = notices.OfType<JsonObject>().ToDictionary(n => n["id"]!.ToString(), StringComparer.Ordinal);
        var originalNoticeIds = known.Keys.ToHashSet(StringComparer.Ordinal);
        var firstSubjects = new Dictionary<string, JsonNode?>(StringComparer.Ordinal);
        foreach (var (change, _) in partition)
        {
            if (change["path"]?[0]?.ToString() != "v12" || change["path"]?[1]?.ToString() != "gradeSubmissions" || change["after"] is not JsonObject cycle) continue;
            var group = "approve|" + string.Join('|', new[] { "by", "yearId", "classId", "term", "mode", "month" }.Select(key => cycle[key]?.ToString() ?? ""));
            firstSubjects.TryAdd("N337-" + input["operationId"] + "-" + group, cycle["subjectId"]);
        }
        var students = partition.Select(x => x.Student).Distinct(StringComparer.Ordinal).ToArray();
        var width = GradePartitionWidth484(partition);
        for (var offset = 0; offset < students.Length;)
        {
            ct.ThrowIfCancellationRequested(); var group = students.Skip(offset).Take(width).ToArray();
            var selected = group.ToHashSet(StringComparer.Ordinal);
            var scoped = new JsonObject
            {
                ["before"] = GradeImportScope393(input["before"]!.AsObject(), selected, input["actor"]!["id"]!.ToString()),
                ["after"] = GradeImportScope393(originalAfter, selected, input["actor"]!["id"]!.ToString()),
                ["actor"] = input["actor"]!.DeepClone(), ["operationId"] = input["operationId"]!.DeepClone(),
                ["changes"] = new JsonArray(partition.Where(x => selected.Contains(x.Student)).Select(x => (JsonNode)x.Change.DeepClone()).ToArray()),
                ["compactValidation350"] = true, ["gradeImportPartition431"]=true
            };
            JsonObject verified;
            try { verified = await RunAsync("validate", scoped, ct); }
            catch (ApiProblemException error) when (group.Length > 1 && error.Code is ("RULE_MEMORY_BUDGET_EXCEEDED" or "RULE_WORK_BUDGET_EXCEEDED" or "RULE_TIME_BUDGET_EXCEEDED"))
            {
                // Account/history size varies between schools. Re-run the same
                // complete guards in smaller fresh engines; retain no effects
                // from this failed attempt and never increase an engine limit.
                width = Math.Max(1, group.Length / 2);
                continue;
            }
            // Grade-only validation may add notifications, never alter another
            // student's data or manufacture a receipt for a prepared part.
            var rendered = scoped["after"]!.AsObject();
            foreach (var change in (verified["canonicalChanges350"] as JsonArray ?? []).OfType<JsonObject>())
            {
                if (change["path"] is not JsonArray path || path.Count < 2 || path[0]?.ToString() != "v12" || path[1]?.ToString() != "notifications")
                    throw new InvalidDataException("Unexpected canonical side effect in grade import validation.");
                JsonDelta.Apply(rendered, JsonSerializer.SerializeToElement(change));
            }
            foreach (var row in ((rendered["v12"]?["notifications"] as JsonArray) ?? []).OfType<JsonObject>())
            {
                var id = row["id"]?.ToString() ?? throw new InvalidDataException("A grade notice needs its original identity.");
                // Match the full replay's first original cycle, even when the
                // student partitions encounter subjects in a different order.
                if (!originalNoticeIds.Contains(id) && firstSubjects.TryGetValue(id, out var subject)) row["subjectId"] = subject?.DeepClone();
                if (known.TryGetValue(id, out var old))
                {
                    var left = (JsonObject)old.DeepClone(); var right = (JsonObject)row.DeepClone();
                    left.Remove("createdAt"); right.Remove("createdAt");
                    if (!JsonNode.DeepEquals(left, right)) throw new InvalidDataException("Conflicting grade notice across validation scopes.");
                }
                else { var copy = (JsonObject)row.DeepClone(); notices.Add(copy); known.Add(id, copy); }
            }
            offset += group.Length;
        }
        var effects = new JsonArray();
        if (notices.Count != (originalNotices?.Count ?? 0)) effects.Add(new JsonObject
        {
            ["path"] = new JsonArray("v12", "notifications"), ["beforeExists"] = originalNotices is not null,
            ["before"] = originalNotices?.DeepClone(), ["afterExists"] = true, ["after"] = notices
        });
        return new JsonObject { ["canonicalChanges350"] = effects, ["gradeImportScope393"] = true };
    }
}
