using System.Text;
using System.Text.Json.Nodes;

namespace SchoolManagement.SyncApi.Infrastructure;

internal sealed partial class SchoolDocumentStore
{
    // Read-only optimization, chosen by the trusted office permission plan.
    // It never changes records, the normal reader, or write-scope state.
    // Accounts allowed private student fields retain the original full read.
    internal async Task<JsonObject> ReadOfficeProjection454Async(
        Func<string[], bool> include, bool omitStudentPhotos, CancellationToken ct)
    {
        ResetYearMedia453();
        if (!omitStudentPhotos) return await ReadAsync(include, ct);
        var keys = _collections.Where(key => include(Path(key))).ToArray();
        var students = Key(["students"]);
        if (!keys.Contains(students, StringComparer.Ordinal)) return await ReadAsync(include, ct);

        const long maximum = 64L * 1024 * 1024;
        static void RequireBudget(long bytes)
        {
            if (bytes > maximum)
                throw new ApiProblemException(413, "VALIDATION_SCOPE_TOO_LARGE",
                    "بيانات عرض القسم تتجاوز ميزانية القراءة؛ بقيت البيانات الأصلية والعمليات المحفوظة دون تغيير.");
        }
        // Unknown accounting is not permission to bypass the established
        // capacity guard. Only the selected, known representation is measured.
        await using (var unknown = Command("SELECT count(*) FROM school_collections WHERE school_id=@school AND collection_path=ANY(@paths) AND export_budget_bytes IS NULL"))
        {
            unknown.Parameters.AddWithValue("paths", keys);
            if ((long)(await unknown.ExecuteScalarAsync(ct))! > 0) RequireBudget(maximum + 1);
        }

        // Fixed names only. Every non-photo field (including unknown custom
        // fields and branch/year/owner witnesses) retains its original JSON
        // value; all other selected collections remain complete.
        const string projection = "CASE WHEN collection_path=@students454 THEN payload - ARRAY['photo','photoData','photoUrl']::text[] ELSE payload END";
        void Parameters(Npgsql.NpgsqlCommand cmd)
        {
            cmd.Parameters.AddWithValue("paths", keys);
            cmd.Parameters.AddWithValue("students454", students);
        }
        var metadataBytes = Encoding.UTF8.GetByteCount(_metadata.ToJsonString()) + keys.Length * 64L;
        await using (var budget = Command("SELECT COALESCE(sum(octet_length((" + projection + ")::text)+2),0)::bigint FROM school_records WHERE school_id=@school AND collection_path=ANY(@paths)"))
        {
            Parameters(budget);
            RequireBudget(metadataBytes + (long)(await budget.ExecuteScalarAsync(ct))!);
        }

        var result = _metadata.DeepClone().AsObject();
        var arrays = keys.ToDictionary(key => key, _ => new JsonArray(), StringComparer.Ordinal);
        long readBytes = metadataBytes;
        await using (var read = Command("SELECT collection_path,(" + projection + ")::text FROM school_records WHERE school_id=@school AND collection_path=ANY(@paths) ORDER BY collection_path,position"))
        {
            Parameters(read);
            await using var reader = await read.ExecuteReaderAsync(ct);
            while (await reader.ReadAsync(ct))
            {
                var wire = reader.GetString(1);
                readBytes += Encoding.UTF8.GetByteCount(wire) + 2;
                RequireBudget(readBytes);
                arrays[reader.GetString(0)].Add(JsonNode.Parse(wire));
            }
        }
        foreach (var key in keys) Set(result, Path(key), arrays[key]);
        // JSON serialization may escape more bytes than PostgreSQL's text.
        // Keep the effective materialized scope within the same 64 MiB bound.
        RequireBudget(Encoding.UTF8.GetByteCount(result.ToJsonString()));
        return result;
    }
}
