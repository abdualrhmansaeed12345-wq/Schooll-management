using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Threading;
using Microsoft.Data.Sqlite;

namespace SchoolManagement.Mobile;

// A page can read only content-addressed values that were actually projected
// from its verified workspace. A generation change revokes the whole capability.
internal sealed class UiLazyBlobSession723
{
    internal const string BaseUrl = "https://school.local/__school_blob723";
    internal const string PageBaseUrl725 = "https://school.local/__school_page725";
    private const int HashCacheEntries723 = 4096;
    internal sealed record TextProofItem724(string sha,long bytes,string signature,long[] fingerprint);
    internal sealed record TextProofBatchResult724(int version,string generation,int after,int next,int total,bool complete,IReadOnlyList<TextProofItem724> items);
    private sealed record State(string Generation,string Path,string School,bool Demo,IReadOnlyDictionary<string,long> Blobs,TextProofItem724[] TextProofs,IReadOnlyDictionary<string,SchoolSqliteWorkspaceStore.UiArrayPage725> Pages725,IDisposable? Lease725,Action<long>? Progress725)
    {
        // Only fixed-size digests are retained. The exact compact UTF-8 bytes
        // bind every marker SHA and every metadata value, order and spelling.
        internal readonly Dictionary<string,string> Hashes = new(StringComparer.Ordinal);
        internal readonly Queue<string> HashOrder = new();
        internal readonly object CanonicalGate725 = new();
        internal CanonicalCache725? Canonical725;
    }
    private State? _state;
    private readonly TimeSpan _idle769;
    internal UiLazyBlobSession723() : this(OperatingSystem.IsAndroid()
        ? TimeSpan.FromSeconds(45) : Timeout.InfiniteTimeSpan) { }
    internal UiLazyBlobSession723(TimeSpan idle) => _idle769=idle;
    internal static void SweepInterruptedIndexes769() => CanonicalDirectory725.Sweep();
    internal bool Active => Volatile.Read(ref _state) is { } state && (state.Blobs.Count > 0 || state.Pages725.Count > 0);
    internal bool HasPages725 => Volatile.Read(ref _state) is { Pages725.Count: > 0 };
    internal void Clear() => DisposeState725(Interlocked.Exchange(ref _state,null));
    private static void DisposeState725(State? state)
    {
        if(state is null)return;
        lock(state.CanonicalGate725)
        {
            try { state.Canonical725?.Dispose(); state.Canonical725=null; }
            finally { state.Lease725?.Dispose(); }
        }
    }
    internal void Prepare(string generation,string path,SchoolSqliteWorkspaceStore.UiRead447 read,Action<long>? progress725=null)
    {
        if(!Guid.TryParseExact(generation,"N",out _)||read.Seed is null||read.LazyBlobs723 is null)
            throw new InvalidDataException("تعذر ربط مرفقات الصفحة بمساحة موثقة.");
        // Reclaim interrupted generations even when the next workspace is
        // small enough that it never needs to create a canonical cache.
        CanonicalDirectory725.Sweep();
        var proofs=new List<TextProofItem724>();
        if(read.LazyTextProofs724 is not null)
        {
            if(read.LazyTextProofs724.Count>SchoolSqliteWorkspaceStore.MaximumLazyTextProofs724)throw new InvalidDataException("تجاوز وصف بصمات المرفقات حدّه الآمن.");
            foreach(var item in read.LazyTextProofs724.OrderBy(item=>item.Key,StringComparer.Ordinal))
            {
                var proof=item.Value;
                if(!read.LazyBlobs723.TryGetValue(item.Key,out var bytes)||proof.Bytes!=bytes||proof.Units<0||proof.Units>bytes)
                    throw new InvalidDataException("بصمة نص المرفق لا تطابق مرجعه المتحقق.");
                var culture=System.Globalization.CultureInfo.InvariantCulture;
                var signature="@binary:"+proof.Units.ToString(culture)+":"+proof.Fnv.ToString(culture)+":"+proof.Djb.ToString(culture);
                proofs.Add(new(item.Key,bytes,signature,new[]{proof.Units,(long)proof.Fnv,(long)proof.Fingerprint}));
            }
        }
        var state=new State(generation,System.IO.Path.GetFullPath(path),read.Seed.receipt.schoolId,read.Seed.receipt.isDemo,
            new Dictionary<string,long>(read.LazyBlobs723,StringComparer.Ordinal),proofs.ToArray(),
            read.LazyArrays725 is null ? new Dictionary<string,SchoolSqliteWorkspaceStore.UiArrayPage725>(StringComparer.Ordinal) :
                new Dictionary<string,SchoolSqliteWorkspaceStore.UiArrayPage725>(read.LazyArrays725,StringComparer.Ordinal),
            read.LazyArrays725 is { Count: > 0 } ? SchoolSqliteWorkspaceStore.RetainUiPages725(path,read.LazyArrays725.Keys,read.LazyBlobs723.Keys) : null,progress725);
        DisposeState725(Interlocked.Exchange(ref _state,state));
    }
    private State Capture(string generation)
    {
        var state=Volatile.Read(ref _state);
        if(state is null||state.Generation!=generation)throw new InvalidDataException("انتهت جلسة قراءة المرفقات؛ أعد فتح مساحة المدرسة.");
        return state;
    }
    private void CheckCurrent(State state)
    {
        if(!ReferenceEquals(state,Volatile.Read(ref _state)))throw new InvalidDataException("تغيّرت مساحة المدرسة أثناء قراءة المرفق.");
    }
    // Capture the state identity before an asynchronous native dispatch. A new
    // Prepare revokes this guard even if a caller reuses a generation string.
    internal Func<bool> CaptureCurrent730(string generation)
    {
        var state=Capture(generation);
        return ()=>ReferenceEquals(state,Volatile.Read(ref _state));
    }
    internal string Read(string generation,string sha)
    {
        var state=Capture(generation);
        var text=SchoolSqliteWorkspaceStore.ReadUiBlob723(state.Path,state.School,state.Demo,state.Blobs,sha);
        CheckCurrent(state);return text;
    }
    internal string ReadPage725(string generation,string sha)
    {
        var state=Capture(generation);
        var text=SchoolSqliteWorkspaceStore.ReadUiArrayPage725(state.Path,state.School,state.Demo,state.Pages725,state.Blobs,sha);
        CheckCurrent(state);state.Progress725?.Invoke(state.Pages725[sha].Bytes);CheckCurrent(state);return text;
    }

