using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using System.Threading;
using Microsoft.Data.Sqlite;

namespace SchoolManagement.Mobile;

internal static partial class SchoolSqliteWorkspaceStore
{
    // These capabilities describe existing immutable storage311 pages. They
    // are transport metadata only and must never become stored business rows.
    internal const int UiArrayThreshold725 = 512;
    internal const int MaximumUiArrayPages725 = 65536;
    internal const int MaximumUiArrayPageBytes725 = 16 * 1024 * 1024;
    internal sealed record UiArrayPage725(int Rows, long Bytes, string LogicalSha);
    private sealed record UiLeaseState725(string Path, string[] Pages, string[] Blobs);
    private static readonly Dictionary<Guid, UiLeaseState725> UiLeases725 = new();
    private sealed class UiLease725(Guid id) : IDisposable
    {
        private int _disposed;
        public void Dispose()
        {
            if (Interlocked.Exchange(ref _disposed, 1) != 0) return;
            lock (UiLeases725) UiLeases725.Remove(id);
        }
    }
    internal static IDisposable RetainUiPages725(string path, IEnumerable<string> pages, IEnumerable<string> blobs)
    {
        var state = new UiLeaseState725(Path.GetFullPath(path), pages.ToArray(), blobs.ToArray());
        if (state.Pages.Length > MaximumUiArrayPages725) throw new InvalidDataException("تجاوزت جلسة صفحات السجلات سعتها الآمنة.");
        var id = Guid.NewGuid();
        lock (UiLeases725) UiLeases725.Add(id, state);
        return new UiLease725(id);
    }
    private static (string[] Pages, string[] Blobs) UiReferences725(string path)
    {
        var full = Path.GetFullPath(path);
        var comparer = OperatingSystem.IsWindows() ? StringComparer.OrdinalIgnoreCase : StringComparer.Ordinal;
        lock (UiLeases725)
        {
            var active = UiLeases725.Values.Where(value => comparer.Equals(value.Path, full)).ToArray();
            return (active.SelectMany(value => value.Pages).Distinct(StringComparer.Ordinal).ToArray(),
                active.SelectMany(value => value.Blobs).Distinct(StringComparer.Ordinal).ToArray());
        }
    }

    private static byte[] ReadBoundedUiPage725(SqliteConnection db, SqliteTransaction? tx, string sha)
    {
        if (sha.Length != 64 || sha.Any(c => c is not (>= '0' and <= '9') and not (>= 'a' and <= 'f')))
            throw new InvalidDataException("مرجع صفحة السجلات غير صالح.");
        using (var query = db.CreateCommand())
        {
            query.Transaction = tx;
            query.CommandText = "SELECT bytes,length(data_gzip) FROM workspace_parts311 WHERE sha256=$sha";
            query.Parameters.AddWithValue("$sha", sha);
            using var reader = query.ExecuteReader();
            if (!reader.Read()) throw new InvalidDataException("صفحة السجلات المحفوظة غير موجودة.");
            CheckHydration387(reader.GetInt64(0), MaximumUiArrayPageBytes725);
            CheckHydration387(reader.GetInt64(1), MaximumUiArrayPageBytes725 + 65536L);
        }
        return ReadPart311(db, tx, sha);
    }

    private static byte[] ProjectUiPage725(SqliteConnection db, SqliteTransaction? tx, byte[] raw,
        int expectedRows, Dictionary<string, long> blobs,
        Dictionary<string, LazyTextProof724>? textProofs, Action<long>? progress, Func<string,long>? pageBlobLength = null)
    {
        using (var document = JsonDocument.Parse(raw))
        {
            if (document.RootElement.ValueKind != JsonValueKind.Array ||
                expectedRows is < 1 or > RowsPerPart311 || document.RootElement.GetArrayLength() != expectedRows)
                throw new InvalidDataException("عدد سجلات الصفحة المحفوظة غير مطابق.");
            ValidateObjectParts403(document.RootElement);
        }
        // Rows already contain only inline values and blob markers. Nested
        // user objects are not interpreted as storage311 page references.
        var prefix = "{\"$schoolSnapshot303\":1,\"$schoolStorage311\":1,\"database\":"u8;
        var envelope = new byte[prefix.Length + raw.Length + 1];
        prefix.CopyTo(envelope); raw.CopyTo(envelope, prefix.Length); envelope[^1] = (byte)'}';
        var budget = new HydrationBudget387(2L * MaximumUiArrayPageBytes725 + 65536);
        budget.Charge(envelope.LongLength);
        return DecodeStorage403(db, envelope, budget, MaximumUiArrayPageBytes725 + 65536L, tx,
            expandRootParts: false, lazyBlobs723: blobs, progressBytes723: progress,
            lazyTextProofs724: textProofs, pageBlobLength: pageBlobLength);
    }

