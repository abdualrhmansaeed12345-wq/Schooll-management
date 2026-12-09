using System.Data;
using System.Text.Json.Nodes;
using System.Text.RegularExpressions;
using SchoolManagement.SyncApi.Infrastructure;

namespace SchoolManagement.SyncApi.Services;

internal sealed partial class NativeSyncService
{
    private async Task<object> ChangePassword387Async(JsonObject request, CancellationToken ct)
    {
        var next = Text(request, "newPassword");
        ValidatePassword678(next);
        var phone = Text(request, "firstLoginPhone");
        if (phone.Length > 0 && !Regex.IsMatch(phone, @"^\+?[0-9]{7,16}$")) throw new ApiProblemException(400, "PHONE_INVALID", "رقم الهاتف غير صالح.");
        await using var db = await database.OpenAsync(ct);
        await using var tx = await db.BeginTransactionAsync(IsolationLevel.ReadCommitted, ct);
        Actor actor; var repeated = false;
        try { actor = await AuthenticateAsync(db, tx, request, true, ct, requireToken: false); }
        catch (ApiProblemException error) when (error.Code == "LOGIN_FAILED")
        {
            // A lost response may leave the caller holding the former password.
            // Repetition is accepted only by authenticating the NEW current one;
            // it never sets another password or changes a second revision.
            var retry = request.DeepClone().AsObject(); retry["password"] = next; retry["adminPassword"] = next;
            actor = await AuthenticateAsync(db, tx, retry, true, ct, requireToken: false); repeated = true;
        }
        if (actor.Admin && !SchoolSecurityKeyValid509(actor.TokenHash,Text(request,"token")) && !ManagerCredentialValid375(actor,request))
            throw new ApiProblemException(403,"SCHOOL_TOKEN_INVALID","أول اعتماد للمدير على هذا الجهاز يحتاج رمز أمان المدرسة.");
        if (!actor.Admin) await BindDeviceAsync(db, tx, actor, request, ct, false);
        JsonObject stored;
        await using (var read = Command(db, tx, "SELECT payload::text FROM school_records WHERE school_id=@school AND collection_path=@path AND entity_id=@user",
            ("school", actor.SchoolId), ("path", SchoolDocumentStore.Key(["users"])), ("user", actor.UserId)))
        {
            stored = JsonNode.Parse(await read.ExecuteScalarAsync(ct) as string ?? throw new ApiProblemException(409, "ACCOUNT_RECORD_MISSING", "سجل الحساب غير متاح للتغيير."))!.AsObject();
        }
        if (Text(stored,"id") != actor.UserId || !string.Equals(Text(stored,"username").Trim(),Text(actor.User,"username").Trim(),StringComparison.OrdinalIgnoreCase)
            || !string.Equals(Text(stored,"role"),Text(actor.User,"role"),StringComparison.OrdinalIgnoreCase))
            throw new ApiProblemException(409,"ACCOUNT_CHANGED","سجل الحساب لا يطابق فهرس الدخول؛ لم تتغير بياناته.");
        if (repeated)
        {
            await tx.CommitAsync(ct); return PasswordReply387(actor, stored, request, actor.Revision, true);
        }
        var revision=await WritePassword678Async(db,tx,actor,stored,next,phone,ct);
        await tx.CommitAsync(ct);
        return PasswordReply387(actor, stored, request, revision, false);
    }
    private static void ValidatePassword678(string next)
    {
        if (next.Length is < 7 or > 128 || !Regex.IsMatch(next, @"\p{L}") || !Regex.IsMatch(next, @"\p{N}") || next.Any(char.IsControl))
            throw new ApiProblemException(400, "PASSWORD_POLICY", "اختر كلمة مرور من7 إلى128 خانة تحتوي حروفًا وأرقامًا.");
    }
    private static async Task<long> WritePassword678Async(Npgsql.NpgsqlConnection db,Npgsql.NpgsqlTransaction tx,Actor actor,JsonObject stored,string next,string phone,CancellationToken ct)
    {
        var before = stored.DeepClone(); var at = DateTimeOffset.UtcNow.ToString("O");
        var salt = Convert.ToHexString(System.Security.Cryptography.RandomNumberGenerator.GetBytes(16)).ToLowerInvariant();
        stored["passwordSalt"] = salt; stored["passwordHash"] = Hashing.PasswordHash(salt, next); stored["passwordAlgorithm"] = "pbkdf2-sha256";
        stored["passwordVersion"] = Number(stored, "passwordVersion") + 1; stored["sessionVersion"] = Number(stored, "sessionVersion") + 1;
        stored["password"] = ""; stored["temporaryPassword"] = ""; stored.Remove("hash"); stored.Remove("salt");
        stored["mustChangePassword"] = false; stored["forcePasswordChange"] = false; stored["passwordChangedAt"] = at;
        stored["firstLoginCompletedAt"] = at; stored["passwordSetupVersion"] = stored["passwordVersion"]!.DeepClone(); stored["updatedAt"] = at;
        if (phone.Length > 0) { stored["phone"] = phone; stored["firstLoginPhoneVerified"] = true; }
        var changes = new JsonArray(new JsonObject { ["path"] = new JsonArray("users", new JsonObject { ["id"] = actor.UserId }), ["beforeExists"] = true, ["afterExists"] = true, ["before"] = before, ["after"] = stored.DeepClone() });
        var store = await SchoolDocumentStore.OpenAsync(db, tx, actor.SchoolId, ct);
        await store.ApplyManyAsync(changes, ct);
        // Update this one login index entry. Rebuilding from a scoped users array
        // would remove unrelated accounts; they must remain byte-for-byte intact.
        var safe = stored.DeepClone().AsObject(); foreach (var key in new[] { "password", "temporaryPassword", "passwordHash", "passwordSalt", "hash", "salt", "pin", "otpSecret", "resetToken", "activationToken" }) safe.Remove(key);
        await using (var update = Command(db, tx, "UPDATE school_accounts SET password_salt=@salt,password_hash=@hash,payload=@payload::jsonb WHERE school_id=@school AND user_id=@user AND active=true",
            ("salt", salt), ("hash", Text(stored, "passwordHash")), ("payload", safe.ToJsonString()), ("school", actor.SchoolId), ("user", actor.UserId)))
            if (await update.ExecuteNonQueryAsync(ct) != 1) throw new ApiProblemException(409, "ACCOUNT_CHANGED", "تغير الحساب أثناء الحفظ.");
        var revision = actor.Revision + 1;
        await SaveChangesAsync(db, tx, actor.SchoolId, revision, changes, ct); await store.SaveAsync(revision, ct);
        return revision;
    }
    private static object PasswordReply387(Actor actor, JsonObject stored, JsonObject request, long revision, bool repeated)
    {
        var safe = stored.DeepClone().AsObject(); foreach (var key in new[] { "password", "temporaryPassword", "passwordHash", "passwordSalt", "hash", "salt", "pin", "otpSecret", "resetToken", "activationToken" }) safe.Remove(key);
        var current = actor with { User = safe, Revision = revision, CredentialVersion375 = Hashing.Sha256Hex(Text(stored,"passwordSalt") + "|" + Text(stored,"passwordHash") + "|" + Text(stored,"sessionVersion")) };
        return new { ok = true, revision, schoolId = actor.SchoolId, user = safe, credential = OwnCredential387(stored), alreadyApplied = repeated,
            passwordKdf387Version = 1, accountAuthenticated = true, adminKeyVerified = actor.Admin, syncAuthorized = true,
            managerCredential375Version = 1, managerCredential375 = ManagerCredential375(current,request) };
    }
    private static JsonObject OwnCredential387(JsonObject user) => new(user.Where(p => new[] {
        "id", "passwordSalt", "passwordHash", "passwordAlgorithm", "passwordVersion", "passwordChangedAt", "sessionVersion",
        "firstLoginCompletedAt", "passwordSetupVersion", "updatedAt", "password", "temporaryPassword", "mustChangePassword", "forcePasswordChange"
    }.Contains(p.Key)).Select(p => KeyValuePair.Create(p.Key, p.Value?.DeepClone())));
}