    private const int CanonicalRequestBytes725=64*1024;
    private const int CanonicalCommandBytes725=32*1024*1024;
    private const int CanonicalResponseBytes725=16*1024*1024;
    private const int CanonicalViews725=64;
    private const long CanonicalDirtyBytes725=4L*CanonicalCommandBytes725;
    private static readonly UTF8Encoding CanonicalUtf8725=new(false,true);

    // FileShare.None is the live-process authority, not a PID or timestamp.
    // A fixed ownership receipt and a narrow file allowlist distinguish this
    // disposable spool from other temporary data. No cleanup follows links.
    private sealed class CanonicalDirectory725 : IDisposable
    {
        private const string Prefix="school-canonical725-";
        private const string OwnerFile="owner725.json";
        private const string LeaseFile="live725.lease";
        private const string Owner="com.alhumairi.schoolmanagement/canonical725";
        private static readonly object Gate=new();
        private static readonly HashSet<string> Active=new(OperatingSystem.IsWindows()?StringComparer.OrdinalIgnoreCase:StringComparer.Ordinal);
        private readonly FileStream _lease;
        private readonly string _token;
        private bool _disposed;
        internal string Path { get; }
        private static bool Hex(string text)=>text.Length==64&&text.All(c=>c is >= '0' and <= '9' or >= 'a' and <= 'f');
        private static bool Plain(string path,bool directory)
        {
            var attributes=File.GetAttributes(path);
            return (attributes&FileAttributes.ReparsePoint)==0&&((attributes&FileAttributes.Directory)!=0)==directory;
        }
        private static bool Contention(IOException error)=>OperatingSystem.IsWindows()
            ? error.HResult is unchecked((int)0x80070020) or unchecked((int)0x80070021)
            : error.HResult is 11 or 35;
        private static bool Exclusive(string path)
        {
            // Unix runtimes can ignore unsupported flock operations. Verify
            // the exclusive lease with a second independent open before any
            // cleanup; an unverified lock is never evidence of a dead owner.
            try { using var probe=new FileStream(path,FileMode.Open,FileAccess.ReadWrite,FileShare.None,1);return false; }
            catch(IOException error)when(Contention(error)){return true;}
        }
        internal CanonicalDirectory725()
        {
            _token=Convert.ToHexString(RandomNumberGenerator.GetBytes(32)).ToLowerInvariant();
            Path=System.IO.Path.Combine(System.IO.Path.GetTempPath(),Prefix+_token);
            lock(Gate)
            {
                if(Directory.Exists(Path)||File.Exists(Path))throw new IOException("تعذر تخصيص مجلد ترتيب السجلات.");
                if(OperatingSystem.IsWindows())Directory.CreateDirectory(Path);
                else Directory.CreateDirectory(Path,UnixFileMode.UserRead|UnixFileMode.UserWrite|UnixFileMode.UserExecute);
                var leasePath=System.IO.Path.Combine(Path,LeaseFile);
                FileStream? lease=null;
                try
                {
                    lease=new FileStream(leasePath,FileMode.CreateNew,FileAccess.ReadWrite,FileShare.None,1);
                    if(!Exclusive(leasePath))throw new IOException("تعذر تأمين ملكية ملفات ترتيب السجلات المؤقتة.");
                    var receipt=JsonSerializer.SerializeToUtf8Bytes(new{version=1,owner=Owner,token=_token,kind="ephemeral-canonical-rows"});
                    using(var marker=new FileStream(System.IO.Path.Combine(Path,OwnerFile),FileMode.CreateNew,FileAccess.Write,FileShare.None))
                    {marker.Write(receipt);marker.Flush(true);}
                    _lease=lease;Active.Add(Path);
                }
                catch
                {
                    lease?.Dispose();
                    // This directory was just created by this constructor;
                    // still refuse an injected/linked/unrecognized entry.
                    var entries=Entries(Path);
                    if(entries is not null){foreach(var file in entries)File.Delete(file);Directory.Delete(Path,false);}
                    throw;
                }
            }
        }
        private static List<string>? Entries(string path)
        {
            if(!Plain(path,true))return null;
            var entries=new List<string>();
            foreach(var file in Directory.EnumerateFileSystemEntries(path))
            {
                if(entries.Count>=10||!Plain(file,false))return null;
                var name=System.IO.Path.GetFileName(file);
                if(name is not (OwnerFile or LeaseFile or "rows.db3" or "rows.db3-journal" or "rows.db3-wal" or "rows.db3-shm")&&
                    !(name.EndsWith(".upload",StringComparison.Ordinal)&&Hex(name[..^7])))return null;
                entries.Add(file);
            }
            return entries;
        }
        private static bool Owned(string path,string token)
        {
            var marker=System.IO.Path.Combine(path,OwnerFile);
            if(!File.Exists(marker)||!Plain(marker,false)||new FileInfo(marker).Length>1024)return false;
            using var document=JsonDocument.Parse(File.ReadAllBytes(marker));var value=document.RootElement;
            if(value.ValueKind!=JsonValueKind.Object||value.GetPropertyCount()!=4)return false;
            var names=new HashSet<string>(StringComparer.Ordinal);
            foreach(var property in value.EnumerateObject())if(!names.Add(property.Name))return false;
            return value.TryGetProperty("version",out var version)&&version.ValueKind==JsonValueKind.Number&&version.TryGetInt32(out var number)&&number==1&&
                value.TryGetProperty("owner",out var owner)&&owner.ValueKind==JsonValueKind.String&&owner.GetString()==Owner&&
                value.TryGetProperty("token",out var identity)&&identity.ValueKind==JsonValueKind.String&&identity.GetString()==token&&
                value.TryGetProperty("kind",out var kind)&&kind.ValueKind==JsonValueKind.String&&kind.GetString()=="ephemeral-canonical-rows";
        }
        private static void RemovePayload(string path,List<string> entries)
        {
            foreach(var file in entries)
            {
                var name=System.IO.Path.GetFileName(file);if(name is OwnerFile or LeaseFile)continue;
                if(!Plain(file,false))throw new IOException("تغير مسار ملف مؤقت أثناء تنظيفه.");
                File.Delete(file);
            }
            // Keep ownership until all large payload files are gone, so an
            // interrupted cleanup remains reclaimable on the next Prepare.
            File.Delete(System.IO.Path.Combine(path,OwnerFile));
        }
        internal static void Sweep()
        {
            lock(Gate)
            {
                try
                {
                    var temporary=System.IO.Path.GetTempPath();if(!Directory.Exists(temporary)||!Plain(temporary,true))return;
                    foreach(var path in Directory.EnumerateDirectories(temporary,Prefix+"*",SearchOption.TopDirectoryOnly))
                    {
                        var name=System.IO.Path.GetFileName(path);var token=name[Prefix.Length..];
                        if(!Hex(token)||Active.Contains(path)||!Plain(path,true))continue;
                        try
                        {
                            var leasePath=System.IO.Path.Combine(path,LeaseFile);
                            if(!File.Exists(leasePath)||!Plain(leasePath,false)||!Owned(path,token))continue;
                            using(var lease=new FileStream(leasePath,FileMode.Open,FileAccess.ReadWrite,FileShare.None,1))
                            {
                                if(Active.Contains(path)||!Exclusive(leasePath)||!Owned(path,token))continue;
                                var entries=Entries(path);if(entries is null)continue;
                                RemovePayload(path,entries);
                            }
                            File.Delete(leasePath);Directory.Delete(path,false);
                        }
                        catch(IOException error)when(Contention(error)){continue;} // A live process or another sweeper owns the lease.
                        catch(Exception error)when(error is IOException or UnauthorizedAccessException or JsonException or InvalidOperationException)
                        {System.Diagnostics.Trace.WriteLine("Canonical orphan cleanup retained an unverified path: "+error.GetType().Name);}
                    }
                }
                catch(Exception error)when(error is IOException or UnauthorizedAccessException)
                {System.Diagnostics.Trace.WriteLine("Canonical orphan enumeration deferred: "+error.GetType().Name);}
            }
        }
        public void Dispose()
        {
            lock(Gate)
            {
                if(_disposed)return;_disposed=true;
                try
                {
                    var entries=Entries(Path);
                    if(entries is null||!Owned(Path,_token))throw new InvalidDataException("لم يُحذف مسار مؤقت غير مطابق لملكية جلسة السجلات.");
                    RemovePayload(Path,entries);
                }
                finally{_lease.Dispose();Active.Remove(Path);}
                File.Delete(System.IO.Path.Combine(Path,LeaseFile));Directory.Delete(Path,false);
            }
        }
    }

