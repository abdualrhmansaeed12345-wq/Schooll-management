using System.Text.Json;
using System.Text.Json.Nodes;
using Npgsql;
using NpgsqlTypes;
using SchoolManagement.SyncApi.Contracts;
using SchoolManagement.SyncApi.Infrastructure;

namespace SchoolManagement.SyncApi.Services;

public sealed partial class SyncService(Database database, IConfiguration configuration, ILogger<SyncService> logger)
{
    private readonly int _maxPush = Math.Clamp(configuration.GetValue("SyncV2:MaxOperationsPerPush", 500), 1, 2000);
    private readonly int _maxPull = Math.Clamp(configuration.GetValue("SyncV2:MaxPullChanges", 2000), 1, 10000);
    private readonly int _maxYearClose = Math.Clamp(configuration.GetValue("SyncV2:MaxOperationsPerYearClose", 10000), 1, 20000);
    private readonly bool _rowStorageEnabled = configuration.GetValue("SyncV2:RowStorageEnabled", false);

    internal async Task<ActivationResponse> ActivateAsync(ActivationRequest request, CancellationToken ct)
    {
        await using var db = await database.OpenAsync(ct);
        var school = await SchoolAuth.RequireAsync(db, null, request.SchoolId, request.SecurityToken, ct);
        RequireStorageMode(school.StorageVersion);
        return new(true, request.SchoolId.Trim().ToUpperInvariant(), school.Name, school.Revision, true, "2.0");
    }

    internal async Task<object> BootstrapAsync(BootstrapRequest request, HttpRequest http, CancellationToken ct)
    {
        var allowSelf = configuration.GetValue("SyncV2:AllowSelfBootstrap", false);
        var configuredKey = SecretConfiguration.Read("SCHOOL_BOOTSTRAP_KEY") ?? "";
        var suppliedKey = http.Headers["X-Bootstrap-Key"].ToString();
        if (!allowSelf && (string.IsNullOrWhiteSpace(configuredKey) || !Hashing.FixedEqualsHex(Hashing.Sha256Hex(configuredKey), Hashing.Sha256Hex(suppliedKey))))
            throw new ApiProblemException(403, "BOOTSTRAP_DISABLED", "إنشاء مساحة V2 من العميل غير مفعّل. فعّل النقل من الخادم أو استخدم مفتاح التهيئة.");
        if (string.IsNullOrWhiteSpace(request.SecurityToken) || request.SecurityToken.Length < 10) throw new ApiProblemException(400, "TOKEN_TOO_SHORT", "رمز أمان المدرسة يجب أن يكون 10 خانات على الأقل.");
        var schoolId = request.SchoolId.Trim().ToUpperInvariant();
        if (!System.Text.RegularExpressions.Regex.IsMatch(schoolId, "^SCH-[A-Z0-9](?:[A-Z0-9-]{4,46}[A-Z0-9])?$")) throw new ApiProblemException(400, "SCHOOL_ID_INVALID", "رمز المدرسة غير صالح.");
        await using var db = await database.OpenAsync(ct); await using var tx = await db.BeginTransactionAsync(ct);
        await using var exists = db.CreateCommand(); exists.Transaction = tx; exists.CommandText = "SELECT token_hash,current_revision,document_storage_version FROM schools WHERE id=@id FOR UPDATE"; exists.Parameters.AddWithValue("id", schoolId);
        string? currentHash = null; long currentRevision = 0; int currentStorageVersion = 0;
        await using (var reader = await exists.ExecuteReaderAsync(ct)) if (await reader.ReadAsync(ct)) { currentHash = reader.GetString(0); currentRevision = reader.GetInt64(1); currentStorageVersion = reader.GetInt32(2); }
        var tokenHash = Hashing.Sha256Hex(request.SecurityToken);
        if (currentHash is not null)
        {
            if (!Hashing.FixedEqualsHex(currentHash, tokenHash)) throw new ApiProblemException(409, "SCHOOL_ALREADY_EXISTS", "رمز المدرسة مستخدم في مساحة أخرى أو رمز الأمان لا يطابق المساحة الحالية.");
            RequireStorageMode(currentStorageVersion);
            await tx.CommitAsync(ct);
            return new { ok = true, schoolId, revision = currentRevision, alreadyRegistered = true, message = "مساحة المدرسة موجودة على V2 ولم تُستبدل بياناتها." };
        }
        await using var insert = db.CreateCommand(); insert.Transaction = tx;
        insert.CommandText = "INSERT INTO schools(id,name,token_hash,current_revision,snapshot,created_at,updated_at) VALUES(@id,@name,@token,0,@snapshot::jsonb,now(),now())";
        insert.Parameters.AddWithValue("id", schoolId); insert.Parameters.AddWithValue("name", string.IsNullOrWhiteSpace(request.SchoolName) ? schoolId : request.SchoolName.Trim()); insert.Parameters.AddWithValue("token", tokenHash); insert.Parameters.AddWithValue("snapshot", request.Database.GetRawText());
        await insert.ExecuteNonQueryAsync(ct);
        var bootstrapSnapshot = JsonNode.Parse(request.Database.GetRawText()) ?? new JsonObject();
        await SyncAccountsAsync(db, tx, schoolId, bootstrapSnapshot, ct);
        if (_rowStorageEnabled)
            await SchoolDocumentStore.InitializeAsync(db, tx, schoolId, bootstrapSnapshot as JsonObject ?? throw new ApiProblemException(400, "INVALID_DATABASE", "بيانات المدرسة يجب أن تكون كائناً."), 0, ct);
        await tx.CommitAsync(ct);
        logger.LogInformation("V2 bootstrap created school {SchoolId}", schoolId);
        return new { ok = true, schoolId, revision = 0L, alreadyRegistered = false, message = "تم إنشاء مساحة المدرسة على Sync V2." };
    }

