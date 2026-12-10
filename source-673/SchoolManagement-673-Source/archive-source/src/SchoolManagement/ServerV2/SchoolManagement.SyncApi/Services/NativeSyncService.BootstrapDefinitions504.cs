using System.Globalization;
using System.Text;
using System.Text.Json.Nodes;
using SchoolManagement.SyncApi.Infrastructure;

namespace SchoolManagement.SyncApi.Services;

internal sealed partial class NativeSyncService
{
    // These are the actual lookup definitions emitted by APK 13.10.311/503,
    // not an exception for every v12 field. Documents, money, grades, license
    // grants and unknown extensions retain their independent domain guards.
    private static readonly HashSet<string> BootstrapDefinitionExtensions504 = new(StringComparer.Ordinal)
        { "qualifications", "schoolStages", "sections" };

    private static readonly HashSet<string> BootstrapMetadataExtensions504 = new(StringComparer.Ordinal)
        { "localDirty", "roleCapabilityMigration121b", "roleReportsMigration121", "version", "createdAt", "license" };

    private static readonly HashSet<string> LegacyScheduleRoots504 = new(StringComparer.Ordinal)
        { "bellSchedule", "lessonTimes", "periodTimes" };

    private static ApiProblemException BootstrapDefinitionProblem504(string message) =>
        new(409, "BOOTSTRAP_DEFINITION_INVALID", message);

    private static bool String504(JsonNode? node, out string value)
    {
        value = "";
        if (node is not JsonValue scalar || !scalar.TryGetValue<string>(out var text) || text is null) return false;
        value = text; return true;
    }

    private static bool Integer504(JsonNode? node, long minimum, long maximum, out long value)
    {
        value = 0;
        // Parsing the JSON token (rather than ToString) disallows string,
        // floating, exponent, Boolean and null values while accepting both
        // parsed JsonElement numbers and programmatically created integers.
        return node is JsonValue && long.TryParse(node.ToJsonString(), NumberStyles.None,
            CultureInfo.InvariantCulture, out value) && value >= minimum && value <= maximum;
    }

    private static bool DefinitionId504(JsonNode? node, out string id)
    {
        if (String504(node, out id))
            return id.Length is > 0 and <= 128 && id.All(c => char.IsAsciiLetterOrDigit(c) || c is '-' or '_');
        if (Integer504(node, 1, 9007199254740991L, out var number))
        { id = number.ToString(CultureInfo.InvariantCulture); return true; }
        id = ""; return false;
    }

    private static bool DefinitionSelector504(JsonNode? node, out string id)
    {
        id = "";
        return node is JsonObject { Count: 1 } selector && DefinitionId504(selector["id"], out id);
    }

    private static bool DefinitionField504(string table, string field) => field == "name" || field == "active" ||
        table == "schoolStages" && field is "from" or "to";

    private static string DefinitionName504(JsonObject row, string table)
    {
        var maximum = table == "sections" ? 30 : 200;
        if (!String504(row["name"], out var name) || name.Length is 0 || name.Length > maximum ||
            name != name.Trim() || name.Any(char.IsControl))
            throw BootstrapDefinitionProblem504("اسم التعريف فارغ أو خارج الحدود المسموحة: " + table);
        return name.Normalize(NormalizationForm.FormC);
    }

    private static void ValidateDefinitionRow504(JsonObject row, string table)
    {
        if (!DefinitionId504(row["id"], out _) || row.Any(pair => pair.Key != "id" && !DefinitionField504(table, pair.Key)))
            throw BootstrapDefinitionProblem504("هوية التعريف أو حقوله غير صالحة: " + table);
        _ = DefinitionName504(row, table);
        if (row.ContainsKey("active") && (row["active"] is not JsonValue active || !active.TryGetValue<bool>(out _)))
            throw BootstrapDefinitionProblem504("حالة التعريف يجب أن تكون قيمة منطقية: " + table);
        if (table == "schoolStages" &&
            (!Integer504(row["from"], 1, 12, out var from) || !Integer504(row["to"], 1, 12, out var to) || from > to))
            throw BootstrapDefinitionProblem504("نطاق المرحلة يجب أن يقع بين الصف الأول والثاني عشر.");
    }

