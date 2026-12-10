using System.Text;
using System.Text.Json.Nodes;
using System.Text.RegularExpressions;
using Npgsql;
using SchoolManagement.SyncApi.Infrastructure;

namespace SchoolManagement.SyncApi.Services;

internal sealed partial class NativeSyncService
{
    private async Task<object> AccountRouteAsync(JsonObject request,CancellationToken ct)
    {
        var school=Text(request,"schoolId").Trim().ToUpperInvariant();
        if (!Regex.IsMatch(school,"^SCH-[A-Z0-9-]{6,48}$")) throw new ApiProblemException(400,"SCHOOL_ID_INVALID","رمز المدرسة غير صالح.");
        await using var db=await database.OpenAsync(ct);
        await using var cmd=db.CreateCommand();cmd.CommandText="SELECT 1 FROM schools WHERE id=@school AND document_storage_version=1";cmd.Parameters.AddWithValue("school",school);
        if(await cmd.ExecuteScalarAsync(ct) is null)throw new ApiProblemException(404,"SCHOOL_NOT_REGISTERED","رمز المدرسة غير مسجل في خدمة API الجديدة. استخدم رابط المدرسة القائم أو أنشئ مساحة جديدة.");
        // Keep discovery on this isolated provider instead of the production /api/sync.
        var publicPath=configuration["NativeApi:PublicSyncPath"]??"/api/sync";
        if(!Regex.IsMatch(publicPath,"^/(?:[A-Za-z0-9_-]+/)*api/sync$"))
            throw new ApiProblemException(503,"INVALID_PUBLIC_SYNC_PATH","مسار خدمة المزامنة غير مضبوط.");
        var accountLoginReady = await RegisteredOwnerLoginReady449Async(db, school, ct);
        return new{ok=true,schoolId=school,directoryVersion=1,path=publicPath,apiVersion="ASP-337",accountLoginReady};
    }

    // Public readiness is deliberately only the initial registered owner's
    // ability to log in. It does not claim all later users have synchronized.
    // The indexed single-owner projection never reads a school document or ACL.
    private static async Task<bool> RegisteredOwnerLoginReady449Async(NpgsqlConnection db, string school, CancellationToken ct)
    {
        await using var command = db.CreateCommand();
        command.CommandTimeout = 10;
        command.CommandText = """
            SELECT coalesce(a.payload->>'role',''),coalesce(a.payload->>'branchId',''),
                   coalesce(a.payload->>'username',''),coalesce(a.payload->>'isFullAdmin','false')
            FROM native_registrations r
            JOIN school_accounts a ON a.school_id=r.school_id AND a.user_id=r.owner_id
            WHERE r.school_id=@school AND a.active=true
              AND length(a.password_salt) BETWEEN 1 AND 128
              AND octet_length(coalesce(a.payload->>'role',''))<=256
              AND octet_length(coalesce(a.payload->>'branchId',''))<=256
              AND octet_length(a.username_normalized) BETWEEN 1 AND 256
              AND octet_length(coalesce(a.payload->>'username','')) BETWEEN 1 AND 256
              AND octet_length(coalesce(a.payload->>'isFullAdmin',''))<=8
              AND (
                CASE WHEN a.password_hash ~ '^PBKDF2-SHA256[$][0-9]{6,7}[$][a-fA-F0-9]{64}$'
                     THEN split_part(a.password_hash,'$',2)::integer BETWEEN 100000 AND 1000000
                          AND length(a.password_salt) BETWEEN 16 AND 128
                     ELSE false END
                OR a.password_hash ~ '^[a-fA-F0-9]{64}$'
                OR a.password_hash ~ '^[A-Za-z0-9_-]{42}[AEIMQUYcgkosw048]$'
              )
            LIMIT 1
            """;
        command.Parameters.AddWithValue("school",school);
        await using var row = await command.ExecuteReaderAsync(ct);
        if (!await row.ReadAsync(ct)) return false;
        return IsAdmin(new JsonObject { ["role"]=row.GetString(0), ["branchId"]=row.GetString(1),
            ["username"]=row.GetString(2), ["isFullAdmin"]=row.GetString(3) });
    }

