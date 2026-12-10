using System.Text.Json;
using System.Text.Json.Nodes;
using Npgsql;
using SchoolManagement.SyncApi.Contracts;
using SchoolManagement.SyncApi.Infrastructure;

namespace SchoolManagement.SyncApi.Services;

public sealed partial class SyncService
{
    private void RequireStorageMode(int version)
    {
        if (version is not 0 and not 1) throw new ApiProblemException(409, "STORAGE_VERSION_UNSUPPORTED", "إصدار تخزين المدرسة غير مدعوم.");
        if (version == 1 && !_rowStorageEnabled) throw new ApiProblemException(409, "ROW_STORAGE_DISABLED", "هذه المدرسة مرحّلة لتخزين السجلات؛ لا يمكن الرجوع للنسخة القديمة بمجرد تعطيل الإعداد.");
    }
    private static void ValidateOperationIds(IReadOnlyList<SyncOperation> operations)
    {
        var hashes = new Dictionary<Guid, string>();
        foreach (var op in operations)
        {
            if (op.OperationId == Guid.Empty) throw new ApiProblemException(400, "OPERATION_ID_REQUIRED", "معرف العملية مطلوب.");
            var hash = OperationHash(op);
            if (hashes.TryGetValue(op.OperationId, out var previous) && previous != hash)
                throw new ApiProblemException(409, "OPERATION_ID_REUSED", "معرف العملية مكرر داخل الدفعة ببيانات مختلفة.");
            hashes[op.OperationId] = hash;
        }
    }
    private static string YearCloseHash(YearCloseRequest request) => Hashing.Sha256Hex(JsonSerializer.Serialize(new
    {
        school = request.SchoolId.Trim().ToUpperInvariant(), request.OperationId, request.ClosingBatchId,
        request.OldAcademicYearId, request.NewAcademicYearId, request.DeviceId, request.UserId, request.BaseRevision,
        operations = request.Operations.Select(op => new { op.OperationId, hash = OperationHash(op) })
    }));
    private async Task<SyncPushResponse> ApplyRecordOperationsAsync(NpgsqlConnection db, NpgsqlTransaction tx, string schoolId, long revision,
        SyncPushRequest request, Dictionary<Guid, (string Hash, long Revision)> stored, YearCloseRequest? closing, CancellationToken ct)
    {
        var results = new List<SyncOperationResult>();
        var hasNew = request.Operations.Any(op => !stored.ContainsKey(op.OperationId));
        if (!hasNew && closing is null)
            return new(true, schoolId, revision, request.Operations.Select(op => new SyncOperationResult(op.OperationId, "DUPLICATE_OPERATION", stored[op.OperationId].Revision)).ToArray(), "الدفعة مؤكدة مسبقاً؛ لم تتكرر البيانات.");
        var document = await SchoolDocumentStore.OpenAsync(db, tx, schoolId, ct);
        var touched = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        foreach (var op in request.Operations)
        {
            if (stored.TryGetValue(op.OperationId, out var previous)) { results.Add(new(op.OperationId, "DUPLICATE_OPERATION", previous.Revision)); continue; }
            var change = ExtractChange(op.Payload); AddTouchedRoots(touched, change);
            await document.ApplyAsync(change, ct); revision++;
            var hash = OperationHash(op); await InsertOperationAsync(db, tx, schoolId, request, op, hash, revision, change, ct);
            stored[op.OperationId] = (hash, revision); results.Add(new(op.OperationId, "SUCCESS", revision));
        }
        // Preserve the existing validators and their cross-collection references.
        // Attendance/grade row changes never load unrelated historical collections.
        var validation = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        if (touched.Overlaps(["financialYears", "years"]) || closing is not null) validation.UnionWith(["financialYears", "years"]);
        if (touched.Overlaps(["classes", "subjects", "classSubjects"])) validation.UnionWith(["classes", "subjects", "classSubjects"]);
        if (touched.Overlaps(["students", "guardians", "studentGuardians292"])) validation.UnionWith(["students", "guardians", "studentGuardians292"]);
        if (touched.Contains("academicHistory")) validation.UnionWith(["academicHistory", "students", "subjects"]);
        if (touched.Contains("users")) validation.Add("users");
        if (closing is not null) validation.UnionWith(["settings", "yearClosings"]);
        if (validation.Count > 0)
        {
            var snapshot = await document.ReadAsync(path => validation.Contains(path[0] == "v12" && path.Length > 1 ? path[1] : path[0]), ct);
            SnapshotValidator.Validate(snapshot, touched);
            if (closing is not null) SnapshotValidator.ValidateYearClose(snapshot, closing.OldAcademicYearId, closing.NewAcademicYearId, closing.ClosingBatchId);
            if (touched.Contains("users")) await SyncAccountsAsync(db, tx, schoolId, snapshot, ct);
        }
        if (hasNew) await document.SaveAsync(revision, ct);
        return new(true, schoolId, revision, results, closing is null ? "تم اعتماد سجلات Sync V2." : "تم اعتماد الإقفال ذرياً دون إعادة كتابة التاريخ.");
    }
    private static bool PasswordMatches(string salt,string expected,string password) => Hashing.PasswordMatches(salt,expected,password);
    private static async Task RequireFullAdminAsync(NpgsqlConnection db, NpgsqlTransaction tx, string school, string username, string password, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(username) || string.IsNullOrEmpty(password)) throw new ApiProblemException(403, "ADMIN_AUTH_REQUIRED", "يلزم دخول مدير النظام الكامل لقراءة أو ترحيل البيانات.");
        await using var cmd = db.CreateCommand(); cmd.Transaction = tx;
        cmd.CommandText = "SELECT password_salt,password_hash,is_full_admin FROM school_accounts WHERE school_id=@school AND username_normalized=@username AND active=true";
        cmd.Parameters.AddWithValue("school", school); cmd.Parameters.AddWithValue("username", username.Trim().ToLowerInvariant());
        await using var reader = await cmd.ExecuteReaderAsync(ct);
        if (!await reader.ReadAsync(ct) || !PasswordMatches(reader.GetString(0), reader.GetString(1), password) || !reader.GetBoolean(2))
            throw new ApiProblemException(403, "ADMIN_AUTH_REQUIRED", "بيانات مدير النظام الكامل غير صحيحة أو الصلاحية غير كافية.");
    }
    internal async Task<object> MigrateStorageAsync(StorageMigrationRequest request, CancellationToken ct)
    {
        if (!_rowStorageEnabled) throw new ApiProblemException(409, "ROW_STORAGE_DISABLED", "تخزين السجلات غير مفعّل لهذه الخدمة التجريبية.");
        var schoolId = request.SchoolId.Trim().ToUpperInvariant();
        await using var db = await database.OpenAsync(ct); await using var tx = await db.BeginTransactionAsync(ct);
        var school = await SchoolAuth.RequireAsync(db, tx, schoolId, request.SecurityToken, ct); RequireStorageMode(school.StorageVersion);
        await RequireFullAdminAsync(db, tx, schoolId, request.Username, request.Password, ct);
        if (school.Revision != request.ExpectedRevision) throw new ApiProblemException(409, "SYNC_REVISION_CONFLICT", "تغيّرت المراجعة منذ طلب الترحيل؛ لم تُستبدل البيانات.");
        if (school.StorageVersion == 0)
        {
            var source = JsonNode.Parse(await SchoolDocumentStore.LegacySnapshotAsync(db, tx, schoolId, ct)) as JsonObject ?? throw new ApiProblemException(400, "INVALID_DATABASE", "بيانات المدرسة غير صالحة للترحيل.");
            var document = await SchoolDocumentStore.InitializeAsync(db, tx, schoolId, source, school.Revision, ct);
            if (!JsonNode.DeepEquals(source, await document.ReadAsync(null, ct))) throw new InvalidDataException("Migration verification failed; transaction rolled back.");
        }
        long records;
        await using (var cmd = db.CreateCommand())
        {
            cmd.Transaction = tx; cmd.CommandText = "SELECT COALESCE(sum(record_count),0)::bigint FROM school_collections WHERE school_id=@school";
            cmd.Parameters.AddWithValue("school", schoolId); records = (long)(await cmd.ExecuteScalarAsync(ct))!;
        }
        await tx.CommitAsync(ct);
        return new { ok = true, schoolId, revision = school.Revision, storageVersion = 1, indexedRecords = records, alreadyMigrated = school.StorageVersion == 1, legacySnapshotPreserved = true };
    }
    internal async Task<object> ReadRecordPageAsync(RecordPageRequest request, CancellationToken ct)
    {
        if (!_rowStorageEnabled) throw new ApiProblemException(409, "ROW_STORAGE_DISABLED", "قراءة السجلات غير مفعّلة لهذه الخدمة التجريبية.");
        if (request.AfterPosition < -1 || request.Limit is < 1 or > 200) throw new ApiProblemException(400, "PAGE_INVALID", "حجم الصفحة أو مؤشرها غير صالح.");
        if (request.AfterPosition >= 0 && request.ExpectedRevision is null) throw new ApiProblemException(400, "PAGE_REVISION_REQUIRED", "متابعة الصفحات تحتاج مراجعة البداية حتى لا تختلط نسخ البيانات.");
        var path = (request.Collection ?? "").Split('.');
        if (request.Collection?.Length > 512 || path.Length is < 1 or > 20 || path.Any(p => p.Length == 0 || p is "__proto__" or "prototype" or "constructor" or "users"))
            throw new ApiProblemException(400, "COLLECTION_INVALID", "مجموعة القراءة غير صالحة أو تحتوي بيانات مصادقة.");
        var schoolId = request.SchoolId.Trim().ToUpperInvariant(); var key = SchoolDocumentStore.Key(path);
        await using var db = await database.OpenAsync(ct); await using var tx = await db.BeginTransactionAsync(System.Data.IsolationLevel.RepeatableRead, ct);
        var school = await SchoolAuth.RequireAsync(db, tx, schoolId, request.SecurityToken, ct, lockForWrite: false); RequireStorageMode(school.StorageVersion);
        await RequireFullAdminAsync(db, tx, schoolId, request.Username, request.Password, ct);
        if (school.StorageVersion != 1) throw new ApiProblemException(409, "ROW_STORAGE_NOT_MIGRATED", "يلزم ترحيل المدرسة أولًا.");
        if (request.ExpectedRevision is not null && request.ExpectedRevision != school.Revision) throw new ApiProblemException(409, "PAGE_REVISION_CHANGED", "تغيرت بيانات المدرسة بين الصفحات؛ أعد القراءة من البداية.");
        await using (var collection = db.CreateCommand())
        {
            collection.Transaction = tx; collection.CommandText = "SELECT 1 FROM school_collections WHERE school_id=@school AND collection_path=@path";
            collection.Parameters.AddWithValue("school", schoolId); collection.Parameters.AddWithValue("path", key);
            if (await collection.ExecuteScalarAsync(ct) is null) throw new ApiProblemException(404, "COLLECTION_NOT_INDEXED", "المجموعة غير موجودة في تخزين السجلات؛ لم يُحوّل ترحيلها بياناتها القديمة.");
        }
        await using var cmd = db.CreateCommand(); cmd.Transaction = tx;
        cmd.CommandText = "SELECT position,payload::text FROM school_records WHERE school_id=@school AND collection_path=@path AND position>@after";
        cmd.Parameters.AddWithValue("school", schoolId); cmd.Parameters.AddWithValue("path", key); cmd.Parameters.AddWithValue("after", request.AfterPosition);
        foreach (var (column, value) in new[] { ("year_id", request.YearId), ("branch_id", request.BranchId), ("student_id", request.StudentId), ("class_id", request.ClassId) })
            if (!string.IsNullOrEmpty(value)) { cmd.CommandText += " AND " + column + "=@" + column; cmd.Parameters.AddWithValue(column, value); }
        cmd.CommandText += " ORDER BY position LIMIT @limit"; cmd.Parameters.AddWithValue("limit", request.Limit + 1);
        var rows = new List<JsonElement>(); long last = request.AfterPosition; bool hasMore = false; long responseBytes = 0;
        await using (var reader = await cmd.ExecuteReaderAsync(ct))
            while (await reader.ReadAsync(ct))
            {
                if (rows.Count == request.Limit) { hasMore = true; break; }
                var payload = reader.GetString(1); using var json = JsonDocument.Parse(payload);
                var bytes = JsonSerializer.SerializeToUtf8Bytes(json.RootElement).LongLength;
                if (bytes > 4 * 1024 * 1024 - 8192) throw new ApiProblemException(413, "PAGE_RECORD_TOO_LARGE", "المرفقات داخل هذا السجل تتجاوز ميزانية الصفحة؛ يجب فصل الملفات قبل قراءته بهذا المسار.");
                if (responseBytes + bytes > 4 * 1024 * 1024 - 8192) { hasMore = true; break; }
                responseBytes += bytes; last = reader.GetInt64(0); rows.Add(json.RootElement.Clone());
            }
        await tx.CommitAsync(ct);
        return new { ok = true, schoolId, revision = school.Revision, collection = request.Collection, rows, hasMore, nextPosition = hasMore ? (long?)last : null };
    }

    internal async Task<object> ReadStorageManifestAsync(StorageManifestRequest request, CancellationToken ct)
    {
        if (!_rowStorageEnabled) throw new ApiProblemException(409, "ROW_STORAGE_DISABLED", "بيئة تخزين السجلات غير مفعّلة.");
        var schoolId = request.SchoolId.Trim().ToUpperInvariant();
        await using var db = await database.OpenAsync(ct); await using var tx = await db.BeginTransactionAsync(System.Data.IsolationLevel.RepeatableRead, ct);
        var school = await SchoolAuth.RequireAsync(db, tx, schoolId, request.SecurityToken, ct, lockForWrite: false); RequireStorageMode(school.StorageVersion);
        await RequireFullAdminAsync(db, tx, schoolId, request.Username, request.Password, ct);
        if (school.StorageVersion != 1) throw new ApiProblemException(409, "ROW_STORAGE_NOT_MIGRATED", "المدرسة غير مرحّلة إلى السجلات.");
        string metadataText;
        await using (var metadata = db.CreateCommand())
        {
            metadata.Transaction = tx; metadata.CommandText = "SELECT metadata::text FROM school_documents WHERE school_id=@school"; metadata.Parameters.AddWithValue("school", schoolId);
            metadataText = (string?)await metadata.ExecuteScalarAsync(ct) ?? throw new InvalidDataException("Document metadata missing.");
        }
        if (System.Text.Encoding.UTF8.GetByteCount(metadataText) > 4 * 1024 * 1024 - 8192)
            throw new ApiProblemException(413, "METADATA_TOO_LARGE", "البيانات غير المفهرسة تتجاوز ميزانية القراءة؛ يلزم ترحيلها قبل تنزيل مقسّم.");
        var root = JsonNode.Parse(metadataText) as JsonObject ?? throw new InvalidDataException("Document metadata invalid.");
        void RemoveAuthentication(JsonNode? node)
        {
            if (node is JsonObject obj)
            {
                foreach (var key in new[] { "users", "password", "passwordHash", "passwordSalt", "pin", "otpSecret", "resetToken", "activationToken" }) obj.Remove(key);
                foreach (var field in obj.ToArray()) RemoveAuthentication(field.Value);
            }
            else if (node is JsonArray array) foreach (var item in array) RemoveAuthentication(item);
        }
        RemoveAuthentication(root);
        long manifestBytes = System.Text.Encoding.UTF8.GetByteCount(root.ToJsonString());
        var collections = new List<object>();
        await using (var cmd = db.CreateCommand())
        {
            cmd.Transaction = tx; cmd.CommandText = "SELECT collection_path,record_count FROM school_collections WHERE school_id=@school ORDER BY collection_path"; cmd.Parameters.AddWithValue("school", schoolId);
            await using var reader = await cmd.ExecuteReaderAsync(ct);
            while (await reader.ReadAsync(ct))
            {
                var path = SchoolDocumentStore.Path(reader.GetString(0));
                if (path.Contains("users", StringComparer.Ordinal)) continue;
                // Existing application collections use root/v12 names. Unusual
                // dotted legacy field names remain intact in full export.
                var entry = new { path, collection = string.Join('.', path), recordCount = reader.GetInt64(1), pageable = path.All(p => !p.Contains('.')) };
                manifestBytes += JsonSerializer.SerializeToUtf8Bytes(entry).LongLength + 2;
                if (manifestBytes > 4 * 1024 * 1024 - 8192) throw new ApiProblemException(413, "METADATA_TOO_LARGE", "قائمة المجموعات تتجاوز ميزانية التنزيل المقسّم.");
                collections.Add(entry);
            }
        }
        await tx.CommitAsync(ct);
        return new { ok = true, schoolId, revision = school.Revision, storageVersion = 1, metadata = root, collections,
            accountDataIncluded = false, maxPageSize = 200, maxPageBytes = 4 * 1024 * 1024 };
    }
}
