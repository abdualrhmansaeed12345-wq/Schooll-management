using System.Text.Json.Nodes;
using SchoolManagement.SyncApi.Infrastructure;

namespace SchoolManagement.SyncApi.Services;

internal sealed partial class NativeSyncService
{
    private static ApiProblemException InvalidAttendanceCohort492() => new(409,
        "ATTENDANCE_COHORT_SCOPE_INVALID",
        "استرداد التحضير يحتاج أصول يوم واحد كاملة مع قفله وسجلي تدقيقه؛ بقيت الأصول دون تغيير.");

    private static bool LegacyAttendanceFailure492(string code, string message) => code == "BUSINESS_RULE_REJECTED"
        && message is "تغيير هذا السجل لا يطابق القرار المتحقق: attendance"
            or "تغيير هذا السجل لا يطابق القرار المتحقق: attendancePeriods"
            or "حذف التحضير لا يطابق اختصار يوم مرحّل." or "ترحيل التحضير غير مكتمل.";

    private static string AttendanceSelector492(JsonNode? node) => node is JsonObject value && value.Count == 1
        && value["id"] is JsonValue id && (id.TryGetValue<string>(out _) || id.TryGetValue<long>(out _)) ? id.ToString() : "";

    private static void ValidateAttendanceEnvelope492(JsonArray changes, string userId)
    {
        if (changes.Count is < 4 or > 1000) throw InvalidAttendanceCohort492();
        var locks = 0; var audits = 0; var mirrors = 0; var records = 0;
        string? expectedAttendance = null;
        var recordTables = new HashSet<string>(StringComparer.Ordinal);
        var paths = new HashSet<string>(StringComparer.Ordinal);
        foreach (var node in changes)
        {
            if (node is not JsonObject change || change["path"] is not JsonArray p || p.Count < 2
                || p[0] is not JsonValue tableValue || !tableValue.TryGetValue<string>(out var table)
                || !paths.Add(p.ToJsonString()) || Yes(change, "ensureCollection")
                || change["beforeExists"] is not JsonValue beforeFlag || !beforeFlag.TryGetValue<bool>(out var beforeExists)
                || change["afterExists"] is not JsonValue afterFlag || !afterFlag.TryGetValue<bool>(out var afterExists))
                throw InvalidAttendanceCohort492();
            if (table is "attendanceLocks" or "attendancePeriodLocks")
            {
                if (p.Count != 2 || AttendanceSelector492(p[1]).Length == 0 || beforeExists || !afterExists
                    || change["after"] is not JsonObject day || Text(day, "id") != AttendanceSelector492(p[1])
                    || !Yes(day, "locked")) throw InvalidAttendanceCohort492();
                expectedAttendance = table == "attendanceLocks" ? "attendance" : "attendancePeriods";
                locks++;
            }
            else if (table is "attendance" or "attendancePeriods")
            {
                if (p.Count is < 2 or > 3 || AttendanceSelector492(p[1]).Length == 0
                    || p.Count == 3 && (p[2] is not JsonValue field || !field.TryGetValue<string>(out _)))
                    throw InvalidAttendanceCohort492();
                var id = AttendanceSelector492(p[1]);
                if (p.Count == 2 && (beforeExists && (change["before"] is not JsonObject prior || Text(prior, "id") != id)
                    || afterExists && (change["after"] is not JsonObject next || Text(next, "id") != id)))
                    throw InvalidAttendanceCohort492();
                recordTables.Add(table); records++;
            }
            else
            {
                var audit = table == "v12" && p.Count == 3 && p[1]?.ToString() == "auditChain";
                var mirror = table == "v6AuditLog" && p.Count == 2;
                if ((!audit && !mirror) || AttendanceSelector492(p[^1]).Length == 0 || beforeExists || !afterExists
                    || change["after"] is not JsonObject row || Text(row, "id") != AttendanceSelector492(p[^1])
                    || Text(row, "userId") != userId || Text(row, "action") != "حفظ التحضير") throw InvalidAttendanceCohort492();
                if (audit) audits++; else mirrors++;
            }
        }
        if (locks != 1 || audits != 1 || mirrors != 1 || records == 0
            || recordTables.Count != 1 || expectedAttendance is null || !recordTables.Contains(expectedAttendance))
            throw InvalidAttendanceCohort492();
    }

