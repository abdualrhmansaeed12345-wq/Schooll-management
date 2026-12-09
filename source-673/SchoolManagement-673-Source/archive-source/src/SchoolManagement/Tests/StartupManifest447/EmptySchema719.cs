using Microsoft.Data.Sqlite;
using SchoolManagement.Mobile;

internal static class EmptySchema719
{
    internal static void Verify(string directory)
    {
        var path = Path.Combine(directory, "interrupted-first-save.db3");
        static void Sql(string file, string sql)
        {
            using var db = new SqliteConnection(new SqliteConnectionStringBuilder { DataSource=file, Pooling=false }.ToString());
            db.Open();
            using var command = db.CreateCommand();
            command.CommandText = sql;
            command.ExecuteNonQuery();
        }
        static void Expect(bool condition, string message)
        {
            if (!condition) throw new Exception(message);
        }

        SQLitePCL.Batteries_V2.Init();
        Sql(path, "PRAGMA user_version=1");
        Expect(SchoolSqliteWorkspaceStore.TryRead(path) is null, "Fixture must contain the real workspace schema without a committed snapshot.");
        var original = File.ReadAllBytes(path);
        Expect(SchoolSqliteWorkspaceStore.IsUnusedSchema719(path), "A first interrupted setup can continue to the original login.");
        Expect(File.ReadAllBytes(path).AsSpan().SequenceEqual(original), "Checking for an unused schema must preserve the database.");
        Sql(path, "INSERT INTO app_meta(key,value) VALUES('school','present')");
        Expect(!SchoolSqliteWorkspaceStore.IsUnusedSchema719(path), "Existing metadata is evidence of a used workspace.");
        Sql(path, "DELETE FROM app_meta; CREATE TABLE other_school_records(id INTEGER)");
        Expect(!SchoolSqliteWorkspaceStore.IsUnusedSchema719(path), "An unrecognised workspace must keep its recovery route.");

        var outbox = Path.Combine(directory,"queued-first-save.db3");
        File.WriteAllBytes(outbox,original);
        Sql(outbox, "INSERT INTO SyncState(school_id,endpoint,confirmed_revision,updated_utc) VALUES('QA','local',1,'now')");
        Expect(!SchoolSqliteWorkspaceStore.IsUnusedSchema719(outbox), "An existing synchronization state must be protected.");

        var previous = Path.Combine(directory,"previous-snapshot.db3");
        File.WriteAllBytes(previous,original);
        Sql(previous, "INSERT INTO workspace_snapshot_history(saved_utc,sequence,sha256,payload_json) VALUES('t','1','x',X'7B7D'); DELETE FROM workspace_snapshot_history");
        Expect(!SchoolSqliteWorkspaceStore.IsUnusedSchema719(previous), "A store with past snapshot history must stay protected.");
        var corrupt = Path.Combine(directory,"broken-school.db3");
        File.WriteAllText(corrupt,"invalid existing database");
        Expect(!SchoolSqliteWorkspaceStore.IsUnusedSchema719(corrupt), "A corrupt workspace must stay protected.");
        Console.WriteLine("Verified interrupted first save, metadata, outbox, history, corruption and byte-for-byte preservation.");
    }
}
