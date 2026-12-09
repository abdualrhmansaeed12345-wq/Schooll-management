using System.Globalization;
using System.Text.Json.Nodes;
using SchoolManagement.SyncApi.Infrastructure;

namespace SchoolManagement.SyncApi.Services;

internal sealed partial class NativeSyncService
{
    private static bool IsoTimestamp504(JsonNode? node) => String504(node, out var value) && value.Length == 24 &&
        DateTimeOffset.TryParseExact(value, "yyyy-MM-dd'T'HH:mm:ss.fff'Z'", CultureInfo.InvariantCulture,
            DateTimeStyles.AssumeUniversal, out _);

    // upgradeSchoolV2/V3/V4 raises the on-disk format from the literal
    // legacy formats to 4. This is not a server revision or license version.
    private static bool FirstRunRootVersion504(JsonObject change) =>
        change["path"] is JsonArray { Count: 1 } path && path[0]?.ToString() == "version" &&
        Yes(change, "beforeExists") && Yes(change, "afterExists") &&
        Integer504(change["before"], 1, 3, out _) && Integer504(change["after"], 4, 4, out _);

    // Local first-run markers are inert initialization values, not general
    // permissions to write local queues, reset a license, or change counters.
    private static bool FirstRunMetadata504(JsonObject change)
    {
        if (change["path"] is not JsonArray { Count: 2 } path || path[0]?.ToString() != "v12" ||
            !Yes(change, "afterExists")) return false;
        var key = path[1]?.ToString();
        var absent = !Yes(change, "beforeExists");
        return key switch
        {
            "localDirty" => absent && change["after"] is JsonObject { Count: 0 },
            "license" => absent && change.ContainsKey("after") && change["after"] is null,
            "createdAt" => absent && IsoTimestamp504(change["after"]),
            "roleCapabilityMigration121b" or "roleReportsMigration121" =>
                (absent || change["before"]?.ToJsonString() == "false") && change["after"]?.ToJsonString() == "true",
            // The shipped APK invokes both legacy initializers. These two
            // literal versions can alternate without altering entitlements.
            // An arbitrary future version cannot acquire this exemption.
            "version" => String504(change["after"], out var version) && version is "12.0.0" or "13.7.0" &&
                (absent || String504(change["before"], out var old) && old is "12.0.0" or "13.7.0"),
            _ => false
        };
    }

    private static void ValidateFirstRunMetadataSnapshot504(JsonObject before, JsonObject after, JsonArray changes, Actor actor)
    {
        foreach (var change in changes.OfType<JsonObject>())
        {
            if (change["path"]?[0]?.ToString() == "version")
            {
                RequireAdmin(actor);
                if (!FirstRunRootVersion504(change) || !Integer504(before["version"], 1, 4, out _) ||
                    !Integer504(after["version"], 4, 4, out _))
                    throw new ApiProblemException(409, "BOOTSTRAP_METADATA_INITIALIZATION_ONLY", "ترقية صيغة البيانات القديمة تقبل الانتقال المحدد إلى الإصدار 4 فقط.");
                continue;
            }
            if (change["path"] is not JsonArray { Count: >= 2 } path || path[0]?.ToString() != "v12" ||
                !BootstrapMetadataExtensions504.Contains(path[1]?.ToString() ?? "")) continue;
            RequireAdmin(actor);
            if (!FirstRunMetadata504(change)) throw BootstrapDefinitionProblem504("تهيئة حقل البداية غير صالحة.");
            var key = path[1]!.ToString();
            if (after["v12"] is not JsonObject target || !target.ContainsKey(key) ||
                !JsonNode.DeepEquals(change["after"], target[key]))
                throw BootstrapDefinitionProblem504("حقل البداية لا يطابق الصورة التي ستُحفظ: v12." + key);
            var prior = before["v12"] as JsonObject;
            if (prior is not null && prior.ContainsKey(key) && !JsonNode.DeepEquals(prior[key], target[key]))
            {
                var allowedTransition = key == "version" && String504(prior[key], out var old) && old is "12.0.0" or "13.7.0" ||
                    key is "roleCapabilityMigration121b" or "roleReportsMigration121" && prior[key]?.ToJsonString() == "false";
                if (!allowedTransition)
                    throw new ApiProblemException(409, "BOOTSTRAP_METADATA_INITIALIZATION_ONLY", "لا تعيد تهيئة قيمة محفوظة: v12." + key);
            }
        }
    }

