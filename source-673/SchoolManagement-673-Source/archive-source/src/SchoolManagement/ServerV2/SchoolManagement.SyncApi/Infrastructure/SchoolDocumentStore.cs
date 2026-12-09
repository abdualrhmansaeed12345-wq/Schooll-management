using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using Npgsql;
using NpgsqlTypes;

namespace SchoolManagement.SyncApi.Infrastructure;

// One historical record per row. Metadata retains non-keyed arrays unchanged.
// A school row lock serializes writes; receipts and records share its transaction.
internal sealed partial class SchoolDocumentStore
{
    private readonly NpgsqlConnection _db;
    private readonly NpgsqlTransaction _tx;
    private readonly string _school;
    private readonly HashSet<string> _collections;
    private readonly JsonObject _metadata;
    private bool _metadataDirty;
    private const int MaxRecordBytes = 16 * 1024 * 1024;
    private const int MaxMetadataBytes = 4 * 1024 * 1024;

    private SchoolDocumentStore(NpgsqlConnection db, NpgsqlTransaction tx, string school, JsonObject metadata, HashSet<string> collections)
    { _db = db; _tx = tx; _school = school; _metadata = metadata; _collections = collections; }

    internal static string Key(IEnumerable<string> path) => JsonSerializer.Serialize(path);
    internal JsonObject IdentityMetadata424() => _metadata.DeepClone().AsObject();
    internal static string[] Path(string key) => JsonSerializer.Deserialize<string[]>(key) ?? throw new InvalidDataException("Collection path is invalid.");
    internal bool HasStoredPath361(string[] path)
    {
        if(_collections.Contains(Key(path)))return true;
        var parent=At(_metadata,path.Take(path.Length-1).ToArray()) as JsonObject;
        return parent is not null&&parent.ContainsKey(path[^1]);
    }
    private NpgsqlCommand Command(string sql)
    {
        var cmd = _db.CreateCommand(); cmd.Transaction = _tx; cmd.CommandText = sql;
        cmd.Parameters.AddWithValue("school", _school); return cmd;
    }
    internal static async Task<string> LegacySnapshotAsync(NpgsqlConnection db, NpgsqlTransaction tx, string school, CancellationToken ct)
    {
        await using var cmd = db.CreateCommand(); cmd.Transaction = tx;
        cmd.CommandText = "SELECT snapshot::text FROM schools WHERE id=@school"; cmd.Parameters.AddWithValue("school", school);
        return (string?)await cmd.ExecuteScalarAsync(ct) ?? throw new ApiProblemException(404, "SCHOOL_NOT_FOUND", "مساحة المدرسة غير موجودة.");
    }
    internal static async Task<SchoolDocumentStore> OpenAsync(NpgsqlConnection db, NpgsqlTransaction tx, string school, CancellationToken ct)
    {
        JsonObject metadata;
        var collections = new HashSet<string>(StringComparer.Ordinal);
        // Metadata and collection identities share the caller's transaction and one network round trip.
        await using (var cmd = db.CreateCommand())
        {
            cmd.Transaction = tx;
            cmd.CommandText = "SELECT d.metadata::text, ARRAY(SELECT c.collection_path FROM school_collections c WHERE c.school_id=d.school_id) FROM school_documents d WHERE d.school_id=@school";
            cmd.Parameters.AddWithValue("school", school);
            await using var reader = await cmd.ExecuteReaderAsync(ct);
            if (!await reader.ReadAsync(ct)) throw new ApiProblemException(409, "ROW_STORAGE_MISSING", "بيانات ترحيل المدرسة غير موجودة.");
            metadata = JsonNode.Parse(reader.GetString(0)) as JsonObject ?? throw new InvalidDataException("Stored document metadata is invalid.");
            foreach (var key in reader.GetFieldValue<string[]>(1)) collections.Add(key);
        }
        return new(db, tx, school, metadata, collections);
    }
    internal static async Task<SchoolDocumentStore> InitializeAsync(NpgsqlConnection db, NpgsqlTransaction tx, string school, JsonObject source, long revision, CancellationToken ct, RecoveryRows726? spooled = null)
    {
        var store = new SchoolDocumentStore(db, tx, school, new JsonObject(), new(StringComparer.Ordinal));
        foreach (var field in source) store._metadata[field.Key] = await store.ImportNodeAsync(field.Value, [field.Key], ct, spooled);
        store.RequireMetadataBudget();
        await using (var cmd = store.Command("INSERT INTO school_documents(school_id,metadata,migrated_revision) VALUES(@school,@metadata::jsonb,@revision)"))
        {
            cmd.Parameters.AddWithValue("metadata", store._metadata.ToJsonString()); cmd.Parameters.AddWithValue("revision", revision); await cmd.ExecuteNonQueryAsync(ct);
        }
        await using (var cmd = store.Command("UPDATE schools SET document_storage_version=1 WHERE id=@school")) await cmd.ExecuteNonQueryAsync(ct);
        return store;
    }
    private static bool IsKeyed(JsonArray array)
    {
        var ids = new HashSet<string>(StringComparer.Ordinal);
        return array.All(x => x is JsonObject row && row["id"] is JsonValue id && (id.TryGetValue<string>(out _) || id.TryGetValue<JsonElement>(out var element) && element.ValueKind is JsonValueKind.String or JsonValueKind.Number || id.TryGetValue<long>(out _)) && ids.Add(id.ToString()));
    }
    private async Task<JsonNode?> ImportNodeAsync(JsonNode? node, string[] path, CancellationToken ct, RecoveryRows726? spooled = null)
    {
        if (node is JsonArray array && IsKeyed(array)) { await ImportCollectionAsync(path, array, ct, spooled); return new JsonArray(); }
        if (node is JsonObject obj)
        {
            var result = new JsonObject();
            foreach (var field in obj) result[field.Key] = await ImportNodeAsync(field.Value, [..path, field.Key], ct, spooled);
            return result;
        }
        return spooled is null ? node?.DeepClone() : spooled.Expand(node, MaxMetadataBytes);
    }
    private static string Text(JsonObject row, params string[] fields)
    { foreach (var name in fields) { var value = row[name]?.ToString() ?? ""; if (value.Length > 0) return value; } return ""; }
    private static string Payload(JsonObject row)
    {
        var json = row.ToJsonString();
        if (Encoding.UTF8.GetByteCount(json) > MaxRecordBytes) throw new ApiProblemException(413, "RECORD_TOO_LARGE", "حجم السجل يتجاوز 16 MiB. يجب فصل المرفقات قبل الترحيل.");
        return json;
    }
    private async Task ImportCollectionAsync(string[] path, JsonArray rows, CancellationToken ct, RecoveryRows726? spooled = null)
    {
        var key = Key(path);
        // An empty collection has no rows to copy. Persist its zero budget atomically;
        // do not create/drop an empty staging table over a remote connection.
        if (rows.Count == 0)
        {
            await using var empty = Command("INSERT INTO school_collections(school_id,collection_path,next_position,record_count,export_budget_bytes) VALUES(@school,@path,0,0,0)");
            empty.Parameters.AddWithValue("path", key); await empty.ExecuteNonQueryAsync(ct);
            _collections.Add(key); return;
        }
        await using (var cmd = Command("INSERT INTO school_collections(school_id,collection_path,next_position,record_count) VALUES(@school,@path,@count,@count)"))
        { cmd.Parameters.AddWithValue("path", key); cmd.Parameters.AddWithValue("count", (long)rows.Count); await cmd.ExecuteNonQueryAsync(ct); }
        long exportBytes = 0;
        await using (var copy = await SchoolBinaryImport.BeginAsync(_db, _tx, "COPY school_records(school_id,collection_path,position,entity_id,year_id,branch_id,student_id,class_id,document_date,payload,export_budget_bytes) FROM STDIN (FORMAT BINARY)", ct))
        {
            for (var i = 0; i < rows.Count; i++)
            {
                var row = (JsonObject)(spooled is null ? rows[i]! : spooled.Expand(rows[i])!);
                await copy.StartRowAsync(ct);
                await copy.WriteAsync(_school, NpgsqlDbType.Text, ct); await copy.WriteAsync(key, NpgsqlDbType.Text, ct); await copy.WriteAsync((long)i, NpgsqlDbType.Bigint, ct);
                await copy.WriteAsync(row["id"]!.ToString(), NpgsqlDbType.Text, ct);
                await copy.WriteAsync(Text(row, "yearId", "academicYearId"), NpgsqlDbType.Text, ct);
                await copy.WriteAsync(Text(row, "branchId"), NpgsqlDbType.Text, ct); await copy.WriteAsync(Text(row, "studentId"), NpgsqlDbType.Text, ct);
                await copy.WriteAsync(Text(row, "classId", "classroomId"), NpgsqlDbType.Text, ct);
                await copy.WriteAsync(Text(row, "date", "transactionDate", "createdAt"), NpgsqlDbType.Text, ct);
                var payload = Payload(row); var bytes = Encoding.UTF8.GetByteCount(payload); exportBytes += bytes;
                await copy.WriteAsync(payload, NpgsqlDbType.Jsonb, ct); await copy.WriteAsync((long)bytes, NpgsqlDbType.Bigint, ct);
            }
            await copy.CompleteAsync(ct);
        }
        await using (var budget = Command("UPDATE school_collections SET export_budget_bytes=@bytes WHERE school_id=@school AND collection_path=@path"))
        { budget.Parameters.AddWithValue("bytes", exportBytes); budget.Parameters.AddWithValue("path", key); await budget.ExecuteNonQueryAsync(ct); }
        _collections.Add(key);
    }
    private static JsonNode? At(JsonNode node, IReadOnlyList<string> path)
    { JsonNode? current = node; foreach (var part in path) { if (current is not JsonObject obj) return null; current = obj[part]; } return current; }
    private static void Set(JsonObject root, IReadOnlyList<string> path, JsonNode? value)
    {
        JsonObject parent = root;
        foreach (var part in path.Take(path.Count - 1)) parent = parent[part] as JsonObject ?? throw new InvalidDataException("Stored collection parent is missing.");
        parent[path[^1]] = value;
    }
    private async Task<JsonArray> ReadCollectionAsync(string key, CancellationToken ct)
    {
        var rows = new JsonArray(); await using var cmd = Command("SELECT payload::text FROM school_records WHERE school_id=@school AND collection_path=@path ORDER BY position");
        cmd.Parameters.AddWithValue("path", key); await using var reader = await cmd.ExecuteReaderAsync(ct);
        while (await reader.ReadAsync(ct)) rows.Add(JsonNode.Parse(reader.GetString(0)));
        return rows;
    }
    private async Task ReadCollectionsAsync(JsonObject result, string[] keys, CancellationToken ct)
    {
        if (keys.Length == 0) return;
        var arrays = keys.ToDictionary(key => key, _ => new JsonArray(), StringComparer.Ordinal);
        // Same school, same selected collections, same row order and transaction.
        // Callers retain their existing byte budgets before any record is read.
        await using (var cmd = Command("SELECT collection_path,payload::text FROM school_records WHERE school_id=@school AND collection_path=ANY(@paths) ORDER BY collection_path,position"))
        {
            cmd.Parameters.AddWithValue("paths", keys);
            await using var reader = await cmd.ExecuteReaderAsync(ct);
            while (await reader.ReadAsync(ct)) arrays[reader.GetString(0)].Add(JsonNode.Parse(reader.GetString(1)));
        }
        foreach (var key in keys) Set(result, Path(key), arrays[key]);
    }
    internal async Task<JsonObject> ReadAsync(Func<string[], bool>? include, CancellationToken ct)
    {
        ResetYearMedia453();
        if (include is not null)
        {
            var keys = _collections.Where(key => include(Path(key))).ToArray();
            await using var budget = Command("SELECT count(*) FILTER (WHERE export_budget_bytes IS NULL),COALESCE(sum(export_budget_bytes+record_count*2),0)::bigint FROM school_collections WHERE school_id=@school AND collection_path=ANY(@paths)");
            budget.Parameters.AddWithValue("paths", keys); await using var reader = await budget.ExecuteReaderAsync(ct); await reader.ReadAsync(ct);
            if (reader.GetInt64(0) > 0 || reader.GetInt64(1) > 64L * 1024 * 1024)
                throw new ApiProblemException(413, "VALIDATION_SCOPE_TOO_LARGE", "نطاق التحقق يحتاج ترحيل حارسه إلى استعلامات سجلات قبل هذه العملية؛ لم تُعتمد تغييرات ناقصة أو يُحمّل الأرشيف كاملًا.");
        }
        var result = (JsonObject)_metadata.DeepClone();
        await ReadCollectionsAsync(result, _collections.Where(key => include is null || include(Path(key))).ToArray(), ct);
        return result;
    }
    private static readonly string[] AcademicPaths431 = [Key(["grades"]),Key(["monthlyAssessments"]),Key(["v12","gradeSubmissions"])];
    internal async Task<JsonObject> ReadYearAcademicCohort431Async(string[] students,CancellationToken ct)
    {
        var result=new JsonObject{["grades"]=new JsonArray(),["monthlyAssessments"]=new JsonArray(),["v12"]=new JsonObject{["gradeSubmissions"]=new JsonArray()}};
        await using var cmd=Command("SELECT collection_path,payload::text FROM school_records WHERE school_id=@school AND collection_path=ANY(@paths) AND (student_id=ANY(@students) OR student_id='') ORDER BY collection_path,position");
        cmd.Parameters.AddWithValue("paths",AcademicPaths431);cmd.Parameters.AddWithValue("students",students);
        long bytes=0;await using var reader=await cmd.ExecuteReaderAsync(ct);
        while(await reader.ReadAsync(ct)) {
            var text=reader.GetString(1);bytes+=Encoding.UTF8.GetByteCount(text)+2;
            if(bytes>16L*1024*1024)throw new ApiProblemException(413,"YEAR_ACADEMIC_COHORT_TOO_LARGE","نتائج مجموعة الطلاب تتجاوز ميزانية التحقق المجزأ؛ لم يُقفل العام أو يُعدّل التاريخ.");
            ((JsonArray)At(result,Path(reader.GetString(0)))!).Add(JsonNode.Parse(text));
        }
        return result;
    }
    private async Task ReadYearAcademicIndex431Async(JsonObject result,JsonArray changes,CancellationToken ct)
    {
        // The wire can only stamp missing legacy year IDs. Every actual mark,
        // workflow decision and historical body stays in its original SQL row.
        var source=result["settings"]?["academicYearId"];
        foreach(var c in changes.OfType<JsonObject>()) {
            var p=c["path"]!.AsArray();var prefix=p[0]?.ToString()=="v12"?2:1;
            if(!AcademicPaths431.Contains(Key(p.Take(prefix).Select(n=>n!.ToString()))))continue;
            var emptyLegacyYear431=c["beforeExists"]?.ToString()=="false" || c["beforeExists"]?.ToString()=="true"&&c.ContainsKey("before")&&(c["before"] is null||c["before"] is JsonValue value&&value.TryGetValue<string>(out var text)&&text.Length==0);
            if(p.Count!=prefix+2||p[prefix] is not JsonObject id||id["id"] is null||p[^1]?.ToString()!="yearId"||!emptyLegacyYear431||c["afterExists"]?.ToString()!="true"||!JsonNode.DeepEquals(c["after"],source))
                throw new ApiProblemException(409,"YEAR_ACADEMIC_HISTORY_IMMUTABLE","دورة السنة لا تغيّر الدرجات أو قرارات اعتمادها أو هوياتها التاريخية.");
        }
        long bytes;
        if (YearMediaProjection453) bytes = _yearMediaReadBytes453;
        else await using(var budget=Command("SELECT COALESCE(sum(export_budget_bytes+record_count*2),0)::bigint FROM school_collections WHERE school_id=@school AND collection_path<>@ledger AND NOT(collection_path=ANY(@academic))")) {
            budget.Parameters.AddWithValue("ledger",Key(["v12","operationLedger"]));budget.Parameters.AddWithValue("academic",AcademicPaths431);bytes=(long)(await budget.ExecuteScalarAsync(ct))!;
        }
        foreach(var key in AcademicPaths431.Where(_collections.Contains))Set(result,Path(key),new JsonArray());
        const string sql="SELECT collection_path,(SELECT jsonb_object_agg(key,value) FROM jsonb_each(payload) WHERE key IN ('id','yearId','academicYearId','studentId'))::text FROM school_records WHERE school_id=@school AND collection_path=ANY(@paths) ORDER BY collection_path,position";
        await using var cmd=Command(sql);cmd.Parameters.AddWithValue("paths",AcademicPaths431);await using var reader=await cmd.ExecuteReaderAsync(ct);
        while(await reader.ReadAsync(ct)) {
            var text=reader.GetString(1);bytes+=Encoding.UTF8.GetByteCount(text)+2;
            if(bytes>64L*1024*1024)throw new ApiProblemException(413,"VALIDATION_SCOPE_TOO_LARGE","فهرس دورة السنة وتعريفاتها يتجاوز ميزانية التحقق؛ لم يُحذف تاريخ أو تُعتمد تغييرات ناقصة.");
            ((JsonArray)At(result,Path(reader.GetString(0)))!).Add(JsonNode.Parse(text));
        }
    }
    private static readonly string[] YearLedgerPath = ["v12", "operationLedger"];
    private static ApiProblemException YearAuditHistoryError() =>
        new(409, "YEAR_AUDIT_HISTORY_IMMUTABLE", "دورة السنة تضيف تدقيقها الجديد فقط؛ لا تعدل أو تستبدل سجل التدقيق التاريخي.");

