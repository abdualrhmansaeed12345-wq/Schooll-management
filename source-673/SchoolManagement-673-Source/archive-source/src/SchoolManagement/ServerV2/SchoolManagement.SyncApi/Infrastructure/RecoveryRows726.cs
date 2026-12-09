using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;

namespace SchoolManagement.SyncApi.Infrastructure;

// Index historical rows from the authenticated archive. Keep the school identity,
// users and all domains used by SnapshotValidator in the ordinary validation path.
internal sealed class RecoveryRows726 : IDisposable
{
    private const int MaxRow = 16 * 1024 * 1024;
    private const long MaxIndexJson = 384L * 1024 * 1024;
    private readonly string _key = "$restore-" + Guid.NewGuid().ToString("N");
    private readonly FileStream _rows;
    private readonly List<(long Offset, int Bytes, byte[] Digest)> _index = [];
    private static readonly HashSet<string> History = new(StringComparer.Ordinal)
    {
        "studentAttachments292", "studentDocuments", "monthlyAssessments", "grades", "attendance", "studentAttendance",
        "operationLedger", "feeSettingsAudit292", "journalLines", "journalEntries", "salaryTransactions",
        "invoices", "receipts", "vouchers", "inventoryMovements", "auditLog", "notifications"
    };

    internal RecoveryRows726()
    {
        var options = new FileStreamOptions { Mode = FileMode.CreateNew, Access = FileAccess.ReadWrite,
            Share = FileShare.None, Options = FileOptions.DeleteOnClose };
        if (!OperatingSystem.IsWindows()) options.UnixCreateMode = UnixFileMode.UserRead | UnixFileMode.UserWrite;
        _rows = new FileStream(Path.Combine(Path.GetTempPath(), Path.GetRandomFileName()), options);
    }
    public void Dispose() => _rows.Dispose();

    internal JsonDocument Read(Stream plain, CancellationToken ct)
    {
        using var projection = new MemoryStream();
        using var writer = new Utf8JsonWriter(projection, new() { Encoder = System.Text.Encodings.Web.JavaScriptEncoder.UnsafeRelaxedJsonEscaping });
        var buffer = new byte[128 * 1024];
        var filled = 0;
        var state = new JsonReaderState(new JsonReaderOptions { MaxDepth = 128 });
        var lastProperty = "";
        var insideV12 = false;
        var arrayDepth = -1;
        while (true)
        {
            ct.ThrowIfCancellationRequested();
            var n = plain.Read(buffer, filled, buffer.Length - filled);
            filled += n;
            var reader = new Utf8JsonReader(buffer.AsSpan(0, filled), n == 0, state);
            while (true)
            {
                var before = reader;
                if (!reader.Read()) break;
                if (reader.TokenType == JsonTokenType.StartObject && arrayDepth >= 0 && reader.CurrentDepth == arrayDepth + 1)
                {
                    if (!JsonDocument.TryParseValue(ref reader, out var row)) { reader = before; break; }
                    using (row) Store(row.RootElement, writer);
                }
                else
                {
                    switch (reader.TokenType)
                    {
                        case JsonTokenType.PropertyName:
                            lastProperty = reader.GetString()!;
                            if (lastProperty == _key) throw new InvalidDataException("حقل استعادة محجوز في النسخة.");
                            writer.WritePropertyName(lastProperty); break;
                        case JsonTokenType.StartObject:
                            if (reader.CurrentDepth == 1) insideV12 = lastProperty == "v12";
                            writer.WriteStartObject(); break;
                        case JsonTokenType.EndObject:
                            if (reader.CurrentDepth == 1) insideV12 = false;
                            writer.WriteEndObject(); break;
                        case JsonTokenType.StartArray:
                            if (arrayDepth < 0 && (reader.CurrentDepth == 1 || reader.CurrentDepth == 2 && insideV12) && History.Contains(lastProperty))
                                arrayDepth = reader.CurrentDepth;
                            writer.WriteStartArray(); break;
                        case JsonTokenType.EndArray:
                            if (reader.CurrentDepth == arrayDepth) arrayDepth = -1;
                            writer.WriteEndArray(); break;
                        case JsonTokenType.String: writer.WriteStringValue(reader.GetString()); break;
                        case JsonTokenType.Number: writer.WriteRawValue(reader.ValueSpan, skipInputValidation: true); break;
                        case JsonTokenType.True: writer.WriteBooleanValue(true); break;
                        case JsonTokenType.False: writer.WriteBooleanValue(false); break;
                        case JsonTokenType.Null: writer.WriteNullValue(); break;
                        default: throw new InvalidDataException("بنية ملف المدرسة غير صالحة.");
                    }
                }
                if (writer.BytesCommitted + writer.BytesPending > MaxIndexJson)
                    throw new InvalidDataException("تجاوز فهرس البيانات المتبقية سعة الاستعادة. النسخة الأصلية محفوظة.");
            }
            var consumed = checked((int)reader.BytesConsumed);
            state = reader.CurrentState;
            if (n == 0) { if (consumed != filled) throw new EndOfStreamException(); break; }
            filled -= consumed;
            if (filled > 0) buffer.AsSpan(consumed, filled).CopyTo(buffer);
            if (filled == buffer.Length)
            {
                if (buffer.Length >= MaxRow + 65536) throw new InvalidDataException("يتجاوز سجل واحد سعة الاستعادة.");
                Array.Resize(ref buffer, Math.Min(MaxRow + 65536, buffer.Length * 2));
            }
        }
        writer.Flush(); _rows.Flush(); projection.Position = 0;
        return JsonDocument.Parse(projection);
    }