    // This transport produces an ephemeral ordered view, not a storage marker.
    // All original pages stay leased and are opened read-only. Main and worker
    // callers share this exact generation-bound implementation and page cache.
    internal string Canonical725(string generation,string requestJson)
    {
        var state=Capture(generation);
        lock(state.CanonicalGate725)
        {
            CheckCurrent(state);
            try
            {
                if(requestJson.Length>CanonicalRequestBytes725 ||
                    CanonicalUtf8725.GetByteCount(requestJson)>CanonicalRequestBytes725)
                    throw new InvalidDataException("تجاوز طلب ترتيب السجلات حد النقل الآمن.");
                using var request=JsonDocument.Parse(requestJson);
                SchoolSqliteWorkspaceStore.ValidateUiWorkspace723(state.Path,state.School,state.Demo);
                CheckCurrent(state);
                state.Canonical725??=new CanonicalCache725(this,state);
                var result=state.Canonical725.Execute(request.RootElement);
                SchoolSqliteWorkspaceStore.ValidateUiWorkspace723(state.Path,state.School,state.Demo);
                CheckCurrent(state);return result;
            }
            catch(Exception error)
            {
                // A failed identity, content, resource or I/O check revokes all
                // views/uploads. It must never become an unsupported fallback.
                try { state.Canonical725?.Dispose(); }
                finally { state.Canonical725=null; }
                if(error is JsonException or SqliteException or EncoderFallbackException or OverflowException)
                    throw new InvalidDataException("تعذر التحقق من صفحة ترتيب السجلات؛ بقي الأصل محفوظًا.",error);
                throw;
            }
        }
    }