    // Some historical clients encoded a ledger append as one array delta.
    // Compare its exact preimage with persisted history under the school lock,
    // then give the existing year replay only the new, keyed audit entries.
    // The original wire delta and receipt hash still belong to the client.
    internal async Task<JsonArray> NormalizeLegacyYearDeltasAsync(JsonArray changes, CancellationToken ct)
    {
        var normalized = await ExpandLegacyYearLedgerAppendsAsync(changes,ct);
        var results = normalized.OfType<JsonObject>().Where(c => c["path"]?[0]?.ToString() == "examResults").ToArray();
        // Old snapshots sometimes omitted an empty exams array when opening
        // the next year. Its presence is metadata, but any actual rows in it
        // must remain subject to the ordinary historical protections.
        if (results.Length == 1 && results[0] is { } empty &&
            empty["path"] is JsonArray {Count:1} && empty["beforeExists"]?.ToString() == "true" &&
            empty["before"] is JsonArray {Count:0} && empty["afterExists"]?.ToString() == "false" && empty["after"] is null)
        {
            var path = new[]{"examResults"};
            var key = Key(path);
            var stored = At(_metadata,path);
            var unmodified = stored is null || stored is JsonArray {Count:0};
            if (unmodified && _collections.Contains(key))
            {
                await using var cmd = Command("SELECT NOT EXISTS(SELECT 1 FROM school_records WHERE school_id=@school AND collection_path=@path)");
                cmd.Parameters.AddWithValue("path", key);
                unmodified = await cmd.ExecuteScalarAsync(ct) is true;
            }
            if (unmodified)
                return new JsonArray(normalized.Where(c => !ReferenceEquals(c,empty)).Select(c => c?.DeepClone()).ToArray());
        }
        return normalized;
    }

