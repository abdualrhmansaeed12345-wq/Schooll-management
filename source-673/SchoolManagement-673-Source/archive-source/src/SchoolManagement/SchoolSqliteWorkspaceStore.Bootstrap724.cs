using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.IO.Compression;
using System.Linq;
using System.Text;
using System.Text.Encodings.Web;
using System.Text.Json;
using System.Text.Json.Nodes;
using Microsoft.Data.Sqlite;

namespace SchoolManagement.Mobile;

internal static partial class SchoolSqliteWorkspaceStore
{
    // These tables exist only in a private first-download candidate. They are
    // removed before publication; existing schools and Outboxes are not opened.
    internal sealed record BootstrapPageReceipt724(int Count,int Received,long Bytes,long AfterPosition,long NextPosition,long TotalBytes);
    internal sealed record BootstrapFinished724(string SnapshotSha,JsonElement Metadata);
    private const int BootstrapPartLimit724=16*1024*1024;
    private static readonly HashSet<string> BootstrapReserved724=new(StringComparer.Ordinal)
    { "$schoolSnapshot303","$schoolStorage311","$schoolBlob303","$schoolPart311","$schoolArray311","$count311","$schoolLazyBlob723","$schoolReuseBlob617","$schoolReuseJournalBlob648" };

    private static void ValidateBootstrapJson724(JsonElement node,int depth=0)
    {
        if(depth>128)throw new InvalidDataException("تجاوز تداخل صفحة التنزيل الحد المسموح.");
        if(node.ValueKind==JsonValueKind.Object)
        {
            var names=new HashSet<string>(StringComparer.Ordinal);
            foreach(var field in node.EnumerateObject())
            {
                if(!names.Add(field.Name)||BootstrapReserved724.Contains(field.Name)||field.Name is "__proto__" or "prototype" or "constructor")
                    throw new InvalidDataException("تحتوي صفحة التنزيل حقولًا مكررة أو مراجع تخزين غير مسموحة.");
                ValidateBootstrapJson724(field.Value,depth+1);
            }
        }
        else if(node.ValueKind==JsonValueKind.Array)foreach(var row in node.EnumerateArray())ValidateBootstrapJson724(row,depth+1);
    }
    private static string BootstrapPath724(JsonElement node)
    {
        if(node.ValueKind!=JsonValueKind.Array||node.GetArrayLength() is <1 or >20)throw new InvalidDataException("مسار صفحة التنزيل غير صالح.");
        var path=new List<string>();
        foreach(var item in node.EnumerateArray())
        {
            var text=item.ValueKind==JsonValueKind.String?item.GetString():null;
            // The established local page planner accepts 256-character keys.
            if(string.IsNullOrEmpty(text)||text.Length>256||text is "__proto__" or "prototype" or "constructor")throw new InvalidDataException("مسار جدول التنزيل غير مدعوم محليًا.");
            path.Add(text);
        }
        return JsonSerializer.Serialize(path);
    }
    private static string BootstrapText724(JsonElement node,string key)
        =>node.ValueKind==JsonValueKind.Object&&node.TryGetProperty(key,out var value)&&value.ValueKind is JsonValueKind.String or JsonValueKind.Number?value.ToString():"";
    private static string BootstrapMeta724(SqliteConnection db,SqliteTransaction tx,string key)
    {
        using var q=PartsCommand403(db,tx,"SELECT value FROM bootstrap_meta724 WHERE key=$key",("$key",key));
        return q.ExecuteScalar() as string??throw new InvalidDataException("وصف مرحلة التنزيل غير مكتمل.");
    }
    private static void SetBootstrapMeta724(SqliteConnection db,SqliteTransaction tx,string key,string value)
    {
        using var q=PartsCommand403(db,tx,"INSERT INTO bootstrap_meta724(key,value) VALUES($key,$value) ON CONFLICT(key) DO UPDATE SET value=$value",("$key",key),("$value",value));q.ExecuteNonQuery();
    }
    private static JsonObject BootstrapObject724(JsonNode root,string[] path,out string field)
    {
        var current=root;field=path[^1];
        for(var i=0;i<path.Length-1;i++)current=current is JsonObject o&&o.TryGetPropertyValue(path[i],out var child)&&child is JsonObject?child:throw new InvalidDataException("لا يطابق مسار التنزيل وصف المدرسة.");
        return current as JsonObject??throw new InvalidDataException("حاوية جدول التنزيل غير صالحة.");
    }
    private static string BootstrapIdentity724(JsonElement id)
    {
        if(id.ValueKind==JsonValueKind.String)return id.GetString()!;
        if(id.ValueKind==JsonValueKind.Number&&id.TryGetInt64(out var number)&&number is >=-9007199254740991L and <=9007199254740991L)return number.ToString(CultureInfo.InvariantCulture);
        throw new InvalidDataException("معرّف سجل التنزيل غير صالح.");
    }
    private static long BootstrapInteger724(JsonElement source,string key)
    {
        if(!source.TryGetProperty(key,out var value)||value.ValueKind!=JsonValueKind.Number||!value.TryGetInt64(out var number)||number is <-9007199254740991L or >9007199254740991L)
            throw new InvalidDataException("عداد صفحة التنزيل غير صالح.");
        return number;
    }
    private static void BootstrapDisk724(string path,long incomingBytes)
    {
        // One bounded response can need its document files, WAL and compact
        // rows simultaneously. Keep an additional 128 MiB for final metadata,
        // SQLite checkpoints and an orderly failure. Compression is no promise.
        var reserve=checked(128L*1024*1024+incomingBytes*4);
        var parent=Path.GetDirectoryName(Path.GetFullPath(path))!;
        while(!Directory.Exists(parent))parent=Path.GetDirectoryName(parent)??throw new IOException("تعذر تحديد قرص مرحلة التنزيل.");
        var drive=new DriveInfo(OperatingSystem.IsWindows()?Path.GetPathRoot(parent)!:parent);
        if(drive.AvailableFreeSpace<reserve)throw new IOException("لا توجد مساحة كافية لإكمال تنزيل المدرسة بأمان؛ لم تتغير المدرسة المحفوظة.");
    }