    private sealed class CanonicalCache725 : IDisposable
    {
        private sealed class Upload725(string path,int characters,FileStream stream) : IDisposable
        {
            internal readonly string Path=path;
            internal readonly int Characters=characters;
            internal readonly FileStream Stream=stream;
            internal int Next;
            internal long Bytes;
            public void Dispose()=>Stream.Dispose();
        }
        // Android can count the sorted, verified page copies as hundreds of
        // MiB of cache. Keep them hot across a burst, then release just this
        // index. The leased immutable sources outlive it and can recreate it.
        private System.Threading.Timer? _idleTimer769;
        private void CancelIdle769()
        {
            _idleTimer769?.Dispose();
            _idleTimer769=null;
        }
        private void AfterClose769()
        {
            if(_owner._idle769==Timeout.InfiniteTimeSpan||_uploads.Count!=0)return;
            using var command=Command725("SELECT EXISTS(SELECT 1 FROM views)");
            if(Convert.ToInt32(command.ExecuteScalar())!=0)return;
            System.Threading.Timer? pending=null;
            pending=new System.Threading.Timer(_=>
            {
                lock(_state.CanonicalGate725)
                {
                    // Dispose does not cancel a callback already queued.
                    if(_disposed||!ReferenceEquals(_idleTimer769,pending)||
                       !ReferenceEquals(_state.Canonical725,this))return;
                    _state.Canonical725=null;
                }
                // Isolated directory, exclusive lease. Never hold the request
                // lock over file deletion. The next request may start at once.
                try { Dispose(); }
                catch(Exception error) when(error is IOException or UnauthorizedAccessException or SqliteException or InvalidDataException or JsonException)
                { System.Diagnostics.Trace.WriteLine("Idle index cleanup deferred: "+error.GetType().Name); }
            },null,_owner._idle769,Timeout.InfiniteTimeSpan);
            _idleTimer769=pending;
        }
        private readonly UiLazyBlobSession723 _owner;
        private readonly State _state;
        private readonly CanonicalDirectory725 _files;
        private readonly string _directory;
        private readonly SqliteConnection _db;
        private readonly long _maximumDiskBytes;
        private readonly Dictionary<string,Upload725> _uploads=new(StringComparer.Ordinal);
        private bool _disposed;

        internal CanonicalCache725(UiLazyBlobSession723 owner,State state)
        {
            _owner=owner;_state=state;
            var sourceBytes=state.Pages725.Values.Sum(page=>page.Bytes);
            var sourceRows=state.Pages725.Values.Sum(page=>(long)page.Rows);
            // Payload + UTF-16 keys, per-row/index overhead for64 live views,
            // and bounded dirty-page generations. SQLite enforces the actual
            // file cap; uploads separately have a four-times32MiB hard cap.
            _maximumDiskBytes=checked(32L*1024*1024+4*sourceBytes+8192*sourceRows+16*CanonicalDirtyBytes725);
            _files=new CanonicalDirectory725();_directory=_files.Path;
            _db=SchoolSqliteWorkspaceStore.CreateFileConnection726(new SqliteConnectionStringBuilder
            { DataSource=System.IO.Path.Combine(_directory,"rows.db3"),Mode=SqliteOpenMode.ReadWriteCreate,Pooling=false,DefaultTimeout=10 });
            try
            {
                _db.Open();
                using var setup=_db.CreateCommand();
                setup.CommandText="PRAGMA page_size=4096;PRAGMA journal_mode=DELETE;PRAGMA synchronous=NORMAL;"+
                    "PRAGMA cache_size=-8192;PRAGMA temp_store=FILE;PRAGMA mmap_size=0;PRAGMA foreign_keys=ON;"+
                    "PRAGMA max_page_count="+(_maximumDiskBytes/4096).ToString(System.Globalization.CultureInfo.InvariantCulture)+";"+
                    "CREATE TABLE pages(id INTEGER PRIMARY KEY,cache_key TEXT NOT NULL UNIQUE,rows INTEGER NOT NULL,bytes INTEGER NOT NULL,dirty INTEGER NOT NULL,supported INTEGER NOT NULL);"+
                    // Rowid table leaves keep ordinary historical JSON inline.
                    // WITHOUT ROWID would spill each ~1.5KiB record onto its
                    // own overflow page and more than double this private file.
                    "CREATE TABLE records(page_id INTEGER NOT NULL,row_offset INTEGER NOT NULL,id_key BLOB,json BLOB NOT NULL,retained INTEGER NOT NULL,"+
                        "PRIMARY KEY(page_id,row_offset),FOREIGN KEY(page_id) REFERENCES pages(id) ON DELETE CASCADE);"+
                    "CREATE TABLE views(id INTEGER PRIMARY KEY,token TEXT NOT NULL UNIQUE,count INTEGER NOT NULL);"+
                    "CREATE TABLE view_pages(view_id INTEGER NOT NULL,page_index INTEGER NOT NULL,page_id INTEGER NOT NULL,"+
                        "PRIMARY KEY(view_id,page_index),FOREIGN KEY(view_id) REFERENCES views(id) ON DELETE CASCADE,"+
                        "FOREIGN KEY(page_id) REFERENCES pages(id)) WITHOUT ROWID;"+
                    "CREATE INDEX view_pages_page ON view_pages(page_id);"+
                    "CREATE TABLE ordered_rows(view_id INTEGER NOT NULL,ordinal INTEGER NOT NULL,page_id INTEGER NOT NULL,row_offset INTEGER NOT NULL,duplicate INTEGER NOT NULL,"+
                        "PRIMARY KEY(view_id,ordinal),FOREIGN KEY(view_id) REFERENCES views(id) ON DELETE CASCADE) WITHOUT ROWID;";
                setup.ExecuteNonQuery();
            }
            catch
            {
                _db.Dispose();_files.Dispose();throw;
            }
        }