    private async Task<JsonArray> ExpandLegacyYearLedgerAppendsAsync(JsonArray changes, CancellationToken ct)
    {
        var ledgerKey = Key(YearLedgerPath);
        var ledgerChanges = changes.OfType<JsonObject>().Where(c => c["path"] is JsonArray {Count:>=2} p &&
            p[0]?.ToString() == YearLedgerPath[0] && p[1]?.ToString() == YearLedgerPath[1]).ToArray();
        var replace = ledgerChanges.FirstOrDefault(c => c["path"]!.AsArray().Count == 2 &&
            !(c["beforeExists"]?.ToString() == "false" && c["afterExists"]?.ToString() == "true" && c["after"] is JsonArray {Count:0}));
        if (replace is null) return changes;
        var wasAbsent = replace["beforeExists"]?.ToString() == "false" && replace["before"] is null;
        var previous = wasAbsent ? new JsonArray() : replace["beforeExists"]?.ToString() == "true" ? replace["before"] as JsonArray : null;
        if (ledgerChanges.Length != 1 || previous is null || replace["afterExists"]?.ToString() != "true" ||
            replace["after"] is not JsonArray next || next.Count <= previous.Count ||
            !previous.Select((row,index) => JsonNode.DeepEquals(row,next[index])).All(equal => equal))
            throw YearAuditHistoryError();

        if (!_collections.Contains(ledgerKey))
        {
            var stored = At(_metadata,YearLedgerPath);
            if ((stored is null && wasAbsent) || JsonNode.DeepEquals(stored,previous))
                return changes; // An old unkeyed ledger retains its original representation.
            throw YearAuditHistoryError();
        }

        if (!IsKeyed(next)) throw YearAuditHistoryError();
        await using (var cmd = Command("SELECT payload::text FROM school_records WHERE school_id=@school AND collection_path=@path ORDER BY position LIMIT @count"))
        {
            cmd.Parameters.AddWithValue("path",ledgerKey);
            cmd.Parameters.AddWithValue("count",previous.Count + 1);
            await using var reader = await cmd.ExecuteReaderAsync(ct);
            var index = 0;
            while (await reader.ReadAsync(ct))
            {
                if (index >= previous.Count || !JsonNode.DeepEquals(JsonNode.Parse(reader.GetString(0)),previous[index++]))
                    throw YearAuditHistoryError();
            }
            if (index != previous.Count) throw YearAuditHistoryError();
        }

        var expanded = new JsonArray();
        foreach (var change in changes)
        {
            if (!ReferenceEquals(change, replace)) { expanded.Add(change?.DeepClone()); continue; }
            foreach (var node in next.Skip(previous.Count))
            {
                var id = node!["id"]!.ToString();
                expanded.Add(new JsonObject
                {
                    ["path"] = new JsonArray("v12","operationLedger",new JsonObject {["id"] = id}),
                    ["beforeExists"] = false, ["before"] = null,
                    ["afterExists"] = true, ["after"] = node.DeepClone()
                });
            }
        }
        return expanded;
    }

