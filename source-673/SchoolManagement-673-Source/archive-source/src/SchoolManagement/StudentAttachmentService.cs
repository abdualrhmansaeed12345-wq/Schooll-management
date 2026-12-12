using System;
using System.Collections.Generic;
using System.IO;
using System.IO.Compression;
using System.Linq;
using System.Text.Json;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.Maui.ApplicationModel;
using Microsoft.Maui.Storage;
using Microsoft.Maui.Devices;

namespace SchoolManagement.Mobile;

internal static class StudentAttachmentService
{
    private const int DefaultMaximum = 5 * 1024 * 1024;
    private const int HardMaximum = 10 * 1024 * 1024;
    private static bool _picking;
    private static bool IsWordDocument(byte[] bytes)
    {
        try
        {
            using var stream = new MemoryStream(bytes, writable: false);
            using var archive = new ZipArchive(stream, ZipArchiveMode.Read, leaveOpen: false);
            return archive.Entries.Any(entry => entry.FullName.Equals("[Content_Types].xml", StringComparison.OrdinalIgnoreCase))
                && archive.Entries.Any(entry => entry.FullName.StartsWith("word/", StringComparison.OrdinalIgnoreCase));
        }
        catch { return false; }
    }
    private static string Mime(byte[] b)
    {
        if (b.Length >= 5 && b[0] == 37 && b[1] == 80 && b[2] == 68 && b[3] == 70 && b[4] == 45) return "application/pdf";
        if (b.Length >= 8 && b[0] == 137 && b[1] == 80 && b[2] == 78 && b[3] == 71 && b[4] == 13 && b[5] == 10 && b[6] == 26 && b[7] == 10) return "image/png";
        if (b.Length >= 3 && b[0] == 255 && b[1] == 216 && b[2] == 255) return "image/jpeg";
        if (b.Length >= 12 && System.Text.Encoding.ASCII.GetString(b, 0, 4) == "RIFF" && System.Text.Encoding.ASCII.GetString(b, 8, 4) == "WEBP") return "image/webp";
        if (b.Length >= 4 && b[0] == 80 && b[1] == 75 && b[2] == 3 && b[3] == 4 && IsWordDocument(b)) return "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
        throw new InvalidDataException("اختر ملف PDF أو صورة PNG أو JPEG أو WebP أو مستند Word صالحاً حسب إعداد المدرسة.");
    }
    public static async Task<string?> PickAsync(string requestId, int maximum = DefaultMaximum, IEnumerable<string>? allowedMimes = null, bool compressImages = true)
    {
        if (_picking) return null;
        _picking = true;
        try
        {
            maximum = Math.Clamp(maximum, 256 * 1024, HardMaximum);
            var allowed = new HashSet<string>((allowedMimes ?? Array.Empty<string>()).Where(value => !string.IsNullOrWhiteSpace(value)), StringComparer.OrdinalIgnoreCase);
            if (allowed.Count == 0) foreach (var defaultMime in new[] { "application/pdf", "image/png", "image/jpeg", "image/webp" }) allowed.Add(defaultMime);
            var file = await FilePicker.Default.PickAsync(new PickOptions { PickerTitle = "إضافة مرفق للطالب", FileTypes = new FilePickerFileType(new Dictionary<DevicePlatform, IEnumerable<string>> { [DevicePlatform.WinUI] = new[] { ".pdf", ".png", ".jpg", ".jpeg", ".webp", ".docx" }, [DevicePlatform.Android] = new[] { "application/pdf", "image/png", "image/jpeg", "image/webp", "application/vnd.openxmlformats-officedocument.wordprocessingml.document" } }) });
            if (file is null) return null;
            using var timeout = new CancellationTokenSource(TimeSpan.FromSeconds(30));
            return await Task.Run(async () =>
            {
                using var input = await file.OpenReadAsync().ConfigureAwait(false);
                var bytes = await AttachmentReadPolicy326.ReadAsync(input, maximum, compressImages, timeout.Token);
                timeout.Token.ThrowIfCancellationRequested();
                var mime = Mime(bytes);
                if (!allowed.Contains(mime)) throw new InvalidDataException("نوع الملف غير مسموح في إعدادات المدرسة.");
                return JsonSerializer.Serialize(new { requestId, name = Path.GetFileName(file.FileName), mime, size = bytes.Length, data = "data:" + mime + ";base64," + Convert.ToBase64String(bytes) });
            }, timeout.Token);
        }
        finally { _picking = false; }
    }
    internal static async Task<IReadOnlyList<FileResult>> PickBulk597Async()
    {
        if (_picking) throw new InvalidOperationException("أكمل اختيار الملف السابق أولاً.");
        _picking = true;
        try
        {
            var files = await FilePicker.Default.PickMultipleAsync(new PickOptions { PickerTitle = "استيراد مرفقات الطلاب", FileTypes = new FilePickerFileType(new Dictionary<DevicePlatform, IEnumerable<string>> { [DevicePlatform.WinUI] = new[] { ".pdf", ".png", ".jpg", ".jpeg", ".webp", ".docx" }, [DevicePlatform.Android] = new[] { "application/pdf", "image/png", "image/jpeg", "image/webp", "application/vnd.openxmlformats-officedocument.wordprocessingml.document" } }) });
            var selected = (files ?? Array.Empty<FileResult>()).Take(1001).ToArray();
            if (selected.Length > 1000) throw new InvalidDataException("اختر 1000 ملف أو أقل في الدفعة.");
            return selected;
        }
        finally { _picking = false; }
    }
    internal static async Task<string> ReadBulk597Async(FileResult file,string requestId,int index)
    {
        using var timeout = new CancellationTokenSource(TimeSpan.FromSeconds(45));
        // Keep the picker on the dispatcher. Opening a content URI, reading,
        // MIME detection and base64 encoding can all block on Android too.
        async Task<string> ReadPayload()
        {
            using var input = await file.OpenReadAsync().ConfigureAwait(false);
            var bytes = await AttachmentReadPolicy326.ReadAsync(input, HardMaximum, true, timeout.Token);
            timeout.Token.ThrowIfCancellationRequested();
            var mime = Mime(bytes);
            return JsonSerializer.Serialize(new { requestId,index,name=Path.GetFileName(file.FileName),mime,size=bytes.Length,data="data:"+mime+";base64,"+Convert.ToBase64String(bytes) });
        }
        return await Task.Run(ReadPayload, timeout.Token);
    }
    public static async Task OpenAsync(string json)
    {
        using var doc = JsonDocument.Parse(json); var root = doc.RootElement;
        var maximum = root.TryGetProperty("maxFileBytes", out var maxValue) && maxValue.TryGetInt32(out var parsedMaximum) ? Math.Clamp(parsedMaximum, 256 * 1024, HardMaximum) : HardMaximum;
        var data = root.GetProperty("data").GetString() ?? ""; var split = data.IndexOf(',');
        if (split < 0 || data.Length > maximum * 4 / 3 + 400) throw new InvalidDataException("المرفق غير صالح أو أكبر من الحد المسموح.");
        var bytes = Convert.FromBase64String(data[(split + 1)..]);
        if (bytes.Length == 0 || bytes.Length > maximum) throw new InvalidDataException("المرفق غير صالح أو أكبر من الحد المسموح.");
        var mime = Mime(bytes);
        if (data[..split] != "data:" + mime + ";base64") throw new InvalidDataException("نوع المرفق لا يطابق محتواه.");
        var ext = mime switch { "application/pdf" => ".pdf", "image/png" => ".png", "image/jpeg" => ".jpg", "image/webp" => ".webp", _ => ".docx" };
        var path = Path.Combine(FileSystem.CacheDirectory, "student-attachment-" + Convert.ToHexString(System.Security.Cryptography.SHA256.HashData(bytes)) + ext);
        await File.WriteAllBytesAsync(path, bytes);
        await Launcher.Default.OpenAsync(new OpenFileRequest("عرض مرفق الطالب", new ReadOnlyFile(path, mime)));
    }
}