    private static bool EmptyLegacySchedule504(JsonNode? value, bool periodTimes = false)
    {
        if (value is null || value is JsonArray { Count: 0 }) return true;
        // Original v2 has stage lists before v11 creates the numeric schedule.
        // An object containing any actual period or arbitrary field is NOT empty.
        return periodTimes && value is JsonObject { Count: 2 } obj &&
            obj["primary"] is JsonArray { Count: 0 } && obj["upper"] is JsonArray { Count: 0 };
    }

    private static (JsonArray Bell, JsonArray Periods) CanonicalLegacySchedule504(JsonObject after)
    {
        var settings = after["settings"] as JsonObject ?? new JsonObject();
        var calendar = after["v12"]?["schoolCalendar"] as JsonObject ?? new JsonObject();
        static void ExactOptional504(JsonObject value, string key, long expected)
        {
            if (value[key] is not null && (!Integer504(value[key], expected, expected, out _)))
                throw new ApiProblemException(409, "LEGACY_SCHEDULE_CONFIGURATION_MISMATCH", "جدول الحصص القديم لا يطابق إعدادات المدرسة الحالية: " + key);
        }
        ExactOptional504(settings, "lessonCount", 8);
        ExactOptional504(calendar, "lessonsPerDay", 8);
        foreach (var key in new[] { "lessonDuration", "lessonDurationMinutes", "periodDuration", "classDuration" })
            ExactOptional504(settings, key, 40);
        ExactOptional504(calendar, "lessonMinutes", 40);
        var startNode = settings["schoolDayStart"] ?? settings["dayStart"];
        var start = startNode is null || startNode.ToString() == "" ? "07:30" : String504(startNode, out var value) ? value : "";
        if (start.Length != 5 || start[2] != ':' ||
            !int.TryParse(start[..2], NumberStyles.None, CultureInfo.InvariantCulture, out var hour) ||
            !int.TryParse(start[3..], NumberStyles.None, CultureInfo.InvariantCulture, out var minute) || hour > 23 || minute > 59)
            throw new ApiProblemException(409, "LEGACY_SCHEDULE_CONFIGURATION_MISMATCH", "بداية الدوام غير صالحة لتهيئة أوقات الحصص.");
        // v11's bell/lessonTimes mirrors use a break after period 3 and
        // breakDuration, default 25. The newer lessonPeriods uses breakMinutes
        // and breakAfterPeriod (default 20 after 4). Do not silently
        // rewrite the newer canonical timetable to match this legacy display.
        var pause = 25;
        if (settings["breakDuration"] is not null)
        {
            if (!Integer504(settings["breakDuration"], 20, 30, out var configured) || configured is not (20 or 25 or 30))
                throw new ApiProblemException(409, "LEGACY_SCHEDULE_CONFIGURATION_MISMATCH", "مدة الاستراحة القديمة يجب أن تكون 20 أو 25 أو 30 دقيقة.");
            pause = (int)configured;
        }
        var bell = new JsonArray(); var periods = new JsonArray(); var cursor = hour * 60 + minute;
        static string Clock504(int minutes) => (minutes / 60).ToString("00", CultureInfo.InvariantCulture) + ":" + (minutes % 60).ToString("00", CultureInfo.InvariantCulture);
        for (var number = 1; number <= 8; number++)
        {
            var finish = cursor + 40;
            if (finish >= 1440) throw new ApiProblemException(409, "LEGACY_SCHEDULE_CONFIGURATION_MISMATCH", "أوقات الحصص تتجاوز اليوم الدراسي.");
            var label = "الحصة " + number.ToString(CultureInfo.InvariantCulture);
            bell.Add(new JsonObject { ["id"] = number, ["type"] = "period", ["number"] = number, ["label"] = label,
                ["start"] = Clock504(cursor), ["end"] = Clock504(finish), ["duration"] = 40 });
            periods.Add(new JsonObject { ["id"] = number, ["number"] = number, ["name"] = label,
                ["start"] = Clock504(cursor), ["end"] = Clock504(finish), ["duration"] = 40 });
            cursor = finish;
            if (number == 3)
            {
                bell.Add(new JsonObject { ["id"] = "break", ["type"] = "break", ["number"] = 0, ["label"] = "الاستراحة",
                    ["start"] = Clock504(cursor), ["end"] = Clock504(cursor + pause), ["duration"] = pause });
                cursor += pause;
            }
        }
        return (bell, periods);
    }