    internal async Task<SyncPushResponse> PushAsync(SyncPushRequest request, CancellationToken ct)
    {
        if (request.Operations.Count > _maxPush) throw new ApiProblemException(413, "TOO_MANY_OPERATIONS", $"الدفعة تتجاوز الحد {_maxPush}.");
        var schoolId = request.SchoolId.Trim().ToUpperInvariant();
        await using var db = await database.OpenAsync(ct); await using var tx = await db.BeginTransactionAsync(ct);
        var school = await SchoolAuth.RequireAsync(db, tx, schoolId, request.SecurityToken, ct);
        RequireStorageMode(school.StorageVersion);
        ValidateOperationIds(request.Operations);

        var stored = new Dictionary<Guid, (string Hash, long Revision)>();
        if (request.Operations.Count > 0)
        {
            await using var lookup = db.CreateCommand(); lookup.Transaction = tx;
            lookup.CommandText = "SELECT operation_id,payload_hash,result_revision FROM sync_operations WHERE school_id=@school AND operation_id=ANY(@ids)";
            lookup.Parameters.AddWithValue("school", schoolId); lookup.Parameters.AddWithValue("ids", request.Operations.Select(x => x.OperationId).ToArray());
            await using var r = await lookup.ExecuteReaderAsync(ct); while (await r.ReadAsync(ct)) stored[r.GetGuid(0)] = (r.GetString(1), r.GetInt64(2));
        }
        var newOps = request.Operations.Where(x => !stored.ContainsKey(x.OperationId)).ToArray();
        foreach (var op in request.Operations.Where(x => stored.ContainsKey(x.OperationId)))
        {
            var hash = OperationHash(op);
            if (!Hashing.FixedEqualsHex(stored[op.OperationId].Hash, hash)) throw new ApiProblemException(409, "OPERATION_ID_REUSED", "OperationId مستخدم سابقاً لبيانات مختلفة.");
        }
        if (newOps.Length > 0 && request.BaseRevision != school.Revision)
            throw new ApiProblemException(409, "SYNC_REVISION_CONFLICT", $"مراجعة الجهاز {request.BaseRevision} لا تطابق مراجعة الخادم {school.Revision}.");

        if (school.StorageVersion == 1)
        {
            var result = await ApplyRecordOperationsAsync(db, tx, schoolId, school.Revision, request, stored, null, ct);
            await tx.CommitAsync(ct); return result;
        }
        if (newOps.Length == 0)
        {
            await tx.CommitAsync(ct);
            return new(true, schoolId, school.Revision, request.Operations.Select(op => new SyncOperationResult(op.OperationId, "DUPLICATE_OPERATION", stored[op.OperationId].Revision)).ToArray(), "الدفعة مؤكدة مسبقاً؛ لم تتكرر البيانات.");
        }
        var snapshot = JsonNode.Parse(await SchoolDocumentStore.LegacySnapshotAsync(db, tx, schoolId, ct)) ?? new JsonObject(); var revision = school.Revision;
        var results = new List<SyncOperationResult>(request.Operations.Count);
        var touchedRoots = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        foreach (var op in request.Operations)
        {
            if (stored.TryGetValue(op.OperationId, out var previous)) { results.Add(new(op.OperationId, "DUPLICATE_OPERATION", previous.Revision)); continue; }
            var change = ExtractChange(op.Payload);
            AddTouchedRoots(touchedRoots, change);
            JsonDelta.Apply(snapshot, change);
            revision++;
            var hash = OperationHash(op);
            await InsertOperationAsync(db, tx, schoolId, request, op, hash, revision, change, ct);
            stored[op.OperationId] = (hash, revision);
            results.Add(new(op.OperationId, "SUCCESS", revision));
        }
        if (newOps.Length > 0)
        {
            SnapshotValidator.Validate(snapshot, touchedRoots);
            if (touchedRoots.Contains("users")) await SyncAccountsAsync(db, tx, schoolId, snapshot, ct);
            await using var update = db.CreateCommand(); update.Transaction = tx;
            update.CommandText = "UPDATE schools SET snapshot=@snapshot::jsonb,current_revision=@revision,updated_at=now() WHERE id=@id";
            update.Parameters.AddWithValue("snapshot", snapshot.ToJsonString()); update.Parameters.AddWithValue("revision", revision); update.Parameters.AddWithValue("id", schoolId); await update.ExecuteNonQueryAsync(ct);
        }
        await tx.CommitAsync(ct);
        return new(true, schoolId, revision, results, newOps.Length == 0 ? "الدفعة مؤكدة مسبقاً؛ لم تتكرر البيانات." : "تم اعتماد تغييرات Sync V2.", Hashing.Sha256Hex(snapshot.ToJsonString()));
    }