    internal static void BeginBootstrap724(string databasePath,JsonElement manifest,string school,string username,string userId,long maximumWireBytes)
    {
        if(File.Exists(databasePath)||Directory.Exists(databasePath+".documents"))throw new IOException("ملف مرحلة التنزيل مستخدم بالفعل.");
        var metadata=manifest.GetProperty("metadata");ValidateBootstrapJson724(metadata);
        if(metadata.ValueKind!=JsonValueKind.Object||!metadata.TryGetProperty("settings",out var settings724)||settings724.ValueKind!=JsonValueKind.Object||settings724.TryGetProperty("demoOffline",out var demo724)&&demo724.ValueKind==JsonValueKind.True||!string.Equals(BootstrapText724(settings724,"schoolCode").Trim(),school,StringComparison.OrdinalIgnoreCase))throw new InvalidDataException("هوية وصف التنزيل لا تطابق المدرسة.");
        foreach(var key in new[]{"_localSync302","_localSyncV2","_localSyncAck317","_localDeviceCommands326"})
            if(metadata.TryGetProperty(key,out _))throw new InvalidDataException("نسخة الخادم تتضمن سجل جهاز محلي غير متوقع.");
        var metadataBytes=Encoding.UTF8.GetBytes(metadata.GetRawText());
        if(metadataBytes.LongLength>4L*1024*1024||metadataBytes.LongLength>maximumWireBytes)throw new InvalidDataException("تجاوز وصف تنزيل المدرسة حده المسموح.");
        BootstrapDisk724(databasePath,metadataBytes.LongLength);
        Directory.CreateDirectory(Path.GetDirectoryName(Path.GetFullPath(databasePath))!);SQLitePCL.Batteries_V2.Init();
        using var db=Open(databasePath);EnsureSchema(db);using var tx=db.BeginTransaction();
        using(var schema=PartsCommand403(db,tx,"""
            CREATE TABLE bootstrap_meta724(key TEXT PRIMARY KEY,value TEXT NOT NULL);
            CREATE TABLE bootstrap_collections724(path TEXT PRIMARY KEY,expected INTEGER NOT NULL,received INTEGER NOT NULL DEFAULT 0,position INTEGER NOT NULL DEFAULT -1,previous INTEGER NOT NULL DEFAULT -2,reply_sha TEXT NOT NULL DEFAULT '',last_count INTEGER NOT NULL DEFAULT 0,last_bytes INTEGER NOT NULL DEFAULT 0,last_page_bytes INTEGER NOT NULL DEFAULT 0);
            CREATE TABLE bootstrap_rows724(path TEXT NOT NULL,ordinal INTEGER NOT NULL,id TEXT NOT NULL,payload BLOB NOT NULL,PRIMARY KEY(path,ordinal),UNIQUE(path,id));
            CREATE TABLE bootstrap_ids724(path TEXT NOT NULL,id TEXT NOT NULL,PRIMARY KEY(path,id));
            CREATE TABLE bootstrap_parts724(path TEXT NOT NULL,page INTEGER NOT NULL,sha TEXT NOT NULL,PRIMARY KEY(path,page));
            """))schema.ExecuteNonQuery();
        var packed=EncodePayload(db,tx,metadataBytes);
        // Expand only the small metadata parts, retaining document references.
        // Every collection path remains reachable, including nested objects.
        var expanded=JsonNode.Parse(ExpandSnapshot311(db,tx,packed,new HydrationBudget387(16L*1024*1024)))!["database"]!;
        SetBootstrapMeta724(db,tx,"metadata",expanded.ToJsonString(CompactOptions));
        SetBootstrapMeta724(db,tx,"school",school);SetBootstrapMeta724(db,tx,"username",username);SetBootstrapMeta724(db,tx,"userId",userId);
        SetBootstrapMeta724(db,tx,"wire_bytes",metadataBytes.LongLength.ToString(CultureInfo.InvariantCulture));SetBootstrapMeta724(db,tx,"maximum",maximumWireBytes.ToString(CultureInfo.InvariantCulture));
        SetBootstrapMeta724(db,tx,"manager","");SetBootstrapMeta724(db,tx,"complete","0");SetBootstrapMeta724(db,tx,"prepared","0");
        long total=0;var names=new HashSet<string>(StringComparer.Ordinal);var collections=manifest.GetProperty("collections");
        if(collections.ValueKind!=JsonValueKind.Array||collections.GetArrayLength()>4096)throw new InvalidDataException("عدد جداول التنزيل غير صالح.");
        foreach(var collection in collections.EnumerateArray())
        {
            var path=BootstrapPath724(collection.GetProperty("path"));var count=BootstrapInteger724(collection,"count");
            if(!names.Add(path)||count is <0 or >2000000||(total+=count)>2000000)throw new InvalidDataException("تكرار أو تجاوز لعدد سجلات التنزيل.");
            var segments=JsonSerializer.Deserialize<string[]>(path)!;var parent=BootstrapObject724(expanded,segments,out var field);
            if(parent[field] is not JsonArray empty||empty.Count!=0)throw new InvalidDataException("جدول التنزيل لا يبدأ بقائمة فارغة موثقة.");
            using var insert=PartsCommand403(db,tx,"INSERT INTO bootstrap_collections724(path,expected) VALUES($path,$count)",("$path",path),("$count",count));insert.ExecuteNonQuery();
        }
        tx.Commit();
    }

