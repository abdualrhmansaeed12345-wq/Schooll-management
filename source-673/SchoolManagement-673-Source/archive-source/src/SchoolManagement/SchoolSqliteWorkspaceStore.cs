using System;
using System.Buffers;
using System.IO;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json.Nodes;
using System.Text.Json;
using System.Text.Encodings.Web;
using System.IO.Compression;
using System.Collections.Generic;
using System.Linq;
using Microsoft.Data.Sqlite;

namespace SchoolManagement.Mobile;

internal static partial class SchoolSqliteWorkspaceStore
{
    private const int HistoryLimit = 5;
    private const int RowsPerPart311 = 128;
    // Hashes only: no school records or image bytes are retained in this cache.
    // A cache hit must still find the content-addressed part in this transaction.
    private static readonly Dictionary<string,(string Sha,int Bytes)> PartCache403 = new(StringComparer.Ordinal);
    private static readonly Queue<string> PartCacheOrder403 = new();
    // Verified reference hashes only, bounded across all workspaces. The key
    // includes the current compressed bytes and length, so changing/corrupting
    // a stored part cannot reuse a previous successful reference scan.
    private static readonly Dictionary<string,(string[] Blobs,string[] Parts)> ReferenceCache403 = new(StringComparer.Ordinal);
    private static readonly Queue<string> ReferenceCacheOrder403 = new();
    private static int ReferenceCacheSize403;

    public static string DatabaseFileName(string legacyJsonFileName)
        => Path.GetFileNameWithoutExtension(legacyJsonFileName) + ".db3";

    public static string DatabasePath(string appDataDirectory, string legacyJsonFileName)
        => Path.Combine(appDataDirectory, DatabaseFileName(legacyJsonFileName));

    public static bool Exists(string databasePath)
        => File.Exists(databasePath) && new FileInfo(databasePath).Length > 0;

    public static byte[]? TryRead(string databasePath, long maximumHydratedBytes = long.MaxValue)
    {
        if (!Exists(databasePath)) return null;
        SQLitePCL.Batteries_V2.Init();
        using var db = Open(databasePath);
        EnsureSchema(db);
        using var command = db.CreateCommand();
        command.CommandText = "SELECT length(payload_json), payload_json, sha256 FROM workspace_snapshot WHERE slot=1 LIMIT 1";
        using var reader = command.ExecuteReader();
        if (!reader.Read()) return null;
        CheckHydration387(reader.GetInt64(0), maximumHydratedBytes);
        var bytes = (byte[])reader[1];
        var expected = reader.GetString(2);
        reader.Close();
        if (!string.Equals(Hash(bytes), expected, StringComparison.OrdinalIgnoreCase))
            return TryReadLatestHistory(databasePath, maximumHydratedBytes) ?? throw new InvalidDataException("فشل التحقق من سلامة بيانات SQLite المحلية والنسخ الداخلية.");
        var full = DecodePayload(db, bytes, maximumHydratedBytes);
        if (!IsStorage311(bytes))
        {
            // Optimization must never turn a verified readable school into an
            // empty workspace when a recovery backup cannot be written (e.g. disk full).
            try { MigrateStorage311(db); }
            catch(Exception ex) when(ex is IOException || ex is SqliteException || ex is JsonException)
            { System.Diagnostics.Trace.WriteLine("SQLite storage311 upgrade deferred: "+ex.GetType().Name+"; verified data remains readable."); }
        }
        return full;
    }

    public static byte[]? TryReadLatestHistory(string databasePath, long maximumHydratedBytes = long.MaxValue)
    {
        if (!Exists(databasePath)) return null;
        SQLitePCL.Batteries_V2.Init();
        using var db = Open(databasePath);
        EnsureSchema(db);
        using var command = db.CreateCommand();
        command.CommandText = "SELECT length(payload_json), payload_json, sha256 FROM workspace_snapshot_history ORDER BY id DESC LIMIT 5";
        using var reader = command.ExecuteReader();
        var candidates = new List<byte[]>();
        while (reader.Read())
        {
            CheckHydration387(reader.GetInt64(0), maximumHydratedBytes);
            var bytes = (byte[])reader[1];
            if (string.Equals(Hash(bytes), reader.GetString(2), StringComparison.OrdinalIgnoreCase)) candidates.Add(bytes);
        }
        reader.Close();
        foreach (var bytes in candidates)
        {
            try { return DecodePayload(db, bytes, maximumHydratedBytes); }
            catch (HydrationLimit387Exception) { throw; }
            catch (InvalidDataException) { /* Try the preceding verified recovery snapshot. */ }
        }
        return null;
    }

    public static string Save(string databasePath, ReadOnlyMemory<byte> bytes, string schoolId, bool isDemo, string sequence)
    {
        if (bytes.IsEmpty) throw new InvalidDataException("لا توجد بيانات لحفظها في SQLite.");
        RejectLazyJson723(bytes.Span);
        Directory.CreateDirectory(Path.GetDirectoryName(Path.GetFullPath(databasePath))!);
        SQLitePCL.Batteries_V2.Init();
        using var db = Open(databasePath);
        EnsureSchema(db);
        BackupBeforeStorage311(db);
        using var tx = db.BeginTransaction();
        var encoded = EncodePayload(db, tx, bytes);
        var reclaim = CommitSnapshot403(db, tx, encoded, bytes, schoolId, isDemo, sequence);
        tx.Commit();
        ReclaimSpace311(db, reclaim);
        return Hash(encoded);
    }

    // Full and partial local saves share the same history, Outbox and commit.
    // The caller supplies exact raw journal fields for Outbox validation.
    private static bool CommitSnapshot403(SqliteConnection db, SqliteTransaction tx, byte[] encoded, ReadOnlyMemory<byte> bytes, string schoolId, bool isDemo, string sequence, bool verifyRetainedParts403 = false, bool outboxSaved408 = false)
    {
        var hash = Hash(encoded);
        CommitRestoreQuarantine512(db, tx, encoded, schoolId, isDemo);
        // Outbox identities/ACKs retain their existing canonical wire format. The
        // storage manifest is never sent to PHP or mistaken for a sync operation.
        // Legacy Outbox needs its exact changes, not unrelated history/baselines.
        // ACK317 still receives the original raw JSON in the same transaction.
        if (!outboxSaved408)
        {
            var packed = JsonNode.Parse(encoded)!;
            var packedRoot = packed["$schoolSnapshot303"] != null ? packed["database"]! : packed;
            var outboxProjection = new JsonObject { ["$schoolSnapshot303"]=1, ["$schoolStorage311"]=1,
                ["database"]=new JsonObject { ["_localSync302"]=new JsonObject { ["changes"]=packedRoot["_localSync302"]?["changes"]?.DeepClone() } } };
            var outboxPayload = ExpandSnapshot311(db, tx, Encoding.UTF8.GetBytes(outboxProjection.ToJsonString(CompactOptions)));
            SchoolSqliteSyncOutbox.Save(db, tx, bytes, outboxPayload, schoolId, isDemo, sequence);
        }

        string? currentHash = null;
        byte[]? currentBytes = null;
        string currentSequence = "";
        string currentSavedUtc = "";
        using (var current = db.CreateCommand())
        {
            current.Transaction = tx;
            current.CommandText = "SELECT payload_json, sha256, sequence, saved_utc FROM workspace_snapshot WHERE slot=1 LIMIT 1";
            using var reader = current.ExecuteReader();
            if (reader.Read())
            {
                currentBytes = (byte[])reader[0];
                currentHash = reader.GetString(1);
                currentSequence = reader.GetString(2);
                currentSavedUtc = reader.GetString(3);
            }
        }

        if (currentBytes != null && !string.Equals(Hash(currentBytes), currentHash, StringComparison.OrdinalIgnoreCase))
            throw new InvalidDataException("فشل التحقق من النسخة الحالية؛ لم تُستبدل بيانات المدرسة.");
        var oldEncoded = currentBytes is null ? null : EncodePayload(db, tx, currentBytes);
        if (oldEncoded != null && !string.Equals(Hash(oldEncoded), hash, StringComparison.OrdinalIgnoreCase))
        {
            using var history = db.CreateCommand();
            history.Transaction = tx;
            history.CommandText = @"INSERT INTO workspace_snapshot_history(saved_utc,sequence,sha256,payload_json)
                                    VALUES($saved,$sequence,$sha,$payload)";
            history.Parameters.AddWithValue("$saved", currentSavedUtc.Length == 0 ? DateTimeOffset.UtcNow.ToString("O") : currentSavedUtc);
            history.Parameters.AddWithValue("$sequence", currentSequence);
            history.Parameters.AddWithValue("$sha", Hash(oldEncoded));
            history.Parameters.Add("$payload", SqliteType.Blob).Value = oldEncoded;
            history.ExecuteNonQuery();
        }

        using (var upsert = db.CreateCommand())
        {
            upsert.Transaction = tx;
            upsert.CommandText = @"INSERT INTO workspace_snapshot(slot,school_id,is_demo,sequence,saved_utc,sha256,payload_json)
                                  VALUES(1,$school,$demo,$sequence,$saved,$sha,$payload)
                                  ON CONFLICT(slot) DO UPDATE SET school_id=$school,is_demo=$demo,sequence=$sequence,
                                      saved_utc=$saved,sha256=$sha,payload_json=$payload";
            upsert.Parameters.AddWithValue("$school", schoolId ?? "");
            upsert.Parameters.AddWithValue("$demo", isDemo ? 1 : 0);
            upsert.Parameters.AddWithValue("$sequence", sequence ?? "0");
            upsert.Parameters.AddWithValue("$saved", DateTimeOffset.UtcNow.ToString("O"));
            upsert.Parameters.AddWithValue("$sha", hash);
            upsert.Parameters.Add("$payload", SqliteType.Blob).Value = encoded;
            upsert.ExecuteNonQuery();
        }

        using (var meta = db.CreateCommand())
        {
            meta.Transaction = tx;
            meta.CommandText = @"INSERT INTO app_meta(key,value) VALUES('schema_version','1')
                                 ON CONFLICT(key) DO UPDATE SET value='1';";
            meta.ExecuteNonQuery();
        }

        using (var trim = db.CreateCommand())
        {
            trim.Transaction = tx;
            trim.CommandText = @"DELETE FROM workspace_snapshot_history
                                 WHERE id NOT IN (SELECT id FROM workspace_snapshot_history ORDER BY id DESC LIMIT $limit)";
            trim.Parameters.AddWithValue("$limit", HistoryLimit);
            trim.ExecuteNonQuery();
        }

        ConvertHistory(db, tx);
        var movedDocuments = ExternalizeLegacyDocuments(db, tx);
        PruneBlobs(db, tx, verifyRetainedParts403);
        PruneParts311(db, tx);
        MarkStorage311(db, tx);
        return movedDocuments > 0 || currentBytes != null && !IsStorage311(currentBytes);
    }

    public static void ImportLegacyIfNeeded(string databasePath, byte[] bytes, string schoolId, bool isDemo, string sourceJsonPath)
    {
        if (Exists(databasePath))
        {
            try { if (TryRead(databasePath) is { Length: > 0 }) return; }
            catch
            {
                QuarantineCorruptDatabase(databasePath);
            }
        }
        BackupLegacyJson(sourceJsonPath);
        Save(databasePath, bytes, schoolId, isDemo, "legacy-import");
        var check = QuickCheck(databasePath);
        if (!string.Equals(check, "ok", StringComparison.OrdinalIgnoreCase))
            throw new InvalidDataException("فشل فحص SQLite بعد استيراد قاعدة JSON القديمة: " + check);
    }

    public static void BackupLegacyJson(string sourceJsonPath)
    {
        if (string.IsNullOrWhiteSpace(sourceJsonPath) || !File.Exists(sourceJsonPath)) return;
        var appData = Path.GetDirectoryName(Path.GetFullPath(sourceJsonPath))!;
        var backupDirectory = Path.Combine(appData, "LegacyJsonBackups");
        Directory.CreateDirectory(backupDirectory);
        var baseName = Path.GetFileName(sourceJsonPath);
        var destination = Path.Combine(backupDirectory, baseName + ".before-sqlite.json");
        if (!File.Exists(destination)) File.Copy(sourceJsonPath, destination, false);
        var bak = sourceJsonPath + ".bak";
        if (File.Exists(bak))
        {
            var bakDestination = Path.Combine(backupDirectory, Path.GetFileName(bak) + ".before-sqlite.json");
            if (!File.Exists(bakDestination)) File.Copy(bak, bakDestination, false);
        }
    }

    private static void QuarantineCorruptDatabase(string databasePath)
    {
        if (!File.Exists(databasePath)) return;
        var directory = Path.Combine(Path.GetDirectoryName(Path.GetFullPath(databasePath))!, "SqliteRecovery");
        Directory.CreateDirectory(directory);
        var stamp = DateTimeOffset.UtcNow.ToString("yyyyMMdd-HHmmss");
        foreach (var suffix in new[] { "", "-wal", "-shm" })
        {
            var source = databasePath + suffix;
            if (!File.Exists(source)) continue;
            var destination = Path.Combine(directory, Path.GetFileName(databasePath) + ".corrupt-" + stamp + suffix);
            File.Move(source, destination, false);
        }
    }