    internal async Task<SyncPullResponse> PullAsync(SyncPullRequest request, CancellationToken ct)
    {
        var schoolId = request.SchoolId.Trim().ToUpperInvariant(); var limit = Math.Clamp(request.Limit ?? _maxPull, 1, _maxPull);
        await using var db = await database.OpenAsync(ct);
        await using var tx = await db.BeginTransactionAsync(System.Data.IsolationLevel.RepeatableRead, ct);
        var school = await SchoolAuth.RequireAsync(db, tx, schoolId, request.SecurityToken, ct, lockForWrite: false);
        RequireStorageMode(school.StorageVersion);
        if (request.AfterRevision < 0 || request.AfterRevision > school.Revision) throw new ApiProblemException(409, "INVALID_REVISION", "مراجعة الجهاز غير صالحة لهذه المدرسة.");
        var changes = new List<ServerChange>();
        await using var cmd = db.CreateCommand(); cmd.Transaction = tx; cmd.CommandText = "SELECT revision,operation_id,change,created_at FROM sync_changes WHERE school_id=@school AND revision>@after AND revision<=@revision ORDER BY revision LIMIT @limit";
        cmd.Parameters.AddWithValue("school", schoolId); cmd.Parameters.AddWithValue("after", request.AfterRevision); cmd.Parameters.AddWithValue("limit", limit);
        cmd.Parameters.AddWithValue("revision", school.Revision);
        await using var reader = await cmd.ExecuteReaderAsync(ct);
        while (await reader.ReadAsync(ct))
        {
            using var doc = JsonDocument.Parse(reader.GetString(2));
            changes.Add(new(reader.GetInt64(0), reader.GetGuid(1), doc.RootElement.Clone(), reader.GetFieldValue<DateTimeOffset>(3)));
        }
        await reader.DisposeAsync();
        var last = changes.Count == 0 ? request.AfterRevision : changes[^1].Revision; var hasMore = last < school.Revision;
        JsonElement? databaseJson = null;
        if (request.IncludeSnapshot || request.AfterRevision == 0)
        {
            string json;
            if (school.StorageVersion == 1)
            {
                var document = await SchoolDocumentStore.OpenAsync(db, tx, schoolId, ct);
                await document.EnsureExportBudgetAsync(40L * 1024 * 1024, ct);
                json = (await document.ReadAsync(null, ct)).ToJsonString();
            }
            else json = await SchoolDocumentStore.LegacySnapshotAsync(db, tx, schoolId, ct);
            using var doc = JsonDocument.Parse(json); databaseJson = doc.RootElement.Clone();
        }
        await tx.CommitAsync(ct);
        return new(true, schoolId, request.AfterRevision, school.Revision, changes, databaseJson, hasMore, hasMore ? "توجد دفعة لاحقة." : "اكتمل تنزيل تغييرات V2.");
    }

