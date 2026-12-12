using System.Diagnostics;
using System.IO.Compression;
using System.Security.Cryptography;
using System.Text;
using System.Text.Encodings.Web;
using System.Text.Json;
using System.Text.Json.Nodes;
using Microsoft.Data.Sqlite;
using SchoolManagement.Mobile;

if(args.Contains("--benchmark")){CanonicalRecordsBenchmark725.Run();return;}
if(args.Length==2&&args[0]=="--lifetime-child"){CanonicalLifetime725.Child(args[1]);return;}

const string school="SCH-CANON725";
const int responseBudget=16*1024*1024;
var options=new JsonSerializerOptions { Encoder=JavaScriptEncoder.UnsafeRelaxedJsonEscaping };
var checks=new List<string>();var watch=Stopwatch.StartNew();
var root=Path.Combine(Path.GetTempPath(),"school-canonical725-test-"+Guid.NewGuid().ToString("N"));
Directory.CreateDirectory(root);
var originalTemporaryEnvironment=new[]{"TMPDIR","TEMP","TMP"}.ToDictionary(name=>name,Environment.GetEnvironmentVariable);
var scratchRoot=Path.Combine(root,"private-temp");Directory.CreateDirectory(scratchRoot);
foreach(var name in originalTemporaryEnvironment.Keys)Environment.SetEnvironmentVariable(name,scratchRoot);
var sessions=new List<UiLazyBlobSession723>();
var initialTemp=ScratchDirectories();long allNativeReads=0,allNativeBytes=0,allReadCalls=0,maximumBatchRows=0,maximumResponseBytes=0;
void Check(bool okay,string message){if(!okay)throw new Exception(message);checks.Add(message);}
void Throws(Action action,string message)
{
    try{action();}catch(Exception error)when(error is InvalidDataException or IOException){checks.Add(message);return;}
    throw new Exception("Expected rejection: "+message);
}
string Json(JsonNode value)=>value.ToJsonString(options);
byte[] Bytes(JsonNode value)=>Encoding.UTF8.GetBytes(Json(value));
string Digest(string path)=>Convert.ToHexString(SHA256.HashData(File.ReadAllBytes(path))).ToLowerInvariant();
HashSet<string> ScratchDirectories()=>Directory.EnumerateDirectories(Path.GetTempPath(),"school-canonical725-*")
    .Where(path=>!Path.GetFileName(path).StartsWith("school-canonical725-test-",StringComparison.Ordinal)).ToHashSet(StringComparer.Ordinal);
JsonObject Call(UiLazyBlobSession723 session,string generation,JsonObject request)
{
    var response=session.Canonical725(generation,Json(request));
    return JsonNode.Parse(response)!.AsObject();
}
JsonObject Open(UiLazyBlobSession723 session,string generation,JsonObject descriptor)
    =>Call(session,generation,new JsonObject{["action"]="open",["descriptor"]=descriptor.DeepClone()});
JsonObject Read(UiLazyBlobSession723 session,string generation,string token,int after,int count=128)
{
    var request=new JsonObject{["action"]="read",["token"]=token,["after"]=after,["count"]=count};
    var text=session.Canonical725(generation,Json(request));allReadCalls++;
    var result=JsonNode.Parse(text)!.AsObject();var rows=result["rows"]!.AsArray();
    var byteCount=Encoding.UTF8.GetByteCount(text);maximumBatchRows=Math.Max(maximumBatchRows,rows.Count);maximumResponseBytes=Math.Max(maximumResponseBytes,byteCount);
    Check(result["version"]!.GetValue<int>()==1&&result["token"]!.GetValue<string>()==token&&result["after"]!.GetValue<int>()==after&&
        result["next"]!.GetValue<int>()==after+rows.Count&&rows.Count<=count&&rows.Count<=128,"read protocol keeps an exact bounded ordinal range");
    Check(byteCount<=responseBudget||rows.Count==1&&byteCount<=responseBudget+65536+512,"read response respects UTF-8 budget or one bounded original row");
    return result;
}
void Close(UiLazyBlobSession723 session,string generation,string token)
    =>Check(Call(session,generation,new JsonObject{["action"]="close",["token"]=token})["closed"]!.GetValue<bool>(),"close releases the issued view");
