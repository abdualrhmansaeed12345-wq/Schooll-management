using System.Globalization;
using System.Text.Json.Nodes;

namespace SchoolManagement.SyncApi.Infrastructure;

/// <summary>
/// Validates only domains touched by the incoming delta. This keeps V2 strict for new
/// changes without blocking unrelated legacy data that existed before the migration.
/// </summary>
internal static class SnapshotValidator
{
    internal static void Validate(JsonNode snapshot, IEnumerable<string> touchedRoots, JsonNode? before449 = null, IEnumerable<string>? archivedClasses350 = null)
    {
        var touched = new HashSet<string>(touchedRoots.Where(x => !string.IsNullOrWhiteSpace(x)), StringComparer.OrdinalIgnoreCase);
        if (touched.Contains("financialYears") || touched.Contains("years")) ValidateYears(snapshot);
        if (touched.Overlaps(new[] { "classSubjects", "classes", "subjects" })) ValidateClassSubjects(snapshot,before449,archivedClasses350);
        if (touched.Overlaps(new[] { "studentGuardians292", "guardians", "students" })) ValidateGuardianLinks(snapshot);
        if (touched.Contains("academicHistory")) ValidateAcademicHistory(snapshot);
        if (touched.Contains("users")) ValidateUsers(snapshot);
    }

    // Only NativeSyncService's successful deterministic historical replay may
    // call this entry. An archived pupil remains inactive; its existing identity
    // is still a valid reference for old results and verified family links.
    internal static void ValidateHistorical452(JsonNode snapshot,IEnumerable<string> touchedRoots,JsonNode before)
    {
        var touched=new HashSet<string>(touchedRoots,StringComparer.OrdinalIgnoreCase);
        if(touched.Contains("financialYears")||touched.Contains("years"))ValidateYears(snapshot);
        if(touched.Overlaps(new[]{"classSubjects","classes","subjects"}))ValidateClassSubjects(snapshot,before,null);
        if(touched.Overlaps(new[]{"studentGuardians292","guardians","students"}))ValidateGuardianLinks(snapshot,true);
        if(touched.Contains("academicHistory"))ValidateAcademicHistory(snapshot,true);
        if(touched.Contains("users"))ValidateUsers(snapshot);
    }

    internal static void ValidateYearClose(JsonNode snapshot, string oldYearId, string newYearId, string closingBatchId)
    {
        if (string.IsNullOrWhiteSpace(oldYearId) || string.IsNullOrWhiteSpace(newYearId) || string.Equals(oldYearId, newYearId, StringComparison.Ordinal))
            throw new ApiProblemException(400, "YEAR_CLOSE_YEARS_INVALID", "سنة المصدر والسنة الجديدة في الإقفال غير صالحتين.");

        var years = Rows(snapshot, "years").Where(Present).ToDictionary(Id, StringComparer.Ordinal);
        if (!years.TryGetValue(oldYearId, out var oldYear)) throw new ApiProblemException(409, "YEAR_CLOSE_OLD_YEAR_MISSING", "سنة المصدر غير موجودة بعد تطبيق الإقفال.");
        if (!years.TryGetValue(newYearId, out var newYear)) throw new ApiProblemException(409, "YEAR_CLOSE_NEW_YEAR_MISSING", "السنة الجديدة غير موجودة بعد تطبيق الإقفال.");

        var settings = Obj(snapshot, "settings");
        var activeYearId = Text(settings?["academicYearId"]);
        if (!string.Equals(activeYearId, newYearId, StringComparison.Ordinal))
            throw new ApiProblemException(409, "YEAR_CLOSE_NEW_YEAR_NOT_ACTIVE", "يجب أن يفعّل الإقفال السنة الجديدة داخل نفس العملية.");

        if (Bool(oldYear["active"]) || !IsClosedStatus(Text(oldYear["status"])))
            throw new ApiProblemException(409, "YEAR_CLOSE_OLD_YEAR_NOT_CLOSED", "السنة القديمة لم تنتقل إلى حالة مقفلة بصورة صحيحة.");
        if (!Bool(newYear["active"]) || !string.Equals(Text(newYear["status"]), "active", StringComparison.OrdinalIgnoreCase))
            throw new ApiProblemException(409, "YEAR_CLOSE_NEW_YEAR_NOT_ACTIVE", "السنة الجديدة يجب أن تكون السنة النشطة بعد الإقفال.");

        var closedIds = settings?["closedYearIds"] as JsonArray;
        var registeredClosed = closedIds?.Any(x => string.Equals(Text(x), oldYearId, StringComparison.Ordinal)) == true;
        var closingRows = Rows(snapshot, "v12", "yearClosings");
        var closing = closingRows.FirstOrDefault(x =>
            string.Equals(Text(x["closingBatchId"]), closingBatchId, StringComparison.Ordinal) &&
            string.Equals(Text(x["fromYearId"]), oldYearId, StringComparison.Ordinal) &&
            string.Equals(Text(x["toYearId"]), newYearId, StringComparison.Ordinal) &&
            string.Equals(Text(x["status"]), "posted", StringComparison.OrdinalIgnoreCase));
        if (!registeredClosed || closing is null)
            throw new ApiProblemException(409, "YEAR_CLOSE_BATCH_MISMATCH", "قيد الإقفال أو سجل السنة المقفلة لا يطابق حزمة الإقفال.");

        ValidateYears(snapshot);
    }

