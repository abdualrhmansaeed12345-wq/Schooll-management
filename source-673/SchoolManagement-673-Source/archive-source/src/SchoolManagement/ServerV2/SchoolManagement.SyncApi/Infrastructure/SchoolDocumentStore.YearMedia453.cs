using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;

namespace SchoolManagement.SyncApi.Infrastructure;

internal sealed partial class SchoolDocumentStore
{
    // This state belongs to one opened transaction store. It never enters a
    // school document, operation payload, receipt, or account projection.
    internal bool YearMediaProjection453 { get; private set; }
    private long _yearMediaReadBytes453;
    private const long YearMediaMaximum453 = 64L * 1024 * 1024;
    private static readonly HashSet<string> YearStudentLeaves453 = new(StringComparer.Ordinal)
    {
        "classId", "status", "transferOutSchool", "transferOutDate", "stopReason",
        "stopDate", "notCopiedToYearId", "notCopiedAt"
    };

    internal void ResetYearMedia453()
    {
        YearMediaProjection453 = false;
        _yearMediaReadBytes453 = 0;
    }

    private static bool YearMediaEligible453(JsonArray changes)
    {
        foreach (var node in changes)
        {
            if (node is not JsonObject change || change["path"] is not JsonArray { Count: > 0 } path
                || path[0] is not JsonValue rootValue || !rootValue.TryGetValue<string>(out var root)) return false;
            if (root == "studentAttachments292") return false;
            if (root != "students") continue;
            // A parent replacement can carry an omitted field even when its
            // apparent purpose is a class/status change. Keep its old full
            // validation path and exact wire preconditions instead.
            if (path.Count != 3 || path[1] is not JsonObject { Count: 1 } selector
                || selector["id"] is not JsonValue id || id.GetValueKind() is not (JsonValueKind.String or JsonValueKind.Number)
                || id.ToString().Length is < 1 or > 200
                || path[2] is not JsonValue field || !field.TryGetValue<string>(out var name)
                || !YearStudentLeaves453.Contains(name)
                || change["before"] is JsonObject or JsonArray || change["after"] is JsonObject or JsonArray) return false;
        }
        return true;
    }

    internal void AssertYearMediaCommit453(JsonArray changes)
    {
        if (YearMediaProjection453 && !YearMediaEligible453(changes))
            throw new ApiProblemException(409, "YEAR_MEDIA_SCOPE_WRITE_REJECTED", "نطاق تحقق السنة لا يغيّر صور الطلاب أو مرفقاتهم أو يستبدل سجلاتهم كاملةً؛ بقي الأصل محفوظًا.");
    }

    // SQL fragments below contain fixed identifiers only. A data URI is an
    // immutable binary body for this scope; every other field/value is retained.
    // Match the native blob classifier without decoding or changing its bytes.
    private static string DataUri453(string value) =>
        "jsonb_typeof(" + value + ")='string' AND left(" + value + "#>>'{}',5)='data:' AND strpos(" + value + "#>>'{}',';base64,')>0";

    private static string AttachmentRow453(string value) =>
        "CASE WHEN jsonb_typeof(" + value + ")='object' THEN (" + value +
        " - ARRAY(SELECT media453.key FROM jsonb_each(" + value + ") media453 WHERE media453.key IN ('data','dataUrl') AND " +
        DataUri453("media453.value") + ")) ELSE " + value + " END";

    private static string AttachmentContainer453(string value) =>
        "CASE jsonb_typeof(" + value + ") WHEN 'array' THEN " +
        "(SELECT COALESCE(jsonb_agg(" + AttachmentRow453("document453.value") + " ORDER BY document453.ordinality),'[]'::jsonb) " +
        "FROM jsonb_array_elements(" + value + ") WITH ORDINALITY document453(value,ordinality)) " +
        "WHEN 'object' THEN (SELECT COALESCE(jsonb_object_agg(document453.key," + AttachmentRow453("document453.value") + "),'{}'::jsonb) " +
        "FROM jsonb_each(" + value + ") document453) ELSE " + value + " END";

    private static string YearMediaSql453() =>
        "CASE collection_path WHEN @students453 THEN " +
        "(SELECT COALESCE(jsonb_object_agg(student453.key,CASE WHEN student453.key IN ('documents','attachments') THEN " +
        AttachmentContainer453("student453.value") + " ELSE student453.value END),'{}'::jsonb) FROM jsonb_each(payload) student453 " +
        "WHERE NOT (student453.key IN ('photo','photoData') AND " + DataUri453("student453.value") + ")) " +
        "WHEN @attachments453 THEN " + AttachmentRow453("payload") + " ELSE payload END";

    private static void RequireYearMediaBudget453(long bytes)
    {
        if (bytes > YearMediaMaximum453)
            throw new ApiProblemException(413, "VALIDATION_SCOPE_TOO_LARGE", "نطاق التحقق يحتاج ترحيل حارسه إلى استعلامات سجلات قبل هذه العملية؛ لم تُعتمد تغييرات ناقصة أو يُحمّل الأرشيف كاملًا.");
    }

    private async Task<JsonObject> ReadYearMedia453Async(Func<string[], bool> include, CancellationToken ct)
    {
        var keys = _collections.Where(key => include(Path(key))).ToArray();
        // Preserve unknown-budget rejection. Projection never waives the bound;
        // PostgreSQL measures the selected representation before materialization.
        await using (var unknown = Command("SELECT count(*) FROM school_collections WHERE school_id=@school AND collection_path=ANY(@paths) AND export_budget_bytes IS NULL"))
        {
            unknown.Parameters.AddWithValue("paths", keys);
            if ((long)(await unknown.ExecuteScalarAsync(ct))! > 0) RequireYearMediaBudget453(YearMediaMaximum453 + 1);
        }
        var expression = YearMediaSql453();
        var metadataBytes = Encoding.UTF8.GetByteCount(_metadata.ToJsonString()) + keys.Length * 64L;
        void AddPaths(Npgsql.NpgsqlCommand cmd)
        {
            cmd.Parameters.AddWithValue("paths", keys);
            cmd.Parameters.AddWithValue("students453", Key(["students"]));
            cmd.Parameters.AddWithValue("attachments453", Key(["studentAttachments292"]));
        }
        await using (var budget = Command("SELECT COALESCE(sum(octet_length((" + expression + ")::text)+2),0)::bigint FROM school_records WHERE school_id=@school AND collection_path=ANY(@paths)"))
        {
            AddPaths(budget);
            var bytes = (long)(await budget.ExecuteScalarAsync(ct))!;
            RequireYearMediaBudget453(metadataBytes + bytes);
        }
        var result = (JsonObject)_metadata.DeepClone();
        var arrays = keys.ToDictionary(key => key, _ => new JsonArray(), StringComparer.Ordinal);
        long readBytes = metadataBytes;
        await using (var read = Command("SELECT collection_path,(" + expression + ")::text FROM school_records WHERE school_id=@school AND collection_path=ANY(@paths) ORDER BY collection_path,position"))
        {
            AddPaths(read);
            await using var reader = await read.ExecuteReaderAsync(ct);
            while (await reader.ReadAsync(ct))
            {
                var wire = reader.GetString(1);
                readBytes += Encoding.UTF8.GetByteCount(wire) + 2;
                RequireYearMediaBudget453(readBytes);
                arrays[reader.GetString(0)].Add(JsonNode.Parse(wire));
            }
        }
        foreach (var key in keys) Set(result, Path(key), arrays[key]);
        _yearMediaReadBytes453 = readBytes;
        YearMediaProjection453 = true;
        return result;
    }
}
