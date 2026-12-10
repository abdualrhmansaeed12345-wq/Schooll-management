using System.Diagnostics;
using System.Globalization;
using System.Security.Cryptography;
using System.Text;
using System.Text.Encodings.Web;
using System.Text.Json;
using System.Text.Json.Nodes;
using Microsoft.Data.Sqlite;
using SchoolManagement.Mobile;

internal static class Program
{
    private const string School="SCH-TEXTPROOF724";
    private static readonly List<string> Checks=new();
    private static readonly JsonSerializerOptions Options=new(){Encoder=JavaScriptEncoder.UnsafeRelaxedJsonEscaping};
    private static void Check(bool value,string message){if(!value)throw new Exception(message);Checks.Add(message);}
    private static void Throws(Action action,string message)
    {try{action();}catch(Exception error)when(error is InvalidDataException or IOException){Checks.Add(message);return;}throw new Exception(message);}
    private static string Sha(byte[] bytes)=>Convert.ToHexString(SHA256.HashData(bytes)).ToLowerInvariant();
    private static byte[] Bytes(JsonNode value)=>Encoding.UTF8.GetBytes(value.ToJsonString(Options));
    private static JsonElement Oracle(JsonNode input)
    {
        string? script=null;
        foreach(var start in new[]{Directory.GetCurrentDirectory(),AppContext.BaseDirectory})
            for(var current=new DirectoryInfo(start);current is not null;current=current.Parent)
            {
                var candidate=Path.Combine(current.FullName,"Tests","LazyTextProof724","text-proof-oracle.cjs");
                if(File.Exists(candidate)){script=candidate;break;}
            }
        if(script is null)throw new IOException("Cannot find the production JS text proof oracle.");
        using var process=Process.Start(new ProcessStartInfo("node"){UseShellExecute=false,RedirectStandardInput=true,RedirectStandardOutput=true,RedirectStandardError=true,ArgumentList={script}})!;
        process.StandardInput.Write(input.ToJsonString(Options));process.StandardInput.Close();
        var output=process.StandardOutput.ReadToEnd();var error=process.StandardError.ReadToEnd();process.WaitForExit();
        if(process.ExitCode!=0)throw new Exception("Production JS text proof oracle failed: "+error);
        using var document=JsonDocument.Parse(output);return document.RootElement.Clone();
    }
    private static void Matches(SchoolSqliteWorkspaceStore.LazyTextProof724 proof,JsonElement expected,string name)
    {
        var signature="@binary:"+proof.Units.ToString(CultureInfo.InvariantCulture)+":"+proof.Fnv.ToString(CultureInfo.InvariantCulture)+":"+proof.Djb.ToString(CultureInfo.InvariantCulture);
        var tuple=expected.GetProperty("fingerprint");
        Check(signature==expected.GetProperty("signature").GetString()&&proof.Bytes==expected.GetProperty("bytes").GetInt64()&&proof.Units==tuple[0].GetInt64()&&proof.Fnv==tuple[1].GetUInt32()&&proof.Fingerprint==tuple[2].GetUInt32(),name);
    }
    private static void LeafParity(string root)
    {
        var values=new[]{"","ASCII 0123456789","مدرسة عربية 🏫 e\u0301 \u2028 \u2029","NUL\0 quotes\" slash\\ newline\n tab\t \uFEFF",new string('A',65535)+"🏫Z",new string('A',65536)+"ش💡",new string('ع',32767)+"x🚀e\u0301"};
        var expected=Oracle(new JsonObject{["mode"]="leaves",["values"]=new JsonArray(values.Select(value=>(JsonNode?)JsonValue.Create(value)).ToArray())}).GetProperty("values");
        for(var index=0;index<values.Length;index++)
        {
            var bytes=Encoding.UTF8.GetBytes(values[index]);
            foreach(var chunk in new[]{1,3,65535,65536})Matches(SchoolSqliteWorkspaceStore.FoldTextFixture724(bytes,chunk),expected[index],"JS UTF-16 parity for case "+index+" with "+chunk+"-byte chunks");
            if(bytes.Length==0)continue; // Stored blobs remain nonempty; the decoder still proves the empty-string algorithm.
            var proofs=new Dictionary<string,SchoolSqliteWorkspaceStore.LazyTextProof724>(StringComparer.Ordinal);long progress=0;
            SchoolSqliteWorkspaceStore.VerifyTextFixture724(Path.Combine(root,"leaf-"+index+".db3"),bytes,proofs,n=>progress+=n);
            Matches(proofs[Sha(bytes)],expected[index],"production SHA scan produces the same text proof for case "+index);
            Check(progress==bytes.LongLength,"text proof adds no second body scan for case "+index);
        }
        var invalid=new[]{new byte[]{0xc3,0x28},new byte[]{0xed,0xa0,0x80},new byte[]{0xf0,0x9f,0x8f},new byte[]{0xc0,0xaf}};
        for(var index=0;index<invalid.Length;index++)
        {
            var proofs=new Dictionary<string,SchoolSqliteWorkspaceStore.LazyTextProof724>(StringComparer.Ordinal);
            Throws(()=>SchoolSqliteWorkspaceStore.VerifyTextFixture724(Path.Combine(root,"invalid-"+index+".db3"),invalid[index],proofs),"malformed UTF-8 case "+index+" cannot earn a native text proof");
            Check(proofs.Count==0,"malformed UTF-8 case "+index+" leaves no cached summary");
        }
        var failed=new Dictionary<string,SchoolSqliteWorkspaceStore.LazyTextProof724>(StringComparer.Ordinal);
        Throws(()=>SchoolSqliteWorkspaceStore.VerifyTextFixture724(Path.Combine(root,"wrong-sha.db3"),Encoding.UTF8.GetBytes("valid text with invalid expected SHA"),failed,expectedSha:new string('0',64)),"SHA mismatch rejects an otherwise valid text summary");
        Check(failed.Count==0,"a failed SHA check publishes no summary");
    }
    private static object WorkspaceParity(string root)
    {
        var path=Path.Combine(root,"workspace.db3");var rows=new JsonArray();
        for(var index=0;index<514;index++)rows.Add(new JsonObject{["id"]="ATT-"+index.ToString("D4",CultureInfo.InvariantCulture),["studentId"]="S1",["data"]="data:application/octet-stream;base64,"+Convert.ToBase64String(Encoding.UTF8.GetBytes("synthetic original body "+index+" مدرسة 🏫"))});
        var database=new JsonObject{["settings"]=new JsonObject{["schoolCode"]=School,["schoolName"]="current"},["users"]=new JsonArray(new JsonObject{["id"]="U1",["username"]="synthetic",["role"]="admin"}),["studentAttachments292"]=rows};
        var original=database.DeepClone();original["settings"]!["schoolName"]="original server";
        database["_localSync302"]=new JsonObject{["endpoint"]="https://school.example.test/api/sync",["schoolId"]=School,["revision"]=1,["baseDatabase"]=original,["changes"]=new JsonArray()};
        SchoolSqliteWorkspaceStore.Save(path,Bytes(database),School,false,"synthetic");
        var read=SchoolSqliteWorkspaceStore.TryReadForUi447(path,16L*1024*1024,true)!;
        Check(read.Seed is not null&&read.LazyBlobs723?.Count==514&&read.LazyTextProofs724?.Count==514,"cold projection retains one verified summary for every distinct body, including baseline duplicates");
        var projection=JsonNode.Parse(read.JsonBytes)!;var marker=projection["studentAttachments292"]![0]!["data"]!.AsObject();
        Check(marker.Count==2&&marker.ContainsKey("$schoolLazyBlob723")&&marker.ContainsKey("bytes"),"text proofs do not change the established two-key lazy marker");
        var generation=Guid.NewGuid().ToString("N");var session=new UiLazyBlobSession723();session.Prepare(generation,path,read);
        var batches=new JsonArray();var after=0;var seen=new HashSet<string>(StringComparer.Ordinal);string previous="";var maxBytes=0;
        do
        {
            var batch=session.TextProofBatch724(generation,after);var serialized=JsonSerializer.SerializeToUtf8Bytes(batch);maxBytes=Math.Max(maxBytes,serialized.Length);
            Check(batch.version==1&&batch.generation==generation&&batch.after==after&&batch.next==after+batch.items.Count&&batch.total==514&&batch.complete==(batch.next==batch.total)&&batch.items.Count<=512&&serialized.Length<256*1024,"summary batch is generation-bound, bounded and advances its exact cursor");
            foreach(var item in batch.items){if(!seen.Add(item.sha)||string.CompareOrdinal(previous,item.sha)>=0)throw new Exception("Summary order or uniqueness changed.");previous=item.sha;}
            batches.Add(JsonNode.Parse(serialized));after=batch.next;if(batch.complete)break;
        }while(true);
        Check(seen.Count==514&&batches.Count==2,"514 native proofs require exactly two bounded batches");
        var empty=session.TextProofBatch724(generation,after);Check(empty.complete&&empty.items.Count==0&&empty.next==514,"completed cursor returns an empty final batch");
        Throws(()=>session.TextProofBatch724(generation,-1),"negative summary cursor is refused");
        Throws(()=>session.TextProofBatch724(generation,515),"summary cursor beyond the verified set is refused");
        Throws(()=>session.TextProofBatch724(generation,0,513),"summary batches cannot exceed 512 entries");
        Throws(()=>session.TextProofBatch724(generation,0,0),"zero-size summary request is refused");
        var sha=marker["$schoolLazyBlob723"]!.GetValue<string>();var file=Path.Combine(SchoolSqliteWorkspaceStore.DocumentsDirectory(path),sha+".gz");var parked=file+".synthetic-parked";
        File.Move(file,parked);
        try
        {
            Check(session.TextProofBatch724(generation,0).total==514,"already-verified summaries do not reread attachment files");
            Throws(()=>session.Read(generation,sha),"the real getter still rejects a missing body instead of substituting a summary");
        }
        finally{File.Move(parked,file);}
        var oracle=Oracle(new JsonObject{["mode"]="workspace",["database"]=database,["projection"]=projection,["generation"]=generation,["batches"]=batches});
        Check(oracle.GetProperty("coldBaselineVerified").GetBoolean()&&oracle.GetProperty("bodyReads").GetInt32()==0&&oracle.GetProperty("batchReads").GetInt32()==2,"production JS business signature and baseline pack/restore match full originals without any body getter");
        using(var db=new SqliteConnection("Data Source="+path+";Pooling=False"))
        {
            db.Open();using var q=db.CreateCommand();q.CommandText="UPDATE workspace_snapshot SET school_id='OTHER' WHERE slot=1";q.ExecuteNonQuery();
            try{Throws(()=>session.TextProofBatch724(generation,0),"a cached summary batch still rejects a changed current school");}
            finally{q.CommandText="UPDATE workspace_snapshot SET school_id=$school WHERE slot=1";q.Parameters.AddWithValue("$school",School);q.ExecuteNonQuery();}
        }
        var nextGeneration=Guid.NewGuid().ToString("N");session.Prepare(nextGeneration,path,read);
        Throws(()=>session.TextProofBatch724(generation,0),"old generation cannot read a replacement document's summaries");
        Check(session.TextProofBatch724(nextGeneration,0).total==514,"replacement generation receives only its own verified set");
        session.Clear();Throws(()=>session.TextProofBatch724(nextGeneration,0),"explicit revocation invalidates all summary batches");
        var missing=new UiLazyBlobSession723();var missingGeneration=Guid.NewGuid().ToString("N");missing.Prepare(missingGeneration,path,read with{LazyTextProofs724=null});
        Check(missing.TextProofBatch724(missingGeneration,0) is {total:0,complete:true}&&missing.Read(missingGeneration,sha)==rows[0]!["data"]!.GetValue<string>(),"a missing optional summary stays absent and the original getter remains authoritative");
        var forged=new Dictionary<string,SchoolSqliteWorkspaceStore.LazyTextProof724>(read.LazyTextProofs724!,StringComparer.Ordinal){[new string('0',64)]=new(3,3,1,1,1)};
        Throws(()=>new UiLazyBlobSession723().Prepare(Guid.NewGuid().ToString("N"),path,read with{LazyTextProofs724=forged}),"an unowned SHA cannot enter a summary capability");
        forged=new(read.LazyTextProofs724!,StringComparer.Ordinal);forged[sha]=forged[sha] with{Bytes=forged[sha].Bytes+1};
        Throws(()=>new UiLazyBlobSession723().Prepare(Guid.NewGuid().ToString("N"),path,read with{LazyTextProofs724=forged}),"summary length must match the verified blob allowlist");
        return new{distinctBodies=514,batches=2,maxBatchBytes=maxBytes,projectionBytes=read.JsonBytes.LongLength,bodyReadsForColdSignature=oracle.GetProperty("bodyReads").GetInt32()};
    }
    internal static void Main()
    {
        var root=Path.Combine(Path.GetTempPath(),"school-textproof724-"+Guid.NewGuid().ToString("N"));Directory.CreateDirectory(root);var watch=Stopwatch.StartNew();
        try
        {
            LeafParity(root);var workspace=WorkspaceParity(root);
            Console.WriteLine(JsonSerializer.Serialize(new{ok=true,syntheticOnly=true,checks=Checks.Count,assertions=Checks,workspace,elapsedSeconds=watch.Elapsed.TotalSeconds,scope="Exact native UTF-8/UTF-16 summary parity, production JS cold signature/baseline and generation-bound capabilities; not an Android capacity claim"}));
        }
        finally{SqliteConnection.ClearAllPools();Directory.Delete(root,true);}
    }
}
