using System.Data;
using System.Text;
using System.Text.Json.Nodes;
using System.Text.RegularExpressions;
using Npgsql;
using SchoolManagement.SyncApi.Infrastructure;

namespace SchoolManagement.SyncApi.Services;

internal sealed partial class NativeSyncService
{
    // Retiring a failed transport original is deliberately not an ACK and does
    // not mutate business data or advance the school's revision. The permanent
    // receipt also protects against a later replay from an old local backup.
    private static void RequireSystemAdministrator461(Actor actor)
    {
        // Admin is computed from the stored account and branch restriction.
        // Every receipt below must still belong to this same school/user/device.
        if (!actor.Admin)
            throw new ApiProblemException(403,"SYSTEM_ADMIN_REQUIRED","تصحيح أصل مرفوض متاح لمدير النظام أو مدير المدرسة الكامل لعملياته فقط.");
    }

    private async Task<object> RetireFailed461Async(JsonObject request,CancellationToken ct)
    {
        if (!Guid.TryParse(Text(request,"repairId"),out var repairId))
            throw new ApiProblemException(400,"INVALID_REPAIR_ID","معرف مراجعة التصحيح غير صالح.");
        var mode=Text(request,"mode");
        var reason=Text(request,"reason").Trim();
        var device=Text(request,"deviceId");
        var originalDevice=Text(request,"originalDeviceId");
        if (mode is not ("correct" or "cancel") || reason.Length is < 5 or > 2000 || device.Length is < 1 or > 200 || originalDevice.Length is < 1 or > 200)
            throw new ApiProblemException(400,"INVALID_REPAIR_REVIEW","حدد نوع التصحيح وسببه وهوية الجهاز الأصلية.");
        if (request["operations"] is not JsonArray operations || operations.Count is < 1 or > 10000 || operations.Any(x=>x is not JsonObject)
            || request["groups"] is not JsonArray groups || groups.Count is < 1 or > 100 || groups.Any(x=>x is not JsonObject))
            throw new ApiProblemException(400,"INVALID_REPAIR_GROUP","يلزم جميع أصول المجموعة قبل إلغائها.");
        var originals=new Dictionary<string,JsonObject>(StringComparer.Ordinal);
        long totalBytes=0;
        foreach(var operation in operations.OfType<JsonObject>())
        {
            var id=Text(operation,"operationId");
            var wire=Text(operation,"payloadJson");
            if (!Regex.IsMatch(id,"^(?:OP-[A-Za-z0-9-]{8,120}|[a-f0-9]{64})$") || !originals.TryAdd(id,operation)
                || operation["payload"] is not JsonObject payload || wire.Length==0 || Encoding.UTF8.GetByteCount(wire)>1024*1024)
                throw new ApiProblemException(400,"INVALID_REPAIR_ORIGINAL","هوية أصل العملية أو حجمها غير صالح.");
            totalBytes+=Encoding.UTF8.GetByteCount(wire);
            if(totalBytes>40L*1024*1024)throw new ApiProblemException(413,"REPAIR_REVIEW_TOO_LARGE","مراجعة الأصول تتجاوز 40MiB؛ بقيت العمليات محفوظة.");
            JsonNode? parsed;try{parsed=JsonNode.Parse(wire);}catch(System.Text.Json.JsonException){throw new ApiProblemException(400,"PAYLOAD_WIRE_MISMATCH","أصل العملية ليس JSON صالحًا.");}
            if (!JsonNode.DeepEquals(parsed,payload) || !Hashing.FixedEqualsHex(Hashing.Sha256Hex(wire),Text(operation,"payloadHash")))
                throw new ApiProblemException(409,"PAYLOAD_HASH_MISMATCH","توقيع أصل العملية لا يطابق المحتوى المحفوظ.");
            if (Text(payload,"yearCloseTransactionId").Length>0 || Text(payload,"step").Length>0 && Text(payload,"step")!="Data")
                throw new ApiProblemException(409,"REPAIR_LIFECYCLE_PROTECTED","إقفال السنة أو إعادة فتحها يحتاج مسار الاسترداد المعتمد؛ لم يُلغَ أي جزء.");
        }
        var membership=new HashSet<string>(StringComparer.Ordinal);
        var transactions=new HashSet<string>(StringComparer.Ordinal);
        foreach(var group in groups.OfType<JsonObject>())
        {
            if (Text(group,"kind")!="data" || group["operationIds"] is not JsonArray ids || ids.Count<1)
                throw new ApiProblemException(400,"INVALID_REPAIR_GROUP","المراجعة تتطلب مجموعة بيانات كاملة.");
            var parts=new List<JsonObject>();
            foreach(var value in ids)
            {
                var id=value?.ToString()??"";
                if(!membership.Add(id)||!originals.TryGetValue(id,out var original))
                    throw new ApiProblemException(409,"REPAIR_MEMBERSHIP_MISMATCH","عضوية المجموعة مكررة أو لا تطابق أصولها.");
                parts.Add(original["payload"]!.AsObject());
            }
            var transaction=Text(parts[0],"transactionId");
            if(transaction.Length==0)
            {
                if(parts.Count!=1 || parts[0]["fragment"] is not null)
                    throw new ApiProblemException(409,"REPAIR_MEMBERSHIP_MISMATCH","أصل مستقل لا يثبت أجزاء معاملة.");
            }
            else
            {
                if (!Regex.IsMatch(transaction,"^TX-[A-Za-z0-9-]{8,160}$") || !transactions.Add(transaction))
                    throw new ApiProblemException(409,"REPAIR_MEMBERSHIP_MISMATCH","هوية المعاملة مكررة أو غير قابلة للإلغاء.");
                parts=parts.OrderBy(p=>Number(p,"partIndex",-1)).ToList();
                if(parts.Where((p,i)=>Text(p,"transactionId")!=transaction || Number(p,"partCount")!=parts.Count || Number(p,"partIndex",-1)!=i || Yes(p,"commit")!=(i==parts.Count-1) || Text(p,"step")!="Data").Any())
                    throw new ApiProblemException(409,"MISSING_TRANSACTION_PARTS","يلزم إثبات جميع الأجزاء الأصلية معًا.");
            }
            // Assembling verifies fragment count/order/content hashes, including
            // groups that never reached the service. No partial JSON is accepted.
            var changes=Assemble(parts);
            if(changes.Count==0 || changes.OfType<JsonObject>().Count()!=changes.Count)
                throw new ApiProblemException(400,"INVALID_REPAIR_ORIGINAL","أصل المجموعة لا يحتوي تغييرات مكتملة.");
        }
        if(membership.Count!=originals.Count)
            throw new ApiProblemException(409,"REPAIR_MEMBERSHIP_MISMATCH","توجد أصول خارج عضوية المجموعة.");

        await using var db=await database.OpenAsync(ct);
        await using var tx=await db.BeginTransactionAsync(IsolationLevel.ReadCommitted,ct);
        var actor=await AuthenticateAsync(db,tx,request,true,ct);
        RequireSystemAdministrator461(actor);
        var fingerprint=Hashing.Sha256Hex(CanonicalJson(new JsonObject{
            ["schoolId"]=actor.SchoolId,["userId"]=actor.UserId,["deviceId"]=device,["originalDeviceId"]=originalDevice,
            ["mode"]=mode,["reason"]=reason,["reviewRevision"]=Number(request,"reviewRevision",-1),
            ["groups"]=groups.DeepClone(),["operations"]=operations.DeepClone()
        }));
        // Idempotence is checked under the same school lock as pushes. A lost
        // response can safely recover its exact result after another device syncs.
        await using(var existing=Command(db,tx,"SELECT payload::text FROM audit_log WHERE school_id=@school AND operation_id=@repair AND entity_type='syncRepair461'",("school",actor.SchoolId),("repair",repairId)))
        {
            var text=await existing.ExecuteScalarAsync(ct) as string;
            if(text is not null)
            {
                var saved=JsonNode.Parse(text)!.AsObject();
                if(Text(saved,"fingerprint")!=fingerprint || Text(saved,"actorUserId")!=actor.UserId)
                    throw new ApiProblemException(409,"REPAIR_ID_REUSED","معرف المراجعة مستخدم لقرار آخر.");
                await tx.CommitAsync(ct);
                return saved["result"]!.DeepClone();
            }
        }
        if(Number(request,"reviewRevision",-1)!=actor.Revision)
            throw new ApiProblemException(409,"REPAIR_SERVER_CHANGED","تغيرت بيانات الخادم بعد عرض المراجعة؛ نزّل الحالة الحديثة وراجعها قبل الإلغاء.");

        var receipts=new Dictionary<string,JsonObject>(StringComparer.Ordinal);
        var keys=originals.Keys.ToArray();
        for(var offset=0;offset<keys.Length;offset+=50)
        {
            await using var read=Command(db,tx,"SELECT operation_id,user_id,device_id,payload_hash,status,result_revision,transaction_id,error_code,error_message,retryable FROM native_operations WHERE school_id=@school AND operation_id=ANY(@ids)",("school",actor.SchoolId),("ids",keys.Skip(offset).Take(50).ToArray()));
            await using var reader=await read.ExecuteReaderAsync(ct);
            while(await reader.ReadAsync(ct))
            {
                var id=reader.GetString(0);
                receipts.Add(id,new JsonObject{
                    ["operationId"]=id,["userId"]=reader.GetString(1),["deviceId"]=reader.GetString(2),["payloadHash"]=reader.GetString(3),
                    ["status"]=reader.GetString(4),["revision"]=reader.GetInt64(5),["transactionId"]=reader.GetString(6),
                    ["errorCode"]=reader.IsDBNull(7)?null:reader.GetString(7),["message"]=reader.IsDBNull(8)?null:reader.GetString(8),["retryable"]=reader.GetBoolean(9)
                });
            }
        }
        foreach(var pair in originals)
        {
            if(Number(pair.Value,"baseRevision",-1)<0 || Number(pair.Value,"baseRevision",-1)>actor.Revision)
                throw new ApiProblemException(409,"SYNC_CURSOR_AHEAD","أساس العملية غير صالح.");
            if(!receipts.TryGetValue(pair.Key,out var receipt))continue;
            if(Text(receipt,"userId")!=actor.UserId || Text(receipt,"deviceId")!=originalDevice || Text(receipt,"payloadHash")!=Text(pair.Value,"payloadHash") || Text(receipt,"transactionId").Length>0 && Text(receipt,"transactionId")!=Text(pair.Value["payload"],"transactionId"))
                throw new ApiProblemException(409,"REPAIR_IDENTITY_MISMATCH","الإيصال لا يطابق المدرسة والمنفذ والجهاز والبصمة الأصلية.");
            if(Text(receipt,"status")!="Failed" || Number(receipt,"revision")!=0 || Yes(receipt,"retryable"))
                throw new ApiProblemException(409,"REPAIR_EFFECT_UNRESOLVED","الأصل منفذ أو جزء محفوظ أو في انتظار اعتماد؛ لا يمكن حذفه أو إلغاؤه.");
            if(Text(receipt,"errorCode")=="OPERATION_RETIRED461")
                throw new ApiProblemException(409,"REPAIR_ALREADY_RETIRED","الأصل ألغي بمراجعة أخرى؛ استعد أثرها قبل المتابعة.");
        }
        // A missing status response alone is insufficient. Inspect retained
        // transaction/part rows as well; any prepared/applied footprint blocks.
        await using(var footprints=Command(db,tx,"SELECT EXISTS(SELECT 1 FROM native_parts WHERE school_id=@school AND (operation_id=ANY(@ids) OR transaction_id=ANY(@transactions))) OR EXISTS(SELECT 1 FROM native_transactions WHERE school_id=@school AND transaction_id=ANY(@transactions))",("school",actor.SchoolId),("ids",keys),("transactions",transactions.ToArray())))
            if(await footprints.ExecuteScalarAsync(ct) is true)
                throw new ApiProblemException(409,"REPAIR_EFFECT_UNRESOLVED","للمجموعة أجزاء أو اعتماد محفوظ على الخادم؛ بقيت دون إلغاء.");

        var at=DateTimeOffset.UtcNow.ToString("O");
        var responseRows=new JsonArray();
        foreach(var pair in originals)
        {
            var transaction=Text(pair.Value["payload"],"transactionId");
            var note=new JsonObject{["repairId"]=repairId.ToString(),["mode"]=mode,["reason"]=reason,["actorUserId"]=actor.UserId,["retiredAt"]=at,["reviewRevision"]=actor.Revision}.ToJsonString();
            await using var retire=Command(db,tx,"INSERT INTO native_operations(school_id,operation_id,device_id,user_id,payload_hash,status,result_revision,transaction_id,error_code,error_message,retryable) VALUES(@school,@id,@device,@user,@hash,'Failed',0,@transaction,'OPERATION_RETIRED461',@note,false) ON CONFLICT(school_id,operation_id) DO UPDATE SET error_code='OPERATION_RETIRED461',error_message=EXCLUDED.error_message,retryable=false WHERE native_operations.status='Failed' AND native_operations.result_revision=0 AND native_operations.payload_hash=EXCLUDED.payload_hash AND native_operations.user_id=EXCLUDED.user_id AND native_operations.device_id=EXCLUDED.device_id AND coalesce(native_operations.error_code,'')<>'OPERATION_RETIRED461'",
                ("school",actor.SchoolId),("id",pair.Key),("device",originalDevice),("user",actor.UserId),("hash",Text(pair.Value,"payloadHash")),("transaction",transaction),("note",note));
            if(await retire.ExecuteNonQueryAsync(ct)!=1)throw new ApiProblemException(409,"REPAIR_STATE_CHANGED","تغير إيصال الأصل؛ لم يُعتمد قرار جزئي.");
            responseRows.Add(new JsonObject{["operationId"]=pair.Key,["payloadHash"]=Text(pair.Value,"payloadHash"),["status"]="Failed",["phase"]="Failed",["revision"]=0,["errorCode"]="OPERATION_RETIRED461",["repairId"]=repairId.ToString()});
        }
        var result=new JsonObject{["ok"]=true,["retirementVersion461"]=1,["schoolId"]=actor.SchoolId,["repairId"]=repairId.ToString(),["mode"]=mode,["reviewRevision"]=actor.Revision,["serverRevision"]=actor.Revision,["retiredAt"]=at,["operations"]=responseRows};
        var audit=new JsonObject{
            ["version"]=461,["repairId"]=repairId.ToString(),["fingerprint"]=fingerprint,["actorUserId"]=actor.UserId,["deviceId"]=device,["originalDeviceId"]=originalDevice,
            ["mode"]=mode,["reason"]=reason,["reviewRevision"]=actor.Revision,["retiredAt"]=at,["groups"]=groups.DeepClone(),["originals"]=operations.DeepClone(),
            ["previousReceipts"]=new JsonArray(receipts.Values.Select(x=>(JsonNode?)x.DeepClone()).ToArray()),["result"]=result.DeepClone()
        };
        await using(var log=Command(db,tx,"INSERT INTO audit_log(school_id,revision,operation_id,user_id,device_id,entity_type,entity_id,action,payload,created_at) VALUES(@school,@revision,@repair,@user,@device,'syncRepair461',@entity,@action,@payload::jsonb,now())",
            ("school",actor.SchoolId),("revision",actor.Revision),("repair",repairId),("user",actor.UserId),("device",device),("entity",repairId.ToString()),("action",mode=="cancel"?"RetireFailedOperation":"ReplaceRejectedOperation"),("payload",audit.ToJsonString())))
            await log.ExecuteNonQueryAsync(ct);
        await tx.CommitAsync(ct);
        return result;
    }