    private async Task<object> RegisterSchoolAsync(JsonObject request,CancellationToken ct,HostedRegistration489? hosted=null)
    {
        if(hosted is null&&!configuration.GetValue("NativeApi:AllowSchoolRegistration",false))throw new ApiProblemException(403,"REGISTRATION_DISABLED","إنشاء المساحات الجديدة غير مفعل من مسؤول الخادم.");
        var school=Text(request,"schoolId").Trim().ToUpperInvariant();var token=Text(request,"token");var name=Text(request,"schoolName").Trim();
        var username=Text(request,"username").Trim().ToLowerInvariant();var password=Text(request,"password");
        var device=Text(request,"installationId");if(device.Length==0)device=Text(request,"deviceId");
        if(!Regex.IsMatch(school,"^SCH-[A-Z2-9]{6,24}$")||token.Length is <10 or >512||name.Length is <3 or >120||name.Any(char.IsControl))
            throw new ApiProblemException(400,"REGISTRATION_IDENTITY_INVALID","راجع اسم المدرسة ورمز المدرسة ورمز الأمان.");
        if(!Regex.IsMatch(username,"^[a-z][a-z0-9]{2,39}$")||password.Length is <8 or >1024||!Regex.IsMatch(password,"[A-Za-z]")||!Regex.IsMatch(password,"[0-9]")||device.Length is <1 or >200)
            throw new ApiProblemException(400,"OWNER_CREDENTIALS_INVALID","اسم المدير وكلمة المرور القوية ومعرف الجهاز مطلوبة.");
        if(request["database"] is not JsonObject source||Encoding.UTF8.GetByteCount(source.ToJsonString())>8*1024*1024)
            throw new ApiProblemException(413,"INITIAL_DATABASE_TOO_LARGE","إنشاء المساحة يتطلب نسخة بداية دون 8MiB. المدارس القائمة تنقل بمسار النقل المتحقق.");
        await using var db=await database.OpenAsync(ct);
        if(hosted is not null&&!await HostedSchoolInvitations489.SchemaWritableAsync(db,ct))
            throw new ApiProblemException(503,"HOSTED_SCHEMA_NOT_READY","يجب تطبيق ترقية قاعدة الاستضافة 008 قبل إنشاء المدارس.");
        await using var tx=await db.BeginTransactionAsync(ct);
        // A global creation lock also makes the bounded registration quota exact.
        await using(var gate=Command(db,tx,"SELECT pg_advisory_xact_lock(338001)"))await gate.ExecuteNonQueryAsync(ct);
        var invitation=hosted is null?null:await LockHostedInvitation489Async(db,tx,hosted,school,device,HostedRequestDigest489(source,school,name,username,device,token,hosted.Endpoint),ct);
        await using(var exists=Command(db,tx,"SELECT 1 FROM schools WHERE id=@school",("school",school))) {
            if(await exists.ExecuteScalarAsync(ct) is not null) {
                if(invitation is not null&&!invitation.Consumed)
                    throw new ApiProblemException(409,"HOSTED_SCHOOL_ALREADY_EXISTS","هذا الرمز موجود مسبقًا. افتح المدرسة ببياناتها بدل إعادة إنشائها.");
                var existing=await AuthenticateAsync(db,tx,request,true,ct);RequireAdmin(existing);
                await tx.CommitAsync(ct);
                if(hosted is not null)return HostedRegistrationReceipt489(school,existing.Revision,true,hosted);
                return new{ok=true,schoolId=school,revision=existing.Revision,alreadyRegistered=true,message="المساحة موجودة. لم تُستبدل بياناتها."};
            }
        }
        if(invitation?.Consumed==true)
            throw new ApiProblemException(409,"HOSTED_REGISTRATION_RECEIPT_ORPHANED","الدعوة مستخدمة ومساحتها الأصلية لم تعد بهذا الرمز. لا يمكن إعادة استخدامها لإنشاء مساحة بديلة.");
        await using(var count=Command(db,tx,"SELECT count(*) FROM native_registrations"))
            if(Convert.ToInt64(await count.ExecuteScalarAsync(ct))>=Math.Clamp(configuration.GetValue("NativeApi:MaxRegisteredSchools",100),1,10000))
                throw new ApiProblemException(429,"REGISTRATION_CAPACITY_REACHED","بلغت خدمة إنشاء المدارس حد المساحات الذي حدده مسؤول الخادم.");
        if(Yes(source["v12"]?["tenant"],"registered")||Number(source["_sync"],"revision")>0||Number(source["v12"]?["tenant"],"revision")>0||
            (source["_localSyncAck317"]?["operations"] as JsonArray??[]).Count>0)
            throw new ApiProblemException(409,"REGISTER_REQUIRES_NEW_WORKSPACE","هذه نسخة مساحة قائمة أو لها إقرارات. يجب نقلها مع تاريخها، دون إعادة إنشائها.");
        var identities=new[]{Text(source["settings"],"schoolCode"),Text(source["v12"]?["tenant"],"schoolId")}.Where(s=>s.Length>0);
        if(identities.Any(s=>s.ToUpperInvariant()!=school))throw new ApiProblemException(409,"SYNC_IDENTITY_CONFLICT","هوية النسخة المحلية تختلف عن المدرسة المطلوبة.");
        var snapshot=(JsonObject)source.DeepClone();
        SnapshotValidator.Validate(snapshot,new[]{"users"});
        var owner=Rows(snapshot,"users").SingleOrDefault(u=>Text(u,"username").Trim().Equals(username,StringComparison.OrdinalIgnoreCase));
        if(owner is null||!IsAdmin(owner)||Text(owner,"id").Length==0||Text(owner,"deletedAt").Length>0||owner["active"]?.ToString()=="false"||
            !PasswordMatches(Text(owner,"passwordSalt"),Text(owner,"passwordHash"),password)||Text(owner,"passwordChangedAt").Length==0)
            throw new ApiProblemException(403,"OWNER_LOGIN_FAILED","لم تطابق كلمة المدير حساب إدارة فعالاً محفوظاً بتجزئة آمنة بعد تغيير كلمة البداية.");
        SnapshotValidator.Validate(snapshot,new[]{"years","financialYears","classes","classSubjects","subjects","students","guardians","studentGuardians292"});
        ValidateNewSchoolDomains(snapshot);
        // Local connection keys and pending journals are never server school data.
        CleanRegistrationLocalData489(snapshot);
        var settings=snapshot["settings"] as JsonObject??new JsonObject();snapshot["settings"]??=settings;
        settings["schoolCode"]=school;settings["schoolName"]=name;settings["loginOtpEnabled"]=false;settings["deviceBindingEnabled"]=true;
        if(snapshot["v12"] is JsonObject extensions)extensions["tenant"]=new JsonObject{["schoolId"]=school};
        foreach(var account in Rows(snapshot,"users")) {
            if(Text(account,"password").Length>0||Text(account,"temporaryPassword").Length>0)
                throw new ApiProblemException(400,"PLAINTEXT_ACCOUNT_NOT_ALLOWED","احفظ كلمات المستخدمين بتجزئات آمنة قبل إنشاء المساحة.");
        }
        // Public school codes may rotate; this server-owned school identity does not.
        snapshot["_serverSchoolIdentity527"]=Guid.NewGuid().ToString("N");
        var digest=Hashing.Sha256Hex(CanonicalJson(snapshot));
        await using(var insert=Command(db,tx,"INSERT INTO schools(id,name,token_hash,current_revision,snapshot) VALUES(@school,@name,@token,0,@snapshot::jsonb)",("school",school),("name",name),("token",Hashing.Sha256Hex(token)),("snapshot",snapshot.ToJsonString())))await insert.ExecuteNonQueryAsync(ct);
        var store=await SchoolDocumentStore.InitializeAsync(db,tx,school,snapshot,0,ct);
        await SyncService.SyncAccountsAsync(db,tx,school,snapshot,ct);
        if(!JsonNode.DeepEquals(snapshot,await store.ReadAsync(null,ct)))throw new ApiProblemException(409,"REGISTRATION_ROUNDTRIP_MISMATCH","لم تطابق قراءة البداية البيانات المحفوظة؛ أُلغي الإنشاء.");
        await using(var receipt=Command(db,tx,"INSERT INTO native_registrations(school_id,owner_id,device_id,initial_digest) VALUES(@school,@owner,@device,@digest)",("school",school),("owner",Text(owner,"id")),("device",device),("digest",digest)))await receipt.ExecuteNonQueryAsync(ct);
        if(hosted is not null)await ConsumeHostedInvitation489Async(db,tx,hosted,school,device,invitation!,ct);
        await tx.CommitAsync(ct);
        if(hosted is not null)return HostedRegistrationReceipt489(school,0L,false,hosted);
        return new{ok=true,schoolId=school,revision=0L,alreadyRegistered=false,roundtripVerified=true,message="تم إنشاء مساحة المدرسة على ASP.NET API وتأكيد نسخة البداية."};
    }

    private async Task<object> SecurityPolicyAsync(JsonObject request,CancellationToken ct)
    {
        if(Yes(request,"loginOtpEnabled"))throw new ApiProblemException(409,"OTP_PROVIDER_REQUIRED","التحقق بالهاتف يحتاج خدمة إرسال معتمدة؛ سياسة API الحالية كلمة المرور وربط الجهاز.");
        await using var db=await database.OpenAsync(ct);await using var tx=await db.BeginTransactionAsync(ct);
        var actor=await AuthenticateAsync(db,tx,request,true,ct);RequireAdmin(actor);
        // Native portal writes already enforce binding inside the same school lock.
        await tx.CommitAsync(ct);
        return new{ok=true,schoolId=actor.SchoolId,revision=actor.Revision,loginOtpEnabled=false,deviceBindingEnabled=true,requiresDeviceApproval=!CredentialFirstLogin508Enabled(actor.SchoolId),credentialFirstLogin508Version=1,credentialFirstLogin508Enabled=CredentialFirstLogin508Enabled(actor.SchoolId)};
    }
}
