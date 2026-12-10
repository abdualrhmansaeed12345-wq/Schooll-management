using System.Diagnostics;
using System.Globalization;
using System.Security.Cryptography;
using System.Text;
using System.Text.Encodings.Web;
using System.Text.Json;
using System.Text.Json.Nodes;
using Microsoft.Data.Sqlite;
using SchoolManagement.Mobile;

internal static partial class Program
{
    private const string School="SCH-STAGE724",Username="manager",UserId="manager-724",Endpoint="https://school.example.test/api/native-sync",Installation="SYNTHETIC-INSTALLATION-724",Epoch="synthetic-ui-epoch-724";
    private static readonly string Credential="MG375-"+new string('b',64);
    private static readonly JsonSerializerOptions Options=new(){Encoder=JavaScriptEncoder.UnsafeRelaxedJsonEscaping};
    private static readonly List<string> Checks=new();
    private static void Check(bool value,string message){if(!value)throw new Exception(message);Checks.Add(message);}
    private static void Throws(Action action,string message)
    {try{action();}catch(Exception error)when(error is InvalidDataException or IOException or OperationCanceledException){Checks.Add(message);return;}throw new Exception(message);}
    private static string Json(JsonNode value)=>value.ToJsonString(Options);
    private static byte[] Bytes(JsonNode value)=>Encoding.UTF8.GetBytes(Json(value));
    private static string Sha(byte[] bytes)=>Convert.ToHexString(SHA256.HashData(bytes)).ToLowerInvariant();
    private static JsonObject Manager()=>new(){["id"]=UserId,["username"]=Username,["name"]="Synthetic manager 724",["role"]="admin",["active"]=true,["passwordHash"]="PBKDF2-SHA256$180000$"+new string('a',64),["salt"]="synthetic-724"};
    private static JsonObject Metadata()=>new(){["settings"]=new JsonObject{["schoolCode"]=School,["schoolName"]="Synthetic staged school",["preserveUnknown724"]=new JsonObject{["unicode"]="مدرسة 🏫",["value"]=0.000001},["syncToken"]="server-local-secret-must-not-copy",["syncV6"]=new JsonObject{["legacyExtra724"]=true}},["users"]=new JsonArray(),["studentAttachments292"]=new JsonArray(),["v12"]=new JsonObject{["tenant"]=new JsonObject{["schoolId"]=School,["revision"]=9,["serverExtra724"]=true}}};
    private static JsonObject Overlay()=>new(){["settings"]=new JsonObject{["schoolCode"]=School,["syncUrl"]=Endpoint,["syncApiUrl"]=Endpoint,["workspaceOfficialAuthenticated"]=true,["offlineAccount"]=new JsonObject{["username"]=Username,["userId"]=UserId,["schoolId"]=School,["endpoint"]=Endpoint,["installationId"]=Installation,["downloadedAt"]="2026-12-05T00:00:00.000Z"},["managerCredential375"]=new JsonObject{["credential"]=Credential,["username"]=Username,["userId"]=UserId,["schoolId"]=School,["endpoint"]=Endpoint,["installationId"]=Installation},["syncV6"]=new JsonObject{["endpoint"]=Endpoint,["schoolId"]=School,["token"]=""}},["v12"]=new JsonObject{["tenant"]=new JsonObject{["schoolId"]=School,["endpoint"]=Endpoint,["registered"]=true,["revision"]=9}}};
    private sealed class Harness:IDisposable
    {
        internal readonly string Directory;
        internal readonly NativeBootstrapStage724 Stage;
        internal readonly NativeLoginProof Proof=new();
        internal bool Current=true;
        internal string Token="",Generation="";
        internal long Progress,WireBytes;
        internal object? LoginScope;
        internal Harness(string directory,long projectedLimit=32L*1024*1024,bool records725=false)
        {
            Directory=directory;System.IO.Directory.CreateDirectory(directory);
            Stage=new NativeBootstrapStage724(directory,projectedLimit,(_,n)=>Progress+=n,()=>Current,projectRecords725:records725);Proof.PagedStage724=Stage;
        }
        internal JsonObject Request(string action)=>new(){["action"]=action,["schoolId"]=School,["username"]=Username,["installationId"]=Installation,["deviceId"]=Installation};
        internal JsonObject Exchange(JsonObject request,JsonObject response,out object? scope)
        {
            var text=Json(request);scope=Proof.BeginRequest(text,Endpoint,Epoch);Proof.Observe(text,Json(response),Endpoint,Epoch,scope);
            var receipt=Proof.PagedReceipt724(scope)??throw new InvalidDataException("Native response did not earn a staged receipt.");
            return JsonNode.Parse(Stage.RewriteResponse(Json(response),receipt))!.AsObject();
        }
        internal JsonObject Begin(int rows,Action<JsonObject>? alter=null)
        {
            var q=Request("account_login");q["nativeBootstrap724Version"]=1;q["password"]="synthetic-password-only";
            var response=new JsonObject{["ok"]=true,["schoolId"]=School,["endpoint"]=Endpoint,["revision"]=9,["accountAuthenticated"]=true,["adminKeyVerified"]=true,["syncAuthorized"]=true,["scoped"]=false,["passwordOnlyLogin461Version"]=1,["managerCredential375Version"]=1,["managerCredential375"]=Credential,["user"]=Manager(),["pagedBootstrap"]=new JsonObject{["version"]=1,["revision"]=9,["metadata"]=Metadata(),["collections"]=new JsonArray(new JsonObject{["path"]=new JsonArray("users"),["count"]=1},new JsonObject{["path"]=new JsonArray("studentAttachments292"),["count"]=rows})}};
            alter?.Invoke(response);var output=Exchange(q,response,out var scope);LoginScope=scope;
            Token=output["nativeBootstrap724"]!["token"]!.GetValue<string>();Generation=output["nativeBootstrap724"]!["generation"]!.GetValue<string>();return output;
        }
        internal (JsonObject Request,JsonObject Response) MakePage(string collection,long after,params JsonObject[] rows)
        {
            var q=Request("admin_bootstrap_page");q["nativeBootstrap724Token"]=Token;q["expectedRevision"]=9;q["path"]=new JsonArray(collection);q["afterPosition"]=after;
            var records=new JsonArray();for(var i=0;i<rows.Length;i++){var json=Json(rows[i]);records.Add(new JsonObject{["position"]=after+1+i,["json"]=json,["sha256"]=Sha(Encoding.UTF8.GetBytes(json))});}
            var r=new JsonObject{["ok"]=true,["schoolId"]=School,["revision"]=9,["path"]=new JsonArray(collection),["nextPosition"]=after+rows.Length,["hasMore"]=false,["records"]=records};return(q,r);
        }
        internal JsonObject Page(string collection,long after,bool more,params JsonObject[] rows)
        {
            var (q,r)=MakePage(collection,after,rows);r["hasMore"]=more;var output=Exchange(q,r,out _);WireBytes+=output["nativeBootstrapPage724"]!["bytes"]!.GetValue<long>();return output;
        }
        internal JsonObject Complete()
        {
            var q=Request("admin_bootstrap_check");q["nativeBootstrap724Token"]=Token;q["expectedRevision"]=9;
            return Exchange(q,new JsonObject{["ok"]=true,["schoolId"]=School,["revision"]=9,["bootstrapComplete"]=true},out _);
        }
        internal string Candidate=>System.IO.Directory.GetFiles(Path.Combine(Directory,"bootstrap724"),"*.db3").Single();
        public void Dispose(){Stage.Dispose();Stage.CleanupCompletion724.GetAwaiter().GetResult();SqliteConnection.ClearAllPools();if(System.IO.Directory.Exists(Directory))System.IO.Directory.Delete(Directory,true);}
    }
    private static JsonObject Attachment(int index,int binaryBytes)
    {
        var data=new byte[binaryBytes];new Random(index+724).NextBytes(data);
        return new JsonObject{["id"]="attachment-"+index.ToString("D8",CultureInfo.InvariantCulture),["studentId"]="student-724",["name"]="original "+index,["data"]="data:application/octet-stream;base64,"+Convert.ToBase64String(data)};
    }
    private static JsonElement Oracle(string snapshot,string documents,string generation,string mode="remote")
    {
        var root=FindProjectRoot();var script=Path.Combine(root,"Tests","BootstrapStage724","signature-oracle.cjs");
        using var process=Process.Start(new ProcessStartInfo("node"){UseShellExecute=false,RedirectStandardOutput=true,RedirectStandardError=true,ArgumentList={script,snapshot,documents,generation,mode}})!;
        var output=process.StandardOutput.ReadToEnd();var error=process.StandardError.ReadToEnd();process.WaitForExit();if(process.ExitCode!=0)throw new Exception("Production JS baseline oracle failed: "+error);
        using var result=JsonDocument.Parse(output);return result.RootElement.Clone();
    }
    private static string FindProjectRoot()
    {
        foreach(var start in new[]{System.IO.Directory.GetCurrentDirectory(),AppContext.BaseDirectory})
            for(var directory=new DirectoryInfo(start);directory is not null;directory=directory.Parent)
                if(File.Exists(Path.Combine(directory.FullName,"Resources","Raw","admin-auto-sync.js")))return directory.FullName;
        throw new IOException("Cannot locate production signature sources.");
    }
    private static long CountSql(string path,string sql)
    {using var db=new SqliteConnection("Data Source="+path+";Pooling=False");db.Open();using var q=db.CreateCommand();q.CommandText=sql;return Convert.ToInt64(q.ExecuteScalar(),CultureInfo.InvariantCulture);}

