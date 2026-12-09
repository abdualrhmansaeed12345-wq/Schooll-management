using System;
using System.IO;
using System.Linq;
using System.Security.Cryptography;
using System.Text.Json;
using System.Threading.Tasks;

namespace SchoolManagement.Mobile;

// Portable copies hydrate the existing portal wire payload only. The committed
// database, operation IDs, decisions and IndexedDB entries are never changed.
internal static class PortableProofBackup406
{
    internal static async Task<byte[]> PrepareAsync(byte[] snapshot, long maximum, Func<string, Task<string>> read)
    {
        if (snapshot.LongLength > maximum) throw new InvalidDataException("حجم النسخة يتجاوز حد الجهاز.");
        if (!HasReferences411(snapshot)) return snapshot;
        using var document = JsonDocument.Parse(snapshot);
        var root = document.RootElement;
        if (root.ValueKind != JsonValueKind.Object) throw new InvalidDataException("بيانات النسخة ليست مساحة مدرسة.");
        bool References(JsonElement row) => row.ValueKind == JsonValueKind.Object && row.TryGetProperty("payload", out var p) && p.ValueKind == JsonValueKind.Object &&
            (p.TryGetProperty("proofStorageKey", out _) || p.TryGetProperty("attachmentStorageKeys", out _));
        if (!root.TryGetProperty("v12", out var v12) || v12.ValueKind != JsonValueKind.Object ||
            !new[] { "portalQueue", "portalRejected" }.Any(name => v12.TryGetProperty(name, out var rows) && rows.ValueKind == JsonValueKind.Array && rows.EnumerateArray().Any(References))) return snapshot;
        using var output = new LimitedOutput(maximum);
        using var writer = new Utf8JsonWriter(output, new JsonWriterOptions { Encoder = System.Text.Encodings.Web.JavaScriptEncoder.UnsafeRelaxedJsonEscaping });
        writer.WriteStartObject();
        foreach (var property in root.EnumerateObject())
        {
            writer.WritePropertyName(property.Name);
            if (property.Name != "v12") { property.Value.WriteTo(writer); continue; }
            writer.WriteStartObject();
            foreach (var table in v12.EnumerateObject())
            {
                writer.WritePropertyName(table.Name);
                if (table.Name is not ("portalQueue" or "portalRejected") || table.Value.ValueKind != JsonValueKind.Array) { table.Value.WriteTo(writer); continue; }
                writer.WriteStartArray();
                foreach (var row in table.Value.EnumerateArray())
                {
                    if (!References(row)) row.WriteTo(writer);
                    else
                    {
                        writer.WriteStartObject();
                        foreach (var field in row.EnumerateObject())
                        {
                            writer.WritePropertyName(field.Name);
                            if (field.Name == "payload") await WritePayload(field.Value, writer, read).ConfigureAwait(false);
                            else field.Value.WriteTo(writer);
                        }
                        writer.WriteEndObject();
                    }
                    writer.Flush();
                }
                writer.WriteEndArray();
            }
            writer.WriteEndObject();
        }
        writer.WriteEndObject(); writer.Flush(); return output.ToArray();
    }

    private static bool HasReferences411(byte[] snapshot)
    {
        var reader=new Utf8JsonReader(snapshot);
        if(!reader.Read()||reader.TokenType!=JsonTokenType.StartObject)throw new InvalidDataException("بيانات النسخة ليست مساحة مدرسة.");
        while(reader.Read()&&reader.TokenType!=JsonTokenType.EndObject)
        {
            if(reader.TokenType!=JsonTokenType.PropertyName)throw new JsonException();
            bool extension=reader.ValueTextEquals("v12");if(!reader.Read())throw new JsonException();
            if(!extension||reader.TokenType!=JsonTokenType.StartObject){reader.Skip();continue;}
            while(reader.Read()&&reader.TokenType!=JsonTokenType.EndObject)
            {
                if(reader.TokenType!=JsonTokenType.PropertyName)throw new JsonException();
                bool queue=reader.ValueTextEquals("portalQueue")||reader.ValueTextEquals("portalRejected");if(!reader.Read())throw new JsonException();
                if(!queue||reader.TokenType!=JsonTokenType.StartArray){reader.Skip();continue;}
                // Only queue records can own these references. All other school history is skipped.
                int depth=reader.CurrentDepth;
                while(reader.Read()&&!(reader.TokenType==JsonTokenType.EndArray&&reader.CurrentDepth==depth))
                    if(reader.TokenType==JsonTokenType.PropertyName&&(reader.ValueTextEquals("proofStorageKey")||reader.ValueTextEquals("attachmentStorageKeys")))return true;
            }
        }
        if(reader.TokenType!=JsonTokenType.EndObject||reader.Read())throw new JsonException();return false;
    }

