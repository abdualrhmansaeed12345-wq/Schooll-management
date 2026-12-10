using System.Text.Json.Nodes;
using SchoolManagement.SyncApi.Infrastructure;

namespace SchoolManagement.SyncApi.Services;

internal sealed partial class NativeSyncService
{
    private static void ValidateGradeStudentReferences442(JsonObject before, JsonObject after, JsonArray changes)
    {
        var tables = changes.OfType<JsonObject>().Select(c => c["path"] is JsonArray { Count: > 0 } path ? path[0]?.ToString() : null)
            .Where(table => table is "grades" or "monthlyAssessments").Distinct(StringComparer.Ordinal).ToArray();
        if (tables.Length == 0) return;
        // The validation scope already contains the school's compact permanent
        // pupil index. The after image also includes any pupil created in this
        // same atomic operation; no additional SQL or grade-history read occurs.
        var students = (after["students"] as JsonArray ?? []).OfType<JsonObject>()
            .Select(row => row["id"]?.ToString() ?? "").Where(id => id.Length > 0).ToHashSet(StringComparer.Ordinal);
        foreach (var table in tables)
        {
            var previous = new Dictionary<string, JsonObject>(StringComparer.Ordinal);
            foreach (var row in (before[table!] as JsonArray ?? []).OfType<JsonObject>()) previous.TryAdd(row["id"]?.ToString() ?? "", row);
            foreach (var row in (after[table!] as JsonArray ?? []).OfType<JsonObject>())
            {
                var student = row["studentId"]?.ToString() ?? "";
                // Preserve old incomplete history when its reference did not
                // change. Deletions have no after row and require no new FK.
                if (previous.TryGetValue(row["id"]?.ToString() ?? "", out var old) && student == (old["studentId"]?.ToString() ?? "")) continue;
                if (student.Length == 0 || !students.Contains(student))
                    throw new ApiProblemException(409, "INVALID_STUDENT_REFERENCE", "سجل الدرجة الجديد أو تغيير ارتباطه يحتاج طالبًا موجودًا في المدرسة؛ لم تُعتمد العملية.");
            }
        }
    }
}
