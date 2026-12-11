using System.Text.Json;
using SchoolManagement.Mobile;
using Microsoft.Data.Sqlite;

internal static class YearPackets757
{
    internal static void Run(string packets)
    {
        const string school = "SCH-QAYEAR445";
        var temp = Directory.CreateTempSubdirectory("year757-").FullName;
        var db = Path.Combine(temp, "fixture.db3");
        try
        {
            foreach (var phase in new[] { "edited", "closed" })
            {
                var packet = File.ReadAllText(Path.Combine(packets, phase + ".packet"));
                using var decoded = new MemoryStream();
                SchoolNativeSaveCodec335.DecodeTo720(packet, temp, decoded, 512L << 20);
                if (decoded.Length <= 100L << 20) throw new InvalidDataException("Fixture too small");
                var data = new ReadOnlyMemory<byte>(decoded.GetBuffer(), 0, (int)decoded.Length);
                SchoolSqliteWorkspaceStore.Save(db, data, school, false, phase);
                SqliteConnection.ClearAllPools();
                var restored = SchoolSqliteWorkspaceStore.TryRead(db)!;
                using var doc = JsonDocument.Parse(restored);
                var saved = doc.RootElement;
                if (!saved.GetProperty("years").EnumerateArray().Any(y => y.GetProperty("id").ToString()=="1" &&
                        y.GetProperty("gradeIds").EnumerateArray().Any(g => g.GetString()=="TEST757")))
                    throw new InvalidDataException("Year edit missing");
                var rows=saved.GetProperty("assessments");
                if (rows.GetArrayLength()!=1602 || rows[1601].GetProperty("note").GetString()!=new string('x',65520)+"شهادة📚")
                    throw new InvalidDataException("Final Unicode record changed");
                int closes=saved.GetProperty("v12").GetProperty("yearClosings").EnumerateArray().Count(x=>x.GetProperty("status").GetString()=="posted");
                if(closes!=(phase=="closed"?1:0))throw new InvalidDataException("Wrong close count");
                Console.WriteLine(JsonSerializer.Serialize(new {phase,decodedBytes=decoded.Length,closes,reopened=true}));
            }
        }
        finally { SqliteConnection.ClearAllPools(); Directory.Delete(temp, true); }
    }
}
