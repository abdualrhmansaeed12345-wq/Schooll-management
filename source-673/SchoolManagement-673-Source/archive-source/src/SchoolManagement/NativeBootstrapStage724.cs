using System;
using System.Collections.Concurrent;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using System.Text.RegularExpressions;
using System.Threading;
using System.Threading.Tasks;

namespace SchoolManagement.Mobile;

// One document-scoped, freshly authenticated manager download. Neither a
// browser flag nor a filesystem path can manufacture a verified page receipt.
internal sealed class NativeBootstrapStage724 : NativeLoginProof.IPagedStage724,IDisposable
{
    // Account for base64 and JSON overhead when staging five GiB of native school files.
    // The device still checks free space for each page before writing.
    internal const long MaximumWireBytes724=8L*1024*1024*1024;
    internal const string SnapshotBaseUrl724="https://school.local/__school_bootstrap724";
    internal const string BlobBaseUrl724="https://school.local/__school_bootstrap_blob724";
    internal const string PageBaseUrl725="https://school.local/__school_bootstrap_page725";
    internal const string SignaturesBaseUrl724="https://school.local/__school_bootstrap_signatures724";
    internal sealed record StageSession724(byte[] SnapshotJson,UiLazyBlobSession723 Blobs);
    internal sealed record PreparedMount724(JsonElement Metadata,string SnapshotSha,string SchoolId,string Username,string UserId);
    private readonly string _directory,_staging;
    private readonly long _maximumProjectedBytes;
    private readonly bool _projectRecords725;
    private readonly Action<string,long>? _preparationProgress724;
    private readonly Func<bool>? _stillCurrent724;
    private readonly object _gate=new();
    private readonly object _cleanupGate=new();
    private static readonly ConcurrentDictionary<string,byte> ActiveCandidates724=new(StringComparer.Ordinal);
    private static readonly ConcurrentDictionary<string,byte> Reclaiming724=new(StringComparer.Ordinal);
    private Task _cleanup724=Task.CompletedTask;
    internal Task CleanupCompletion724 { get { lock(_cleanupGate)return _cleanup724; } }
    private State? _state;
    private bool _disposed;
    private sealed class State
    {
        internal required object Owner;
        internal required string Token,Generation,Path,Endpoint,Epoch,School,Username,UserId,Installation,Device,Credential,SharedKey;
        internal long Revision,Bytes;
        internal bool Complete,Prepared,Sealed,Published;
        internal volatile bool Cancelled;
        internal long Expires=DateTime.UtcNow.AddMinutes(20).Ticks;
        internal FileStream? Lease;
        internal SchoolSqliteWorkspaceStore.BootstrapFinished724? Finished;
        internal StageSession724? Session;
    }
    private sealed record Receipt(State State,string Kind,string ResponseSha,SchoolSqliteWorkspaceStore.BootstrapPageReceipt724? Page=null);
    internal NativeBootstrapStage724(string appDataDirectory,long maximumProjectedBytes,Action<string,long>? preparationProgress724=null,Func<bool>? stillCurrent724=null,bool projectRecords725=false)
    {
        _directory=Path.GetFullPath(appDataDirectory);_staging=Path.Combine(_directory,"bootstrap724");
        if(maximumProjectedBytes<1||maximumProjectedBytes>512L*1024*1024)throw new ArgumentOutOfRangeException(nameof(maximumProjectedBytes));
        _maximumProjectedBytes=maximumProjectedBytes;_preparationProgress724=preparationProgress724;_stillCurrent724=stillCurrent724;_projectRecords725=projectRecords725;
        _cleanup724=QueueReclaim724(_directory,_staging);
    }
    private static string Text(JsonElement node,string key)=>WorkspacePolicy.Text(node,key);
    private static string Digest(string value)=>Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(value))).ToLowerInvariant();
    private static bool True(JsonElement node,string key)=>node.ValueKind==JsonValueKind.Object&&node.TryGetProperty(key,out var value)&&value.ValueKind==JsonValueKind.True;
    private static bool Same(string left,string right)=>string.Equals(left,right,StringComparison.OrdinalIgnoreCase);
    private static bool Manager(JsonElement user)
        =>user.ValueKind==JsonValueKind.Object&&WorkspacePolicy.Manager495(user)&&!True(user,"disabled")&&!True(user,"deleted")&&Text(user,"deletedAt").Length==0&&
          !(user.TryGetProperty("active",out var active)&&active.ValueKind==JsonValueKind.False)&&Text(user,"accountStatus").ToLowerInvariant() is not ("disabled" or "deleted");
    private void Current(State state)
    {
        if(_disposed||state.Cancelled||!ReferenceEquals(state,Volatile.Read(ref _state))||_stillCurrent724?.Invoke()==false||Interlocked.Read(ref state.Expires)<DateTime.UtcNow.Ticks)
            throw new OperationCanceledException("تغيرت صفحة الدخول أو انتهت مرحلة تنزيل المدرسة؛ بقيت المدرسة المحفوظة سليمة.");
    }
    private State Capture(string token,string generation,string epoch)
    {
        var state=Volatile.Read(ref _state)??throw new InvalidDataException("مرحلة تنزيل المدرسة غير موجودة.");Current(state);
        if(state.Token!=token||state.Generation!=generation||state.Epoch!=epoch)throw new InvalidDataException("اعتماد مرحلة التنزيل لا يخص هذه الصفحة والمدرسة.");
        return state;
    }
    private State? Owned(object owner)
    {
        var state=Volatile.Read(ref _state);
        if(state is null||!ReferenceEquals(state.Owner,owner))return null;
        Current(state);return state;
    }
    private void Request(State state,JsonElement request,string endpoint,string epoch)
    {
        Current(state);
        if(endpoint!=state.Endpoint||epoch!=state.Epoch||!Same(Text(request,"schoolId").Trim(),state.School)||!Same(Text(request,"username").Trim(),state.Username)||Text(request,"installationId")!=state.Installation||Text(request,"deviceId")!=state.Device||Text(request,"nativeBootstrap724Token")!=state.Token||!request.TryGetProperty("expectedRevision",out var revision)||!revision.TryGetInt64(out var value)||value!=state.Revision)
            throw new InvalidDataException("طلب صفحة التنزيل لا يطابق المدرسة والحساب والجهاز المعتمد.");
    }
    object? NativeLoginProof.IPagedStage724.Begin(string request,string response,string endpoint,string epoch,object owner)
    {
        using var qdoc=JsonDocument.Parse(request);var q=qdoc.RootElement;
        if(!q.TryGetProperty("nativeBootstrap724Version",out var opt)||opt.ValueKind!=JsonValueKind.Number||!opt.TryGetInt32(out var version)||version!=1)return null;
        using var rdoc=JsonDocument.Parse(response);var r=rdoc.RootElement;
        var school=Text(r,"schoolId").Trim().ToUpperInvariant();var username=Text(q,"username").Trim();var installation=Text(q,"installationId");
        var user=r.GetProperty("user");var userId=Text(user,"id");var credential=Text(r,"managerCredential375");
        if(!Uri.TryCreate(endpoint,UriKind.Absolute,out var uri)||uri.Scheme is not ("https" or "http")||!WorkspacePolicy.ValidSchool(school)||username.Length is <1 or >160||userId.Length is <1 or >180||installation.Length is <12 or >256||!Manager(user)||!Same(Text(user,"username").Trim(),username)||!True(r,"accountAuthenticated")||!True(r,"adminKeyVerified")||!True(r,"syncAuthorized")||!r.TryGetProperty("scoped",out var scoped)||scoped.ValueKind!=JsonValueKind.False||!Regex.IsMatch(credential,"^MG375-[a-f0-9]{64}$")||!r.TryGetProperty("passwordOnlyLogin461Version",out var passwordVersion)||!passwordVersion.TryGetInt32(out var pv)||pv!=1||!r.TryGetProperty("managerCredential375Version",out var grantVersion)||!grantVersion.TryGetInt32(out var gv)||gv!=1||True(r,"authorizationOnly")||True(r,"partial")||r.TryGetProperty("conflict",out var conflict)&&conflict.ValueKind is not (JsonValueKind.Null or JsonValueKind.False))
            throw new InvalidDataException("لم تصل مصادقة إدارة كاملة تسمح بتنزيل مستقل لهذه المدرسة.");
        if(r.TryGetProperty("endpoint",out var returnedEndpoint)&&returnedEndpoint.ValueKind!=JsonValueKind.Null&&returnedEndpoint.GetString()!=endpoint)throw new InvalidDataException("عنوان اعتماد التنزيل غير مطابق.");
        if(r.TryGetProperty("managerConnection375",out var grant)&&grant.ValueKind!=JsonValueKind.Null)
        {
            if(grant.ValueKind!=JsonValueKind.Object||Text(grant,"endpoint")!=endpoint||Text(grant,"schoolId")!=school||Text(grant,"userId")!=userId||!Same(Text(grant,"username"),username)||Text(grant,"installationId")!=installation||Text(grant,"credential")!=credential)
                throw new InvalidDataException("اعتماد المدير لا يخص هذا التنزيل والجهاز.");
        }
        var manifest=r.GetProperty("pagedBootstrap");var metadata=manifest.GetProperty("metadata");
        if(metadata.TryGetProperty("v12",out var extension)&&extension.ValueKind==JsonValueKind.Object&&True(extension,"scopedBootstrap"))throw new InvalidDataException("لا يمكن اعتماد بيانات قسم كنسخة إدارة كاملة.");
        var revision=r.GetProperty("revision").GetInt64();
        var typedKey=Text(q,"token").Trim();
        // The browser's verifiedSchoolKey425 decoration is not a server proof.
        // Only a typed key carried by this successful native request is eligible.
        if(typedKey.Length<10||typedKey.StartsWith("CHANGE",StringComparison.OrdinalIgnoreCase)||typedKey.StartsWith("MG375-",StringComparison.Ordinal))typedKey="";
        var state=new State{Owner=owner,Token=Convert.ToHexString(RandomNumberGenerator.GetBytes(32)).ToLowerInvariant(),Generation=Guid.NewGuid().ToString("N"),
            Path=Path.Combine(_staging,Guid.NewGuid().ToString("N")+".db3"),Endpoint=endpoint,Epoch=epoch,School=school,Username=username,UserId=userId,Installation=installation,Device=Text(q,"deviceId"),Credential=credential,SharedKey=typedKey,Revision=revision};
        lock(_gate)
        {
            if(_disposed||_stillCurrent724?.Invoke()==false)throw new OperationCanceledException();
            if(Volatile.Read(ref _state) is not null)throw new InvalidDataException("توجد مرحلة تنزيل أحدث قيد الاستخدام.");
            Directory.CreateDirectory(_staging);
            if(!OperatingSystem.IsWindows())File.SetUnixFileMode(_staging,UnixFileMode.UserRead|UnixFileMode.UserWrite|UnixFileMode.UserExecute);
            try
            {
                ActiveCandidates724.TryAdd(state.Path,0);
                state.Lease=new FileStream(state.Path+".lease724",FileMode.CreateNew,FileAccess.ReadWrite,FileShare.None);
                SchoolSqliteWorkspaceStore.BeginBootstrap724(state.Path,manifest,school,username,userId,MaximumWireBytes724);
                if(!OperatingSystem.IsWindows())File.SetUnixFileMode(state.Path,UnixFileMode.UserRead|UnixFileMode.UserWrite);
                Volatile.Write(ref _state,state);Current(state);return new Receipt(state,"manifest",Digest(response));
            }
            catch{state.Cancelled=true;Interlocked.CompareExchange(ref _state,null,state);QueueCleanup(state);throw;}
        }
    }
    object? NativeLoginProof.IPagedStage724.Page(string request,string response,string endpoint,string epoch,object owner)
    {
        lock(_gate)
        {
            var state=Owned(owner);if(state is null)return null;
            using var qdoc=JsonDocument.Parse(request);using var rdoc=JsonDocument.Parse(response);Request(state,qdoc.RootElement,endpoint,epoch);
            if(state.Complete)throw new InvalidDataException("لا تقبل المرحلة المكتملة صفحة إضافية.");
            var digest=Digest(response);var page=SchoolSqliteWorkspaceStore.AppendBootstrapPage724(state.Path,qdoc.RootElement,rdoc.RootElement,digest,MaximumWireBytes724,Manager);
            Current(state);if(page.TotalBytes>state.Bytes){state.Bytes=page.TotalBytes;Interlocked.Exchange(ref state.Expires,DateTime.UtcNow.AddMinutes(20).Ticks);}
            return new Receipt(state,"page",digest,page);
        }
    }
    object? NativeLoginProof.IPagedStage724.Complete(string request,string response,string endpoint,string epoch,object owner)
    {
        lock(_gate)
        {
            var state=Owned(owner);if(state is null)return null;
            using var qdoc=JsonDocument.Parse(request);Request(state,qdoc.RootElement,endpoint,epoch);
            if(!state.Complete)
            {
                // Compact parts and metadata only. Reading all document bodies
                // belongs to the worker endpoint, outside the HTTP reply timer.
                state.Finished=SchoolSqliteWorkspaceStore.CompleteBootstrap724(state.Path,Manager);Current(state);state.Complete=true;Interlocked.Exchange(ref state.Expires,DateTime.UtcNow.AddMinutes(30).Ticks);
            }
            return new Receipt(state,"complete",Digest(response));
        }
    }
    internal string RewriteResponse(string response,object? opaqueReceipt)
    {
        if(opaqueReceipt is null)return response;
        lock(_gate)
        {
            if(opaqueReceipt is not Receipt receipt||receipt.ResponseSha!=Digest(response))throw new InvalidDataException("إيصال التنزيل الأصلي لا يطابق الرد.");
            var state=receipt.State;Current(state);var root=JsonNode.Parse(response)!.AsObject();
            if(receipt.Kind=="manifest")root["nativeBootstrap724"]=new JsonObject{["version"]=1,["token"]=state.Token,["generation"]=state.Generation};
            else if(receipt.Kind=="page")
            {
                var page=receipt.Page!;root.Remove("records");root["nativeBootstrapPage724"]=new JsonObject{["version"]=1,["token"]=state.Token,["afterPosition"]=page.AfterPosition,["count"]=page.Count,["received"]=page.Received,["bytes"]=page.Bytes};
            }
            else if(receipt.Kind=="complete")
            {
                if(!state.Complete||state.Finished is null)throw new InvalidDataException("لم يكتمل إيصال تنزيل المدرسة.");
                root["nativeBootstrapComplete724"]=new JsonObject{["version"]=1,["token"]=state.Token,["generation"]=state.Generation,["schoolId"]=state.School,["revision"]=state.Revision,["username"]=state.Username,["userId"]=state.UserId,["installationId"]=state.Installation,
                    ["records725"]=_projectRecords725,["canonical725"]=_projectRecords725,["pageUrl"]=_projectRecords725?PageBaseUrl725+"?token="+Uri.EscapeDataString(state.Token):null,["metadata"]=JsonNode.Parse(state.Finished.Metadata.GetRawText()),["snapshotUrl"]=SnapshotBaseUrl724+"?token="+state.Token+"&generation="+state.Generation,["blobUrl"]=BlobBaseUrl724+"?token="+state.Token,["signatureUrl"]=SignaturesBaseUrl724+"?token="+Uri.EscapeDataString(state.Token)};
            }
            else throw new InvalidDataException("نوع إيصال التنزيل غير معروف.");
            return root.ToJsonString();
        }
    }
    internal StageSession724 ResolveStageSession(string token,string generation,string epoch)
    {
        lock(_gate)
        {
            var state=Capture(token,generation,epoch);
            if(!state.Complete||state.Prepared||state.Published)throw new InvalidDataException("مرحلة التنزيل غير جاهزة لحساب أساس المزامنة.");
            if(state.Session is not null)return state.Session;
            var read=SchoolSqliteWorkspaceStore.TryReadForUi447(state.Path,_maximumProjectedBytes,true,bytes=>
            {
                Current(state);Interlocked.Exchange(ref state.Expires,DateTime.UtcNow.AddMinutes(30).Ticks);_preparationProgress724?.Invoke(state.Token,bytes);
            },projectArrays725:_projectRecords725)??throw new InvalidDataException("تعذر قراءة المدرسة التي اكتمل تنزيلها.");
            Current(state);
            if(read.Seed is null||read.Seed.receipt.sha!=state.Finished!.SnapshotSha||read.Seed.receipt.schoolId!=state.School||read.Seed.receipt.isDemo)throw new InvalidDataException("تغيرت نسخة التنزيل قبل حساب أساسها.");
            var blobs=new UiLazyBlobSession723();blobs.Prepare(state.Generation,state.Path,read,bytes=>
            {
                Current(state);Interlocked.Exchange(ref state.Expires,DateTime.UtcNow.AddMinutes(30).Ticks);_preparationProgress724?.Invoke(state.Token,bytes);
            });
            state.Session=new StageSession724(read.JsonBytes,blobs);return state.Session;
        }
    }
    internal void ValidateStageSession(string token,string generation,string epoch)
    {
        var state=Capture(token,generation,epoch);if(!state.Complete||state.Prepared||state.Published)throw new InvalidDataException("انتهت صلاحية قراءة مرحلة التنزيل.");
    }
    private State MountState(string token,string school,string username,string installation,string epoch)
    {
        var state=Volatile.Read(ref _state)??throw new InvalidDataException("مرحلة تنزيل المدرسة غير موجودة.");Current(state);
        if(state.Token!=token||state.Epoch!=epoch||state.School!=school||!Same(state.Username,username)||state.Installation!=installation||!state.Complete)throw new InvalidDataException("طلب فتح المدرسة لا يطابق مرحلة التنزيل المعتمدة.");
        return state;
    }
    private static void Signature(string value)
    {
        if(string.IsNullOrEmpty(value)||!Regex.IsMatch(value,"^\\d{1,10}:\\d{1,10}:\\d{1,10}$",RegexOptions.CultureInvariant))throw new InvalidDataException("بصمة أساس التنزيل غير صالحة.");
        var fields=value.Split(':');if(!long.TryParse(fields[0],NumberStyles.None,CultureInfo.InvariantCulture,out var length)||length<1||!uint.TryParse(fields[1],NumberStyles.None,CultureInfo.InvariantCulture,out _)||!uint.TryParse(fields[2],NumberStyles.None,CultureInfo.InvariantCulture,out _))throw new InvalidDataException("بصمة أساس التنزيل خارج نطاقها الصحيح.");
    }
    internal PreparedMount724 PrepareMount(string token,string signature,JsonElement overlay,string school,string username,string installation,string epoch)
    {
        lock(_gate)
        {
            var state=MountState(token,school,username,installation,epoch);Signature(signature);
            if(state.Session is null)throw new InvalidDataException("لم تُقرأ نسخة التنزيل المتحققة لحساب أساس المزامنة.");
            if(state.Sealed||state.Published)throw new InvalidDataException("نُشرت مرحلة التنزيل بالفعل.");
            state.Finished=SchoolSqliteWorkspaceStore.PrepareBootstrapMount724(state.Path,signature,overlay,state.Endpoint,state.School,state.Username,state.UserId,state.Installation,state.Credential,state.SharedKey,state.Revision);
            Current(state);state.Prepared=true;state.Session.Blobs.Clear();return Prepared(state);
        }
    }
    private static PreparedMount724 Prepared(State state)=>new(state.Finished!.Metadata,state.Finished.SnapshotSha,state.School,state.Username,state.UserId);
    internal PreparedMount724 Publish(string token,string targetDatabasePath,string school,string username,string installation,string epoch)
    {
        lock(_gate)
        {
            var state=MountState(token,school,username,installation,epoch);
            if(!state.Prepared||state.Published)throw new InvalidDataException("لم يعتمد ربط المدرسة قبل نشرها.");
            var target=Path.GetFullPath(targetDatabasePath);
            if(Path.GetDirectoryName(target)!=_directory||!string.Equals(Path.GetExtension(target),".db3",StringComparison.OrdinalIgnoreCase)||target==state.Path)throw new InvalidDataException("مسار نشر المدرسة غير مسموح.");
            RecoverPublication(target);
            var documents=target+".documents";var marker=target+".bootstrap724.pending";
            if(File.Exists(target)||File.Exists(Path.ChangeExtension(target,".json"))||Directory.Exists(documents)||File.Exists(marker))throw new IOException("ظهرت مساحة محفوظة لهذه المدرسة؛ لم تُستبدل بياناتها أو عملياتها.");
            Current(state);state.Session?.Blobs.Clear();
            if(!state.Sealed){SchoolSqliteWorkspaceStore.SealBootstrap724(state.Path);state.Sealed=true;}
            var proof=JsonSerializer.SerializeToUtf8Bytes(new{version=1,source=state.Path,school=state.School,sha=state.Finished!.SnapshotSha,token=state.Token});
            using(var output=new FileStream(marker,FileMode.CreateNew,FileAccess.Write,FileShare.None,4096,FileOptions.WriteThrough)){output.Write(proof);output.Flush(true);}
            var moved=false;
            try
            {
                Current(state);
                if(Directory.Exists(state.Path+".documents")){Directory.Move(state.Path+".documents",documents);moved=true;}
                Current(state);File.Move(state.Path,target,false);state.Published=true;
                File.Delete(marker);state.Lease?.Dispose();state.Lease=null;File.Delete(state.Path+".lease724");ActiveCandidates724.TryRemove(state.Path,out _);return Prepared(state);
            }
            catch
            {
                // The final database rename is the publication point. Before
                // it, restore only this candidate's directory; never touch an
                // independently created target database or its documents.
                if(!state.Published&&!File.Exists(target))
                {
                    if(moved&&Directory.Exists(documents)&&!Directory.Exists(state.Path+".documents"))Directory.Move(documents,state.Path+".documents");
                    File.Delete(marker);
                }
                throw;
            }
        }
    }
    private void RecoverPublication(string target)
    {
        var marker=target+".bootstrap724.pending";if(!File.Exists(marker))return;
        if(new FileInfo(marker).Length>8192)throw new InvalidDataException("إيصال نشر سابق غير صالح؛ لم تُحذف بياناته.");
        using var document=JsonDocument.Parse(File.ReadAllBytes(marker));var root=document.RootElement;
        var source=Path.GetFullPath(Text(root,"source"));var school=Text(root,"school");var sha=Text(root,"sha");
        if(!root.TryGetProperty("version",out var version)||version.GetInt32()!=1||Path.GetDirectoryName(source)!=_staging||!Regex.IsMatch(Path.GetFileName(source),"^[a-f0-9]{32}\\.db3$")||!WorkspacePolicy.ValidSchool(school)||!Regex.IsMatch(sha,"^[a-f0-9]{64}$")||!Regex.IsMatch(Text(root,"token"),"^[a-f0-9]{64}$"))throw new InvalidDataException("لم يمكن إسناد نشر سابق إلى مرحلة خاصة معروفة.");
        if(File.Exists(target))
        {
            var selected=SchoolSqliteWorkspaceStore.ReadBootstrapPublication724(target);
            if(selected.School!=school||selected.SnapshotSha!=sha)throw new InvalidDataException("تعارض إيصال نشر سابق مع مساحة قائمة؛ احتُفظ بالبيانات.");
            File.Delete(marker);return;
        }
        if(!File.Exists(source))throw new InvalidDataException("فُقد أصل مرحلة نشر سابقة؛ لم تُحذف مرفقاتها.");
        var prior=SchoolSqliteWorkspaceStore.ReadBootstrapPublication724(source);
        if(prior.School!=school||prior.SnapshotSha!=sha)throw new InvalidDataException("تعذر التحقق من أصل مرحلة النشر السابقة.");
        var documents=target+".documents";
        if(Directory.Exists(documents))
        {
            if(Directory.Exists(source+".documents"))throw new IOException("يوجد تعارض بين مرفقات مرحلة نشر سابقة.");
            Directory.Move(documents,source+".documents");
        }
        File.Delete(marker);
    }
    internal void Cancel(string token,string generation,string epoch)
    {
        var state=Volatile.Read(ref _state);if(state is null||state.Token!=token||state.Generation!=generation||state.Epoch!=epoch)return;
        CancelState(state);
    }
    void NativeLoginProof.IPagedStage724.Cancel(object owner)
    {
        var state=Volatile.Read(ref _state);if(state is not null&&ReferenceEquals(state.Owner,owner))CancelState(state);
    }
    void NativeLoginProof.IPagedStage724.Reset()=>Reset();
    internal void Reset()
    {
        var state=Volatile.Read(ref _state);if(state is not null)CancelState(state);
    }
    private void CancelState(State state)
    {
        state.Cancelled=true;Interlocked.CompareExchange(ref _state,null,state);state.Session?.Blobs.Clear();
        QueueCleanup(state);
    }
    private void QueueCleanup(State state)
    {
        var task=Task.Run(()=>
        {
            lock(_gate)
            {
                try
                {
                    state.Lease?.Dispose();state.Lease=null;
                    if(!state.Published)
                    {
                        var protectedPaths=PublicationSources724(_directory,_staging);
                        if(protectedPaths is null||protectedPaths.Contains(state.Path))return;
                        DeletePrivateCandidate724(state.Path);
                    }
                    else File.Delete(state.Path+".lease724");
                }
                catch(Exception error)when(error is IOException or UnauthorizedAccessException or JsonException)
                {System.Diagnostics.Trace.WriteLine("Private bootstrap cleanup deferred: "+error.GetType().Name);}
                finally{ActiveCandidates724.TryRemove(state.Path,out _);}
            }
        });
        lock(_cleanupGate)_cleanup724=Task.WhenAll(_cleanup724,task);
    }
    private static void DeletePrivateCandidate724(string path)
    {
        foreach(var suffix in new[]{"","-wal","-shm"})if(File.Exists(path+suffix))File.Delete(path+suffix);
        if(Directory.Exists(path+".documents"))Directory.Delete(path+".documents",true);
        File.Delete(path+".lease724");
    }
    private static HashSet<string>? PublicationSources724(string directory,string staging)
    {
        var sources=new HashSet<string>(StringComparer.Ordinal);
        if(!Directory.Exists(directory))return sources;
        foreach(var marker in Directory.EnumerateFiles(directory,"*.bootstrap724.pending"))
        {
            if(new FileInfo(marker).Length>8192)return null;
            using var document=JsonDocument.Parse(File.ReadAllBytes(marker));var source=Text(document.RootElement,"source");
            if(source.Length==0)return null;source=Path.GetFullPath(source);
            if(Path.GetDirectoryName(source)!=staging||!Regex.IsMatch(Path.GetFileName(source),"^[a-f0-9]{32}\\.db3$"))return null;
            sources.Add(source);
        }
        return sources;
    }
    private static Task QueueReclaim724(string directory,string staging)
    {
        if(!Reclaiming724.TryAdd(staging,0))return Task.CompletedTask;
        return Task.Run(()=>
        {
            try
            {
                if(!Directory.Exists(staging))return;
                var protectedPaths=PublicationSources724(directory,staging);if(protectedPaths is null)return;
                var paths=Directory.EnumerateFiles(staging,"*.db3").Concat(Directory.EnumerateFiles(staging,"*.db3.lease724").Select(path=>path[..^9])).Distinct(StringComparer.Ordinal);
                foreach(var path in paths)
                {
                    if(!Regex.IsMatch(Path.GetFileName(path),"^[a-f0-9]{32}\\.db3$")||ActiveCandidates724.ContainsKey(path)||protectedPaths.Contains(path))continue;
                    FileStream lease;
                    try{lease=new FileStream(path+".lease724",FileMode.OpenOrCreate,FileAccess.ReadWrite,FileShare.None);}
                    catch(IOException){continue;} // Another process still owns this candidate.
                    using(lease)
                    {
                        if(ActiveCandidates724.ContainsKey(path))continue;
                        foreach(var suffix in new[]{"","-wal","-shm"})if(File.Exists(path+suffix))File.Delete(path+suffix);
                        if(Directory.Exists(path+".documents"))Directory.Delete(path+".documents",true);
                    }
                    File.Delete(path+".lease724");
                }
            }
            catch(Exception error)when(error is IOException or UnauthorizedAccessException or JsonException)
            {System.Diagnostics.Trace.WriteLine("Abandoned bootstrap reclamation deferred: "+error.GetType().Name);}
            finally{Reclaiming724.TryRemove(staging,out _);}
        });
    }
    public void Dispose()
    {
        _disposed=true;Reset();
    }
}
