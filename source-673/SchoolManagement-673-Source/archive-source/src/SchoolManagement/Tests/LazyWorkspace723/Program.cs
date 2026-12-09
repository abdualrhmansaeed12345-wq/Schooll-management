using System.Diagnostics;
using System.Security.Cryptography;
using System.Text;
using System.Text.Encodings.Web;
using System.Text.Json;
using System.Text.Json.Nodes;
using Microsoft.Data.Sqlite;
using SchoolManagement.Mobile;

const string school="SCH-LAZY723";
var large=args.Contains("--large");var five=args.Contains("--five-gib");
var totalRows=five?81920:large?8192:256;
var binaryBytes=large||five?48*1024:1024;
var root=Path.Combine(Path.GetTempPath(),"school-lazy723-"+Guid.NewGuid().ToString("N"));Directory.CreateDirectory(root);
var path=Path.Combine(root,"school.db3");
var options=new JsonSerializerOptions{Encoder=JavaScriptEncoder.UnsafeRelaxedJsonEscaping};
var checks=new List<string>();long generatedBodyBytes=0;var watch=Stopwatch.StartNew();
void Check(bool okay,string message){if(!okay)throw new Exception(message);checks.Add(message);}
void Throws(Action action,string message){try{action();}catch(Exception e) when(e is InvalidDataException or IOException){checks.Add(message);return;}throw new Exception(message);}
byte[] Bytes(JsonNode value)=>Encoding.UTF8.GetBytes(value.ToJsonString(options));
string Sha(byte[] bytes)=>Convert.ToHexString(SHA256.HashData(bytes)).ToLowerInvariant();
JsonObject Marker(JsonNode value)=>value.DeepClone().AsObject();
string CurrentSha(){using var c=new SqliteConnection("Data Source="+path+";Pooling=False");c.Open();using var q=c.CreateCommand();q.CommandText="SELECT sha256 FROM workspace_snapshot WHERE slot=1";return (string)q.ExecuteScalar()!;}
JsonObject Request(string sha,JsonArray changes)=>new(){["version"]=1,["requestId"]="LAZY723-"+Guid.NewGuid().ToString("N"),["baseSha"]=sha,["schoolId"]=school,["isDemo"]=false,["changes"]=changes};
void SaveRequest(JsonObject request,string sequence="99")=>SchoolSqliteWorkspaceStore.SaveParts403(path,Bytes(request),school,false,sequence,e=>e.GetProperty("settings").GetProperty("schoolCode").GetString()==school);
generatedBodyBytes=LazyWorkspaceFixture723.Create(path,totalRows,binaryBytes,(rows,bytes)=>
{
    if((large||five)&&rows%8192==0)Console.WriteLine(JsonSerializer.Serialize(new{phase="generated-real-media",rows,bodyBytes=bytes}));
});
using(var trust=JsonDocument.Parse(SchoolSqliteWorkspaceStore.ReadTrustMetadata723(path,school)))
    Check(trust.RootElement.GetProperty("settings").GetProperty("schoolCode").GetString()==school&&!trust.RootElement.TryGetProperty("studentAttachments292",out _),"restore trust reads only verified identity metadata without media");
