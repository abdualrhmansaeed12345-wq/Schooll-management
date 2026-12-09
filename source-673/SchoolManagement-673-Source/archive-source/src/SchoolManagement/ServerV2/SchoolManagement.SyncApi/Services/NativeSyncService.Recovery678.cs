using System.Data;
using System.Security.Cryptography;
using System.Text.Json.Nodes;
using SchoolManagement.SyncApi.Infrastructure;

namespace SchoolManagement.SyncApi.Services;

internal sealed partial class NativeSyncService
{
    // Delivery is best effort. Do not reveal mailbox membership through SMTP latency.
    private static readonly SemaphoreSlim RecoveryMailSlots678 = new(8);
    private static async Task DeliverRecovery678Async(string email, string code)
    {
        try { await RecoveryMail621.SendAsync(email,code,CancellationToken.None); }
        catch (Exception) { /* The expiring challenge can be requested again. */ }
        finally { RecoveryMailSlots678.Release(); }
    }

    private async Task<object> RecoverAccount678Async(JsonObject request,CancellationToken ct)
    {
        if(!configuration.GetValue("NativeApi:RecoveryEmail621EnrollmentEnabled",false))
            throw new ApiProblemException(503,"RECOVERY_NOT_ENABLED","استعادة الحساب بالبريد غير مفعلة على هذا الخادم.");
        byte[] key;
        try { key=Convert.FromBase64String(SecretConfiguration.Read("SCHOOL_RECOVERY_HMAC_KEY")??""); }
        catch(FormatException){key=[];}
        if(key.Length<32)throw new ApiProblemException(503,"RECOVERY_NOT_CONFIGURED","خدمة الاستعادة غير مهيأة.");
        try { return await RecoverWithKey678Async(request,key,ct); }
        finally { CryptographicOperations.ZeroMemory(key); }
    }