    // Run on the ORIGINAL changes before projection/application, and again
    // on the committed diff. An invalid or immutable leaf cannot disappear
    // through an idempotent delta and evade the definition guard.
    private static void ValidateBootstrapChangeShapes504(JsonArray changes, Actor actor)
    {
        foreach (var change in changes.OfType<JsonObject>())
        {
            if (change["path"]?[0]?.ToString() == "version")
            {
                RequireAdmin(actor);
                if (!FirstRunRootVersion504(change))
                    throw new ApiProblemException(409, "BOOTSTRAP_METADATA_INITIALIZATION_ONLY", "ترقية صيغة البيانات القديمة تقبل الانتقال المحدد إلى الإصدار 4 فقط.");
            }
            if (change["path"]?[0]?.ToString() == "feeCategories")
            {
                RequireAdmin(actor);
                if (!LegacyFeeSeedRemovalShape504(change))
                    throw new ApiProblemException(409, "LEGACY_FEE_SEED_CLEANUP_ONLY", "فئات الرسوم القائمة تحتاج حارس تعريفاتها؛ لا تُحذف عبر تهيئة المدرسة.");
            }
            if (change["path"] is not JsonArray { Count: >= 2 } path || path[0]?.ToString() != "v12") continue;
            var table = path[1]?.ToString() ?? "";
            if (BootstrapMetadataExtensions504.Contains(table))
            {
                RequireAdmin(actor);
                if (!FirstRunMetadata504(change))
                    throw new ApiProblemException(409, "BOOTSTRAP_METADATA_INITIALIZATION_ONLY", "هذا الحقل يقبل تهيئته الأولى المحددة فقط؛ لم تُغيّر بيانات قائمة: v12." + table);
                continue;
            }
            if (!BootstrapDefinitionExtensions504.Contains(table)) continue;
            RequireAdmin(actor);
            if (path.Count == 2)
            {
                // Only a fresh collection can arrive as a whole value. A
                // replacement/deletion of a stored list must use keyed rows.
                if (Yes(change, "beforeExists") || !Yes(change, "afterExists") || change["after"] is not JsonArray rows)
                    throw BootstrapDefinitionProblem504("لا يمكن استبدال أو حذف مجموعة تعريفات كاملة: " + table);
                foreach (var item in rows)
                {
                    if (item is not JsonObject row) throw BootstrapDefinitionProblem504("التعريف يجب أن يكون سجلاً ذا هوية: " + table);
                    ValidateDefinitionRow504(row, table);
                }
                continue;
            }
            if (path.Count is < 3 or > 4 || !DefinitionSelector504(path[2], out var id))
                throw BootstrapDefinitionProblem504("مسار التعريف يجب أن يشير إلى هوية سجل واحدة: " + table);
            if (path.Count == 4)
            {
                if (!String504(path[3], out var field) || !DefinitionField504(table, field) ||
                    !Yes(change, "afterExists") && field is "name" or "from" or "to")
                    throw BootstrapDefinitionProblem504("لا يمكن تغيير هوية التعريف أو حذف حقوله المطلوبة: " + table);
                continue;
            }
            if (Yes(change, "afterExists"))
            {
                if (change["after"] is not JsonObject row || !DefinitionId504(row["id"], out var rowId) || rowId != id)
                    throw BootstrapDefinitionProblem504("هوية التعريف لا تطابق مسار العملية: " + table);
                ValidateDefinitionRow504(row, table);
            }
        }
    }