    private static void ValidateScheduleChangeShape504(JsonObject change, string root)
    {
        var path = change["path"]!.AsArray();
        if (path.Count == 1)
        {
            if (!Yes(change, "afterExists") || change["after"] is not JsonArray)
                throw BootstrapDefinitionProblem504("تهيئة جدول الحصص يجب أن تكون قائمة.");
            return;
        }
        if (path.Count != 2 || !DefinitionSelector504(path[1], out var id) ||
            change["beforeExists"] is not JsonValue absent || !absent.TryGetValue<bool>(out var existed) || existed ||
            change["afterExists"] is not JsonValue present || !present.TryGetValue<bool>(out var exists) || !exists ||
            change["before"] is not null || change["after"] is not JsonObject row || Text(row, "id") != id)
            throw new ApiProblemException(409, "LEGACY_SCHEDULE_BOOTSTRAP_ONLY", "هذا المسار يقبل صفوف التهيئة الأولى فقط، ولا يغير حصصًا قائمة: " + root);
    }

    private static bool LegacySchedulePrefix504(JsonArray rows, JsonArray canonical) =>
        rows.Count <= canonical.Count && rows.Select((row, index) => JsonNode.DeepEquals(row, canonical[index])).All(same => same);

    // A keyed CREATE may append the next canonical prefix. The original
    // post-login planner splits lessonTimes into seven rows, then the eighth.
    // This proof never rewrites stored rows, permits gaps, or accepts a client
    // supplied timetable merely because it uses known numeric identifiers.
    private static bool LegacyScheduleChunk504(JsonNode? before, JsonNode? after, JsonObject[] changes, JsonArray canonical)
    {
        if (before is not JsonArray old || after is not JsonArray current ||
            !LegacySchedulePrefix504(old, canonical) || !LegacySchedulePrefix504(current, canonical)) return false;
        var expected = old.DeepClone().AsArray();
        var selectedIds = new HashSet<string>(StringComparer.Ordinal);
        foreach (var change in changes)
        {
            if (change["path"] is not JsonArray { Count: 2 } path ||
                !DefinitionSelector504(path[1], out var id) || !selectedIds.Add(id) ||
                change["after"] is not JsonObject row) return false;
            var ordinal = -1;
            for (var index = 0; index < canonical.Count; index++)
                if (Text(canonical[index], "id") == id) { ordinal = index; break; }
            if (ordinal < 0 || !JsonNode.DeepEquals(row, canonical[ordinal]) || ordinal > expected.Count) return false;
            if (ordinal == expected.Count) expected.Add(row.DeepClone());
            // ordinal < Count is an exact replay of an already stored row.
            // The prefix proof above already establishes its unchanged value.
        }
        return JsonNode.DeepEquals(current, expected);
    }