    internal async Task<SyncPushResponse> YearCloseAsync(YearCloseRequest request, CancellationToken ct)
    {
        ValidateOperationIds(request.Operations);
        if (request.Operations.Count == 0) throw new ApiProblemException(400, "YEAR_CLOSE_EMPTY", "عملية الإقفال لا تحتوي تغييرات معتمدة.");
        if (request.Operations.Count > _maxYearClose) throw new ApiProblemException(413, "TOO_MANY_OPERATIONS", $"دفعة الإقفال تتجاوز الحد {_maxYearClose}.");
        var immutableHistory = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
        {
            "bookDistributions", "invoices", "payments", "financialVouchers", "grades", "attendance",
            "monthlyAssessments", "journalEntries", "expenses", "salaryTransactions", "bookPurchases",
            "purchaseInvoices", "stockTransfers", "stockAdjustments", "inventoryCounts", "transportAssignments"
        };
        foreach (var operation in request.Operations)
        {
            var change = ExtractChange(operation.Payload); var path = JsonDelta.StringPath(change);
            var mutatesExisting = !change.TryGetProperty("beforeExists", out var beforeExists) || beforeExists.ValueKind == JsonValueKind.True;
            if (mutatesExisting && path.Any(x => immutableHistory.Contains(x)))
                throw new ApiProblemException(409, "YEAR_CLOSE_HISTORY_IMMUTABLE", "الإقفال لا يعدّل السجلات التاريخية؛ أنشئ سجل ترحيل جديداً للسنة الجديدة. المسار: " + string.Join(" / ", path));
        }

        var schoolId = request.SchoolId.Trim().ToUpperInvariant();
        await using var db = await database.OpenAsync(ct); await using var tx = await db.BeginTransactionAsync(ct);
        var school = await SchoolAuth.RequireAsync(db, tx, schoolId, request.SecurityToken, ct);
        RequireStorageMode(school.StorageVersion);

        await using (var existingBatch = db.CreateCommand())
        {
            existingBatch.Transaction = tx;
            existingBatch.CommandText = "SELECT operation_id,result_revision,status,request_hash FROM year_close_batches WHERE school_id=@school AND closing_batch_id=@batch FOR UPDATE";
            existingBatch.Parameters.AddWithValue("school", schoolId); existingBatch.Parameters.AddWithValue("batch", request.ClosingBatchId);
            await using var batchReader = await existingBatch.ExecuteReaderAsync(ct);
            if (await batchReader.ReadAsync(ct))
            {
                var existingOperation = batchReader.GetGuid(0); var existingRevision = batchReader.GetInt64(1); var status = batchReader.GetString(2);
                if (existingOperation != request.OperationId) throw new ApiProblemException(409, "YEAR_CLOSE_BATCH_REUSED", "رقم حزمة الإقفال مستخدم سابقاً لعملية مختلفة.");
                if (batchReader.IsDBNull(3)) throw new ApiProblemException(409, "YEAR_CLOSE_RECEIPT_REVIEW", "إيصال الإقفال القديم لا يحمل بصمة الطلب؛ بقي محفوظًا ويحتاج التحقق قبل تأكيد إعادة الإرسال.");
                if (!Hashing.FixedEqualsHex(batchReader.GetString(3), YearCloseHash(request))) throw new ApiProblemException(409, "YEAR_CLOSE_BATCH_REUSED", "حزمة الإقفال المعتمدة لا تطابق محتوى الطلب أو الجهاز أو المستخدم.");
                if (status != "completed") throw new ApiProblemException(409, "YEAR_CLOSE_INCOMPLETE", "حزمة الإقفال لم تكتمل؛ لا تعتبر إقرارًا.");
                await batchReader.DisposeAsync();
                await tx.CommitAsync(ct);
                return new(true, schoolId, existingRevision, Array.Empty<SyncOperationResult>(), "completed" == status ? "الإقفال معتمد مسبقاً؛ لم يتكرر." : "حزمة الإقفال موجودة وتحتاج مراجعة.");
            }
        }

        var stored = new Dictionary<Guid, (string Hash, long Revision)>();
        if (request.Operations.Count > 0)
        {
            await using var lookup = db.CreateCommand(); lookup.Transaction = tx;
            lookup.CommandText = "SELECT operation_id,payload_hash,result_revision FROM sync_operations WHERE school_id=@school AND operation_id=ANY(@ids)";
            lookup.Parameters.AddWithValue("school", schoolId); lookup.Parameters.AddWithValue("ids", request.Operations.Select(x => x.OperationId).ToArray());
            await using var r = await lookup.ExecuteReaderAsync(ct); while (await r.ReadAsync(ct)) stored[r.GetGuid(0)] = (r.GetString(1), r.GetInt64(2));
        }
        var newOps = request.Operations.Where(x => !stored.ContainsKey(x.OperationId)).ToArray();
        foreach (var op in request.Operations.Where(x => stored.ContainsKey(x.OperationId)))
        {
            var hash = OperationHash(op);
            if (!Hashing.FixedEqualsHex(stored[op.OperationId].Hash, hash)) throw new ApiProblemException(409, "OPERATION_ID_REUSED", "OperationId مستخدم سابقاً لبيانات مختلفة.");
        }
        if (newOps.Length > 0 && request.BaseRevision != school.Revision)
            throw new ApiProblemException(409, "SYNC_REVISION_CONFLICT", $"مراجعة الجهاز {request.BaseRevision} لا تطابق مراجعة الخادم {school.Revision}.");

        var revision = school.Revision;
        var results = new List<SyncOperationResult>(request.Operations.Count);
        string? snapshotHash = null;
        var pushShape = new SyncPushRequest(request.Action, request.SchoolId, request.SecurityToken, request.DeviceId, request.UserId, request.BaseRevision, request.Operations, request.ClientVersion, request.ClientPlatform);
        if (school.StorageVersion == 1)
        {
            var result = await ApplyRecordOperationsAsync(db, tx, schoolId, revision, pushShape, stored, request, ct);
            revision = result.Revision; results.AddRange(result.Operations);
        }
        else
        {
            var snapshot = JsonNode.Parse(await SchoolDocumentStore.LegacySnapshotAsync(db, tx, schoolId, ct)) ?? new JsonObject();
            var touchedRoots = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
            foreach (var op in request.Operations)
            {
                if (stored.TryGetValue(op.OperationId, out var previous)) { results.Add(new(op.OperationId, "DUPLICATE_OPERATION", previous.Revision)); continue; }
                var change = ExtractChange(op.Payload); AddTouchedRoots(touchedRoots, change); JsonDelta.Apply(snapshot, change); revision++;
                var hash = OperationHash(op); await InsertOperationAsync(db, tx, schoolId, pushShape, op, hash, revision, change, ct);
                stored[op.OperationId] = (hash, revision); results.Add(new(op.OperationId, "SUCCESS", revision));
            }
            SnapshotValidator.Validate(snapshot, touchedRoots);
            SnapshotValidator.ValidateYearClose(snapshot, request.OldAcademicYearId, request.NewAcademicYearId, request.ClosingBatchId);
            if (newOps.Length > 0)
            {
                if (touchedRoots.Contains("users")) await SyncAccountsAsync(db, tx, schoolId, snapshot, ct);
                await using var update = db.CreateCommand(); update.Transaction = tx;
                update.CommandText = "UPDATE schools SET snapshot=@snapshot::jsonb,current_revision=@revision,updated_at=now() WHERE id=@id";
                update.Parameters.AddWithValue("snapshot", snapshot.ToJsonString()); update.Parameters.AddWithValue("revision", revision); update.Parameters.AddWithValue("id", schoolId); await update.ExecuteNonQueryAsync(ct);
            }
            snapshotHash = Hashing.Sha256Hex(snapshot.ToJsonString());
        }
        await using (var batch = db.CreateCommand())
        {
            batch.Transaction = tx;
            batch.CommandText = "INSERT INTO year_close_batches(school_id,closing_batch_id,operation_id,old_year_id,new_year_id,user_id,device_id,result_revision,status,created_at,request_hash) VALUES(@school,@batch,@operation,@old,@new,@user,@device,@revision,'completed',now(),@hash)";
            batch.Parameters.AddWithValue("school", schoolId); batch.Parameters.AddWithValue("batch", request.ClosingBatchId); batch.Parameters.AddWithValue("operation", request.OperationId); batch.Parameters.AddWithValue("old", request.OldAcademicYearId); batch.Parameters.AddWithValue("new", request.NewAcademicYearId); batch.Parameters.AddWithValue("user", request.UserId ?? ""); batch.Parameters.AddWithValue("device", request.DeviceId ?? ""); batch.Parameters.AddWithValue("revision", revision); batch.Parameters.AddWithValue("hash", YearCloseHash(request)); await batch.ExecuteNonQueryAsync(ct);
        }
        await tx.CommitAsync(ct);
        return new(true, schoolId, revision, results, "تم اعتماد الإقفال ذرياً على Sync V2 دون تعديل السجلات التاريخية.", snapshotHash);
    }

