using System.Data;
using System.Text.Json.Nodes;
using System.Text.RegularExpressions;
using Npgsql;
using SchoolManagement.SyncApi.Infrastructure;

namespace SchoolManagement.SyncApi.Services;

internal sealed partial class NativeSyncService
{
    // Explicit identity change only. Historical entity/operation IDs and wires
    // are never rewritten. Old school/collection/transaction headers are retained
    // as reservations; no DELETE, DDL or table-wide snapshot round trip.
    private async Task<object> ChangeIdentity424Async(JsonObject request, CancellationToken ct)
    {
        var kind=Text(request,"action");var command=Text(request,"commandId");
        var old=Text(request,"schoolId").Trim().ToUpperInvariant();
        var nextSchool=kind=="change_school_id"?Text(request,"newSchoolId").Trim().ToUpperInvariant():old;
        var nextToken=Text(request,"newToken");
        if(!Regex.IsMatch(command,"^IC424-[a-f0-9]{32}$") || !Regex.IsMatch(nextSchool,"^SCH-[A-Z0-9-]{6,48}$") ||
           kind=="change_school_token"&&(nextToken.Length is <10 or >512 || nextToken.Any(char.IsControl)))
            throw new ApiProblemException(400,"IDENTITY_INVALID","حدد رمزًا صحيحًا ومعرّف طلب التغيير المحفوظ.");
        var hash=Hashing.Sha256Hex(new JsonArray(kind,old,nextSchool,kind=="change_school_token"?Hashing.Sha256Hex(nextToken):"",Number(request,"expectedRevision",-1)).ToJsonString());
        await using var db=await database.OpenAsync(ct);
        await using var tx=await db.BeginTransactionAsync(IsolationLevel.ReadCommitted,ct);
        Actor actor;
        try { actor=await AuthenticateAsync(db,tx,request,true,ct); }
        catch(ApiProblemException e) when (e.Code=="LOGIN_FAILED" && kind=="change_school_id" && old!=nextSchool)
        {
            var repeated=request.DeepClone().AsObject();repeated["schoolId"]=nextSchool;
            actor=await AuthenticateAsync(db,tx,repeated,true,ct);
        }
        catch(ApiProblemException e) when (e.Code=="SCHOOL_TOKEN_INVALID" && kind=="change_school_token")
        {
            var repeated=request.DeepClone().AsObject();repeated["token"]=nextToken;
            actor=await AuthenticateAsync(db,tx,repeated,true,ct);
        }
        RequireAdmin(actor);
        var store=await SchoolDocumentStore.OpenAsync(db,tx,actor.SchoolId,ct);
        var meta=store.IdentityMetadata424();
        var receipt=meta["_serverIdentity424"] as JsonObject;
        if(receipt is not null && Text(receipt,"commandId")==command)
        {
            if(Text(receipt,"hash")!=hash||Text(receipt,"actorId")!=actor.UserId)
                throw new ApiProblemException(409,"IDENTITY_COMMAND_CONFLICT","هوية طلب التغيير مستخدمة بمحتوى آخر.");
            await tx.CommitAsync(ct);return IdentityReply424(actor,request,old,command,Number(receipt,"revision"),true,receipt);
        }
        if(actor.SchoolId!=old || Number(request,"expectedRevision",-1)!=actor.Revision)
            throw new ApiProblemException(409,"SYNC_IDENTITY_CONFLICT","تغيرت نسخة المدرسة؛ أكمل المزامنة قبل تعديل الرموز.");
        if(kind=="change_school_id" && nextSchool!=old)
            throw new ApiProblemException(409,"SCHOOL_ID_MIGRATION_REQUIRED572","تغيير رمز مدرسة مرتبطة يحتاج ترحيلًا معتمدًا لمساحة الجهاز والترخيص؛ رمز الأمان يمكن تغييره دون تغيير الهوية.");
        // A school-ID move changes transaction ownership and must wait.
        // Rotating only the credential preserves every prepared part, ID, hash
        // and base revision; clients reauthenticate using the new key.
        if(kind=="change_school_id")
        await using(var prepared=Command(db,tx,"SELECT EXISTS(SELECT 1 FROM native_operations WHERE school_id=@school AND status='Prepared')",("school",old)))
            if((bool)(await prepared.ExecuteScalarAsync(ct))!)throw new ApiProblemException(409,"SYNC_IDENTITY_CONFLICT","توجد مجموعة عمليات غير مكتملة؛ أكمل إقراراتها قبل تغيير الرمز.");
        var revision=actor.Revision+1;
        if(kind=="change_school_id" && nextSchool!=old)
        {
            // Refuse unknown future school-scoped tables rather than leave data
            // behind. SQL identifiers below come only from this fixed allowlist.
            string[] tables=["sync_operations","sync_changes","audit_log","year_close_batches","school_accounts","school_documents","school_collections","school_records","native_operations","native_transactions","native_parts","native_changes","native_devices","native_migrations","native_legacy_portal_receipts","native_legacy_state","native_student_index","native_registrations","native_online_proofs"];
            await using(var schema=Command(db,tx,"SELECT table_name FROM information_schema.columns WHERE table_schema=current_schema() AND column_name='school_id'"))
            await using(var reader=await schema.ExecuteReaderAsync(ct))
                while(await reader.ReadAsync(ct))if(!tables.Contains(reader.GetString(0)))throw new ApiProblemException(409,"IDENTITY_SCHEMA_UNSUPPORTED","يوجد امتداد بيانات يحتاج مسار نقل متوافق قبل تغيير رمز المدرسة.");
            await using(var reserve=Command(db,tx,"INSERT INTO schools(id,name,token_hash,current_revision,snapshot,created_at,updated_at,document_storage_version) SELECT @next,name,token_hash,current_revision,snapshot,created_at,updated_at,document_storage_version FROM schools WHERE id=@school ON CONFLICT(id) DO NOTHING",("school",old),("next",nextSchool)))
                if(await reserve.ExecuteNonQueryAsync(ct)!=1)throw new ApiProblemException(409,"SCHOOL_CODE_TAKEN","رمز المدرسة مستخدم أو محجوز لمدرسة سابقة.");
            // Copy small FK parents first, retaining originals as reservations.
            await using(var collections=Command(db,tx,"INSERT INTO school_collections(school_id,collection_path,next_position,record_count,export_budget_bytes) SELECT @next,collection_path,next_position,record_count,export_budget_bytes FROM school_collections WHERE school_id=@school",("school",old),("next",nextSchool)))await collections.ExecuteNonQueryAsync(ct);
            await using(var transactions=Command(db,tx,"INSERT INTO native_transactions(school_id,transaction_id,user_id,device_id,part_count,status) SELECT @next,transaction_id,user_id,device_id,part_count,status FROM native_transactions WHERE school_id=@school",("school",old),("next",nextSchool)))await transactions.ExecuteNonQueryAsync(ct);
            // Move the projection before records: its record trigger then upserts
            // into the existing new projection, preserving every student's ID.
            foreach(var table in tables.Where(t=>t is not ("school_collections" or "native_transactions" or "school_records")).OrderBy(t=>t=="native_student_index"?0:1))
            {
                await using var move=Command(db,tx,$"UPDATE {table} SET school_id=@next WHERE school_id=@school",("school",old),("next",nextSchool));await move.ExecuteNonQueryAsync(ct);
            }
            await using(var records=Command(db,tx,"UPDATE school_records SET school_id=@next WHERE school_id=@school",("school",old),("next",nextSchool)))await records.ExecuteNonQueryAsync(ct);
            actor=actor with {SchoolId=nextSchool};store=await SchoolDocumentStore.OpenAsync(db,tx,nextSchool,ct);
        }
        var proof=new JsonObject{["commandId"]=command,["hash"]=hash,["actorId"]=actor.UserId,["revision"]=revision};
        await ApplyIdentityChange685Async(db,tx,store,meta,old,nextSchool,kind,nextToken,revision,proof,ct);
        if(kind=="change_school_token")actor=actor with {TokenHash=Hashing.Sha256Hex(nextToken)};
        await tx.CommitAsync(ct);return IdentityReply424(actor,request,old,command,revision,false,proof);
    }
    private async Task ApplyIdentityChange685Async(NpgsqlConnection db,NpgsqlTransaction tx,SchoolDocumentStore store,JsonObject meta,
        string old,string nextSchool,string kind,string nextToken,long revision,JsonObject proof,CancellationToken ct)
    {
        var settings=meta["settings"]?.DeepClone().AsObject()??new JsonObject();
        settings["schoolCode"]=nextSchool;settings["schoolId"]=nextSchool;
        settings["fixedSchoolCode"]=nextSchool;
        if(settings["syncV6"] is JsonObject sync) { sync["schoolId"]=nextSchool;if(kind=="change_school_token")sync["token"]=nextToken; }
        if(kind=="change_school_token"){settings["syncToken"]=nextToken;settings["fixedSecurityCode"]=nextToken;}
        var tenant=meta["v12"]?["tenant"]?.DeepClone().AsObject()??new JsonObject();tenant["schoolId"]=nextSchool;tenant["revision"]=revision;
        if(kind=="change_school_token")tenant["token"]=nextToken;

        // Metadata omits keyed child arrays stored in school_records. A whole
        // settings replacement compares that incomplete image with a hydrated
        // subtree. Emit only changed fields, preserving stored definitions.
        var nextIdentity=meta.DeepClone().AsObject();nextIdentity["settings"]=settings;
        nextIdentity["v12"]??=new JsonObject();nextIdentity["v12"]!["tenant"]=tenant;
        nextIdentity["_serverIdentity424"]=proof;
        if(Text(meta,"_serverSchoolIdentity527").Length==0)nextIdentity["_serverSchoolIdentity527"]=Guid.NewGuid().ToString("N");
        // Only an explicit alias of the previous public code follows the change.
        // A ministry/official school number is a different profile field value.
        foreach(var location in new[]{nextIdentity["settings"]?["schoolProfile"] as JsonObject,nextIdentity["v12"]?["schoolProfile"] as JsonObject})
            if(location is not null&&Text(location,"schoolCode")==old)location["schoolCode"]=nextSchool;
        var changes=Diff(meta,nextIdentity);
        await store.ApplyManyAsync(changes,ct);
        if(kind=="change_school_token")
        {
            var tokenHash=Hashing.Sha256Hex(nextToken);
            await using var token=Command(db,tx,"UPDATE schools SET token_hash=@hash WHERE id=@school",("school",nextSchool),("hash",tokenHash));await token.ExecuteNonQueryAsync(ct);

        }
        await SaveChangesAsync(db,tx,nextSchool,revision,changes,ct);await store.SaveAsync(revision,ct);
    }
    private static object IdentityReply424(Actor actor,JsonObject request,string old,string command,long revision,bool repeated,JsonObject proof)=>new {
        ok=true,identityConfirmation424Version=1,action=Text(request,"action"),oldSchoolId=old,schoolId=actor.SchoolId,commandId=command,revision,alreadyApplied=repeated,
        identityReceipt424=proof,
        managerCredential375Version=1,managerCredential375=ManagerCredential375(actor,request),accountAuthenticated=true,adminKeyVerified=true,syncAuthorized=true,user=actor.User
    };
}
