using System.Text.Json;
using System.Text.Json.Nodes;
using Microsoft.Data.Sqlite;
using SchoolManagement.Mobile;

var input = File.ReadAllBytes(args[0]);
var expected = JsonNode.Parse(input)!.AsObject();
var school = expected["settings"]!["schoolCode"]!.GetValue<string>();
var originals = expected["_localSyncAck317"]!["operations"]!.AsArray()
    .ToDictionary(o => (string)o!["operationId"]!, o => (string)o!["payloadHash"]!);
var file = Path.Combine(Path.GetTempPath(), $"school-test-{Guid.NewGuid():N}.db3");
try
{
    for (int pass = 1; pass <= 2; pass++)
    {
        SchoolSqliteWorkspaceStore.Save(file, input, school, false, pass.ToString());
        var reopened = JsonNode.Parse(SchoolSqliteWorkspaceStore.TryRead(file)!);
        if (!JsonNode.DeepEquals(reopened, expected)) throw new Exception("Offline workspace changed after reopening");
        using var connection = new SqliteConnection("Data Source=" + file + ";Mode=ReadOnly;Pooling=False");
        connection.Open();
        using var command = connection.CreateCommand();
        command.CommandText = "SELECT operation_id,payload_hash,status FROM SyncAckOutbox317";
        using var reader = command.ExecuteReader();
        var remaining = new Dictionary<string,string>(originals);
        while (reader.Read())
            if (!remaining.Remove(reader.GetString(0), out var hash) || hash != reader.GetString(1) || reader.GetString(2) != "Pending")
                throw new Exception("Unexpected pending operation or changed original");
        if (remaining.Count != 0 || originals.Count == 0) throw new Exception("Missing offline receipt operations");
    }
    Console.WriteLine("Offline voucher, balances, journal and pending operation hashes survived reopening and retry.");
}
finally
{
    SqliteConnection.ClearAllPools();
    foreach (var suffix in new[] { "", "-wal", "-shm" }) File.Delete(file + suffix);
}