    private static UiArrayPage725 VerifyUiArrayPage725(SqliteConnection db, SqliteTransaction? tx,
        string sha, int rows, Dictionary<string, long> blobs,
        Dictionary<string, LazyTextProof724>? textProofs, Action<long>? progress)
    {
        var raw = ReadBoundedUiPage725(db, tx, sha);
        // Keep provisional lengths private to this page. The same stream that
        // builds the logical page hash must verify the body before granting access.
        var pageBlobs = new Dictionary<string,long>(StringComparer.Ordinal);
        long Length(string id) => blobs.TryGetValue(id, out var known) ? known : ReadBlobInfo723(db, tx, id).Length;
        var projected = ProjectUiPage725(db, tx, raw, rows, pageBlobs, null, progress, Length);
        using var hash = IncrementalHash.CreateHash(HashAlgorithmName.SHA256);
        void AppendVerified(string id, long length)
        {
            bool first = !blobs.ContainsKey(id);
            using var text = first && textProofs is not null && textProofs.Count < MaximumLazyTextProofs724
                ? new LazyTextAccumulator724() : null;
            try
            {
                AppendQuotedBlob723(hash, db, tx, id, length, progress, text);
                if (text is not null) textProofs!.Add(id, text.Finish(length));
                if (first) blobs.Add(id, length);
            }
            catch (DecoderFallbackException error)
            {
                throw new InvalidDataException("نص المرفق المحفوظ ليس UTF-8 صالحًا.", error);
            }
        }
        AppendProjectedJson723(hash, db, tx, projected, pageBlobs, progress, appendPageBlob: AppendVerified);
        progress?.Invoke(raw.LongLength);
        return new(rows, raw.LongLength, Convert.ToHexString(hash.GetHashAndReset()).ToLowerInvariant());
    }

    private static void WriteUiArray725(Utf8JsonWriter writer, SqliteConnection db, SqliteTransaction? tx,
        JsonElement parts, int count, Dictionary<string, UiArrayPage725> pages,
        Dictionary<string, long> blobs, Dictionary<string, LazyTextProof724>? textProofs,
        Action<long>? progress)
    {
        if (count < UiArrayThreshold725 || parts.ValueKind != JsonValueKind.Array ||
            parts.GetArrayLength() != (count + 127L) / RowsPerPart311)
            throw new InvalidDataException("وصف قائمة السجلات المحفوظة غير صالح.");
        writer.WriteStartObject(); writer.WriteNumber("$schoolLazyArray725", 1);
        writer.WriteNumber("count", count); writer.WritePropertyName("parts"); writer.WriteStartArray();
        var index = 0;
        foreach (var part in parts.EnumerateArray())
        {
            var sha = part.GetString() ?? "";
            var rows = Math.Min(RowsPerPart311, count - index * RowsPerPart311);
            if (!pages.TryGetValue(sha, out var descriptor))
            {
                if (pages.Count >= MaximumUiArrayPages725)
                    throw new InvalidDataException("تجاوز وصف صفحات السجلات سعته الآمنة.");
                descriptor = VerifyUiArrayPage725(db, tx, sha, rows, blobs, textProofs, progress);
                pages.Add(sha, descriptor);
            }
            else if (descriptor.Rows != rows)
                throw new InvalidDataException("مرجع صفحة السجلات لا يطابق عددها الأصلي.");
            writer.WriteStringValue(sha); index++;
        }
        writer.WriteEndArray(); writer.WriteEndObject();
    }

    internal static string ReadUiArrayPage725(string databasePath, string school, bool demo,
        IReadOnlyDictionary<string, UiArrayPage725> allowedPages,
        IReadOnlyDictionary<string, long> allowedBlobs, string sha)
    {
        using var batch = new UiArrayReadBatch725(databasePath, school, demo, allowedPages, allowedBlobs);
        return Encoding.UTF8.GetString(batch.Read(sha));
    }