        private static string Token725()=>Convert.ToHexString(RandomNumberGenerator.GetBytes(32)).ToLowerInvariant();
        private static string Reply725(object value)=>JsonSerializer.Serialize(value);
        private static void Keys725(JsonElement value,params string[] names)
        {
            if(value.ValueKind!=JsonValueKind.Object||value.GetPropertyCount()!=names.Length)
                throw new InvalidDataException("صيغة طلب ترتيب السجلات غير صالحة.");
            var seen=new HashSet<string>(StringComparer.Ordinal);
            foreach(var property in value.EnumerateObject())
                if(!names.Contains(property.Name,StringComparer.Ordinal)||!seen.Add(property.Name))
                    throw new InvalidDataException("طلب ترتيب السجلات يتضمن حقولًا غير مسموحة.");
        }
        private static string Text725(JsonElement value,string name)
        {
            if(!value.TryGetProperty(name,out var field)||field.ValueKind!=JsonValueKind.String)
                throw new InvalidDataException("حقل طلب ترتيب السجلات غير صالح.");
            return field.GetString()??"";
        }
        private static int Number725(JsonElement value,string name,int minimum,int maximum)
        {
            if(!value.TryGetProperty(name,out var field)||field.ValueKind!=JsonValueKind.Number||
                !field.TryGetInt32(out var number)||number<minimum||number>maximum)
                throw new InvalidDataException("حد طلب ترتيب السجلات غير صالح.");
            return number;
        }
        private static string Capability725(JsonElement value,string name)
        {
            var token=Text725(value,name);
            if(token.Length!=64||token.Any(c=>c is not (>= '0' and <= '9') and not (>= 'a' and <= 'f')))
                throw new InvalidDataException("رمز جلسة ترتيب السجلات غير صالح.");
            return token;
        }
        private SqliteCommand Command725(string sql,SqliteTransaction? tx=null,params (string Name,object Value)[] values)
        {
            var command=_db.CreateCommand();command.Transaction=tx;command.CommandText=sql;
            foreach(var pair in values)command.Parameters.AddWithValue(pair.Name,pair.Value);
            return command;
        }
        private void Current725()=>_owner.CheckCurrent(_state);
        internal string Execute(JsonElement request)
        {
            if(_disposed)throw new InvalidDataException("انتهت جلسة ترتيب السجلات.");
            // All commands and the idle handoff are serialized by CanonicalGate725.
            CancelIdle769();
            var action=Text725(request,"action");
            switch(action)
            {
                case "open": return Open725(request);
                case "read": return Read725(request,128);
                case "read-window726": return Read725(request,1024);
                case "close":
                {
                    Keys725(request,"action","token");var token=Capability725(request,"token");
                    var view=View725(token);using var tx=_db.BeginTransaction();
                    using(var remove=Command725("DELETE FROM views WHERE id=$id",tx,("$id",view.Id)))remove.ExecuteNonQuery();
                    CollectDirty725(tx);Current725();tx.Commit();AfterClose769();return Reply725(new{version=1,closed=true});
                }
                case "begin":
                {
                    Keys725(request,"action","characters");var characters=Number725(request,"characters",1,CanonicalCommandBytes725);
                    if(_uploads.Count>=4)throw new InvalidDataException("تجاوز عدد طلبات ترتيب السجلات المعلقة حدّه الآمن.");
                    var token=Token725();var path=System.IO.Path.Combine(_directory,token+".upload");
                    var stream=new FileStream(path,FileMode.CreateNew,FileAccess.Write,FileShare.None,8192,FileOptions.SequentialScan);
                    _uploads.Add(token,new Upload725(path,characters,stream));return Reply725(new{version=1,upload=token});
                }
                case "append":
                {
                    Keys725(request,"action","upload","offset","chunk");var token=Capability725(request,"upload");
                    if(!_uploads.TryGetValue(token,out var upload))throw new InvalidDataException("انتهى طلب ترتيب السجلات المجزأ.");
                    var offset=Number725(request,"offset",0,CanonicalCommandBytes725);var chunk=Text725(request,"chunk");
                    if(chunk.Length is <1 or >8192||offset!=upload.Next||chunk.Length>upload.Characters-upload.Next)
                        throw new InvalidDataException("ترتيب أجزاء طلب السجلات غير صالح.");
                    var bytes=CanonicalUtf8725.GetBytes(chunk);
                    if(upload.Bytes+bytes.LongLength>CanonicalCommandBytes725)
                        throw new InvalidDataException("تجاوز طلب ترتيب السجلات المجمع حدّه الآمن.");
                    upload.Stream.Write(bytes);upload.Next+=chunk.Length;upload.Bytes+=bytes.LongLength;
                    return Reply725(new{version=1,upload=token,next=upload.Next});
                }
                case "finish":
                {
                    Keys725(request,"action","upload");var token=Capability725(request,"upload");
                    if(!_uploads.TryGetValue(token,out var upload)||upload.Next!=upload.Characters)
                        throw new InvalidDataException("طلب ترتيب السجلات المجزأ غير مكتمل.");
                    _uploads.Remove(token);upload.Dispose();
                    try
                    {
                        using var file=File.OpenRead(upload.Path);
                        if(file.Length!=upload.Bytes||file.Length>CanonicalCommandBytes725)
                            throw new InvalidDataException("تغيّر حجم طلب ترتيب السجلات المجزأ.");
                        using var document=JsonDocument.Parse(file);
                        if(Text725(document.RootElement,"action")!="open")
                            throw new InvalidDataException("الطلب المجزأ مخصص لفتح قائمة السجلات فقط.");
                        return Open725(document.RootElement);
                    }
                    finally { File.Delete(upload.Path); }
                }
                case "cancel":
                {
                    Keys725(request,"action","upload");var token=Capability725(request,"upload");
                    if(!_uploads.Remove(token,out var upload))throw new InvalidDataException("انتهى طلب ترتيب السجلات المجزأ.");
                    upload.Dispose();File.Delete(upload.Path);AfterClose769();return Reply725(new{version=1,cancelled=true});
                }
                default: throw new InvalidDataException("إجراء ترتيب السجلات غير معروف.");
            }
        }

