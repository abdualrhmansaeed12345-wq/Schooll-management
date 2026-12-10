using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Microsoft.Data.Sqlite;

namespace SchoolManagement.Mobile;

internal static partial class SchoolSqliteWorkspaceStore
{
    internal sealed record UiStartupReceipt447(string sha, string sequence, string schoolId, bool isDemo);
    internal sealed record UiStartupManifest447(int version, IReadOnlyList<object> entries);
    internal sealed record UiStartupSeed447(int version, UiStartupReceipt447 receipt, UiStartupManifest447 manifest);
    internal sealed record UiRead447(byte[] JsonBytes, UiStartupSeed447? Seed, IReadOnlyDictionary<string,long>? LazyBlobs723 = null, IReadOnlyDictionary<string,LazyTextProof724>? LazyTextProofs724 = null, IReadOnlyDictionary<string,UiArrayPage725>? LazyArrays725 = null);

    // An interrupted first save can leave a valid, unused schema before its first snapshot commits.
    // This check never creates tables or repairs a file. A row, previous allocation or unknown schema
    // keeps the regular verification/recovery path in force.
    internal static bool IsUnusedSchema719(string databasePath)
    {
        if (!Exists(databasePath)) return false;
        try
        {
            SQLitePCL.Batteries_V2.Init();
            using var db = new SqliteConnection(new SqliteConnectionStringBuilder {
                DataSource = Path.GetFullPath(databasePath), Mode = SqliteOpenMode.ReadOnly,
                Pooling = false, DefaultTimeout = 3
            }.ToString());
            db.Open();
            using var tx = db.BeginTransaction(deferred: true);
            using var cmd = db.CreateCommand();
            cmd.Transaction = tx;
            cmd.CommandText = "SELECT type,name FROM sqlite_schema WHERE type IN ('table','trigger','view')";
            var tables = new List<string>();
            using (var objects = cmd.ExecuteReader())
            {
                while (objects.Read())
                {
                    var name = objects.GetString(1);
                    if (objects.GetString(0) != "table" || name is not (
                        "app_meta" or "workspace_snapshot" or "workspace_snapshot_history" or "workspace_blobs303" or
                        "workspace_parts311" or "workspace_part_reference_cache403" or "workspace_local_receipts403" or
                        "workspace_restore_quarantine512" or "SyncOutbox" or "SyncState" or "SyncAckOutbox317" or "sqlite_sequence"))
                        return false;
                    tables.Add(name);
                }
            }
            foreach (var name in tables)
            {
                cmd.CommandText = $"SELECT EXISTS(SELECT 1 FROM [{name}] LIMIT 1)";
                if (Convert.ToInt64(cmd.ExecuteScalar()) != 0) return false;
            }
            cmd.CommandText = "PRAGMA freelist_count";
            if (Convert.ToInt64(cmd.ExecuteScalar()) != 0) return false;
            cmd.CommandText = "PRAGMA quick_check(1)";
            return string.Equals(Convert.ToString(cmd.ExecuteScalar()), "ok", StringComparison.Ordinal);
        }
        catch (Exception error) when (error is SqliteException or IOException or UnauthorizedAccessException)
        {
            return false;
        }
    }