    private static void ValidateBootstrapDefinitions504(JsonObject before, JsonObject after, JsonArray changes, Actor actor)
    {
        ValidateBootstrapChangeShapes504(changes, actor);
        var touched = changes.OfType<JsonObject>()
            .Where(c => c["path"] is JsonArray { Count: >= 2 } p && p[0]?.ToString() == "v12")
            .Select(c => c["path"]![1]!.ToString()).Where(BootstrapDefinitionExtensions504.Contains)
            .ToHashSet(StringComparer.Ordinal);
        foreach (var table in touched)
        {
            if (after["v12"]?[table] is not JsonArray rows || rows.Count > (table == "qualifications" ? 512 : table == "sections" ? 64 : 12))
                throw BootstrapDefinitionProblem504("مجموعة التعريفات غير صالحة أو تتجاوز الحد المسموح: " + table);
            var ids = new HashSet<string>(StringComparer.Ordinal);
            var names = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
            var occupiedGrades = new HashSet<long>();
            foreach (var item in rows)
            {
                if (item is not JsonObject row) throw BootstrapDefinitionProblem504("التعريف يجب أن يكون سجلاً ذا هوية: " + table);
                ValidateDefinitionRow504(row, table);
                if (!ids.Add(Text(row, "id")) || !names.Add(DefinitionName504(row, table)))
                    throw BootstrapDefinitionProblem504("هوية التعريف أو اسمه مكرر: " + table);
                if (table == "schoolStages" && row["active"]?.ToJsonString() != "false")
                    for (var grade = Number(row, "from"); grade <= Number(row, "to"); grade++)
                        if (!occupiedGrades.Add(grade)) throw BootstrapDefinitionProblem504("نطاقات المراحل الدراسية النشطة متداخلة.");
            }
            // Preserve references by checking the final transaction image,
            // not only records included in the requested delta. The read scope
            // explicitly loads these witnesses before this validator executes.
            foreach (var old in NestedRows(before, table))
            {
                var id = Text(old, "id"); var name = Text(old, "name");
                var next = rows.OfType<JsonObject>().FirstOrDefault(r => Text(r, "id") == id);
                if (next is not null && !JsonNode.DeepEquals(old["id"], next["id"]))
                    throw BootstrapDefinitionProblem504("نوع هوية التعريف وقيمتها ثابتان: " + table);
                var rangeChanged = table == "schoolStages" && next is not null &&
                    (!JsonNode.DeepEquals(old["from"], next["from"]) || !JsonNode.DeepEquals(old["to"], next["to"]));
                if (next is not null && Text(next, "name") == name && !rangeChanged) continue;
                var deleted = next is null;
                IEnumerable<JsonObject> witnesses = table == "qualifications"
                    ? Rows(after, "staff").Concat(Rows(after, "teachers")).Concat(Rows(after, "employees"))
                    : Rows(after, "classes");
                foreach (var witness in witnesses)
                {
                    bool referenced;
                    if (table == "qualifications")
                        referenced = deleted && Text(witness, "qualificationId") == id ||
                            Text(witness, "qualificationId").Length == 0 && Text(witness, "qualification") == name;
                    else if (table == "sections")
                        referenced = deleted && Text(witness, "sectionId") == id || Text(witness, "section") == name;
                    else
                        referenced = (deleted || rangeChanged) && new[] { "schoolStageId", "stageId", "stage" }.Any(k => Text(witness, k) == id) ||
                            new[] { "schoolStage", "stageName", "stage" }.Any(k => Text(witness, k) == name);
                    if (referenced) throw new ApiProblemException(409, "DEFINITION_IN_USE", "لا يمكن حذف أو إعادة تسمية تعريف لا تزال السجلات تستخدمه: " + table + "/" + id);
                }
            }
        }
        ValidateLegacyFeeSeedRemoval504(before, after, changes, actor);
        ValidateFirstRunMetadataSnapshot504(before, after, changes, actor);
        ValidateLegacyScheduleBootstrap504(before, after, changes, actor);
    }
}
