using System.Data;
using System.Text.Json.Nodes;
using SchoolManagement.SyncApi.Infrastructure;

namespace SchoolManagement.SyncApi.Services;

internal sealed partial class NativeSyncService
{
    // Private metadata keeps the signed grant independent of records, receipts,
    // revisions and usage. Existing schema and client data formats stay valid.
    private async Task<object> SchoolLicense499Async(JsonObject request, CancellationToken ct)
    {
        string[] fields = ["action", "schoolId", "username", "password", "token", "managerCredential375", "installationId", "licenseCode"];
        if (request.Any(field => !fields.Contains(field.Key, StringComparer.Ordinal)) || Text(request, "installationId").Length is < 12 or > 256)
            throw new ApiProblemException(400, "LICENSE_REQUEST_INVALID", "طلب تفعيل المدرسة غير مكتمل أو يحتوي حقولًا غير معتمدة.");
        var install = Text(request, "action") == "license_install417";
        await using var db = await database.OpenAsync(ct);
        await using var tx = await db.BeginTransactionAsync(IsolationLevel.ReadCommitted, ct);
        var actor = await AuthenticateAsync(db, tx, request, install, ct, requireToken: install);
        if (install) RequireAdmin(actor);

        string stored;
        await using (var query = Command(db, tx,
            "SELECT metadata->>'signedSchoolGrant499' FROM native_legacy_state WHERE school_id=@school", ("school", actor.SchoolId)))
            stored = await query.ExecuteScalarAsync(ct) as string ?? "";
        var prior = stored;
        if (prior.Length == 0)
        {
            // Recover a grant already present in an older synchronized snapshot.
            await using var mirror = Command(db, tx,
                "SELECT metadata #>> '{v12,schoolLicense,code}' FROM school_documents WHERE school_id=@school", ("school", actor.SchoolId));
            prior = await mirror.ExecuteScalarAsync(ct) as string ?? "";
        }
        string code;
        try
        {
            code = install
                ? SchoolManagement.Mobile.SchoolSignedGrant417.PreferNewest(Text(request, "licenseCode"), prior, actor.SchoolId)
                : prior.Length == 0 ? "" : SchoolManagement.Mobile.SchoolSignedGrant417.Verify(prior, actor.SchoolId);
        }
        catch (Exception error) when (error is InvalidDataException or FormatException or System.Text.Json.JsonException or System.Security.Cryptography.CryptographicException)
        {
            throw new ApiProblemException(409, "LICENSE_INVALID", "لم يُقبل كود تفعيل المدرسة الموقّع: " + error.Message);
        }
        if (install && code != stored)
        {
            // AuthenticateAsync holds the school lock. Preserve other private
            // metadata and device commands, including imported history.
            await using var save = Command(db, tx,
                "INSERT INTO native_legacy_state(school_id,metadata) VALUES(@school,jsonb_build_object('signedSchoolGrant499',@code::text)) " +
                "ON CONFLICT(school_id) DO UPDATE SET metadata=jsonb_set(native_legacy_state.metadata,'{signedSchoolGrant499}',to_jsonb(@code::text),true)",
                ("school", actor.SchoolId), ("code", code));
            await save.ExecuteNonQueryAsync(ct);
        }
        await tx.CommitAsync(ct);
        return new { ok = true, schoolId = actor.SchoolId, licenseVersion = 417, licenseCode = code };
    }
}