    internal async Task<JsonObject> ReadYearCreationScope389Async(JsonArray changes, CancellationToken ct,bool academicIndex431=false,bool omitAcademicBodies452=false,bool mediaProjection453=false)
    {
        ResetYearMedia453();
        try
        {
        // Year creation only appends audit rows. Prove that fact against the wire
        // and the indexed stored IDs before replay, rather than constructing an
        // object for every historical audit row inside the bounded JS engine.
        // All other year/readiness/history dependencies keep the bounded reader.
        var ledgerKey = Key(new[] { "v12", "operationLedger" });
        // A strictly selected audited definition transaction cannot touch any
        // academic mark/workflow table. Keep all authoritative definitions,
        // enrolments and other dependencies, without reading unrelated bodies.
        bool Include453(string[] path) => Key(path) != ledgerKey&&(!(academicIndex431||omitAcademicBodies452)||!AcademicPaths431.Contains(Key(path)));
        var result = mediaProjection453 && YearMediaEligible453(changes)
            ? await ReadYearMedia453Async(Include453, ct)
            : await ReadAsync(Include453, ct);
        if(academicIndex431)await ReadYearAcademicIndex431Async(result,changes,ct);
        if (!_collections.Contains(ledgerKey)) return result;
        var ids = new List<string>();
        foreach (var change in changes.OfType<JsonObject>())
        {
            var path = change["path"]!.AsArray();
            if (path[0]?.ToString() != "v12" || path.Count > 1 && path[1]?.ToString() != "operationLedger") continue;
            if (path.Count == 2 && change["beforeExists"]?.ToString() == "false" && change["afterExists"]?.ToString() == "true" && change["after"] is JsonArray { Count: 0 }) continue;
            if (path.Count != 3 || path[2] is not JsonObject key || key["id"] is null || change["beforeExists"]?.ToString() != "false" || change["afterExists"]?.ToString() != "true" || change["after"] is not JsonObject row || row["id"]?.ToString() != key["id"]!.ToString())
                throw YearAuditHistoryError();
            ids.Add(key["id"]!.ToString());
        }
        if (ids.Sum(id => (long)Encoding.UTF8.GetByteCount(id) + 32) > 8L * 1024 * 1024)
            throw new ApiProblemException(413, "YEAR_AUDIT_INDEX_TOO_LARGE", "فهرس سجل تدقيق السنة يتجاوز ميزانية التحقق؛ لم تُعتمد تغييرات أو يُحذف تاريخ.");
        if (ids.Count > 0)
        {
            await using var cmd = Command("SELECT EXISTS(SELECT 1 FROM school_records WHERE school_id=@school AND collection_path=@path AND entity_id=ANY(@ids))");
            cmd.Parameters.AddWithValue("path", ledgerKey);
            cmd.Parameters.AddWithValue("ids", ids.Distinct(StringComparer.Ordinal).ToArray());
            if ((bool)(await cmd.ExecuteScalarAsync(ct))!)
                throw new ApiProblemException(409, "OPERATION_CONFLICT", "معرف التدقيق الجديد موجود في الأرشيف؛ لم يُستبدل سجل أو يُكرر أثر.");
        }
        Set(result, new[] { "v12", "operationLedger" }, new JsonArray());
        return result;
        }
        catch { ResetYearMedia453(); throw; }
    }
    internal async Task<JsonObject> ReadYearLifecycleScope391Async(JsonArray changes,CancellationToken ct,bool academicIndex431=false,bool mediaProjection453=false)
    {
        ResetYearMedia453();
        try
        {
        var result=await ReadYearCreationScope389Async(changes,ct,academicIndex431,mediaProjection453:mediaProjection453);
        if (!_collections.Contains(Key(YearLedgerPath))) return result;
        var events=changes.OfType<JsonObject>().Where(c=>c["path"]?[0]?.ToString()=="v12"&&c["path"]?[1]?.ToString()=="yearClosings").Select(c=>c["after"] as JsonObject).Where(r=>r is not null).ToArray();
        if(events.Length!=1)return result;
        var closing=events[0]!;var at=closing["closedAt"]?.ToString();
        if(!DateTimeOffset.TryParse(at,System.Globalization.CultureInfo.InvariantCulture,System.Globalization.DateTimeStyles.RoundtripKind,out var stamp))return result;
        var ids=changes.OfType<JsonObject>().SelectMany(c=>c["path"]!.AsArray().OfType<JsonObject>().Select(k=>k["id"]?.ToString()??"")).Concat(new[]{closing["closingBatchId"]?.ToString()??"",closing["fromYearId"]?.ToString()??"",closing["toYearId"]?.ToString()??""}).Where(s=>s.Length>0).Distinct(StringComparer.Ordinal).ToArray();
        var witnesses=new JsonArray();
        await using var cmd=Command("SELECT payload::text FROM school_records WHERE school_id=@school AND collection_path='[\"v12\",\"operationLedger\"]' AND payload->>'kind' IN ('openingBalance','yearLifecycle292','notificationLifecycle312') AND payload->>'recordId'=ANY(@ids) AND payload->>'at'>=@from AND payload->>'at'<=@to ORDER BY position");
        var first=stamp;
        foreach(var c in changes.OfType<JsonObject>().Where(c=>c["path"]?[0]?.ToString()=="openingBalances"&&c["after"] is JsonObject))
            if(DateTimeOffset.TryParse(c["after"]?["createdAt"]?.ToString(),System.Globalization.CultureInfo.InvariantCulture,System.Globalization.DateTimeStyles.RoundtripKind,out var created)&&created<first)first=created;
        cmd.Parameters.AddWithValue("ids",ids);cmd.Parameters.AddWithValue("from",YearWitnessBoundary431(first,-1));cmd.Parameters.AddWithValue("to",YearWitnessBoundary431(stamp,1));
        long bytes=0;await using var reader=await cmd.ExecuteReaderAsync(ct);while(await reader.ReadAsync(ct)){var wire=reader.GetString(0);bytes+=Encoding.UTF8.GetByteCount(wire);if(bytes>8L*1024*1024)throw new ApiProblemException(413,"YEAR_AUDIT_INDEX_TOO_LARGE","شواهد تدقيق الإقفال تحتاج تحققًا مجزأً؛ لا اعتماد جزئي.");witnesses.Add(JsonNode.Parse(wire));}
        // Older clients persisted the intent audits in their preparation stage.
        // These rows are comparison witnesses only, never financial receipts.
        Set(result,new[]{"v12","operationLedger"},witnesses);return result;
        }
        catch { ResetYearMedia453(); throw; }
    }
    private static string YearWitnessBoundary431(DateTimeOffset stamp,int minutes) => stamp.AddMinutes(minutes).ToUniversalTime().ToString("yyyy-MM-ddTHH:mm:ss.fffZ",System.Globalization.CultureInfo.InvariantCulture);
    internal async Task ApplyAsync(JsonElement change, CancellationToken ct)
    {
        var parts = JsonDelta.StringPath(change);
        if (parts.Count == 0) { JsonDelta.Apply(_metadata, change); return; }
        var rawPath = change.GetProperty("path").EnumerateArray().ToArray();
        var recordIndex = Array.FindIndex(rawPath, p => p.ValueKind == JsonValueKind.Object && p.TryGetProperty("id", out _));
        if (recordIndex > 0 && rawPath.Take(recordIndex).All(x => x.ValueKind == JsonValueKind.String))
        {
            var path = rawPath.Take(recordIndex).Select(x => x.GetString()!).ToArray(); var key = Key(path);
            if (_collections.Contains(key)) { await ApplyRecordAsync(path, key, rawPath[recordIndex].GetProperty("id").ToString(), change, ct); return; }
        }
        // Legacy whole-array/ancestor edits remain compatible, but explicitly
        // hydrate their affected subtree. Normal keyed row edits avoid this path.
        var prefix = rawPath.TakeWhile(p => p.ValueKind == JsonValueKind.String).Select(p => p.GetString()!).ToArray();
        var affected = _collections.Where(key => Path(key).Take(prefix.Length).SequenceEqual(prefix, StringComparer.Ordinal)).ToArray();
        if (change.TryGetProperty("ensureCollection", out var ensure) && ensure.ValueKind == JsonValueKind.True
            && change.TryGetProperty("beforeExists", out var be) && be.ValueKind == JsonValueKind.False
            && change.TryGetProperty("afterExists", out var ae) && ae.ValueKind == JsonValueKind.True
            && change.TryGetProperty("after", out var a) && a.ValueKind == JsonValueKind.Array && a.GetArrayLength() == 0
            && _collections.Contains(Key(prefix)))
        { JsonDelta.Apply(_metadata, change); return; }
        if (affected.Length > 0)
        {
            await using var budget = Command("SELECT count(*) FILTER (WHERE export_budget_bytes IS NULL),COALESCE(sum(export_budget_bytes+record_count*2),0)::bigint FROM school_collections WHERE school_id=@school AND collection_path=ANY(@paths)");
            budget.Parameters.AddWithValue("paths", affected); await using var reader = await budget.ExecuteReaderAsync(ct); await reader.ReadAsync(ct);
            if (reader.GetInt64(0) > 0 || reader.GetInt64(1) > 64L * 1024 * 1024)
                throw new ApiProblemException(413, "COLLECTION_EDIT_TOO_LARGE", "استبدال المجموعة كاملةً يتجاوز ميزانية القراءة؛ أرسل التغييرات بمعرفات السجلات بدل تحميل الأرشيف.");
        }
        var working = (JsonObject)_metadata.DeepClone();
        await ReadCollectionsAsync(working, affected, ct);
        JsonDelta.Apply(working, change);
        foreach (var key in affected)
        {
            await using (var cmd = Command("DELETE FROM school_records WHERE school_id=@school AND collection_path=@path")) { cmd.Parameters.AddWithValue("path", key); await cmd.ExecuteNonQueryAsync(ct); }
            await using (var cmd = Command("DELETE FROM school_collections WHERE school_id=@school AND collection_path=@path")) { cmd.Parameters.AddWithValue("path", key); await cmd.ExecuteNonQueryAsync(ct); }
            _collections.Remove(key);
        }
        var changed = At(working, prefix);
        if (changed is not null) Set(working, prefix, await ImportNodeAsync(changed, prefix, ct));
        _metadata.Clear(); foreach (var field in working.ToArray()) { working.Remove(field.Key); _metadata[field.Key] = field.Value; }
        _metadataDirty = true;
    }
    internal async Task ApplyManyAsync(JsonArray changes,CancellationToken ct)
    {
        var pending=new List<JsonObject>();string? pendingKey=null;
        async Task Flush() { if(pending.Count==0)return;await AppendNewRowsAsync(pendingKey!,pending,ct);pending.Clear();pendingKey=null; }
        foreach(var change in changes.OfType<JsonObject>()) {
            var path=change["path"]?.AsArray();
            var keyed=path is {Count:>1}&&path[^1] is JsonObject id&&id["id"] is not null&&path.Take(path.Count-1).All(n=>n is JsonValue)&&change["beforeExists"]?.ToString()=="false"&&change["afterExists"]?.ToString()=="true"&&change["after"] is JsonObject row&&row["id"]?.ToString()==id["id"]!.ToString();
            var key=keyed?Key(path!.Take(path!.Count-1).Select(n=>n!.ToString())):null;
            if(key is not null&&_collections.Contains(key)) {
                if(pendingKey!=null&&pendingKey!=key)await Flush();pendingKey=key;pending.Add(change);
            }else {await Flush();await ApplyAsync(JsonSerializer.SerializeToElement(change),ct);}
        }
        await Flush();
    }
    private async Task AppendNewRowsAsync(string key,List<JsonObject> changes,CancellationToken ct)
    {
        if(changes.Count<2){foreach(var change in changes)await ApplyAsync(JsonSerializer.SerializeToElement(change),ct);return;}
        var rows=changes.Select(c=>c["after"]!.AsObject()).ToArray();var ids=rows.Select(r=>r["id"]!.ToString()).ToArray();
        // The school lock and receipt transaction still serialize this append.
        // Existing IDs use the original conflict/idempotency path, never COPY.
        await using(var probe=Command("SELECT EXISTS(SELECT 1 FROM school_records WHERE school_id=@school AND collection_path=@path AND entity_id=ANY(@ids))")) {
            probe.Parameters.AddWithValue("path",key);probe.Parameters.AddWithValue("ids",ids);
            if(ids.Distinct(StringComparer.Ordinal).Count()!=ids.Length||(bool)(await probe.ExecuteScalarAsync(ct))!) {
                foreach(var change in changes)await ApplyAsync(JsonSerializer.SerializeToElement(change),ct);return;
            }
        }
        long first;
        await using(var append=Command("UPDATE school_collections SET next_position=next_position+@count,record_count=record_count+@count WHERE school_id=@school AND collection_path=@path RETURNING next_position-@count")) {
            append.Parameters.AddWithValue("path",key);append.Parameters.AddWithValue("count",(long)rows.Length);first=(long?)await append.ExecuteScalarAsync(ct)??throw new InvalidDataException("Stored collection is missing.");
        }
        long bytes=0;
        await using(var copy=await SchoolBinaryImport.BeginAsync(_db, _tx, "COPY school_records(school_id,collection_path,position,entity_id,year_id,branch_id,student_id,class_id,document_date,payload,export_budget_bytes) FROM STDIN (FORMAT BINARY)",ct)) {
            for(var i=0;i<rows.Length;i++) {
                var row=rows[i];var payload=Payload(row);var size=Encoding.UTF8.GetByteCount(payload);bytes+=size;
                await copy.StartRowAsync(ct);await copy.WriteAsync(_school,NpgsqlDbType.Text,ct);await copy.WriteAsync(key,NpgsqlDbType.Text,ct);await copy.WriteAsync(first+i,NpgsqlDbType.Bigint,ct);await copy.WriteAsync(ids[i],NpgsqlDbType.Text,ct);
                await copy.WriteAsync(Text(row,"yearId","academicYearId"),NpgsqlDbType.Text,ct);await copy.WriteAsync(Text(row,"branchId"),NpgsqlDbType.Text,ct);await copy.WriteAsync(Text(row,"studentId"),NpgsqlDbType.Text,ct);await copy.WriteAsync(Text(row,"classId","classroomId"),NpgsqlDbType.Text,ct);await copy.WriteAsync(Text(row,"date","transactionDate","createdAt"),NpgsqlDbType.Text,ct);await copy.WriteAsync(payload,NpgsqlDbType.Jsonb,ct);await copy.WriteAsync((long)size,NpgsqlDbType.Bigint,ct);
            }
            await copy.CompleteAsync(ct);
        }
        await UpdateBudgetAsync(key,0,bytes,ct);
    }
    private async Task ApplyRecordAsync(string[] path, string key, string id, JsonElement change, CancellationToken ct)
    {
        JsonObject? before = null; long? position = null; long? oldBytes = 0;
        await using (var cmd = Command("SELECT position,payload::text,export_budget_bytes FROM school_records WHERE school_id=@school AND collection_path=@path AND entity_id=@id"))
        {
            cmd.Parameters.AddWithValue("path", key); cmd.Parameters.AddWithValue("id", id); await using var reader = await cmd.ExecuteReaderAsync(ct);
            if (await reader.ReadAsync(ct)) { position = reader.GetInt64(0); before = JsonNode.Parse(reader.GetString(1)) as JsonObject ?? throw new InvalidDataException("Stored record is invalid."); oldBytes = reader.IsDBNull(2) ? null : reader.GetInt64(2); }
        }
        var root = new JsonObject(); JsonObject parent = root;
        foreach (var part in path.Take(path.Length - 1)) { var child = new JsonObject(); parent[part] = child; parent = child; }
        var rows = new JsonArray(); if (before is not null) rows.Add(before); parent[path[^1]] = rows;
        JsonDelta.Apply(root, change);
        if (rows.Count == 0)
        {
            if (position is null) return;
            await using (var cmd = Command("DELETE FROM school_records WHERE school_id=@school AND collection_path=@path AND entity_id=@id")) { cmd.Parameters.AddWithValue("path", key); cmd.Parameters.AddWithValue("id", id); await cmd.ExecuteNonQueryAsync(ct); }
            await using (var cmd = Command("UPDATE school_collections SET record_count=record_count-1 WHERE school_id=@school AND collection_path=@path")) { cmd.Parameters.AddWithValue("path", key); await cmd.ExecuteNonQueryAsync(ct); }
            await UpdateBudgetAsync(key, oldBytes, 0, ct);
            return;
        }
        if (rows.Count != 1 || rows[0] is not JsonObject after || after["id"]?.ToString() != id)
            throw new ApiProblemException(400, "IMMUTABLE_ID", "لا يمكن تغيير أو حذف معرف سجل موجود.");
        var payload = Payload(after);
        if (position is null)
        {
            await using var append = Command("UPDATE school_collections SET next_position=next_position+1,record_count=record_count+1 WHERE school_id=@school AND collection_path=@path RETURNING next_position-1"); append.Parameters.AddWithValue("path", key);
            position = (long?)await append.ExecuteScalarAsync(ct) ?? throw new InvalidDataException("Stored collection is missing.");
        }
        var newBytes = Encoding.UTF8.GetByteCount(payload);
        await using var write = Command(@"INSERT INTO school_records(school_id,collection_path,position,entity_id,year_id,branch_id,student_id,class_id,document_date,payload,export_budget_bytes)
VALUES(@school,@path,@position,@id,@year,@branch,@student,@class,@date,@payload::jsonb,@bytes)
ON CONFLICT(school_id,collection_path,entity_id) DO UPDATE SET year_id=EXCLUDED.year_id,branch_id=EXCLUDED.branch_id,student_id=EXCLUDED.student_id,class_id=EXCLUDED.class_id,document_date=EXCLUDED.document_date,payload=EXCLUDED.payload,export_budget_bytes=EXCLUDED.export_budget_bytes");
        write.Parameters.AddWithValue("path", key); write.Parameters.AddWithValue("position", position.Value); write.Parameters.AddWithValue("id", id);
        write.Parameters.AddWithValue("year", Text(after, "yearId", "academicYearId")); write.Parameters.AddWithValue("branch", Text(after, "branchId"));
        write.Parameters.AddWithValue("student", Text(after, "studentId")); write.Parameters.AddWithValue("class", Text(after, "classId", "classroomId"));
        write.Parameters.AddWithValue("date", Text(after, "date", "transactionDate", "createdAt")); write.Parameters.AddWithValue("payload", payload);
        write.Parameters.AddWithValue("bytes", (long)newBytes);
        await write.ExecuteNonQueryAsync(ct);
        await UpdateBudgetAsync(key, oldBytes, newBytes, ct);
    }
    private async Task UpdateBudgetAsync(string key, long? oldBytes, long newBytes, CancellationToken ct)
    {
        await using var cmd = Command("UPDATE school_collections SET export_budget_bytes=export_budget_bytes-@old+@new WHERE school_id=@school AND collection_path=@path");
        cmd.Parameters.AddWithValue("path", key); cmd.Parameters.Add("old", NpgsqlDbType.Bigint).Value = oldBytes is null ? DBNull.Value : oldBytes.Value;
        cmd.Parameters.AddWithValue("new", newBytes); await cmd.ExecuteNonQueryAsync(ct);
    }
    internal async Task EnsureExportBudgetAsync(long maximumBytes, CancellationToken ct)
    {
        await using var cmd = Command("SELECT count(*) FILTER (WHERE export_budget_bytes IS NULL),COALESCE(sum(export_budget_bytes+record_count*2),0)::bigint FROM school_collections WHERE school_id=@school");
        await using var reader = await cmd.ExecuteReaderAsync(ct); await reader.ReadAsync(ct);
        if (reader.GetInt64(0) > 0 || reader.GetInt64(1) + Encoding.UTF8.GetByteCount(_metadata.ToJsonString()) + _collections.Count * 64L > maximumBytes)
            throw new ApiProblemException(413, "PAGED_BOOTSTRAP_REQUIRED", "نسخة المدرسة أكبر من ميزانية التنزيل الكامل أو حجمها غير مثبت. يلزم عميل تنزيل السجلات على صفحات؛ لم تُحذف البيانات.");
    }
    internal async Task SaveAsync(long revision, CancellationToken ct)
    {
        RequireMetadataBudget();
        if (_metadataDirty)
        {
            await using var metadata = Command("UPDATE school_documents SET metadata=@metadata::jsonb WHERE school_id=@school"); metadata.Parameters.AddWithValue("metadata", _metadata.ToJsonString()); await metadata.ExecuteNonQueryAsync(ct);
        }
        await using var cmd = Command("UPDATE schools SET current_revision=@revision,updated_at=now() WHERE id=@school"); cmd.Parameters.AddWithValue("revision", revision); await cmd.ExecuteNonQueryAsync(ct);
    }
    private void RequireMetadataBudget()
    {
        if (Encoding.UTF8.GetByteCount(_metadata.ToJsonString()) > MaxMetadataBytes)
            throw new ApiProblemException(413, "METADATA_TOO_LARGE", "البيانات غير المفهرسة تتجاوز 4 MiB؛ يلزم معالجة مجموعاتها القديمة قبل ترحيلها دون تغيير معرفاتها.");
    }
}