    private static void ValidateYears(JsonNode snapshot)
    {
        ValidatePeriodCollection(Rows(snapshot, "financialYears"), "السنة المالية", "FINANCIAL_YEAR_INVALID", "FINANCIAL_YEAR_OVERLAP");
        ValidatePeriodCollection(Rows(snapshot, "years"), "السنة الدراسية", "ACADEMIC_YEAR_INVALID", "ACADEMIC_YEAR_OVERLAP");

        var financial = Rows(snapshot, "financialYears").Where(Present).ToDictionary(Id, StringComparer.Ordinal);
        foreach (var year in Rows(snapshot, "years").Where(Present))
        {
            var financialId = FirstText(year, "financialYearId", "fiscalYearId");
            if (string.IsNullOrWhiteSpace(financialId)) continue;
            if (!financial.TryGetValue(financialId, out var linked))
                throw new ApiProblemException(409, "ACADEMIC_FINANCIAL_YEAR_MISSING", "السنة الدراسية مرتبطة بسنة مالية غير موجودة.");
            var start = Text(year["start"]); var end = Text(year["end"]);
            var fStart = Text(linked["start"]); var fEnd = Text(linked["end"]);
            if (!string.IsNullOrWhiteSpace(start) && !string.IsNullOrWhiteSpace(end) &&
                (string.CompareOrdinal(start, fStart) < 0 || string.CompareOrdinal(end, fEnd) > 0))
                throw new ApiProblemException(409, "ACADEMIC_YEAR_OUTSIDE_FINANCIAL", "يجب أن تقع السنة الدراسية داخل السنة المالية المرتبطة.");
        }
    }

    private static void ValidatePeriodCollection(IEnumerable<JsonObject> rows, string label, string invalidCode, string overlapCode)
    {
        var active = rows.Where(Present).ToArray();
        foreach (var row in active)
        {
            var id = Id(row); var start = Text(row["start"]); var end = Text(row["end"]);
            if (string.IsNullOrWhiteSpace(id) || !Date(start, out _) || !Date(end, out _) || string.CompareOrdinal(start, end) >= 0)
                throw new ApiProblemException(409, invalidCode, $"بيانات {label} غير مكتملة أو تواريخها غير صالحة.");
        }
        for (var i = 0; i < active.Length; i++)
            for (var j = i + 1; j < active.Length; j++)
            {
                var aStart = Text(active[i]["start"]); var aEnd = Text(active[i]["end"]);
                var bStart = Text(active[j]["start"]); var bEnd = Text(active[j]["end"]);
                if (string.CompareOrdinal(aStart, bEnd) <= 0 && string.CompareOrdinal(aEnd, bStart) >= 0)
                    throw new ApiProblemException(409, overlapCode, $"لا يمكن تداخل مدد {label}.");
            }
    }