    public static void CopySnapshot(string sourceDatabasePath, string targetDatabasePath, string schoolId, bool isDemo)
    {
        var bytes = TryRead(sourceDatabasePath);
        if (bytes == null || bytes.Length == 0) return;
        Save(targetDatabasePath, bytes, schoolId, isDemo, "workspace-copy");
    }

    public static string QuickCheck(string databasePath)
    {
        if (!Exists(databasePath)) return "missing";
        SQLitePCL.Batteries_V2.Init();
        using var db = Open(databasePath);
        EnsureSchema(db);
        using var command = db.CreateCommand();
        command.CommandText = "PRAGMA quick_check;";
        return Convert.ToString(command.ExecuteScalar()) ?? "unknown";
    }

    internal static SqliteConnection CreateFileConnection726(SqliteConnectionStringBuilder options)
    {
        // The default Win32 VFS also needs room for SQLite's journal suffix.
        if (OperatingSystem.IsWindows() && options.DataSource.Length >= 240)
        {
            var path = Path.GetFullPath(options.DataSource);
            if (!path.StartsWith(@"\\?\", StringComparison.Ordinal) &&
                !path.StartsWith(@"\\.\", StringComparison.Ordinal))
                path = path.StartsWith(@"\\", StringComparison.Ordinal)
                    ? @"\\?\UNC\" + path[2..] : @"\\?\" + path;
            options.DataSource = path;
            options.Vfs = "win32-longpath";
        }
        return new SqliteConnection(options.ToString());
    }

    private static SqliteConnection Open(string databasePath)
    {
        var connection = CreateFileConnection726(new SqliteConnectionStringBuilder
        {
            DataSource = Path.GetFullPath(databasePath),
            Mode = SqliteOpenMode.ReadWriteCreate,
            Cache = SqliteCacheMode.Shared,
            Pooling = false,
            DefaultTimeout = 10
        });
        connection.Open();
        using var pragmas = connection.CreateCommand();
        pragmas.CommandText = "PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL; PRAGMA foreign_keys=ON; PRAGMA busy_timeout=10000;";
        pragmas.ExecuteNonQuery();
        return connection;
    }

    private static void EnsureSchema(SqliteConnection db)
    {
        using var command = db.CreateCommand();
        command.CommandText = @"
            CREATE TABLE IF NOT EXISTS app_meta(
                key TEXT PRIMARY KEY,
                value TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS workspace_blobs303(sha256 TEXT PRIMARY KEY, data_gzip BLOB NOT NULL, bytes INTEGER NOT NULL);
            CREATE INDEX IF NOT EXISTS ix_workspace_inline_blobs ON workspace_blobs303(sha256) WHERE length(data_gzip)>0;
            CREATE TABLE IF NOT EXISTS workspace_parts311(sha256 TEXT PRIMARY KEY, data_gzip BLOB NOT NULL, bytes INTEGER NOT NULL);
            CREATE TABLE IF NOT EXISTS workspace_snapshot(
                slot INTEGER PRIMARY KEY CHECK(slot=1),
                school_id TEXT NOT NULL DEFAULT '',
                is_demo INTEGER NOT NULL DEFAULT 0,
                sequence TEXT NOT NULL DEFAULT '0',
                saved_utc TEXT NOT NULL,
                sha256 TEXT NOT NULL,
                payload_json BLOB NOT NULL
            );
            CREATE TABLE IF NOT EXISTS workspace_snapshot_history(
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                saved_utc TEXT NOT NULL,
                sequence TEXT NOT NULL,
                sha256 TEXT NOT NULL,
                payload_json BLOB NOT NULL
            );
            CREATE INDEX IF NOT EXISTS ix_workspace_history_saved ON workspace_snapshot_history(saved_utc DESC);
        ";
        command.ExecuteNonQuery();
        SchoolSqliteSyncOutbox.EnsureSchema(db);
    }


    private static readonly JsonSerializerOptions CompactOptions = new() { Encoder = JavaScriptEncoder.UnsafeRelaxedJsonEscaping };
    private static byte[] EncodePayload(SqliteConnection db, SqliteTransaction tx, ReadOnlyMemory<byte> bytes)
    {
        // A read-only JSON document avoids allocating and deep-cloning the entire
        // immutable transmission journal on every status checkpoint. The storage
        // format, content hashes, 128-row pages and transaction remain unchanged.
        using var document = JsonDocument.Parse(bytes);
        var root = document.RootElement;
        if(root.ValueKind==JsonValueKind.Null)throw new InvalidDataException("Invalid database JSON.");
        if(root.ValueKind==JsonValueKind.Object&&root.TryGetProperty("$schoolStorage311",out var storage)&&storage.GetInt32()==1)
        {
            if (System.Runtime.InteropServices.MemoryMarshal.TryGetArray(bytes,out var original) && original.Array is not null && original.Offset==0 && original.Count==original.Array.Length) return original.Array;
            return bytes.ToArray();
        }
        var data=root.ValueKind==JsonValueKind.Object&&root.TryGetProperty("$schoolSnapshot303",out var snapshot)&&snapshot.GetInt32()==1?root.GetProperty("database"):root;
        return EncodeDatabase751(db, tx, data, "database");
    }

    private static byte[] EncodeDatabase751(SqliteConnection db, SqliteTransaction tx, JsonElement data, string rootField)
    {
        var writerOptions=new JsonWriterOptions { Encoder=JavaScriptEncoder.UnsafeRelaxedJsonEscaping };
        var storedParts=new HashSet<string>(StringComparer.Ordinal);
        var storedDocuments=new HashSet<string>(StringComparer.Ordinal);
        var documentVisits403=0;
        bool IsDocument(JsonElement node,out string? text)
        {
            text=node.ValueKind==JsonValueKind.String?node.GetString():null;
            return text is {Length:>0}&&text.StartsWith("data:",StringComparison.Ordinal)&&text.Contains(";base64,",StringComparison.Ordinal);
        }
        IEnumerable<JsonProperty> Properties(JsonElement node)
        {
            var names=new HashSet<string>(StringComparer.Ordinal);
            foreach(var property in node.EnumerateObject())
            {
                if(!names.Add(property.Name))throw new InvalidDataException("Duplicate database JSON property.");
                yield return property;
            }
        }
        void WriteValue(Utf8JsonWriter writer,JsonElement node,string? field650=null)
        {
            if(IsDocument(node,out var text) || (field650 == "payloadJson" && text is { Length: >= 65536 }))
            {
                documentVisits403++;
                var content=Encoding.UTF8.GetBytes(text!);var sha=Hash(content);
                if(storedDocuments.Add(sha))StoreDocument(db,sha,content);
                using var command = db.CreateCommand(); command.Transaction = tx;
                command.CommandText = "INSERT OR IGNORE INTO workspace_blobs303(sha256,data_gzip,bytes) VALUES($sha,$data,$bytes)";
                command.Parameters.AddWithValue("$sha",sha); command.Parameters.Add("$data",SqliteType.Blob).Value=Array.Empty<byte>(); command.Parameters.AddWithValue("$bytes",content.Length); command.ExecuteNonQuery();
                writer.WriteStartObject();writer.WriteString("$schoolBlob303",sha);writer.WriteEndObject();return;
            }
            if(node.ValueKind==JsonValueKind.Object){writer.WriteStartObject();foreach(var property in Properties(node)){writer.WritePropertyName(property.Name);WriteValue(writer,property.Value,property.Name);}writer.WriteEndObject();}
            else if(node.ValueKind==JsonValueKind.Array){writer.WriteStartArray();foreach(var item in node.EnumerateArray())WriteValue(writer,item);writer.WriteEndArray();}
            else node.WriteTo(writer);
        }
        string StorePart(Action<Utf8JsonWriter> write,string? sourceHash403=null)
        {
            (string Sha,int Bytes) cached403=default;
            if(sourceHash403!=null)lock(PartCache403)PartCache403.TryGetValue(sourceHash403,out cached403);
            if(cached403.Sha!=null)
            {
                using var existing=db.CreateCommand();existing.Transaction=tx;existing.CommandText="SELECT bytes FROM workspace_parts311 WHERE sha256=$sha";existing.Parameters.AddWithValue("$sha",cached403.Sha);
                var length=existing.ExecuteScalar();
                if(length!=null){if(Convert.ToInt64(length)!=cached403.Bytes)throw new InvalidDataException("حجم جزء البيانات غير مطابق لبصمته.");storedParts.Add(cached403.Sha);return cached403.Sha;}
            }
            var documentsBefore403=documentVisits403;
            using var stream=new MemoryStream();using(var writer=new Utf8JsonWriter(stream,writerOptions))write(writer);
            var content=stream.ToArray();var sha=Hash(content);
            if(storedParts.Add(sha))
            {
                using var existing=db.CreateCommand();existing.Transaction=tx;existing.CommandText="SELECT bytes FROM workspace_parts311 WHERE sha256=$sha";existing.Parameters.AddWithValue("$sha",sha);
                var length=existing.ExecuteScalar();if(length is not null&&Convert.ToInt64(length)!=content.Length)throw new InvalidDataException("حجم جزء البيانات غير مطابق لبصمته.");
                if(length is null)
                {
                    using var compressed=new MemoryStream();using(var gzip=new GZipStream(compressed,CompressionLevel.Optimal,true))gzip.Write(content);
                    using var insert=db.CreateCommand();insert.Transaction=tx;insert.CommandText="INSERT INTO workspace_parts311(sha256,data_gzip,bytes) VALUES($sha,$data,$bytes)";
                    insert.Parameters.AddWithValue("$sha",sha);insert.Parameters.Add("$data",SqliteType.Blob).Value=compressed.ToArray();insert.Parameters.AddWithValue("$bytes",content.Length);insert.ExecuteNonQuery();
                }
            }
            // Pages containing documents always take WriteValue: it verifies or
            // recreates the document file before committing its reference.
            if(sourceHash403!=null&&documentVisits403==documentsBefore403)lock(PartCache403)
            {
                if(!PartCache403.ContainsKey(sourceHash403))
                {
                    while(PartCache403.Count>=16384)PartCache403.Remove(PartCacheOrder403.Dequeue());
                    PartCacheOrder403.Enqueue(sourceHash403);
                }
                PartCache403[sourceHash403]=(sha,content.Length);
            }
            return sha;
        }
        void WriteSection(Utf8JsonWriter writer,JsonElement node,string key)
        {
            if(node.ValueKind==JsonValueKind.Object&&key is "database" or "baseDatabase" or "_localSync302" or "_localSyncAck317" or "v12" or "settings" or "_localSyncV2" or "attachmentFiles748")
            {
                writer.WriteStartObject();foreach(var property in Properties(node)){writer.WritePropertyName(property.Name);WriteSection(writer,property.Value,property.Name);}writer.WriteEndObject();return;
            }
            if(node.ValueKind==JsonValueKind.Array&&node.GetArrayLength()>0)
            {
                writer.WriteStartObject();writer.WritePropertyName("$schoolArray311");writer.WriteStartArray();
                var page=new List<JsonElement>(RowsPerPart311);
                void Flush(){if(page.Count==0)return;using var keyHash=IncrementalHash.CreateHash(HashAlgorithmName.SHA256);keyHash.AppendData("["u8);
                    for(var i=0;i<page.Count;i++){if(i!=0)keyHash.AppendData(","u8);AppendDigest720(keyHash,Encoding.UTF8.GetBytes(page[i].GetRawText()));}
                    keyHash.AppendData("]"u8);var sourceHash403=Convert.ToHexString(keyHash.GetHashAndReset()).ToLowerInvariant();writer.WriteStringValue(StorePart(part=>{part.WriteStartArray();foreach(var item in page)WriteValue(part,item);part.WriteEndArray();},sourceHash403));page.Clear();}
                foreach(var item in node.EnumerateArray()){page.Add(item);if(page.Count==RowsPerPart311)Flush();}Flush();
                writer.WriteEndArray();writer.WriteNumber("$count311",node.GetArrayLength());writer.WriteEndObject();return;
            }
            if(node.ValueKind==JsonValueKind.Object||node.ValueKind==JsonValueKind.String&&(IsDocument(node,out var text)||(text?.Length??0)>1024))
            {
                writer.WriteStartObject();writer.WriteString("$schoolPart311",StorePart(part=>WriteValue(part,node),Hash(Encoding.UTF8.GetBytes(node.GetRawText()))));writer.WriteEndObject();return;
            }
            WriteValue(writer,node);
        }
        using var result=new MemoryStream();
        using(var writer=new Utf8JsonWriter(result,writerOptions)){writer.WriteStartObject();writer.WriteNumber("$schoolSnapshot303",1);writer.WriteNumber("$schoolStorage311",1);writer.WritePropertyName("database");WriteSection(writer,data,rootField);writer.WriteEndObject();}
        return result.ToArray();
    }
    internal sealed class HydrationLimit387Exception : IOException
    { internal HydrationLimit387Exception() : base("تجاوزت البيانات ميزانية تجهيز الواجهة؛ الأصل محفوظ. صدّر نسخة كاملة من شاشة الاسترداد دون مسح التطبيق.") { } }
    private static void CheckHydration387(long bytes, long maximum)
    { if (bytes < 0 || maximum < 1 || bytes > maximum) throw new HydrationLimit387Exception(); }
    private sealed class HydrationBudget387(long maximum)
    {
        private long _remaining = maximum;
        internal void Charge(long bytes) { CheckHydration387(bytes, _remaining); _remaining -= bytes; }
    }
    // Export a verified current snapshot without constructing the complete UTF-8 output on the managed heap.
    internal static void WriteVerified720(string path, Stream output, long maximum)
    {
        if (!Exists(path)) throw new InvalidDataException("لم توجد بيانات المدرسة.");
        SQLitePCL.Batteries_V2.Init();
        using var db=Open(path);
        using var tx=db.BeginTransaction(deferred:true);
        using var query=db.CreateCommand();query.Transaction=tx;
        query.CommandText="SELECT payload_json,sha256 FROM workspace_snapshot WHERE slot=1";
        byte[] packed; string sha;
        using(var reader=query.ExecuteReader())
        {
            if(!reader.Read())throw new InvalidDataException("لم توجد لقطة مدرسة محفوظة.");
            packed=(byte[])reader[0];sha=reader.GetString(1);
        }
        if(!string.Equals(Hash(packed),sha,StringComparison.OrdinalIgnoreCase))throw new InvalidDataException("فشل التحقق من بصمة لقطة المدرسة.");
        using var bounded = new LimitedOutput720(output,maximum);
        if(IsStorage311(packed))
        {
            var budget=new HydrationBudget387(checked(maximum + Math.Min(maximum/8,32L*1024*1024)));
            budget.Charge(packed.LongLength);
            DecodeStorage403(db,packed,budget,maximum,tx,destination720:bounded);
        }
        else bounded.Write(DecodePayload(db,packed,maximum));
    }
    private sealed class LimitedOutput720(Stream destination,long maximum) : Stream
    {
        private long written;
        public override void Write(ReadOnlySpan<byte> data)
        {
            CheckHydration387(checked(written+data.Length),maximum);
            destination.Write(data);written+=data.Length;
        }
        public override void Write(byte[] buffer,int offset,int count)=>Write(buffer.AsSpan(offset,count));
        public override void Flush()=>destination.Flush();
        public override bool CanRead=>false;
        public override bool CanSeek=>false;
        public override bool CanWrite=>true;
        public override long Length=>written;
        public override long Position {get=>written;set=>throw new NotSupportedException();}
        public override int Read(byte[] buffer,int offset,int count)=>throw new NotSupportedException();
        public override long Seek(long offset,SeekOrigin origin)=>throw new NotSupportedException();
        public override void SetLength(long length)=>throw new NotSupportedException();
    }

    private static byte[] DecodePayload(SqliteConnection db, byte[] bytes, long maximumHydratedBytes = long.MaxValue)
    {
        var budget=new HydrationBudget387(maximumHydratedBytes);budget.Charge(bytes.LongLength);
        if(IsStorage311(bytes))return DecodeStorage403(db,bytes,budget,maximumHydratedBytes);
        bytes=ExpandSnapshot311(db,null,bytes,budget);
        var root=JsonNode.Parse(bytes);
        if(root is not JsonObject envelope || envelope["$schoolSnapshot303"]?.GetValue<int>() != 1)return bytes;
        var cache=new Dictionary<string,string>(StringComparer.Ordinal);
        JsonNode? Unpack(JsonNode? node)
        {
            if(node is JsonObject marker && marker.Count == 1 && marker["$schoolBlob303"] is JsonValue value)
            {
                var sha=value.GetValue<string>();
                using(var estimate=db.CreateCommand()) { estimate.CommandText="SELECT bytes FROM workspace_blobs303 WHERE sha256=$sha";estimate.Parameters.AddWithValue("$sha",sha);var length=estimate.ExecuteScalar();if(length==null)throw new InvalidDataException("Missing local document reference.");budget.Charge(Convert.ToInt64(length)); }
                if(!cache.TryGetValue(sha,out var text)){
                    using var command=db.CreateCommand();command.CommandText="SELECT data_gzip,bytes FROM workspace_blobs303 WHERE sha256=$sha";command.Parameters.AddWithValue("$sha",sha);
                    using var reader=command.ExecuteReader();if(!reader.Read())throw new InvalidDataException("Missing local document: "+sha);
                    var legacy = (byte[])reader[0];var length = reader.GetInt64(1);
                    reader.Close();
                    byte[] data;
                    var path = DocumentPath(db,sha);
                    if (File.Exists(path)) { using var file=File.OpenRead(path);data=ReadDocument(file,length,sha); }
                    else if (legacy.Length > 0) { using var memory=new MemoryStream(legacy);data=ReadDocument(memory,length,sha); }
                    else throw new InvalidDataException("تعذر العثور على مرفق محلي. استعد مجلد المرفقات مع قاعدة البيانات أو استخدم النسخة الاحتياطية الكاملة. المرجع: " + sha[..12]);
                    text=Encoding.UTF8.GetString(data);cache[sha]=text;
                }
                return JsonValue.Create(text);
            }
            if(node is JsonObject obj){var keys=new List<string>();foreach(var item in obj)keys.Add(item.Key);foreach(var key in keys){var child=obj[key];var full=Unpack(child);if(!ReferenceEquals(child,full))obj[key]=full;}}
            else if(node is JsonArray array)for(var i=0;i<array.Count;i++){var child=array[i];var full=Unpack(child);if(!ReferenceEquals(child,full))array[i]=full;}
            return node;
        }
        var result=Encoding.UTF8.GetBytes(Unpack(envelope["database"])!.ToJsonString(CompactOptions));CheckHydration387(result.LongLength,maximumHydratedBytes);return result;
    }

    // Read each verified 128-row page directly to the output. Building a full
    // JsonNode tree, cloning its pages, serializing it and parsing it again was
    // proportional to the entire history several times before the UI could open.
    // The stored format, per-reference hydration budget and SHA checks are unchanged.
    private static byte[] DecodeStorage403(SqliteConnection db,byte[] bytes,HydrationBudget387 budget,long maximum,SqliteTransaction? transaction = null, bool expandRootParts = true, Stream? destination720 = null, Dictionary<string,long>? lazyBlobs723 = null, Action<long>? progressBytes723 = null, Dictionary<string,LazyTextProof724>? lazyTextProofs724 = null, Dictionary<string,UiArrayPage725>? lazyArrays725 = null, Func<string,long>? pageBlobLength = null)
    {
        using var envelope=JsonDocument.Parse(bytes);
        if(!envelope.RootElement.TryGetProperty("database",out var database)||database.ValueKind==JsonValueKind.Null)
            throw new InvalidDataException("قاعدة البيانات المحفوظة غير مكتملة.");
        using var output=destination720 == null ? new HydrationStream403(maximum) : null;
        using var writer=new Utf8JsonWriter(destination720 ?? output!,new JsonWriterOptions { Encoder=JavaScriptEncoder.UnsafeRelaxedJsonEscaping });
        var inspector403=new JsonPartInspection403();
        // A full read still has an output budget. Keeping every decoded page
        // and attachment as well doubled retained history during startup.
        // These caches are local to this verified read, bounded by bytes; every
        // reference continues to charge the hydration budget even on a hit.
        var parts=new ReadCache406(4 * 1024 * 1024);
        var documents=new ReadCache406(4 * 1024 * 1024);
        using var partQuery403=db.CreateCommand();partQuery403.Transaction=transaction;
        partQuery403.CommandText="SELECT bytes,data_gzip FROM workspace_parts311 WHERE sha256=$sha";
        var partParameter403=partQuery403.Parameters.Add("$sha",SqliteType.Text);partQuery403.Prepare();

        byte[] Part(string sha)
        {
            if(parts.TryGetValue(sha,out var cached)){budget.Charge(cached.LongLength);return cached;}
            if(sha.Length!=64)throw new InvalidDataException("مرجع جزء البيانات غير صالح.");
            partParameter403.Value=sha;
            using var reader=partQuery403.ExecuteReader();if(!reader.Read())throw new InvalidDataException("Missing local data part.");
            var length=reader.GetInt64(0);budget.Charge(length);
            var compressed=(byte[])reader[1];reader.Close();var data=DecodeStoredPart403(compressed,length,sha);parts.Add(sha,data);return data;
        }
        byte[] Document(string sha)
        {
            using(var estimate=db.CreateCommand()){estimate.Transaction=transaction;estimate.CommandText="SELECT bytes FROM workspace_blobs303 WHERE sha256=$sha";estimate.Parameters.AddWithValue("$sha",sha);var declaredLength=estimate.ExecuteScalar();if(declaredLength==null)throw new InvalidDataException("Missing local document reference.");budget.Charge(Convert.ToInt64(declaredLength));}
            if(documents.TryGetValue(sha,out var cached))return cached;
            using var query=db.CreateCommand();query.Transaction=transaction;query.CommandText="SELECT data_gzip,bytes FROM workspace_blobs303 WHERE sha256=$sha";query.Parameters.AddWithValue("$sha",sha);
            using var reader=query.ExecuteReader();if(!reader.Read())throw new InvalidDataException("Missing local document: "+sha);
            var legacy=(byte[])reader[0];var length=reader.GetInt64(1);reader.Close();byte[] data;
            var path=DocumentPath(db,sha);
            if(File.Exists(path)){using var file=File.OpenRead(path);data=ReadDocument(file,length,sha);}
            else if(legacy.Length>0){using var memory=new MemoryStream(legacy);data=ReadDocument(memory,length,sha);}
            else throw new InvalidDataException("تعذر العثور على مرفق محلي. استعد مجلد المرفقات مع قاعدة البيانات أو استخدم النسخة الاحتياطية الكاملة. المرجع: "+sha[..12]);
            documents.Add(sha,data);return data;
        }
        void Write(JsonElement value,bool expandParts)
        {
            if(writer.BytesPending >= 64 * 1024) writer.Flush();
            if(value.ValueKind==JsonValueKind.Object)
            {
                var count=value.GetPropertyCount();
                if(expandParts&&count==1&&value.TryGetProperty("$schoolPart311",out var part))
                {
                    var rawPart403=Part(part.GetString()!);
                    var direct403=inspector403.CanWriteDirect(rawPart403);
                    using var content=JsonDocument.Parse(rawPart403);
                    if(direct403)content.RootElement.WriteTo(writer);else Write(content.RootElement,false);
                    return;
                }
                if(expandParts&&count==2&&value.TryGetProperty("$schoolArray311",out var ids)&&ids.ValueKind==JsonValueKind.Array&&value.TryGetProperty("$count311",out var expected))
                {
                    if (lazyArrays725 is not null && expected.TryGetInt32(out var count725) && count725 >= UiArrayThreshold725)
                    {
                        if (lazyBlobs723 is null) throw new InvalidDataException("Record projection requires verified blob capabilities.");
                        WriteUiArray725(writer,db,transaction,ids,count725,lazyArrays725,lazyBlobs723,lazyTextProofs724,progressBytes723);
                        return;
                    }
                    writer.WriteStartArray();long rows=0;
                    foreach(var id in ids.EnumerateArray())
                    {
                        var rawPart403=Part(id.GetString()!);var direct403=inspector403.CanWriteDirect(rawPart403);using var content=JsonDocument.Parse(rawPart403);
                        if(content.RootElement.ValueKind!=JsonValueKind.Array)throw new InvalidDataException("جزء قائمة البيانات غير صالح.");
                        foreach(var row in content.RootElement.EnumerateArray())
                        {
                            if(direct403){row.WriteTo(writer);if(writer.BytesPending >= 64 * 1024) writer.Flush();}
                            else Write(row,false);
                            rows++;
                        }
                    }
                    if(rows!=expected.GetInt32())throw new InvalidDataException("عدد سجلات القائمة المحفوظة غير مطابق.");writer.WriteEndArray();return;
                }
                if(count==1&&value.TryGetProperty("$schoolBlob303",out var blob))
                {
                    var sha723=blob.GetString()!;
                    if(lazyBlobs723 is not null)
                    {
                        if(!lazyBlobs723.TryGetValue(sha723,out var length723))
                        {
                            length723=pageBlobLength is null ? VerifyLazyBlob723(db,transaction,sha723,progressBytes723,lazyTextProofs724) : pageBlobLength(sha723);
                            lazyBlobs723.Add(sha723,length723);
                        }
                        writer.WriteStartObject();writer.WriteString("$schoolLazyBlob723",sha723);writer.WriteNumber("bytes",length723);writer.WriteEndObject();
                    }
                    else writer.WriteStringValue(Document(sha723));
                    return;
                }
                writer.WriteStartObject();var names=new HashSet<string>(StringComparer.Ordinal);
                foreach(var property in value.EnumerateObject())
                {
                    if(!names.Add(property.Name))throw new InvalidDataException("محتوى جزء البيانات يتضمن حقولًا مكررة.");
                    writer.WritePropertyName(property.Name);Write(property.Value,expandParts);
                }
                writer.WriteEndObject();return;
            }
            if(value.ValueKind==JsonValueKind.Array){writer.WriteStartArray();foreach(var row in value.EnumerateArray())Write(row,expandParts);writer.WriteEndArray();return;}
            value.WriteTo(writer);
        }
        try{Write(database,expandRootParts);writer.Flush();}
        catch(JsonException error){throw new InvalidDataException("محتوى جزء البيانات غير صالح.",error);}
        return output?.ToArray() ?? Array.Empty<byte>();
    }
    // 723 keeps document bodies in the existing content-addressed files. The
    // projection is a UI transport only; no lazy marker is a stored business value.
    private static (string Path,long Row,long Length,long Compressed) ReadBlobInfo723(SqliteConnection db, SqliteTransaction? tx, string sha)
    {
        var path = DocumentPath(db,sha); // Also rejects noncanonical/path-like hashes.
        using var query = db.CreateCommand(); query.Transaction = tx;
        query.CommandText = "SELECT rowid,bytes,length(data_gzip) FROM workspace_blobs303 WHERE sha256=$sha";
        query.Parameters.AddWithValue("$sha",sha);
        long row,length,compressed;
        using(var reader=query.ExecuteReader())
        {
            if(!reader.Read())throw new InvalidDataException("تعذر العثور على مرجع المرفق المحلي.");
            row=reader.GetInt64(0);length=reader.GetInt64(1);compressed=reader.GetInt64(2);
        }
        if(length<=0||length>int.MaxValue)throw new InvalidDataException("حجم المرفق المحلي غير صالح.");
        return (path,row,length,compressed);
    }
    private static (Stream Source,long Length) OpenLazyBlob723(SqliteConnection db, SqliteTransaction? tx, string sha)
    {
        var (path,row,length,compressed)=ReadBlobInfo723(db,tx,sha);
        if(File.Exists(path))return (new FileStream(path,FileMode.Open,FileAccess.Read,FileShare.Read,65536,FileOptions.SequentialScan),length);
        if(compressed>0)return (new SqliteBlob(db,"workspace_blobs303","data_gzip",row,readOnly:true),length);
        throw new InvalidDataException("تعذر العثور على ملف المرفق المحلي؛ لم تُستبدل بيانات المدرسة.");
    }
    internal const int MaximumLazyTextProofs724=131072;
    internal sealed record LazyTextProof724(long Bytes,long Units,uint Fnv,uint Djb,uint Fingerprint);
    // These are the existing JS charCodeAt algorithms, accumulated over the
    // same bytes whose SHA is being verified. UTF-8 and UTF-16 boundaries are
    // independent: the decoder keeps incomplete code points between chunks.
    private sealed class LazyTextAccumulator724:IDisposable
    {
        private readonly Decoder _decoder=new UTF8Encoding(false,true).GetDecoder();
        private readonly char[] _characters=System.Buffers.ArrayPool<char>.Shared.Rent(4096);
        private long _units;
        private uint _fnv=2166136261u,_djb=5381u,_fingerprint=0x9e3779b9u;
        private bool _complete;
        private void Fold(int count)
        {
            _units=checked(_units+count);
            unchecked
            {
                for(var index=0;index<count;index++)
                {
                    var value=(uint)_characters[index];
                    _fnv=(_fnv^value)*16777619u;
                    _djb=(_djb*33u)^value;
                    _fingerprint=(_fingerprint^value)*2246822519u;
                }
            }
        }
        internal void Append(ReadOnlySpan<byte> bytes)
        {
            if(_complete)throw new InvalidOperationException("A completed media proof cannot receive more bytes.");
            while(!bytes.IsEmpty)
            {
                _decoder.Convert(bytes,_characters.AsSpan(0,4096),false,out var used,out var chars,out _);
                if(used==0&&chars==0)throw new InvalidDataException("تعذر فك نص المرفق المتحقق.");
                Fold(chars);bytes=bytes[used..];
            }
        }
        internal LazyTextProof724 Finish(long bytes)
        {
            if(_complete)throw new InvalidOperationException("A media proof was completed twice.");
            bool finished;
            do{_decoder.Convert(ReadOnlySpan<byte>.Empty,_characters.AsSpan(0,4096),true,out _,out var chars,out finished);Fold(chars);}while(!finished);
            _complete=true;return new(bytes,_units,_fnv,_djb,_fingerprint);
        }
        public void Dispose()=>System.Buffers.ArrayPool<char>.Shared.Return(_characters,true);
    }
    private static long VerifyLazyBlob723(SqliteConnection db,SqliteTransaction? tx,string sha,Action<long>? progressBytes723=null,Dictionary<string,LazyTextProof724>? textProofs724=null)
    {
        var blob=OpenLazyBlob723(db,tx,sha);
        using var text=textProofs724 is not null&&textProofs724.Count<MaximumLazyTextProofs724?new LazyTextAccumulator724():null;
        try
        {
            using(blob.Source)VerifyDocument649(blob.Source,blob.Length,sha,progressBytes723,text);
            // No summary enters the capability before the body SHA succeeds.
            if(text is not null)textProofs724!.Add(sha,text.Finish(blob.Length));
        }
        catch(DecoderFallbackException error){throw new InvalidDataException("نص المرفق المحفوظ ليس UTF-8 صالحًا؛ لم تعتمد بصمة بديلة.",error);}
        return blob.Length;
    }
    private static SqliteConnection OpenReadOnly723(string databasePath)
    {
        SQLitePCL.Batteries_V2.Init();
        var db=CreateFileConnection726(new SqliteConnectionStringBuilder { DataSource=Path.GetFullPath(databasePath),Mode=SqliteOpenMode.ReadOnly,Pooling=false,DefaultTimeout=10 });
        try{db.Open();return db;}catch{db.Dispose();throw;}
    }
    // Trust checks need only identity and connection declarations. This is not
    // a writable workspace or a UI snapshot, and contains no student/media data.
    internal static byte[] ReadTrustMetadata723(string databasePath,string school)
    {
        const long metadataLimit=4L*1024*1024;
        using var db=OpenReadOnly723(databasePath);using var tx=db.BeginTransaction(deferred:true);
        byte[] encoded;
        using(var q=PartsCommand403(db,tx,"SELECT length(payload_json),payload_json,sha256,school_id,is_demo FROM workspace_snapshot WHERE slot=1"))
        using(var r=q.ExecuteReader())
        {
            if(!r.Read()||r.GetInt64(0)>32L*1024*1024||!string.Equals(r.GetString(3),school,StringComparison.OrdinalIgnoreCase)||r.GetInt32(4)!=0)
                throw new InvalidDataException("هوية مساحة التحقق المستعادة غير مطابقة.");
            encoded=(byte[])r[1];
            if(Hash(encoded)!=r.GetString(2)||!IsStorage311(encoded))throw new InvalidDataException("تعذر التحقق من لقطة المدرسة المستعادة.");
        }
        var data=JsonNode.Parse(encoded)?["database"] as JsonObject??throw new InvalidDataException("المدرسة المستعادة غير مكتملة.");
        JsonObject? Container(JsonNode? node)
        {
            if(node is JsonObject part&&part.Count==1&&part["$schoolPart311"] is JsonValue value)
            {
                var sha=value.GetValue<string>();
                using var size=PartsCommand403(db,tx,"SELECT bytes FROM workspace_parts311 WHERE sha256=$sha",("$sha",sha));
                var declared=size.ExecuteScalar();
                if(declared is null||Convert.ToInt64(declared)>metadataLimit)throw new InvalidDataException("تجاوز وصف الثقة المستعاد حجمه الآمن.");
                return JsonNode.Parse(ReadPart311(db,tx,sha)) as JsonObject;
            }
            return node as JsonObject;
        }
        var settings=Container(data["settings"]);var selectedSettings=new JsonObject();
        foreach(var key in new[]{"schoolCode","syncUrl","syncApiUrl","syncV6","offlineAccount","hybridLink435","hostedPrimary489"})
            if(settings?.ContainsKey(key)==true)selectedSettings[key]=settings[key]?.DeepClone();
        var selected=new JsonObject{["settings"]=selectedSettings};
        var extension=Container(data["v12"]);
        if(extension?.ContainsKey("tenant")==true)selected["v12"]=new JsonObject{["tenant"]=extension["tenant"]?.DeepClone()};
        var journal=Container(data["_localSyncAck317"]);
        if(journal is not null)
        {
            var identity=new JsonObject();
            foreach(var key in new[]{"endpoint","schoolId"})if(journal.ContainsKey(key))identity[key]=journal[key]?.DeepClone();
            selected["_localSyncAck317"]=identity;
        }
        var packed=Encoding.UTF8.GetBytes(new JsonObject{["$schoolSnapshot303"]=1,["$schoolStorage311"]=1,["database"]=selected}.ToJsonString(CompactOptions));
        var budget=new HydrationBudget387(metadataLimit);budget.Charge(packed.LongLength);
        return DecodeStorage403(db,packed,budget,metadataLimit,tx);
    }
    internal sealed record SelectionMetadata723(JsonElement Metadata,string SnapshotSha,string SchoolId,bool IsDemo);

    // A selection view is not a database. It carries only original identity,
    // credential and ownership/status fields; no baseline or document body is
    // materialized. Its snapshot token is separate from a full JSON cache hash.
    internal static SelectionMetadata723? ReadSelectionMetadata723(string databasePath)
    {
        if(!Exists(databasePath))return null;
        const long outputLimit=8L*1024*1024,partLimit=16L*1024*1024;
        using var db=OpenReadOnly723(databasePath);using var tx=db.BeginTransaction(deferred:true);
        byte[] encoded;string snapshotSha,school;bool demo;
        using(var q=PartsCommand403(db,tx,"SELECT length(payload_json),payload_json,sha256,school_id,is_demo FROM workspace_snapshot WHERE slot=1"))
        using(var r=q.ExecuteReader())
        {
            if(!r.Read())return null;
            CheckHydration387(r.GetInt64(0),32L*1024*1024);
            encoded=(byte[])r[1];snapshotSha=r.GetString(2);school=r.GetString(3);demo=r.GetInt32(4)!=0;
            if(!string.Equals(Hash(encoded),snapshotSha,StringComparison.OrdinalIgnoreCase))throw new InvalidDataException("فشل التحقق من لقطة اختيار المدرسة المحفوظة.");
        }
        // Older formats retain the existing bounded full reader and its
        // verified-history/migration behavior. Never label them as a projection.
        if(!IsStorage311(encoded))return null;
        using var source=JsonDocument.Parse(encoded);
        var database=source.RootElement.GetProperty("database");
        byte[] Part(string sha)
        {
            using(var size=PartsCommand403(db,tx,"SELECT bytes,length(data_gzip) FROM workspace_parts311 WHERE sha256=$sha",("$sha",sha)))
            using(var r=size.ExecuteReader())
            {
                if(!r.Read())throw new InvalidDataException("جزء اعتماد المدرسة المحفوظة غير موجود.");
                CheckHydration387(r.GetInt64(0),partLimit);CheckHydration387(r.GetInt64(1),partLimit+65536);
            }
            return ReadPart311(db,tx,sha);
        }
        bool Include(string path,string key)=>path switch
        {
            ""=>key is "settings" or "users" or "v12" or "_localSyncAck317" or "_localSync302" or "_localSyncV2",
            "settings"=>key is "schoolCode" or "fixedSchoolCode" or "demoOffline" or "workspaceOfficialAuthenticated" or "schoolName" or "name" or "syncUrl" or "syncApiUrl" or "syncV6" or "offlineAccount" or "managerCredential375" or "officeScoped" or "isScopedDevice" or "hybridLink435" or "hostedPrimary489" or "localWorkspace435",
            "users[]"=>key is "id" or "username" or "role" or "isFullAdmin" or "branchId" or "active" or "deletedAt" or "accountStatus" or "disabled" or "blockedUntil" or "passwordHash" or "hash" or "passwordSalt" or "salt" or "passwordAlgorithm" or "passwordVersion" or "passwordChangedAt" or "passwordResetAt" or "passwordResetRequestedAt" or "passwordSetupVersion" or "sessionVersion" or "password" or "temporaryPassword" or "mustChangePassword" or "firstLoginCompletedAt",
            "v12"=>key is "tenant" or "scopedBootstrap" or "scopedUsername" or "schoolLicenseUsage",
            "_localSyncAck317"=>key is "userId" or "schoolId" or "endpoint" or "operations" or "groups",
            "_localSyncAck317.operations[]"=>key=="status",
            "_localSyncAck317.groups[]"=>key=="completed",
            "_localSync302"=>key=="changes",
            "_localSync302.changes[]"=>key is "path" or "after",
            "_localSync302.changes[].after"=>key=="userId",
            "_localSyncV2"=>key=="workspaceManagerId720",
            _=>true
        };
        using var output=new MemoryStream();using var bounded=new LimitedOutput720(output,outputLimit);
        using(var writer=new Utf8JsonWriter(bounded,new JsonWriterOptions{Encoder=JavaScriptEncoder.UnsafeRelaxedJsonEscaping}))
        {
            void Write(JsonElement value,string path,bool expandParts)
            {
                if(writer.BytesPending>=65536)writer.Flush();
                if(value.ValueKind==JsonValueKind.Object)
                {
                    var count=value.GetPropertyCount();
                    if(expandParts&&count==1&&value.TryGetProperty("$schoolPart311",out var part))
                    {using var decoded=JsonDocument.Parse(Part(part.GetString()!));Write(decoded.RootElement,path,false);return;}
                    if(expandParts&&count==2&&value.TryGetProperty("$schoolArray311",out var ids)&&ids.ValueKind==JsonValueKind.Array&&value.TryGetProperty("$count311",out var expected))
                    {
                        writer.WriteStartArray();long rows=0;
                        foreach(var id in ids.EnumerateArray())
                        {
                            using var decoded=JsonDocument.Parse(Part(id.GetString()!));
                            if(decoded.RootElement.ValueKind!=JsonValueKind.Array)throw new InvalidDataException("جزء حسابات المدرسة غير صالح.");
                            foreach(var row in decoded.RootElement.EnumerateArray()){Write(row,path+"[]",false);rows++;}
                        }
                        if(rows!=expected.GetInt64())throw new InvalidDataException("عدد سجلات اعتماد المدرسة غير مطابق.");
                        writer.WriteEndArray();return;
                    }
                    if(count==1&&value.TryGetProperty("$schoolBlob303",out _))throw new InvalidDataException("حقل اعتماد المدرسة يتضمن مرفقًا؛ لم يُستخدم كهوية حساب.");
                    writer.WriteStartObject();var names=new HashSet<string>(StringComparer.Ordinal);
                    foreach(var property in value.EnumerateObject())
                    {
                        if(!names.Add(property.Name))throw new InvalidDataException("وصف حساب المدرسة يتضمن حقولًا مكررة.");
                        if(!Include(path,property.Name))continue;
                        // Only an audit row's actor enters ownership. Other
                        // change bodies can be large strings or media references.
                        if(path=="_localSync302.changes[]"&&property.Name=="after"&&
                            (property.Value.ValueKind!=JsonValueKind.Object||!property.Value.TryGetProperty("userId",out _)))continue;
                        writer.WritePropertyName(property.Name);Write(property.Value,path.Length==0?property.Name:path+"."+property.Name,expandParts);
                    }
                    writer.WriteEndObject();return;
                }
                if(value.ValueKind==JsonValueKind.Array){writer.WriteStartArray();foreach(var row in value.EnumerateArray())Write(row,path+"[]",expandParts);writer.WriteEndArray();return;}
                // Selected fields are small credentials/identities. Bound even
                // malformed inline values before the writer grows its buffer.
                if(value.ValueKind==JsonValueKind.String&&value.GetRawText().Length>1024*1024)throw new InvalidDataException("تجاوز حقل اعتماد المدرسة حجمه الآمن.");
                value.WriteTo(writer);
            }
            Write(database,"",true);writer.Flush();
        }
        using var selected=JsonDocument.Parse(output.ToArray());
        return new(selected.RootElement.Clone(),snapshotSha.ToLowerInvariant(),school,demo);
    }
    private static void CheckLazyWorkspace723(SqliteConnection db,SqliteTransaction tx,string school,bool demo)
    {
        using var q=PartsCommand403(db,tx,"SELECT school_id,is_demo FROM workspace_snapshot WHERE slot=1");
        using var r=q.ExecuteReader();
        if(!r.Read()||!string.Equals(r.GetString(0),school,StringComparison.OrdinalIgnoreCase)||(r.GetInt32(1)!=0)!=demo)
            throw new InvalidDataException("تغيّرت مساحة المدرسة أثناء قراءة المرفق.");
    }
    internal static void ValidateUiWorkspace723(string databasePath,string school,bool demo)
    {
        using var db=OpenReadOnly723(databasePath);using var tx=db.BeginTransaction(deferred:true);
        CheckLazyWorkspace723(db,tx,school,demo);
    }
    internal static string ReadUiBlob723(string databasePath,string school,bool demo,IReadOnlyDictionary<string,long> allowed,string sha)
    {
        if(!allowed.TryGetValue(sha,out var expected))throw new InvalidDataException("مرجع المرفق لا يخص صفحة المدرسة الحالية.");
        // Aggregate school capacity is independent of a single UI media read.
        // A huge individual document needs the file/export path, not a JS string.
        if(expected>64L*1024*1024)throw new InvalidDataException("هذا المرفق أكبر من سعة المعاينة؛ استخدم تصدير الملف.");
        using var db=OpenReadOnly723(databasePath);using var tx=db.BeginTransaction(deferred:true);
        CheckLazyWorkspace723(db,tx,school,demo);
        var blob=OpenLazyBlob723(db,tx,sha);using var input=blob.Source;
        if(blob.Length!=expected)throw new InvalidDataException("تغيّر حجم المرفق المحلي.");
        return Encoding.UTF8.GetString(ReadDocument(input,expected,sha));
    }
    internal static string HashUiJson723(string databasePath,string school,bool demo,IReadOnlyDictionary<string,long> allowed,string json,IReadOnlyDictionary<string,UiArrayPage725>? arrays725=null,Action<long>? progressBytes723=null)
    {
        if(json.Length>32*1024*1024)throw new InvalidDataException("تجاوزت صفحة التحقق سعتها الآمنة.");
        var compact=Encoding.UTF8.GetBytes(json);
        if(compact.Length>32*1024*1024)throw new InvalidDataException("تجاوزت صفحة التحقق سعتها الآمنة.");
        using var db=OpenReadOnly723(databasePath);using var tx=db.BeginTransaction(deferred:true);
        CheckLazyWorkspace723(db,tx,school,demo);
        using var hash=IncrementalHash.CreateHash(HashAlgorithmName.SHA256);
        AppendProjectedJson723(hash,db,tx,compact,allowed,progressBytes723,arrays725);
        return Convert.ToHexString(hash.GetHashAndReset()).ToLowerInvariant();
    }
    // Retain all original JSON bytes around markers. Only the raw UTF-8 body
    // receives JSON.stringify-compatible quoting; no number/Unicode reformatting.
    private static void AppendProjectedJson723(IncrementalHash hash,SqliteConnection db,SqliteTransaction? tx,ReadOnlySpan<byte> json,IReadOnlyDictionary<string,long>? allowed,Action<long>? progressBytes723=null,IReadOnlyDictionary<string,UiArrayPage725>? arrays725=null,Action<string,long>? appendPageBlob=null)
    {
        if((allowed is null||allowed.Count==0)&&(arrays725 is null||arrays725.Count==0))
        {
            var plain725=new Utf8JsonReader(json);
            while(plain725.Read())
                if(plain725.TokenType==JsonTokenType.PropertyName&&(plain725.ValueTextEquals("$schoolLazyBlob723")||plain725.ValueTextEquals("$schoolLazyArray725")))
                    throw new InvalidDataException("مرجع بيانات مؤجلة غير معتمد لهذه الصفحة.");
            hash.AppendData(json);return;
        }
        var reader=new Utf8JsonReader(json);int copied=0;
        while(reader.Read())
        {
            if(reader.TokenType==JsonTokenType.PropertyName&&(reader.ValueTextEquals("$schoolLazyBlob723")||reader.ValueTextEquals("$schoolLazyArray725")))
                throw new InvalidDataException("مرجع مرفق الواجهة غير صالح.");
            if(reader.TokenType!=JsonTokenType.StartObject)continue;
            // An opaque record-array descriptor has only these five permitted keys.
            // Ordinary business objects must not be parsed into a second DOM for
            // every nested object. An out-of-schema marker is still rejected by
            // the reserved-property check above when the reader reaches it.
            var firstProperty728 = reader;
            if (arrays725 is not null && firstProperty728.Read() && firstProperty728.TokenType == JsonTokenType.PropertyName &&
                (firstProperty728.ValueTextEquals("$schoolLazyArray725") || firstProperty728.ValueTextEquals("count") ||
                 firstProperty728.ValueTextEquals("parts") || firstProperty728.ValueTextEquals("beforeCount") ||
                 firstProperty728.ValueTextEquals("pages")))
            {
                var recordProbe725 = reader;
                using var record725 = JsonDocument.ParseValue(ref recordProbe725);
                if (record725.RootElement.TryGetProperty("$schoolLazyArray725", out _))
                {
                    var start725 = checked((int)reader.TokenStartIndex);
                    hash.AppendData(json[copied..start725]);
                    AppendUiArray725(hash,db,tx,record725.RootElement,arrays725,allowed,progressBytes723);
                    reader=recordProbe725;copied=checked((int)reader.BytesConsumed);continue;
                }
            }
            var probe=reader;string? sha=null;long length=0;bool named=false,bytes=false,valid=true;
            for(int i=0;i<2;i++)
            {
                if(!probe.Read()||probe.TokenType!=JsonTokenType.PropertyName){valid=false;break;}
                bool isSha=probe.ValueTextEquals("$schoolLazyBlob723"),isBytes=probe.ValueTextEquals("bytes");
                if(!isSha&&!isBytes){valid=false;break;}
                if(!probe.Read()){valid=false;break;}
                if(isSha&&!named&&probe.TokenType==JsonTokenType.String){sha=probe.GetString();named=true;}
                else if(isBytes&&!bytes&&probe.TokenType==JsonTokenType.Number&&probe.TryGetInt64(out length))bytes=true;
                else{valid=false;break;}
            }
            if(!valid||!named||!bytes||!probe.Read()||probe.TokenType!=JsonTokenType.EndObject)continue;
            if(sha is null||allowed is null||!allowed.TryGetValue(sha,out var expected)||length!=expected)
                throw new InvalidDataException("مرجع المرفق لا يخص قاعدة الصفحة الحالية.");
            var start=checked((int)reader.TokenStartIndex);
            hash.AppendData(json[copied..start]);
            if(appendPageBlob is null)AppendQuotedBlob723(hash,db,tx,sha,expected,progressBytes723);
            else appendPageBlob(sha,expected);
            reader=probe;copied=checked((int)reader.BytesConsumed);
        }
        hash.AppendData(json[copied..]);
    }
    private static void AppendQuotedBlob723(IncrementalHash hash,SqliteConnection db,SqliteTransaction? tx,string sha,long expected,Action<long>? progressBytes723=null,LazyTextAccumulator724? textProof=null)
    {
        var blob=OpenLazyBlob723(db,tx,sha);using var source=blob.Source;
        if(blob.Length!=expected)throw new InvalidDataException("تغيّر حجم مرجع المرفق.");
        using var gzip=new GZipStream(source,CompressionMode.Decompress,true);
        using var proof=IncrementalHash.CreateHash(HashAlgorithmName.SHA256);
        var buffer=System.Buffers.ArrayPool<byte>.Shared.Rent(65536);
        long total=0;hash.AppendData("\""u8);
        try
        {
            int count;
            while((count=gzip.Read(buffer,0,65536))>0)
            {
                if(count>expected-total)throw new InvalidDataException("فشل التحقق من حجم المرفق.");
                total+=count;proof.AppendData(buffer,0,count);progressBytes723?.Invoke(count);
                textProof?.Append(buffer.AsSpan(0,count));
                AppendEscapedBlobChunk728(hash,buffer.AsSpan(0,count));
            }
            if(total!=expected||!string.Equals(Convert.ToHexString(proof.GetHashAndReset()),sha,StringComparison.OrdinalIgnoreCase))
                throw new InvalidDataException("فشل التحقق من بصمة المرفق المحلي.");
            hash.AppendData("\""u8);
        }
        finally{System.Buffers.ArrayPool<byte>.Shared.Return(buffer,true);}
    }

    // Most document bodies are base64. Scan each chunk with the runtime's
    // optimized byte search; retain the exact escaping and cryptographic bytes.
    private static readonly SearchValues<byte> JsonEscapeBytes728 = SearchValues.Create(new byte[] {
        0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29,30,31,34,92
    });
    internal static void AppendEscapedBlobChunk728(IncrementalHash hash, ReadOnlySpan<byte> remaining)
    {
        Span<byte> escape = stackalloc byte[6];
        while (!remaining.IsEmpty)
        {
            var index = remaining.IndexOfAny(JsonEscapeBytes728);
            if (index < 0) { hash.AppendData(remaining); return; }
            if (index > 0) hash.AppendData(remaining[..index]);
            var c = remaining[index];
            switch (c)
            {
                case 34: hash.AppendData("\\\""u8); break;
                case 92: hash.AppendData("\\\\"u8); break;
                case 8: hash.AppendData("\\b"u8); break;
                case 9: hash.AppendData("\\t"u8); break;
                case 10: hash.AppendData("\\n"u8); break;
                case 12: hash.AppendData("\\f"u8); break;
                case 13: hash.AppendData("\\r"u8); break;
                default:
                    "\\u0000"u8.CopyTo(escape);
                    const string hex = "0123456789abcdef";
                    escape[4] = (byte)hex[c >> 4]; escape[5] = (byte)hex[c & 15];
                    hash.AppendData(escape); break;
            }
            remaining = remaining[(index + 1)..];
        }
    }

    internal sealed class ReadCache406(long maximumBytes)
    {
        private readonly Dictionary<string,LinkedListNode<(string Key,byte[] Bytes)>> _entries = new(StringComparer.Ordinal);
        private readonly LinkedList<(string Key,byte[] Bytes)> _recent = new();
        internal long RetainedBytes { get; private set; }
        internal int Count => _entries.Count;
        internal bool TryGetValue(string key,out byte[] value)
        {
            if (!_entries.TryGetValue(key,out var node)) { value=Array.Empty<byte>();return false; }
            _recent.Remove(node);_recent.AddLast(node);value=node.Value.Bytes;return true;
        }
        internal void Add(string key,byte[] value)
        {
            if (_entries.Remove(key,out var existing)) { RetainedBytes-=existing.Value.Bytes.LongLength;_recent.Remove(existing); }
            if(value.LongLength>maximumBytes)return;
            while(_recent.First is { } oldest && (RetainedBytes+value.LongLength>maximumBytes || _entries.Count>=4096))
            { _entries.Remove(oldest.Value.Key);RetainedBytes-=oldest.Value.Bytes.LongLength;_recent.RemoveFirst(); }
            _entries.Add(key,_recent.AddLast((key,value)));RetainedBytes+=value.LongLength;
        }
    }

    private sealed class HydrationStream403(long maximum) : Stream
    {
        private const int SegmentSize = 65536;
        private readonly List<byte[]> _segments = new();
        private long _length;
        private bool _disposed;
        public override bool CanRead => false;
        public override bool CanSeek => false;
        public override bool CanWrite => !_disposed;
        public override long Length => _length;
        public override long Position { get => _length; set => throw new NotSupportedException(); }
        public override void Flush() { ObjectDisposedException.ThrowIf(_disposed, this); }
        public override void Write(ReadOnlySpan<byte> buffer)
        {
            ObjectDisposedException.ThrowIf(_disposed, this);
            CheckHydration387(_length + buffer.Length, maximum);
            while (!buffer.IsEmpty)
            {
                var segment = checked((int)(_length / SegmentSize));
                var offset = (int)(_length % SegmentSize);
                if (segment == _segments.Count) _segments.Add(System.Buffers.ArrayPool<byte>.Shared.Rent(SegmentSize));
                var count = Math.Min(buffer.Length, SegmentSize - offset);
                buffer[..count].CopyTo(_segments[segment].AsSpan(offset, count));
                _length += count; buffer = buffer[count..];
            }
        }
        public override void Write(byte[] buffer, int offset, int count) => Write(buffer.AsSpan(offset, count));
        public override void WriteByte(byte value) { Span<byte> one = stackalloc byte[1]; one[0] = value; Write(one); }
        public byte[] ToArray()
        {
            ObjectDisposedException.ThrowIf(_disposed, this);
            var result = new byte[checked((int)_length)]; var at = 0;
            foreach (var segment in _segments) { var count = Math.Min(SegmentSize, result.Length - at); segment.AsSpan(0, count).CopyTo(result.AsSpan(at)); at += count; }
            return result;
        }
        protected override void Dispose(bool disposing)
        {
            if (!_disposed) { foreach (var segment in _segments) System.Buffers.ArrayPool<byte>.Shared.Return(segment, true); _segments.Clear(); _disposed = true; }
            base.Dispose(disposing);
        }
        public override int Read(byte[] buffer, int offset, int count) => throw new NotSupportedException();
        public override long Seek(long offset, SeekOrigin origin) => throw new NotSupportedException();
        public override void SetLength(long value) => throw new NotSupportedException();
    }

    // Cache only bounded sequences of property names, never school values.
    internal sealed class JsonPartInspection403
    {
        private const int MaximumNodes = 4096;
        private sealed class Node(Node? parent, string name)
        {
            internal readonly Node? Parent = parent;
            internal readonly int Depth = parent == null ? 0 : parent.Depth + 1;
            internal readonly string Name = name;
            internal readonly byte[] Utf8 = Encoding.UTF8.GetBytes(name);
            internal readonly List<Node> Children = new();
        }
        private sealed class Frame
        {
            internal Node Current = null!;
            internal HashSet<string>? Names;
            internal bool Fallback;
            internal void Reset(Node root) { Current = root; Fallback = false; Names?.Clear(); }
        }
        private readonly Node _root = new(null, "");
        private readonly List<Frame> _frames = new();
        private int _nodes;

        internal bool CanWriteDirect(ReadOnlySpan<byte> json)
        {
            var reader = new Utf8JsonReader(json); var depth = 0; var direct = true;
            while (reader.Read())
            {
                if (reader.TokenType == JsonTokenType.StartObject)
                {
                    if (_frames.Count == depth) _frames.Add(new Frame());
                    _frames[depth++].Reset(_root);
                }
                else if (reader.TokenType == JsonTokenType.EndObject) depth--;
                else if (reader.TokenType == JsonTokenType.PropertyName)
                {
                    if (reader.ValueTextEquals("$schoolBlob303"u8)) direct = false;
                    var frame = _frames[depth - 1];
                    if (!frame.Fallback)
                    {
                        Node? match = null;
                        foreach (var child in frame.Current.Children)
                            if (reader.ValueTextEquals(child.Utf8)) { match = child; break; }
                        if (match != null) { frame.Current = match; continue; }
                        var name = reader.GetString()!;
                        for (var parent = frame.Current; parent != _root; parent = parent.Parent!)
                            if (parent.Name == name) throw new InvalidDataException("محتوى جزء البيانات يتضمن حقولًا مكررة.");
                        if (_nodes < MaximumNodes && frame.Current.Depth < 128 && frame.Current.Children.Count < 32)
                        {
                            var child = new Node(frame.Current, name); frame.Current.Children.Add(child); frame.Current = child; _nodes++; continue;
                        }
                        frame.Names ??= new HashSet<string>(StringComparer.Ordinal);
                        for (var parent = frame.Current; parent != _root; parent = parent.Parent!) frame.Names.Add(parent.Name);
                        frame.Names.Add(name); frame.Fallback = true;
                    }
                    else if (!frame.Names!.Add(reader.GetString()!))
                        throw new InvalidDataException("محتوى جزء البيانات يتضمن حقولًا مكررة.");
                }
            }
            return direct;
        }
    }

    private static void PruneBlobs(SqliteConnection db, SqliteTransaction tx, bool verifyRetainedParts403 = false)
    {
        var keep=new HashSet<string>(StringComparer.Ordinal);
        // 326: no full history/baseline expansion when no legacy blobs exist.
        using (var count = db.CreateCommand())
        {
            count.Transaction = tx;
            count.CommandText = "SELECT 1 FROM workspace_blobs303 LIMIT 1";
            if (count.ExecuteScalar() is null && !verifyRetainedParts403) return;
        }
        EnsureReferenceIndex403(db, tx);
        var visitedParts=new HashSet<string>(StringComparer.Ordinal);
        void Scan(JsonElement node,HashSet<string> blobs,HashSet<string> parts)
        {
            if(node.ValueKind==JsonValueKind.Object)
            {
                if(node.TryGetProperty("$schoolBlob303",out var blob)&&node.EnumerateObject().Count()==1)blobs.Add(blob.GetString()!);
                else if(node.TryGetProperty("$schoolPart311",out var part)&&node.EnumerateObject().Count()==1)parts.Add(part.GetString()!);
                else if(node.TryGetProperty("$schoolArray311",out var ids)&&node.TryGetProperty("$count311",out _)&&node.EnumerateObject().Count()==2)foreach(var id in ids.EnumerateArray())parts.Add(id.GetString()!);
                else foreach(var item in node.EnumerateObject())Scan(item.Value,blobs,parts);
            }
            else if(node.ValueKind==JsonValueKind.Array)foreach(var item in node.EnumerateArray())Scan(item,blobs,parts);
        }
        void VisitPart(string sha)
        {
            if(!visitedParts.Add(sha))return;
            var stored=ReadStoredPart403(db,tx,sha);
            var compressedSha403 = Hash(stored.Compressed);
            var key=sha+":"+stored.Length+":"+compressedSha403;
            (string[] Blobs,string[] Parts) refs;bool found;
            lock(ReferenceCache403)found=ReferenceCache403.TryGetValue(key,out refs);
            if(!found) found = TryReferenceIndex403(db, tx, sha, stored.Length, compressedSha403, out refs);
            if(!found)
            {
                using var document=JsonDocument.Parse(DecodeStoredPart403(stored.Compressed,stored.Length,sha));
                var blobs=new HashSet<string>(StringComparer.Ordinal);var parts=new HashSet<string>(StringComparer.Ordinal);
                Scan(document.RootElement,blobs,parts);refs=(blobs.ToArray(),parts.ToArray());
                WriteReferenceIndex403(db, tx, sha, stored.Length, compressedSha403, refs);
                var size=1+refs.Blobs.Length+refs.Parts.Length;
                if(size<=2048&&refs.Blobs.Concat(refs.Parts).All(x=>x is { Length:64 }&&x.All(System.Uri.IsHexDigit)))lock(ReferenceCache403)
                {
                    if(!ReferenceCache403.ContainsKey(key))
                    {
                        while(ReferenceCache403.Count>=8192||ReferenceCacheSize403+size>32768)
                        {
                            var oldest=ReferenceCacheOrder403.Dequeue();var old=ReferenceCache403[oldest];
                            ReferenceCache403.Remove(oldest);ReferenceCacheSize403-=1+old.Blobs.Length+old.Parts.Length;
                        }
                        ReferenceCache403.Add(key,refs);ReferenceCacheOrder403.Enqueue(key);ReferenceCacheSize403+=size;
                    }
                }
            }
            foreach(var blob in refs.Blobs)keep.Add(blob);
            foreach(var part in refs.Parts)VisitPart(part);
        }
        // This is a read-only reference scan. A mutable JsonNode graph copied
        // every historical row on every save merely to retain its attachments.
        void Visit(JsonElement node)
        {
            var parts=new HashSet<string>(StringComparer.Ordinal);Scan(node,keep,parts);
            foreach(var part in parts)VisitPart(part);
        }
        var snapshots=new List<byte[]>();
        using(var q=db.CreateCommand()){q.Transaction=tx;q.CommandText="SELECT payload_json FROM workspace_snapshot UNION ALL SELECT payload_json FROM workspace_snapshot_history UNION ALL SELECT payload_json FROM SyncOutbox";using var r=q.ExecuteReader();while(r.Read())snapshots.Add((byte[])r[0]);}
        foreach(var bytes in snapshots){using var document=JsonDocument.Parse(bytes);var node=document.RootElement;if(node.ValueKind==JsonValueKind.Object&&node.TryGetProperty("$schoolSnapshot303",out var marker)&&marker.GetInt32()==1)Visit(node.GetProperty("database"));else Visit(node);}
        var ui725 = UiReferences725(db.DataSource);
        foreach(var blob725 in ui725.Blobs) keep.Add(blob725);
        foreach(var page725 in ui725.Pages) VisitPart(page725);
        var remove=new List<string>();using(var q=db.CreateCommand()){q.Transaction=tx;q.CommandText="SELECT sha256 FROM workspace_blobs303";using var r=q.ExecuteReader();while(r.Read())if(!keep.Contains(r.GetString(0)))remove.Add(r.GetString(0));}
        foreach(var sha in remove){using var q=db.CreateCommand();q.Transaction=tx;q.CommandText="DELETE FROM workspace_blobs303 WHERE sha256=$sha";q.Parameters.AddWithValue("$sha",sha);q.ExecuteNonQuery();}
    }

    private static void ConvertHistory(SqliteConnection db, SqliteTransaction tx)
    {
        var rows=new List<(long Id,byte[] Bytes,string Hash)>();
        using(var command=db.CreateCommand()){command.Transaction=tx;command.CommandText="SELECT id,payload_json,sha256 FROM workspace_snapshot_history";
            using var reader=command.ExecuteReader();while(reader.Read())rows.Add((reader.GetInt64(0),(byte[])reader[1],reader.GetString(2)));}
        foreach(var row in rows){if(Hash(row.Bytes)!=row.Hash)continue;var packed=EncodePayload(db,tx,row.Bytes);if(packed==row.Bytes)continue;
            using var command=db.CreateCommand();command.Transaction=tx;command.CommandText="UPDATE workspace_snapshot_history SET payload_json=$payload,sha256=$sha WHERE id=$id";
            command.Parameters.Add("$payload",SqliteType.Blob).Value=packed;command.Parameters.AddWithValue("$sha",Hash(packed));command.Parameters.AddWithValue("$id",row.Id);command.ExecuteNonQuery();}
    }

    // 311: content-addressed, compressed data parts shared by the current snapshot,
    // exact acknowledged sync baseline and five recovery snapshots. Arrays use
    // fixed pages so appending a student/invoice does not duplicate the whole table.
    // Documents remain in .documents; only their verified references enter parts.
    private static JsonNode? PackSections311(SqliteConnection db, SqliteTransaction tx, JsonNode? data)
    {
        var stored=new HashSet<string>(StringComparer.Ordinal);
        string Store(JsonNode? node)
        {
            var bytes=Encoding.UTF8.GetBytes(node?.ToJsonString(CompactOptions)??"null");var sha=Hash(bytes);
            if(stored.Add(sha))
            {
                using var existing=db.CreateCommand();existing.Transaction=tx;
                existing.CommandText="SELECT bytes FROM workspace_parts311 WHERE sha256=$sha";existing.Parameters.AddWithValue("$sha",sha);
                var length=existing.ExecuteScalar();
                if(length is not null && Convert.ToInt64(length)!=bytes.Length)throw new InvalidDataException("حجم جزء البيانات غير مطابق لبصمته.");
                if(length is null)
                {
                    using var compressed=new MemoryStream();using(var gzip=new GZipStream(compressed,CompressionLevel.Optimal,true))gzip.Write(bytes);
                    using var insert=db.CreateCommand();insert.Transaction=tx;
                    insert.CommandText="INSERT INTO workspace_parts311(sha256,data_gzip,bytes) VALUES($sha,$data,$bytes)";
                    insert.Parameters.AddWithValue("$sha",sha);insert.Parameters.Add("$data",SqliteType.Blob).Value=compressed.ToArray();insert.Parameters.AddWithValue("$bytes",bytes.Length);insert.ExecuteNonQuery();
                }
            }
            return sha;
        }
        JsonNode? PackValue(JsonNode? node,string key)
        {
            if(node is JsonObject obj && key is "database" or "baseDatabase" or "_localSync302" or "v12" or "settings" or "_localSyncV2" or "attachmentFiles748")
            {
                var section=new JsonObject();foreach(var item in obj)section[item.Key]=PackValue(item.Value,item.Key);return section;
            }
            if(node is JsonArray array && array.Count>0)
            {
                var ids=new JsonArray();
                for(var start=0;start<array.Count;start+=RowsPerPart311)
                {
                    var part=new JsonArray();for(var i=start;i<Math.Min(array.Count,start+RowsPerPart311);i++)part.Add(array[i]?.DeepClone());
                    ids.Add(Store(part));
                }
                return new JsonObject { ["$schoolArray311"]=ids,["$count311"]=array.Count };
            }
            if(node is JsonObject || node is JsonValue v && v.TryGetValue<string>(out var text) && text.Length>1024)
                return new JsonObject { ["$schoolPart311"]=Store(node) };
            return node?.DeepClone();
        }
        return PackValue(data,"database");
    }
    private static bool IsStorage311(byte[] bytes)
        => JsonNode.Parse(bytes) is JsonObject o && o["$schoolSnapshot303"]?.GetValue<int>()==1 && o["$schoolStorage311"]?.GetValue<int>()==1;
    private static (byte[] Compressed,long Length) ReadStoredPart403(SqliteConnection db,SqliteTransaction? tx,string sha)
    {
        if(sha.Length!=64)throw new InvalidDataException("مرجع جزء البيانات غير صالح.");
        using var query=db.CreateCommand();query.Transaction=tx;
        query.CommandText="SELECT data_gzip,bytes FROM workspace_parts311 WHERE sha256=$sha";query.Parameters.AddWithValue("$sha",sha);
        using var reader=query.ExecuteReader();if(!reader.Read())throw new InvalidDataException("تعذر العثور على جزء محفوظ من البيانات: "+sha[..12]);
        return ((byte[])reader[0],reader.GetInt64(1));
    }
    private static byte[] DecodeStoredPart403(byte[] data,long length,string sha)
    {
        using var compressed=new MemoryStream(data);
        try{return ReadDocument(compressed,length,sha);}
        catch(Exception ex) when(ex is IOException || ex is ArgumentException){throw new InvalidDataException("فشل التحقق من جزء البيانات المحفوظ؛ استخدم نسخة الاسترجاع.",ex);}
    }
    private static byte[] ReadPart311(SqliteConnection db,SqliteTransaction? tx,string sha)
    {
        var stored=ReadStoredPart403(db,tx,sha);return DecodeStoredPart403(stored.Compressed,stored.Length,sha);
    }
    private static byte[] ExpandSnapshot311(SqliteConnection db,SqliteTransaction? tx,byte[] bytes, HydrationBudget387? budget = null)
    {
        var node=JsonNode.Parse(bytes);if(node is not JsonObject envelope || envelope["$schoolStorage311"]?.GetValue<int>()!=1)return bytes;
        var cache=new Dictionary<string,byte[]>(StringComparer.Ordinal);
        JsonNode? Part(string sha)
        {
            if(budget!=null){using var estimate=db.CreateCommand();estimate.Transaction=tx;estimate.CommandText="SELECT bytes FROM workspace_parts311 WHERE sha256=$sha";estimate.Parameters.AddWithValue("$sha",sha);var length=estimate.ExecuteScalar();if(length==null)throw new InvalidDataException("Missing local data part.");budget.Charge(Convert.ToInt64(length));}
            if(!cache.TryGetValue(sha,out var data)){data=ReadPart311(db,tx,sha);cache[sha]=data;}
            try{return JsonNode.Parse(data);}catch(JsonException ex){throw new InvalidDataException("محتوى جزء البيانات غير صالح.",ex);}
        }
        JsonNode? Expand(JsonNode? value)
        {
            if(value is JsonObject obj)
            {
                if(obj.Count==1 && obj["$schoolPart311"] is JsonValue part)return Part(part.GetValue<string>());
                if(obj.Count==2 && obj["$schoolArray311"] is JsonArray ids && obj["$count311"] is JsonValue count)
                {
                    var array=new JsonArray();foreach(var id in ids)
                    {
                        if(Part(id!.GetValue<string>()) is not JsonArray page)throw new InvalidDataException("جزء قائمة البيانات غير صالح.");
                        foreach(var row in page)array.Add(row?.DeepClone());
                    }
                    if(array.Count!=count.GetValue<int>())throw new InvalidDataException("عدد سجلات القائمة المحفوظة غير مطابق.");return array;
                }
                var result=new JsonObject();foreach(var item in obj)result[item.Key]=Expand(item.Value);return result;
            }
            if(value is JsonArray list){var result=new JsonArray();foreach(var item in list)result.Add(Expand(item));return result;}
            return value?.DeepClone();
        }
        var full=new JsonObject { ["$schoolSnapshot303"]=1,["database"]=Expand(envelope["database"]) };
        return Encoding.UTF8.GetBytes(full.ToJsonString(CompactOptions));
    }
    private static void PruneParts311(SqliteConnection db,SqliteTransaction tx)
    {
        var keep=new HashSet<string>(StringComparer.Ordinal);
        void Visit(JsonNode? node)
        {
            if(node is JsonObject o)
            {
                if(o.Count==1 && o["$schoolPart311"] is JsonValue v)keep.Add(v.GetValue<string>());
                else if(o.Count==2 && o["$schoolArray311"] is JsonArray ids && o["$count311"] is JsonValue)foreach(var id in ids)keep.Add(id!.GetValue<string>());
                else foreach(var item in o)Visit(item.Value);
            }
            else if(node is JsonArray a)foreach(var item in a)Visit(item);
        }
        using(var query=db.CreateCommand()){query.Transaction=tx;query.CommandText="SELECT payload_json FROM workspace_snapshot UNION ALL SELECT payload_json FROM workspace_snapshot_history";using var r=query.ExecuteReader();while(r.Read())Visit(JsonNode.Parse((byte[])r[0]));}
        foreach(var page725 in UiReferences725(db.DataSource).Pages) keep.Add(page725);
        var remove=new List<string>();using(var query=db.CreateCommand()){query.Transaction=tx;query.CommandText="SELECT sha256 FROM workspace_parts311";using var r=query.ExecuteReader();while(r.Read())if(!keep.Contains(r.GetString(0)))remove.Add(r.GetString(0));}
        foreach(var sha in remove){using var query=db.CreateCommand();query.Transaction=tx;query.CommandText="DELETE FROM workspace_parts311 WHERE sha256=$sha";query.Parameters.AddWithValue("$sha",sha);query.ExecuteNonQuery();}
    }
    private static void MarkStorage311(SqliteConnection db,SqliteTransaction tx)
    {
        using var command=db.CreateCommand();command.Transaction=tx;
        command.CommandText="INSERT INTO app_meta(key,value) VALUES('storage_format','311') ON CONFLICT(key) DO UPDATE SET value='311'";command.ExecuteNonQuery();
    }
    private static void BackupBeforeStorage311(SqliteConnection db)
    {
        using(var current=db.CreateCommand())
        {
            current.CommandText="SELECT payload_json FROM workspace_snapshot WHERE slot=1";
            if(current.ExecuteScalar() is not byte[] bytes || IsStorage311(bytes))return;
        }
        var directory=Path.GetFullPath(db.DataSource)+".recovery";Directory.CreateDirectory(directory);
        var path=Path.Combine(directory,"before-storage311.db3.gz");if(File.Exists(path))return;
        var temporary=Path.Combine(directory,Guid.NewGuid().ToString("N")+".db3");var compressed=temporary+".gz";
        try
        {
            // SQLite's online backup includes committed WAL pages and the outbox;
            // a file copy of a live WAL database is not a safe migration backup.
            using(var destination=CreateFileConnection726(new SqliteConnectionStringBuilder { DataSource=temporary,Pooling=false })){destination.Open();db.BackupDatabase(destination);}
            string originalHash;
            using(var source=File.OpenRead(temporary))originalHash=Convert.ToHexString(SHA256.HashData(source));
            using(var file=new FileStream(compressed,FileMode.CreateNew,FileAccess.Write,FileShare.None,65536,FileOptions.WriteThrough))
            {
                using(var gzip=new GZipStream(file,CompressionLevel.Optimal,true))using(var source=File.OpenRead(temporary))source.CopyTo(gzip);file.Flush(true);
            }
            using(var file=File.OpenRead(compressed))using(var gzip=new GZipStream(file,CompressionMode.Decompress))
                if(Convert.ToHexString(SHA256.HashData(gzip))!=originalHash)throw new InvalidDataException("فشل التحقق من نسخة الاسترجاع قبل ترقية التخزين.");
            File.Move(compressed,path,false);
        }
        finally
        {
            foreach(var file in new[]{temporary,temporary+"-wal",temporary+"-shm",compressed})if(File.Exists(file))File.Delete(file);
        }
    }
    private static void MigrateStorage311(SqliteConnection db)
    {
        BackupBeforeStorage311(db);var before=new FileInfo(db.DataSource).Length;
        using(var tx=db.BeginTransaction())
        {
            byte[]? bytes;string? expected;
            using(var query=db.CreateCommand()){query.Transaction=tx;query.CommandText="SELECT payload_json,sha256 FROM workspace_snapshot WHERE slot=1";using var r=query.ExecuteReader();if(!r.Read())return;bytes=(byte[])r[0];expected=r.GetString(1);}
            if(Hash(bytes)!=expected)throw new InvalidDataException("لم تُرقّ نسخة حالية غير سليمة.");
            var encoded=EncodePayload(db,tx,bytes);
            using(var update=db.CreateCommand()){update.Transaction=tx;update.CommandText="UPDATE workspace_snapshot SET payload_json=$data,sha256=$sha WHERE slot=1";update.Parameters.Add("$data",SqliteType.Blob).Value=encoded;update.Parameters.AddWithValue("$sha",Hash(encoded));update.ExecuteNonQuery();}
            ConvertHistory(db,tx);ExternalizeLegacyDocuments(db,tx);PruneBlobs(db,tx);PruneParts311(db,tx);MarkStorage311(db,tx);tx.Commit();
        }
        ReclaimSpace311(db,true);
        System.Diagnostics.Trace.WriteLine($"SQLite storage311 migrated: beforeBytes={before}, afterBytes={new FileInfo(db.DataSource).Length}; history and outbox retained.");
    }
    private static void ReclaimSpace311(SqliteConnection db,bool migrated)
    {
        // A successful durable save stays successful if maintenance is busy. No
        // checkpoint/VACUUM runs inside the workspace/outbox transaction.
        try
        {
            using var query=db.CreateCommand();
            if(migrated){query.CommandText="PRAGMA wal_checkpoint(TRUNCATE); PRAGMA auto_vacuum=INCREMENTAL; VACUUM; PRAGMA wal_checkpoint(TRUNCATE);";query.ExecuteNonQuery();return;}
            query.CommandText="PRAGMA freelist_count";var free=Convert.ToInt64(query.ExecuteScalar());
            query.CommandText="PRAGMA page_size";var size=Convert.ToInt64(query.ExecuteScalar());
            if(free*size<1024*1024)return;
            query.CommandText="PRAGMA auto_vacuum";
            query.CommandText=Convert.ToInt64(query.ExecuteScalar())==2?"PRAGMA incremental_vacuum; PRAGMA wal_checkpoint(TRUNCATE);":"PRAGMA wal_checkpoint(TRUNCATE); PRAGMA auto_vacuum=INCREMENTAL; VACUUM; PRAGMA wal_checkpoint(TRUNCATE);";
            query.ExecuteNonQuery();
        }
        catch(SqliteException ex){System.Diagnostics.Trace.WriteLine("SQLite maintenance deferred: "+ex.SqliteErrorCode);}
    }
    // SQLite stores metadata/content hashes only; documents remain next to their own DB.
    // TryRead hydrates portable backup/sync JSON. Files precede the SQLite commit, so a
    // failure can leave a reusable orphan but never a committed unwritten document.
    internal static string DocumentsDirectory(string databasePath) => Path.GetFullPath(databasePath) + ".documents";
    private static string DocumentPath(SqliteConnection db, string sha)
    {
        if (sha.Length != 64) throw new InvalidDataException("مرجع المرفق المحلي غير صالح.");
        foreach(var ch in sha) if (!(ch >= '0' && ch <= '9' || ch >= 'a' && ch <= 'f')) throw new InvalidDataException("مرجع المرفق المحلي غير صالح.");
        return Path.Combine(DocumentsDirectory(db.DataSource), sha + ".gz");
    }
    private static byte[] ReadDocument(Stream source, long length, string sha)
    {
        if (length <= 0 || length > int.MaxValue) throw new InvalidDataException("حجم المرفق المحلي غير صالح.");
        using var gzip=new GZipStream(source,CompressionMode.Decompress,true);
        using var output=new MemoryStream();
        var buffer=System.Buffers.ArrayPool<byte>.Shared.Rent(65536);
        try
        {
            int count;
            while((count=gzip.Read(buffer,0,buffer.Length))>0)
            {
                if(output.Length + count > length) throw new InvalidDataException("فشل التحقق من سلامة المرفق المحلي.");
                output.Write(buffer,0,count);
            }
        }
        finally{System.Buffers.ArrayPool<byte>.Shared.Return(buffer,true);}
        var data=output.ToArray();
        if(data.Length != length || Hash(data) != sha) throw new InvalidDataException("فشل التحقق من سلامة المرفق المحلي.");
        return data;
    }
    // Verify an existing content-addressed file without retaining its expanded
    // contents. This is verification only; callers needing bytes use ReadDocument.
    private static void VerifyDocument649(Stream source, long length, string sha,Action<long>? progressBytes723=null,LazyTextAccumulator724? textProof724=null)
    {
        if (length <= 0 || length > int.MaxValue) throw new InvalidDataException("حجم المرفق المحلي غير صالح.");
        using var gzip = new GZipStream(source, CompressionMode.Decompress, true);
        using var hash = IncrementalHash.CreateHash(HashAlgorithmName.SHA256);
        var buffer = System.Buffers.ArrayPool<byte>.Shared.Rent(65536);
        long total = 0;
        try
        {
            int count;
            while ((count = gzip.Read(buffer, 0, 65536)) > 0)
            {
                if (count > length - total) throw new InvalidDataException("فشل التحقق من سلامة المرفق المحلي.");
                total += count; hash.AppendData(buffer, 0, count);textProof724?.Append(buffer.AsSpan(0,count));progressBytes723?.Invoke(count);
            }
            if (total != length || Convert.ToHexString(hash.GetHashAndReset()).ToLowerInvariant() != sha)
                throw new InvalidDataException("فشل التحقق من سلامة المرفق المحلي.");
        }
        finally { System.Buffers.ArrayPool<byte>.Shared.Return(buffer, true); }
    }
    private static void StoreDocument(SqliteConnection db,string sha,byte[] data)
    {
        var path=DocumentPath(db,sha);
        if(File.Exists(path)) { using var existing=File.OpenRead(path);VerifyDocument649(existing,data.Length,sha);return; }
        Directory.CreateDirectory(Path.GetDirectoryName(path)!);
        var temporary=path+"."+Guid.NewGuid().ToString("N")+".tmp";
        try
        {
            using(var file=new FileStream(temporary,FileMode.CreateNew,FileAccess.Write,FileShare.None,65536,FileOptions.WriteThrough))
            {
                using(var gzip=new GZipStream(file,CompressionLevel.Fastest,true)) gzip.Write(data);
                file.Flush(true);
            }
            try { File.Move(temporary,path,false); }
            catch(IOException) when(File.Exists(path)) { using var existing=File.OpenRead(path);VerifyDocument649(existing,data.Length,sha); }
        }
        finally { if(File.Exists(temporary)) File.Delete(temporary); }
    }
    private static int ExternalizeLegacyDocuments(SqliteConnection db,SqliteTransaction tx)
    {
        var moved = 0;
        while (true)
        {
            using var page = db.CreateCommand();
            page.Transaction = tx;
            page.CommandText = "SELECT rowid,sha256,bytes FROM workspace_blobs303 WHERE length(data_gzip)>0 ORDER BY sha256 LIMIT 64";
            var rows = new List<(long Id, string Sha, long Length)>();
            using (var reader = page.ExecuteReader())
                while (reader.Read()) rows.Add((reader.GetInt64(0), reader.GetString(1), reader.GetInt64(2)));
            if (rows.Count == 0) return moved;
            foreach (var row in rows)
            {
                var path = DocumentPath(db, row.Sha);
                Directory.CreateDirectory(Path.GetDirectoryName(path)!);
                using (var blob = new SqliteBlob(db, "workspace_blobs303", "data_gzip", row.Id, readOnly: true))
                {
                    if (!File.Exists(path))
                    {
                        var temporary = path + "." + Guid.NewGuid().ToString("N") + ".tmp";
                        try
                        {
                            using (var file = new FileStream(temporary, FileMode.CreateNew, FileAccess.ReadWrite, FileShare.None))
                            {
                                blob.CopyTo(file);
                                file.Flush(true);
                                file.Position = 0;
                                VerifyDocument649(file, row.Length, row.Sha);
                            }
                            File.Move(temporary, path, false);
                        }
                        finally { if (File.Exists(temporary)) File.Delete(temporary); }
                    }
                    else
                    {
                        VerifyDocument649(blob, row.Length, row.Sha);
                        using var existing = File.OpenRead(path);
                        VerifyDocument649(existing, row.Length, row.Sha);
                    }
                }
                using var update = db.CreateCommand();
                update.Transaction = tx;
                update.CommandText = "UPDATE workspace_blobs303 SET data_gzip=X'' WHERE rowid=$id";
                update.Parameters.AddWithValue("$id", row.Id);
                update.ExecuteNonQuery();
                moved++;
            }
        }
    }
    public static void Compact(string databasePath)
    {
        var full=TryRead(databasePath);if(full is null)return;
        string school="",sequence="";bool demo=false;
        using(var db=Open(databasePath)){using var command=db.CreateCommand();command.CommandText="SELECT school_id,is_demo,sequence FROM workspace_snapshot WHERE slot=1";using var r=command.ExecuteReader();if(r.Read()){school=r.GetString(0);demo=r.GetInt32(1)!=0;sequence=r.GetString(2);}}
        Save(databasePath,full,school,demo,sequence);
        using(var db=Open(databasePath)){using var command=db.CreateCommand();command.CommandText="PRAGMA wal_checkpoint(TRUNCATE); VACUUM; PRAGMA wal_checkpoint(TRUNCATE);";command.ExecuteNonQuery();}
        if(QuickCheck(databasePath)!="ok")throw new InvalidDataException("Compact SQLite integrity check failed.");
    }

    private const int DigestBlockBytes720 = 64 * 1024;

    // The Android digest provider crosses into Java. Passing an entire school to
    // its one-shot call can abort the process before managed code can recover.
    internal static byte[] ComputeDigest720(ReadOnlySpan<byte> bytes)
    {
        if (bytes.Length <= DigestBlockBytes720) return SHA256.HashData(bytes);
        using var digest = IncrementalHash.CreateHash(HashAlgorithmName.SHA256);
        AppendDigest720(digest, bytes);
        return digest.GetHashAndReset();
    }

    private static void AppendDigest720(IncrementalHash digest, ReadOnlySpan<byte> bytes)
    {
        while (!bytes.IsEmpty)
        {
            int length = Math.Min(DigestBlockBytes720, bytes.Length);
            digest.AppendData(bytes[..length]);
            bytes = bytes[length..];
        }
    }

    private static string Hash(byte[] bytes)
        => Convert.ToHexString(ComputeDigest720(bytes)).ToLowerInvariant();

    // Optional derived references. Current compressed bytes and the original
    // content hash remain the authority; damaged cache entries are rebuilt.
    private static void EnsureReferenceIndex403(SqliteConnection db, SqliteTransaction tx)
    {
        using var q = db.CreateCommand(); q.Transaction = tx;
        q.CommandText = "CREATE TABLE IF NOT EXISTS workspace_part_reference_cache403(sha256 TEXT PRIMARY KEY REFERENCES workspace_parts311(sha256) ON DELETE CASCADE,version INTEGER NOT NULL,content_bytes INTEGER NOT NULL,compressed_sha TEXT NOT NULL,references_json BLOB NOT NULL,references_sha TEXT NOT NULL)";
        q.ExecuteNonQuery();
    }
    private static string ReferenceDigest403(string sha, long bytes, string compressedSha, byte[] json)
    {
        using var digest = System.Security.Cryptography.IncrementalHash.CreateHash(System.Security.Cryptography.HashAlgorithmName.SHA256);
        digest.AppendData(Encoding.UTF8.GetBytes(sha + ":" + bytes.ToString(System.Globalization.CultureInfo.InvariantCulture) + ":" + compressedSha + ":"));
        AppendDigest720(digest,json);
        return Convert.ToHexString(digest.GetHashAndReset()).ToLowerInvariant();
    }
    private static bool TryReferenceIndex403(SqliteConnection db, SqliteTransaction tx, string sha, long bytes, string compressedSha, out (string[] Blobs, string[] Parts) refs)
    {
        refs = default;
        using var q = db.CreateCommand(); q.Transaction = tx;
        q.CommandText = "SELECT version,content_bytes,compressed_sha,length(references_json),references_json,references_sha FROM workspace_part_reference_cache403 WHERE sha256=$sha";
        q.Parameters.AddWithValue("$sha", sha);
        using var r = q.ExecuteReader();
        if (!r.Read() || r[0] is not long version || version != 1 || r[1] is not long storedBytes || storedBytes != bytes ||
            r[2] is not string storedCompressed || storedCompressed != compressedSha || r[3] is not long length || length is < 1 or > 160000 || r[4] is not byte[] json || r[5] is not string digest) return false;
        if (ReferenceDigest403(sha, bytes, compressedSha, json) != digest) return false;
        try
        {
            using var doc = JsonDocument.Parse(json); var root = doc.RootElement;
            if (root.ValueKind != JsonValueKind.Object || root.GetPropertyCount() != 2 || !root.TryGetProperty("blobs", out var blobs) || !root.TryGetProperty("parts", out var parts) || blobs.ValueKind != JsonValueKind.Array || parts.ValueKind != JsonValueKind.Array || blobs.GetArrayLength() + parts.GetArrayLength() > 2047) return false;
            bool Valid(JsonElement list) => list.EnumerateArray().All(v => v.ValueKind == JsonValueKind.String && v.GetString() is { Length: 64 } value && value.All(Uri.IsHexDigit));
            if (!Valid(blobs) || !Valid(parts)) return false;
            refs = (blobs.EnumerateArray().Select(v => v.GetString()!).ToArray(), parts.EnumerateArray().Select(v => v.GetString()!).ToArray()); return true;
        }
        catch (JsonException) { return false; } // Disposable derived data; revalidate the original page.
    }
    private static void WriteReferenceIndex403(SqliteConnection db, SqliteTransaction tx, string sha, long bytes, string compressedSha, (string[] Blobs, string[] Parts) refs)
    {
        if (refs.Blobs.Length + refs.Parts.Length > 2047 || refs.Blobs.Concat(refs.Parts).Any(x => x.Length != 64 || !x.All(Uri.IsHexDigit))) return;
        var json = JsonSerializer.SerializeToUtf8Bytes(new { blobs = refs.Blobs, parts = refs.Parts });
        using var q = db.CreateCommand(); q.Transaction = tx;
        q.CommandText = "INSERT INTO workspace_part_reference_cache403 VALUES($sha,1,$bytes,$compressed,$json,$digest) ON CONFLICT(sha256) DO UPDATE SET version=1,content_bytes=$bytes,compressed_sha=$compressed,references_json=$json,references_sha=$digest";
        q.Parameters.AddWithValue("$sha", sha); q.Parameters.AddWithValue("$bytes", bytes); q.Parameters.AddWithValue("$compressed", compressedSha);
        q.Parameters.Add("$json", SqliteType.Blob).Value = json; q.Parameters.AddWithValue("$digest", ReferenceDigest403(sha, bytes, compressedSha, json)); q.ExecuteNonQuery();
    }
}

