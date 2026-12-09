using Npgsql;

namespace SchoolManagement.SyncApi.Infrastructure;

internal static class SchoolAuth
{
    internal static async Task<(string Name, long Revision, string TokenHash, int StorageVersion)> RequireAsync(NpgsqlConnection db, NpgsqlTransaction? tx, string schoolId, string token, CancellationToken ct, bool lockForWrite = true)
    {
        if (string.IsNullOrWhiteSpace(schoolId) || string.IsNullOrWhiteSpace(token)) throw new ApiProblemException(401, "SCHOOL_AUTH_REQUIRED", "رمز المدرسة ورمز الأمان مطلوبان.");
        await using var cmd = db.CreateCommand(); cmd.Transaction = tx;
        cmd.CommandText = "SELECT name,current_revision,token_hash,document_storage_version FROM schools WHERE id=@id" + (tx is null || !lockForWrite ? "" : " FOR UPDATE");
        cmd.Parameters.AddWithValue("id", schoolId.Trim().ToUpperInvariant());
        await using var reader = await cmd.ExecuteReaderAsync(ct);
        if (!await reader.ReadAsync(ct)) throw new ApiProblemException(404, "SCHOOL_NOT_FOUND", "مساحة المدرسة غير موجودة على خدمة V2.");
        var name = reader.GetString(0); var revision = reader.GetInt64(1); var tokenHash = reader.GetString(2); var storageVersion = reader.GetInt32(3);
        var supplied = Hashing.Sha256Hex(token);
        if (!Hashing.FixedEqualsHex(tokenHash, supplied)) throw new ApiProblemException(403, "SCHOOL_TOKEN_INVALID", "رمز أمان المدرسة غير صحيح.");
        return (name, revision, tokenHash, storageVersion);
    }
}
