using System.Security.Cryptography;
using System.Text.Json;
using Npgsql;
using SchoolManagement.Mobile;
using SchoolManagement.SyncApi.Infrastructure;

namespace SchoolManagement.SyncApi.Services;

internal sealed class SchoolDirectory449Service(SchoolDirectory449Store database, IConfiguration configuration) : IDisposable
{
    private readonly SchoolDirectory449Signer signer = new(configuration);
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);
    private const string Alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    // Internal test hosts can use the identical verifier with an ephemeral issuer.
    // Production DI uses the fixed compiled issuer; no HTTP/configuration chooses it.
    internal Func<string, string, SchoolHostRoute492.Details> ExistingHostVerifier503 { get; init; } =
        (proof, school) => SchoolHostRoute492.VerifyHistorical(proof, school);
    private sealed record School(string Id, string OwnerFingerprint, byte[] OwnerSpki, string State, long Revision, string? ProfileJson, string? ProfileHash);
    internal static ApiProblemException Unavailable() => new(503, "SCHOOL_DIRECTORY_UNAVAILABLE", "تعذر الوصول إلى دليل المدارس الآن؛ بيانات المدرسة والاتصال المحفوظ لم تتغير.");
    private static ApiProblemException Conflict() => new(409, "ENROLLMENT_REQUEST_CONFLICT", "معرف الطلب مستخدم لمحتوى مختلف؛ أعد استخدام الطلب المحفوظ الأصلي.");
    private static ApiProblemException Migration() => new(409, "SCHOOL_ROUTE_MIGRATION_REQUIRED", "تغيير هوية خادم المدرسة أو شهادته يحتاج مسار نقل متحقق؛ لم يتغير الربط القائم.");
    private static NpgsqlCommand Command(NpgsqlConnection db, NpgsqlTransaction? tx, string sql, params (string Name, object Value)[] parameters)
    {
        var command = new NpgsqlCommand(sql, db, tx) { CommandTimeout = 10 };
        foreach (var (name, value) in parameters) command.Parameters.AddWithValue(name, value);
        return command;
    }
    private async Task<NpgsqlConnection> OpenAsync(CancellationToken ct)
    {
        signer.EnsureReady();
        var db = await database.OpenAsync(ct);
        try
        {
            await using var schema = Command(db, null, "SELECT version FROM school_directory449.schema_version WHERE singleton=1");
            if (Convert.ToInt32(await schema.ExecuteScalarAsync(ct)) != 1) throw SchoolDirectory449Signer.NotConfigured();
            return db;
        }
        catch { await db.DisposeAsync(); throw; }
    }
    private static async Task<School?> ReadSchoolAsync(NpgsqlConnection db, NpgsqlTransaction? tx, string selector, string value, bool forUpdate, CancellationToken ct)
    {
        // selector is chosen only by this class; caller text never becomes SQL.
        if (selector is not ("school_id" or "owner_fingerprint")) throw new InvalidOperationException();
        await using var command = Command(db, tx,
            "SELECT school_id,owner_fingerprint,owner_spki,state,revision,profile_json,profile_hash FROM school_directory449.schools WHERE " + selector + "=@value" + (forUpdate ? " FOR UPDATE" : ""), ("value", value));
        await using var row = await command.ExecuteReaderAsync(ct);
        if (!await row.ReadAsync(ct)) return null;
        return new(row.GetString(0), row.GetString(1), row.GetFieldValue<byte[]>(2), row.GetString(3), row.GetInt64(4),
            row.IsDBNull(5) ? null : row.GetString(5), row.IsDBNull(6) ? null : row.GetString(6));
    }
    private static async Task<string?> ReceiptAsync(NpgsqlConnection db, NpgsqlTransaction tx, string fingerprint, Guid requestId, string purpose, string hash, CancellationToken ct)
    {
        await using var command = Command(db, tx,
            "SELECT purpose,request_hash,response_json FROM school_directory449.receipts WHERE owner_fingerprint=@owner AND request_id=@request",
            ("owner", fingerprint), ("request", requestId));
        await using var row = await command.ExecuteReaderAsync(ct);
        if (!await row.ReadAsync(ct)) return null;
        if (row.GetString(0) != purpose || row.GetString(1) != hash) throw Conflict();
        return row.GetString(2);
    }
    private static async Task StoreReceiptAsync(NpgsqlConnection db, NpgsqlTransaction tx, string fingerprint, Guid requestId, string purpose, string hash, string response, CancellationToken ct)
    {
        await using var command = Command(db, tx,
            "INSERT INTO school_directory449.receipts(owner_fingerprint,request_id,purpose,request_hash,response_json) VALUES(@owner,@request,@purpose,@hash,@response)",
            ("owner", fingerprint), ("request", requestId), ("purpose", purpose), ("hash", hash), ("response", response));
        await command.ExecuteNonQueryAsync(ct);
    }
    internal async Task<string> ReserveAsync(byte[] body, CancellationToken ct)
    {
        using var request = SchoolDirectory449Protocol.ReadReserve(body);
        await using var db = await OpenAsync(ct);
        await using var tx = await db.BeginTransactionAsync(ct);
        await using (var ownerLock = Command(db, tx, "SELECT pg_advisory_xact_lock(hashtextextended(@owner,4490001))", ("owner", request.Fingerprint)))
            await ownerLock.ExecuteNonQueryAsync(ct);
        // Take the existing school's row lock before reading receipts, so a
        // concurrent publish with the same owner/requestId resolves as a conflict.
        var school = await ReadSchoolAsync(db, tx, "owner_fingerprint", request.Fingerprint, true, ct);
        var replay = await ReceiptAsync(db, tx, request.Fingerprint, request.RequestId, "reserve", request.Envelope.RequestHash, ct);
        if (replay is not null) { await tx.CommitAsync(ct); return replay; }
        if (school is null)
        {
            // Exact quota/collision handling is serialized only for new allocations.
            // Replays and route reads never take this global reservation lock.
            await using (var allocationLock = Command(db, tx, "SELECT pg_advisory_xact_lock(4490001)"))
                await allocationLock.ExecuteNonQueryAsync(ct);
            await using (var count = Command(db, tx, "SELECT count(*) FROM school_directory449.schools"))
                if (Convert.ToInt64(await count.ExecuteScalarAsync(ct)) >= Math.Clamp(configuration.GetValue("SchoolDirectory:MaximumSchools", 100000), 1, 1000000))
                    throw new ApiProblemException(429, "RATE_LIMITED", "بلغ دليل المدارس حد التسجيل؛ لم يُنشأ رمز بديل.");
            for (var attempt = 0; attempt < 8 && school is null; attempt++)
            {
                var id = "SCH-" + new string(Enumerable.Range(0, 12).Select(_ => Alphabet[RandomNumberGenerator.GetInt32(Alphabet.Length)]).ToArray());
                await using var insert = Command(db, tx,
                    "INSERT INTO school_directory449.schools(school_id,owner_fingerprint,owner_spki) VALUES(@school,@owner,@spki) ON CONFLICT DO NOTHING RETURNING school_id",
                    ("school", id), ("owner", request.Fingerprint), ("spki", request.OwnerSpki));
                if (await insert.ExecuteScalarAsync(ct) is string created)
                    school = new(created, request.Fingerprint, request.OwnerSpki, "Reserved", 0, null, null);
            }
            if (school is null) throw Unavailable();
        }
        if (school.State is not ("Reserved" or "Active")) throw Migration();
        var response = JsonSerializer.Serialize(new { ok = true, protocol = 1, schoolId = school.Id, revision = school.Revision, state = school.State, ownerKeyFingerprint = school.OwnerFingerprint }, Json);
        await StoreReceiptAsync(db, tx, request.Fingerprint, request.RequestId, "reserve", request.Envelope.RequestHash, response, ct);
        await tx.CommitAsync(ct);
        return response;
    }
    internal async Task<string> PublishAsync(byte[] body, CancellationToken ct)
    {
        using var request = SchoolDirectory449Protocol.ReadPublish(body);
        await using var db = await OpenAsync(ct);
        await using var tx = await db.BeginTransactionAsync(ct);
        string? claimedOwner = request.OwnerSpki503 is null ? null : SchoolDirectory449Protocol.Hex(SHA256.HashData(request.OwnerSpki503));
        if (claimedOwner is not null)
        {
            // Same owner lock as reserve, before row locks and receipt lookup.
            await using var ownerLock = Command(db, tx, "SELECT pg_advisory_xact_lock(hashtextextended(@owner,4490001))", ("owner", claimedOwner));
            await ownerLock.ExecuteNonQueryAsync(ct);
            var owned = await ReadSchoolAsync(db, tx, "owner_fingerprint", claimedOwner, true, ct);
            if (owned is not null && owned.Id != request.SchoolId) throw Migration();
        }
        var school = await ReadSchoolAsync(db, tx, "school_id", request.SchoolId, true, ct);
        if (school is not null && claimedOwner is not null && school.OwnerFingerprint != claimedOwner) throw SchoolDirectory449Protocol.Proof();
        if (claimedOwner is not null)
        {
            // Exact accepted retries remain valid after the discovery proof expires.
            var claimedReplay = await ReceiptAsync(db, tx, claimedOwner, request.RequestId, "publish", request.Envelope.RequestHash, ct);
            if (claimedReplay is not null) { await tx.CommitAsync(ct); return claimedReplay; }
            SchoolHostRoute492.Details proof;
            try { proof = ExistingHostVerifier503(request.HostAttestation503!, request.SchoolId); }
            catch (Exception error) when (error is InvalidDataException or CryptographicException or JsonException or FormatException)
            { throw SchoolDirectory449Protocol.Proof(); }
            if (proof.OwnerFingerprint != claimedOwner || proof.Route.SchoolId != request.SchoolId || proof.Route.ProfileHash != request.ProfileHash)
                throw SchoolDirectory449Protocol.Proof();
            if (proof.Route.ExpiresAtUnix <= DateTimeOffset.UtcNow.ToUnixTimeSeconds())
                throw new ApiProblemException(403, "EXISTING_SCHOOL_PROOF_EXPIRED", "انتهى إثبات الاتصال قبل أول نشر؛ جدّد إثبات الخادم وأعد النشر بنفس رمز المدرسة.");
            if (school is null)
            {
                if (request.ExpectedRevision != 0) throw SchoolDirectory449Protocol.Proof();
                if (!await ExistingSchoolSchema503(db, tx, ct)) throw SchoolDirectory449Signer.NotConfigured();
                await using (var allocationLock = Command(db, tx, "SELECT pg_advisory_xact_lock(4490001)")) await allocationLock.ExecuteNonQueryAsync(ct);
                // A different valid owner can have raced for this exact school code.
                school = await ReadSchoolAsync(db, tx, "school_id", request.SchoolId, true, ct);
                if (school is not null && school.OwnerFingerprint != claimedOwner) throw SchoolDirectory449Protocol.Proof();
                if (school is null)
                {
                    await using (var count = Command(db, tx, "SELECT count(*) FROM school_directory449.schools"))
                        if (Convert.ToInt64(await count.ExecuteScalarAsync(ct)) >= Math.Clamp(configuration.GetValue("SchoolDirectory:MaximumSchools", 100000), 1, 1000000))
                            throw new ApiProblemException(429, "RATE_LIMITED", "بلغ دليل المدارس حد التسجيل؛ بقي رمز المدرسة دون تغيير.");
                    await using var insert = Command(db, tx, "INSERT INTO school_directory449.schools(school_id,owner_fingerprint,owner_spki) VALUES(@school,@owner,@spki)",
                        ("school", request.SchoolId), ("owner", claimedOwner), ("spki", request.OwnerSpki503!));
                    await insert.ExecuteNonQueryAsync(ct);
                    school = new(request.SchoolId, claimedOwner, request.OwnerSpki503!, "Reserved", 0, null, null);
                }
            }
        }
        if (school is null) throw SchoolDirectory449Protocol.Proof();
        SchoolDirectory449Protocol.Verify(request.Envelope, school.OwnerSpki);
        var replay = await ReceiptAsync(db, tx, school.OwnerFingerprint, request.RequestId, "publish", request.Envelope.RequestHash, ct);
        if (replay is not null) { await tx.CommitAsync(ct); return replay; }
        if (school.State is not ("Reserved" or "Active")) throw Migration();
        if (school.Revision != request.ExpectedRevision)
            throw new ApiProblemException(409, "SCHOOL_ROUTE_REVISION_CONFLICT", "تغيرت مراجعة ربط المدرسة؛ راجع النتيجة المحفوظة قبل إرسال تغيير جديد.");
        if (school.State == "Active")
        {
            if (school.ProfileJson is null) throw Unavailable();
            using var previous = JsonDocument.Parse(school.ProfileJson);
            using var next = JsonDocument.Parse(request.ProfileJson);
            if (!SchoolDirectory449Protocol.SamePrimary507(previous.RootElement, next.RootElement)) throw Migration();
        }
        var same = school.State == "Active" && school.ProfileHash == request.ProfileHash && school.ProfileJson == request.ProfileJson;
        if (!same && school.Revision >= SchoolDirectory449Protocol.SafeInteger) throw Migration();
        var revision = same ? school.Revision : checked(school.Revision + 1);
        var attestation = signer.Sign(school.Id, revision, request.ProfileJson);
        var response = JsonSerializer.Serialize(new { ok = true, protocol = 1, schoolId = school.Id, revision, state = "Active", profileHash = request.ProfileHash, attestation }, Json);
        await using (var update = Command(db, tx,
            "UPDATE school_directory449.schools SET state='Active',revision=@revision,profile_json=@profile,profile_hash=@hash,updated_at=clock_timestamp() WHERE school_id=@school",
            ("revision", revision), ("profile", request.ProfileJson), ("hash", request.ProfileHash), ("school", school.Id)))
            if (await update.ExecuteNonQueryAsync(ct) != 1) throw Unavailable();
        await StoreReceiptAsync(db, tx, school.OwnerFingerprint, request.RequestId, "publish", request.Envelope.RequestHash, response, ct);
        await tx.CommitAsync(ct);
        return response;
    }
    internal async Task<string> ResolveAsync(byte[] body, CancellationToken ct)
    {
        var schoolId = SchoolDirectory449Protocol.ReadResolve(body);
        await using var db = await OpenAsync(ct);
        var school = await ReadSchoolAsync(db, null, "school_id", schoolId, false, ct);
        if (school is null || school.State != "Active")
            throw new ApiProblemException(404, "SCHOOL_ROUTE_NOT_FOUND", "لم يكتمل نشر اتصال هذه المدرسة في الدليل بعد.");
        if (school.Revision < 1 || school.ProfileJson is null || school.ProfileHash is null) throw Unavailable();
        using var document = JsonDocument.Parse(school.ProfileJson);
        var profile = SchoolRouteAttestation449.ParseDirectoryProfile(document.RootElement, schoolId);
        if (profile.CanonicalJson != school.ProfileJson || profile.ProfileHash != school.ProfileHash) throw Unavailable();
        return JsonSerializer.Serialize(new { ok = true, protocol = 1, schoolId, revision = school.Revision,
            profile = document.RootElement, attestation = signer.Sign(schoolId, school.Revision, profile.CanonicalJson) }, Json);
    }
    internal async Task<object> HealthAsync(CancellationToken ct)
    {
        if (!configuration.GetValue("SchoolDirectory:Enabled", false)) throw SchoolDirectory449Signer.NotConfigured();
        await using var db = await OpenAsync(ct);
        return new { ok = true, protocol = 1, status = "READY", schemaVersion = 1,
            issuer = "school-routing-449", existingSchoolClaims503 = await ExistingSchoolSchema503(db, null, ct),
            hostedDiscovery507Version = 1, serverTime = DateTimeOffset.UtcNow };
    }
    private static async Task<bool> ExistingSchoolSchema503(NpgsqlConnection db, NpgsqlTransaction? tx, CancellationToken ct)
    {
        await using var command = Command(db, tx, "SELECT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='school_directory449.schools'::regclass AND conname='schools_school_id503_check' AND contype='c' AND convalidated)");
        return (bool)(await command.ExecuteScalarAsync(ct) ?? false);
    }
    public void Dispose() => signer.Dispose();
}
