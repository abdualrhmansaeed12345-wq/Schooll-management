using Npgsql;
using SchoolManagement.SyncApi.Infrastructure;

namespace SchoolManagement.SyncApi.Services;

// A dedicated publisher DB; never falls back to a customer's school connection.
// Lazy loading keeps this dormant in ordinary customer APIs (feature disabled).
internal sealed class SchoolDirectory449Store(IConfiguration configuration)
{
    internal async Task<NpgsqlConnection> OpenAsync(CancellationToken ct)
    {
        string connection;
        try
        {
            var secret = SecretConfiguration.Read("SCHOOL_DIRECTORY_DB_CONNECTION")
                ?? configuration.GetConnectionString("SchoolDirectory");
            if (string.IsNullOrEmpty(secret)) throw SchoolDirectory449Signer.NotConfigured();
            var options = new NpgsqlConnectionStringBuilder(secret)
            {
                IncludeErrorDetail = false,
                Timeout = 8,
                CommandTimeout = 10
            };
            options.MaxPoolSize = Math.Clamp(options.MaxPoolSize, 1, 32);
            connection = options.ConnectionString;
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException or ArgumentException or InvalidOperationException)
        { throw SchoolDirectory449Signer.NotConfigured(); }
        var db = new NpgsqlConnection(connection);
        try { await db.OpenAsync(ct); return db; }
        catch { await db.DisposeAsync(); throw; }
    }
}
