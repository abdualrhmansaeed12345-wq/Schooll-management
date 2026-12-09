using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using System.Text.RegularExpressions;
using Npgsql;
using SchoolManagement.SyncApi.Infrastructure;

namespace SchoolManagement.SyncApi.Services;

internal sealed partial class NativeSyncService
{
    private static string CanonicalJson(JsonNode node)
    {
        JsonNode? Sort(JsonNode? n) => n switch {
            JsonObject o => new JsonObject(o.OrderBy(p => p.Key, StringComparer.Ordinal).Select(p => KeyValuePair.Create(p.Key, Sort(p.Value)))),
            JsonArray a => new JsonArray(a.Select(Sort).ToArray()), _ => n?.DeepClone() };
        return Sort(node)!.ToJsonString(new JsonSerializerOptions { Encoder = System.Text.Encodings.Web.JavaScriptEncoder.UnsafeRelaxedJsonEscaping });
    }
    private static JsonArray Diff(JsonObject before, JsonObject after)
    {
        var result = new JsonArray();
        void Walk(JsonNode? a, bool ae, JsonNode? b, bool be, JsonArray path)
        {
            if (ae == be && JsonNode.DeepEquals(a, b)) return;
            if (a is JsonObject ao && b is JsonObject bo)
            { foreach (var key in ao.Select(p => p.Key).Union(bo.Select(p => p.Key))) Walk(ao[key], ao.ContainsKey(key), bo[key], bo.ContainsKey(key), new JsonArray([..path.Select(p => p?.DeepClone()), JsonValue.Create(key)])); return; }
            Dictionary<string, JsonObject>? Keyed(JsonNode? n) {
                if (n is not JsonArray arr) return null; var map = new Dictionary<string, JsonObject>(StringComparer.Ordinal);
                foreach (var item in arr) { if (item is not JsonObject row || row["id"] is null || !map.TryAdd(Text(row,"id"), row)) return null; } return map;
            }
            var am = Keyed(a); var bm = Keyed(b);
            if (!ae && bm is not null)
            { result.Add(new JsonObject { ["path"] = path.DeepClone(), ["beforeExists"] = false, ["before"] = null, ["afterExists"] = true, ["after"] = new JsonArray(), ["ensureCollection"] = true }); am = []; }
            if (am is not null && bm is not null)
            { foreach (var id in am.Keys.Union(bm.Keys)) Walk(am.GetValueOrDefault(id), am.ContainsKey(id), bm.GetValueOrDefault(id), bm.ContainsKey(id), new JsonArray([..path.Select(p => p?.DeepClone()), new JsonObject { ["id"] = id }])); return; }
            result.Add(new JsonObject { ["path"] = path.DeepClone(), ["beforeExists"] = ae, ["before"] = a?.DeepClone(), ["afterExists"] = be, ["after"] = b?.DeepClone() });
        }
        Walk(before, true, after, true, new JsonArray()); return result;
    }
    private static async Task<JsonObject?> ReceiptAsync(NpgsqlConnection db, NpgsqlTransaction tx, Actor actor, string id, CancellationToken ct)
    {
        await using var cmd = Command(db, tx, "SELECT user_id,payload_hash,status,result_revision,error_code FROM native_operations WHERE school_id=@school AND operation_id=@id", ("school", actor.SchoolId), ("id", id));
        await using var reader = await cmd.ExecuteReaderAsync(ct);
        if (!await reader.ReadAsync(ct)) return null;
        if (!reader.IsDBNull(4) && reader.GetString(4)=="OPERATION_RETIRED461")
            throw new ApiProblemException(409,"OPERATION_RETIRED461","ألغي أصل العملية بقرار موثق؛ لا يُعاد إرساله من نسخة قديمة. افتح مراجعة التصحيح لاستعادة أثر القرار.");
        return new() { ["userId"] = reader.GetString(0), ["payloadHash"] = reader.GetString(1), ["status"] = reader.GetString(2), ["revision"] = reader.GetInt64(3) };
    }
    private static async Task SaveReceiptAsync(NpgsqlConnection db, NpgsqlTransaction tx, Actor actor, string id, string device, string hash, string status, long revision, string transaction, CancellationToken ct)
    {
        await using var cmd = Command(db, tx, "INSERT INTO native_operations(school_id,operation_id,device_id,user_id,payload_hash,status,result_revision,transaction_id) VALUES(@school,@id,@device,@user,@hash,@status,@revision,@transaction) ON CONFLICT(school_id,operation_id) DO UPDATE SET status=EXCLUDED.status,result_revision=EXCLUDED.result_revision,error_code=NULL,error_message=NULL,retryable=false", ("school", actor.SchoolId), ("id", id), ("device", device), ("user", actor.UserId), ("hash", hash), ("status", status), ("revision", revision), ("transaction", transaction));
        await cmd.ExecuteNonQueryAsync(ct);
    }
    private static async Task SaveChangesAsync(NpgsqlConnection db, NpgsqlTransaction tx, string school, long revision, JsonArray changes, CancellationToken ct)
    {
        await using var cmd = Command(db, tx, "INSERT INTO native_changes(school_id,revision,changes) VALUES(@school,@revision,@changes::jsonb)", ("school", school), ("revision", revision), ("changes", changes.ToJsonString())); await cmd.ExecuteNonQueryAsync(ct);
    }
    // Prepared fragments update a revision/receipt but no business records.
    // A small metadata JSON document safely fits the original 4MiB budget,
    // even if text escaping expands it. Large/legacy documents use the exact
    // original loader and budget validation without any policy bypass.
    private static async Task SavePreparedRevision458Async(NpgsqlConnection db,NpgsqlTransaction tx,string school,long revision,CancellationToken ct)
    {
        using(SyncPerformance425.Measure("prepared_scope458"))
        {
            await using var shortcut=Command(db,tx,@"
UPDATE schools s SET current_revision=@revision,updated_at=now()
WHERE s.id=@school AND EXISTS (
 SELECT 1 FROM school_documents d WHERE d.school_id=s.id
 AND jsonb_typeof(d.metadata)='object'
 AND octet_length(d.metadata::text)<=262144
)",("school",school),("revision",revision));
            if(await shortcut.ExecuteNonQueryAsync(ct)==1){SyncPerformance425.Count("prepared_fast458");return;}
        }
        SyncPerformance425.Count("prepared_fallback458");
        var store=await SchoolDocumentStore.OpenAsync(db,tx,school,ct);
        await store.SaveAsync(revision,ct);
    }
    private static byte[] Fragment(JsonObject fragment)
    {
        var length = Number(fragment, "contentBytes", -1); var count = Number(fragment, "count", -1); var index = Number(fragment, "index", -1);
        if (Text(fragment,"encoding") != "json-utf8-base64-v1" || length is < 1 or > 40 * 1024 * 1024 || count != (length + 131071) / 131072 || index < 0 || index >= count || Number(fragment,"pieceIndex", -1) is < 0 or >= 10000 || !Regex.IsMatch(Text(fragment,"contentHash"), "^[a-f0-9]{64}$"))
            throw new ApiProblemException(400, "INVALID_PAYLOAD_FRAGMENT", "وصف أجزاء المرفق غير صالح.");
        byte[] bytes; try { bytes = Convert.FromBase64String(Text(fragment,"data")); } catch (FormatException) { throw new ApiProblemException(400, "INVALID_PAYLOAD_FRAGMENT", "ترميز المرفق غير صالح."); }
        if (Convert.ToBase64String(bytes) != Text(fragment,"data") || bytes.Length != Math.Min(131072, length - index * 131072)) throw new ApiProblemException(400, "INVALID_PAYLOAD_FRAGMENT", "حجم الجزء لا يطابق وصفه.");
        return bytes;
    }
    private static JsonArray Assemble(List<JsonObject> parts)
    {
        var changes = new JsonArray(); JsonObject? active = null; using var buffer = new MemoryStream(); var seen = new HashSet<long>(); var nextIndex = 0L;
        foreach (var part in parts)
        {
            if (part["fragment"] is not JsonObject fragment)
            {
                if (active is not null || part["changes"] is not JsonArray ordinary || ordinary.Count > 50) throw new ApiProblemException(409, "INVALID_PAYLOAD_FRAGMENT", "تسلسل المرفق غير مكتمل.");
                foreach (var change in ordinary) changes.Add(change?.DeepClone()); continue;
            }
            var bytes = Fragment(fragment);
            if (Number(fragment,"index") == 0)
            {
                if (active is not null || !seen.Add(Number(fragment,"pieceIndex"))) throw new ApiProblemException(409, "INVALID_PAYLOAD_FRAGMENT", "تكرر جزء المرفق.");
                active = fragment; buffer.SetLength(0); nextIndex = 0;
            }
            if (active is null || Number(fragment,"index") != nextIndex || new[] { "pieceIndex","count","contentBytes","contentHash" }.Any(k => Text(fragment,k) != Text(active,k))) throw new ApiProblemException(409, "INVALID_PAYLOAD_FRAGMENT", "أجزاء المرفق لا تطابق المعاملة.");
            buffer.Write(bytes); nextIndex++;
            if (nextIndex == Number(active,"count"))
            {
                if (buffer.Length != Number(active,"contentBytes") || Hashing.Sha256Hex(buffer.ToArray()) != Text(active,"contentHash")) throw new ApiProblemException(409, "PAYLOAD_FRAGMENT_HASH_MISMATCH", "توقيع المرفق المجمع غير مطابق.");
                var group = JsonNode.Parse(buffer.ToArray()) as JsonArray ?? throw new ApiProblemException(400, "INVALID_FRAGMENT_CHANGES", "المرفق ليس مجموعة تغييرات.");
                if (group.Count > 50) throw new ApiProblemException(400, "OPERATION_TOO_LARGE", "جزء المرفق يتجاوز خمسين تغييرًا.");
                foreach (var change in group) changes.Add(change?.DeepClone()); active = null;
            }
        }
        if (active is not null) throw new ApiProblemException(409, "MISSING_TRANSACTION_PARTS", "لم تكتمل أجزاء المرفق بعد.");
        return changes;
    }
    private async Task<object> PushAsync(JsonObject request, CancellationToken ct)
    {
        if (request["operations"] is not JsonArray operations || operations.Count is < 1 or > 20 || operations.Any(o => o is not JsonObject)) throw new ApiProblemException(400, "INVALID_OPERATION_BATCH", "الدفعة تتطلب من عملية إلى عشرين عملية.");
        var acknowledged = new List<string>(); var rejected = new List<object>(); var results = new List<object>(); long head = 0;
        // One owned connection per transport packet; every operation still has
        // its own transaction, school lock, authentication, receipt and revision.
        await using var db = await database.OpenAsync(ct);
        foreach (var op in operations.OfType<JsonObject>())
        {
            var id = Text(op,"operationId"); var hash = "";
            await using var tx = await db.BeginTransactionAsync(ct);
            var actor = await AuthenticateAsync(db, tx, request, true, ct); RequireAdmin(actor); head = actor.Revision;
            try
            {
                if (!Regex.IsMatch(id,"^(?:OP-[A-Za-z0-9-]{8,120}|[a-f0-9]{64})$")) throw new ApiProblemException(400,"INVALID_OPERATION_ID","معرف العملية غير صالح.");
                if (op["payload"] is not JsonObject payload) throw new ApiProblemException(400,"INVALID_PAYLOAD","محتوى العملية غير صالح.");
                var wire = Text(op,"payloadJson"); if (wire.Length == 0) wire = CanonicalJson(payload);
                if (!JsonNode.DeepEquals(JsonNode.Parse(wire), payload)) throw new ApiProblemException(400,"PAYLOAD_WIRE_MISMATCH","المحتوى المحفوظ لا يطابق العملية.");
                hash = Hashing.Sha256Hex(wire);
                if (!Hashing.FixedEqualsHex(hash, Text(op,"payloadHash"))) throw new ApiProblemException(400,"PAYLOAD_HASH_MISMATCH","توقيع محتوى العملية غير مطابق.");
                var previous = await ReceiptAsync(db, tx, actor, id, ct);
                if (previous is not null)
                {
                    if (Text(previous,"userId") != actor.UserId || Text(previous,"payloadHash") != hash) throw new ApiProblemException(409,"OPERATION_ID_REUSED_WITH_DIFFERENT_PAYLOAD","معرف العملية مستخدم بمحتوى أو حساب آخر.");
                    if (Text(previous,"status") is "Applied" or "Prepared")
                    { acknowledged.Add(id); results.Add(new { operationId = id, status = Text(previous,"status"), serverRevision = Number(previous,"revision"), alreadyApplied = true }); using(SyncPerformance425.Measure("commit"))await tx.CommitAsync(ct); continue; }
                }
                if (Encoding.UTF8.GetByteCount(wire) > 1024 * 1024) throw new ApiProblemException(413,"OPERATION_TOO_LARGE","جزء العملية يتجاوز 1MiB.");
                var baseRevision = Number(op,"baseRevision", -1);
                if (baseRevision < 0 || baseRevision > actor.Revision) throw new ApiProblemException(409,"SYNC_CURSOR_AHEAD","أساس العملية غير صالح.");
                await CheckResetBarrierAsync(db,tx,actor,baseRevision,Text(op,"createdAt"),ct);
                var transaction = Text(payload,"transactionId"); var commit = transaction.Length == 0 || Yes(payload,"commit");
                JsonArray changes;
                if (payload["fragment"] is JsonObject fragment)
                { if (Text(payload,"changes") != "FRAGMENTED_CHANGES_V1" || transaction.Length == 0) throw new ApiProblemException(400,"INVALID_PAYLOAD_FRAGMENT","المرفق يتطلب معاملة كاملة."); Fragment(fragment); changes = []; }
                else changes = payload["changes"] as JsonArray ?? throw new ApiProblemException(400,"INVALID_CHANGES","التغييرات ليست قائمة.");
                if (changes.Count > 50) throw new ApiProblemException(400,"OPERATION_TOO_LARGE","جزء العملية يتجاوز خمسين تغييرًا.");
                if (transaction.Length > 0)
                {
                    if (!Regex.IsMatch(transaction,"^(?:YC|TX)-[A-Za-z0-9-]{8,160}$")) throw new ApiProblemException(400,"INVALID_TRANSACTION_ID","معرف المعاملة غير صالح.");
                    var count = Number(payload,"partCount"); var index = Number(payload,"partIndex", -1);
                    if (count is < 1 or > 10000 || index < 0 || index >= count || commit != (index == count - 1)) throw new ApiProblemException(400,"INVALID_TRANSACTION_PART","وصف أجزاء المعاملة غير صالح.");
                    await using (var insert = Command(db, tx, "INSERT INTO native_transactions(school_id,transaction_id,user_id,device_id,part_count,status) VALUES(@school,@transaction,@user,@device,@count,'Prepared') ON CONFLICT DO NOTHING", ("school", actor.SchoolId), ("transaction",transaction), ("user",actor.UserId), ("device",Text(request,"deviceId")), ("count",(int)count))) await insert.ExecuteNonQueryAsync(ct);
                    await using (var check = Command(db,tx,"SELECT user_id,part_count,status FROM native_transactions WHERE school_id=@school AND transaction_id=@transaction", ("school",actor.SchoolId),("transaction",transaction)))
                    { await using var reader = await check.ExecuteReaderAsync(ct); await reader.ReadAsync(ct); if (reader.GetString(0) != actor.UserId || reader.GetInt32(1) != count || reader.GetString(2) == "Applied") throw new ApiProblemException(409,"TRANSACTION_CONFLICT","المعاملة معتمدة أو تخص مستخدمًا أو عدد أجزاء آخر."); }
                    await using (var insert = Command(db,tx,"INSERT INTO native_parts(school_id,transaction_id,part_index,operation_id,payload,base_revision) VALUES(@school,@transaction,@index,@id,@payload::jsonb,@base) ON CONFLICT DO NOTHING", ("school",actor.SchoolId),("transaction",transaction),("index",(int)index),("id",id),("payload",payload.ToJsonString()),("base",baseRevision)))
                    { if (await insert.ExecuteNonQueryAsync(ct) == 0) throw new ApiProblemException(409,"TRANSACTION_PART_CONFLICT","الجزء محفوظ بمعرف آخر؛ لم يُستبدل."); }
                    if (commit)
                    {
                        var parts = new List<JsonObject>();
                        await using var read = Command(db,tx,"SELECT payload::text,base_revision FROM native_parts WHERE school_id=@school AND transaction_id=@transaction ORDER BY part_index", ("school",actor.SchoolId),("transaction",transaction));
                        await using (var reader = await read.ExecuteReaderAsync(ct)) while (await reader.ReadAsync(ct)) { parts.Add(JsonNode.Parse(reader.GetString(0))!.AsObject()); baseRevision = Math.Min(baseRevision, reader.GetInt64(1)); }
                        if (parts.Count != count) throw new ApiProblemException(409,"MISSING_TRANSACTION_PARTS","لم تصل جميع أجزاء المعاملة بعد.");
                        changes = Assemble(parts);
                    }
                }
                if (commit) changes = PaymentDuplicate427(changes);
                var revision = actor.Revision + 1; var status = commit ? "Applied" : "Prepared";
                SchoolDocumentStore? store = commit ? await SchoolDocumentStore.OpenAsync(db,tx,actor.SchoolId,ct) : null;
                JsonArray committedChanges = [];
                if (commit)
                {
                    if (YearCreationGraph389(changes) || changes.OfType<JsonObject>().Any(c =>
                        c["path"]?[0]?.ToString() == "v12" && c["path"]?[1]?.ToString() is "yearClosings" or "yearReopenings" && !EmptyInitialization(c)))
                        changes = await store!.NormalizeLegacyYearDeltasAsync(changes,ct);
                    var before = await ReadValidationScopeAsync(db,tx,actor,store!,changes,ct,id);
                    var effectiveChanges = await RebaseUsageAsync(db,tx,actor,before,changes,baseRevision,ct);
                    var after = (JsonObject)before.DeepClone(); JsonDelta.ApplyBatch432(after,effectiveChanges.Select(change=>Element(change!)));
                    // The trusted engine verifies the original image but returns
                    // only its canonical side effects. Re-serializing all grades
                    // here would duplicate a large, already verified image.
                    var validationChanges374 = GradeDecision374(changes) ? CompactStorageChanges(before,after,changes) : changes;
                    var firstRunSeedImage504 = CaptureFirstRunSeedImage504(before,after,validationChanges374,actor);
                    validationChanges374 = PrepareBootstrapRuleChanges504(before,after,validationChanges374,actor);
                    var ruleInput=new JsonObject { ["before"] = before.DeepClone(), ["actor"] = actor.User.DeepClone(), ["changes"] = validationChanges374.DeepClone(), ["operationId"] = id, ["serverTime451"] = DateTime.UtcNow.ToString("yyyy-MM-ddTHH:mm:ss.fffZ",System.Globalization.CultureInfo.InvariantCulture), ["compactValidation350"] = true, ["schoolId452"]=actor.SchoolId, ["schoolAdmin452"]=actor.Admin };
                    JsonArray? archivedPrelude453=null;
                    if(YearCreationGraph389(changes))
                    {
                        var scope=await rules.PrepareYearCreation389Async(before,after,effectiveChanges,ct,store!.ReadYearAcademicCohort431Async,actor.User);
                        archivedPrelude453=scope["archivedClasses350"] as JsonArray;
                        ruleInput["before"]=scope["before"]!.DeepClone();
                        ruleInput["yearCreationAfter389"]=YearCreationAfter389(scope["after"]!.AsObject(),effectiveChanges);
                        ruleInput["yearAcademicEvidence389"]=scope["evidence"]!.DeepClone();
                    }
                    else if(changes.OfType<JsonObject>().Any(c=>c["path"]?[0]?.ToString()=="v12"&&(c["path"]?[1]?.ToString() is "yearClosings" or "yearReopenings")&&!EmptyInitialization(c)))
                    {
                        var scope=await rules.PrepareYearLifecycle391Async(before,after,effectiveChanges,ct,store!.ReadYearAcademicCohort431Async);
                        ruleInput["before"]=scope["before"]!.DeepClone();
                        ruleInput["yearLifecycleAfter391"]=YearCreationAfter389(scope["after"]!.AsObject(),effectiveChanges);
                        ruleInput["yearCloseEvidence391"]=scope["evidence"]!.DeepClone();
                    }
                    else ruleInput["after"]=after;
                    if (GradeDecision374(changes)) ruleInput["livePublicationAccounts404"] = await ReadPublicationAccounts404Async(db,tx,actor.SchoolId,ct);
                    if (changes.OfType<JsonObject>().Any(c=>c["path"]?[0]?.ToString()=="bookDistributions"&&!EmptyInitialization(c)))
                        ruleInput["liveNotificationAccounts451"] = await ReadBookNotificationAccounts451Async(db,tx,actor,before,after,changes,ct);
                    if (FeeInvoiceCreate404(changes,out _,out _,out _)) ruleInput["invoiceFeeOnlyScope404"]=true;
                    var validated = await rules.RunAsync("validate",ruleInput,ct);
                    if(archivedPrelude453 is {Count:>0})validated["archivedClasses350"]=archivedPrelude453.DeepClone();
                    ApplyCanonical350(after,validated);
                    AssertFirstRunSeedImage504(after,firstRunSeedImage504);
                    committedChanges = Diff(before,after);
                    await ValidateAndSaveAsync(db,tx,actor,store!,before,after,committedChanges,id,ct,Yes(validated,"lifecycle349"),Yes(validated,"gradeMigration349"),validated["archivedClasses350"] as JsonArray,Text(request,"deviceId"),Yes(validated,"historicalImport452"));
                    if (transaction.Length > 0)
                    {
                        await using (var applied = Command(db,tx,"UPDATE native_transactions SET status='Applied' WHERE school_id=@school AND transaction_id=@transaction; UPDATE native_operations SET status='Applied' WHERE school_id=@school AND transaction_id=@transaction AND status='Prepared'; DELETE FROM native_parts WHERE school_id=@school AND transaction_id=@transaction", ("school",actor.SchoolId),("transaction",transaction))) await applied.ExecuteNonQueryAsync(ct);
                    }
                }
                else await SavePreparedRevision458Async(db,tx,actor.SchoolId,revision,ct);
                await SaveChangesAsync(db,tx,actor.SchoolId,revision,committedChanges,ct);
                await SaveReceiptAsync(db,tx,actor,id,Text(request,"deviceId"),hash,status,revision,transaction,ct);
                using(SyncPerformance425.Measure("commit"))await tx.CommitAsync(ct); head = revision; acknowledged.Add(id); results.Add(new { operationId = id, status, serverRevision = revision, alreadyApplied = false });
            }
            catch (ApiProblemException ex)
            {
                await tx.RollbackAsync(ct);
                var retryable = ex.Code is "MISSING_TRANSACTION_PARTS" or "RULE_TIME_BUDGET_EXCEEDED" || ex.Code == "BUSINESS_RULE_REJECTED" && ex.Message == "مرجع سجل التدقيق السابق لم يصل بعد؛ العملية محفوظة لإعادة المحاولة.";
                rejected.Add(new { operationId = id, errorCode = ex.Code, message = ex.Message, retryable });
                if (hash.Length == 64 && Regex.IsMatch(id,"^(?:OP-[A-Za-z0-9-]{8,120}|[a-f0-9]{64})$"))
                {
                    await using var failedTx = await db.BeginTransactionAsync(ct);
                    // Rollback released the school lock; keep the same school-first lock order
                    // as successful pushes before inserting the durable rejection receipt.
                    await using (var schoolLock = Command(db,failedTx,"SELECT id FROM schools WHERE id=@school FOR UPDATE",("school",actor.SchoolId)))
                        await schoolLock.ExecuteScalarAsync(ct);
                    await using var failed = Command(db,failedTx,"INSERT INTO native_operations(school_id,operation_id,device_id,user_id,payload_hash,status,result_revision,error_code,error_message,retryable) VALUES(@school,@id,@device,@user,@hash,'Failed',0,@code,@message,@retryable) ON CONFLICT(school_id,operation_id) DO UPDATE SET error_code=EXCLUDED.error_code,error_message=EXCLUDED.error_message,retryable=EXCLUDED.retryable WHERE native_operations.status='Failed' AND coalesce(native_operations.error_code,'')<>'OPERATION_RETIRED461' AND native_operations.user_id=EXCLUDED.user_id AND native_operations.payload_hash=EXCLUDED.payload_hash", ("school",actor.SchoolId),("id",id),("device",Text(request,"deviceId")),("user",actor.UserId),("hash",hash),("code",ex.Code),("message",ex.Message),("retryable",retryable));
                    await failed.ExecuteNonQueryAsync(ct); await failedTx.CommitAsync(ct);
                }
            }
        }
        return new { ok = true, schoolId = Text(request,"schoolId").Trim().ToUpperInvariant(), acknowledgedOperationIds = acknowledged, rejectedOperations = rejected, operations = results, serverRevision = head, revision = head };
    }
    private static bool YearCreationGraph389(JsonArray changes)
    {
        var rows=changes.OfType<JsonObject>().ToArray();
        return rows.Any(c=>c["path"]?[0]?.ToString()=="years")&&rows.Any(c=>!EmptyInitialization(c)&&c["path"]?[0]?.ToString() is "yearSnapshots" or "yearTransitions")&&
            !rows.Any(c=>!EmptyInitialization(c)&&(c["path"]?[0]?.ToString()=="openingBalances"||c["path"]?[0]?.ToString()=="v12"&&c["path"]?[1]?.ToString() is "yearClosings" or "yearReopenings" or "yearClosingReports" or "inventoryCarryForwards"));
    }
    private static JsonObject YearCreationAfter389(JsonObject after,JsonArray changes)
    {
        // This envelope comes from the already applied trusted transaction image,
        // never from a client-supplied after snapshot or a protocol replacement.
        var paths=changes.OfType<JsonObject>().Select(c=>c["path"]!.AsArray()).Where(p=>p.Count>0)
            .Select(p=>p[0]?.ToString()=="v12"&&p.Count>1?new[]{"v12",p[1]!.ToString()}:new[]{p[0]!.ToString()})
            .GroupBy(path=>SchoolDocumentStore.Key(path)).Select(group=>group.First()).ToArray();
        var fields=new JsonArray();
        foreach(var path in paths)
        {
            var parent=path.Length==1?after:after[path[0]] as JsonObject;
            var exists=parent?.ContainsKey(path[^1])==true;
            fields.Add(new JsonObject{["path"]=new JsonArray(path.Select(value=>(JsonNode?)JsonValue.Create(value)).ToArray()),["exists"]=exists,["value"]=exists?parent![path[^1]]?.DeepClone():null});
        }
        return new JsonObject{["fields"]=fields};
    }
    private static void ApplyCanonical350(JsonObject after,JsonObject validated)
    {
        foreach(var canonical in validated["canonicalChanges350"]!.AsArray().OfType<JsonObject>()) {
            var path=canonical["path"]!.AsArray();
            var yearReference391=false;
            if(Yes(validated,"lifecycle349")&&Yes(validated,"yearLinkCorrection391")&&path.Count==4&&path[0]?.ToString()=="v12"&&path[2] is JsonObject&&Yes(canonical,"beforeExists")&&Yes(canonical,"afterExists"))
            {
                if(path[1]?.ToString()=="journalLines"&&path[3]?.ToString()=="openingBalanceId326"&&canonical["before"] is JsonValue&&canonical["after"] is JsonValue)yearReference391=true;
                if(path[1]?.ToString()=="yearClosings"&&path[3]?.ToString()=="openingBalanceIds"&&canonical["before"] is JsonArray oldIds&&canonical["after"] is JsonArray newIds&&oldIds.Count==newIds.Count&&oldIds.All(i=>i is JsonValue)&&newIds.All(i=>i is JsonValue))yearReference391=true;
                if(path[1]?.ToString()=="yearClosingReports"&&path[3]?.ToString()=="openingBalances"&&canonical["before"] is JsonArray oldRows&&canonical["after"] is JsonArray newRows&&oldRows.Count==newRows.Count)
                {
                    yearReference391=true;
                    for(var i=0;i<oldRows.Count;i++)
                    {
                        if(oldRows[i] is not JsonObject oldRow||newRows[i] is not JsonObject newRow){yearReference391=false;break;}
                        var a=(JsonObject)oldRow.DeepClone();var b=(JsonObject)newRow.DeepClone();a.Remove("id");b.Remove("id");
                        if(!JsonNode.DeepEquals(a,b)){yearReference391=false;break;}
                    }
                }
            }
            var registrationRevision397=false;
            if(Yes(validated,"registrationPeriod391")&&Yes(validated,"registrationRevision397")&&path.Count==4&&path[0]?.ToString()=="v12"&&path[1]?.ToString()=="registrationPeriods"&&path[2] is JsonObject identity397&&identity397.Count==1&&path[3]?.ToString()=="operationRevision"&&Yes(canonical,"beforeExists")&&Yes(canonical,"afterExists")&&canonical["before"] is JsonValue previous397&&previous397.TryGetValue<long>(out var old397)&&old397>=1&&old397<9007199254740991L&&canonical["after"] is JsonValue next397&&next397.TryGetValue<long>(out var new397)&&new397==old397+1)
            {
                var period397=(after["v12"]?["registrationPeriods"] as JsonArray)?.OfType<JsonObject>().SingleOrDefault(r=>Text(r,"id")==Text(identity397,"id"));
                registrationRevision397=period397 is not null&&JsonNode.DeepEquals(period397["operationRevision"],canonical["before"])&&Text(period397,"deviceOperationId").Length>0&&
                    (after["v12"]?["operationLedger"] as JsonArray)?.OfType<JsonObject>().Count(r=>Text(r,"table")=="v12.registrationPeriods"&&Text(r,"recordId")==Text(period397,"id")&&Text(r,"kind")=="settings"&&Text(r,"action")=="update"&&Number(r,"revision")==new397&&Text(r,"id")==Text(period397,"deviceOperationId")+":"+new397)==1;
            }
            if(!(yearReference391||registrationRevision397||AttachmentTimestampCorrection454(after,validated,canonical)||path[0]?.ToString() is "teachers" or "classSubjects" or "classCurricula" or "transportTripEvents292" or "transportGps292" || path.Count>1 && path[0]?.ToString()=="v12" && path[1]?.ToString()=="notifications"))
                throw new ApiProblemException(409,"RULE_OUTPUT_SCOPE_INVALID","خرج التحقق تجاوز نطاق التصحيح الداخلي؛ لم تُعتمد العملية.");
            JsonDelta.Apply(after,Element(canonical));
        }
    }
}