    // A canonical preparation reads each unique original page in one read-only
    // snapshot. The session owns a separate temporary database; neither its
    // indexes nor its rows are ever written to the school workspace.
    internal sealed class UiArrayReadBatch725 : IDisposable
    {
        private readonly SqliteConnection _db;
        private readonly SqliteTransaction _tx;
        private readonly IReadOnlyDictionary<string, UiArrayPage725> _pages;
        private readonly IReadOnlyDictionary<string, long> _blobs;
        internal UiArrayReadBatch725(string path, string school, bool demo,
            IReadOnlyDictionary<string, UiArrayPage725> pages, IReadOnlyDictionary<string, long> blobs)
        {
            _db = OpenReadOnly723(path);
            try
            {
                _tx = _db.BeginTransaction(deferred: true);
                CheckLazyWorkspace723(_db, _tx, school, demo);
                _pages = pages; _blobs = blobs;
            }
            catch { _db.Dispose(); throw; }
        }
        internal byte[] Read(string sha)
        {
            if (!_pages.TryGetValue(sha, out var page))
                throw new InvalidDataException("مرجع صفحة السجلات لا يخص مساحة المدرسة الحالية.");
            var raw = ReadBoundedUiPage725(_db, _tx, sha);
            if (raw.LongLength != page.Bytes) throw new InvalidDataException("تغيّر حجم صفحة السجلات المحفوظة.");
            var known = PageBlobs725(raw, _blobs);
            var expectedBlobs = known.Count;
            var json = ProjectUiPage725(_db, _tx, raw, page.Rows, known, null, null);
            if (known.Count != expectedBlobs)
                throw new InvalidDataException("تحتوي صفحة السجلات على مرفق خارج جلسة المدرسة.");
            return json;
        }
        public void Dispose() { try { _tx.Dispose(); } finally { _db.Dispose(); } }
    }

    private static Dictionary<string, long> PageBlobs725(byte[] raw, IReadOnlyDictionary<string, long>? allowed)
    {
        var found = new Dictionary<string, long>(StringComparer.Ordinal);
        using var document = JsonDocument.Parse(raw);
        void Visit(JsonElement value)
        {
            if (value.ValueKind == JsonValueKind.Object)
            {
                if (value.GetPropertyCount() == 1 && value.TryGetProperty("$schoolBlob303", out var reference))
                {
                    var sha = reference.GetString() ?? "";
                    if (allowed is null || !allowed.TryGetValue(sha, out var bytes))
                        throw new InvalidDataException("مرجع مرفق السجلات لا يخص جلسة المدرسة.");
                    found[sha] = bytes; return;
                }
                foreach (var property in value.EnumerateObject()) Visit(property.Value);
            }
            else if (value.ValueKind == JsonValueKind.Array)
                foreach (var row in value.EnumerateArray()) Visit(row);
        }
        Visit(document.RootElement); return found;
    }

    internal sealed record UiArrayMarker725(int Count, int BeforeCount, string[] Parts,
        Dictionary<int, JsonElement> Pages);

    internal static UiArrayMarker725 ValidateUiArrayMarker725(JsonElement value,
        IReadOnlyDictionary<string, UiArrayPage725> allowedPages)
    {
        var marker = ReadUiArrayMarker725(value);
        // A shrunk or entirely dirty view still needs all its original page
        // capabilities. Missing pages cannot be concealed by an overlay.
        for (var index = 0; index < marker.Parts.Length; index++)
            if (!allowedPages.TryGetValue(marker.Parts[index], out var descriptor) ||
                descriptor.Rows != Math.Min(RowsPerPart311, marker.BeforeCount - index * RowsPerPart311))
                throw new InvalidDataException("مرجع صفحة السجلات لا يخص جلسة المدرسة الحالية.");
        return marker;
    }

    internal static void ValidateCanonicalRows725(JsonElement rows, IReadOnlyDictionary<string, long> allowedBlobs)
    {
        ValidateObjectParts403(rows);
        void Visit(JsonElement value)
        {
            if (value.ValueKind == JsonValueKind.Object)
            {
                if (value.TryGetProperty("$schoolLazyArray725", out _) ||
                    value.GetPropertyCount() == 1 && value.TryGetProperty("$schoolBlob303", out _))
                    throw new InvalidDataException("صفحة التحقق تتضمن مرجع تخزين غير محلول.");
                if (value.TryGetProperty("$schoolLazyBlob723", out var reference))
                {
                    if (value.GetPropertyCount() != 2 || reference.ValueKind != JsonValueKind.String ||
                        !value.TryGetProperty("bytes", out var size) || !size.TryGetInt64(out var bytes) ||
                        !allowedBlobs.TryGetValue(reference.GetString() ?? "", out var expected) || bytes != expected)
                        throw new InvalidDataException("مرجع مرفق صفحة التحقق لا يخص جلسة المدرسة.");
                    return;
                }
                foreach (var property in value.EnumerateObject()) Visit(property.Value);
            }
            else if (value.ValueKind == JsonValueKind.Array)
                foreach (var child in value.EnumerateArray()) Visit(child);
        }
        Visit(rows);
    }

