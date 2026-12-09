using System.IO.Compression;
using System.Text.Json.Nodes;

namespace SchoolManagement.SyncApi.Infrastructure;

// Native validation runs before every trusted JS validation call. No proof flag
// is accepted from a wire payload, and no raw school attachment is logged.
internal static class StudentAttachmentFileValidation454
{
    private const int DefaultFileBytes = 5 * 1024 * 1024;
    private const int MaximumFileBytes = 10 * 1024 * 1024;
    private static readonly Dictionary<string, string[]> Extensions = new(StringComparer.Ordinal) {
        ["image/jpeg"] = ["jpg", "jpeg"], ["image/png"] = ["png"], ["image/webp"] = ["webp"],
        ["application/pdf"] = ["pdf"],
        ["application/vnd.openxmlformats-officedocument.wordprocessingml.document"] = ["docx"]
    };
    private static readonly HashSet<string> DefaultMimes = new(["image/jpeg", "image/png", "image/webp", "application/pdf"], StringComparer.Ordinal);

    internal static bool TouchesManagedDomain(JsonObject input)
    {
        if(input["changes"] is not JsonArray changes)return false;
        static bool Managed(JsonNode? value)=>value is JsonObject row&&row["kind"]?.ToString()=="studentAttachment292";
        // One immutable input owns this lookup. An unrelated audit must not
        // rescan every historical audit for each imported grade. Build lazily
        // and stop on the original first match, including wildcard queries,
        // so later states and malformed values keep their short-circuit order.
        var managedIds483 = new Dictionary<JsonArray, HashSet<string?>>(ReferenceEqualityComparer.Instance);
        bool HasManaged483(JsonArray ledger, string? id)
        {
            if (managedIds483.TryGetValue(ledger, out var known)) return id is null ? known.Count > 0 : known.Contains(id);
            var identities = new HashSet<string?>(StringComparer.Ordinal);
            foreach (var row in ledger.OfType<JsonObject>())
            {
                if (!Managed(row)) continue;
                if (id is null) return true;
                var rowId = row["id"]?.ToString();
                if (rowId == id) return true;
                identities.Add(rowId);
            }
            managedIds483.Add(ledger, identities);
            return false;
        }
        foreach(var change in changes.OfType<JsonObject>())
        {
            if(change["path"] is not JsonArray {Count:>0} path)continue;
            var root=path[0]?.ToString();
            if(root=="studentAttachments292")return true;
            if(root=="settings"&&(path.Count>1&&path[1]?.ToString()=="attachmentSettings292"||path.Count==1&&!JsonNode.DeepEquals((change["before"] as JsonObject)?["attachmentSettings292"],(change["after"] as JsonObject)?["attachmentSettings292"])))return true;
            if(root!="v12"||path.Count<2||path[1]?.ToString()!="operationLedger")continue;
            if(Managed(change["before"])||Managed(change["after"]))return true;
            var id=path.Count>2?(path[2] as JsonObject)?["id"]?.ToString():null;
            foreach(var state in new[]{input["before"],input["after"]})
                if(state?["v12"]?["operationLedger"] is JsonArray ledger&&HasManaged483(ledger,id))return true;
        }
        return false;
    }

    internal static void RejectCompactRoute(JsonObject input)
    {
        if (TouchesManagedDomain(input)) throw new ApiProblemException(409,"ATTACHMENT_MIXED_COMPACT_SCOPE","عملية المرفق المختلطة مع ترحيل السنة أو الاستيراد المجمع تحتاج تحققها الكامل؛ بقي أصل العملية محفوظًا.");
    }