    private static void ValidateClassSubjects(JsonNode snapshot, JsonNode? before449, IEnumerable<string>? archivedClasses350)
    {
        var classes = Rows(snapshot, "classes").Where(Active).ToDictionary(Id, StringComparer.Ordinal);
        var subjects = Rows(snapshot, "subjects").Where(Active).ToDictionary(Id, StringComparer.Ordinal);
        var archived449 = new HashSet<string>(archivedClasses350 ?? [],StringComparer.Ordinal);
        // Historical assignments stay attached to their original definition.
        // Only the trusted archive replay may change that definition now; later
        // writes can retain an already archived class and assignment unchanged.
        var priorClasses449 = before449 is null ? [] : Rows(before449,"classes").GroupBy(Id,StringComparer.Ordinal).Where(g=>g.Count()==1).ToDictionary(g=>g.Key,g=>g.Single(),StringComparer.Ordinal);
        var priorAssignments449 = before449 is null ? [] : Rows(before449,"classSubjects").GroupBy(Id,StringComparer.Ordinal).Where(g=>g.Count()==1).ToDictionary(g=>g.Key,g=>g.Single(),StringComparer.Ordinal);
        var retainedClasses449 = Rows(snapshot,"classes").GroupBy(Id,StringComparer.Ordinal).Where(g=>g.Count()==1).ToDictionary(g=>g.Key,g=>g.Single(),StringComparer.Ordinal);
        var seen = new HashSet<string>(StringComparer.Ordinal);
        foreach (var row in Rows(snapshot, "classSubjects").Where(Active))
        {
            var classId = Text(row["classId"]); var subjectId = Text(row["subjectId"]);
            classes.TryGetValue(classId,out var klass);
            if(klass is null && priorAssignments449.TryGetValue(Id(row),out var priorAssignment449) && JsonNode.DeepEquals(priorAssignment449,row)
                && priorClasses449.TryGetValue(classId,out var priorClass449) && retainedClasses449.TryGetValue(classId,out var retainedClass449)
                && (archived449.Contains(classId) && Active(priorClass449) && !Active(retainedClass449)
                    && FirstText(priorClass449,"yearId","academicYearId")==FirstText(retainedClass449,"yearId","academicYearId") && Text(priorClass449["branchId"])==Text(retainedClass449["branchId"])
                    || !Active(priorClass449) && JsonNode.DeepEquals(priorClass449,retainedClass449))) klass=retainedClass449;
            if (klass is null || !subjects.ContainsKey(subjectId))
                throw new ApiProblemException(409, "CLASS_SUBJECT_REFERENCE_INVALID", "توزيع المادة مرتبط بشعبة أو مادة غير موجودة.");
            var year = FirstText(row, "yearId", "academicYearId");
            if (string.IsNullOrWhiteSpace(year)) year = FirstText(klass, "yearId", "academicYearId");
            var branch = Text(row["branchId"]); var classBranch = Text(klass["branchId"]);
            if (!string.IsNullOrWhiteSpace(Text(klass["gradeLevelId"])) &&
                (!string.Equals(year, FirstText(klass, "yearId", "academicYearId"), StringComparison.Ordinal) || !string.Equals(branch, classBranch, StringComparison.Ordinal)))
                throw new ApiProblemException(409, "CLASS_SUBJECT_YEAR_BRANCH_MISMATCH", "توزيع المادة لا يطابق سنة وفرع الشعبة.");
            if (row.ContainsKey("weeklyPeriods") && (!Number(row["weeklyPeriods"], out var periods) || periods != Math.Truncate(periods) || periods < 1 || periods > 60))
                throw new ApiProblemException(409, "CLASS_SUBJECT_PERIODS_INVALID", "عدد الحصص الأسبوعية غير صالح.");
            var key = year + "|" + classId + "|" + subjectId;
            if (!seen.Add(key)) throw new ApiProblemException(409, "CLASS_SUBJECT_DUPLICATE", "المادة موزعة أكثر من مرة على الشعبة في السنة نفسها.");
        }
    }


    private static void ValidateUsers(JsonNode snapshot)
    {
        var ids = new HashSet<string>(StringComparer.Ordinal);
        var usernames = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        foreach (var row in Rows(snapshot, "users").Where(Present))
        {
            var id = Id(row);
            var username = Text(row["username"]);
            if (string.IsNullOrWhiteSpace(username))
                throw new ApiProblemException(409, "ACCOUNT_USERNAME_REQUIRED", "يوجد حساب مستخدم بدون اسم مستخدم.");
            if (!string.IsNullOrWhiteSpace(id) && !ids.Add(id))
                throw new ApiProblemException(409, "ACCOUNT_ID_DUPLICATE", "معرف حساب المستخدم مكرر داخل المدرسة.");
            if (!usernames.Add(username))
                throw new ApiProblemException(409, "ACCOUNT_USERNAME_DUPLICATE", "اسم المستخدم مكرر داخل المدرسة: " + username);
        }
    }