    private static UiArrayMarker725 ReadUiArrayMarker725(JsonElement value)
    {
        ValidateObjectParts403(value);
        if (value.ValueKind != JsonValueKind.Object ||
            !value.TryGetProperty("$schoolLazyArray725", out var version) || !version.TryGetInt32(out var number) || number != 1 ||
            !value.TryGetProperty("count", out var countValue) || !countValue.TryGetInt32(out var count) || count is < 0 or > 8_000_000 ||
            !value.TryGetProperty("parts", out var partsValue) || partsValue.ValueKind != JsonValueKind.Array)
            throw new InvalidDataException("وصف قائمة السجلات المؤجلة غير صالح.");
        var before = count;
        var dirty = value.TryGetProperty("pages", out var pagesValue);
        if (dirty)
        {
            if (value.GetPropertyCount() != 5 || !value.TryGetProperty("beforeCount", out var beforeValue) ||
                !beforeValue.TryGetInt32(out before) || before is < 1 or > 8_000_000 || pagesValue.ValueKind != JsonValueKind.Array)
                throw new InvalidDataException("وصف تغييرات صفحات السجلات غير صالح.");
        }
        else if (value.GetPropertyCount() != 3)
            throw new InvalidDataException("وصف قائمة السجلات يتضمن حقولًا غير مسموحة.");
        if (before < 1 || partsValue.GetArrayLength() != (before + 127L) / RowsPerPart311 ||
            partsValue.GetArrayLength() > MaximumUiArrayPages725)
            throw new InvalidDataException("عدد صفحات السجلات لا يطابق الأصل.");
        if (partsValue.EnumerateArray().Any(p => p.ValueKind != JsonValueKind.String))
            throw new InvalidDataException("نوع مرجع صفحة السجلات غير صالح.");
        var parts = partsValue.EnumerateArray().Select(p => p.GetString() ?? "").ToArray();
        if (parts.Any(sha => sha.Length != 64 || sha.Any(c => c is not (>= '0' and <= '9') and not (>= 'a' and <= 'f'))))
            throw new InvalidDataException("بصمة صفحة سجلات غير صالحة.");
        var pages = new Dictionary<int, JsonElement>();
        if (dirty)
            foreach (var page in pagesValue.EnumerateArray())
            {
                if (page.ValueKind != JsonValueKind.Object || page.GetPropertyCount() != 2 ||
                    !page.TryGetProperty("index", out var position) || !position.TryGetInt32(out var index) ||
                    index < 0 || index >= (count + 127L) / RowsPerPart311 ||
                    !page.TryGetProperty("rows", out var rows) || rows.ValueKind != JsonValueKind.Array ||
                    rows.GetArrayLength() != Math.Min(RowsPerPart311, count - index * RowsPerPart311) ||
                    !pages.TryAdd(index, rows))
                    throw new InvalidDataException("صفحة تغيير السجلات مكررة أو غير مكتملة.");
                if (Encoding.UTF8.GetByteCount(rows.GetRawText()) > MaximumUiArrayPageBytes725)
                    throw new InvalidDataException("تجاوزت صفحة تغيير السجلات حدها الآمن.");
            }
        for (var i = 0; i < (count + 127L) / RowsPerPart311; i++)
            if (!pages.ContainsKey(i) && (i >= parts.Length || Math.Min(RowsPerPart311, count - i * RowsPerPart311) != Math.Min(RowsPerPart311, before - i * RowsPerPart311)))
                throw new InvalidDataException("صفحة سجلات جديدة أو معاد تحجيمها غير موجودة.");
        return new(count, before, parts, pages);
    }

