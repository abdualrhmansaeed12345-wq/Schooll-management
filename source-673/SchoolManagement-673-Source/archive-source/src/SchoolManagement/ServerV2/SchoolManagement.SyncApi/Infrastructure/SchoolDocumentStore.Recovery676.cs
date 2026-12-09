using System.Text.Json.Nodes;

namespace SchoolManagement.SyncApi.Infrastructure;

internal sealed partial class SchoolDocumentStore
{
    internal async Task<bool> VerifyRecovery676Async(JsonObject expected, CancellationToken ct, RecoveryRows726? spooled = null)
    {
        // Reopen persisted metadata and compare each ordered row before commit.
        var persisted=await OpenAsync(_db,_tx,_school,ct);
        if(!persisted._collections.SetEquals(_collections))return false;
        bool Matches(JsonNode? stored,JsonNode? source,string[] path)
        {
            if(_collections.Contains(Key(path)))return stored is JsonArray {Count:0} && source is JsonArray;
            if(source is not JsonObject obj)return JsonNode.DeepEquals(stored, spooled is null ? source : spooled.Expand(source,MaxMetadataBytes));
            if(stored is not JsonObject metadata || obj.Count!=metadata.Count)return false;
            foreach(var entry in obj)
                if(!metadata.ContainsKey(entry.Key)||!Matches(metadata[entry.Key],entry.Value,[..path,entry.Key]))return false;
            return true;
        }
        if(!Matches(persisted._metadata,expected,[]))return false;
        foreach(var key in _collections)
        {
            if(At(expected,Path(key)) is not JsonArray rows)return false;
            await using var cmd=Command("SELECT payload::text FROM school_records WHERE school_id=@school AND collection_path=@path ORDER BY position");
            cmd.Parameters.AddWithValue("path",key);
            await using var reader=await cmd.ExecuteReaderAsync(ct);
            int index=0;
            while(await reader.ReadAsync(ct))
                {
                    if(index>=rows.Count)return false;
                    var original=rows[index++];
                    if(!JsonNode.DeepEquals(spooled is null ? original : spooled.Expand(original),JsonNode.Parse(reader.GetString(0))))return false;
                }
            if(index!=rows.Count)return false;
        }
        return true;
    }
}