    private static byte[] EncodeBootstrapRow724(SqliteConnection db,SqliteTransaction tx,JsonElement row)
    {
        using var output=new MemoryStream();
        using(var writer=new Utf8JsonWriter(output,new JsonWriterOptions{Encoder=JavaScriptEncoder.UnsafeRelaxedJsonEscaping}))
        {
            void Write(JsonElement node,string? field=null)
            {
                if(node.ValueKind==JsonValueKind.String)
                {
                    var text=node.GetString()!;
                    if(text.StartsWith("data:",StringComparison.Ordinal)&&text.Contains(";base64,",StringComparison.Ordinal)||field=="payloadJson"&&text.Length>=65536)
                    {
                        var bytes=Encoding.UTF8.GetBytes(text);var sha=Hash(bytes);StoreDocument(db,sha,bytes);
                        using var insert=PartsCommand403(db,tx,"INSERT OR IGNORE INTO workspace_blobs303(sha256,data_gzip,bytes) VALUES($sha,$data,$bytes)",("$sha",sha),("$data",Array.Empty<byte>()),("$bytes",bytes.Length));insert.ExecuteNonQuery();
                        writer.WriteStartObject();writer.WriteString("$schoolBlob303",sha);writer.WriteEndObject();return;
                    }
                }
                if(node.ValueKind==JsonValueKind.Object){writer.WriteStartObject();foreach(var p in node.EnumerateObject()){writer.WritePropertyName(p.Name);Write(p.Value,p.Name);}writer.WriteEndObject();}
                else if(node.ValueKind==JsonValueKind.Array){writer.WriteStartArray();foreach(var item in node.EnumerateArray())Write(item);writer.WriteEndArray();}
                else node.WriteTo(writer);
            }
            Write(row);
        }
        return output.ToArray();
    }
    private static void FlushBootstrapPart724(SqliteConnection db,SqliteTransaction tx,string path,int first,int count)
    {
        using var output=new MemoryStream();output.WriteByte((byte)'[');var rows=0;
        using(var query=PartsCommand403(db,tx,"SELECT ordinal,payload FROM bootstrap_rows724 WHERE path=$path AND ordinal>=$first AND ordinal<$end ORDER BY ordinal",("$path",path),("$first",first),("$end",first+count)))
        using(var reader=query.ExecuteReader())
        {
            while(reader.Read())
            {
                if(reader.GetInt32(0)!=first+rows)throw new InvalidDataException("فقد ترتيب سجل أثناء حفظ صفحة التنزيل.");
                var bytes=(byte[])reader[1];if(output.Length+bytes.Length+2>BootstrapPartLimit724)throw new InvalidDataException("تتجاوز بيانات صفحة بلا مرفقات سعة الحفظ الآمن.");
                if(rows>0)output.WriteByte((byte)',');output.Write(bytes);rows++;
            }
        }
        if(rows!=count)throw new InvalidDataException("صفحة التنزيل المحفوظة غير مكتملة.");
        output.WriteByte((byte)']');var content=output.ToArray();var sha=Hash(content);
        using var compressed=new MemoryStream();using(var gzip=new GZipStream(compressed,CompressionLevel.Optimal,true))gzip.Write(content);
        using(var insert=PartsCommand403(db,tx,"INSERT OR IGNORE INTO workspace_parts311(sha256,data_gzip,bytes) VALUES($sha,$data,$bytes)",("$sha",sha),("$data",compressed.ToArray()),("$bytes",content.Length)))insert.ExecuteNonQuery();
        using(var insert=PartsCommand403(db,tx,"INSERT INTO bootstrap_parts724(path,page,sha) VALUES($path,$page,$sha)",("$path",path),("$page",first/RowsPerPart311),("$sha",sha)))insert.ExecuteNonQuery();
        using(var remove=PartsCommand403(db,tx,"DELETE FROM bootstrap_rows724 WHERE path=$path AND ordinal>=$first AND ordinal<$end",("$path",path),("$first",first),("$end",first+count)))remove.ExecuteNonQuery();
    }
    internal static BootstrapPageReceipt724 AppendBootstrapPage724(string databasePath,JsonElement request,JsonElement response,string responseSha,long maximumWireBytes,Func<JsonElement,bool> validManager)
    {
        var path=BootstrapPath724(request.GetProperty("path"));if(path!=BootstrapPath724(response.GetProperty("path")))throw new InvalidDataException("اختلف مسار رد صفحة التنزيل.");
        var after=BootstrapInteger724(request,"afterPosition");var next=BootstrapInteger724(response,"nextPosition");
        using var db=Open(databasePath);using var tx=db.BeginTransaction();
        if(BootstrapMeta724(db,tx,"complete")!="0")throw new InvalidDataException("اكتملت مرحلة التنزيل ولا تقبل صفحات إضافية.");
        int expected,received,lastCount;long position,previous,lastBytes,lastPageBytes;string previousSha;
        using(var query=PartsCommand403(db,tx,"SELECT expected,received,position,previous,reply_sha,last_count,last_bytes,last_page_bytes FROM bootstrap_collections724 WHERE path=$path",("$path",path)))
        using(var reader=query.ExecuteReader())
        {
            if(!reader.Read())throw new InvalidDataException("جدول صفحة التنزيل غير معتمد.");
            expected=reader.GetInt32(0);received=reader.GetInt32(1);position=reader.GetInt64(2);previous=reader.GetInt64(3);previousSha=reader.GetString(4);lastCount=reader.GetInt32(5);lastBytes=reader.GetInt64(6);lastPageBytes=reader.GetInt64(7);
        }
        if(after==previous&&next==position&&responseSha==previousSha)return new(lastCount,received,lastPageBytes,after,next,lastBytes);
        var records=response.GetProperty("records");var count=records.ValueKind==JsonValueKind.Array?records.GetArrayLength():0;
        bool nativePage=request.TryGetProperty("nativePageVersion726",out var version726)&&version726.ValueKind==JsonValueKind.Number&&version726.TryGetInt32(out var protocol726)&&protocol726==1;
        int rowLimit=nativePage&&request.TryGetProperty("desktopPageVersion747",out var desktop)&&desktop.ValueKind==JsonValueKind.Number&&desktop.TryGetInt32(out var version)&&version==1 ? 600 : 200;
        if(after!=position||count<1||count>rowLimit||received+count>expected)throw new InvalidDataException("تغيّر موضع صفحة التنزيل أو عدد سجلاتها.");
        var total=long.Parse(BootstrapMeta724(db,tx,"wire_bytes"),CultureInfo.InvariantCulture);var maximum=Math.Min(maximumWireBytes,long.Parse(BootstrapMeta724(db,tx,"maximum"),CultureInfo.InvariantCulture));
        var school=BootstrapMeta724(db,tx,"school");var username=BootstrapMeta724(db,tx,"username");var userId=BootstrapMeta724(db,tx,"userId");
        if(!string.Equals(BootstrapText724(response,"schoolId"),school,StringComparison.OrdinalIgnoreCase))throw new InvalidDataException("هوية صفحة التنزيل غير مطابقة.");
        long added=0;var chargeIndex724=received;
        foreach(var record in records.EnumerateArray())
        {
            var json=record.GetProperty("json").GetString()??throw new InvalidDataException("محتوى سجل التنزيل غير موجود.");var length=Encoding.UTF8.GetByteCount(json);
            if(length>(nativePage?8:2)*1024*1024)throw new InvalidDataException("تجاوز سجل التنزيل حجمه المسموح.");
            added=checked(added+length+(chargeIndex724++>0?1:0));
        }
        if(added>8L*1024*1024)throw new InvalidDataException("تجاوزت صفحة التنزيل حد النقل الأصلي.");
        if(total<0||maximum<1||total>maximum||added>maximum-total)throw new InvalidDataException("تجاوز تنزيل المدرسة سعة التخزين المرحلي المخصصة لهذه العملية؛ لم تتغير المدرسة المحفوظة.");
        BootstrapDisk724(databasePath,added);
        var users=path=="[\"users\"]";
        foreach(var record in records.EnumerateArray())
        {
            var at=BootstrapInteger724(record,"position");if(at<=position)throw new InvalidDataException("ترتيب سجلات التنزيل غير صالح.");
            var json=record.GetProperty("json").GetString()!;var bytes=Encoding.UTF8.GetBytes(json);
            if(!string.Equals(Hash(bytes),BootstrapText724(record,"sha256"),StringComparison.OrdinalIgnoreCase))throw new InvalidDataException("بصمة سجل التنزيل غير مطابقة.");
            using var document=JsonDocument.Parse(bytes);var row=document.RootElement;ValidateBootstrapJson724(row);
            if(row.ValueKind!=JsonValueKind.Object||!row.TryGetProperty("id",out var identity))throw new InvalidDataException("سجل التنزيل بلا هوية.");
            var id=BootstrapIdentity724(identity);
            using(var unique=PartsCommand403(db,tx,"INSERT INTO bootstrap_ids724(path,id) VALUES($path,$id)",("$path",path),("$id",id)))
            {try{unique.ExecuteNonQuery();}catch(SqliteException error)when(error.SqliteErrorCode==19){throw new InvalidDataException("تكرر معرّف سجل في صفحات التنزيل.",error);}}
            if(users&&(id==userId||string.Equals(BootstrapText724(row,"username").Trim(),username,StringComparison.OrdinalIgnoreCase)))
            {
                if(BootstrapMeta724(db,tx,"manager").Length!=0||id!=userId||!string.Equals(BootstrapText724(row,"username").Trim(),username,StringComparison.OrdinalIgnoreCase)||!validManager(row))throw new InvalidDataException("نسخة التنزيل لا تضم حساب إدارة وحيدًا مطابقًا للمصادقة.");
                SetBootstrapMeta724(db,tx,"manager",json);
            }
            var compact=EncodeBootstrapRow724(db,tx,row);
            using(var insert=PartsCommand403(db,tx,"INSERT INTO bootstrap_rows724(path,ordinal,id,payload) VALUES($path,$ordinal,$id,$payload)",("$path",path),("$ordinal",received),("$id",id),("$payload",compact)))insert.ExecuteNonQuery();
            received++;position=at;
            if(received%RowsPerPart311==0)FlushBootstrapPart724(db,tx,path,received-RowsPerPart311,RowsPerPart311);
            else if(received==expected)FlushBootstrapPart724(db,tx,path,received-received%RowsPerPart311,received%RowsPerPart311);
        }
        if(position!=next||response.GetProperty("hasMore").GetBoolean()!=(received<expected))throw new InvalidDataException("إيصال صفحة التنزيل غير مطابق.");
        total=checked(total+added);
        using(var update=PartsCommand403(db,tx,"UPDATE bootstrap_collections724 SET received=$received,position=$position,previous=$previous,reply_sha=$sha,last_count=$count,last_bytes=$bytes,last_page_bytes=$pageBytes WHERE path=$path",("$received",received),("$position",position),("$previous",after),("$sha",responseSha),("$count",count),("$bytes",total),("$pageBytes",added),("$path",path)))update.ExecuteNonQuery();
        SetBootstrapMeta724(db,tx,"wire_bytes",total.ToString(CultureInfo.InvariantCulture));tx.Commit();return new(count,received,added,after,next,total);
    }

