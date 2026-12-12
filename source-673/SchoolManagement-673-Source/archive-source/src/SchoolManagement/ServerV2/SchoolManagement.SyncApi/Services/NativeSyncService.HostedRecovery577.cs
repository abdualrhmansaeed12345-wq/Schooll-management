using System.Globalization;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using SchoolManagement.Mobile;
using SchoolManagement.SyncApi.Infrastructure;

namespace SchoolManagement.SyncApi.Services;

internal sealed partial class NativeSyncService
{
    // Only a dedicated single-school hosted VPS may redeem its operator-issued
    // invitation for this recovery. No directory authority is conferred by an
    // old portable archive. Ordinary creation and existing schools are untouched.
    private static readonly SemaphoreSlim HostedRecovery577Gate=new(1,1);
    private sealed record ActiveRestore689(string Scope,string Stage,long Bytes);
    private static volatile ActiveRestore689? _activeRestore689;
    private async Task<object> HostedDisasterRecovery577Async(JsonObject request,CancellationToken ct)
    {
        if(!configuration.GetValue("NativeApi:HostedRegistration489Enabled",false) ||
           configuration.GetValue("NativeApi:MaxRegisteredSchools",100)!=1 ||
           configuration.GetValue("SchoolDirectory:Enabled",false))
            throw new ApiProblemException(403,"RECOVERY_HOST_NOT_DEDICATED","الاستعادة من التطبيق متاحة على استضافة خاصة بمدرسة واحدة فقط.");
        var endpoint=HostedSchoolInvitations489.ConfiguredEndpoint(configuration,true);
        if(HostedSchoolInvitations489.CanonicalEndpoint(Text(request,"hostedEndpoint489"))!=endpoint)
            throw new ApiProblemException(409,"HOSTED_ENDPOINT_MISMATCH","الرابط لا يطابق الاستضافة المعتمدة.");
        var invite=Text(request,"registrationInvite489");
        if(!HostedSchoolInvitations489.ValidInvitation(invite))
            throw new ApiProblemException(403,"HOSTED_INVITATION_INVALID","دعوة الاستضافة غير صالحة.");
        var hosted=new HostedRegistration489(Hashing.Sha256Hex(invite),endpoint);
        return await RestorePortable767Async(request,ct,endpoint,hosted,null);
    }