    private async Task<object> ReadRepair461Async(JsonObject request,CancellationToken ct)
    {
        if(!Guid.TryParse(Text(request,"repairId"),out var repairId))
            throw new ApiProblemException(400,"INVALID_REPAIR_ID","معرف مراجعة التصحيح غير صالح.");
        await using var db=await database.OpenAsync(ct);
        await using var tx=await db.BeginTransactionAsync(IsolationLevel.ReadCommitted,ct);
        var actor=await AuthenticateAsync(db,tx,request,false,ct);
        RequireSystemAdministrator461(actor);
        await using var read=Command(db,tx,"SELECT payload::text FROM audit_log WHERE school_id=@school AND operation_id=@repair AND entity_type='syncRepair461' AND user_id=@user",("school",actor.SchoolId),("repair",repairId),("user",actor.UserId));
        var text=await read.ExecuteScalarAsync(ct) as string;
        if(text is null)throw new ApiProblemException(404,"REPAIR_NOT_FOUND","لم يوجد أثر إلغاء لهذا الحساب في هذه المدرسة.");
        var audit=JsonNode.Parse(text)!.AsObject();
        var envelope=new JsonObject{
            ["action"]="sync_retire461",["schoolId"]=actor.SchoolId,["repairId"]=repairId.ToString(),
            ["deviceId"]=audit["deviceId"]?.DeepClone(),["originalDeviceId"]=audit["originalDeviceId"]?.DeepClone(),
            ["mode"]=audit["mode"]?.DeepClone(),["reason"]=audit["reason"]?.DeepClone(),["reviewRevision"]=audit["reviewRevision"]?.DeepClone(),
            ["groups"]=audit["groups"]?.DeepClone(),["operations"]=audit["originals"]?.DeepClone()
        };
        await tx.CommitAsync(ct);
        return new JsonObject{["ok"]=true,["schoolId"]=actor.SchoolId,["retirementVersion461"]=1,["request"]=envelope,["result"]=audit["result"]!.DeepClone()};
    }
}