    private static async Task WritePayload(JsonElement payload, Utf8JsonWriter writer, Func<string, Task<string>> read)
    {
        string? proof = null;
        if (payload.TryGetProperty("proofStorageKey", out var key)) proof = await Proof(key, payload, read).ConfigureAwait(false);
        var references = payload.TryGetProperty("attachmentStorageKeys", out var refs) ? refs.EnumerateArray().ToArray() : Array.Empty<JsonElement>();
        if (references.Length > 5 || references.Select(r => r.GetProperty("index").GetInt32()).Distinct().Count() != references.Length)
            throw new InvalidDataException("مراجع مرفقات النسخة غير صالحة.");
        if (references.Length > 0 && (!payload.TryGetProperty("attachments", out var attachments) || attachments.ValueKind != JsonValueKind.Array ||
            references.Any(r => r.GetProperty("index").GetInt32() < 0 || r.GetProperty("index").GetInt32() >= attachments.GetArrayLength())))
            throw new InvalidDataException("مرجع مرفق لا يقابله مستند في الطلب.");
        writer.WriteStartObject();
        foreach (var field in payload.EnumerateObject())
        {
            if (field.Name is "proofStorageKey" or "attachmentStorageKeys" || proof != null && field.Name == "proofData") continue;
            writer.WritePropertyName(field.Name);
            if (field.Name != "attachments" || references.Length == 0) { field.Value.WriteTo(writer); continue; }
            writer.WriteStartArray(); int index = 0;
            foreach (var attachment in field.Value.EnumerateArray())
            {
                var reference = references.FirstOrDefault(r => r.GetProperty("index").GetInt32() == index); index++;
                if (reference.ValueKind == JsonValueKind.Undefined) attachment.WriteTo(writer);
                else
                {
                    var data = await Proof(reference.GetProperty("key"), attachment, read).ConfigureAwait(false);
                    writer.WriteStartObject();
                    foreach (var item in attachment.EnumerateObject()) if (item.Name != "proofData") item.WriteTo(writer);
                    writer.WriteString("proofData", data); writer.WriteEndObject();
                }
                writer.Flush();
            }
            writer.WriteEndArray();
        }
        if (proof != null) writer.WriteString("proofData", proof);
        writer.WriteEndObject();
    }

    private static async Task<string> Proof(JsonElement key, JsonElement metadata, Func<string, Task<string>> read)
    {
        var name = key.GetString() ?? "";
        if (!System.Text.RegularExpressions.Regex.IsMatch(name, @"^(PENDING-[A-Za-z0-9_-]{12,120}|DATA-[A-Za-z0-9_-]{5,120}-[0-4])$"))
            throw new InvalidDataException("مرجع مرفق النسخة غير صالح.");
        var data = await read(name).ConfigureAwait(false);
        if (data.Length > 14 * 1024 * 1024 || !System.Text.RegularExpressions.Regex.IsMatch(data, @"^data:(image/(jpeg|png|webp)|application/pdf);base64,[A-Za-z0-9+/=]+$"))
            throw new InvalidDataException("مرفق محلي مفقود أو غير صالح؛ لم تُنشأ نسخة ناقصة.");
        var bytes = Convert.FromBase64String(data[(data.IndexOf(',') + 1)..]);
        try
        {
            var expected = metadata.TryGetProperty("proofId", out var id) ? id.GetString() : null;
            if (!string.Equals(expected, "PROOF-" + Convert.ToHexString(SHA256.HashData(bytes)), StringComparison.OrdinalIgnoreCase))
                throw new InvalidDataException("بصمة المرفق لا تطابق الطلب؛ لم تُنشأ نسخة ناقصة.");
        }
        finally { CryptographicOperations.ZeroMemory(bytes); }
        return data;
    }

    private sealed class LimitedOutput(long maximum) : Stream
    {
        private readonly MemoryStream output = new();
        public byte[] ToArray() => output.ToArray();
        public override bool CanRead => false;
        public override bool CanSeek => false;
        public override bool CanWrite => true;
        public override long Length => output.Length;
        public override long Position { get => output.Position; set => throw new NotSupportedException(); }
        public override void Flush() => output.Flush();
        public override int Read(byte[] buffer, int offset, int count) => throw new NotSupportedException();
        public override long Seek(long offset, SeekOrigin origin) => throw new NotSupportedException();
        public override void SetLength(long value) => throw new NotSupportedException();
        public override void Write(ReadOnlySpan<byte> buffer)
        { if (Length + buffer.Length > maximum) throw new InvalidDataException("النسخة مع مرفقاتها تتجاوز حد الجهاز؛ لم يُحفظ ملف ناقص."); output.Write(buffer); }
        public override void Write(byte[] buffer, int offset, int count) => Write(buffer.AsSpan(offset, count));
        protected override void Dispose(bool disposing) { if (disposing) output.Dispose(); base.Dispose(disposing); }
    }
}