    // A local file handle is supplied only by the operator process. No HTTP
    // field, forwarded address or archive property can select this mode.
    private async Task<object> RestorePortable767Async(JsonObject request,CancellationToken ct,string endpoint,HostedRegistration489? hosted,FileStream? localFile)
    {
        if((hosted is null)==(localFile is null) || (localFile!=null && request.ContainsKey("transfer676")))
            throw new InvalidOperationException("Invalid recovery transport");
        var scope689=Hashing.Sha256Hex(CanonicalJson(new JsonArray(hosted?.InvitationHash,Text(request,"schoolId"),Text(request,"deviceId"),Text(request,"hash676"),Number(request,"size676"))));
        if(!await HostedRecovery577Gate.WaitAsync(0,ct))
        {
            var active=_activeRestore689;
            if(active?.Scope==scope689 && Text(request,"transfer676")=="status")
                return new {ok=true,schoolId=Text(request,"schoolId"),backupSha256=Text(request,"hash676"),received676=active.Bytes,processing689=true,stage689=active.Stage};
            throw new ApiProblemException(429,"RECOVERY_BUSY","توجد عملية استعادة قيد التحقق. أعد المحاولة لاحقاً.");
        }
        var trace=Hashing.Sha256Hex(endpoint+"|"+Text(request,"schoolId")+"|"+hosted?.InvitationHash+"|"+Text(request,"hash676")).ToUpperInvariant()[..20];
        using var applyDeadline=new CancellationTokenSource(TimeSpan.FromMinutes(45));
        byte[]? encoded=null,plain=null;
        RecoveryRows726? spooled=null;
        JsonDocument? projection=null;
        long archiveBytes=0;
        string stage578="invitation";
        try
        {
            // Check the operator's invitation before any expensive decoding.
            await database.VerifySchemaAsync(ct);
            if(hosted!=null)
            await using(var pre=await database.OpenAsync(ct))
            await using(var cmd=pre.CreateCommand())
            {
                cmd.CommandText="SELECT 1 FROM native_hosted_invites489 WHERE invite_hash=@hash AND (consumed_at IS NOT NULL OR expires_at>clock_timestamp())";
                cmd.Parameters.AddWithValue("hash",hosted.InvitationHash);
                if(await cmd.ExecuteScalarAsync(ct) is null)throw new ApiProblemException(403,"HOSTED_INVITATION_INVALID","الدعوة غير صالحة أو منتهية.");
            }
            stage578="backup-decode";
            const int maximum=24*1024*1024;
            var backupHash=Text(request,"hash676");
            void ReadArchive(Stream archive)
            {
                _activeRestore689=new(scope689,"verify",archive.Length);
                archiveBytes=archive.Length;
                stage578="backup-decode";
                if(archiveBytes>128L*1024*1024)
                {
                    var header=new byte[44];archive.ReadExactly(header.AsSpan(0,8));
                    if(header.AsSpan(0,8).SequenceEqual("SMEDB406"u8))
                    {
                        using var frame=new BackupCodec.FrameStream676(archive,header,MaxRecovery676);
                        // The authenticated row spool can be almost as large as the plaintext archive.
                        // Never start it when the actual scratch volume cannot hold that upper bound.
                        EnsureRecoveryScratchSpace726(frame.Length);
                        stage578="backup-row-spool";
                        spooled=new RecoveryRows726();
                        projection=spooled.Read(frame,ct);
                    }
                    else
                    {
                        archive.Position=0;
                        plain=BackupCodec.DecodeStream411(archive,600L*1024*1024);
                    }
                }
                else plain=BackupCodec.DecodeStream411(archive,600L*1024*1024);
            }
            if(localFile!=null)
            {
                backupHash=Convert.ToHexString(await SHA256.HashDataAsync(localFile,ct)).ToLowerInvariant();
                localFile.Position=0;
                ReadArchive(localFile);
            }
            else if(request.ContainsKey("transfer676") && hosted!=null)
            {
                var completed=await CompletedRecovery676Async(request,hosted.InvitationHash,ct);
                if(completed!=null)return completed;
                if(Text(request,"transfer676")!="finish")
                    return await TransferRecovery676Async(request,hosted.InvitationHash,backupHash,null,ct);
                stage578="backup-assembly";
                var options=new FileStreamOptions { Mode=FileMode.CreateNew,Access=FileAccess.ReadWrite,Share=FileShare.None,BufferSize=128*1024,Options=FileOptions.DeleteOnClose|FileOptions.SequentialScan };
                if(!OperatingSystem.IsWindows())options.UnixCreateMode=UnixFileMode.UserRead|UnixFileMode.UserWrite;
                using var archive=new FileStream(Path.Combine(Path.GetTempPath(),Path.GetRandomFileName()),options);
                await TransferRecovery676Async(request,hosted.InvitationHash,backupHash,archive,ct);
                ReadArchive(archive);
            }
            else
            {
                var payload=Text(request,"backup577");
                if(payload.Length<48||payload.Length>4*((maximum+2)/3))
                    throw new ApiProblemException(413,"RECOVERY_BACKUP_SIZE","حجم النسخة يتجاوز حد الرفع المباشر الآمن (24 MiB). بقي الأصل محفوظاً.");
                try{encoded=Convert.FromBase64String(payload);if(encoded.Length>maximum)throw new InvalidDataException("حجم النسخة أكبر من الحد.");plain=BackupCodec.Decode(encoded,maximum);}
                catch(Exception e)when(e is FormatException or InvalidDataException or CryptographicException)
                {throw new ApiProblemException(400,"RECOVERY_BACKUP_INVALID","النسخة غير مكتملة أو غير صالحة.");}
                backupHash=Hashing.Sha256Hex(encoded);
            }
            using var parsed=projection??JsonDocument.Parse(plain!);
            var username=Text(request,"username");var password=Text(request,"password");var oldToken=Text(request,"oldToken577");var token=Text(request,"newToken577");
            var device=Text(request,"deviceId");
            if(device.Length is <8 or >200||token.Length is <10 or >128||!System.Text.RegularExpressions.Regex.IsMatch(token,@"\A[A-Za-z0-9_-]+\z")||Hashing.FixedEqualsText(token,oldToken))
                throw new ApiProblemException(400,"RECOVERY_INPUT_INVALID","معرف الجهاز أو رمز الأمان الجديد غير صالح.");
            stage578="original-credentials";
            var proof=RecoveryCredentials576.Assert(parsed.RootElement,new(username,password,oldToken));
            stage578="packed-baseline-native579";
            try{RecoveryBaseline579.Verify(parsed.RootElement,ct,archiveBytes,spooled is null ? null : spooled.Resolve);}
            catch(InvalidDataException){throw new ApiProblemException(409,"RECOVERY_BASELINE_INVALID","تعذر التحقق من أساس المزامنة المحفوظ؛ لم تُعتمد الاستعادة.");}
            var source=JsonObject.Create(parsed.RootElement)??throw new InvalidDataException("النسخة لا تحتوي قاعدة كاملة.");
            var school=proof.SchoolId;
            var oldRevision=PortableSourceRevision767(source,school);
            stage578="journal";
            var journal=source["_localSyncAck317"];
            var operations=journal?["operations"] as JsonArray??new JsonArray();
            var pending=operations.OfType<JsonObject>().Count(o=>Text(o,"status") is not ("Acknowledged" or "Skipped"));
            foreach(var operation in operations.OfType<JsonObject>())
                oldRevision=Math.Max(oldRevision,Math.Max(Number(operation,"baseRevision"),Number(operation,"serverRevision")));
            if(oldRevision<0||oldRevision>=9007199254740990L)throw new InvalidDataException("رقم مراجعة النسخة غير صالح.");
            var revision=oldRevision+1;
            var snapshot=source; // owned, parsed only once; verified original bytes remain untouched
            stage578="school-record-validation";
            SnapshotValidator.ValidateHistorical452(snapshot,new[]{"users","years","financialYears","classes","classSubjects","subjects","students","guardians","studentGuardians292","academicHistory"},snapshot);
            var owner=Rows(snapshot,"users").Single(u=>Text(u,"id")==proof.UserId);
            if(!IsAdmin(owner)||Text(owner,"branchId").Length>0||!PasswordMatches(Text(owner,"passwordSalt"),Text(owner,"passwordHash"),password))
                throw new UnauthorizedAccessException("لم يثبت حساب الإدارة الكامل.");
            if(Rows(snapshot,"users").Any(u=>Text(u,"password").Length>0||Text(u,"temporaryPassword").Length>0))
                throw new InvalidDataException("توجد كلمات مرور صريحة في النسخة؛ يلزم فحصها قبل الاستعادة.");
            var name=Text(snapshot["settings"],"schoolName").Trim();
            if(name.Length is <3 or >120||name.Any(char.IsControl))throw new InvalidDataException("اسم المدرسة غير صالح.");

            if(school!=Text(request,"schoolId"))throw new ApiProblemException(409,"RECOVERY_SCHOOL_MISMATCH","النسخة لا تطابق رمز المدرسة المفتوحة.");
            var requestDigest=Hashing.Sha256Hex(CanonicalJson(new JsonObject{["format"]="disaster577",["schoolId"]=school,["backupSha256"]=backupHash,["username"]=username.Trim().ToLowerInvariant(),["owner"]=proof.UserId,["device"]=device,["endpoint"]=endpoint,["tokenHash"]=Hashing.Sha256Hex(token)}));
            bool apply=Yes(request,"apply577");
            if(apply&&(!Yes(request,"acceptLostHistory577")||!Hashing.FixedEqualsHex(requestDigest,Text(request,"previewDigest577"))))
                throw new ApiProblemException(409,"RECOVERY_PREVIEW_REQUIRED","راجع معاينة النسخة نفسها وأكد إيقاف الكتابة على المصدر قبل النقل.");
            stage578="target-and-invitation";
            await using var target=await database.OpenAsync(ct);
            await using var tx=await target.BeginTransactionAsync(ct);
            await using(var gate=Command(target,tx,"SELECT pg_advisory_xact_lock(338001)"))await gate.ExecuteNonQueryAsync(ct);
            await using(var gate=Command(target,tx,"SELECT pg_advisory_xact_lock(hashtextextended(@school,337))",("school",school)))await gate.ExecuteNonQueryAsync(ct);
            var invitation=hosted is null ? null : await LockHostedInvitation489Async(target,tx,hosted,school,device,requestDigest,ct);
            if(invitation?.Consumed==true || (localFile!=null && await LocalReceiptMatches767Async(target,tx,school,device,requestDigest,ct)))
            {
                // Lost response: verify exact receipt AND the current credentials.
                var current=await AuthenticateAsync(target,tx,new JsonObject{["schoolId"]=school,["username"]=username,["password"]=password,["token"]=token},false,ct);
                RequireAdmin(current);
                await using var receipt=Command(target,tx,"SELECT metadata->>'backupSha256',metadata->>'recoveryRevision576' FROM native_legacy_state WHERE school_id=@school",("school",school));
                await using var row=await receipt.ExecuteReaderAsync(ct);
                if(!await row.ReadAsync(ct)||row.GetString(0)!=backupHash||row.GetString(1)!=revision.ToString(CultureInfo.InvariantCulture))
                    throw new ApiProblemException(409,"RECOVERY_RECEIPT_MISMATCH","الدعوة مستعملة ولا تطابق إيصال الاستعادة.");
                return new{ok=true,schoolId=school,revision,backupSha256=backupHash,previewDigest577=requestDigest,roundtripVerified=true,alreadyRecovered=true};
            }
            await using(var exists=Command(target,tx,"SELECT 1 FROM schools LIMIT 1"))
                if(await exists.ExecuteScalarAsync(ct) is not null)throw new ApiProblemException(409,"RECOVERY_TARGET_NOT_EMPTY","توجد مدرسة على هذا الخادم؛ لن تستبدل الاستعادة بياناتها.");
            if(!apply)return new{ok=true,schoolId=school,schoolName=name,revision,backupSha256=backupHash,previewDigest577=requestDigest,students=Rows(snapshot,"students").Count(),staff=Rows(snapshot,"staff").Count(),invoices=Rows(snapshot,"invoices").Count(),payments=Rows(snapshot,"payments").Count(),pendingLocalOperations=pending,archivedLocalOperations=operations.Count,previewOnly=true};
            // Once the authenticated user approves the exact preview, finish the
            // atomic transaction even if the mobile HTTP connection disappears.
            ct=applyDeadline.Token;
            if(_activeRestore689 is {} active689)_activeRestore689=active689 with {Stage="restore"};
            stage578="prepare-server-snapshot";
            CleanRegistrationLocalData489(snapshot);
            var settings=snapshot["settings"]!.AsObject();
            foreach(var key in new[]{"hybridLink435","localWorkspace435","officeBaselinePatch447","isScopedDevice","officeScoped"})settings.Remove(key);
            settings["schoolCode"]=school;settings["schoolName"]=name;settings["loginOtpEnabled"]=false;settings["deviceBindingEnabled"]=true;
            var extensions=snapshot["v12"]!.AsObject();extensions["tenant"]=new JsonObject{["schoolId"]=school};
            // This local queue is archived in the original, not imported as
            // accepted server work. No business transaction is re-executed.
            extensions.Remove("portalQueue");
            var oldIdentity=Text(snapshot,"_serverSchoolIdentity527");
            snapshot["_serverSchoolIdentity527"]=Guid.NewGuid().ToString("N");
            var restoredAt=DateTime.UtcNow.ToString("yyyy-MM-ddTHH:mm:ss.fffZ",CultureInfo.InvariantCulture);
            var metadata=new JsonObject{["disasterRecovery576"]=true,["backupSha256"]=backupHash,["priorServerIdentity"]=oldIdentity,
                ["priorRevision"]=oldRevision,["recoveryRevision576"]=revision,["recoveryAt576"]=restoredAt,
                ["archivedLocalOperations"]=operations.Count,["pendingLocalOperations"]=pending,
                ["yearResetRevision"]=revision,["yearResetAt"]=restoredAt};

            metadata[hosted is null ? "computerRecovery767" : "hostedRecovery577"]=true;
            if(hosted!=null && request.ContainsKey("transfer676"))
            {
                metadata["receiptProof676"]=ReceiptProof676(request);
                metadata["backupBytes676"]=Number(request,"size676");
                var stageKey=Hashing.Sha256Hex(CanonicalJson(new JsonArray(hosted.InvitationHash,school,device,backupHash,Number(request,"size676"))));
                stage578="clear-verified-upload";
                await ClearVerifiedUpload726Async(target,tx,stageKey,archiveBytes,ct);
            }
            stage578="create-restored-school";
            await using(var insert=Command(target,tx,"INSERT INTO schools(id,name,token_hash,current_revision,snapshot) VALUES(@school,@name,@token,@revision,@snapshot::jsonb)",("school",school),("name",name),("token",Hashing.Sha256Hex(token)),("revision",revision),("snapshot",localFile!=null || request.ContainsKey("transfer676") ? "{}" : snapshot.ToJsonString())))await insert.ExecuteNonQueryAsync(ct);
            stage578="write-school-records";
            var store=await SchoolDocumentStore.InitializeAsync(target,tx,school,snapshot,revision,ct,spooled);
            stage578="write-school-accounts";
            await SyncService.SyncAccountsAsync(target,tx,school,snapshot,ct);
            stage578="verify-stored-snapshot";
            if(!await store.VerifyRecovery676Async(snapshot,ct,spooled))throw new InvalidDataException("قراءة قاعدة الاستعادة لا تطابق الصورة المحفوظة.");
            await using(var row=Command(target,tx,"INSERT INTO native_legacy_state(school_id,metadata,device_commands) VALUES(@school,@meta::jsonb,'[]'::jsonb)",("school",school),("meta",metadata.ToJsonString())))await row.ExecuteNonQueryAsync(ct);
            await using(var row=Command(target,tx,"INSERT INTO native_registrations(school_id,owner_id,device_id,initial_digest) VALUES(@school,@owner,@device,@digest)",("school",school),("owner",proof.UserId),("device",device),("digest",requestDigest)))await row.ExecuteNonQueryAsync(ct);

            stage578="commit-invitation";
            if(hosted!=null)
                await ConsumeHostedInvitation489Async(target,tx,hosted,school,device,invitation!,ct);
            stage578="commit-transaction";
            await tx.CommitAsync(ct);
            return new{ok=true,schoolId=school,revision,backupSha256=backupHash,previewDigest577=requestDigest,roundtripVerified=true,oldAcknowledgementsImported=false,requiresFreshDeviceLogin=true};
        }
        catch(UnauthorizedAccessException){throw new ApiProblemException(403,"RECOVERY_CREDENTIALS_INVALID","اسم المدير الأصلي أو كلمة مروره أو رمز الأمان الأصلي غير مطابق للنسخة.");}
        catch(InvalidDataException e){throw new ApiProblemException(409,"RECOVERY_VALIDATION_FAILED",e.Message);}
        catch(JsonException){throw new ApiProblemException(400,"RECOVERY_BACKUP_INVALID","بيانات النسخة غير صالحة.");}
        catch(TimeoutException){throw new ApiProblemException(503,"RECOVERY_TIMEOUT578","انتهت مهلة الاستعادة في المرحلة "+stage578+"؛ أعد فحص نفس النسخة والدعوة والرمز الجديد قبل أي تغيير.");}
        catch(ArgumentException) when(stage578=="school-record-validation"){throw new ApiProblemException(409,"RECOVERY_RECORD_KEYS578","تعذر التحقق من مفاتيح السجلات؛ قد توجد معرفات مكررة في النسخة. بقي الأصل محفوظاً.");}
        catch(ApiProblemException){throw;}
        catch(OperationCanceledException){throw;}
        catch(Npgsql.PostgresException ex) when (ex.SqlState == "53100")
        {
            throw new ApiProblemException(507,"RECOVERY_SERVER_STORAGE726","امتلأ قرص خادم المزامنة في مرحلة "+stage578+". حرر مساحة على الخادم ثم افحص نفس طلب الاستعادة.");
        }
        catch(Npgsql.NpgsqlException ex) when (ex.GetBaseException() is TimeoutException)
        {
            throw new ApiProblemException(503,"RECOVERY_DATABASE_TIMEOUT726","انتهت مهلة قاعدة بيانات الخادم في مرحلة "+stage578+". أعد فحص الطلب نفسه لاستئناف الاستعادة.");
        }
        catch(Npgsql.PostgresException ex){throw new ApiProblemException(500,"RECOVERY_DATABASE578","تعذر اعتماد الاستعادة في مرحلة "+stage578+" (SQLSTATE "+ex.SqlState+"). افحص نفس الطلب؛ لا تحذف الأصل.");}
        catch(IOException ex){Console.Error.WriteLine("Hosted restore {0}: {1} IO HResult=0x{2:X8}",trace,stage578,ex.HResult);throw new ApiProblemException(503,"RECOVERY_IO726","تعذر قراءة أو كتابة ملفات الاستعادة في مرحلة "+stage578+". افحص مساحة القرص وصلاحيات المجلد المؤقت ثم استأنف نفس النسخة؛ بقي الأصل محفوظاً.");}
        catch(Exception ex){throw new ApiProblemException(500,"RECOVERY_STAGE578","تعذر الاسترداد في مرحلة "+stage578+" ("+ex.GetType().Name+"). حالة الاعتماد غير مؤكدة؛ بقي الأصل محفوظاً.");}
        finally{projection?.Dispose();spooled?.Dispose();_activeRestore689=null;Console.WriteLine("Hosted restore {0}: {1}",trace,stage578);if(encoded is not null)CryptographicOperations.ZeroMemory(encoded);if(plain is not null)CryptographicOperations.ZeroMemory(plain);HostedRecovery577Gate.Release();}
    }
}