        private (long Id,int Rows,bool Supported)? Page725(string key,SqliteTransaction tx)
        {
            using var command=Command725("SELECT id,rows,supported FROM pages WHERE cache_key=$key",tx,("$key",key));
            using var reader=command.ExecuteReader();
            return reader.Read()?(reader.GetInt64(0),reader.GetInt32(1),reader.GetInt32(2)==1):null;
        }
        private static byte[]? IdKey725(JsonElement row)
        {
            if(row.ValueKind!=JsonValueKind.Object||!row.TryGetProperty("id",out var id)||id.ValueKind!=JsonValueKind.String)return null;
            string value;
            try { value=id.GetString()??""; }
            catch(InvalidOperationException) { return null; } // Escaped lone UTF-16 surrogate: retain the old JS path.
            for(var i=0;i<value.Length;i++)
            {
                if(char.IsHighSurrogate(value[i]))
                { if(i+1>=value.Length||!char.IsLowSurrogate(value[i+1]))return null;i++; }
                else if(char.IsLowSurrogate(value[i]))return null;
            }
            // UTF-8/BINARY order differs from JavaScript for supplementary
            // characters. Big-endian UTF-16 code units match JS < exactly.
            var key=new byte[checked(value.Length*2)];
            for(var i=0;i<value.Length;i++){key[2*i]=(byte)(value[i]>>8);key[2*i+1]=(byte)value[i];}
            return key;
        }
        private static long StringUnits725(JsonElement value)
        {
            // Count decoded UTF-16 units without normalizing even escaped lone
            // surrogates in ordinary values. The raw JSON remains unchanged.
            var raw=value.GetRawText();long units=0;
            for(var i=1;i<raw.Length-1;i++)
            {
                units++;
                if(raw[i]=='\\'){i++;if(raw[i]=='u')i+=4;}
            }
            return units;
        }
        private static long Retained725(JsonElement value,long limit=CanonicalResponseBytes725)
        {
            if(value.ValueKind is not (JsonValueKind.Object or JsonValueKind.Array))
                return value.ValueKind==JsonValueKind.String?48+2*StringUnits725(value):16;
            long bytes=64;
            long Child(JsonElement child)=>child.ValueKind==JsonValueKind.Object&&child.TryGetProperty("$schoolLazyBlob723",out _)?256:Retained725(child,limit-bytes);
            if(value.ValueKind==JsonValueKind.Object)
            {
                foreach(var property in value.EnumerateObject())
                {
                    bytes+=48+2L*property.Name.Length;bytes+=Child(property.Value);
                    if(bytes>limit)return limit+1;
                }
            }
            else
            {
                var index=0;
                foreach(var child in value.EnumerateArray())
                {
                    bytes+=48+2L*index.ToString(System.Globalization.CultureInfo.InvariantCulture).Length;bytes+=Child(child);index++;
                    if(bytes>limit)return limit+1;
                }
            }
            return bytes;
        }
        private long AddPage725(string key,JsonElement rows,long bytes,bool dirty,SqliteTransaction tx)
        {
            SchoolSqliteWorkspaceStore.ValidateCanonicalRows725(rows,_state.Blobs);
            if(rows.ValueKind!=JsonValueKind.Array||rows.GetArrayLength() is <1 or >128||
                bytes>SchoolSqliteWorkspaceStore.MaximumUiArrayPageBytes725+65536L)
                throw new InvalidDataException("تجاوزت صفحة ترتيب السجلات حدّها الآمن.");
            using(var insert=Command725("INSERT INTO pages(cache_key,rows,bytes,dirty,supported) VALUES($key,$rows,$bytes,$dirty,1)",tx,
                ("$key",key),("$rows",rows.GetArrayLength()),("$bytes",bytes),("$dirty",dirty?1:0)))insert.ExecuteNonQuery();
            long id;using(var identity=Command725("SELECT last_insert_rowid()",tx))id=Convert.ToInt64(identity.ExecuteScalar());
            using var write=Command725("INSERT INTO records(page_id,row_offset,id_key,json,retained) VALUES($page,$row,$key,$json,$retained)",tx);
            write.Parameters.AddWithValue("$page",id);var at=write.Parameters.Add("$row",SqliteType.Integer);
            var keyValue=write.Parameters.Add("$key",SqliteType.Blob);var jsonValue=write.Parameters.Add("$json",SqliteType.Blob);
            var retained=write.Parameters.Add("$retained",SqliteType.Integer);write.Prepare();
            var offset=0;var supported=true;
            foreach(var row in rows.EnumerateArray())
            {
                var orderKey=IdKey725(row);supported&=orderKey is not null;
                at.Value=offset++;keyValue.Value=(object?)orderKey??DBNull.Value;
                jsonValue.Value=CanonicalUtf8725.GetBytes(row.GetRawText());retained.Value=Retained725(row);write.ExecuteNonQuery();
            }
            if(!supported)
                using(var mark=Command725("UPDATE pages SET supported=0 WHERE id=$id",tx,("$id",id)))mark.ExecuteNonQuery();
            Current725();return id;
        }
        private void CollectDirty725(SqliteTransaction tx)
        {
            using var collect=Command725("DELETE FROM pages WHERE dirty=1 AND NOT EXISTS(SELECT 1 FROM view_pages WHERE page_id=pages.id)",tx);
            collect.ExecuteNonQuery();
        }
        private void CheckDisk725(SqliteTransaction tx)
        {
            using(var dirty=Command725("SELECT coalesce(sum(bytes),0) FROM pages WHERE dirty=1",tx))
                if(Convert.ToInt64(dirty.ExecuteScalar())>CanonicalDirtyBytes725)
                    throw new InvalidDataException("تجاوزت تغييرات ترتيب السجلات سعتها المؤقتة الآمنة.");
            using var count=Command725("PRAGMA page_count",tx);
            if(checked(Convert.ToInt64(count.ExecuteScalar())*4096)>_maximumDiskBytes)
                throw new InvalidDataException("تجاوز فهرس ترتيب السجلات سعته المؤقتة الآمنة.");
        }
        private string Open725(JsonElement request)
        {
            Keys725(request,"action","descriptor");
            var marker=SchoolSqliteWorkspaceStore.ValidateUiArrayMarker725(request.GetProperty("descriptor"),_state.Pages725);
            using(var count=Command725("SELECT count(*) FROM views"))
                if(Convert.ToInt32(count.ExecuteScalar())>=CanonicalViews725)
                    throw new InvalidDataException("تجاوز عدد قوائم التحقق المفتوحة حدّه الآمن.");
            using var tx=_db.BeginTransaction();
            SchoolSqliteWorkspaceStore.UiArrayReadBatch725? originals=null;
            try
            {
                // Import every referenced original once, including originals
                // removed/replaced by COW. Base/live views share these bodies.
                foreach(var sha in marker.Parts)
                {
                    Current725();var key="p:"+sha;var cached=Page725(key,tx);
                    if(cached is not null)
                    {
                        if(cached.Value.Rows!=_state.Pages725[sha].Rows)throw new InvalidDataException("تغير وصف صفحة ترتيب السجلات.");
                        continue;
                    }
                    originals??=new SchoolSqliteWorkspaceStore.UiArrayReadBatch725(_state.Path,_state.School,_state.Demo,_state.Pages725,_state.Blobs);
                    var bytes=originals.Read(sha);
                    using(var page=JsonDocument.Parse(bytes))AddPage725(key,page.RootElement,bytes.LongLength,false,tx);
                    _state.Progress725?.Invoke(_state.Pages725[sha].Bytes);Current725();
                }
            }
            finally { originals?.Dispose(); }
            var token=Token725();
            using(var add=Command725("INSERT INTO views(token,count) VALUES($token,$count)",tx,("$token",token),("$count",marker.Count)))add.ExecuteNonQuery();
            long view;using(var identity=Command725("SELECT last_insert_rowid()",tx))view=Convert.ToInt64(identity.ExecuteScalar());
            using(var link=Command725("INSERT INTO view_pages(view_id,page_index,page_id) VALUES($view,$index,$page)",tx,("$view",view)))
            {
                var indexParameter=link.Parameters.Add("$index",SqliteType.Integer);var pageParameter=link.Parameters.Add("$page",SqliteType.Integer);link.Prepare();
                for(var index=0;index<(marker.Count+127L)/128;index++)
                {
                    long page;
                    if(marker.Pages.TryGetValue(index,out var rows))
                    {
                        var raw=CanonicalUtf8725.GetBytes(rows.GetRawText());
                        var key="d:"+Convert.ToHexString(SHA256.HashData(raw)).ToLowerInvariant();
                        var found=Page725(key,tx);
                        page=found?.Id??AddPage725(key,rows,raw.LongLength,true,tx);
                    }
                    else page=Page725("p:"+marker.Parts[index],tx)!.Value.Id;
                    indexParameter.Value=index;pageParameter.Value=page;link.ExecuteNonQuery();
                }
            }
            bool supported;
            using(var check=Command725("SELECT NOT EXISTS(SELECT 1 FROM view_pages vp JOIN pages p ON p.id=vp.page_id WHERE vp.view_id=$view AND p.supported=0)",tx,("$view",view)))
                supported=Convert.ToInt32(check.ExecuteScalar())==1;
            if(supported)
            {
                // The one external sort records ordinal metadata only. Every
                // subsequent read is an indexed range + primary-key lookup,
                // including backward/random reads and retry of the same range.
                using(var order=Command725("INSERT INTO ordered_rows(view_id,ordinal,page_id,row_offset,duplicate) "+
                    "SELECT $view,row_number() OVER canonical-1,r.page_id,r.row_offset,"+
                    "CASE WHEN r.id_key=lag(r.id_key) OVER canonical THEN 1 ELSE 0 END "+
                    "FROM view_pages vp JOIN records r ON r.page_id=vp.page_id WHERE vp.view_id=$view "+
                    "WINDOW canonical AS (ORDER BY r.id_key)",tx,("$view",view)))order.ExecuteNonQuery();
                using(var check=Command725("SELECT count(*),coalesce(max(duplicate),0) FROM ordered_rows WHERE view_id=$view",tx,("$view",view)))
                using(var reader=check.ExecuteReader())
                {
                    if(!reader.Read()||reader.GetInt64(0)!=marker.Count)throw new InvalidDataException("عدد صفوف ترتيب السجلات غير مطابق.");
                    supported=reader.GetInt32(1)==0;
                }
            }
            if(!supported)
            {
                using(var remove=Command725("DELETE FROM views WHERE id=$view",tx,("$view",view)))remove.ExecuteNonQuery();
                CollectDirty725(tx);
            }
            CheckDisk725(tx);Current725();tx.Commit();
            if(!supported)AfterClose769();
            return supported?Reply725(new{version=1,supported=true,token,count=marker.Count,windowRows726=1024}):Reply725(new{version=1,supported=false});
        }
        private (long Id,int Count) View725(string token)
        {
            using var query=Command725("SELECT id,count FROM views WHERE token=$token",null,("$token",token));
            using var reader=query.ExecuteReader();
            if(!reader.Read())throw new InvalidDataException("رمز قائمة ترتيب السجلات لا يخص هذه الجلسة.");
            return (reader.GetInt64(0),reader.GetInt32(1));
        }
        private string Read725(JsonElement request,int maximumRows)
        {
            Keys725(request,"action","token","after","count");var token=Capability725(request,"token");var view=View725(token);
            var after=Number725(request,"after",0,view.Count);var count=Number725(request,"count",1,maximumRows);
            // Use fewer WebView round trips for small records. A group of large
            // rows stays below 2 MiB. One original row retains its prior limit.
            var responseBudget=maximumRows>128?2*1024*1024:CanonicalResponseBytes725;
            using var query=Command725("SELECT o.ordinal,r.json,r.retained FROM ordered_rows o JOIN records r ON r.page_id=o.page_id AND r.row_offset=o.row_offset "+
                "WHERE o.view_id=$view AND o.ordinal>=$after AND o.ordinal<$end ORDER BY o.ordinal",null,
                ("$view",view.Id),("$after",after),("$end",Math.Min(view.Count,(long)after+count)));
            using var reader=query.ExecuteReader();using var output=new MemoryStream();
            using var writer=new Utf8JsonWriter(output);
            writer.WriteStartObject();writer.WriteNumber("version",1);writer.WriteString("token",token);writer.WriteNumber("after",after);
            writer.WriteNumber("count",view.Count);writer.WritePropertyName("rows");writer.WriteStartArray();
            var next=after;long retained=0,bytes=0;
            while(reader.Read())
            {
                if(reader.GetInt64(0)!=next)throw new InvalidDataException("تسلسل فهرس ترتيب السجلات غير مكتمل.");
                var json=(byte[])reader[1];var weight=reader.GetInt64(2);
                if(json.LongLength>SchoolSqliteWorkspaceStore.MaximumUiArrayPageBytes725+65536L||weight<0)
                    throw new InvalidDataException("حجم صف ترتيب السجلات غير صالح.");
                // Keep both transport bytes and the conservative JS retained
                // estimate bounded. Only a single original bounded row can
                // exceed either budget; it is never grouped with another row.
                if(next>after&&(bytes+json.LongLength+1>responseBudget-512L||retained+weight>responseBudget))break;
                writer.WriteRawValue(json,skipInputValidation:true);bytes+=json.LongLength+1;retained+=weight;next++;
                if(bytes>=responseBudget-512L||retained>=responseBudget)break;
            }
            if(next==after&&after<view.Count)throw new InvalidDataException("صفوف فهرس ترتيب السجلات غير موجودة.");
            writer.WriteEndArray();writer.WriteNumber("next",next);writer.WriteEndObject();writer.Flush();Current725();
            return CanonicalUtf8725.GetString(output.GetBuffer(),0,checked((int)output.Length));
        }
        public void Dispose()
        {
            if(_disposed)return;_disposed=true;
            try
            {
                CancelIdle769();
                foreach(var upload in _uploads.Values)upload.Dispose();_uploads.Clear();
            }
            finally
            {
                try { _db.Dispose(); }
                finally { _files.Dispose(); }
            }
        }
    }

