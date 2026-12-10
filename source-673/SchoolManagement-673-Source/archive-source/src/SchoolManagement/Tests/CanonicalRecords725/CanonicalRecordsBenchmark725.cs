using System.Diagnostics;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using Microsoft.Data.Sqlite;
using SchoolManagement.Mobile;

internal static class CanonicalRecordsBenchmark725
{
    // The existing Android six-year fixture is reused unchanged. This is a
    // measurement of the native canonical path, not a relaxed Android gate.
    internal static void Run()
    {
        var root=Path.Combine(Path.GetTempPath(),"school-canonical725-benchmark-"+Guid.NewGuid().ToString("N"));
        Directory.CreateDirectory(root);var temporary=Path.Combine(root,"temp");Directory.CreateDirectory(temporary);
        var oldEnvironment=new[]{"TMPDIR","TEMP","TMP"}.ToDictionary(name=>name,Environment.GetEnvironmentVariable);
        foreach(var name in oldEnvironment.Keys)Environment.SetEnvironmentVariable(name,temporary);
        var session=new UiLazyBlobSession723();var total=Stopwatch.StartNew();
        var path=Path.Combine(root,"six-year.db3");
        try
        {
            var timer=Stopwatch.StartNew();var last=0;
            var logicalBytes=RecordWorkspaceFixture725.Create(path,(rows,bytes)=>
            {
                if(rows-last<65536&&rows!=RecordWorkspaceFixture725.TotalRows)return;
                last=rows;Console.WriteLine(JsonSerializer.Serialize(new{phase="fixture",rows,bytes,elapsedSeconds=timer.Elapsed.TotalSeconds}));
            });
            var fixtureSeconds=timer.Elapsed.TotalSeconds;timer.Restart();
            var read=SchoolSqliteWorkspaceStore.TryReadForUi447(path,8L*1024*1024,true,projectArrays725:true)!;
            var projectionSeconds=timer.Elapsed.TotalSeconds;var data=JsonNode.Parse(read.JsonBytes)!;
            var originalSha=Convert.ToHexString(SHA256.HashData(File.ReadAllBytes(path))).ToLowerInvariant();
            long sourceReads=0,sourceBytes=0;var generation=Guid.NewGuid().ToString("N");
            session.Prepare(generation,path,read,bytes=>{sourceReads++;sourceBytes+=bytes;});
            var measurements=new List<object>();long rangeCalls=0,rangeRows=0,rangeBytes=0,maximumRows=0;
            string Request(JsonObject value)=>session.Canonical725(generation,value.ToJsonString());
            JsonObject Open(JsonObject descriptor)
            {
                var text=new JsonObject{["action"]="open",["descriptor"]=descriptor.DeepClone()}.ToJsonString();
                if(Encoding.UTF8.GetByteCount(text)<=64*1024)return JsonNode.Parse(session.Canonical725(generation,text))!.AsObject();
                var upload=JsonNode.Parse(Request(new JsonObject{["action"]="begin",["characters"]=text.Length}))!["upload"]!.GetValue<string>();
                for(var offset=0;offset<text.Length;)
                {
                    var size=Math.Min(8192,text.Length-offset);
                    if(offset+size<text.Length&&char.IsHighSurrogate(text[offset+size-1]))size--;
                    var ack=JsonNode.Parse(Request(new JsonObject{["action"]="append",["upload"]=upload,["offset"]=offset,["chunk"]=text.Substring(offset,size)}))!;
                    offset+=size;if(ack["next"]!.GetValue<int>()!=offset)throw new Exception("Benchmark upload did not acknowledge the exact character offset.");
                }
                return JsonNode.Parse(Request(new JsonObject{["action"]="finish",["upload"]=upload}))!.AsObject();
            }
            uint inverse=1;unchecked{for(var i=0;i<5;i++)inverse*=2-2654435761U*inverse;}
            if(unchecked(inverse*2654435761U)!=1)throw new Exception("Fixture index inverse is invalid.");
            void Drain(string token,int expectedCount,string prefix)
            {
                string? previous=null;var after=0;
                while(after<expectedCount)
                {
                    var text=Request(new JsonObject{["action"]="read",["token"]=token,["after"]=after,["count"]=128});
                    rangeCalls++;rangeBytes+=Encoding.UTF8.GetByteCount(text);
                    using var response=JsonDocument.Parse(text);var value=response.RootElement;var rows=value.GetProperty("rows");
                    if(value.GetProperty("after").GetInt32()!=after||value.GetProperty("count").GetInt32()!=expectedCount||
                        rows.GetArrayLength() is <1 or >128||value.GetProperty("next").GetInt32()!=after+rows.GetArrayLength())
                        throw new Exception("Benchmark range protocol mismatch.");
                    maximumRows=Math.Max(maximumRows,rows.GetArrayLength());
                    foreach(var row in rows.EnumerateArray())
                    {
                        var id=row.GetProperty("id").GetString()!;
                        if(!id.StartsWith(prefix+"-",StringComparison.Ordinal)||previous is not null&&StringComparer.Ordinal.Compare(previous,id)>=0)
                            throw new Exception("Benchmark canonical order changed.");
                        var sourceIndex=unchecked(uint.Parse(id.AsSpan(2),System.Globalization.NumberStyles.HexNumber)*inverse);
                        if(sourceIndex>=expectedCount||row.GetProperty("score").GetInt32()!=sourceIndex%21||
                            row.GetProperty("historicalDetails").GetString()!.Length!=1536)
                            throw new Exception("Benchmark original row changed.");
                        previous=id;rangeRows++;
                    }
                    after=value.GetProperty("next").GetInt32();
                }
            }
            var names=new[]{"monthlyAssessments","gradeSubmissions","operationLedger"};var prefixes=new[]{"M","G","L"};
            var arrays=RecordWorkspaceFixture725.Arrays(data).ToArray();
            var bases=RecordWorkspaceFixture725.Arrays(data["_localSync302"]!["baseDatabase"]!).ToArray();
            for(var index=0;index<arrays.Length;index++)
            {
                var readsBefore=sourceReads;var bytesBefore=sourceBytes;var callsBefore=rangeCalls;timer.Restart();
                var opened=Open(arrays[index]);var firstOpenSeconds=timer.Elapsed.TotalSeconds;
                if(!opened["supported"]!.GetValue<bool>())throw new Exception("Expected benchmark view to be supported.");
                var token=opened["token"]!.GetValue<string>();var count=opened["count"]!.GetValue<int>();
                timer.Restart();Drain(token,count,prefixes[index]);var firstReadSeconds=timer.Elapsed.TotalSeconds;
                var originalReads=sourceReads-readsBefore;var originalBytes=sourceBytes-bytesBefore;
                timer.Restart();var baseline=Open(bases[index]);var secondOpenSeconds=timer.Elapsed.TotalSeconds;
                var baseToken=baseline["token"]!.GetValue<string>();timer.Restart();Drain(baseToken,count,prefixes[index]);var secondReadSeconds=timer.Elapsed.TotalSeconds;
                if(sourceReads!=readsBefore+originalReads||sourceBytes!=bytesBefore+originalBytes)
                    throw new Exception("Baseline view reread immutable original pages.");
                Request(new JsonObject{["action"]="close",["token"]=token});Request(new JsonObject{["action"]="close",["token"]=baseToken});
                var measurement=new{collection=names[index],rows=count,sourceReads=originalReads,sourceBytes=originalBytes,
                    canonicalReadCalls=rangeCalls-callsBefore,firstOpenSeconds,firstReadSeconds,secondOpenSeconds,secondReadSeconds};
                measurements.Add(measurement);Console.WriteLine(JsonSerializer.Serialize(new{phase="canonical",measurement}));
            }
            if(sourceReads!=read.LazyArrays725!.Count||sourceBytes!=read.LazyArrays725.Values.Sum(page=>page.Bytes))
                throw new Exception("Canonical benchmark did not read each unique original exactly once.");
            var spool=Directory.EnumerateFiles(temporary,"rows.db3",SearchOption.AllDirectories).Single();
            long diskBytes=new FileInfo(spool).Length;var plan=new List<string>();
            using(var db=new SqliteConnection(new SqliteConnectionStringBuilder{DataSource=spool,Mode=SqliteOpenMode.ReadOnly,Pooling=false}.ToString()))
            {
                db.Open();using var command=db.CreateCommand();
                command.CommandText="EXPLAIN QUERY PLAN SELECT o.ordinal,r.json,r.retained FROM ordered_rows o JOIN records r ON r.page_id=o.page_id AND r.row_offset=o.row_offset WHERE o.view_id=1 AND o.ordinal>=1000 AND o.ordinal<1128 ORDER BY o.ordinal";
                using var reader=command.ExecuteReader();while(reader.Read())plan.Add(reader.GetString(3));
            }
            if(plan.Any(step=>step.Contains("TEMP B-TREE",StringComparison.OrdinalIgnoreCase)||step.StartsWith("SCAN",StringComparison.OrdinalIgnoreCase)))
                throw new Exception("A bounded read performed a sort or full scan.");
            if(Convert.ToHexString(SHA256.HashData(File.ReadAllBytes(path))).ToLowerInvariant()!=originalSha)
                throw new Exception("Canonical benchmark mutated the original workspace file.");
            session.Clear();if(Directory.EnumerateFileSystemEntries(temporary).Any())throw new Exception("Benchmark temporary cache was not cleaned.");
            Console.WriteLine(JsonSerializer.Serialize(new{passed=true,benchmark="six-year-native-canonical725",logicalBytes,rows=RecordWorkspaceFixture725.TotalRows,
                fixtureSeconds,projectionSeconds,sourceReads,sourceBytes,rangeCalls,rangeRows,rangeBytes,maximumRows,diskBytes,originalSha,rangeQueryPlan=plan,
                totalSeconds=total.Elapsed.TotalSeconds,measurements}));
        }
        finally
        {
            session.Clear();foreach(var pair in oldEnvironment)Environment.SetEnvironmentVariable(pair.Key,pair.Value);Directory.Delete(root,true);
        }
    }
}