    internal async Task<object> AdminLoginAsync(AccountLoginRequest request, CancellationToken ct)
    {
        var schoolId = request.SchoolId.Trim().ToUpperInvariant();
        var normalizedUsername = request.Username.Trim().ToLowerInvariant();
        if (string.IsNullOrWhiteSpace(schoolId) || string.IsNullOrWhiteSpace(normalizedUsername) || string.IsNullOrEmpty(request.Password))
            throw new ApiProblemException(400, "LOGIN_FIELDS_REQUIRED", "رمز المدرسة واسم المستخدم وكلمة المرور مطلوبة.");

        await using var db = await database.OpenAsync(ct);
        await using var cmd = db.CreateCommand();
        cmd.CommandText = @"SELECT s.name,s.current_revision,a.password_salt,a.password_hash,a.role,a.is_full_admin,a.payload::text,s.document_storage_version
FROM schools s
JOIN school_accounts a ON a.school_id=s.id
WHERE s.id=@school AND a.username_normalized=@username AND a.active=true
LIMIT 1";
        cmd.Parameters.AddWithValue("school", schoolId);
        cmd.Parameters.AddWithValue("username", normalizedUsername);
        await using var reader = await cmd.ExecuteReaderAsync(ct);
        if (!await reader.ReadAsync(ct)) throw new ApiProblemException(403, "LOGIN_FAILED", "اسم المستخدم أو كلمة المرور غير صحيحة.");

        var schoolName = reader.GetString(0);
        var revision = reader.GetInt64(1);
        var salt = reader.GetString(2);
        var expected = reader.GetString(3);
        var role = reader.GetString(4);
        var isFullAdmin = reader.GetBoolean(5);
        var safePayloadText = reader.GetString(6);

        if (!Hashing.PasswordMatches(salt, expected, request.Password))
            throw new ApiProblemException(403, "LOGIN_FAILED", "اسم المستخدم أو كلمة المرور غير صحيحة.");

        var management = isFullAdmin || new[] { "admin", "manager", "schoolmanager", "مدير", "مدير النظام", "مدير المدرسة" }.Contains(role, StringComparer.OrdinalIgnoreCase);
        if (!management) throw new ApiProblemException(409, "PORTAL_LOGIN_V1_REQUIRED", "تسجيل دخول الطلاب وأولياء الأمور والمعلمين يبقى على V1 مؤقتاً حتى اكتمال نطاق البوابات في V2.");
        RequireStorageMode(reader.GetInt32(7));

        using var safeDoc = JsonDocument.Parse(safePayloadText);
        return new { ok = true, schoolId, schoolName, revision, user = safeDoc.RootElement.Clone(), apiVersion = "2.0" };
    }