List<string> Drain(UiLazyBlobSession723 session,string generation,string token,int count)
{
    var result=new List<string>();var after=0;
    while(after<count)
    {
        var batch=Read(session,generation,token,after);var rows=batch["rows"]!.AsArray();
        if(rows.Count==0)throw new Exception("Canonical cursor stalled");
        foreach(var row in rows)result.Add(Json(row!));after=batch["next"]!.GetValue<int>();
    }
    Check(Read(session,generation,token,count)["rows"]!.AsArray().Count==0,"reading at count gives an empty completed range");
    return result;
}
JsonArray ReadOriginal(string path,SchoolSqliteWorkspaceStore.UiRead447 read,JsonObject marker)
{
    var rows=new JsonArray();
    foreach(var part in marker["parts"]!.AsArray())
    {
        var page=JsonNode.Parse(SchoolSqliteWorkspaceStore.ReadUiArrayPage725(path,school,false,read.LazyArrays725!,read.LazyBlobs723!,part!.GetValue<string>()))!.AsArray();
        foreach(var row in page)rows.Add(row?.DeepClone());
    }
    return rows;
}
List<string> Sorted(JsonArray rows)=>rows.Select(row=>row!).OrderBy(row=>row["id"]!.GetValue<string>(),StringComparer.Ordinal).Select(Json).ToList();
JsonObject Dirty(JsonObject source,int count,params (int Index,JsonArray Rows)[] pages)
{
    var result=source.DeepClone().AsObject();result["beforeCount"]=source["count"]!.GetValue<int>();result["count"]=count;
    result["pages"]=new JsonArray(pages.Select(page=>(JsonNode)new JsonObject{["index"]=page.Index,["rows"]=page.Rows.DeepClone()}).ToArray());return result;
}
JsonArray Slice(JsonArray rows,int start,int count)=>new(rows.Skip(start).Take(count).Select(row=>row?.DeepClone()).ToArray());
(string Path,SchoolSqliteWorkspaceStore.UiRead447 Read,JsonObject Marker) Fixture(string name,JsonArray rows)
{
    var path=Path.Combine(root,name+".db3");
    var database=new JsonObject{["settings"]=new JsonObject{["schoolCode"]=school},["rows"]=rows.DeepClone(),
        ["_localSync302"]=new JsonObject{["schoolId"]=school,["baseDatabase"]=new JsonObject{["rows"]=rows.DeepClone()}}};
    SchoolSqliteWorkspaceStore.Save(path,Bytes(database),school,false,name);
    var read=SchoolSqliteWorkspaceStore.TryReadForUi447(path,8L*1024*1024,true,projectArrays725:true)!;
    return(path,read,JsonNode.Parse(read.JsonBytes)!["rows"]!.AsObject());
}
UiLazyBlobSession723 Session(string path,SchoolSqliteWorkspaceStore.UiRead447 read,string generation,Action<long>? progress=null)
{
    var session=new UiLazyBlobSession723();sessions.Add(session);
    session.Prepare(generation,path,read,n=>{allNativeReads++;allNativeBytes+=n;progress?.Invoke(n);});return session;
}
JsonObject UploadedOpen(UiLazyBlobSession723 session,string generation,string text)
{
    var upload=Call(session,generation,new JsonObject{["action"]="begin",["characters"]=text.Length})["upload"]!.GetValue<string>();
    Check(upload.Length==64&&upload.All(c=>char.IsAsciiHexDigitLower(c)),"upload issues a fixed-size opaque capability");
    for(var offset=0;offset<text.Length;)
    {
        var size=Math.Min(8192,text.Length-offset);
        if(offset+size<text.Length&&char.IsHighSurrogate(text[offset+size-1]))size--;
        var result=Call(session,generation,new JsonObject{["action"]="append",["upload"]=upload,["offset"]=offset,["chunk"]=text.Substring(offset,size)});
        offset+=size;Check(result["next"]!.GetValue<int>()==offset,"upload preserves UTF-16 character offsets");
    }
    return Call(session,generation,new JsonObject{["action"]="finish",["upload"]=upload});
}
void Sql(string path,string sql,params (string Name,object Value)[] values)
{
    using var db=new SqliteConnection(new SqliteConnectionStringBuilder{DataSource=path,Pooling=false}.ToString());db.Open();
    using var command=db.CreateCommand();command.CommandText=sql;foreach(var pair in values)command.Parameters.AddWithValue(pair.Name,pair.Value);command.ExecuteNonQuery();
}