    private static void AppendUiArray725(IncrementalHash hash, SqliteConnection db, SqliteTransaction? tx,
        JsonElement value, IReadOnlyDictionary<string, UiArrayPage725> pages,
        IReadOnlyDictionary<string, long>? blobs, Action<long>? progress)
    {
        var marker = ReadUiArrayMarker725(value);
        // Validate every original capability even if the dirty view shrank.
        for (var i = 0; i < marker.Parts.Length; i++)
            if (!pages.TryGetValue(marker.Parts[i], out var descriptor) ||
                descriptor.Rows != Math.Min(RowsPerPart311, marker.BeforeCount - i * RowsPerPart311))
                throw new InvalidDataException("مرجع صفحة السجلات لا يخص جلسة المدرسة الحالية.");
        hash.AppendData("["u8);
        var first = true;
        for (var index = 0; index < (marker.Count + 127L) / RowsPerPart311; index++)
        {
            JsonDocument? document = null;
            try
            {
                JsonElement rows;
                if (marker.Pages.TryGetValue(index, out var changed)) rows = changed;
                else
                {
                    var sha = marker.Parts[index];
                    var raw = ReadBoundedUiPage725(db, tx, sha);
                    if (raw.LongLength != pages[sha].Bytes) throw new InvalidDataException("تغيرت صفحة السجلات.");
                    var known = PageBlobs725(raw, blobs);
                    var expectedBlobs = known.Count;
                    var projected = ProjectUiPage725(db, tx, raw, pages[sha].Rows, known, null, progress);
                    if (known.Count != expectedBlobs) throw new InvalidDataException("صفحة سجلات تحتوي مرجع مرفق غير معتمد.");
                    progress?.Invoke(raw.LongLength);
                    document = JsonDocument.Parse(projected); rows = document.RootElement;
                }
                foreach (var row in rows.EnumerateArray())
                {
                    if (!first) hash.AppendData(","u8); first = false;
                    AppendProjectedJson723(hash, db, tx, Encoding.UTF8.GetBytes(row.GetRawText()), blobs, progress, pages);
                }
            }
            finally { document?.Dispose(); }
        }
        hash.AppendData("]"u8);
    }

    private static bool HasUiArray725(JsonElement value)
    {
        if (value.ValueKind == JsonValueKind.Object)
            return value.TryGetProperty("$schoolLazyArray725", out _) || value.EnumerateObject().Any(p => HasUiArray725(p.Value));
        return value.ValueKind == JsonValueKind.Array && value.EnumerateArray().Any(HasUiArray725);
    }

    private static JsonNode? EncodeUiFragment725(SqliteConnection db, SqliteTransaction tx, string field,
        string json, JsonNode? prior, bool allowMedia617 = false, bool allowJournalMedia648 = false)
    {
        if (Encoding.UTF8.GetByteCount(json) > MaximumUiArrayPageBytes725)
            throw new InvalidDataException("تجاوزت قيمة الحفظ الجزئي سعتها الآمنة.");
        using var document = JsonDocument.Parse(json);
        ValidateObjectParts403(document.RootElement);
        var value = document.RootElement;
        if (value.ValueKind == JsonValueKind.Object && value.TryGetProperty("$schoolLazyArray725", out _))
        {
            return EncodeUiArray751(db,tx,value,prior,allowMedia617,allowJournalMedia648);
        }
        if (value.ValueKind == JsonValueKind.Object && field is "database" or "baseDatabase" or "_localSync302" or "_localSyncAck317" or "v12" or "settings" or "_localSyncV2" or "attachmentFiles748")
        {
            if (prior is JsonObject oldPart && oldPart.Count == 1 && oldPart["$schoolPart311"] is JsonValue reference && reference.TryGetValue<string>(out var sha))
                prior = JsonNode.Parse(ReadBoundedUiPage725(db, tx, sha));
            var result = new JsonObject();
            foreach (var property in value.EnumerateObject())
                result[property.Name] = EncodeUiFragment725(db, tx, property.Name, property.Value.GetRawText(),
                    prior is JsonObject old ? old[property.Name] : null);
            return result;
        }
        if (HasUiArray725(value))
            throw new InvalidDataException("لا يمكن نقل مرجع قائمة السجلات إلى حقل آخر.");
        return EncodeFragment403(db, tx, field, ResolveLazyFragment723(db, tx, json, prior));
    }

