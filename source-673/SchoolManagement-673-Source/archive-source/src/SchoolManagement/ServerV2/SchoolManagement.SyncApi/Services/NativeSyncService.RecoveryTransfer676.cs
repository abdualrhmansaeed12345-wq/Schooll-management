using System.Data;
using System.Text;
using System.Security.Cryptography;
using System.Text.Json.Nodes;
using System.Text.RegularExpressions;
using SchoolManagement.SyncApi.Infrastructure;

namespace SchoolManagement.SyncApi.Services;

internal sealed partial class NativeSyncService
{
    private const int RecoveryChunk676 = 1024 * 1024;
    private const long MaxRecovery676 = SchoolManagement.Mobile.BackupCodec.HostedMaximumBytes726;

    // Resolve the actual temporary-files volume, not merely '/' on Linux.
    // Check again after upload because database growth can consume free space.
    private static void EnsureRecoveryScratchSpace726(long required)
    {
        var directory = Path.GetFullPath(Path.GetTempPath());
        var comparison = OperatingSystem.IsWindows() ? StringComparison.OrdinalIgnoreCase : StringComparison.Ordinal;
        var volume = DriveInfo.GetDrives().Where(d => {
            var mount = d.RootDirectory.FullName;
            var prefix = Path.EndsInDirectorySeparator(mount) ? mount : mount + Path.DirectorySeparatorChar;
            return string.Equals(Path.TrimEndingDirectorySeparator(directory), Path.TrimEndingDirectorySeparator(mount), comparison)
                || directory.StartsWith(prefix, comparison);
        }).OrderByDescending(d => d.RootDirectory.FullName.Length).FirstOrDefault()
            ?? new DriveInfo(Path.GetPathRoot(directory)!);
        if (volume.IsReady && volume.AvailableFreeSpace < required)
            throw new ApiProblemException(507,"RECOVERY_TEMP_SPACE","مساحة ملفات التحقق المؤقتة غير كافية. حرر مساحة على قرص الاستعادة ثم استأنف نفس النسخة؛ لم تُستبدل بيانات المدرسة.");
    }

    // Lock one verified upload, then bound the work per SQL command. Cascading
    // a multi-GiB bytea archive in a single statement can exceed the provider's
    // command timeout. These deletes and the school receipt commit together.
    private static async Task ClearVerifiedUpload726Async(Npgsql.NpgsqlConnection db,
        Npgsql.NpgsqlTransaction tx, string key, long size, CancellationToken ct)
    {
        await using (var folder = Command(db,tx,
            "SELECT received FROM hosted_restore676 WHERE slot AND upload_key=@key FOR UPDATE",("key",key)))
        {
            if (await folder.ExecuteScalarAsync(ct) is not long received || received != size)
                throw new InvalidDataException("تغيرت جلسة الرفع قبل اعتماد النسخة.");
        }
        const long batchBytes = 64L * RecoveryChunk676;
        await using var parts = Command(db,tx,
            "DELETE FROM hosted_restore_parts676 WHERE slot AND byte_offset>=@low AND byte_offset<@high");
        parts.CommandTimeout = 120;
        var low = parts.Parameters.Add("low",NpgsqlTypes.NpgsqlDbType.Bigint);
        var high = parts.Parameters.Add("high",NpgsqlTypes.NpgsqlDbType.Bigint);
        for (long offset = 0; offset < size; offset += batchBytes)
        {
            var limit = Math.Min(size,offset + batchBytes);
            low.Value = offset;
            high.Value = limit;
            var removed = await parts.ExecuteNonQueryAsync(ct);
            if (removed != (limit - offset + RecoveryChunk676 - 1) / RecoveryChunk676)
                throw new InvalidDataException("تغير عدد أجزاء النسخة قبل اعتمادها.");
        }
        await using var clear = Command(db,tx,"DELETE FROM hosted_restore676 WHERE slot AND upload_key=@key",("key",key));
        if (await clear.ExecuteNonQueryAsync(ct) != 1)
            throw new InvalidDataException("تعذر تأكيد جلسة الرفع.");
    }

