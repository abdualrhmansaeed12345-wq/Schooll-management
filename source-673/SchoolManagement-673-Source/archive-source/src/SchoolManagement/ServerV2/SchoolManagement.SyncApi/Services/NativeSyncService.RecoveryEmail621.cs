using System.Data;
using System.Net.Mail;
using System.Text.Json.Nodes;
using SchoolManagement.SyncApi.Infrastructure;

namespace SchoolManagement.SyncApi.Services;

internal sealed partial class NativeSyncService
{
    // First enrollment only. Existing verified addresses cannot be silently
    // replaced by an account edit, imported contact, or client-supplied flag.
    private async Task<object> RecoveryEmail621Async(JsonObject request, CancellationToken ct)
    {
        if (!configuration.GetValue("NativeApi:RecoveryEmail621EnrollmentEnabled", false))
            throw new ApiProblemException(503,"RECOVERY_NOT_ENABLED","خدمة توثيق البريد غير مفعلة.");
        var keyText = SecretConfiguration.Read("SCHOOL_RECOVERY_HMAC_KEY");
        byte[] key;
        try { key = Convert.FromBase64String(keyText ?? ""); }
        catch (FormatException) { throw new ApiProblemException(503,"RECOVERY_NOT_CONFIGURED","خدمة توثيق البريد غير مهيأة."); }
        if (key.Length < 32) throw new ApiProblemException(503,"RECOVERY_NOT_CONFIGURED","خدمة توثيق البريد غير مهيأة.");
        try
        {
            await using var db = await database.OpenAsync(ct);
            await using var tx = await db.BeginTransactionAsync(IsolationLevel.ReadCommitted,ct);
            var actor = await AuthenticateAsync(db,tx,request,true,ct);
            // Require the actual school security key for initial admin enrollment.
            if (actor.Admin && !SchoolSecurityKeyValid509(actor.TokenHash,Text(request,"token")))
                throw new ApiProblemException(403,"SCHOOL_TOKEN_INVALID","يلزم رمز أمان المدرسة لتوثيق بريد المدير.");
            if (!actor.Admin) await BindDeviceAsync(db,tx,actor,request,ct,false);
            var profileEmail = Text(actor.User,"email").Trim();
            var email = Text(request,"email").Trim();
            if (email.Length == 0) email = profileEmail;
            var binding = Hashing.Sha256Hex(actor.CredentialVersion375 + "|" + profileEmail);
            if (email.Length > 254 || email.Any(char.IsControl) ||
                !MailAddress.TryCreate(email,out var address) ||
                !string.Equals(address.Address,email,StringComparison.OrdinalIgnoreCase))
                throw new ApiProblemException(400,"RECOVERY_EMAIL_MISSING","أدخل بريدك الإلكتروني الصحيح.");
            // Serialize enrollment decisions per school. The hourly school
            // budget and address registration must use the same transaction.
            // The lock is released before handing the code to the mail provider.
            await using (var gate = Command(db, tx,
                "SELECT pg_advisory_xact_lock(hashtextextended('recovery-email621:' || @school, 0))",
                ("school", actor.SchoolId)))
                await gate.ExecuteNonQueryAsync(ct);
            string? existing = null;
            await using (var read = Command(db,tx,"SELECT email FROM recovery_email621 WHERE school_id=@school AND user_id=@user",
                ("school",actor.SchoolId),("user",actor.UserId)))
                existing = await read.ExecuteScalarAsync(ct) as string;
            if (existing is not null)
            {
                if (!string.Equals(existing,email,StringComparison.OrdinalIgnoreCase))
                    throw new ApiProblemException(409,"RECOVERY_EMAIL_REPLACEMENT_REQUIRED","تغيير البريد الموثق يحتاج إجراء أمان مستقلاً.");
                await tx.CommitAsync(ct);
                return new { ok=true, verified=true };
            }

            await CheckEnrollmentAddress682Async(db,tx,actor,email,ct);
            if (Text(request,"action") == "recovery_email_begin621")
            {
                await using (var limit = Command(db,tx,
                    "SELECT count(*) FILTER (WHERE user_id=@user AND issued_at>clock_timestamp()-interval '1 hour'), count(*) FILTER (WHERE user_id=@user AND issued_at>clock_timestamp()-interval '1 minute'), count(*) FROM recovery_challenge621 WHERE school_id=@school AND issued_at>clock_timestamp()-interval '1 hour'",
                    ("school",actor.SchoolId),("user",actor.UserId)))
                await using (var reader = await limit.ExecuteReaderAsync(ct))
                {
                    await reader.ReadAsync(ct);
                    if (reader.GetInt64(0)>=5 || reader.GetInt64(1)>=1 || reader.GetInt64(2)>=100)
                        throw new ApiProblemException(429,"RECOVERY_RATE_LIMIT","انتظر قبل طلب رمز جديد.");
                }
                var id = RecoveryCode621.NewChallengeId();
                var version = RecoveryCode621.NewChallengeId();
                var code = RecoveryCode621.NewCode();
                var digest = RecoveryCode621.Digest(key,id,actor.SchoolId,actor.UserId,"verify-email",version,binding,code);
                await using (var invalidate = Command(db,tx,"UPDATE recovery_challenge621 SET consumed_at=clock_timestamp() WHERE school_id=@school AND user_id=@user AND purpose='verify-email' AND consumed_at IS NULL",
                    ("school",actor.SchoolId),("user",actor.UserId)))
                    await invalidate.ExecuteNonQueryAsync(ct);
                await using (var insert = Command(db,tx,
                    "INSERT INTO recovery_challenge621(id,school_id,user_id,purpose,email,email_version,credential_version,digest,issued_at,expires_at) VALUES(@id,@school,@user,'verify-email',@email,@version,@credential,@digest,clock_timestamp(),clock_timestamp()+interval '5 minutes')",
                    ("id",id),("school",actor.SchoolId),("user",actor.UserId),("email",email),("version",version),("credential",binding),("digest",digest)))
                    await insert.ExecuteNonQueryAsync(ct);
                await tx.CommitAsync(ct);
                try { await RecoveryMail621.SendAsync(email,code,ct); }
                catch (Exception)
                {
                    // No provider exception or address is returned to the caller.
                    // The committed challenge counts toward the limit even on delivery failure.
                    throw new ApiProblemException(503,"RECOVERY_MAIL_UNAVAILABLE","تعذر إرسال رمز التحقق؛ أعد المحاولة لاحقًا.");
                }
                return new { ok=true, verified=false, challengeId=id, expiresInSeconds=300 };
            }

            var challenge = Text(request,"challengeId");
            var supplied = Text(request,"code");
            if (challenge.Length !=64 || !challenge.All(Uri.IsHexDigit))
                throw new ApiProblemException(400,"RECOVERY_CODE_INVALID","رمز التحقق غير صالح أو منتهي.");
            string emailVersion="", credentialVersion="", targetEmail="";
            byte[] expected=[];
            DateTimeOffset issued=default, now=default;
            int attempts=0; bool consumed=true; bool found=false;
            await using (var read = Command(db,tx,
                "SELECT email,email_version,credential_version,digest,issued_at,clock_timestamp(),attempts,consumed_at IS NOT NULL OR expires_at<=clock_timestamp() FROM recovery_challenge621 WHERE id=@id AND school_id=@school AND user_id=@user AND purpose='verify-email' FOR UPDATE",
                ("id",challenge),("school",actor.SchoolId),("user",actor.UserId)))
            await using (var reader=await read.ExecuteReaderAsync(ct))
            {
                if (await reader.ReadAsync(ct))
                {
                    found=true; targetEmail=reader.GetString(0);emailVersion=reader.GetString(1);
                    credentialVersion=reader.GetString(2);expected=reader.GetFieldValue<byte[]>(3);
                    issued=reader.GetFieldValue<DateTimeOffset>(4);now=reader.GetFieldValue<DateTimeOffset>(5);
                    attempts=reader.GetInt32(6);consumed=reader.GetBoolean(7);
                }
            }
            var valid=found && !consumed && attempts<5 &&
                string.Equals(targetEmail,email,StringComparison.OrdinalIgnoreCase) &&
                (credentialVersion==binding || credentialVersion==actor.CredentialVersion375 && string.Equals(email,profileEmail,StringComparison.OrdinalIgnoreCase)) &&
                RecoveryCode621.Matches(key,challenge,actor.SchoolId,actor.UserId,"verify-email",emailVersion,credentialVersion,supplied,expected,issued,now,attempts,consumed);
            if (!valid)
            {
                if (found && !consumed && attempts<5)
                {
                    await using var fail=Command(db,tx,"UPDATE recovery_challenge621 SET attempts=attempts+1,consumed_at=CASE WHEN attempts+1>=5 THEN clock_timestamp() ELSE consumed_at END WHERE id=@id",("id",challenge));
                    await fail.ExecuteNonQueryAsync(ct);
                }
                await tx.CommitAsync(ct);
                throw new ApiProblemException(400,"RECOVERY_CODE_INVALID","رمز التحقق غير صالح أو منتهي.");
            }
            if (!string.Equals(profileEmail,email,StringComparison.OrdinalIgnoreCase))
                await UpdateOwnField682Async(db,tx,actor,"email",email,ct);
            await using (var verify=Command(db,tx,"INSERT INTO recovery_email621(school_id,user_id,email,version) VALUES(@school,@user,@email,@version)",
                ("school",actor.SchoolId),("user",actor.UserId),("email",email),("version",emailVersion)))
                await verify.ExecuteNonQueryAsync(ct);
            await using (var use=Command(db,tx,"UPDATE recovery_challenge621 SET consumed_at=clock_timestamp() WHERE id=@id",("id",challenge)))
                await use.ExecuteNonQueryAsync(ct);
            await tx.CommitAsync(ct);
            return new {ok=true,verified=true};
        }
        finally { System.Security.Cryptography.CryptographicOperations.ZeroMemory(key); }
    }
}
