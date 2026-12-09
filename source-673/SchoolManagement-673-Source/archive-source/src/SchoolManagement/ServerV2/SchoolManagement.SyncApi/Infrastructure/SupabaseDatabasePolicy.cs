using System.Text.RegularExpressions;
using Npgsql;

namespace SchoolManagement.SyncApi.Infrastructure;

// Server-side only. Never ship this connection string in the MAUI application.
// This is an opt-in PostgreSQL provider, NOT a replacement for the /api/sync protocol.
internal static class SupabaseDatabasePolicy
{
    internal const string Schema = "school_sync";
    internal const string RuntimeRole = "school_sync_app";
    internal const string DeploymentVersion = "supabase-compatibility-20261021-v1";

    internal static string Configure(string raw, string projectRef)
    {
        if (!Regex.IsMatch(projectRef ?? "", "^[a-z]{20}$"))
            throw new InvalidOperationException("Supabase:ProjectRef must be copied from the intended project.");
        NpgsqlConnectionStringBuilder value;
        try { value = new NpgsqlConnectionStringBuilder(raw); }
        catch (ArgumentException) { throw new InvalidOperationException("Invalid Supabase connection configuration; values were not logged."); }
        var host = (value.Host ?? "").ToLowerInvariant();
        var direct = host == "db." + projectRef + ".supabase.co";
        var pooled = Regex.IsMatch(host, "^[a-z0-9-]+\\.pooler\\.supabase\\.com$");
        if (!direct && !pooled)
            throw new InvalidOperationException("Use the exact direct or session-pooler host from Supabase Connect.");
        if (value.Port != 5432 || value.Database != "postgres")
            throw new InvalidOperationException("This compatibility provider requires the postgres database and direct/session port 5432.");
        var requiredUser = RuntimeRole + (pooled ? "." + projectRef : "");
        if (value.Username != requiredUser)
            throw new InvalidOperationException("Use the restricted school_sync_app server login, not postgres or a client API key.");
        if (string.IsNullOrWhiteSpace(value.Password))
            throw new InvalidOperationException("The backend database password must be supplied through a server secret.");
        if (!string.IsNullOrWhiteSpace(value.Options))
            throw new InvalidOperationException("Supabase startup Options are not permitted by this provider.");
        if (value.SslMode != SslMode.VerifyFull)
            throw new InvalidOperationException("SSL Mode=VerifyFull is required; certificate validation cannot be disabled.");
        if (value.MaxPoolSize < 1 || value.MinPoolSize < 0 || value.MinPoolSize > 8)
            throw new InvalidOperationException("Invalid Supabase pool configuration.");
        value.SearchPath = "school_sync,pg_catalog";
        value.Pooling = true;
        value.MaxPoolSize = Math.Min(value.MaxPoolSize, 8);
        value.MinPoolSize = 0;
        value.Timeout = value.Timeout is > 0 and <= 15 ? value.Timeout : 15;
        value.CommandTimeout = value.CommandTimeout is >= 5 and <= 60 ? value.CommandTimeout : 30;
        value.CancellationTimeout = 2000;
        value.ConnectionIdleLifetime = 60;
        value.ConnectionLifetime = 300;
        value.NoResetOnClose = false;
        value.Multiplexing = false;
        value.MaxAutoPrepare = 0;
        value.PersistSecurityInfo = false;
        value.IncludeErrorDetail = false;
        value.LogParameters = false;
        value.ApplicationName = "SchoolManagement-Supabase-Test";
        return value.ConnectionString;
    }

    // Call before the first application query. Role defaults and the startup
    // Search Path agree, so pooled checkouts need no additional SET round-trip.
    internal static async Task VerifyAsync(NpgsqlConnection connection, CancellationToken ct)
    {
        await using var command = connection.CreateCommand();
        command.CommandText = """
            SELECT current_user = 'school_sync_app'
              AND NOT r.rolsuper AND NOT r.rolbypassrls AND NOT r.rolcreaterole AND NOT r.rolcreatedb
              AND to_regclass('schools') = to_regclass('school_sync.schools')
              AND NOT has_schema_privilege(current_user,'school_sync','CREATE')
              AND NOT EXISTS (
                SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
                WHERE n.nspname='school_sync' AND c.relkind IN ('r','p')
                  AND (NOT c.relrowsecurity OR c.relowner=r.oid))
              AND NOT EXISTS (
                SELECT 1 FROM pg_roles client_role
                WHERE client_role.rolname IN ('anon','authenticated','service_role')
                  AND has_schema_privilege(client_role.rolname,'school_sync','USAGE'))
              AND EXISTS (SELECT 1 FROM school_sync.deployment_manifest WHERE version=@version)
            FROM pg_roles r WHERE r.rolname=current_user;
            """;
        command.Parameters.AddWithValue("version", DeploymentVersion);
        if (await command.ExecuteScalarAsync(ct) is not true)
            throw new InvalidOperationException("Supabase schema/role isolation validation failed; school synchronization was not started.");
    }
}