    private async Task<object> RecoverWithKey678Async(JsonObject request,byte[] key,CancellationToken ct)
    {
        var school=Text(request,"schoolId").Trim().ToUpperInvariant();
        var username=Text(request,"username").Trim().ToLowerInvariant();
        var address=Text(request,"email").Trim();
        var purpose=Text(request,"purpose");
        var reset=purpose=="school-key-reset";
        var finishReset=reset && Text(request,"step")=="commit";
        var begin=Text(request,"action")=="recovery_begin678";
        var challenge=begin?RecoveryCode621.NewChallengeId():Text(request,"challengeId");
        var generic=new {ok=true,challengeId=challenge,expiresInSeconds=300};
        static ApiProblemException Invalid()=>new(400,"RECOVERY_INVALID","تعذر التحقق من الرمز أو انتهت صلاحيته.");
        if(purpose=="school-key")throw new ApiProblemException(409,"UPDATE_RECOVERY_CLIENT","حدّث التطبيق واختر إعادة تعيين رمز أمان المدرسة.");
        if(purpose is not ("password" or "school-key-reset" or "device-key")||school.Length is <1 or >200||username.Length is <1 or >256||(!reset && address.Length is <3 or >254)||challenge.Length!=64||!challenge.All(Uri.IsHexDigit))throw Invalid();
        await using var db=await database.OpenAsync(ct);
        await using var tx=await db.BeginTransactionAsync(IsolationLevel.ReadCommitted,ct);
        await using(var gate=Command(db,tx,"SELECT id FROM schools WHERE id=@school FOR UPDATE",("school",school)))await gate.ExecuteScalarAsync(ct);
        Actor actor; string email,version,salt,hash;
        await using(var cmd=Command(db,tx,"SELECT s.name,s.current_revision,s.token_hash,a.payload::text,a.password_salt,a.password_hash,e.email,e.version FROM schools s JOIN school_accounts a ON a.school_id=s.id JOIN recovery_email621 e USING(school_id,user_id) WHERE s.id=@school AND a.username_normalized=@name AND a.active AND s.document_storage_version=1",("school",school),("name",username)))
        await using(var r=await cmd.ExecuteReaderAsync(ct))
        {
            if(!await r.ReadAsync(ct)){if(begin)return generic;throw Invalid();}
            var u=JsonNode.Parse(r.GetString(3))!.AsObject();
            email=r.GetString(6);version=r.GetString(7);salt=r.GetString(4);hash=r.GetString(5);
            actor=new(school,r.GetString(0),r.GetInt64(1),u,IsAdmin(u),r.GetString(2)){
                CredentialVersion375=Hashing.Sha256Hex(r.GetString(4)+"|"+r.GetString(5)+"|"+Text(u,"sessionVersion"))};
        }
        if(Text(actor.User,"deletedAt").Length>0 || actor.User["active"]?.ToString().Equals("false",StringComparison.OrdinalIgnoreCase)==true || !reset&&!string.Equals(address,email,StringComparison.OrdinalIgnoreCase)||!string.Equals(Text(actor.User,"email").Trim(),email,StringComparison.OrdinalIgnoreCase)||reset&&(!actor.Admin || !PasswordMatches(salt,hash,Text(request,"password")))||purpose=="device-key"&&!PersonalDevice680(actor.User)){if(begin)return generic;throw Invalid();}
        var binding=Hashing.Sha256Hex(purpose+"|"+actor.CredentialVersion375+"|"+actor.TokenHash);
        if(finishReset)binding=Hashing.Sha256Hex(binding+"|verified-reset");
        if(begin)
        {
            await using(var limit=Command(db,tx,"SELECT count(*) FILTER(WHERE user_id=@user AND issued_at>clock_timestamp()-interval '1 minute'),count(*) FILTER(WHERE user_id=@user),count(*) FROM recovery_challenge621 WHERE school_id=@school AND issued_at>clock_timestamp()-interval '1 hour'",("user",actor.UserId),("school",school)))
            await using(var r=await limit.ExecuteReaderAsync(ct)){await r.ReadAsync(ct);if(r.GetInt64(0)>0||r.GetInt64(1)>=5||r.GetInt64(2)>=100)return generic;}
            var code=RecoveryCode621.NewCode();
            var digest=RecoveryCode621.Digest(key,challenge,school,actor.UserId,purpose,version,binding,code);
            await using(var cmd=Command(db,tx,"UPDATE recovery_challenge621 SET consumed_at=clock_timestamp() WHERE school_id=@school AND user_id=@user AND purpose='password-reset' AND consumed_at IS NULL; INSERT INTO recovery_challenge621(id,school_id,user_id,purpose,email,email_version,credential_version,digest,issued_at,expires_at) VALUES(@id,@school,@user,'password-reset',@email,@version,@binding,@digest,clock_timestamp(),clock_timestamp()+interval '5 minutes')",("school",school),("user",actor.UserId),("id",challenge),("email",email),("version",version),("binding",binding),("digest",digest)))await cmd.ExecuteNonQueryAsync(ct);
            await tx.CommitAsync(ct);
            if(RecoveryMailSlots678.Wait(0))_ = DeliverRecovery678Async(email,code);
            return generic;
        }
        bool ok;
        await using(var cmd=Command(db,tx,"SELECT digest,issued_at,clock_timestamp(),attempts FROM recovery_challenge621 WHERE id=@id AND school_id=@school AND user_id=@user AND purpose='password-reset' AND email=@email AND email_version=@version AND credential_version=@binding AND consumed_at IS NULL AND expires_at>clock_timestamp() FOR UPDATE",("id",challenge),("school",school),("user",actor.UserId),("email",email),("version",version),("binding",binding)))
        await using(var r=await cmd.ExecuteReaderAsync(ct)){
            if(!await r.ReadAsync(ct))throw Invalid();
            var grant=Text(request,"grant");
            ok=finishReset ? grant.Length==64 && grant.All(Uri.IsHexDigit) && r.GetInt32(3)<5 && CryptographicOperations.FixedTimeEquals(SHA256.HashData(Convert.FromHexString(grant)),r.GetFieldValue<byte[]>(0)) : RecoveryCode621.Matches(key,challenge,school,actor.UserId,purpose,version,binding,Text(request,"code"),r.GetFieldValue<byte[]>(0),r.GetFieldValue<DateTimeOffset>(1),r.GetFieldValue<DateTimeOffset>(2),r.GetInt32(3),false);
        }
        if(reset && ok && !finishReset)
        {
            var grant=RecoveryCode621.NewChallengeId();
            await using var verified=Command(db,tx,"UPDATE recovery_challenge621 SET digest=@digest, credential_version=@binding WHERE id=@id",("digest",SHA256.HashData(Convert.FromHexString(grant))),("binding",Hashing.Sha256Hex(binding+"|verified-reset")),("id",challenge));
            await verified.ExecuteNonQueryAsync(ct);
            await tx.CommitAsync(ct);
            return new {ok=true,resetGrant=grant};
        }
        await using(var use=Command(db,tx,"UPDATE recovery_challenge621 SET attempts=attempts+1,consumed_at=CASE WHEN @ok OR attempts+1>=5 THEN clock_timestamp() END WHERE id=@id",("ok",ok),("id",challenge)))await use.ExecuteNonQueryAsync(ct);
        if(!ok){await tx.CommitAsync(ct);throw Invalid();}
        if(purpose=="device-key"){
            if(!PasswordMatches(salt,hash,Text(request,"password"))){await tx.CommitAsync(ct);throw Invalid();}
            var replacement=Convert.ToHexString(RandomNumberGenerator.GetBytes(12)).ToLowerInvariant();
            await UpdateOwnField682Async(db,tx,actor,"deviceKeyHash680",Hashing.Sha256Hex(replacement),ct);
            await tx.CommitAsync(ct);
            return new {ok=true,deviceKey=replacement};
        }
        if(reset)
        {
            var token=Text(request,"newToken");
            if(token.Length is <10 or >512 || token.Any(char.IsControl) || token!=token.Trim() || SchoolSecurityKeyValid509(actor.TokenHash,token))
                throw new ApiProblemException(400,"NEW_KEY_INVALID","اختر رمزًا جديدًا من عشرة أحرف أو أرقام على الأقل.");
            var store=await SchoolDocumentStore.OpenAsync(db,tx,school,ct);
            var revision=checked(actor.Revision+1);
            var auditId=Guid.NewGuid();
            var command="IC424-"+auditId.ToString("N");
            var proof=new JsonObject{["commandId"]=command,["actorId"]=actor.UserId,["revision"]=revision,["source"]="verified-email-reset"};
            await ApplyIdentityChange685Async(db,tx,store,store.IdentityMetadata424(),school,school,"change_school_token",token,revision,proof,ct);
            await using var audit=Command(db,tx,"INSERT INTO audit_log(school_id,revision,operation_id,user_id,device_id,entity_type,entity_id,action,payload,created_at) VALUES(@school,@revision,@op,@user,'','schoolSecurity',@school,'Reset','{}'::jsonb,now())",("school",school),("revision",revision),("op",auditId),("user",actor.UserId));
            await audit.ExecuteNonQueryAsync(ct);
            await tx.CommitAsync(ct);
            bool notified=true;
            try { await RecoveryMail621.NotifySchoolResetAsync(email,CancellationToken.None); }
            catch(Exception) { notified=false; }
            return new {ok=true,schoolKeyReset=true,schoolId=school,notificationSent=notified};
        }
        var next=Text(request,"newPassword");ValidatePassword678(next);
        await using var read=Command(db,tx,"SELECT payload::text FROM school_records WHERE school_id=@school AND collection_path=@path AND entity_id=@user",("school",school),("path",SchoolDocumentStore.Key(["users"])),("user",actor.UserId));
        var stored=JsonNode.Parse(await read.ExecuteScalarAsync(ct) as string??throw Invalid())!.AsObject();
        if(Text(stored,"id")!=actor.UserId||!string.Equals(Text(stored,"username").Trim(),username,StringComparison.OrdinalIgnoreCase)||Text(stored,"role")!=Text(actor.User,"role"))throw Invalid();
        await WritePassword678Async(db,tx,actor,stored,next,"",ct);
        await tx.CommitAsync(ct);return new{ok=true};
    }
}