    internal static void Validate(JsonObject input)
    {
        if (input["changes"] is not JsonArray changes || !changes.OfType<JsonObject>().Any(c => c["path"]?[0]?.ToString() == "studentAttachments292")) return;
        if (input["before"] is not JsonObject before || input["after"] is not JsonObject after) throw Invalid("نطاق التحقق من المرفق غير مكتمل.");
        var config = before["settings"]?["attachmentSettings292"] as JsonObject;
        var maximum = ConfigMaximum(config?["maxFileBytes"]);
        var configured = (config?["allowedMimes"] as JsonArray ?? []).Select(n => n?.ToString() ?? "").Where(Extensions.ContainsKey).ToHashSet(StringComparer.Ordinal);
        var allowed = configured.Count == 0 ? DefaultMimes : configured;
        var old = new Dictionary<string, JsonObject>(StringComparer.Ordinal);
        foreach (var item in before["studentAttachments292"] as JsonArray ?? [])
        {
            if (item is not JsonObject row || !old.TryAdd(row["id"]?.ToString() ?? "", row)) throw Invalid("معرف مرفق سابق مكرر أو غير صالح.");
        }
        long decodedTotal = 0;
        foreach (var item in after["studentAttachments292"] as JsonArray ?? [])
        {
            if (item is not JsonObject row) throw Invalid("سجل المرفق غير صالح.");
            var id = row["id"]?.ToString() ?? "";
            if (old.TryGetValue(id, out var prior) && JsonNode.DeepEquals(row["data"], prior["data"]) && JsonNode.DeepEquals(row["dataUrl"], prior["dataUrl"]) && JsonNode.DeepEquals(row["mime"], prior["mime"]) && JsonNode.DeepEquals(row["size"], prior["size"]) && JsonNode.DeepEquals(row["originalName"], prior["originalName"])) continue;
            var data = String(row, "data");
            var mime = String(row, "mime");
            var name = String(row, "originalName");
            if (!allowed.Contains(mime) || !Extensions.TryGetValue(mime, out var extensions)) throw Invalid("نوع الملف غير مسموح في إعدادات المدرسة.");
            if (name.Length is < 1 or > 150 || name != name.Trim() || name is "." or ".." || name.Any(ch => ch < 32 || "\\/:*?\"<>".Contains(ch)) || !extensions.Contains(Path.GetExtension(name).TrimStart('.').ToLowerInvariant(), StringComparer.Ordinal)) throw Invalid("اسم الملف أو امتداده غير صالح.");
            var marker = data.IndexOf(";base64,", StringComparison.Ordinal);
            if (!data.StartsWith("data:", StringComparison.Ordinal) || marker is < 6 or > 150 || !data.AsSpan(5, marker - 5).Equals(mime.AsSpan(), StringComparison.OrdinalIgnoreCase)) throw Invalid("محتوى الملف لا يطابق نوعه.");
            var encoded = data.AsSpan(marker + 8);
            if (encoded.Length == 0 || encoded.Length > ((maximum + 2L) / 3) * 4 || encoded.Length % 4 != 0) throw Invalid("حجم المحتوى أو ترميز Base64 غير صالح.");
            var padding = encoded[^1] == '=' ? encoded.Length > 1 && encoded[^2] == '=' ? 2 : 1 : 0;
            for (var index = 0; index < encoded.Length; index++)
            {
                var ch = encoded[index];
                if (index >= encoded.Length - padding ? ch != '=' : !(ch is >= 'A' and <= 'Z' or >= 'a' and <= 'z' or >= '0' and <= '9' or '+' or '/')) throw Invalid("ترميز Base64 غير صالح.");
            }
            var length = encoded.Length / 4 * 3 - padding;
            if (length is <= 0 || length > maximum || row["size"] is not JsonValue size || !size.TryGetValue<long>(out var declared) || declared != length) throw Invalid("حجم الملف لا يطابق المحتوى أو يتجاوز الحد.");
            decodedTotal += length;
            if (decodedTotal > 64L * 1024 * 1024) throw new ApiProblemException(413, "ATTACHMENT_VALIDATION_BUDGET", "تجاوز محتوى المرفقات ميزانية التحقق؛ لم تُعتمد العملية جزئيًا.");
            var bytes = new byte[length];
            if (!Convert.TryFromBase64Chars(encoded, bytes, out var written) || written != length || !Convert.ToBase64String(bytes).AsSpan().SequenceEqual(encoded)) throw Invalid("ترميز Base64 غير قياسي أو غير صالح.");
            if (!Signature(mime, bytes)) throw Invalid("توقيع الملف لا يطابق نوعه.");
        }
    }

    private static int ConfigMaximum(JsonNode? value)
    {
        if (!double.TryParse(value?.ToString(), System.Globalization.NumberStyles.Float, System.Globalization.CultureInfo.InvariantCulture, out var number) || !double.IsFinite(number) || number == 0) return DefaultFileBytes;
        return (int)Math.Clamp(Math.Floor(number), 256 * 1024, MaximumFileBytes);
    }
    private static string String(JsonObject row, string key)
        => row[key] is JsonValue value && value.TryGetValue<string>(out var text) ? text : throw Invalid("حقل الملف غير صالح: " + key);
    private static ApiProblemException Invalid(string message) => new(409, "ATTACHMENT_FILE_INVALID", message);
    private static bool Signature(string mime, byte[] bytes)
    {
        if (mime == "application/pdf") return bytes.AsSpan().StartsWith("%PDF-"u8);
        if (mime == "image/jpeg") return bytes.Length >= 3 && bytes[0] == 255 && bytes[1] == 216 && bytes[2] == 255;
        if (mime == "image/png") return bytes.AsSpan().StartsWith(new byte[] {137, 80, 78, 71, 13, 10, 26, 10});
        if (mime == "image/webp") return bytes.Length > 12 && bytes.AsSpan(0,4).SequenceEqual("RIFF"u8) && bytes.AsSpan(8,4).SequenceEqual("WEBP"u8);
        if (mime != "application/vnd.openxmlformats-officedocument.wordprocessingml.document") return false;
        try
        {
            using var stream = new MemoryStream(bytes, writable:false);
            using var archive = new ZipArchive(stream, ZipArchiveMode.Read, leaveOpen:false);
            if (archive.Entries.Count is < 2 or > 10000) return false;
            return archive.GetEntry("[Content_Types].xml") is not null && archive.GetEntry("word/document.xml") is not null;
        }
        catch (InvalidDataException) { return false; }
    }
}
