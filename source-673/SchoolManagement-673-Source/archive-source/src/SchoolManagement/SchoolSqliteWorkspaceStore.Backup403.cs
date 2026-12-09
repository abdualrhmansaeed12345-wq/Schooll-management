using System;
using System.IO;
using System.Text.Json;
using Microsoft.Data.Sqlite;

namespace SchoolManagement.Mobile;

internal static partial class SchoolSqliteWorkspaceStore
{
    // Automatic backups run after a committed save (which already writes 311).
    // Reading the small manifest must not hydrate every student, year or image.
    internal static long ReadBackupCount403(string databasePath, string schoolId, long maximum)
    {
        using var db = OpenBackup403(databasePath);
        return ReadBackupRoot403(db, null, schoolId, maximum).Count;
    }

    internal static (byte[] Bytes, long Count) ReadCommittedBackup403(string databasePath, string schoolId, long maximum)
    {
        using var db = OpenBackup403(databasePath);
        // A concurrent local save must not mix one root/count with another set of
        // parts. Never fall back to an older history entry for an automatic backup.
        using var tx = db.BeginTransaction(deferred: true);
        var root = ReadBackupRoot403(db, tx, schoolId, maximum);
        var budget = new HydrationBudget387(maximum);
        budget.Charge(root.Bytes.LongLength);
        var bytes = DecodeStorage403(db, root.Bytes, budget, maximum, tx);
        tx.Commit();
        return (bytes, root.Count);
    }

    private static SqliteConnection OpenBackup403(string path)
    {
        SQLitePCL.Batteries_V2.Init();
        var db = CreateFileConnection726(new SqliteConnectionStringBuilder {
            DataSource = Path.GetFullPath(path), Mode = SqliteOpenMode.ReadOnly,
            Cache = SqliteCacheMode.Private, Pooling = false, DefaultTimeout = 10
        });
        try { db.Open(); return db; }
        catch { db.Dispose(); throw; }
    }

    private static (byte[] Bytes, long Count) ReadBackupRoot403(SqliteConnection db, SqliteTransaction? tx, string schoolId, long maximum)
    {
        using var query = db.CreateCommand(); query.Transaction = tx;
        query.CommandText = "SELECT length(payload_json),payload_json,sha256,school_id,is_demo FROM workspace_snapshot WHERE slot=1";
        using var reader = query.ExecuteReader();
        if (!reader.Read()) throw new InvalidDataException("لا توجد لقطة محفوظة للنسخ الخارجي.");
        CheckHydration387(reader.GetInt64(0), maximum);
        if (reader.GetString(3) != (schoolId ?? "") || reader.GetInt32(4) != 0)
            throw new InvalidDataException("مساحة النسخة الخارجية لا تطابق المدرسة المحفوظة.");
        var bytes = (byte[])reader[1];
        if (!string.Equals(Hash(bytes), reader.GetString(2), StringComparison.OrdinalIgnoreCase))
            throw new InvalidDataException("فشل التحقق من اللقطة الحالية للنسخ الخارجي.");
        using var parsed = JsonDocument.Parse(bytes);
        var root = parsed.RootElement;
        if (root.ValueKind != JsonValueKind.Object ||
            !root.TryGetProperty("$schoolSnapshot303", out var snapshot) || snapshot.ValueKind != JsonValueKind.Number || !snapshot.TryGetInt32(out var snapshotFormat) || snapshotFormat != 1 ||
            !root.TryGetProperty("$schoolStorage311", out var storage) || storage.ValueKind != JsonValueKind.Number || !storage.TryGetInt32(out var format) || format != 1 ||
            !root.TryGetProperty("database", out var data) || data.ValueKind != JsonValueKind.Object)
            throw new InvalidDataException("تحتاج النسخة الخارجية إلى لقطة مكتملة من الحفظ المحلي.");
        long count = 0;
        if (data.TryGetProperty("v12", out var v12) && v12.TryGetProperty("operationCount", out var value))
        {
            if (value.ValueKind == JsonValueKind.Number) value.TryGetInt64(out count);
            else if (value.ValueKind == JsonValueKind.String) long.TryParse(value.GetString(), out count);
        }
        return (bytes, Math.Max(0, count));
    }
}
