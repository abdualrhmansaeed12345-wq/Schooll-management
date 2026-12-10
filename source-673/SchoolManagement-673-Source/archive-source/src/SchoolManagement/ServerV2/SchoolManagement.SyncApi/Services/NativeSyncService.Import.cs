using System.Text.Json.Nodes;
using System.Text.RegularExpressions;
using Npgsql;
using SchoolManagement.SyncApi.Infrastructure;

namespace SchoolManagement.SyncApi.Services;

internal sealed partial class NativeSyncService
{
    internal async Task<object> ImportAsync(JsonObject source, HttpRequest http, CancellationToken ct)
    {
        var key=SecretConfiguration.Read("SCHOOL_BOOTSTRAP_KEY")??"";
        if (key.Length<16 || !Hashing.FixedEqualsText(key,http.Headers["X-Bootstrap-Key"].ToString())) throw new ApiProblemException(403,"IMPORT_AUTH_REQUIRED","مفتاح نقل الخادم مطلوب.");
        if (Text(source,"format")!="school-ack317-export337" || source["database"] is not JsonObject snapshot || source["meta"] is not JsonObject meta)
            throw new ApiProblemException(400,"IMPORT_FORMAT_INVALID","ملف النقل المتحقق من SQLite مطلوب.");
        var school=Text(meta,"schoolId"); var revision=Number(meta,"revision",-1); var tokenHash=Text(meta,"tokenHash");
        if (!Regex.IsMatch(school,"^SCH-[A-Z0-9-]{6,48}$") || revision<0 || !Regex.IsMatch(tokenHash,"^[a-f0-9]{64}$")) throw new ApiProblemException(400,"IMPORT_IDENTITY_INVALID","هوية المدرسة أو Revision أو بصمة رمز الأمان غير صالحة.");
        var digest=Hashing.Sha256Hex(CanonicalJson(source));
        await using var db=await database.OpenAsync(ct); await using var tx=await db.BeginTransactionAsync(ct);
        // Serializes concurrent imports even before a schools row exists.
        await using (var migrationLock=Command(db,tx,"SELECT pg_advisory_xact_lock(hashtextextended(@school,337))",("school",school))) await migrationLock.ExecuteNonQueryAsync(ct);
        await using (var exists=Command(db,tx,"SELECT source_digest,verified FROM native_migrations WHERE school_id=@school",("school",school)))
        { await using var reader=await exists.ExecuteReaderAsync(ct); if(await reader.ReadAsync(ct)) { if(reader.GetString(0)!=digest||!reader.GetBoolean(1))throw new ApiProblemException(409,"IMPORT_ALREADY_EXISTS","يوجد نقل مختلف؛ لم تُستبدل بياناته.");return new{ok=true,schoolId=school,revision,alreadyImported=true,sourceDigest=digest}; } }
        await using (var exists=Command(db,tx,"SELECT 1 FROM schools WHERE id=@school",("school",school)))
            if(await exists.ExecuteScalarAsync(ct) is not null) throw new ApiProblemException(409,"IMPORT_TARGET_NOT_EMPTY","مساحة الهدف موجودة؛ لا يستبدل النقل أي مدرسة قائمة.");
        var operations=(source["operations"] as JsonArray??throw new ApiProblemException(400,"ACK_EXPORT_REQUIRED","قائمة الإقرارات مفقودة.")).OfType<JsonObject>().ToArray();
        if(operations.Any(o=>Text(o,"Status") is not ("Applied" or "Prepared" or "Failed")||Number(o,"ServerRevision")>revision||Text(o,"SchoolId")!=school||!Regex.IsMatch(Text(o,"PayloadHash"),"^[a-f0-9]{64}$")))throw new ApiProblemException(409,"IMPORT_ACK_INVALID","إقرار قيد التنفيذ أو غير مطابق للمدرسة؛ يجب فحصه قبل النقل.");
        await using (var insert=Command(db,tx,"INSERT INTO schools(id,name,token_hash,current_revision,snapshot) VALUES(@school,@name,@token,@revision,@snapshot::jsonb)",("school",school),("name",Text(snapshot["settings"],"schoolName")),("token",tokenHash),("revision",revision),("snapshot",snapshot.ToJsonString())))await insert.ExecuteNonQueryAsync(ct);
        var store=await SchoolDocumentStore.InitializeAsync(db,tx,school,snapshot,revision,ct);
        await SyncService.SyncAccountsAsync(db,tx,school,snapshot,ct);
        foreach(var op in operations){
            await using var insert=Command(db,tx,"INSERT INTO native_operations(school_id,operation_id,device_id,user_id,payload_hash,status,result_revision,transaction_id,error_code,error_message,retryable) VALUES(@school,@id,@device,@user,@hash,@status,@revision,@transaction,@code,@message,@retryable)",("school",school),("id",Text(op,"OperationId")),("device",Text(op,"DeviceId")),("user",Text(op,"UserId")),("hash",Text(op,"PayloadHash")),("status",Text(op,"Status")),("revision",Number(op,"ServerRevision")),("transaction",Text(op,"TransactionId")),("code",Text(op,"ErrorCode")),("message",Text(op,"ErrorMessage")),("retryable",Text(op,"ErrorCode")=="MISSING_TRANSACTION_PARTS"));await insert.ExecuteNonQueryAsync(ct);
        }
        foreach(var transaction in (source["transactions"] as JsonArray??[]).OfType<JsonObject>()){
            var id=Text(transaction,"TransactionId"); var actor=Text(transaction,"UserId"); var status=Text(transaction,"Status")=="Applied"?"Applied":"Prepared";
            await using var insert=Command(db,tx,"INSERT INTO native_transactions(school_id,transaction_id,user_id,device_id,part_count,status) VALUES(@school,@id,@user,@device,@count,@status)",("school",school),("id",id),("user",actor),("device",operations.FirstOrDefault(o=>Text(o,"TransactionId")==id)?["DeviceId"]?.ToString()??""),("count",(int)Number(transaction,"PartCount")),("status",status));await insert.ExecuteNonQueryAsync(ct);
        }
        foreach(var part in (source["parts"] as JsonArray??[]).OfType<JsonObject>()){
            var id=Text(part,"OperationId");var transaction=Text(part,"TransactionId"); var op=operations.SingleOrDefault(o=>Text(o,"OperationId")==id);
            if(op is null||Text(op,"Status")!="Prepared"||Text(op,"TransactionId")!=transaction||part["BaseRevision"] is null)throw new ApiProblemException(409,"IMPORT_PREPARED_PART_INVALID","جزء معلق لا يطابق إقرارًا متحققًا أو أساسًا معروفًا؛ لم تُغير معرّفاته.");
            var original=JsonNode.Parse(Text(part,"PayloadJson")); var payload=new JsonObject{["transactionId"]=transaction,["partIndex"]=Number(part,"PartIndex"),["step"]=Text(part,"Step"),["changes"]=original};
            if(Text(part,"PayloadEncoding")=="fragment-v1"){payload["changes"]="FRAGMENTED_CHANGES_V1";payload["fragment"]=original?.DeepClone();}
            await using var insert=Command(db,tx,"INSERT INTO native_parts(school_id,transaction_id,part_index,operation_id,payload,base_revision) VALUES(@school,@transaction,@index,@id,@payload::jsonb,@base)",("school",school),("transaction",transaction),("index",(int)Number(part,"PartIndex")),("id",id),("payload",payload.ToJsonString()),("base",Number(part,"BaseRevision")));await insert.ExecuteNonQueryAsync(ct);
        }
        foreach(var delta in (source["changes"] as JsonArray??[]).OfType<JsonObject>()){
            var value=JsonNode.Parse(Text(delta,"ChangesJson")) as JsonArray??throw new ApiProblemException(400,"IMPORT_DELTA_INVALID","مجموعة فروق غير صالحة.");
            await SaveChangesAsync(db,tx,school,Number(delta,"ServerRevision"),value,ct);
        }
        foreach(var property in (source["devices"] as JsonObject??new JsonObject())){
            if(property.Value is not JsonObject binding||!property.Key.StartsWith("id:",StringComparison.Ordinal))throw new ApiProblemException(409,"IMPORT_DEVICE_ID_REQUIRED","ارتباط جهاز لا يحمل معرف المستخدم التاريخي.");
            var user=property.Key[3..]; var hash=Text(binding,"deviceHash"); if(!Regex.IsMatch(hash,"^[a-f0-9]{64}$"))throw new ApiProblemException(409,"IMPORT_DEVICE_HASH_INVALID","بصمة الجهاز غير صالحة.");
            await using var insert=Command(db,tx,"INSERT INTO native_devices(school_id,user_id,installation_id,binding_payload) VALUES(@school,@user,@device,@payload::jsonb)",("school",school),("user",user),("device","sha256:"+hash),("payload",binding.ToJsonString()));await insert.ExecuteNonQueryAsync(ct);
        }
        foreach(var keyReceipt in (snapshot["v12"]?["portalApplied"] as JsonArray??[])){
            var text=keyReceipt?.ToString()??"";var separator=text.IndexOf(':');if(separator<1)throw new ApiProblemException(409,"IMPORT_PORTAL_RECEIPT_INVALID","إقرار بوابة غير صالح.");
            await using var insert=Command(db,tx,"INSERT INTO native_legacy_portal_receipts(school_id,user_id,operation_id) VALUES(@school,@user,@id) ON CONFLICT DO NOTHING",("school",school),("user",text[..separator]),("id",text[(separator+1)..]));await insert.ExecuteNonQueryAsync(ct);
        }
        await using(var legacy=Command(db,tx,"INSERT INTO native_legacy_state(school_id,metadata,device_commands) VALUES(@school,@meta::jsonb,@commands::jsonb)",("school",school),("meta",meta.ToJsonString()),("commands",(source["deviceCommands"]??new JsonArray()).ToJsonString())))await legacy.ExecuteNonQueryAsync(ct);
        var roundtrip=await store.ReadAsync(null,ct);
        if(!JsonNode.DeepEquals(snapshot,roundtrip))throw new ApiProblemException(409,"IMPORT_ROUNDTRIP_MISMATCH","قراءة الهدف لا تطابق المصدر؛ أُلغي النقل بالكامل.");
        await using(var mark=Command(db,tx,"INSERT INTO native_migrations(school_id,source_revision,source_digest,verified) VALUES(@school,@revision,@digest,true)",("school",school),("revision",revision),("digest",digest)))await mark.ExecuteNonQueryAsync(ct);
        await tx.CommitAsync(ct);
        return new{ok=true,schoolId=school,revision,sourceDigest=digest,roundtripVerified=true,operationCount=operations.Length,alreadyImported=false};
    }
}
