using System.Text.Json.Nodes;

namespace SchoolManagement.SyncApi.Infrastructure;

internal sealed partial class NativeRules
{
    // A pupil count alone does not bound the work: one pupil can have dozens
    // of subjects. Keep each pupil's full context and all wildcard witnesses,
    // but start with at most 256 changed cycles per evaluator where possible.
    // Existing memory/statement/time limits still reject a single oversized
    // pupil; bounded retries never persist or approve a partial transaction.
    private static int GradePartitionWidth484(IEnumerable<(JsonObject Change,string Student)> partition)
    {
        var widest=partition.Where(row=>row.Change["path"]?[0]?.ToString()=="v12" &&
            row.Change["path"]?[1]?.ToString()=="gradeSubmissions")
            .GroupBy(row=>row.Student,StringComparer.Ordinal)
            .Select(group=>group.Select(row=>row.Change["path"]?[2]?["id"]?.ToString()??"")
                .Distinct(StringComparer.Ordinal).Count())
            .DefaultIfEmpty(1).Max();
        return Math.Clamp(256/Math.Max(1,widest),1,32);
    }
}
