using Npgsql;
using System.Threading;
using System.Threading.Tasks;

namespace SchoolManagement.SyncApi.Infrastructure;

public sealed class Database
{
    private readonly string _connectionString;
    private readonly bool _supabase;
    private readonly SemaphoreSlim _providerValidation = new(1, 1);
    private volatile bool _providerValidated;
    public Database(IConfiguration configuration)
    {
        _supabase = configuration.GetValue("Supabase:Enabled", false);
        if (_supabase)
        {
            var secret = SecretConfiguration.Read("SUPABASE_DB_CONNECTION")
                ?? throw new InvalidOperationException("SUPABASE_DB_CONNECTION or its _FILE server secret is required.");
            _connectionString = SupabaseDatabasePolicy.Configure(secret, configuration["Supabase:ProjectRef"] ?? "");
        }
        else
        {
            _connectionString = SecretConfiguration.Read("SCHOOL_DB_CONNECTION")
                ?? configuration.GetConnectionString("SchoolDatabase")
                ?? throw new InvalidOperationException("SCHOOL_DB_CONNECTION is required.");
        }
    }

    internal async Task<NpgsqlConnection> OpenAsync(CancellationToken token)
    {
        var connection = new NpgsqlConnection(_connectionString);
        try
        {
            await connection.OpenAsync(token);
            // This schema exists only after an operator opts into the durable
            // relocation protocol. A stopped/restarted old process must not
            // serve a frozen or retired database as a writable primary.
            await using (var fence = connection.CreateCommand())
            {
                fence.CommandText = "SELECT to_regclass('school_migration508.control') IS NOT NULL";
                if (await fence.ExecuteScalarAsync(token) is true)
                {
                    fence.CommandText = "SELECT state FROM school_migration508.control WHERE singleton=true";
                    var state = await fence.ExecuteScalarAsync(token) as string;
                    if (state != "Active")
                        throw new ApiProblemException(503, "SERVER_RELOCATION_FENCED508", "الخادم مجمّد أو متقاعد أثناء النقل؛ تبقى العمليات المحلية محفوظة لإعادة المزامنة مع الأصل المعتمد.");
                }
            }
            if (_supabase && !_providerValidated)
            {
                await _providerValidation.WaitAsync(token);
                try
                {
                    if (!_providerValidated)
                    {
                        await SupabaseDatabasePolicy.VerifyAsync(connection, token);
                        _providerValidated = true;
                    }
                }
                finally { _providerValidation.Release(); }
            }
            return connection;
        }
        catch { await connection.DisposeAsync(); throw; }
    }

    internal async Task VerifySchemaAsync(CancellationToken token)
    {
        await using var connection = await OpenAsync(token);
        await using var command = connection.CreateCommand();
        command.CommandText = "SELECT document_storage_version FROM schools LIMIT 0; SELECT request_hash FROM year_close_batches LIMIT 0; SELECT metadata FROM school_documents LIMIT 0; SELECT record_count,export_budget_bytes FROM school_collections LIMIT 0; SELECT payload,export_budget_bytes FROM school_records LIMIT 0";
        await command.ExecuteNonQueryAsync(token);
    }
}
