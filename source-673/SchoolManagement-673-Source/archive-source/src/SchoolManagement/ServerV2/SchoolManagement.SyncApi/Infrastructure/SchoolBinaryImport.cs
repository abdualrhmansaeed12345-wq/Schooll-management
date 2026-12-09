using System.Text.RegularExpressions;
using Npgsql;
using NpgsqlTypes;

namespace SchoolManagement.SyncApi.Infrastructure;

// PostgreSQL COPY FROM cannot target an RLS-protected table as a non-bypass role.
// Preserve binary streaming by copying into a transaction-local staging table,
// then INSERT SELECT into the protected destination in the SAME transaction.
// No role escalation, RLS disabling, per-record network calls, or premature ACK.
internal sealed class SchoolBinaryImport : IAsyncDisposable
{
    private readonly NpgsqlConnection _db;
    private readonly NpgsqlTransaction _tx;
    private readonly NpgsqlBinaryImporter _writer;
    private readonly string? _publishSql;
    private bool _writerDisposed;
    private SchoolBinaryImport(NpgsqlConnection db, NpgsqlTransaction tx, NpgsqlBinaryImporter writer, string? publishSql)
    { _db=db; _tx=tx; _writer=writer; _publishSql=publishSql; }

    internal static async Task<SchoolBinaryImport> BeginAsync(NpgsqlConnection db, NpgsqlTransaction tx, string sql, CancellationToken ct)
    {
        // Keep the existing provider's exact COPY path unchanged.
        if (new NpgsqlConnectionStringBuilder(db.ConnectionString).SearchPath != "school_sync,pg_catalog")
            return new(db,tx,await db.BeginBinaryImportAsync(sql,ct),null);
        var match=Regex.Match(sql,@"^COPY\s+(school_records|school_accounts)\(([a-z_]+(?:,[a-z_]+)*)\)\s+FROM STDIN \(FORMAT BINARY\)$");
        if (!match.Success) throw new InvalidOperationException("Unsupported private-schema binary import shape.");
        var table=match.Groups[1].Value; var columns=match.Groups[2].Value;
        var stage="school_copy_"+Guid.NewGuid().ToString("N");
        await using(var create=db.CreateCommand())
        {
            create.Transaction=tx;
            create.CommandText=$"CREATE TEMP TABLE {stage} ON COMMIT DROP AS SELECT {columns} FROM school_sync.{table} WITH NO DATA";
            await create.ExecuteNonQueryAsync(ct);
        }
        var writer=await db.BeginBinaryImportAsync($"COPY pg_temp.{stage}({columns}) FROM STDIN (FORMAT BINARY)",ct);
        return new(db,tx,writer,$"INSERT INTO school_sync.{table}({columns}) SELECT {columns} FROM pg_temp.{stage}; DROP TABLE pg_temp.{stage};");
    }

    internal Task StartRowAsync(CancellationToken ct) => _writer.StartRowAsync(ct);
    internal Task WriteAsync<T>(T value, NpgsqlDbType type, CancellationToken ct) => _writer.WriteAsync(value,type,ct);
    internal Task WriteNullAsync(CancellationToken ct) => _writer.WriteNullAsync(ct);
    internal async ValueTask<ulong> CompleteAsync(CancellationToken ct)
    {
        if(_writerDisposed) throw new InvalidOperationException("Binary import is already completed or disposed.");
        var count=await _writer.CompleteAsync(ct);
        await _writer.DisposeAsync(); _writerDisposed=true;
        if(_publishSql is not null)
        {
            await using var publish=_db.CreateCommand();publish.Transaction=_tx;publish.CommandText=_publishSql;
            var inserted=await publish.ExecuteNonQueryAsync(ct);
            if(inserted<0 || (ulong)inserted!=count) throw new InvalidDataException("Protected bulk import row count mismatch.");
        }
        return count;
    }
    public async ValueTask DisposeAsync()
    {
        if(!_writerDisposed){await _writer.DisposeAsync();_writerDisposed=true;}
    }
}