    // This is a narrow transport recovery for an old ordinary-group split.
    // It is not an attendance permission or a replacement business validator.
    // Every changed row is still checked by the authoritative 491 rules below.
    private static void ValidateAttendanceCohort492(JsonObject before, JsonObject after,
        JsonArray changes, string userId)
    {
        var rows = changes.OfType<JsonObject>().ToArray();
        if (rows.Length != changes.Count || rows.Length is < 3 or > 1000)
            throw InvalidAttendanceCohort492();
        static JsonObject? Record(JsonObject database, string table, string id)
        {
            var matching = (database[table] as JsonArray)?.OfType<JsonObject>().Where(r => Text(r, "id") == id).Take(2).ToArray() ?? [];
            if (matching.Length > 1) throw InvalidAttendanceCohort492();
            return matching.FirstOrDefault();
        }
        var locks = rows.Where(c => c["path"] is JsonArray p && p.Count > 0
            && p[0]?.ToString() is "attendanceLocks" or "attendancePeriodLocks").ToArray();
        if (locks.Length != 1) throw InvalidAttendanceCohort492();
        var change = locks[0];
        var lockPath = (JsonArray)change["path"]!;
        if (lockPath.Count != 2 || AttendanceSelector492(lockPath[1]).Length == 0 || Yes(change, "beforeExists")
            || !Yes(change, "afterExists") || change["after"] is not JsonObject day
            || Text(day, "id") != AttendanceSelector492(lockPath[1]) || !Yes(day, "locked"))
            throw InvalidAttendanceCohort492();
        var period = lockPath[0]!.ToString() == "attendancePeriodLocks";
        var attendance = period ? "attendancePeriods" : "attendance";
        var lockTable = period ? "attendancePeriodLocks" : "attendanceLocks";
        var fields = period ? new[] { "yearId", "classId", "date", "period", "subjectId", "staffId" }
            : new[] { "yearId", "classId", "date" };
        if (fields.Any(field => Text(day, field).Length == 0)) throw InvalidAttendanceCohort492();
        bool SameScope(JsonObject row)
        {
            foreach (var field in fields)
            {
                var value = Text(row, field);
                if (field == "yearId" && value.Length == 0) value = Text(before["settings"], "academicYearId");
                if (value != Text(day, field)) return false;
            }
            return true;
        }
        var auditCount = 0; var mirrorCount = 0; var attendanceCount = 0;
        var paths = new HashSet<string>(StringComparer.Ordinal);
        foreach (var row in rows)
        {
            if (row["path"] is not JsonArray p || p.Count == 0 || !paths.Add(p.ToJsonString()) || Yes(row, "ensureCollection"))
                throw InvalidAttendanceCohort492();
            var table = p[0]?.ToString() ?? "";
            if (table == lockTable)
            {
                if (!ReferenceEquals(row, change)) throw InvalidAttendanceCohort492();
                continue;
            }
            if (table == attendance)
            {
                if (p.Count is < 2 or > 3 || AttendanceSelector492(p[1]).Length == 0
                    || p.Count == 3 && (p[2] is not JsonValue field || !field.TryGetValue<string>(out _))) throw InvalidAttendanceCohort492();
                var id = AttendanceSelector492(p[1]);
                if (p.Count == 2 && (Yes(row, "beforeExists") && (row["before"] is not JsonObject b || Text(b, "id") != id)
                    || Yes(row, "afterExists") && (row["after"] is not JsonObject a || Text(a, "id") != id))) throw InvalidAttendanceCohort492();
                var prior = Record(before, table, id); var current = Record(after, table, id);
                if (prior is null && current is null || prior is not null && !SameScope(prior)
                    || current is not null && !SameScope(current)) throw InvalidAttendanceCohort492();
                attendanceCount++; continue;
            }
            var audit = table == "v12" && p.Count == 3 && p[1]?.ToString() == "auditChain";
            var mirror = table == "v6AuditLog" && p.Count == 2;
            if ((!audit && !mirror) || AttendanceSelector492(p[^1]).Length == 0 || Yes(row, "beforeExists")
                || !Yes(row, "afterExists") || row["after"] is not JsonObject entry
                || Text(entry, "id") != AttendanceSelector492(p[^1]) || Text(entry, "userId") != userId
                || Text(entry, "action") != "حفظ التحضير") throw InvalidAttendanceCohort492();
            if (audit) auditCount++; else mirrorCount++;
        }
        if (attendanceCount == 0 || auditCount != 1 || mirrorCount != 1)
            throw InvalidAttendanceCohort492();
    }
}