    private static void ValidateGuardianLinks(JsonNode snapshot,bool historical452=false)
    {
        var students = Rows(snapshot, "students").Where(row=>historical452?HistoricalReference452(row):Active(row)).Select(Id).Where(x => x.Length > 0).ToHashSet(StringComparer.Ordinal);
        var guardians = Rows(snapshot, "guardians").Where(row=>Active(row)&&(!historical452||HistoricalReference452(row))).Select(Id).Where(x => x.Length > 0).ToHashSet(StringComparer.Ordinal);
        var links = new HashSet<string>(StringComparer.Ordinal); var primary = new HashSet<string>(StringComparer.Ordinal);
        foreach (var row in Rows(snapshot, "studentGuardians292").Where(Active))
        {
            var studentId = Text(row["studentId"]); var guardianId = Text(row["guardianId"]);
            if (string.IsNullOrWhiteSpace(Id(row)) || string.IsNullOrWhiteSpace(studentId) || string.IsNullOrWhiteSpace(guardianId) ||
                ((historical452||students.Count > 0) && !students.Contains(studentId)) || ((historical452||guardians.Count > 0) && !guardians.Contains(guardianId)))
                throw new ApiProblemException(409, "GUARDIAN_LINK_INVALID", "رابط الطالب وولي الأمر يشير إلى سجل غير موجود.");
            if (!links.Add(studentId + "|" + guardianId))
                throw new ApiProblemException(409, "GUARDIAN_LINK_DUPLICATE", "تكرر ربط ولي الأمر بالطالب.");
            if (Bool(row["isPrimary"]) && !primary.Add(studentId))
                throw new ApiProblemException(409, "GUARDIAN_PRIMARY_DUPLICATE", "يوجد أكثر من ولي أمر رئيسي للطالب نفسه.");
        }
    }

    private static void ValidateAcademicHistory(JsonNode snapshot,bool historical452=false)
    {
        var subjects = Rows(snapshot, "subjects").Where(Active).ToDictionary(Id, StringComparer.Ordinal);
        var students = Rows(snapshot, "students").Where(row=>historical452?HistoricalReference452(row):Active(row)).Select(Id).Where(x => x.Length > 0).ToHashSet(StringComparer.Ordinal);
        var years = Rows(snapshot, "years").Where(Present).Select(Id).Where(x => x.Length > 0).ToHashSet(StringComparer.Ordinal);
        var classes = Rows(snapshot, "classes").Where(Active).Select(Id).Where(x => x.Length > 0).ToHashSet(StringComparer.Ordinal);
        var rowIds = new HashSet<string>(StringComparer.Ordinal); var keys = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        foreach (var row in Rows(snapshot, "academicHistory"))
        {
            var id = Id(row); if (string.IsNullOrWhiteSpace(id) || !rowIds.Add(id)) throw new ApiProblemException(409, "HISTORY_ID_INVALID", "معرف السجل الأكاديمي مفقود أو مكرر.");
            var studentId = Text(row["studentId"]); if (string.IsNullOrWhiteSpace(studentId) || ((historical452||students.Count > 0) && !students.Contains(studentId))) throw new ApiProblemException(409, "HISTORY_STUDENT_INVALID", "السجل الأكاديمي مرتبط بطالب غير موجود.");
            var yearId = Text(row["yearId"]); var yearName = FirstText(row, "yearName", "academicYear");
            if (string.IsNullOrWhiteSpace(yearId) && string.IsNullOrWhiteSpace(yearName)) throw new ApiProblemException(409, "HISTORY_YEAR_REQUIRED", "السنة الدراسية مطلوبة في السجل الأكاديمي.");
            if (!string.IsNullOrWhiteSpace(yearId) && years.Count > 0 && !years.Contains(yearId) && string.IsNullOrWhiteSpace(yearName)) throw new ApiProblemException(409, "HISTORY_YEAR_INVALID", "السجل الأكاديمي مرتبط بسنة غير موجودة ولا يحمل اسم السنة المحفوظ.");
            var classId = Text(row["classId"]); var className = FirstText(row, "className", "gradeName");
            if (string.IsNullOrWhiteSpace(classId) && string.IsNullOrWhiteSpace(className)) throw new ApiProblemException(409, "HISTORY_CLASS_REQUIRED", "الصف أو الشعبة مطلوب في السجل الأكاديمي.");
            if (!string.IsNullOrWhiteSpace(classId) && classes.Count > 0 && !classes.Contains(classId) && string.IsNullOrWhiteSpace(className)) throw new ApiProblemException(409, "HISTORY_CLASS_INVALID", "السجل الأكاديمي مرتبط بصف غير موجود ولا يحمل اسم الصف المحفوظ.");

            if (row["subjects"] is JsonArray nested && nested.Count > 0)
            {
                foreach (var node in nested.OfType<JsonObject>()) ValidateHistorySubject(row, node, subjects, keys);
            }
            else ValidateHistorySubject(row, row, subjects, keys);
        }
    }