    private static string StoreBootstrapPart724(SqliteConnection db,SqliteTransaction tx,JsonNode? value)
    {
        var content=Encoding.UTF8.GetBytes(value?.ToJsonString(CompactOptions)??"null");
        if(content.Length>BootstrapPartLimit724)throw new InvalidDataException("تتجاوز بيانات وصف التنزيل سعة جزء التخزين الآمن.");
        var sha=Hash(content);using var compressed=new MemoryStream();using(var gzip=new GZipStream(compressed,CompressionLevel.Optimal,true))gzip.Write(content);
        using var insert=PartsCommand403(db,tx,"INSERT OR IGNORE INTO workspace_parts311(sha256,data_gzip,bytes) VALUES($sha,$data,$bytes)",("$sha",sha),("$data",compressed.ToArray()),("$bytes",content.Length));insert.ExecuteNonQuery();return sha;
    }
    private static JsonObject NormalizeBootstrapRoot724(SqliteConnection db,SqliteTransaction tx,JsonObject database)
    {
        JsonNode? Section(JsonNode? value,string key)
        {
            if(value is JsonObject reference&&
                (reference.Count==1&&reference["$schoolPart311"] is JsonValue||reference.Count==2&&reference["$schoolArray311"] is JsonArray&&reference["$count311"] is JsonValue))return reference.DeepClone();
            if(value is JsonObject container&&key is "database" or "baseDatabase" or "_localSync302" or "_localSyncAck317" or "v12" or "settings" or "_localSyncV2" or "attachmentFiles748")
            {
                var result=new JsonObject();foreach(var field in container)result[field.Key]=Section(field.Value,field.Key);return result;
            }
            if(value is JsonArray rows&&rows.Count>0)
            {
                var ids=new JsonArray();
                for(var first=0;first<rows.Count;first+=RowsPerPart311)
                {
                    var page=new JsonArray();for(var index=first;index<Math.Min(first+RowsPerPart311,rows.Count);index++)page.Add(rows[index]?.DeepClone());
                    ids.Add(StoreBootstrapPart724(db,tx,page));
                }
                return new JsonObject{["$schoolArray311"]=ids,["$count311"]=rows.Count};
            }
            if(value is JsonObject||value is JsonValue scalar&&scalar.TryGetValue<string>(out var text)&&text.Length>1024)
            {
                // A non-container object is one established storage311 part.
                // Expand nested collection refs as metadata only, never media
                // bodies, so the part cannot contain another part/array marker.
                var plain=ExpandLazyMetadata723(db,tx,value);
                return new JsonObject{["$schoolPart311"]=StoreBootstrapPart724(db,tx,plain)};
            }
            return value?.DeepClone();
        }
        return Section(database,"database")!.AsObject();
    }
    private static JsonElement BootstrapMetadata724(SqliteConnection db,SqliteTransaction tx,JsonObject database,JsonElement account)
    {
        var settings=new JsonObject();var source=database["settings"] as JsonObject;
        foreach(var key in new[]{"schoolCode","fixedSchoolCode","demoOffline","workspaceOfficialAuthenticated","schoolName","name","syncUrl","syncApiUrl","syncV6","offlineAccount","managerCredential375","officeScoped","isScopedDevice","hybridLink435","hostedPrimary489","localWorkspace435"})
            if(source?.TryGetPropertyValue(key,out var value)==true)settings[key]=ExpandLazyMetadata723(db,tx,value)?.DeepClone();
        var extension=new JsonObject();var v12=database["v12"] as JsonObject;
        foreach(var key in new[]{"tenant","scopedBootstrap","scopedUsername","schoolLicenseUsage"})if(v12?.TryGetPropertyValue(key,out var value)==true)extension[key]=ExpandLazyMetadata723(db,tx,value)?.DeepClone();
        var metadata=new JsonObject{["settings"]=settings,["v12"]=extension,["users"]=new JsonArray(JsonNode.Parse(account.GetRawText()))};
        var bytes=Encoding.UTF8.GetBytes(metadata.ToJsonString(CompactOptions));if(bytes.Length>8*1024*1024)throw new InvalidDataException("وصف اعتماد التنزيل أكبر من الحد الآمن.");
        // Any blob in account/connection metadata cannot serve as identity.
        if(bytes.AsSpan().IndexOf("\"$schoolBlob303\""u8)>=0)throw new InvalidDataException("لا يمكن اعتماد مرجع مرفق كهوية حساب أو اتصال.");
        using var document=JsonDocument.Parse(bytes);return document.RootElement.Clone();
    }
    internal static BootstrapFinished724 CompleteBootstrap724(string databasePath,Func<JsonElement,bool> validManager)
    {
        using var db=Open(databasePath);using var tx=db.BeginTransaction();
        var root=JsonNode.Parse(BootstrapMeta724(db,tx,"metadata"))!.AsObject();
        using var manager=JsonDocument.Parse(BootstrapMeta724(db,tx,"manager"));
        if(manager.RootElement.ValueKind!=JsonValueKind.Object||!validManager(manager.RootElement))throw new InvalidDataException("لم يكتمل إثبات حساب الإدارة في الصفحات.");
        if(BootstrapMeta724(db,tx,"complete")=="1")
        {
            var remote=BootstrapMeta724(db,tx,"remote_manifest");return new(Hash(Encoding.UTF8.GetBytes(remote)),BootstrapMetadata724(db,tx,JsonNode.Parse(remote)!["database"]!.AsObject(),manager.RootElement));
        }
        var collections=new List<(string Path,int Expected,int Received)>();
        using(var q=PartsCommand403(db,tx,"SELECT path,expected,received FROM bootstrap_collections724 ORDER BY path"))using(var reader=q.ExecuteReader())while(reader.Read())collections.Add((reader.GetString(0),reader.GetInt32(1),reader.GetInt32(2)));
        foreach(var collection in collections)
        {
            if(collection.Expected!=collection.Received)throw new InvalidDataException("لم تكتمل جميع صفحات المدرسة.");
            var ids=new JsonArray();
            using(var q=PartsCommand403(db,tx,"SELECT page,sha FROM bootstrap_parts724 WHERE path=$path ORDER BY page",("$path",collection.Path)))using(var reader=q.ExecuteReader())
                while(reader.Read()){if(reader.GetInt32(0)!=ids.Count)throw new InvalidDataException("يوجد جزء مفقود في التنزيل المحفوظ.");ids.Add(reader.GetString(1));}
            if(ids.Count!=(collection.Expected+127L)/128)throw new InvalidDataException("عدد أجزاء التنزيل غير مطابق.");
            var parent=BootstrapObject724(root,JsonSerializer.Deserialize<string[]>(collection.Path)!,out var field);
            parent[field]=collection.Expected==0?new JsonArray():new JsonObject{["$schoolArray311"]=ids,["$count311"]=collection.Expected};
        }
        root=NormalizeBootstrapRoot724(db,tx,root);
        var encoded=Encoding.UTF8.GetBytes(new JsonObject{["$schoolSnapshot303"]=1,["$schoolStorage311"]=1,["database"]=root}.ToJsonString(CompactOptions));
        if(encoded.Length>32*1024*1024)throw new InvalidDataException("تجاوز بيان التنزيل سعة الحفظ المحلي.");
        CommitSnapshot403(db,tx,encoded,"{}"u8.ToArray(),BootstrapMeta724(db,tx,"school"),false,"bootstrap724");
        SetBootstrapMeta724(db,tx,"remote_manifest",Encoding.UTF8.GetString(encoded));SetBootstrapMeta724(db,tx,"complete","1");
        var metadata=BootstrapMetadata724(db,tx,root,manager.RootElement);tx.Commit();return new(Hash(encoded),metadata);
    }