    private void Store(JsonElement row, Utf8JsonWriter writer)
    {
        if (row.TryGetProperty(_key, out _)) throw new InvalidDataException("حقل استعادة محجوز في السجل.");
        var bytes = Encoding.UTF8.GetBytes(row.GetRawText());
        if (bytes.Length > MaxRow) throw new InvalidDataException("يتجاوز سجل واحد 16 ميجابايت.");
        var position = _rows.Position;
        _rows.Write(bytes);
        writer.WriteStartObject();
        if (row.TryGetProperty("id", out var id)) { writer.WritePropertyName("id"); id.WriteTo(writer); }
        writer.WriteNumber(_key, _index.Count);
        writer.WriteEndObject();
        _index.Add((position, bytes.Length, SHA256.HashData(bytes)));
    }

    private byte[] Load(int index)
    {
        if ((uint)index >= (uint)_index.Count) throw new InvalidDataException("فهرس سجل الاستعادة غير صالح.");
        var (offset, length, digest) = _index[index];
        var bytes = new byte[length];
        _rows.Position = offset; _rows.ReadExactly(bytes);
        if (!CryptographicOperations.FixedTimeEquals(digest, SHA256.HashData(bytes)))
            throw new InvalidDataException("لم تطابق بيانات سجل الاستعادة بصمته.");
        return bytes;
    }

    internal JsonElement Resolve(JsonElement element)
    {
        if (element.ValueKind != JsonValueKind.Object || !element.TryGetProperty(_key, out var marker)) return element;
        using var row = JsonDocument.Parse(Load(marker.GetInt32()));
        return row.RootElement.Clone();
    }

    internal JsonNode? Expand(JsonNode? node, long budget = 16L * 1024 * 1024)
    {
        long used = 0;
        JsonNode? Visit(JsonNode? next)
        {
            if (next is JsonObject obj)
            {
                if (obj[_key] is JsonValue marker)
                {
                    var index = marker.GetValue<int>();
                    if ((uint)index >= (uint)_index.Count || (used += _index[index].Bytes) > budget)
                        throw new InvalidDataException("سجل الاستعادة يتجاوز ميزانية الحفظ.");
                    return JsonNode.Parse(Load(index));
                }
                var result = new JsonObject();
                foreach (var item in obj) result[item.Key] = Visit(item.Value);
                return result;
            }
            if (next is JsonArray a) return new JsonArray(a.Select(Visit).ToArray());
            return next?.DeepClone();
        }
        return Visit(node);
    }
}