    internal string Hash(string generation,string compactJson)
    {
        var state=Capture(generation);
        if(compactJson.Length>32*1024*1024)throw new InvalidDataException("تجاوزت صفحة التحقق سعتها الآمنة.");
        var compact=Encoding.UTF8.GetBytes(compactJson);
        if(compact.Length>32*1024*1024)throw new InvalidDataException("تجاوزت صفحة التحقق سعتها الآمنة.");
        var key=Convert.ToHexString(SHA256.HashData(compact));
        string? cached;
        lock(state.Hashes)state.Hashes.TryGetValue(key,out cached);
        if(cached is not null)
        {
            // Content-addressed bodies are immutable, but workspace selection
            // and document generation are not. A hit still checks both.
            SchoolSqliteWorkspaceStore.ValidateUiWorkspace723(state.Path,state.School,state.Demo);
            CheckCurrent(state);return cached;
        }
        var hash=SchoolSqliteWorkspaceStore.HashUiJson723(state.Path,state.School,state.Demo,state.Blobs,compactJson,state.Pages725,bytes=>{CheckCurrent(state);state.Progress725?.Invoke(bytes);});
        CheckCurrent(state);
        lock(state.Hashes)
        {
            if(!state.Hashes.ContainsKey(key))
            {
                while(state.Hashes.Count>=HashCacheEntries723)state.Hashes.Remove(state.HashOrder.Dequeue());
                state.HashOrder.Enqueue(key);state.Hashes.Add(key,hash);
            }
        }
        CheckCurrent(state);return hash;
    }
    internal TextProofBatchResult724 TextProofBatch724(string generation,int after,int count=512)
    {
        var state=Capture(generation);
        if(after<0||after>state.TextProofs.Length||count is <1 or >512)throw new InvalidDataException("موضع دفعة بصمات المرفقات غير صالح.");
        SchoolSqliteWorkspaceStore.ValidateUiWorkspace723(state.Path,state.School,state.Demo);
        var length=Math.Min(count,state.TextProofs.Length-after);var items=new TextProofItem724[length];
        Array.Copy(state.TextProofs,after,items,0,length);var next=after+length;
        // Each row consists only of a 64-character SHA and bounded numeric
        // summaries. 512 rows serialize well below the 256 KiB bridge budget.
        CheckCurrent(state);return new(1,generation,after,next,state.TextProofs.Length,next==state.TextProofs.Length,items);
    }
}