    private static JsonNode EncodeUiArray751(SqliteConnection db, SqliteTransaction tx, JsonElement value,
        JsonNode? prior, bool allowMedia617, bool allowJournalMedia648)
    {
        var marker = ReadUiArrayMarker725(value);
        if (prior is not JsonObject original || original.Count != 2 || original["$schoolArray311"] is not JsonArray parts ||
            original["$count311"] is not JsonValue count || !count.TryGetValue<int>(out var originalCount) ||
            parts.Count != (originalCount + 127L) / RowsPerPart311)
            throw new InvalidDataException("مرجع قائمة السجلات لا يطابق موضعها في النسخة المحفوظة.");
        // A COW view may retain an older origin descriptor after a prior
        // successful save. Dirty pages contain explicit rows and go through
        // the current base's ordinary patch writer. Every *reused* page
        // must still be the exact current page at this structural position.
        for (var index = 0; index < (marker.Count + 127L) / RowsPerPart311; index++)
            if (!marker.Pages.ContainsKey(index) && (index >= parts.Count || index >= marker.Parts.Length ||
                parts[index]?.GetValue<string>() != marker.Parts[index] ||
                Math.Min(RowsPerPart311, originalCount - index * RowsPerPart311) != Math.Min(RowsPerPart311, marker.Count - index * RowsPerPart311)))
                throw new InvalidDataException("مرجع صفحة السجلات لا يطابق موضعها في النسخة المحفوظة.");
        var changed = marker.Pages.OrderBy(p => p.Key).Select(p =>
            JsonSerializer.SerializeToElement(new { index = p.Key, json = p.Value.GetRawText(), reuseLazy723 = true }, CompactOptions));
        return PatchArrayPages751(db, tx, original, originalCount, marker.Count, changed, allowMedia617, allowJournalMedia648);
    }

    private static JsonNode? PackProjection751(SqliteConnection db, SqliteTransaction tx, string field, JsonElement value, JsonNode? prior)
    {
        if (value.ValueKind == JsonValueKind.Object && value.TryGetProperty("$schoolLazyArray725", out _))
            return EncodeUiArray751(db, tx, value, prior, false, false);

        if (value.ValueKind == JsonValueKind.Object && field is "database" or "baseDatabase" or "_localSync302" or "_localSyncAck317" or "v12" or "settings" or "_localSyncV2" or "attachmentFiles748")
        {
            if (prior is JsonObject part && part.Count == 1 && part["$schoolPart311"] is JsonValue reference)
                prior = JsonNode.Parse(ReadBoundedUiPage725(db, tx, reference.GetValue<string>()));
            var packed = new JsonObject();
            foreach (var property in value.EnumerateObject())
            {
                if (property.Name.Length is < 1 or > 256 || property.Name is "__proto__" or "prototype" or "constructor")
                    throw new InvalidDataException("Invalid projected save path.");
                packed[property.Name] = PackProjection751(db, tx, property.Name, property.Value,
                    prior is JsonObject old ? old[property.Name] : null);
            }
            return packed;
        }
        if (!ProjectionHasMedia751(value))
            return JsonNode.Parse(EncodeDatabase751(db, tx, value, field))!["database"]?.DeepClone();
        if (value.ValueKind != JsonValueKind.Array)
            return EncodeFragment403(db, tx, field, ResolveLazyFragment723(db, tx, value.GetRawText(), prior));
        var ids = new JsonArray();
        var page = new List<JsonElement>(RowsPerPart311);
        void Flush()
        {
            var json = JsonSerializer.Serialize(page, CompactOptions);
            var resolved = ResolveLazyArrayPage725(db, tx, json, prior, ids.Count);
            using var rows = JsonDocument.Parse(resolved);
            var packed = JsonNode.Parse(EncodeDatabase751(db, tx, rows.RootElement, field))!["database"]!;
            ids.Add(packed["$schoolArray311"]![0]!.DeepClone());
            page.Clear();
        }
        foreach (var row in value.EnumerateArray())
        {
            page.Add(row);
            if (page.Count == RowsPerPart311) Flush();
        }
        if (page.Count > 0) Flush();
        ValidateArrayIdentities725(db, tx, ids);
        return new JsonObject { ["$schoolArray311"] = ids, ["$count311"] = value.GetArrayLength() };
    }
    private static bool ProjectionHasMedia751(JsonElement value)
    {
        bool found = false;
        if (value.ValueKind == JsonValueKind.Array)
            foreach (var row in value.EnumerateArray()) found |= ProjectionHasMedia751(row);
        if (value.ValueKind == JsonValueKind.Object)
            foreach (var property in value.EnumerateObject())
            {
                if (property.Name == "$schoolLazyArray725")
                    throw new InvalidDataException("Unexpected internal reference in a projected save.");
                found |= property.Name == "$schoolLazyBlob723" || ProjectionHasMedia751(property.Value);
            }
        return found;
    }

