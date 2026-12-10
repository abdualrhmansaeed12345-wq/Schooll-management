using System.IO.Compression;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using SchoolManagement.Mobile;

internal static class LargeSave751
{
    internal static void Run()
    {
        const string school = "SCH-SAVE751";
        var directory = Directory.CreateTempSubdirectory("save751-").FullName;
        var path = Path.Combine(directory, "workspace.db3");
        try
        {
            bool Context(JsonElement node) => node.GetProperty("settings").GetProperty("schoolCode").GetString() == school;
            var initial = new JsonObject { ["settings"] = new JsonObject { ["schoolCode"] = school },
                ["students"] = new JsonArray(Enumerable.Range(0, 512).Select(i => (JsonNode)new JsonObject { ["id"] = i }).ToArray()) };
            var original = SchoolSqliteWorkspaceStore.Save(path, JsonSerializer.SerializeToUtf8Bytes(initial), school,false,"start");
            var read = SchoolSqliteWorkspaceStore.TryReadForUi447(path, 8<<20, true, projectArrays725:true)!;
            var projected = JsonNode.Parse(read.JsonBytes)!.AsObject();
            projected["assessments"] = new JsonArray(Enumerable.Range(0,512).Select(i => (JsonNode)new JsonObject {
                ["id"] = i, ["note"] = new string('x', 72*1024) }).ToArray());
            var request = new JsonObject { ["version"]=1, ["schoolId"]=school, ["isDemo"]=false, ["requestId"]="LARGE751",
                ["baseSha"]=original, ["database"]=projected };
            var bytes=JsonSerializer.SerializeToUtf8Bytes(request);
            using var compressed = new MemoryStream();
            using (var zip = new GZipStream(compressed,CompressionLevel.Fastest,true)) zip.Write(bytes);
            string packet="GZ335:"+Convert.ToBase64String(compressed.ToArray());
            bool oldRejected=false;
            try { SchoolNativeSaveCodec335.Decode(packet, 32L<<20); }
            catch (InvalidDataException error) when (error.Message.Contains("32")) { oldRejected=true; }
            if (!oldRejected || !SchoolNativeSaveCodec335.Stage720(packet,32L<<20)) throw new Exception("Did not reproduce the old transport limit.");
            using var decoded=new MemoryStream();
            SchoolNativeSaveCodec335.DecodeTo720(packet,directory,decoded,512L<<20);
            if (!decoded.GetBuffer().AsSpan(0,(int)decoded.Length).SequenceEqual(bytes)) throw new Exception("Staged bytes changed.");
            var large = new ReadOnlyMemory<byte>(decoded.GetBuffer(),0,(int)decoded.Length);
            var receipt=SchoolSqliteWorkspaceStore.SaveLazy723(path,large,school,false,"saved",Context);
            var retry=SchoolSqliteWorkspaceStore.SaveLazy723(path,large,school,false,"retry",Context);
            var after=SchoolSqliteWorkspaceStore.TryReadForUi447(path,8<<20,true,projectArrays725:true)!;
            var result=JsonNode.Parse(after.JsonBytes)!;
            if (!retry.AlreadyApplied || receipt.Sha!=after.Seed?.receipt.sha ||
                !JsonNode.DeepEquals(result["students"],projected["students"]) || result["assessments"]!["count"]!.GetValue<int>()!=512)
                throw new Exception("Retry or persisted record counts differ.");
            var last=result["assessments"]!["parts"]![3]!.GetValue<string>();
            var rows=JsonNode.Parse(SchoolSqliteWorkspaceStore.ReadUiArrayPage725(path,school,false,after.LazyArrays725!,after.LazyBlobs723!,last))!;
            if (rows[127]!["id"]!.GetValue<int>()!=511 || rows[127]!["note"]!.GetValue<string>().Length!=72*1024) throw new Exception("Last page changed.");
            var changes = new JsonArray();
            foreach (var label in new[]{"one","two","three"})
                changes.Add(new JsonObject { ["path"]=new JsonArray(label), ["kind"]="replace", ["json"]=JsonSerializer.Serialize(new string('a',12<<20)) });
            var partial = new JsonObject { ["version"]=1,["schoolId"]=school,["isDemo"]=false, ["requestId"]="PARTS751",
                ["baseSha"]=receipt.Sha, ["changes"]=changes };
            var delta=JsonSerializer.SerializeToUtf8Bytes(partial);
            var edited=SchoolSqliteWorkspaceStore.SaveParts403(path,delta,school,false,"parts",Context);
            var replay=SchoolSqliteWorkspaceStore.SaveParts403(path,delta,school,false,"repeat-parts",Context);
            if (!replay.AlreadyApplied || edited.Sha!=replay.Sha) throw new Exception("Large partial retry failed.");
            partial["requestId"]="INVALID751"; partial["baseSha"]=edited.Sha;
            changes.Add(new JsonObject { ["path"]=new JsonArray("absent"),["kind"]="delete" });
            try { SchoolSqliteWorkspaceStore.SaveParts403(path,JsonSerializer.SerializeToUtf8Bytes(partial),school,false,"invalid",Context); throw new Exception("Invalid final change committed."); }
            catch(InvalidDataException) { }
            if(!SchoolSqliteWorkspaceStore.SaveParts403(path,delta,school,false,"after-rollback",Context).AlreadyApplied)
                throw new Exception("A late failure modified the saved base.");
            Console.WriteLine(JsonSerializer.Serialize(new { fullBytes=bytes.Length, partialBytes=delta.Length, rows=512, lostAckRetry=true, rollback=true, reopened=true }));
        }
        finally { Microsoft.Data.Sqlite.SqliteConnection.ClearAllPools(); Directory.Delete(directory,true); }
    }
}