    private static string ReceiptProof676(JsonObject request)
    {
        var identity=new JsonArray();
        foreach(var field in new[]{"schoolId","deviceId","hash676","size676","username","password","oldToken577","newToken577","hostedEndpoint489"})
            identity.Add(Text(request,field));
        return Convert.ToHexString(HMACSHA256.HashData(Encoding.UTF8.GetBytes(Text(request,"registrationInvite489")),
            Encoding.UTF8.GetBytes(CanonicalJson(identity))));
    }

    private async Task<object?> CompletedRecovery676Async(JsonObject request,string inviteHash,CancellationToken ct)
    {
        var school=Text(request,"schoolId");
        var hash=Text(request,"hash676");
        await using var db=await database.OpenAsync(ct);
        await using var tx=await db.BeginTransactionAsync(ct);
        await using var cmd=Command(db,tx,"SELECT m.metadata->>'backupSha256',m.metadata->>'receiptProof676',m.metadata->>'recoveryRevision576',m.metadata->>'backupBytes676' FROM native_hosted_invites489 i JOIN native_legacy_state m ON m.school_id=i.consumed_school_id WHERE i.invite_hash=@invite AND i.consumed_school_id=@school AND i.consumed_device_id=@device",
            ("invite",inviteHash),("school",school),("device",Text(request,"deviceId")));
        string proof; long revision,size;
        await using(var row=await cmd.ExecuteReaderAsync(ct))
        {
            if(!await row.ReadAsync(ct))return null;
            if(row.IsDBNull(1)||row.GetString(0)!=hash||!long.TryParse(row.GetString(3),out size)||size!=Number(request,"size676"))
                throw new ApiProblemException(409,"RECOVERY_RECEIPT_MISMATCH","الدعوة مستخدمة لنسخة أخرى.");
            proof=row.GetString(1);
            revision=long.Parse(row.GetString(2),System.Globalization.CultureInfo.InvariantCulture);
        }
        if(Text(request,"transfer676")=="status")return new {ok=true,schoolId=school,backupSha256=hash,received676=size};
        if(Text(request,"transfer676")!="finish"||!Hashing.FixedEqualsHex(proof,ReceiptProof676(request)))
            throw new ApiProblemException(403,"RECOVERY_RECEIPT_MISMATCH","لم تتطابق بيانات إيصال الاستعادة.");
        RequireAdmin(await AuthenticateAsync(db,tx,new JsonObject {["schoolId"]=school,["username"]=Text(request,"username"),["password"]=Text(request,"password"),["token"]=Text(request,"newToken577")},false,ct));
        return new {ok=true,schoolId=school,revision,backupSha256=hash,roundtripVerified=true,alreadyRecovered=true};
    }