    private static void ValidateHistorySubject(JsonObject row, JsonObject subject, IReadOnlyDictionary<string, JsonObject> subjects, HashSet<string> keys)
    {
        var subjectId = FirstText(subject, "subjectId"); if (string.IsNullOrWhiteSpace(subjectId)) subjectId = FirstText(row, "subjectId");
        var subjectName = FirstText(subject, "subjectName", "name"); if (string.IsNullOrWhiteSpace(subjectName)) subjectName = FirstText(row, "subjectName");
        if (string.IsNullOrWhiteSpace(subjectId) && string.IsNullOrWhiteSpace(subjectName))
            throw new ApiProblemException(409, "HISTORY_SUBJECT_REQUIRED", "كل نتيجة تاريخية يجب أن ترتبط بمادة.");
        if (!string.IsNullOrWhiteSpace(subjectId) && subjects.Count > 0 && !subjects.ContainsKey(subjectId) && string.IsNullOrWhiteSpace(subjectName))
            throw new ApiProblemException(409, "HISTORY_SUBJECT_INVALID", "السجل الأكاديمي مرتبط بمادة غير موجودة ولا يحمل اسم المادة المحفوظ.");
        var key = string.Join('|', Text(row["studentId"]), FirstText(row, "yearId", "yearName", "academicYear"), FirstText(row, "classId", "className", "gradeName"), string.IsNullOrWhiteSpace(subjectId) ? subjectName.Trim().ToLowerInvariant() : subjectId, FirstText(subject, "term", "termName"));
        if (!keys.Add(key)) throw new ApiProblemException(409, "HISTORY_RESULT_DUPLICATE", "توجد نتيجة مكررة لنفس الطالب والسنة والصف والمادة والفصل.");
    }

    private static IEnumerable<JsonObject> Rows(JsonNode snapshot, params string[] path)
    {
        JsonNode? node = snapshot;
        foreach (var part in path) node = node?[part];
        return node is JsonArray array ? array.OfType<JsonObject>() : Enumerable.Empty<JsonObject>();
    }
    private static JsonObject? Obj(JsonNode snapshot, params string[] path)
    {
        JsonNode? node = snapshot; foreach (var part in path) node = node?[part]; return node as JsonObject;
    }
    private static string Id(JsonObject row) => Text(row["id"]);
    private static string Text(JsonNode? node) => node?.ToString().Trim() ?? "";
    private static string FirstText(JsonObject row, params string[] names) { foreach (var name in names) { var value = Text(row[name]); if (value.Length > 0) return value; } return ""; }
    private static bool Active(JsonObject row) => !BoolFalse(row["active"]) && Present(row) && !string.Equals(Text(row["status"]), "archived", StringComparison.OrdinalIgnoreCase);
    private static bool HistoricalReference452(JsonObject row) => Present(row)&&!Bool(row["deleted"])&&!Bool(row["cancelled"])&&string.IsNullOrWhiteSpace(Text(row["cancelledAt"]));
    private static bool Present(JsonObject row) => string.IsNullOrWhiteSpace(Text(row["deletedAt"])) && !new[] { "deleted", "cancelled", "canceled" }.Contains(Text(row["status"]), StringComparer.OrdinalIgnoreCase);
    private static bool Bool(JsonNode? node) => bool.TryParse(Text(node), out var value) && value;
    private static bool BoolFalse(JsonNode? node) => bool.TryParse(Text(node), out var value) && !value;
    private static bool Number(JsonNode? node, out double value) => double.TryParse(Text(node), NumberStyles.Any, CultureInfo.InvariantCulture, out value) && double.IsFinite(value);
    private static bool Date(string value, out DateOnly date) => DateOnly.TryParseExact(value, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out date);
    private static bool IsClosedStatus(string value) => new[] { "closed", "posted", "archived" }.Contains(value, StringComparer.OrdinalIgnoreCase);
}