    // A local planning base, never a save completion or a server ACK. Read the
    // snapshot and its pages in one read transaction so their identity cannot
    // be combined with another writer's newer snapshot. Older storage keeps
    // using TryRead and its existing migration/recovery path.
    internal static UiRead447? TryReadForUi447(string databasePath, long maximumHydratedBytes, bool projectBlobs723 = false, Action<long>? progressBytes723 = null, bool projectArrays725 = false)
    {
        if (projectArrays725 && !projectBlobs723) throw new ArgumentException("Record projection requires blob projection.", nameof(projectArrays725));
        if (!Exists(databasePath)) return null;
        SQLitePCL.Batteries_V2.Init();
        using var db = new SqliteConnection(new SqliteConnectionStringBuilder
        {
            DataSource = Path.GetFullPath(databasePath), Mode = SqliteOpenMode.ReadOnly,
            Pooling = false, DefaultTimeout = 10
        }.ToString());
        db.Open();
        using var tx = db.BeginTransaction(deferred: true);
        byte[] encoded; string expected, sequence, school; bool demo;
        using (var query = PartsCommand403(db, tx,
            "SELECT length(payload_json),payload_json,sha256,sequence,school_id,is_demo FROM workspace_snapshot WHERE slot=1"))
        using (var reader = query.ExecuteReader())
        {
            if (!reader.Read()) return null;
            CheckHydration387(reader.GetInt64(0), maximumHydratedBytes);
            encoded = (byte[])reader[1]; expected = reader.GetString(2);
            sequence = reader.GetString(3); school = reader.GetString(4); demo = reader.GetInt32(5) != 0;
        }
        if (!string.Equals(Hash(encoded), expected, StringComparison.OrdinalIgnoreCase))
            throw new InvalidDataException("فشل التحقق من سلامة نسخة SQLite الحالية؛ لم تُعتمد قاعدة حفظ محلية.");
        if (!IsStorage311(encoded)) return null;
        var budget = new HydrationBudget387(maximumHydratedBytes); budget.Charge(encoded.LongLength);
        var lazy723 = projectBlobs723 ? new Dictionary<string,long>(StringComparer.Ordinal) : null;
        var textProofs724 = projectBlobs723 ? new Dictionary<string,LazyTextProof724>(StringComparer.Ordinal) : null;
        var arrays725 = projectArrays725 ? new Dictionary<string,UiArrayPage725>(StringComparer.Ordinal) : null;
        var json = DecodeStorage403(db, encoded, budget, maximumHydratedBytes, tx, lazyBlobs723: lazy723, progressBytes723: progressBytes723, lazyTextProofs724: textProofs724, lazyArrays725: arrays725);
        UiStartupSeed447? seed = null;
        try
        {
            using var document = JsonDocument.Parse(encoded);
            using var logical = JsonDocument.Parse(json);
            var manifest = StartupManifest447(db, tx, document.RootElement.GetProperty("database"), logical.RootElement, lazy723, progressBytes723, arrays725);
            seed = new(1, new(expected.ToLowerInvariant(), sequence, school.ToUpperInvariant(), demo), manifest);
        }
        catch (StartupSeedUnavailable447)
        {
            // Unsupported historical representation or too many manifest
            // entries is not corruption. Its verified data remains readable;
            // do not invent a local receipt for an incomplete planning base.
        }
        if ((lazy723 is { Count: > 0 } || arrays725 is { Count: > 0 }) && seed is null)
            throw new InvalidDataException("تعذر تجهيز قاعدة الحفظ الجزئي للمرفقات؛ احتُفظ بالمدرسة دون تغيير.");
        return new(json, seed, lazy723, textProofs724, arrays725);
    }