try
{
    var special=new[]{"", "A", "a", "عربي", "\uE000", "😀", "\uD7FF", "𐀀", "😀أ", "Z", "prefix", "prefix\0x", "prefixΩ"};
    var original=new JsonArray();
    for(var i=0;i<1024;i++)
    {
        var position=i*73%1024;var id=position<special.Length?special[position]:"ID-"+position.ToString("D5");
        var row=new JsonObject{["id"]=id,["score"]=position%21,["ordinal"]=i,["detail"]=new string((char)('A'+i%26),80),
            ["nested"]=new JsonObject{["label"]="مدرسة Ω 😀",["values"]=new JsonArray(i,true,null)}};
        if(i==1)row["photo"]="data:image/png;base64,"+new string('A',4096);
        original.Add(row);
    }
    var fixture=Fixture("original",original);var generation=Guid.NewGuid().ToString("N");long reads=0,bytes=0;
    var session=Session(fixture.Path,fixture.Read,generation,n=>{reads++;bytes+=n;});
    var rows=ReadOriginal(fixture.Path,fixture.Read,fixture.Marker);var expected=Sorted(rows);var beforeHash=Digest(fixture.Path);
    var beforeSchema=ReadSchema(fixture.Path);var beforeReceipt=fixture.Read.Seed!.receipt.sha;
    var opened=Open(session,generation,fixture.Marker);var token=opened["token"]!.GetValue<string>();
    Check(opened["version"]!.GetValue<int>()==1&&opened["supported"]!.GetValue<bool>()&&opened["count"]!.GetValue<int>()==1024&&
        token.Length==64&&token.All(c=>char.IsAsciiHexDigitLower(c)),"open returns a supported generation-bound capability and exact count");
    Check(Drain(session,generation,token,1024).SequenceEqual(expected),"canonical rows retain every original value in exact JS UTF-16 string-ID order");
    Check(opened["windowRows726"]?.GetValue<int>()==1024,"the disk reader advertises the negotiated wider read window");
    var window=Call(session,generation,new JsonObject{["action"]="read-window726",["token"]=token,["after"]=0,["count"]=1024});
    var windowRows=window["rows"]!.AsArray();
    Check(windowRows.Count>128&&window["next"]!.GetValue<int>()==windowRows.Count&&windowRows.Select(row=>Json(row!)).SequenceEqual(expected.Take(windowRows.Count)),
        "the wider bounded window preserves the original sorted rows and cursor");
    Check(Encoding.UTF8.GetByteCount(Json(window))<=2*1024*1024,"the wide window stays inside its mobile transport budget");

    var sortedIds=expected.Select(text=>JsonNode.Parse(text)!["id"]!.GetValue<string>()).ToArray();
    Check(Array.IndexOf(sortedIds,"😀")<Array.IndexOf(sortedIds,"\uE000")&&Array.IndexOf(sortedIds,"𐀀")<Array.IndexOf(sortedIds,"😀"),"supplementary/BMP order follows UTF-16 instead of UTF-8 collation");
    Check(Read(session,generation,token,391,17)["rows"]!.AsArray().Select(row=>Json(row!)).SequenceEqual(expected.Skip(391).Take(17))&&
        Read(session,generation,token,0,3)["rows"]!.AsArray().Select(row=>Json(row!)).SequenceEqual(expected.Take(3)),"random and backward rereads use the exact same indexed ordinal view");
    var baseline=JsonNode.Parse(fixture.Read.JsonBytes)!["_localSync302"]!["baseDatabase"]!["rows"]!.AsObject();
    var baseToken=Open(session,generation,baseline)["token"]!.GetValue<string>();
    Check(Drain(session,generation,baseToken,1024).SequenceEqual(expected),"the synchronization baseline returns the same original canonical rows");
    Check(reads==fixture.Read.LazyArrays725!.Count&&bytes==fixture.Read.LazyArrays725.Values.Sum(page=>page.Bytes),"base and live canonical views read each unique immutable source page exactly once");
    var importedReads=reads;
    var page=Slice(rows,0,128);page[0]!["score"]=99;page[0]!["id"]="changed-id-Ω";
    var changedRows=rows.DeepClone().AsArray();for(var i=0;i<128;i++)changedRows[i]=page[i]?.DeepClone();
    var dirty=Dirty(fixture.Marker,1024,(0,page));var dirtyToken=Open(session,generation,dirty)["token"]!.GetValue<string>();
    Check(Drain(session,generation,dirtyToken,1024).SequenceEqual(Sorted(changedRows)),"COW edits and changed string IDs are sorted without changing original rows");
    Check(Drain(session,generation,baseToken,1024).SequenceEqual(expected),"opening a dirty view does not alter an already-open baseline view");
    var smallRows=Slice(changedRows,0,130);var small=Dirty(fixture.Marker,130,(0,page),(1,Slice(changedRows,128,2)));
    var smallToken=Open(session,generation,small)["token"]!.GetValue<string>();
    Check(Drain(session,generation,smallToken,130).SequenceEqual(Sorted(smallRows)),"COW shrink validates origins and includes only the requested remaining rows");
    var grownRows=rows.DeepClone().AsArray();var additions=new JsonArray();
    for(var i=0;i<3;i++)additions.Add(new JsonObject{["id"]="new-"+i,["score"]=i});
    foreach(var row in additions)grownRows.Add(row?.DeepClone());
    var grownToken=Open(session,generation,Dirty(fixture.Marker,1027,(8,additions)))["token"]!.GetValue<string>();
    Check(Drain(session,generation,grownToken,1027).SequenceEqual(Sorted(grownRows)),"COW growth appends explicit new rows and preserves all original rows");
    var emptyToken=Open(session,generation,Dirty(fixture.Marker,0))["token"]!.GetValue<string>();
    Check(Read(session,generation,emptyToken,0)["rows"]!.AsArray().Count==0,"a fully shrunk view is supported with zero rows");
    Check(reads==importedReads,"COW shrink, growth and ID changes do not reread cached original pages");
    foreach(var item in new[]{token,baseToken,dirtyToken,smallToken,grownToken,emptyToken})Close(session,generation,item);
    var reopenedToken=Open(session,generation,fixture.Marker)["token"]!.GetValue<string>();Close(session,generation,reopenedToken);
    Check(reads==importedReads,"closing and reopening a view reuses verified original pages");
    Check(Digest(fixture.Path)==beforeHash&&ReadSchema(fixture.Path)==beforeSchema&&
        SchoolSqliteWorkspaceStore.TryReadForUi447(fixture.Path,8L*1024*1024,true,projectArrays725:true)!.Seed!.receipt.sha==beforeReceipt,
        "canonical operations never change the original SQLite file, schema, root receipt or historical order");

    foreach(var replacement in new JsonNode?[]{new JsonObject{["id"]=17},new JsonObject{["id"]=null},new JsonObject{["missing"]="id"},null,new JsonArray("row")})
    {
        var unsupported=Slice(rows,0,128);unsupported[0]=replacement?.DeepClone();
        Check(!Open(session,generation,Dirty(fixture.Marker,1024,(0,unsupported)))["supported"]!.GetValue<bool>(),"nonobject or nonstring ID returns only the documented unsupported fallback");
    }
    var duplicate=Slice(rows,0,128);duplicate[0]!["id"]=rows[128]!["id"]!.GetValue<string>();
    Check(!Open(session,generation,Dirty(fixture.Marker,1024,(0,duplicate)))["supported"]!.GetValue<bool>(),"duplicate IDs across different physical pages return unsupported");
    var malformedId=Json(new JsonObject{["action"]="open",["descriptor"]=Dirty(fixture.Marker,1024,(0,Slice(rows,0,128)))});
    var firstId=JsonSerializer.Serialize(rows[0]!["id"]!.GetValue<string>(),options);
    malformedId=malformedId.Replace("\"id\":"+firstId,"\"id\":\"\\uD800\"",StringComparison.Ordinal);
    Check(!JsonNode.Parse(session.Canonical725(generation,malformedId))!["supported"]!.GetValue<bool>(),"an invalid-surrogate string ID retains the documented unsupported path");
    Check(reads==importedReads,"unsupported ID checks share the same verified source-page cache");

    var uploadRows=Slice(rows,0,128);uploadRows[0]!["detail"]=new string('ع',70*1024)+"😀";
    var uploadDescriptor=Dirty(fixture.Marker,1024,(0,uploadRows));
    var uploadCommand=Json(new JsonObject{["action"]="open",["descriptor"]=uploadDescriptor});
    Throws(()=>session.Canonical725(generation,uploadCommand),"an oversized direct request is rejected before processing");
    Check(!ScratchDirectories().Except(initialTemp).Any(),"request failure removes only the session's owned temporary cache");
    var largeOpen=UploadedOpen(session,generation,uploadCommand);var uploadToken=largeOpen["token"]!.GetValue<string>();
    var uploadExpected=rows.DeepClone().AsArray();for(var i=0;i<128;i++)uploadExpected[i]=uploadRows[i]?.DeepClone();
    Check(Drain(session,generation,uploadToken,1024).SequenceEqual(Sorted(uploadExpected)),"chunked open preserves Unicode, overlays and exact full-command boundaries");
    Close(session,generation,uploadToken);
    var uploads=ScratchDirectories().Except(initialTemp).Single();
    var cancelled=Call(session,generation,new JsonObject{["action"]="begin",["characters"]=42})["upload"]!.GetValue<string>();
    Check(Directory.GetFiles(uploads,"*.upload").Length==1,"pending large commands use owned on-disk upload files");
    Check(Call(session,generation,new JsonObject{["action"]="cancel",["upload"]=cancelled})["cancelled"]!.GetValue<bool>()&&Directory.GetFiles(uploads,"*.upload").Length==0,"cancel deletes its pending upload without affecting the workspace");

    void Invalid(JsonObject request,string message)=>Throws(()=>Call(session,generation,request),message);
    var forged=fixture.Marker.DeepClone().AsObject();forged["parts"]![0]=new string('0',64);
    Invalid(new JsonObject{["action"]="open",["descriptor"]=forged},"forged original page capabilities are rejected rather than unsupported");
    var forgedBlob=Slice(rows,0,128);forgedBlob[0]!["photo"]=new JsonObject{["$schoolLazyBlob723"]=new string('0',64),["bytes"]=4};
    Invalid(new JsonObject{["action"]="open",["descriptor"]=Dirty(fixture.Marker,1024,(0,forgedBlob))},"forged lazy media capabilities in dirty rows are rejected");
    var wrongCount=fixture.Marker.DeepClone().AsObject();wrongCount["count"]=1023;
    Invalid(new JsonObject{["action"]="open",["descriptor"]=wrongCount},"page-row counts must match their original capability");
    var wrongShrink=Dirty(fixture.Marker,2);
    Invalid(new JsonObject{["action"]="open",["descriptor"]=wrongShrink},"a resized partial page cannot omit its explicit dirty rows");
    var hiddenForgery=Dirty(fixture.Marker,0);hiddenForgery["parts"]![0]=new string('0',64);
    Invalid(new JsonObject{["action"]="open",["descriptor"]=hiddenForgery},"a fully shrunk marker cannot conceal a forged original capability");
    var duplicateProperties="{\"action\":\"open\",\"descriptor\":"+Json(Dirty(fixture.Marker,1024,(0,Slice(rows,0,128)))).Replace("\"score\":0","\"score\":0,\"score\":1",StringComparison.Ordinal)+"}";
    Throws(()=>session.Canonical725(generation,duplicateProperties),"duplicate JSON properties inside dirty rows are rejected");
    Invalid(new JsonObject{["action"]="read",["token"]=new string('0',64),["after"]=0,["count"]=128},"forged view tokens cannot expose cached rows");
    Invalid(new JsonObject{["action"]="begin",["characters"]=32*1024*1024+1},"assembled-command character budgets are enforced before allocation");
    var incomplete=Call(session,generation,new JsonObject{["action"]="begin",["characters"]=100})["upload"]!.GetValue<string>();
    Invalid(new JsonObject{["action"]="finish",["upload"]=incomplete},"incomplete uploads cannot be parsed as valid commands");
    var badOffset=Call(session,generation,new JsonObject{["action"]="begin",["characters"]=10})["upload"]!.GetValue<string>();
    Invalid(new JsonObject{["action"]="append",["upload"]=badOffset,["offset"]=1,["chunk"]="x"},"out-of-order upload offsets are rejected");
    var oversizedChunk=Call(session,generation,new JsonObject{["action"]="begin",["characters"]=9000})["upload"]!.GetValue<string>();
    Invalid(new JsonObject{["action"]="append",["upload"]=oversizedChunk,["offset"]=0,["chunk"]=new string('A',8193)},"upload chunks cannot exceed8192 UTF-16 characters");
    Throws(()=>UploadedOpen(session,generation,"{\"action\":\"close\",\"token\":\""+new string('0',64)+"\"}"),"uploaded commands are restricted to open");
    for(var i=0;i<4;i++)Call(session,generation,new JsonObject{["action"]="begin",["characters"]=1});
    Invalid(new JsonObject{["action"]="begin",["characters"]=1},"only four pending uploads can exist in one generation");
    Check(!ScratchDirectories().Except(initialTemp).Any(),"upload-limit failure removes every owned upload and cache file");
    for(var i=0;i<64;i++)Open(session,generation,fixture.Marker);
    Throws(()=>Open(session,generation,fixture.Marker),"only64 simultaneous canonical views can allocate ordinal metadata");

    var activeToken=Open(session,generation,fixture.Marker)["token"]!.GetValue<string>();var oldScratch=ScratchDirectories().Except(initialTemp).Single();
    var nextGeneration=Guid.NewGuid().ToString("N");session.Prepare(nextGeneration,fixture.Path,fixture.Read);
    Check(!Directory.Exists(oldScratch),"Prepare invalidates and deletes the previous generation's private spool");
    Throws(()=>Read(session,generation,activeToken,0),"an old generation cannot use a previous canonical token");
    Throws(()=>Read(session,nextGeneration,activeToken,0),"old tokens cannot be replayed in the replacement generation");
    var nextToken=Open(session,nextGeneration,fixture.Marker)["token"]!.GetValue<string>();
    session.Clear();Throws(()=>Read(session,nextGeneration,nextToken,0),"Clear revokes canonical access");
    Check(!ScratchDirectories().Except(initialTemp).Any(),"Clear removes the owned temporary database and its journals");

    var wrongSchoolPath=Path.Combine(root,"wrong-school.db3");File.Copy(fixture.Path,wrongSchoolPath);
    var schoolGeneration=Guid.NewGuid().ToString("N");var schoolSession=Session(wrongSchoolPath,fixture.Read,schoolGeneration);
    var schoolToken=Open(schoolSession,schoolGeneration,fixture.Marker)["token"]!.GetValue<string>();
    Sql(wrongSchoolPath,"UPDATE workspace_snapshot SET school_id='SCH-OTHER725' WHERE slot=1");
    Throws(()=>Read(schoolSession,schoolGeneration,schoolToken,0),"a cached view checks workspace identity and rejects school substitution");
    var corruptPath=Path.Combine(root,"corrupt.db3");File.Copy(fixture.Path,corruptPath);
    var corruptGeneration=Guid.NewGuid().ToString("N");var corruptSession=Session(corruptPath,fixture.Read,corruptGeneration);
    var firstSha=fixture.Marker["parts"]![0]!.GetValue<string>();
    Sql(corruptPath,"UPDATE workspace_parts311 SET data_gzip=$bytes WHERE sha256=$sha",("$bytes",new byte[]{1,2,3}),("$sha",firstSha));
    Throws(()=>Open(corruptSession,corruptGeneration,fixture.Marker),"corrupt original gzip/SHA fails even when a canonical fallback might otherwise be possible");
    var corruptRows=Path.Combine(root,"corrupt-rows.db3");File.Copy(fixture.Path,corruptRows);
    var malformedPage="["+string.Join(",",Enumerable.Repeat("{\"id\":\"a\",\"id\":\"b\"}",128))+"]";
    var malformedBytes=Encoding.UTF8.GetBytes(malformedPage);var malformedSha=Convert.ToHexString(SHA256.HashData(malformedBytes)).ToLowerInvariant();
    byte[] compressed;using(var packed=new MemoryStream()){using(var gzip=new GZipStream(packed,CompressionLevel.Fastest,true))gzip.Write(malformedBytes);compressed=packed.ToArray();}
    Sql(corruptRows,"INSERT INTO workspace_parts311(sha256,data_gzip,bytes) VALUES($sha,$data,$bytes)",("$sha",malformedSha),("$data",compressed),("$bytes",malformedBytes.Length));
    var capabilities=new Dictionary<string,SchoolSqliteWorkspaceStore.UiArrayPage725>(fixture.Read.LazyArrays725!,StringComparer.Ordinal)
    { [malformedSha]=new(128,malformedBytes.Length,new string('0',64)) };
    var malformedRead=fixture.Read with{LazyArrays725=capabilities};var malformedMarker=fixture.Marker.DeepClone().AsObject();malformedMarker["parts"]![0]=malformedSha;
    var malformedGeneration=Guid.NewGuid().ToString("N");var malformedSession=Session(corruptRows,malformedRead,malformedGeneration);
    Throws(()=>Open(malformedSession,malformedGeneration,malformedMarker),"a valid content SHA cannot bypass duplicate-property and row validation");

    // At72KiB per ordinary string,128 rows fit the16MiB UTF-8 page but
    // exceed the conservative16MiB retained-JS budget. Both limits matter.
    var bigRows=new JsonArray();var payload=new string('B',72*1024);
    for(var i=0;i<512;i++)bigRows.Add(new JsonObject{["id"]="big-"+(511-i).ToString("D4"),["ordinaryText"]=payload});
    var big=Fixture("bounded-batches",bigRows);bigRows.Clear();
    var bigGeneration=Guid.NewGuid().ToString("N");long bigReads=0,bigBytes=0;
    var bigSession=Session(big.Path,big.Read,bigGeneration,n=>{bigReads++;bigBytes+=n;});
    var bigToken=Open(bigSession,bigGeneration,big.Marker)["token"]!.GetValue<string>();var bigCallsBefore=allReadCalls;
    var first=Read(bigSession,bigGeneration,bigToken,0);var firstBatch=first["rows"]!.AsArray();
    Check(firstBatch.Count is >0 and <128,"ordinary large rows stop before128 when retained UTF-16 memory reaches16MiB");
    var expectedRetained=firstBatch.Sum(row=>64L+(48+4)+(48+2L*row!["id"]!.GetValue<string>().Length)+(48+24)+(48+2L*payload.Length));
    Check(expectedRetained<=responseBudget,"native row budget matches the conservative JS retained-size estimate");
    var bigAfter=first["next"]!.GetValue<int>();
    while(bigAfter<512){var batch=Read(bigSession,bigGeneration,bigToken,bigAfter);bigAfter=batch["next"]!.GetValue<int>();}
    var bigReadCalls=allReadCalls-bigCallsBefore;
    Check(bigReadCalls>4&&bigReadCalls<16&&bigReads==big.Read.LazyArrays725!.Count&&bigBytes==big.Read.LazyArrays725.Values.Sum(page=>page.Bytes),"large canonical traversal uses bounded range calls and exactly one read of each physical page");
    var bigBase=Open(bigSession,bigGeneration,big.Marker)["token"]!.GetValue<string>();
    Check(bigReads==big.Read.LazyArrays725!.Count,"a second large view adds ordinal metadata without rereading or copying source page bodies");
    Close(bigSession,bigGeneration,bigToken);Close(bigSession,bigGeneration,bigBase);bigSession.Clear();

    var singleRows=new JsonArray();
    for(var i=0;i<512;i++)singleRows.Add(new JsonObject{["id"]=i==0?"000-big":"row-"+i.ToString("D4"),["ordinaryText"]=i==0?new string('X',9*1024*1024):"small"});
    var single=Fixture("single-row",singleRows);singleRows.Clear();var singleGeneration=Guid.NewGuid().ToString("N");
    var singleSession=Session(single.Path,single.Read,singleGeneration);var singleToken=Open(singleSession,singleGeneration,single.Marker)["token"]!.GetValue<string>();
    Check(Read(singleSession,singleGeneration,singleToken,0)["rows"]!.AsArray().Count==1,"one oversized retained row is returned alone within its original page bound");
    Check(Read(singleSession,singleGeneration,singleToken,1)["rows"]!.AsArray().Count==128,"the next read after an oversized row resumes at the exact ordinal");
    singleSession.Clear();
    checks.AddRange(CanonicalLifetime725.Run(fixture.Path,fixture.Read));
    // Exercise Android policy at a shorter interval against a real SQLite workspace.
    var priorDirs=ScratchDirectories();
    var idle=new UiLazyBlobSession723(TimeSpan.FromMilliseconds(120));sessions.Add(idle);
    idle.Prepare(generation,fixture.Path,fixture.Read);
    var generationGuard=idle.CaptureCurrent730(generation);
    string OpenIdle()=>Open(idle,generation,fixture.Marker)["token"]!.GetValue<string>();
    var first769=OpenIdle();var spool769=ScratchDirectories().Except(priorDirs).Single();
    var second769=OpenIdle();Close(idle,generation,first769);
    Thread.Sleep(300);
    Check(Directory.Exists(spool769)&&Read(idle,generation,second769,0)["rows"]!.AsArray().Count>0,
        "another live reader keeps its index after a close");
    Close(idle,generation,second769);
    var uploading=Call(idle,generation,new JsonObject{["action"]="begin",["characters"]=42})["upload"]!.GetValue<string>();
    Thread.Sleep(300);
    Check(Directory.Exists(spool769)&&Call(idle,generation,new JsonObject{["action"]="cancel",["upload"]=uploading})["cancelled"]!.GetValue<bool>(),
        "a pending upload cancels an earlier idle eviction");
    Check(SpinWait.SpinUntil(()=>!Directory.Exists(spool769),5000)&&generationGuard(),
        "idle cleanup removes only the disposable index and retains the generation");
    var reopened769=OpenIdle();
    Check(Drain(idle,generation,reopened769,1024).SequenceEqual(expected),
        "rebuilding after idle eviction returns all ordered rows unchanged");
    Close(idle,generation,reopened769);idle.Clear();
    foreach(var item in sessions)item.Clear();
    Check(!ScratchDirectories().Except(initialTemp).Any(),"successful, failed and cancelled sessions leave no owned spool or upload behind");
    Check(Digest(fixture.Path)==beforeHash&&ReadSchema(fixture.Path)==beforeSchema,"all capability, limit and failure tests leave the original workspace file and schema unchanged");
    Console.WriteLine(JsonSerializer.Serialize(new{passed=true,version=725,assertions=checks.Count,sourceReads=allNativeReads,sourceBytes=allNativeBytes,
        canonicalReadCalls=allReadCalls,maximumBatchRows,maximumResponseBytes,bigSourceReads=bigReads,bigSourceBytes=bigBytes,bigReadCalls,
        killedProcessOrphanBytesReclaimed=CanonicalLifetime725.ReclaimedBytes,
        originalSha=beforeHash,elapsedSeconds=Math.Round(watch.Elapsed.TotalSeconds,3),checks},options));
}
finally
{
    foreach(var session in sessions)session.Clear();
    foreach(var variable in originalTemporaryEnvironment)Environment.SetEnvironmentVariable(variable.Key,variable.Value);
    Directory.Delete(root,true);
}

string ReadSchema(string path)
{
    using var db=new SqliteConnection(new SqliteConnectionStringBuilder{DataSource=path,Mode=SqliteOpenMode.ReadOnly,Pooling=false}.ToString());db.Open();
    using var command=db.CreateCommand();command.CommandText="SELECT type,name,coalesce(sql,'') FROM sqlite_schema ORDER BY type,name";
    using var reader=command.ExecuteReader();var value=new StringBuilder();while(reader.Read())value.Append(reader.GetString(0)).Append('|').Append(reader.GetString(1)).Append('|').Append(reader.GetString(2)).Append('\n');return value.ToString();
}