    private static string RowIdentity725(JsonNode? value)
    {
        if (value is not JsonObject row) return "";
        foreach (var key in new[] { "id", "Id", "operationId", "OperationId" })
            if (row[key] is JsonValue id && (id.TryGetValue<string>(out var text) && !string.IsNullOrEmpty(text) || id.GetValueKind() == JsonValueKind.Number))
                return key + ":" + id.ToJsonString();
        return "";
    }

    // Match only the at-most-128 incoming rows. The prior array can contain
    // millions of rows, so never materialize it to resolve one edited page.
    private static string ResolveLazyArrayPage725(SqliteConnection db, SqliteTransaction tx,
        string json, JsonNode? prior, int pageIndex)
    {
        using var input = JsonDocument.Parse(json);
        if (HasUiArray725(input.RootElement)) throw new InvalidDataException("مرجع قائمة غير مسموح داخل سجل محفوظ.");
        if (!json.Contains("\"$schoolLazyBlob723\"", StringComparison.Ordinal))
        {
            RejectLazyJson723(Encoding.UTF8.GetBytes(json)); return json;
        }
        var next = JsonNode.Parse(json)!.AsArray();
        var needed = next.Select(RowIdentity725).Where(id => id.Length > 0).ToHashSet(StringComparer.Ordinal);
        var found = new HashSet<string>(StringComparer.Ordinal);
        var selected = new JsonArray();
        var extra = new List<JsonNode?>();
        if (prior is JsonObject marker && marker["$schoolArray311"] is JsonArray parts)
        {
            for (var index = 0; index < parts.Count; index++)
            {
                var raw = ReadBoundedUiPage725(db, tx, parts[index]!.GetValue<string>());
                var rows = JsonNode.Parse(raw)!.AsArray();
                if (rows.Count is < 1 or > RowsPerPart311) throw new InvalidDataException("صفحة السجلات الأصلية غير صالحة.");
                foreach (var row in rows)
                {
                    var id = RowIdentity725(row);
                    var matched = id.Length > 0 && needed.Contains(id);
                    if (matched && !found.Add(id)) throw new InvalidDataException("هوية سجل محفوظ مكررة عند إعادة استخدام مرفقه.");
                    if (index == pageIndex) selected.Add(row?.DeepClone());
                    else if (matched) extra.Add(row?.DeepClone());
                }
            }
        }
        else if (prior is not JsonArray empty || empty.Count != 0)
            throw new InvalidDataException("قاعدة صفحة المرفقات المحفوظة غير صالحة.");
        foreach (var row in extra) selected.Add(row);
        return ResolveLazyFragment723(db, tx, json, selected, expanded723: true);
    }

    private static void ValidateArrayIdentities725(SqliteConnection db, SqliteTransaction tx, JsonArray pages)
    {
        // SQLite's temporary index bounds managed memory while retaining the
        // original duplicate-identity rejection across every retained page.
        using (var setup = PartsCommand403(db, tx, "CREATE TEMP TABLE ui_record_ids725(identity TEXT PRIMARY KEY)")) setup.ExecuteNonQuery();
        try
        {
            using var insert = PartsCommand403(db, tx, "INSERT INTO ui_record_ids725(identity) VALUES($id)");
            var identity = insert.Parameters.Add("$id", SqliteType.Text); insert.Prepare();
            foreach (var part in pages)
            {
                var rows = JsonNode.Parse(ReadBoundedUiPage725(db, tx, part!.GetValue<string>()))!.AsArray();
                foreach (var row in rows)
                {
                    var id = RowIdentity725(row); if (id.Length == 0) continue;
                    identity.Value = id;
                    try { insert.ExecuteNonQuery(); }
                    catch (SqliteException error) when (error.SqliteErrorCode == 19)
                    { throw new InvalidDataException("لا يمكن تكرار سجل محفوظ عند إعادة ترتيب مرفقاته.", error); }
                }
            }
        }
        finally
        {
            using var cleanup = PartsCommand403(db, tx, "DROP TABLE ui_record_ids725"); cleanup.ExecuteNonQuery();
        }
    }
}