    private sealed class StartupSeedUnavailable447 : Exception;
    private static UiStartupManifest447 StartupManifest447(SqliteConnection db, SqliteTransaction tx, JsonElement database, JsonElement logicalDatabase, IReadOnlyDictionary<string,long>? lazy723 = null, Action<long>? progressBytes723 = null, IReadOnlyDictionary<string,UiArrayPage725>? arrays725 = null)
    {
        const int maximumEntries = 65536;
        var containers = new HashSet<string>(StringComparer.Ordinal)
            { "settings", "v12", "_localSync302", "baseDatabase", "database", "_localSyncAck317", "_localSyncV2", "attachmentFiles748" };
        var entries = new List<object>(); var entryCount = 0;
        var pageHashes = new Dictionary<string, string>(StringComparer.Ordinal);
        void Add(object entry, int pages = 0)
        {
            entryCount = checked(entryCount + 1 + pages);
            if (entryCount > maximumEntries) throw new StartupSeedUnavailable447();
            entries.Add(entry);
        }
        void PathValid(string[] path)
        {
            if (path.Length > 20 || path.Any(key => key.Length is < 1 or > 256 || key is "__proto__" or "constructor" or "prototype"))
                throw new StartupSeedUnavailable447();
        }
        string LogicalHash(JsonElement logical, int first = -1, int count = 0)
        {
            // The same verified, already-hydrated bytes supplied to the UI.
            // Hash a row at a time rather than allocate a second large page.
            // JSON number/escape spelling differences only force a rewrite.
            using var hash = IncrementalHash.CreateHash(HashAlgorithmName.SHA256);
            if (first < 0) AppendProjectedJson723(hash, db, tx, Encoding.UTF8.GetBytes(logical.GetRawText()), lazy723, progressBytes723);
            else
            {
                hash.AppendData("["u8);
                for (var i = 0; i < count; i++)
                {
                    if (i != 0) hash.AppendData(","u8);
                    AppendProjectedJson723(hash, db, tx, Encoding.UTF8.GetBytes(logical[first + i].GetRawText()), lazy723, progressBytes723);
                }
                hash.AppendData("]"u8);
            }
            return Convert.ToHexString(hash.GetHashAndReset()).ToLowerInvariant();
        }
        string PartHash(string sha, JsonElement logical, int first = -1, int count = 0)
        {
            if (pageHashes.TryGetValue(sha, out var known)) return known;
            var raw = ReadPart311(db, tx, sha);
            var reader = new Utf8JsonReader(raw);
            var hasBlob = false;
            while (reader.Read())
                if (reader.TokenType == JsonTokenType.PropertyName && reader.ValueTextEquals("$schoolBlob303")) hasBlob = true;
            known = hasBlob ? LogicalHash(logical, first, count) : sha.ToLowerInvariant();
            pageHashes.Add(sha, known);
            return known;
        }
        void Visit(JsonElement value, JsonElement logical, string[] path)
        {
            PathValid(path);
            var objectValue = value.ValueKind == JsonValueKind.Object;
            var part = default(JsonElement);
            var isPart = objectValue && value.GetPropertyCount() == 1 && value.TryGetProperty("$schoolPart311", out part);
            if (isPart)
            {
                // Legacy storage can put an entire named container into one
                // part. Decline that seed rather than expand a large container
                // again or pretend the marker is the user's actual object.
                if (!path.Any() || containers.Contains(path[^1])) throw new StartupSeedUnavailable447();
                Add(new { path, kind = "value", hash = PartHash(part.GetString()!, logical) });
                return;
            }
            if (objectValue && value.GetPropertyCount() == 2 && value.TryGetProperty("$schoolArray311", out var parts) && value.TryGetProperty("$count311", out var countNode))
            {
                var count = countNode.GetInt32();
                if (count < 0 || parts.ValueKind != JsonValueKind.Array || parts.GetArrayLength() != (count + 127L) / 128)
                    throw new StartupSeedUnavailable447();
                if (entryCount + 1L + parts.GetArrayLength() > maximumEntries) throw new StartupSeedUnavailable447();
                var lazyArray725 = logical.ValueKind == JsonValueKind.Object && logical.TryGetProperty("$schoolLazyArray725", out var marker725) && marker725.GetInt32() == 1;
                if (lazyArray725)
                {
                    if (arrays725 is null || logical.GetPropertyCount() != 3 || logical.GetProperty("count").GetInt32() != count ||
                        !logical.GetProperty("parts").EnumerateArray().Select(p => p.GetString()).SequenceEqual(parts.EnumerateArray().Select(p => p.GetString())))
                        throw new StartupSeedUnavailable447();
                }
                else if (logical.ValueKind != JsonValueKind.Array || logical.GetArrayLength() != count) throw new StartupSeedUnavailable447();
                var hashes = parts.EnumerateArray().Select((id, i) => lazyArray725
                    ? arrays725![id.GetString()!].LogicalSha
                    : PartHash(id.GetString()!, logical, i * 128, Math.Min(128, count - i * 128))).ToArray();
                var storedParts725 = lazyArray725 ? parts.EnumerateArray().Select(p => p.GetString()!).ToArray() : null;
                if (path.Length == 1 && path[0] == "studentAttachments292")
                {
                    var media617 = new List<List<string[]>>();
                    foreach (var id in parts.EnumerateArray())
                    {
                        var refs = new List<string[]>();
                        using var page = JsonDocument.Parse(ReadPart311(db, tx, id.GetString()!));
                        foreach (var row in page.RootElement.EnumerateArray())
                        {
                            if (row.ValueKind != JsonValueKind.Object || !row.TryGetProperty("id", out var identity) || identity.ValueKind != JsonValueKind.String) continue;
                            foreach (var field in new[] { "data", "dataUrl" })
                                if (row.TryGetProperty(field, out var body) && body.ValueKind == JsonValueKind.Object && body.GetPropertyCount() == 1 && body.TryGetProperty("$schoolBlob303", out var blob) && blob.ValueKind == JsonValueKind.String)
                                    refs.Add(new[] { identity.GetString()!, field, blob.GetString()! });
                        }
                        media617.Add(refs);
                    }
                    Add(lazyArray725 ? new { path, kind = "array", count, parts = hashes, media617, storedParts725 } : (object)new { path, kind = "array", count, parts = hashes, media617 }, hashes.Length);
                }
                else if (IsJournalMediaPath648(path))
                {
                    var journalMedia648 = new List<List<object>>();
                    foreach (var id in parts.EnumerateArray())
                    {
                        using var page = JsonDocument.Parse(ReadPart311(db, tx, id.GetString()!));
                        var refs = new List<object>(); var overflow = false;
                        void VisitBody(JsonElement node, string[] position)
                        {
                            if (overflow || position.Length > 48) return;
                            if (node.ValueKind == JsonValueKind.Object)
                            {
                                if (node.GetPropertyCount() == 1 && node.TryGetProperty("$schoolBlob303", out var blob) && blob.ValueKind == JsonValueKind.String)
                                {
                                    if (refs.Count >= 4096) { overflow = true; return; }
                                    refs.Add(new object[] { position, blob.GetString()! }); return;
                                }
                                foreach (var item in node.EnumerateObject()) if (item.Name.Length <= 256 && item.Name is not ("__proto__" or "constructor" or "prototype")) VisitBody(item.Value, position.Append(item.Name).ToArray());
                            }
                            else if (node.ValueKind == JsonValueKind.Array)
                            {
                                var i = 0; foreach (var item in node.EnumerateArray()) VisitBody(item, position.Append((i++).ToString(System.Globalization.CultureInfo.InvariantCulture)).ToArray());
                            }
                        }
                        VisitBody(page.RootElement, Array.Empty<string>()); journalMedia648.Add(overflow ? new List<object>() : refs);
                    }
                    Add(lazyArray725 ? new { path, kind = "array", count, parts = hashes, journalMedia648, storedParts725 } : (object)new { path, kind = "array", count, parts = hashes, journalMedia648 }, hashes.Length);
                }
                else Add(lazyArray725 ? new { path, kind = "array", count, parts = hashes, storedParts725 } : (object)new { path, kind = "array", count, parts = hashes }, hashes.Length);
                return;
            }
            if (objectValue && (!path.Any() || containers.Contains(path[^1])))
            {
                var properties = value.EnumerateObject().ToArray();
                var children = properties.Select(property => property.Name).ToArray();
                if (children.Distinct(StringComparer.Ordinal).Count() != children.Length)
                    throw new InvalidDataException("Duplicate local startup field.");
                foreach (var child in children) PathValid(path.Append(child).ToArray());
                Add(new { path, kind = "object", children });
                foreach (var property in properties) Visit(property.Value, logical.GetProperty(property.Name), path.Append(property.Name).ToArray());
                return;
            }
            if (value.ValueKind == JsonValueKind.Array && value.GetArrayLength() == 0)
            {
                Add(new { path, kind = "array", count = 0, parts = Array.Empty<string>() });
                return;
            }
            // Storage311 writes nonempty lists as pages and other objects as
            // parts. Unknown older shapes cannot safely seed this manifest.
            if (objectValue || value.ValueKind == JsonValueKind.Array) throw new StartupSeedUnavailable447();
            Add(new { path, kind = "value", hash = Hash(Encoding.UTF8.GetBytes(value.GetRawText())) });
        }
        Visit(database, logicalDatabase, Array.Empty<string>());
        return new(1, entries);
    }
}