    internal static async Task SyncAccountsAsync(NpgsqlConnection db, NpgsqlTransaction tx, string schoolId, JsonNode snapshot, CancellationToken ct, JsonNode? previousSnapshot407 = null)
    {
        // Compare with the stored preimage supplied by the transaction, never a
        // client's claim. An unrelated user edit must not derive every legacy
        // password again. Retain the authoritative login credential only when
        // that same user's legacy password is unchanged; explicit new hashes
        // and changed plaintext still take the normal update path below.
        var priorLegacy407 = new Dictionary<string, string>(StringComparer.Ordinal);
        if (previousSnapshot407?["users"] is JsonArray priorUsers407)
            foreach (var group in priorUsers407.OfType<JsonObject>().GroupBy(u => u["id"]?.ToString() ?? "", StringComparer.Ordinal))
                if (group.Key.Length > 0 && group.Count() == 1 && group.First()["password"]?.ToString() is { Length: > 0 } password407
                    && string.IsNullOrEmpty(group.First()["passwordHash"]?.ToString()))
                    priorLegacy407.Add(group.Key, password407);
        var credentials407 = new Dictionary<string, (string Hash, string Salt)>(StringComparer.Ordinal);
        var ambiguous407 = new HashSet<string>(StringComparer.Ordinal);
        if (priorLegacy407.Count > 0)
        {
            await using var read407 = db.CreateCommand(); read407.Transaction = tx;
            read407.CommandText = "SELECT user_id,password_hash,password_salt FROM school_accounts WHERE school_id=@school AND user_id=ANY(@ids)";
            read407.Parameters.AddWithValue("school", schoolId); read407.Parameters.AddWithValue("ids", priorLegacy407.Keys.ToArray());
            await using var rows407 = await read407.ExecuteReaderAsync(ct);
            while (await rows407.ReadAsync(ct))
            {
                var user407 = rows407.GetString(0);
                if (!credentials407.TryAdd(user407, (rows407.GetString(1), rows407.GetString(2)))) ambiguous407.Add(user407);
            }
            foreach (var user407 in ambiguous407) credentials407.Remove(user407);
        }
        await using (var clear = db.CreateCommand())
        {
            clear.Transaction = tx;
            clear.CommandText = "DELETE FROM school_accounts WHERE school_id=@school";
            clear.Parameters.AddWithValue("school", schoolId);
            await clear.ExecuteNonQueryAsync(ct);
        }

        if (snapshot["users"] is not JsonArray users) return;
        var seenUsernames = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        // One COPY stream replaces thousands of individual INSERT round trips.
        // DELETE/COPY remains atomic inside the caller's school transaction.
        await using var copy = await SchoolBinaryImport.BeginAsync(db, tx, "COPY school_accounts(school_id,user_id,username,username_normalized,display_name,role,branch_id,is_full_admin,active,password_hash,password_salt,payload) FROM STDIN (FORMAT BINARY)", ct);
        foreach (var user in users.OfType<JsonObject>())
        {
            var deletedAt = user["deletedAt"]?.ToString()?.Trim() ?? "";
            if (deletedAt.Length > 0) continue;
            var activeText = user["active"]?.ToString() ?? "";
            if (bool.TryParse(activeText, out var active) && !active) continue;

            var username = user["username"]?.ToString()?.Trim() ?? "";
            if (username.Length == 0) continue;
            var normalizedUsername = username.ToLowerInvariant();
            if (!seenUsernames.Add(normalizedUsername))
                throw new ApiProblemException(409, "ACCOUNT_USERNAME_DUPLICATE", "اسم المستخدم مكرر داخل المدرسة: " + username);

            var userId = user["id"]?.ToString()?.Trim() ?? "";
            if (userId.Length == 0) userId = username;
            var displayName = user["name"]?.ToString()?.Trim() ?? user["displayName"]?.ToString()?.Trim() ?? username;
            var role = user["role"]?.ToString()?.Trim() ?? "";
            var branchId = user["branchId"]?.ToString()?.Trim() ?? "";
            var passwordHash = user["passwordHash"]?.ToString()?.Trim() ?? "";
            var passwordSalt = user["passwordSalt"]?.ToString()?.Trim() ?? "";
            // Import legacy credentials without leaving plaintext in the login index.
            if (passwordHash.Length == 0 && (user["password"]?.ToString() ?? "").Length > 0)
            {
                if (priorLegacy407.TryGetValue(userId, out var oldPassword407) && oldPassword407 == user["password"]!.ToString()
                    && credentials407.TryGetValue(userId, out var existing407) && existing407.Hash.Length > 0)
                { passwordHash = existing407.Hash; passwordSalt = existing407.Salt; }
                else
                {
                    passwordSalt = Convert.ToHexString(System.Security.Cryptography.RandomNumberGenerator.GetBytes(16)).ToLowerInvariant();
                    passwordHash = Hashing.PasswordHash(passwordSalt, user["password"]!.ToString());
                }
            }
            var isFullAdmin = bool.TryParse(user["isFullAdmin"]?.ToString(), out var fullAdmin) && fullAdmin;

            var safeUser = (JsonObject)user.DeepClone();
            foreach (var key in new[] { "password", "passwordHash", "passwordSalt", "pin", "otpSecret", "resetToken", "activationToken" }) safeUser.Remove(key);

            await copy.StartRowAsync(ct);
            await copy.WriteAsync(schoolId, NpgsqlDbType.Text, ct); await copy.WriteAsync(userId, NpgsqlDbType.Text, ct);
            await copy.WriteAsync(username, NpgsqlDbType.Text, ct); await copy.WriteAsync(normalizedUsername, NpgsqlDbType.Text, ct);
            await copy.WriteAsync(displayName, NpgsqlDbType.Text, ct); await copy.WriteAsync(role, NpgsqlDbType.Text, ct); await copy.WriteAsync(branchId, NpgsqlDbType.Text, ct);
            await copy.WriteAsync(isFullAdmin, NpgsqlDbType.Boolean, ct); await copy.WriteAsync(true, NpgsqlDbType.Boolean, ct);
            await copy.WriteAsync(passwordHash, NpgsqlDbType.Text, ct); await copy.WriteAsync(passwordSalt, NpgsqlDbType.Text, ct);
            await copy.WriteAsync(safeUser.ToJsonString(), NpgsqlDbType.Jsonb, ct);
        }
        await copy.CompleteAsync(ct);
    }

