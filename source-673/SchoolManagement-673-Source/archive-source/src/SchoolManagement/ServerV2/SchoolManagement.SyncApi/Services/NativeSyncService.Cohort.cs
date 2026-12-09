using System.Text;
using System.Text.Json.Nodes;
using System.Text.RegularExpressions;
using Npgsql;
using SchoolManagement.SyncApi.Infrastructure;

namespace SchoolManagement.SyncApi.Services;

internal sealed partial class NativeSyncService
{
    // Optional ACK317 extension for immutable groups whose audit dependencies
    // form one cycle. Every original is checked, guarded and committed together.
    // No receipt is inferred from another part or from a pending audit witness.
    private async Task<object> PushAuditCohortAsync(JsonObject request, CancellationToken ct)
    {
        var attendance492 = Yes(request, "atomicAttendanceCohort492");
        var extended455=request.ContainsKey("preparedOperations455");
        if (attendance492 && (Yes(request, "atomicAuditCohort348") || extended455 || request.ContainsKey("auditCohortOrder455")))
            throw InvalidAttendanceCohort492();
        if (request["operations"] is not JsonArray operations || operations.Count < (extended455?1:2) || operations.Count > 20 || operations.Any(o => o is not JsonObject))
            throw new ApiProblemException(400,"INVALID_AUDIT_COHORT","دفعة التدقيق تتطلب جميع أجزائها ضمن حد عشرين عملية.");
        await using var db = await database.OpenAsync(ct);
        await using var tx = await db.BeginTransactionAsync(ct);
        var actor = await AuthenticateAsync(db,tx,request,true,ct); RequireAdmin(actor);
        var device = Text(request,"deviceId");
        if (device.Length is < 1 or > 200) throw new ApiProblemException(400,"INVALID_DEVICE_ID","هوية الجهاز مطلوبة لدفعة التدقيق.");
        var ids = new HashSet<string>(StringComparer.Ordinal);
        var originals = new List<(JsonObject Op, JsonObject Payload, string Id, string Hash, string Transaction, JsonObject? Receipt)>();
        long bytes455=0;
        foreach (var op in operations.OfType<JsonObject>())
        {
            var id = Text(op,"operationId");
            if (!Regex.IsMatch(id,"^(?:OP-[A-Za-z0-9-]{8,120}|[a-f0-9]{64})$") || !ids.Add(id))
                throw new ApiProblemException(400,"INVALID_OPERATION_ID","معرفات دفعة التدقيق غير صالحة أو مكررة.");
            if (op["payload"] is not JsonObject payload) throw new ApiProblemException(400,"INVALID_PAYLOAD","محتوى العملية غير صالح.");
            if (attendance492 && (payload.Count != 1 || payload["changes"] is not JsonArray attendanceChanges492
                || attendanceChanges492.Count is < 1 or > 50 || op.ContainsKey("yearCloseTransactionId")))
                throw InvalidAttendanceCohort492();
            var wire = Text(op,"payloadJson");
            if (wire.Length == 0 || Encoding.UTF8.GetByteCount(wire) > 1024 * 1024)
                throw new ApiProblemException(413,"OPERATION_TOO_LARGE","يلزم أصل الجزء المحفوظ ضمن حد 1MiB.");
            bytes455+=Encoding.UTF8.GetByteCount(wire);
            if (!JsonNode.DeepEquals(JsonNode.Parse(wire),payload)) throw new ApiProblemException(400,"PAYLOAD_WIRE_MISMATCH","المحتوى المحفوظ لا يطابق العملية.");
            var hash = Hashing.Sha256Hex(wire);
            if (!Hashing.FixedEqualsHex(hash,Text(op,"payloadHash"))) throw new ApiProblemException(400,"PAYLOAD_HASH_MISMATCH","توقيع محتوى العملية غير مطابق.");
            var baseRevision = Number(op,"baseRevision",-1);
            if (baseRevision < 0 || baseRevision > actor.Revision) throw new ApiProblemException(409,"SYNC_CURSOR_AHEAD","أساس العملية غير صالح.");
            await CheckResetBarrierAsync(db,tx,actor,baseRevision,Text(op,"createdAt"),ct);
            var receipt = await ReceiptAsync(db,tx,actor,id,ct);
            if (receipt is not null && (Text(receipt,"userId") != actor.UserId || Text(receipt,"payloadHash") != hash))
                throw new ApiProblemException(409,"OPERATION_ID_REUSED_WITH_DIFFERENT_PAYLOAD","معرف العملية مستخدم بمحتوى أو حساب آخر.");
            if (attendance492 && receipt is not null)
            {
                await using var owner492 = Command(db, tx,
                    "SELECT device_id,error_code,error_message FROM native_operations WHERE school_id=@school AND operation_id=@id",
                    ("school", actor.SchoolId), ("id", id));
                await using var existing492 = await owner492.ExecuteReaderAsync(ct);
                if (!await existing492.ReadAsync(ct) || existing492.GetString(0) != device
                    || Text(receipt, "status") is not ("Applied" or "Failed"))
                    throw new ApiProblemException(409, "ATTENDANCE_COHORT_IDENTITY_MISMATCH",
                        "إيصالات التحضير لا تخص الجهاز الأصلي أو حالتها غير قابلة للاسترداد؛ بقيت محفوظة.");
                if (Text(receipt, "status") == "Failed" && !LegacyAttendanceFailure492(
                    existing492.IsDBNull(1) ? "" : existing492.GetString(1), existing492.IsDBNull(2) ? "" : existing492.GetString(2)))
                    throw new ApiProblemException(409, "ATTENDANCE_COHORT_REVIEW_REQUIRED",
                        "رفض التحضير السابق ليس ناتجًا عن التقسيم القديم المعروف؛ يلزم تصحيح السبب دون تغيير الأصول.");
            }
            var transaction = Text(payload,"transactionId");
            if (transaction.Length > 0 && !Regex.IsMatch(transaction,"^(?:YC|TX)-[A-Za-z0-9-]{8,160}$"))
                throw new ApiProblemException(400,"INVALID_TRANSACTION_ID","معرف المعاملة غير صالح.");
            originals.Add((op,payload,id,hash,transaction,receipt));
        }
        if(extended455)
        {
            if(request["preparedOperations455"] is not JsonArray refs || refs.Count is < 1 or > 9999 || originals.Count+refs.Count>10000)
                throw new ApiProblemException(400,"INVALID_PREPARED_COHORT","مراجع الأجزاء المحفوظة غير صالحة.");
            // Prefetch at most 50 ORIGINAL receipts per query. The school row
            // remains locked throughout this transaction and EVERY reference
            // retains its original device/user/hash/revision/reset checks.
            using(SyncPerformance425.Measure("cohort_ref_lookups460"))
            for(var offset460=0;offset460<refs.Count;offset460+=50)
            {
                var group460=refs.Skip(offset460).Take(50).Select(v=>v as JsonObject
                    ?? throw new ApiProblemException(400,"INVALID_PREPARED_COHORT","مرجع الجزء غير صالح.")).ToArray();
                var keys460=new string[group460.Length];
                for(var i=0;i<group460.Length;i++)
                {
                    var id=Text(group460[i],"operationId");var hash=Text(group460[i],"payloadHash");
                    if(!Regex.IsMatch(id,"^(?:OP-[A-Za-z0-9-]{8,120}|[a-f0-9]{64})$")
                        ||!Regex.IsMatch(hash,"^[a-f0-9]{64}$")||!ids.Add(id))
                        throw new ApiProblemException(400,"INVALID_PREPARED_COHORT","هوية الجزء أو بصمته مكررة أو غير صالحة.");
                    keys460[i]=id;
                }
                var fetched460=new Dictionary<string,(string UserId,string DeviceId,string Hash,string Status,long Revision,DateTime Created,string? Stored,long? Base)>(StringComparer.Ordinal);
                await using(var lookup=Command(db,tx,@"SELECT o.operation_id,o.user_id,o.device_id,o.payload_hash,o.status,o.result_revision,o.created_at,p.payload::text,p.base_revision
FROM native_operations o LEFT JOIN native_parts p ON p.school_id=o.school_id AND p.operation_id=o.operation_id
WHERE o.school_id=@school AND o.operation_id=ANY(@ids)",
                    ("school",actor.SchoolId),("ids",keys460)))
                {
                    SyncPerformance425.Count("cohort_lookup_queries460");
                    await using var reader=await lookup.ExecuteReaderAsync(ct);
                    while(await reader.ReadAsync(ct))
                    {
                        var status=reader.GetString(4);
                        var stored=status=="Prepared"&&!reader.IsDBNull(7)?reader.GetString(7):null;
                        if(stored is not null)
                        {
                            bytes455+=Encoding.UTF8.GetByteCount(stored);
                            if(bytes455>40L*1024*1024)
                                throw new ApiProblemException(413,"AUDIT_COHORT_TOO_LARGE","أصول دفعة التدقيق تتجاوز ميزانية40MiB؛ بقيت محفوظة.");
                        }
                        if(!fetched460.TryAdd(reader.GetString(0),
                            (reader.GetString(1),reader.GetString(2),reader.GetString(3),status,reader.GetInt64(5),
                            reader.GetDateTime(6),stored,reader.IsDBNull(8)?null:reader.GetInt64(8))))
                            throw new ApiProblemException(409,"PREPARED_COHORT_IDENTITY_MISMATCH","إيصال الجزء مكرر في تخزين المدرسة.");
                    }
                }
                foreach(var reference in group460)
                {
                    var id=Text(reference,"operationId");var hash=Text(reference,"payloadHash");
                    if(!fetched460.TryGetValue(id,out var item460)||item460.UserId!=actor.UserId
                        ||item460.DeviceId!=device||!Hashing.FixedEqualsHex(item460.Hash,hash))
                        throw new ApiProblemException(409,"PREPARED_COHORT_IDENTITY_MISMATCH","إيصال الجزء لا يطابق المدرسة والمنفذ والجهاز والبصمة الأصلية.");
                    var status=item460.Status;var preparedRevision455=item460.Revision;
                    if(status is not ("Prepared" or "Applied")||preparedRevision455<1)
                        throw new ApiProblemException(409,"PREPARED_COHORT_NOT_RECEIVED","الجزء يحتاج إيصال استلام أصليًا مثبتًا.");
                    var receipt=new JsonObject{["userId"]=actor.UserId,["payloadHash"]=hash,["status"]=status,["revision"]=preparedRevision455};
                    var created=item460.Created.ToUniversalTime().ToString("O",System.Globalization.CultureInfo.InvariantCulture);
                    JsonObject payload;long baseRevision;
                    if(status=="Applied"){payload=new JsonObject();baseRevision=0;}
                    else
                    {
                        if(item460.Stored is null||item460.Base is null)
                            throw new ApiProblemException(409,"MISSING_TRANSACTION_PARTS","أصل الجزء المستلم غير موجود؛ لم يُنشأ بدل منه.");
                        payload=JsonNode.Parse(item460.Stored)!.AsObject();baseRevision=item460.Base.Value;
                        if(Text(payload,"transactionId").Length==0||Yes(payload,"commit")
                           ||Number(payload,"partIndex",-1)<0||Number(payload,"partIndex")>=Number(payload,"partCount")-1)
                            throw new ApiProblemException(409,"INVALID_PREPARED_COHORT","المراجع تقبل الأجزاء غير النهائية المستلمة فقط.");
                    }
                    if(status=="Prepared")await CheckResetBarrierAsync(db,tx,actor,baseRevision,created,ct);
                    originals.Add((new JsonObject{["operationId"]=id,["baseRevision"]=baseRevision},payload,id,hash,Text(payload,"transactionId"),receipt));
                }
            }
            if(request["auditCohortOrder455"] is not JsonArray order||order.Count!=originals.Count||order.Any(v=>v is not JsonValue)||order.Select(v=>v!.ToString()).Distinct(StringComparer.Ordinal).Count()!=originals.Count||order.Any(v=>!ids.Contains(v!.ToString())))throw new ApiProblemException(400,"INVALID_PREPARED_COHORT","ترتيب الأصول الكامل لا يطابق مراجع الدفعة.");
            var positions=order.Select((v,i)=>(Id:v!.ToString(),Index:i)).ToDictionary(v=>v.Id,v=>v.Index,StringComparer.Ordinal);originals=originals.OrderBy(o=>positions[o.Id]).ToList();
        }
        if (attendance492)
        {
            if (originals.Select(o => Number(o.Op, "baseRevision")).Distinct().Count() != 1) throw InvalidAttendanceCohort492();
            var originalChanges492 = new JsonArray();
            foreach (var original492 in originals) foreach (var change492 in (JsonArray)original492.Payload["changes"]!)
                originalChanges492.Add(change492?.DeepClone());
            ValidateAttendanceEnvelope492(originalChanges492, actor.UserId);
        }
        var applied = originals.Count(o=>Text(o.Receipt,"status")=="Applied");
        if (applied>0)
        {
            if (applied!=originals.Count || originals.Any(o=>Number(o.Receipt,"revision")<=0) || originals.Select(o=>Number(o.Receipt,"revision")).Distinct().Count()!=1)
                throw new ApiProblemException(409,"AUDIT_COHORT_PARTIALLY_APPLIED","بعض أصول الدفعة اعتمدت بمعاملة أخرى؛ يلزم مراجعة الحالة دون إعادة الأثر.");
            await tx.CommitAsync(ct);
            return new {ok=true,schoolId=actor.SchoolId,acknowledgedOperationIds=originals.Select(o=>o.Id),rejectedOperations=Array.Empty<object>(),operations=originals.Select(o=>new {operationId=o.Id,status="Applied",serverRevision=Number(o.Receipt,"revision"),alreadyApplied=true}),serverRevision=actor.Revision,revision=actor.Revision};
        }
        var units = originals.GroupBy(o=>o.Transaction.Length>0?o.Transaction:o.Id).ToList();
        if (units.Count < 2) throw new ApiProblemException(400,"INVALID_AUDIT_COHORT","دفعة التدقيق تحتاج مجموعات مترابطة أصلية.");
        var assembled = new List<JsonArray>();
        foreach (var unit in units)
        {
            var first = unit.First(); var parts = unit.ToList();
            if (first.Transaction.Length == 0)
            {
                if (parts.Count != 1 || first.Payload["changes"] is not JsonArray ordinary || ordinary.Count > 50 || first.Payload.ContainsKey("fragment"))
                    throw new ApiProblemException(400,"INVALID_CHANGES","المجموعة المستقلة لا تحتوي تغييرات صالحة.");
                assembled.Add(ordinary.DeepClone().AsArray()); continue;
            }
            var count = Number(first.Payload,"partCount");
            if (count != parts.Count || count < 1 || count > (extended455?10000:20))
                throw new ApiProblemException(409,"MISSING_TRANSACTION_PARTS","يلزم إرسال جميع أجزاء المجموعات الأصلية معًا.");
            for (var i=0;i<parts.Count;i++)
                if (Number(parts[i].Payload,"partCount") != count || Number(parts[i].Payload,"partIndex",-1) != i || Yes(parts[i].Payload,"commit") != (i==count-1))
                    throw new ApiProblemException(400,"INVALID_TRANSACTION_PART","ترتيب أجزاء المجموعة الأصلية غير صالح.");
            await using (var check = Command(db,tx,"SELECT user_id,device_id,part_count FROM native_transactions WHERE school_id=@school AND transaction_id=@transaction",("school",actor.SchoolId),("transaction",first.Transaction)))
            {
                await using var reader = await check.ExecuteReaderAsync(ct);
                if (await reader.ReadAsync(ct) && (reader.GetString(0)!=actor.UserId || reader.GetString(1)!=device || reader.GetInt32(2)!=count))
                    throw new ApiProblemException(409,"TRANSACTION_CONFLICT","المجموعة المحفوظة تخص منفذًا أو جهازًا أو عدد أجزاء آخر.");
            }
            await using (var check = Command(db,tx,"SELECT part_index,operation_id,payload::text,base_revision FROM native_parts WHERE school_id=@school AND transaction_id=@transaction",("school",actor.SchoolId),("transaction",first.Transaction)))
            {
                await using var reader = await check.ExecuteReaderAsync(ct);
                while (await reader.ReadAsync(ct))
                {
                    var i=reader.GetInt32(0);
                    if (i<0 || i>=parts.Count || reader.GetString(1)!=parts[i].Id || !JsonNode.DeepEquals(JsonNode.Parse(reader.GetString(2)),parts[i].Payload) || reader.GetInt64(3)!=Number(parts[i].Op,"baseRevision"))
                        throw new ApiProblemException(409,"TRANSACTION_PART_CONFLICT","أصل جزء محفوظ لا يطابق الدفعة؛ لم يستبدل.");
                }
            }
            assembled.Add(Assemble(parts.Select(o=>o.Payload).ToList()));
        }
        // Audit recovery still requires the original strongly connected component.
        // Attendance recovery instead has a separate narrow scope gate below;
        // it never permits unrelated financial, grade or administrative writes.
        if (!attendance492)
        {
        var owner = new Dictionary<string,int>(StringComparer.Ordinal);
        var dependencies = assembled.Select(_=>new HashSet<int>()).ToArray();
        for (var i=0;i<assembled.Count;i++) foreach (var c in assembled[i].OfType<JsonObject>())
            if (c["path"] is JsonArray p && p.Count==3 && p[0]?.ToString()=="v12" && p[1]?.ToString()=="auditChain" && c["after"] is JsonObject row)
            {
                var hash=Text(row,"hash");
                if (hash.Length==0 || !owner.TryAdd(hash,i)) throw new ApiProblemException(409,"AUDIT_COHORT_AMBIGUOUS","بصمات التدقيق في الدفعة مفقودة أو مكررة.");
            }
        for (var i=0;i<assembled.Count;i++) foreach (var c in assembled[i].OfType<JsonObject>())
            if (c["path"] is JsonArray p && p.Count==3 && p[0]?.ToString()=="v12" && p[1]?.ToString()=="auditChain" && c["after"] is JsonObject row && owner.TryGetValue(Text(row,"prev"),out var previous) && previous!=i) dependencies[i].Add(previous);
        for (var start=0;start<assembled.Count;start++)
        {
            var seen=new HashSet<int>(); var stack=new Stack<int>(); stack.Push(start);
            while (stack.TryPop(out var i)) if (seen.Add(i)) foreach(var d in dependencies[i]) stack.Push(d);
            if (seen.Count!=assembled.Count) throw new ApiProblemException(409,"AUDIT_COHORT_NOT_CYCLIC","المجموعات ليست دورة تدقيق كاملة؛ أرسل المجموعات المستقلة بالطريقة المعتادة.");
        }
        }
        var changes = new JsonArray(); foreach(var group in assembled)foreach(var c in group)changes.Add(c?.DeepClone());
        if (changes.Count>10000) throw new ApiProblemException(413,"AUDIT_COHORT_TOO_LARGE","دفعة التدقيق تجاوزت حد التحقق المتزامن؛ الأصول محفوظة.");
        var store=await SchoolDocumentStore.OpenAsync(db,tx,actor.SchoolId,ct);
        var before=await ReadValidationScopeAsync(db,tx,actor,store,changes,ct);
        var effective=await RebaseUsageAsync(db,tx,actor,before,changes,originals.Min(o=>Number(o.Op,"baseRevision")),ct);
        // Keep append order equal to the actual audit chain. Group order may
        // be A(first,last), B(middle); persisting that order strands the tail
        // used by the next offline action after a download/restart.
        var additions=effective.OfType<JsonObject>().Where(c=>c["path"] is JsonArray p && p.Count==3 && p[0]?.ToString()=="v12" && p[1]?.ToString()=="auditChain").ToList();
        var available=NestedRows(before,"auditChain").Select(r=>Text(r,"hash")).ToHashSet(StringComparer.Ordinal);
        var ordered=new Queue<JsonObject>();var waiting=additions.ToList();
        while(waiting.Count>0)
        {
            var ready=waiting.Where(c=>Text(c["after"],"prev").Length==0 || available.Contains(Text(c["after"],"prev"))).ToList();
            if(ready.Count==0)throw new ApiProblemException(409,"BUSINESS_RULE_REJECTED","مرجع سجل التدقيق السابق لم يصل بعد؛ العملية محفوظة لإعادة المحاولة.");
            foreach(var c in ready){ordered.Enqueue(c);available.Add(Text(c["after"],"hash"));waiting.Remove(c);}
        }
        var auditSet=additions.ToHashSet();var after=before.DeepClone().AsObject();
        foreach(var c in effective)JsonDelta.Apply(after,Element(c is JsonObject o && auditSet.Contains(o)?ordered.Dequeue():c!));
        if (attendance492) ValidateAttendanceCohort492(before, after, effective, actor.UserId);
        var firstRunSeedImage504=CaptureFirstRunSeedImage504(before,after,changes,actor);
        var bootstrapRuleChanges504=PrepareBootstrapRuleChanges504(before,after,changes,actor);
        var ruleInput=new JsonObject {["before"]=before.DeepClone(),["after"]=after,["actor"]=actor.User.DeepClone(),["changes"]=bootstrapRuleChanges504.DeepClone(),["operationId"]=originals[0].Id,["compactValidation350"]=true, ["schoolId452"]=actor.SchoolId, ["schoolAdmin452"]=actor.Admin, ["serverTime451"]=DateTime.UtcNow.ToString("yyyy-MM-ddTHH:mm:ss.fffZ",System.Globalization.CultureInfo.InvariantCulture)};
        JsonArray? archived455=null;
        if(YearCreationGraph389(changes))
        {
            var scope=await rules.PrepareYearCreation389Async(before,after,effective,ct,store.ReadYearAcademicCohort431Async,actor.User);
            ruleInput["before"]=scope["before"]!.DeepClone();ruleInput.Remove("after");ruleInput["yearCreationAfter389"]=YearCreationAfter389(scope["after"]!.AsObject(),effective);ruleInput["yearAcademicEvidence389"]=scope["evidence"]!.DeepClone();archived455=scope["archivedClasses350"] as JsonArray;
        }
        else if(changes.OfType<JsonObject>().Any(c=>c["path"]?[0]?.ToString()=="v12"&&(c["path"]?[1]?.ToString() is "yearClosings" or "yearReopenings")&&!EmptyInitialization(c)))
        {
            var scope=await rules.PrepareYearLifecycle391Async(before,after,effective,ct,store.ReadYearAcademicCohort431Async);
            ruleInput["before"]=scope["before"]!.DeepClone();ruleInput.Remove("after");ruleInput["yearLifecycleAfter391"]=YearCreationAfter389(scope["after"]!.AsObject(),effective);ruleInput["yearCloseEvidence391"]=scope["evidence"]!.DeepClone();
        }
        if (GradeDecision374(changes)) ruleInput["livePublicationAccounts404"]=await ReadPublicationAccounts404Async(db,tx,actor.SchoolId,ct);
        if (FeeInvoiceCreate404(changes,out _,out _,out _)) ruleInput["invoiceFeeOnlyScope404"]=true;
        var validated=await rules.RunAsync("validate",ruleInput,ct);
        if(archived455 is {Count:>0})validated["archivedClasses350"]=archived455.DeepClone();
        ApplyCanonical350(after,validated);AssertFirstRunSeedImage504(after,firstRunSeedImage504);var committed=Diff(before,after);
        await ValidateAndSaveAsync(db,tx,actor,store,before,after,committed,originals[0].Id,ct,Yes(validated,"lifecycle349"),Yes(validated,"gradeMigration349"),validated["archivedClasses350"] as JsonArray,device,Yes(validated,"historicalImport452"));
        var revision=actor.Revision+1;
        foreach(var unit in units.Where(u=>u.First().Transaction.Length>0))
        {
            await using var save=Command(db,tx,"INSERT INTO native_transactions(school_id,transaction_id,user_id,device_id,part_count,status) VALUES(@school,@transaction,@user,@device,@count,'Applied') ON CONFLICT(school_id,transaction_id) DO UPDATE SET status='Applied'; DELETE FROM native_parts WHERE school_id=@school AND transaction_id=@transaction",("school",actor.SchoolId),("transaction",unit.First().Transaction),("user",actor.UserId),("device",device),("count",unit.Count()));
            await save.ExecuteNonQueryAsync(ct);
        }
        // A verified audit cohort is one atomic SQL transaction. Persist the
        // ORIGINAL individual hash-bound receipts with one set-based command.
        // No synthetic receipts, changed IDs, or skipped business validation.
        using(SyncPerformance425.Measure("cohort_receipts460"))
        {
            await using var receiptBatch460=Command(db,tx,@"INSERT INTO native_operations
(school_id,operation_id,device_id,user_id,payload_hash,status,result_revision,transaction_id)
SELECT @school,parts.operation_id,@device,@user,parts.payload_hash,'Applied',@revision,parts.transaction_id
FROM unnest(@ids::text[],@hashes::text[],@transactions::text[]) AS parts(operation_id,payload_hash,transaction_id)
ON CONFLICT(school_id,operation_id) DO UPDATE SET
status=EXCLUDED.status,result_revision=EXCLUDED.result_revision,
error_code=NULL,error_message=NULL,retryable=false",
                ("school",actor.SchoolId),("device",device),("user",actor.UserId),("revision",revision),
                ("ids",originals.Select(o=>o.Id).ToArray()),
                ("hashes",originals.Select(o=>o.Hash).ToArray()),
                ("transactions",originals.Select(o=>o.Transaction).ToArray()));
            if(await receiptBatch460.ExecuteNonQueryAsync(ct)!=originals.Count)
                throw new ApiProblemException(409,"COHORT_RECEIPT_INCOMPLETE","لم تُحفظ جميع إقرارات الدفعة في المعاملة نفسها.");
            SyncPerformance425.Count("cohort_receipts460",originals.Count);
        }
        await SaveChangesAsync(db,tx,actor.SchoolId,revision,committed,ct);
        await tx.CommitAsync(ct);
        return new {ok=true,schoolId=actor.SchoolId,acknowledgedOperationIds=originals.Select(o=>o.Id),rejectedOperations=Array.Empty<object>(),operations=originals.Select(o=>new {operationId=o.Id,status="Applied",serverRevision=revision,alreadyApplied=false}),serverRevision=revision,revision};
    }
}