Throws(()=>SchoolSqliteWorkspaceStore.ReadTrustMetadata723(path,"OTHER"),"restore trust metadata rejects another school");
var originalSha=CurrentSha();
GC.Collect();var memoryBefore=GC.GetTotalMemory(true);
long verifiedProgress723=0;
var read=SchoolSqliteWorkspaceStore.TryReadForUi447(path,96L*1024*1024,projectBlobs723:true,progressBytes723:n=>verifiedProgress723+=n)!;
var memoryAfter=GC.GetTotalMemory(true);
Check(read.Seed is not null&&read.LazyBlobs723?.Count==totalRows,"cold startup has a verified receipt and every distinct attachment capability");
Check(CurrentSha()==originalSha,"lazy startup never rewrites the existing SQLite snapshot");
Check(verifiedProgress723>=generatedBodyBytes,"startup reports actual verified-byte progress while scanning media");
Check(read.JsonBytes.LongLength<generatedBodyBytes/2,"startup transports metadata instead of every media body");
Check(memoryAfter-memoryBefore<96L*1024*1024,"startup retained memory stays below the bounded metadata allowance");
var database=JsonNode.Parse(read.JsonBytes)!.AsObject();
var attachments=database["studentAttachments292"]!.AsArray();
Check(attachments.Count==totalRows&&attachments[0]!["data"]!["$schoolLazyBlob723"] is not null,"startup keeps original records with explicit media markers");
var firstSha=attachments[0]!["data"]!["$schoolLazyBlob723"]!.GetValue<string>();
var secondSha=attachments[1]!["data"]!["$schoolLazyBlob723"]!.GetValue<string>();
var firstBody=SchoolSqliteWorkspaceStore.ReadUiBlob723(path,school,false,read.LazyBlobs723!,firstSha);
Check(Sha(Encoding.UTF8.GetBytes(firstBody))==firstSha,"opening one attachment verifies its original bytes");
Throws(()=>SchoolSqliteWorkspaceStore.ReadUiBlob723(path,"OTHER",false,read.LazyBlobs723!,firstSha),"a different school cannot read the projected media");
Throws(()=>SchoolSqliteWorkspaceStore.ReadUiBlob723(path,school,false,read.LazyBlobs723!,new string('0',64)),"an unknown reference is refused");
var session=new UiLazyBlobSession723();var generation=Guid.NewGuid().ToString("N");session.Prepare(generation,path,read);
Check(session.Read(generation,firstSha)==firstBody,"current page capability reads the original media");
Throws(()=>session.Read(Guid.NewGuid().ToString("N"),firstSha),"a stale page cannot read current media");
session.Clear();Throws(()=>session.Read(generation,firstSha),"revoking a page stops further media reads");
var hashProjection=new JsonObject{["a"]="عربي 🏫\u2028 \" \\ \n\t",["body"]=attachments[0]!["data"]!.DeepClone(),["n"]=1};
var expanded=hashProjection.DeepClone().AsObject();expanded["body"]=firstBody;
// Node normalizes exact JSON.stringify escaping used by the WebView.
string NodeStringify(JsonNode value)
{
    using var process=Process.Start(new ProcessStartInfo("node"){ArgumentList={"-e","let x='';process.stdin.setEncoding('utf8');process.stdin.on('data',s=>x+=s);process.stdin.on('end',()=>process.stdout.write(JSON.stringify(JSON.parse(x))));"},RedirectStandardInput=true,RedirectStandardOutput=true,RedirectStandardError=true,UseShellExecute=false})!;
    process.StandardInput.Write(value.ToJsonString(options));process.StandardInput.Close();var result=process.StandardOutput.ReadToEnd();var error=process.StandardError.ReadToEnd();process.WaitForExit();if(process.ExitCode!=0)throw new Exception(error);return result;
}
// The optimized native scan must match the WebView JSON bytes at every
// chunk boundary, including every ASCII control, quotes, and multibyte text.
var escapeText728=new string('A',65535)+"🏫عربي"+new string(Enumerable.Range(0,32).Select(n=>(char)n).ToArray())+"\"\\"+new string('Z',65536);
var escapeBytes728=Encoding.UTF8.GetBytes(escapeText728);
var escapeExpected728=Sha(Encoding.UTF8.GetBytes(NodeStringify(JsonValue.Create(escapeText728)!)));
foreach(var size728 in new[]{1,31,65536})
{
    using var proof728=IncrementalHash.CreateHash(HashAlgorithmName.SHA256);
    proof728.AppendData("\""u8);
    for(var offset728=0;offset728<escapeBytes728.Length;offset728+=size728)
        SchoolSqliteWorkspaceStore.AppendEscapedBlobChunk728(proof728,escapeBytes728.AsSpan(offset728,Math.Min(size728,escapeBytes728.Length-offset728)));
    proof728.AppendData("\""u8);
    Check(Convert.ToHexString(proof728.GetHashAndReset()).ToLowerInvariant()==escapeExpected728,"optimized escaping retains exact WebView bytes for chunk size "+size728);
}
var compact=NodeStringify(hashProjection);
Check(SchoolSqliteWorkspaceStore.HashUiJson723(path,school,false,read.LazyBlobs723!,compact)==Sha(Encoding.UTF8.GetBytes(NodeStringify(expanded))),"streamed digest equals JSON.stringify of the original expanded bytes");
var hashSession=new UiLazyBlobSession723();var hashGeneration=Guid.NewGuid().ToString("N");hashSession.Prepare(hashGeneration,path,read);
var originalDigest=hashSession.Hash(hashGeneration,compact);
var cachedBody=Path.Combine(SchoolSqliteWorkspaceStore.DocumentsDirectory(path),firstSha+".gz");var parkedBody=cachedBody+".cache-test";
var changedCompact=compact.Replace("\"n\":1","\"n\":2",StringComparison.Ordinal);
Check(changedCompact!=compact,"hash cache test changes actual compact metadata");
File.Move(cachedBody,parkedBody);
try
{
    Check(hashSession.Hash(hashGeneration,compact)==originalDigest,"repeated exact compact page uses a verified hash without rereading its immutable body");
    Throws(()=>hashSession.Hash(hashGeneration,changedCompact),"changed metadata cannot reuse another compact page digest");
}
finally{File.Move(parkedBody,cachedBody);}
expanded["n"]=2;
Check(hashSession.Hash(hashGeneration,changedCompact)==Sha(Encoding.UTF8.GetBytes(NodeStringify(expanded))),"a failed digest is not cached and retry verifies restored original media");
using(var sql=new SqliteConnection("Data Source="+path+";Pooling=False"))
{
    sql.Open();using var query=sql.CreateCommand();query.CommandText="UPDATE workspace_snapshot SET school_id='OTHER' WHERE slot=1";query.ExecuteNonQuery();
    try{Throws(()=>hashSession.Hash(hashGeneration,compact),"hash cache hits still reject a different current school");}
    finally{query.CommandText="UPDATE workspace_snapshot SET school_id=$school WHERE slot=1";query.Parameters.AddWithValue("$school",school);query.ExecuteNonQuery();}
}
Throws(()=>hashSession.Hash(Guid.NewGuid().ToString("N"),compact),"cached digests cannot be read by a stale document generation");
hashSession.Clear();Throws(()=>hashSession.Hash(hashGeneration,compact),"revocation invalidates cached digests");
var changedPage=new JsonArray(attachments.Take(128).Select(x=>x!.DeepClone()).ToArray());changedPage[0]!["status"]="approved";
JsonObject PageChange(JsonArray rows,int count,int beforeCount,int index=0)=>new(){["path"]=new JsonArray("studentAttachments292"),["kind"]="array",["beforeCount"]=beforeCount,["count"]=count,["pages"]=new JsonArray(new JsonObject{["index"]=index,["json"]=rows.ToJsonString(options),["reuseLazy723"]=true})};
var forged=changedPage.DeepClone().AsArray();forged[0]!["data"]=forged[1]!["data"]!.DeepClone();
Throws(()=>SaveRequest(Request(originalSha,new JsonArray(PageChange(forged,totalRows,totalRows)))),"cross-record media substitution is refused");
Check(CurrentSha()==originalSha,"rejected lazy references leave the prior snapshot unchanged");
var forgedId=changedPage.DeepClone().AsArray();forgedId[0]!["id"]="OTHER";
Throws(()=>SaveRequest(Request(originalSha,new JsonArray(PageChange(forgedId,totalRows,totalRows)))),"a forged record identity cannot reuse another record media");
var forgedLength=changedPage.DeepClone().AsArray();forgedLength[0]!["data"]!["bytes"]=1;
Throws(()=>SaveRequest(Request(originalSha,new JsonArray(PageChange(forgedLength,totalRows,totalRows)))),"a forged marker length is refused");
SaveRequest(Request(originalSha,new JsonArray(PageChange(changedPage,totalRows,totalRows))));
var reopen=SchoolSqliteWorkspaceStore.TryReadForUi447(path,96L*1024*1024,projectBlobs723:true)!;
var reopened=JsonNode.Parse(reopen.JsonBytes)!;
Check(reopened["studentAttachments292"]![0]!["status"]!.GetValue<string>()=="approved"&&reopened["studentAttachments292"]![0]!["data"]!["$schoolLazyBlob723"]!.GetValue<string>()==firstSha,"metadata save and cold reopen preserve the original media hash");
Check(SchoolSqliteWorkspaceStore.ReadUiBlob723(path,school,false,reopen.LazyBlobs723!,firstSha)==firstBody,"metadata save preserves every original byte of the opened attachment");
Throws(()=>SchoolSqliteWorkspaceStore.Save(path,read.JsonBytes,school,false,"bad-full"),"legacy full saves cannot persist a UI marker as business data");
// Reorder across a storage-page boundary using stable IDs, with no media hydration.
var all=reopened["studentAttachments292"]!.AsArray();
var reordered=all.DeepClone().AsArray();var a=reordered[0]!.DeepClone();var b=reordered[128]!.DeepClone();reordered[0]=b;reordered[128]=a;
var page0=new JsonArray(reordered.Take(128).Select(x=>x!.DeepClone()).ToArray());
var page1=new JsonArray(reordered.Skip(128).Take(128).Select(x=>x!.DeepClone()).ToArray());
var cross=new JsonObject{["path"]=new JsonArray("studentAttachments292"),["kind"]="array",["beforeCount"]=totalRows,["count"]=totalRows,["pages"]=new JsonArray(new JsonObject{["index"]=0,["json"]=page0.ToJsonString(options),["reuseLazy723"]=true},new JsonObject{["index"]=1,["json"]=page1.ToJsonString(options),["reuseLazy723"]=true})};
SaveRequest(Request(CurrentSha(),new JsonArray(cross)),"101");
var afterReorder=SchoolSqliteWorkspaceStore.TryReadForUi447(path,96L*1024*1024,projectBlobs723:true)!;
Check(JsonNode.Parse(afterReorder.JsonBytes)!["studentAttachments292"]![128]!["data"]!["$schoolLazyBlob723"]!.GetValue<string>()==firstSha,"cross-page reorder follows the same record identity without hydrating media");
// Full compact fallback preserves the original journal through SaveParts403.
var fullDb=JsonNode.Parse(afterReorder.JsonBytes)!.AsObject();fullDb["settings"]!["counter"]=2;
var full=new JsonObject{["version"]=1,["requestId"]="LAZYFULL-"+Guid.NewGuid().ToString("N"),["baseSha"]=CurrentSha(),["schoolId"]=school,["isDemo"]=false,["database"]=fullDb};
if(Bytes(full).Length<8*1024*1024)
{
    SchoolSqliteWorkspaceStore.SaveLazy723(path,Bytes(full),school,false,"102",e=>e.GetProperty("settings").GetProperty("schoolCode").GetString()==school);
    var fullRead=SchoolSqliteWorkspaceStore.TryReadForUi447(path,96L*1024*1024,projectBlobs723:true)!;
    Check(JsonNode.Parse(fullRead.JsonBytes)!["settings"]!["counter"]!.GetValue<int>()==2&&fullRead.LazyBlobs723!.Count==totalRows,"full compact fallback preserves bodies and commits through existing journal guards");
    var committed=CurrentSha();
    var retry=SchoolSqliteWorkspaceStore.SaveLazy723(path,Bytes(full),school,false,"103",_=>true);
    Check(retry.AlreadyApplied&&CurrentSha()==committed,"lost-ACK full compact retry reuses the durable receipt without replaying business data");
    var stale=full.DeepClone().AsObject();stale["requestId"]="LAZYNEW-"+Guid.NewGuid().ToString("N");
    Throws(()=>SchoolSqliteWorkspaceStore.SaveLazy723(path,Bytes(stale),school,false,"104",_=>true),"new full compact request cannot overwrite a newer saved base");
    var altered=full.DeepClone().AsObject();altered["database"]!["settings"]!["counter"]=9;
    Throws(()=>SchoolSqliteWorkspaceStore.SaveLazy723(path,Bytes(altered),school,false,"104",_=>true),"reusing a compact request ID with changed content is refused");
}
// Corrupt a synthetic media file only after every preservation assertion.
var mediaFile=Path.Combine(SchoolSqliteWorkspaceStore.DocumentsDirectory(path),firstSha+".gz");File.WriteAllBytes(mediaFile,new byte[]{1,2,3});
Throws(()=>SchoolSqliteWorkspaceStore.TryReadForUi447(path,96L*1024*1024,projectBlobs723:true),"corrupt media cannot produce a trusted lazy startup projection");
Console.WriteLine(JsonSerializer.Serialize(new{ok=true,syntheticOnly=true,productionDataRead=false,rows=totalRows,generatedBodyBytes,projectedBytes=read.JsonBytes.LongLength,retainedManagedBytes=Math.Max(0,memoryAfter-memoryBefore),peakWorkingSetBytes=Process.GetCurrentProcess().PeakWorkingSet64,elapsedSeconds=watch.Elapsed.TotalSeconds,checks=checks.Count,assertions=checks,scope="Native SQLite startup/save/reopen and bounded media hashing; not Android WebView capacity"}));
Directory.Delete(root,true);