    internal static BootstrapFinished724 PrepareBootstrapMount724(string databasePath,string signature,JsonElement overlay,string endpoint,string school,string username,string userId,string installation,string credential,string verifiedSharedKey,long revision)
    {
        using var db=Open(databasePath);using var tx=db.BeginTransaction();
        if(BootstrapMeta724(db,tx,"complete")!="1")throw new InvalidDataException("لم يكتمل تنزيل المدرسة قبل تجهيز فتحها.");
        var input=Encoding.UTF8.GetBytes(overlay.GetRawText());if(input.Length>256*1024)throw new InvalidDataException("وصف ربط الجهاز أكبر من الحد المسموح.");ValidateBootstrapJson724(overlay);
        var requestHash=Hash(Encoding.UTF8.GetBytes(signature+"\n"+overlay.GetRawText()));
        if(BootstrapMeta724(db,tx,"prepared")=="1")
        {
            if(BootstrapMeta724(db,tx,"prepare_hash")!=requestHash)throw new InvalidDataException("تغير طلب فتح المرحلة بعد اعتماده.");
            var selected=ReadPreparedBootstrap724(db,tx);return selected;
        }
        var remote=JsonNode.Parse(BootstrapMeta724(db,tx,"remote_manifest"))!.AsObject();var original=remote["database"]!.AsObject();var data=original.DeepClone().AsObject();
        static void Keys(JsonElement node,params string[] allowed)
        {if(node.ValueKind!=JsonValueKind.Object||node.EnumerateObject().Any(p=>!allowed.Contains(p.Name,StringComparer.Ordinal)))throw new InvalidDataException("لا يقبل ربط التنزيل تعديل سجلات المدرسة أو دفاتر الجهاز.");}
        static void Same(JsonElement node,string key,string expected)
        {if(BootstrapText724(node,key)!=expected)throw new InvalidDataException("وصف ربط التنزيل لا يطابق الاعتماد الأصلي.");}
        Keys(overlay,"settings","v12");var patch=overlay.GetProperty("settings");var vpatch=overlay.GetProperty("v12");Keys(vpatch,"tenant");var tenantPatch=vpatch.GetProperty("tenant");
        Keys(patch,"schoolCode","syncUrl","syncApiUrl","workspaceOfficialAuthenticated","offlineAccount","managerCredential375","syncV6","syncToken","fixedSecurityCode","hostedPrimary489");
        Same(patch,"schoolCode",school);Same(patch,"syncUrl",endpoint);Same(patch,"syncApiUrl",endpoint);
        if(!patch.TryGetProperty("workspaceOfficialAuthenticated",out var official)||official.ValueKind!=JsonValueKind.True)throw new InvalidDataException("المرحلة ليست مساحة مدرسة معتمدة.");
        var offline=patch.GetProperty("offlineAccount");Keys(offline,"username","userId","schoolId","endpoint","installationId","downloadedAt");
        Same(offline,"username",username.ToLowerInvariant());Same(offline,"userId",userId);Same(offline,"schoolId",school);Same(offline,"endpoint",endpoint);Same(offline,"installationId",installation);
        if(!DateTimeOffset.TryParse(BootstrapText724(offline,"downloadedAt"),CultureInfo.InvariantCulture,DateTimeStyles.None,out _))throw new InvalidDataException("تاريخ ربط التنزيل غير صالح.");
        var grant=patch.GetProperty("managerCredential375");Keys(grant,"credential","installationId","endpoint","schoolId","userId","username");
        Same(grant,"credential",credential);Same(grant,"installationId",installation);Same(grant,"endpoint",endpoint);Same(grant,"schoolId",school);Same(grant,"userId",userId);Same(grant,"username",username.ToLowerInvariant());
        var sync=patch.GetProperty("syncV6");Keys(sync,"endpoint","schoolId","token");Same(sync,"endpoint",endpoint);Same(sync,"schoolId",school);
        Keys(tenantPatch,"schoolId","endpoint","registered","revision","token");Same(tenantPatch,"schoolId",school);Same(tenantPatch,"endpoint",endpoint);
        if(tenantPatch.GetProperty("registered").ValueKind!=JsonValueKind.True||BootstrapInteger724(tenantPatch,"revision")!=revision)throw new InvalidDataException("مراجعة تنزيل المدرسة غير مطابقة.");
        var key=BootstrapText724(sync,"token");if(key.Length>0&&key!=verifiedSharedKey)throw new InvalidDataException("مفتاح المدرسة لا يطابق المفتاح الذي تحقق منه الخادم.");
        foreach(var (node,field) in new[]{(patch,"syncToken"),(patch,"fixedSecurityCode"),(tenantPatch,"token")})
            if(node.TryGetProperty(field,out var value)&& (value.ValueKind!=JsonValueKind.String||value.GetString()!=key||key.Length==0))throw new InvalidDataException("اختلف مفتاح المدرسة بين حقول ربط التنزيل.");
        if(key.Length>0&&(!patch.TryGetProperty("syncToken",out _)||!patch.TryGetProperty("fixedSecurityCode",out _)||!tenantPatch.TryGetProperty("token",out _)))throw new InvalidDataException("ربط مفتاح المدرسة غير مكتمل.");
        if(patch.TryGetProperty("hostedPrimary489",out var hosted)){Keys(hosted,"version","mode","schoolId","endpoint");Same(hosted,"schoolId",school);Same(hosted,"endpoint",endpoint);Same(hosted,"mode","hosted-primary489");if(BootstrapInteger724(hosted,"version")!=1)throw new InvalidDataException("ملف الاستضافة غير صالح.");}
        var settings=ExpandLazyMetadata723(db,tx,data["settings"])?.DeepClone() as JsonObject??throw new InvalidDataException("إعدادات التنزيل غير موجودة.");data["settings"]=settings;
        foreach(var field in new[]{"syncToken","fixedSecurityCode","managerCredential375","hostedDraft489"})settings.Remove(field);
        foreach(var field in patch.EnumerateObject())
        {
            if(field.Name=="syncV6")
            {var merged=settings["syncV6"] as JsonObject??new JsonObject();if(merged.Parent is null)settings["syncV6"]=merged;foreach(var item in field.Value.EnumerateObject())merged[item.Name]=JsonNode.Parse(item.Value.GetRawText());}
            else settings[field.Name]=JsonNode.Parse(field.Value.GetRawText());
        }
        var extension=data["v12"] as JsonObject??new JsonObject();if(extension.Parent is null)data["v12"]=extension;
        var tenant=ExpandLazyMetadata723(db,tx,extension["tenant"])?.DeepClone() as JsonObject??new JsonObject();extension["tenant"]=tenant;tenant.Remove("token");
        foreach(var field in tenantPatch.EnumerateObject())tenant[field.Name]=JsonNode.Parse(field.Value.GetRawText());
        var journal=new JsonObject{["endpoint"]=endpoint,["schoolId"]=school,["revision"]=revision,["signature"]=signature,["baseDatabase"]=original.DeepClone(),["changes"]=new JsonArray()};data["_localSync302"]=journal;
        data=NormalizeBootstrapRoot724(db,tx,data);
        var encoded=Encoding.UTF8.GetBytes(new JsonObject{["$schoolSnapshot303"]=1,["$schoolStorage311"]=1,["database"]=data}.ToJsonString(CompactOptions));
        if(encoded.Length>32*1024*1024)throw new InvalidDataException("تجاوز أساس التنزيل سعة البيان المحلي.");
        var rawJournal=new JsonObject{["_localSync302"]=new JsonObject{["endpoint"]=endpoint,["schoolId"]=school,["revision"]=revision,["changes"]=new JsonArray()}};
        BootstrapDisk724(databasePath,encoded.Length);CommitSnapshot403(db,tx,encoded,Encoding.UTF8.GetBytes(rawJournal.ToJsonString(CompactOptions)),school,false,"bootstrap724-bound");
        SetBootstrapMeta724(db,tx,"prepared","1");SetBootstrapMeta724(db,tx,"prepare_hash",requestHash);
        using var account=JsonDocument.Parse(BootstrapMeta724(db,tx,"manager"));var result=new BootstrapFinished724(Hash(encoded),BootstrapMetadata724(db,tx,data,account.RootElement));tx.Commit();return result;
    }
    private static BootstrapFinished724 ReadPreparedBootstrap724(SqliteConnection db,SqliteTransaction tx)
    {
        using var query=PartsCommand403(db,tx,"SELECT payload_json,sha256 FROM workspace_snapshot WHERE slot=1");using var reader=query.ExecuteReader();
        if(!reader.Read())throw new InvalidDataException("المرحلة المعتمدة غير موجودة.");var bytes=(byte[])reader[0];var sha=reader.GetString(1);reader.Close();if(Hash(bytes)!=sha)throw new InvalidDataException("تغيرت المرحلة المعتمدة.");
        using var account=JsonDocument.Parse(BootstrapMeta724(db,tx,"manager"));return new(sha,BootstrapMetadata724(db,tx,JsonNode.Parse(bytes)!["database"]!.AsObject(),account.RootElement));
    }
    internal static void SealBootstrap724(string databasePath)
    {
        using var db=Open(databasePath);
        using(var tx=db.BeginTransaction())
        {
            if(BootstrapMeta724(db,tx,"prepared")!="1")throw new InvalidDataException("لم يعتمد أساس مزامنة التنزيل.");
            using var drop=PartsCommand403(db,tx,"DROP TABLE bootstrap_meta724; DROP TABLE bootstrap_collections724; DROP TABLE bootstrap_rows724; DROP TABLE bootstrap_ids724; DROP TABLE bootstrap_parts724;");drop.ExecuteNonQuery();tx.Commit();
        }
        using var checkpoint=db.CreateCommand();checkpoint.CommandText="PRAGMA wal_checkpoint(TRUNCATE)";
        using(var reader=checkpoint.ExecuteReader())if(!reader.Read()||reader.GetInt32(0)!=0)throw new IOException("تعذر إغلاق سجل مرحلة التنزيل قبل نشرها.");
        checkpoint.CommandText="PRAGMA journal_mode=DELETE";if(!string.Equals(Convert.ToString(checkpoint.ExecuteScalar()),"delete",StringComparison.OrdinalIgnoreCase))throw new IOException("تعذر إغلاق قاعدة مرحلة التنزيل.");
    }
    internal static (string School,string SnapshotSha) ReadBootstrapPublication724(string databasePath)
    {
        using var db=OpenReadOnly723(databasePath);using var query=db.CreateCommand();
        query.CommandText="SELECT length(payload_json),payload_json,sha256,school_id,is_demo FROM workspace_snapshot WHERE slot=1";
        using var reader=query.ExecuteReader();
        if(!reader.Read()||reader.GetInt64(0)>32L*1024*1024||reader.GetInt32(4)!=0)throw new InvalidDataException("إيصال نشر المدرسة غير مكتمل.");
        var bytes=(byte[])reader[1];var sha=reader.GetString(2);var school=reader.GetString(3);
        if(!IsStorage311(bytes)||!string.Equals(Hash(bytes),sha,StringComparison.OrdinalIgnoreCase))throw new InvalidDataException("بصمة قاعدة النشر غير مطابقة.");
        return(school,sha.ToLowerInvariant());
    }
}