    private async Task<object> TransferRecovery676Async(JsonObject request, string invitationHash,
        string hash, FileStream? assembled, CancellationToken ct)
    {
        var size = Number(request, "size676");
        var device = Text(request, "deviceId");
        var school = Text(request, "schoolId");
        if (!Regex.IsMatch(hash, @"\A[a-f0-9]{64}\z") || size is < 36 or > MaxRecovery676 ||
            device.Length is < 8 or > 200 || school.Length is < 4 or > 64)
            throw new ApiProblemException(400,"RECOVERY_TRANSFER_INVALID","بيانات نقل النسخة غير صالحة.");
        var key = Hashing.Sha256Hex(CanonicalJson(new JsonArray(invitationHash,school,device,hash,size)));
        await using var db = await database.OpenAsync(ct);
        await using var tx = await db.BeginTransactionAsync(ct);
        await using (var gate = Command(db,tx,"SELECT pg_advisory_xact_lock(676338)"))
            await gate.ExecuteNonQueryAsync(ct);
        var operation = Text(request,"transfer676");
        // Consumed invitations can only read their matching staged file for receipt replay.
        await using (var permit = Command(db,tx,"SELECT 1 FROM native_hosted_invites489 WHERE invite_hash=@invite AND ((consumed_at IS NULL AND expires_at>clock_timestamp()) OR (@receipt AND consumed_school_id=@school AND consumed_device_id=@device))",
            ("invite",invitationHash),("receipt",operation is "status" or "finish"),("school",school),("device",device)))
            if (await permit.ExecuteScalarAsync(ct) is null)
                throw new ApiProblemException(403,"HOSTED_INVITATION_INVALID","الدعوة لا تسمح بهذه العملية.");
        if (operation == "status")
        {
            // A committed matching receipt is handled before reaching staging.
            await using var occupied=Command(db,tx,"SELECT EXISTS(SELECT 1 FROM schools)");
            if(await occupied.ExecuteScalarAsync(ct) is true)
                throw new ApiProblemException(409,"RECOVERY_TARGET_NOT_EMPTY","توجد مدرسة على الاستضافة. لم يبدأ رفع النسخة.");
            EnsureRecoveryScratchSpace726(size);
            await using var clean = Command(db,tx,"DELETE FROM hosted_restore676 WHERE upload_key<>@key AND touched<clock_timestamp()-interval '24 hours'",("key",key));
            await clean.ExecuteNonQueryAsync(ct);
            await using var init = Command(db,tx,"INSERT INTO hosted_restore676(slot,upload_key) SELECT true,@key WHERE EXISTS(SELECT 1 FROM native_hosted_invites489 WHERE invite_hash=@invite AND consumed_at IS NULL) ON CONFLICT DO NOTHING",("key",key),("invite",invitationHash));
            await init.ExecuteNonQueryAsync(ct);
        }
        await using var status = Command(db,tx,"SELECT received FROM hosted_restore676 WHERE slot AND upload_key=@key",("key",key));
        if (await status.ExecuteScalarAsync(ct) is not long received)
            throw new ApiProblemException(409,"RECOVERY_UPLOAD_BUSY","توجد نسخة أخرى قيد الرفع أو انتهت جلسة النقل.");
        if (operation == "part")
        {
            var offset = Number(request,"offset676",-1);
            var length = (int)Math.Min(RecoveryChunk676,size-received);
            var payload = Text(request,"part676");
            if (offset != received || length <= 0 || payload.Length != 4*((length+2)/3))
                throw new ApiProblemException(409,"RECOVERY_UPLOAD_OFFSET","أعد فحص موضع النقل المؤكد.");
            byte[] bytes;
            try { bytes = Convert.FromBase64String(payload); }
            catch (FormatException) { throw new ApiProblemException(400,"RECOVERY_UPLOAD_PART","ترميز الجزء غير صالح."); }
            if (bytes.Length != length || !Hashing.FixedEqualsHex(Hashing.Sha256Hex(bytes),Text(request,"partHash676"))) throw new ApiProblemException(400,"RECOVERY_UPLOAD_PART","طول الجزء غير صالح.");
            await using var insert = Command(db,tx,"INSERT INTO hosted_restore_parts676(slot,byte_offset,payload) VALUES(true,@pos,@bytes)",("pos",received),("bytes",bytes));
            await insert.ExecuteNonQueryAsync(ct);
            received += length;
            await using var update = Command(db,tx,"UPDATE hosted_restore676 SET received=@received,touched=clock_timestamp() WHERE slot",("received",received));
            await update.ExecuteNonQueryAsync(ct);
        }
        else if (operation == "finish" && assembled != null)
        {
            if(received != size) throw new ApiProblemException(409,"RECOVERY_UPLOAD_INCOMPLETE","رفع النسخة غير مكتمل.");
            EnsureRecoveryScratchSpace726(size);
            await using var parts = Command(db,tx,"SELECT byte_offset,payload FROM hosted_restore_parts676 WHERE slot ORDER BY byte_offset");
            await using var reader = await parts.ExecuteReaderAsync(CommandBehavior.SequentialAccess,ct);
            while(await reader.ReadAsync(ct))
            {
                if(reader.GetInt64(0)!=assembled.Position) throw new InvalidDataException("تسلسل أجزاء النسخة غير صالح.");
                using var part = reader.GetStream(1);
                await part.CopyToAsync(assembled, 128 * 1024, ct);
            }
            assembled.Position=0;
            if(assembled.Length!=size || !Hashing.FixedEqualsHex(hash,Convert.ToHexString(await SHA256.HashDataAsync(assembled,ct))))
                throw new InvalidDataException("بصمة النسخة المرفوعة لا تطابق الأصل.");
            assembled.Position=0;
        }
        else if(operation!="status") throw new ApiProblemException(400,"RECOVERY_TRANSFER_INVALID","عملية النقل غير صالحة.");
        await tx.CommitAsync(ct);
        return new {ok=true,schoolId=school,backupSha256=hash,received676=received};
    }
}