    private static void ValidateLegacyScheduleBootstrap504(JsonObject before, JsonObject after, JsonArray changes, Actor actor)
    {
        var roots = changes.OfType<JsonObject>().Select(c => c["path"]?[0]?.ToString() ?? "").ToHashSet(StringComparer.Ordinal);
        var mirrors = roots.Where(r => r is "bellSchedule" or "lessonTimes").ToArray();
        var periodSeed = roots.Contains("periodTimes") && EmptyLegacySchedule504(before["periodTimes"], true) && after["periodTimes"] is JsonArray;
        if (mirrors.Length == 0 && !periodSeed) return; // Original period conversion retains its JS guard.
        RequireAdmin(actor);
        foreach (var root in mirrors.Concat(periodSeed ? new[] { "periodTimes" } : Array.Empty<string>()))
        {
            var selected = changes.OfType<JsonObject>().Where(c => c["path"]?[0]?.ToString() == root).ToArray();
            foreach (var change in selected) ValidateScheduleChangeShape504(change, root);
            if ((root is "bellSchedule" or "lessonTimes") && selected.All(c => c["path"] is JsonArray { Count: 2 }))
            {
                var expectedChunk = CanonicalLegacySchedule504(after);
                var expectedRows = root == "bellSchedule" ? expectedChunk.Bell : expectedChunk.Periods;
                if (!LegacyScheduleChunk504(before[root], after[root], selected, expectedRows))
                    throw new ApiProblemException(409, "LEGACY_SCHEDULE_SEED_MISMATCH", "دفعة جدول البداية لا تطابق الصفوف التالية المعتمدة، أو تغيّر صفوفًا محفوظة: " + root);
                continue;
            }
            if (!EmptyLegacySchedule504(before[root], root == "periodTimes"))
                throw new ApiProblemException(409, "LEGACY_SCHEDULE_BOOTSTRAP_ONLY", "لا يمكن استبدال جدول حصص قائم عبر تهيئة المدرسة: " + root);
            // The planner sends absent -> [] initializers in their own batch.
            // Actual rows are proved on the following batch, not invented here.
            if (after[root] is JsonArray { Count: 0 } && selected.All(c =>
                    c["path"] is JsonArray { Count: 1 } && !Yes(c, "beforeExists") && Yes(c, "afterExists") && c["after"] is JsonArray { Count: 0 })) continue;
            var expected = CanonicalLegacySchedule504(after);
            if (!JsonNode.DeepEquals(after[root], root == "bellSchedule" ? expected.Bell : expected.Periods))
                throw new ApiProblemException(409, "LEGACY_SCHEDULE_SEED_MISMATCH", "جدول البداية لا يطابق مولّد الحصص المعتمد في إصدار التطبيق: " + root);
        }
    }

    // A narrow bridge around the old periodTimes CONVERSION-only JS guard.
    // Before hiding those paths from that guard, prove the exact fresh output
    // against the real scoped before/after images, settings, and full actor.
    // Every unrelated original change (including financial/license/audit data)
    // is retained for every existing JS validator. Nothing is ACKed here.
    private static JsonArray PrepareBootstrapRuleChanges504(JsonObject before, JsonObject after, JsonArray changes, Actor actor)
    {
        ValidateBootstrapDefinitions504(before, after, changes, actor);
        var selected = changes.OfType<JsonObject>().Where(c => c["path"]?[0]?.ToString() == "periodTimes").ToArray();
        if (selected.Length == 0 || !EmptyLegacySchedule504(before["periodTimes"], true) || after["periodTimes"] is not JsonArray)
            return PrepareFirstRunSeedChanges504(before, after, changes, actor);
        var expected = CanonicalLegacySchedule504(after);
        if (!JsonNode.DeepEquals(after["periodTimes"], expected.Periods)) return PrepareFirstRunSeedChanges504(before, after, changes, actor);
        var filtered = new JsonArray(changes.Where(c => c?["path"]?[0]?.ToString() != "periodTimes")
            .Select(c => c?.DeepClone()).ToArray());
        return PrepareFirstRunSeedChanges504(before, after, filtered, actor);
    }
}