    private static void AddTouchedRoots(HashSet<string> roots, JsonElement change)
    {
        var path = JsonDelta.StringPath(change);
        if (path.Count == 0) return;
        if (string.Equals(path[0], "v12", StringComparison.OrdinalIgnoreCase) && path.Count > 1) roots.Add(path[1]);
        else roots.Add(path[0]);
    }

    private static JsonElement ExtractChange(JsonElement payload)
    {
        if (payload.ValueKind == JsonValueKind.Object && payload.TryGetProperty("change", out var inner)) return inner.Clone();
        return payload.Clone();
    }

    private static string OperationHash(SyncOperation op)
    {
        var material = op.EntityType + "\n" + op.EntityId + "\n" + op.OperationType + "\n" + op.Payload.GetRawText();
        return Hashing.Sha256Hex(material);
    }

    private static async Task InsertOperationAsync(NpgsqlConnection db, NpgsqlTransaction tx, string schoolId, SyncPushRequest request, SyncOperation op, string hash, long revision, JsonElement change, CancellationToken ct)
    {
        await using var insert = db.CreateCommand(); insert.Transaction = tx;
        insert.CommandText = "INSERT INTO sync_operations(operation_id,school_id,device_id,user_id,base_revision,result_revision,entity_type,entity_id,operation_type,payload_hash,payload,status,created_at) VALUES(@op,@school,@device,@user,@base,@result,@entity,@entityid,@type,@hash,@payload::jsonb,'completed',now())";
        insert.Parameters.AddWithValue("op", op.OperationId); insert.Parameters.AddWithValue("school", schoolId); insert.Parameters.AddWithValue("device", request.DeviceId ?? ""); insert.Parameters.AddWithValue("user", request.UserId ?? ""); insert.Parameters.AddWithValue("base", request.BaseRevision); insert.Parameters.AddWithValue("result", revision); insert.Parameters.AddWithValue("entity", op.EntityType ?? ""); insert.Parameters.AddWithValue("entityid", op.EntityId ?? ""); insert.Parameters.AddWithValue("type", op.OperationType ?? ""); insert.Parameters.AddWithValue("hash", hash); insert.Parameters.AddWithValue("payload", op.Payload.GetRawText()); await insert.ExecuteNonQueryAsync(ct);
        await using var delta = db.CreateCommand(); delta.Transaction = tx; delta.CommandText = "INSERT INTO sync_changes(school_id,revision,operation_id,change,created_at) VALUES(@school,@revision,@op,@change::jsonb,now())"; delta.Parameters.AddWithValue("school", schoolId); delta.Parameters.AddWithValue("revision", revision); delta.Parameters.AddWithValue("op", op.OperationId); delta.Parameters.AddWithValue("change", change.GetRawText()); await delta.ExecuteNonQueryAsync(ct);
        await using var audit = db.CreateCommand(); audit.Transaction = tx; audit.CommandText = "INSERT INTO audit_log(school_id,revision,operation_id,user_id,device_id,entity_type,entity_id,action,payload,created_at) VALUES(@school,@revision,@op,@user,@device,@entity,@entityid,@action,@payload::jsonb,now())"; audit.Parameters.AddWithValue("school", schoolId); audit.Parameters.AddWithValue("revision", revision); audit.Parameters.AddWithValue("op", op.OperationId); audit.Parameters.AddWithValue("user", request.UserId ?? ""); audit.Parameters.AddWithValue("device", request.DeviceId ?? ""); audit.Parameters.AddWithValue("entity", op.EntityType ?? ""); audit.Parameters.AddWithValue("entityid", op.EntityId ?? ""); audit.Parameters.AddWithValue("action", op.OperationType ?? ""); audit.Parameters.AddWithValue("payload", change.GetRawText()); await audit.ExecuteNonQueryAsync(ct);
    }
}