    private static object Happy(string directory,bool large)
    {
        using var h=new Harness(directory);var rows=large?16384:129;var bodySize=large?48*1024:1024;var watch=Stopwatch.StartNew();long bodyBytes=0;
        var manifest=h.Begin(rows);Check(manifest["nativeBootstrap724"] is JsonObject,"only a validated native manifest starts a stage");
        var oldPath=Path.Combine(directory,"unrelated-original.db3");SchoolSqliteWorkspaceStore.Save(oldPath,Bytes(new JsonObject{["settings"]=new JsonObject{["schoolCode"]="SCH-OTHER724"},["untouched"]=true}),"SCH-OTHER724",false,"original");var oldHash=Sha(File.ReadAllBytes(oldPath));
        var user=h.MakePage("users",-1,Manager());var first=h.Exchange(user.Request,user.Response,out _);var retry=h.Exchange(user.Request,user.Response,out _);
        Check(Json(first)==Json(retry),"lost page response replays the same durable receipt without duplicate rows");
        Check(!first.ContainsKey("records")&&first["nativeBootstrapPage724"]!["bytes"]!.GetValue<long>()<8*1024*1024,"WebView receives only a bounded page receipt");
        for(var offset=0;offset<rows;offset+=20)
        {
            var count=Math.Min(20,rows-offset);var page=new JsonObject[count];
            for(var i=0;i<count;i++){page[i]=Attachment(offset+i,bodySize);bodyBytes+=Encoding.UTF8.GetByteCount(page[i]["data"]!.GetValue<string>());}
            h.Page("studentAttachments292",offset-1,offset+count<rows,page);
            if(large&&offset/20%100==0)Console.WriteLine(JsonSerializer.Serialize(new{phase="native-paged-download",rows=offset+count,bodyBytes}));
        }
        var done=h.Complete();var again=h.Complete();Check(Json(done)==Json(again),"lost final check response is idempotent within the native proof lease");
        Check(h.Proof.VerifiedManager495,"manager proof is completed only after every durable page and final revision check");
        var descriptor=done["nativeBootstrapComplete724"]!.AsObject();Check(!done.ContainsKey("database")&&descriptor["metadata"]!["users"]!.AsArray().Count==1,"completion exposes a typed account view without the downloaded database");
        Check(h.Progress==0,"final network check does not read all attachment bodies");
        var session=h.Stage.ResolveStageSession(h.Token,h.Generation,Epoch);Check(h.Progress>=bodyBytes,"worker projection reports actual verified body-byte progress");
        Check(session.SnapshotJson.LongLength<32L*1024*1024,"native worker projection remains inside its separate compact budget");
        var snapshot=Path.Combine(directory,"projected-remote.json");File.WriteAllBytes(snapshot,session.SnapshotJson);
        var oracle=Oracle(snapshot,SchoolSqliteWorkspaceStore.DocumentsDirectory(h.Candidate),h.Generation);var signature=oracle.GetProperty("signature").GetString()!;
        var overlay=Overlay();using var overlayDocument=JsonDocument.Parse(Bytes(overlay));
        var bad=Overlay();bad["settings"]!["offlineAccount"]!["userId"]="forged";
        using(var badDocument=JsonDocument.Parse(Bytes(bad)))Throws(()=>h.Stage.PrepareMount(h.Token,signature,badDocument.RootElement,School,Username,Installation,Epoch),"a forged actor cannot bind the downloaded base");
        var injected=Overlay();injected["_localSyncAck317"]=new JsonObject{["operations"]=new JsonArray()};
        using(var badDocument=JsonDocument.Parse(Bytes(injected)))Throws(()=>h.Stage.PrepareMount(h.Token,signature,badDocument.RootElement,School,Username,Installation,Epoch),"overlay cannot inject or clear any device Outbox");
        var mounted=h.Stage.PrepareMount(h.Token,signature,overlayDocument.RootElement,School,Username,Installation,Epoch);
        var repeated=h.Stage.PrepareMount(h.Token,signature,overlayDocument.RootElement,School,Username,Installation,Epoch);Check(repeated.SnapshotSha==mounted.SnapshotSha,"lost prepare result reuses the exact committed baseline");
        Throws(()=>h.Stage.ValidateStageSession(h.Token,h.Generation,Epoch),"baseline preparation revokes the worker media capability");
        Throws(()=>h.Stage.Publish(h.Token,oldPath,School,Username,Installation,Epoch),"publishing never replaces an existing school");
        Check(Sha(File.ReadAllBytes(oldPath))==oldHash,"the original workspace remains byte-for-byte unchanged");
        var target=Path.Combine(directory,Path.ChangeExtension(WorkspacePolicy.ManagerFile720(School,UserId),".db3"));h.Stage.Publish(h.Token,target,School,Username,Installation,Epoch);
        Check(File.Exists(target)&&!File.Exists(target+".bootstrap724.pending"),"documents precede the final SQLite rename and publication marker is cleared");
        Check(CountSql(target,"SELECT COUNT(*) FROM sqlite_schema WHERE type='table' AND name LIKE 'bootstrap_%'")==0,"temporary download tables do not enter the mounted workspace");
        Check(CountSql(target,"SELECT COUNT(*) FROM SyncOutbox")==0&&CountSql(target,"SELECT COUNT(*) FROM SyncAckOutbox317")==0,"first authenticated baseline fabricates no operation or server ACK");
        var cold=SchoolSqliteWorkspaceStore.TryReadForUi447(target,32L*1024*1024,true)!;Check(cold.Seed is not null&&cold.LazyBlobs723?.Count==rows,"cold startup recognizes the staged storage format and every original body");
        var data=JsonNode.Parse(cold.JsonBytes)!.AsObject();var baseline=data["_localSync302"]!["baseDatabase"]!;
        Check(baseline["studentAttachments292"]!.AsArray().Count==rows&&baseline["settings"]!["syncToken"]!.GetValue<string>()=="server-local-secret-must-not-copy","the baseline retains the exact server snapshot separately from device settings");
        Check(data["settings"]!["syncToken"] is null&&data["settings"]!["preserveUnknown724"] is not null&&data["settings"]!["syncV6"]!["legacyExtra724"]!.GetValue<bool>()&&data["v12"]!["tenant"]!["serverExtra724"]!.GetValue<bool>(),"binding deletes only old device credentials and preserves unrelated metadata");
        var coldSnapshot=Path.Combine(directory,"projected-cold.json");File.WriteAllBytes(coldSnapshot,cold.JsonBytes);
        var coldOracle=Oracle(coldSnapshot,SchoolSqliteWorkspaceStore.DocumentsDirectory(target),h.Generation,"cold");Check(coldOracle.GetProperty("coldBaselineVerified").GetBoolean(),"production JS verifies and packs/restores the first cold baseline without hydrating all media");
        var changedSettings=data["settings"]!.DeepClone();changedSettings["schoolName"]="Saved after first cold open";
        var request=new JsonObject{["version"]=1,["requestId"]="BOOTSTRAP724-FIRSTSAVE",["baseSha"]=cold.Seed!.receipt.sha,["schoolId"]=School,["isDemo"]=false,["changes"]=new JsonArray(new JsonObject{["kind"]="replace",["path"]=new JsonArray("settings"),["json"]=Json(changedSettings)})};
        SchoolSqliteWorkspaceStore.SaveParts403(target,Bytes(request),School,false,"first-save",value=>WorkspacePolicy.School(value)==School);
        var after=SchoolSqliteWorkspaceStore.TryReadForUi447(target,32L*1024*1024,true)!;var afterData=JsonNode.Parse(after.JsonBytes)!;
        Check(afterData["settings"]!["schoolName"]!.GetValue<string>()=="Saved after first cold open"&&afterData["_localSync302"]!["signature"]!.GetValue<string>()==signature&&Json(afterData["_localSync302"]!["baseDatabase"]!)==Json(baseline),"first local save preserves the original server base and its exact business signature");
        var firstMarker=afterData["studentAttachments292"]![0]!["data"]!;var firstSha=firstMarker["$schoolLazyBlob723"]!.GetValue<string>();
        Check(Sha(Encoding.UTF8.GetBytes(SchoolSqliteWorkspaceStore.ReadUiBlob723(target,School,false,after.LazyBlobs723!,firstSha)))==firstSha,"opening an attachment after download, publication and save returns its verified original bytes");
        if(large)Check(bodyBytes>1024L*1024*1024,"capacity fixture actually downloads more than one GiB of distinct media bodies");
        return new{rows,downloadedBodyBytes=bodyBytes,downloadedRowBytes=h.WireBytes,workerProjectedBytes=session.SnapshotJson.LongLength,coldProjectedBytes=cold.JsonBytes.LongLength,verifiedProjectionBytes=h.Progress,oraclePeakRssBytes=oracle.GetProperty("peakRssBytes").GetInt64(),coldOraclePeakRssBytes=coldOracle.GetProperty("peakRssBytes").GetInt64(),elapsedSeconds=watch.Elapsed.TotalSeconds};
    }
    private static void Rejections(string root)
    {
        var reclaimRoot=Path.Combine(root,"reclaim");var reclaimStage=Path.Combine(reclaimRoot,"bootstrap724");Directory.CreateDirectory(reclaimStage);
        var abandoned=Path.Combine(reclaimStage,Guid.NewGuid().ToString("N")+".db3");File.WriteAllText(abandoned,"synthetic interrupted candidate");Directory.CreateDirectory(abandoned+".documents");File.WriteAllText(Path.Combine(abandoned+".documents","synthetic.gz"),"orphan");
        var protectedPath=Path.Combine(reclaimStage,Guid.NewGuid().ToString("N")+".db3");File.WriteAllText(protectedPath,"synthetic publication source");File.WriteAllText(Path.Combine(reclaimRoot,"pending.db3.bootstrap724.pending"),JsonSerializer.Serialize(new{source=protectedPath}));
        var leased=Path.Combine(reclaimStage,Guid.NewGuid().ToString("N")+".db3");File.WriteAllText(leased,"synthetic active candidate");
        using(var lease=new FileStream(leased+".lease724",FileMode.CreateNew,FileAccess.ReadWrite,FileShare.None))
        using(var sweep=new NativeBootstrapStage724(reclaimRoot,32L*1024*1024))
        {
            sweep.CleanupCompletion724.GetAwaiter().GetResult();
            Check(!File.Exists(abandoned)&&!Directory.Exists(abandoned+".documents"),"background startup reclamation removes an unleased private GUID candidate after process death");
            Check(File.Exists(protectedPath),"reclamation preserves a candidate referenced by a pending publication marker");
            Check(File.Exists(leased),"reclamation cannot remove a candidate leased by another active process");
        }
        foreach(var (count,desktop,accept) in new[]{(600,true,true),(601,true,false),(201,false,false)})
        {
            using var test=new Harness(Path.Combine(root,$"row-limit-{count}"));
            test.Begin(count);test.Page("users",-1,false,Manager());
            var page=test.MakePage("studentAttachments292",-1,Enumerable.Range(0,count).Select(i=>Attachment(i,32)).ToArray());
            page.Request["nativePageVersion726"]=1;
            if(desktop)page.Request["desktopPageVersion747"]=1;
            if(accept)
            {
                var receipt=test.Exchange(page.Request,page.Response,out _);
                Check(receipt["nativeBootstrapPage724"]!["count"]!.GetValue<int>()==count,"negotiated desktop page is verified and written to SQLite");
                test.Complete();
            }
            else Throws(()=>test.Exchange(page.Request,page.Response,out _),$"a page of {count} exceeds the negotiated row cap");
        }
        using(var h=new Harness(Path.Combine(root,"bad-hash")))
        {h.Begin(1);h.Page("users",-1,false,Manager());var p=h.MakePage("studentAttachments292",-1,Attachment(0,64));p.Response["records"]![0]!["sha256"]=new string('0',64);Throws(()=>h.Exchange(p.Request,p.Response,out _),"a false wire checksum cannot earn a native page receipt");Check(!h.Proof.VerifiedManager495,"a checksum failure never establishes a manager mount proof");}
        using(var h=new Harness(Path.Combine(root,"duplicate-id")))
        {h.Begin(2);h.Page("users",-1,false,Manager());var row=Attachment(0,64);h.Page("studentAttachments292",-1,true,row);Throws(()=>h.Page("studentAttachments292",0,false,row.DeepClone().AsObject()),"duplicate row identity across pages is rejected by a durable unique index");}
        using(var h=new Harness(Path.Combine(root,"duplicate-manager")))
        {h.Begin(0,r=>r["pagedBootstrap"]!["collections"]![0]!["count"]=2);var other=Manager();other["id"]="another-id";Throws(()=>h.Page("users",-1,false,Manager(),other),"two accounts matching authenticated ID or username cannot become a full manager base");}
        using(var h=new Harness(Path.Combine(root,"journal")))
        {Throws(()=>h.Begin(0,r=>r["pagedBootstrap"]!["metadata"]!["_localSyncAck317"]=new JsonObject{["operations"]=new JsonArray()}),"server snapshot with a local ACK journal is refused before any mount");}
        using(var h=new Harness(Path.Combine(root,"cancel")))
        {h.Begin(0);var old=h.LoginScope;var oldToken=h.Token;var oldGeneration=h.Generation;h.Begin(0);h.Proof.CancelPending(old);h.Stage.Cancel(oldToken,oldGeneration,Epoch);h.Page("users",-1,false,Manager());h.Complete();Check(h.Proof.VerifiedManager495,"a late failure or cancel from an older attempt cannot revoke the newer download");h.Stage.Cancel(h.Token,h.Generation,Epoch);Throws(()=>h.Stage.ResolveStageSession(h.Token,h.Generation,Epoch),"explicit cancellation revokes the worker capability and removes only its candidate");}
        using(var h=new Harness(Path.Combine(root,"revision")))
        {h.Begin(0);var page=h.MakePage("users",-1,Manager());page.Response["revision"]=10;Throws(()=>h.Exchange(page.Request,page.Response,out _),"a changed server revision cannot be mixed into the candidate");}
        using(var h=new Harness(Path.Combine(root,"wrong-token")))
        {h.Begin(0);var page=h.MakePage("users",-1,Manager());page.Request["nativeBootstrap724Token"]=new string('0',64);Throws(()=>h.Exchange(page.Request,page.Response,out _),"a page cannot target another native staging token");}
        using(var h=new Harness(Path.Combine(root,"incomplete")))
        {h.Begin(1);h.Page("users",-1,false,Manager());Throws(()=>h.Complete(),"a final check before all expected rows cannot complete the stage");}
        using(var h=new Harness(Path.Combine(root,"document")))
        {h.Begin(0);h.Page("users",-1,false,Manager());h.Complete();h.Current=false;Throws(()=>h.Stage.ResolveStageSession(h.Token,h.Generation,Epoch),"document replacement revokes a completed but unpublished download");}
        using(var h=new Harness(Path.Combine(root,"budget")))
        {
            h.Begin(1);h.Page("users",-1,false,Manager());
            using(var db=new SqliteConnection("Data Source="+h.Candidate+";Pooling=False")){db.Open();using var q=db.CreateCommand();q.CommandText="UPDATE bootstrap_meta724 SET value='1' WHERE key='maximum'";q.ExecuteNonQuery();}
            Throws(()=>h.Page("studentAttachments292",-1,false,Attachment(0,64)),"native disk admission uses its own long cumulative budget before writing the next page");
            Check(CountSql(h.Candidate,"SELECT received FROM bootstrap_collections724 WHERE path='[\"studentAttachments292\"]'")==0,"budget rejection leaves the durable cursor and rows unchanged");
        }
        using(var h=new Harness(Path.Combine(root,"compact-budget"),512))
        {h.Begin(1);h.Page("users",-1,false,Manager());h.Page("studentAttachments292",-1,false,Attachment(0,64));h.Complete();Throws(()=>h.Stage.ResolveStageSession(h.Token,h.Generation,Epoch),"disk download does not bypass the independent compact UI budget");}
        Check(NativeBootstrapStage724.MaximumWireBytes724>=5L*1024*1024*1024*4/3+512L*1024*1024&&NativeBootstrapStage724.MaximumWireBytes724>int.MaxValue,"five-GiB admission is a separate 64-bit disk budget, not a mapped JSON span limit");
    }
    private static int Main(string[] args)
    {
        var root=Path.Combine(Path.GetTempPath(),"school-bootstrap724-"+Guid.NewGuid().ToString("N"));Directory.CreateDirectory(root);var watch=Stopwatch.StartNew();
        try
        {
            Rejections(root);var capacity=args.Contains("--records") ? RecordsHappy725(Path.Combine(root,"records725"),args.Contains("--large")) : Happy(Path.Combine(root,"happy"),args.Contains("--large"));
            Console.WriteLine(JsonSerializer.Serialize(new{ok=true,checks=Checks.Count,assertions=Checks,capacity,peakWorkingSetBytes=Process.GetCurrentProcess().PeakWorkingSet64,elapsedSeconds=watch.Elapsed.TotalSeconds,syntheticOnly=true,networkUsed=false,scope="Production native proof, page sink, SQLite publication, production JS business signature and cold baseline/save. Not an Android device or live-service download."}));return 0;
        }
        catch(Exception error){Console.Error.WriteLine(error);return 1;}
        finally{SqliteConnection.ClearAllPools();if(Directory.Exists(root))Directory.Delete(root,true);}
    }
}
