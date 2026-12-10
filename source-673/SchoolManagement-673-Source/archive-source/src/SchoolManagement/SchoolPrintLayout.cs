using System;
using System.Text.RegularExpressions;
using System.IO;
using System.Text;

namespace SchoolManagement.Mobile;

// Invoice and result templates share the certificate marker, not its paper direction.
internal static class SchoolPrintLayout
{
    public static bool Landscape(string html)
    {
        if (string.IsNullOrWhiteSpace(html)) return false;
        if (Regex.IsMatch(html, "data-school-print-orientation\\s*=\\s*[\"']portrait[\"']", RegexOptions.IgnoreCase)) return false;
        if (Regex.IsMatch(html, "data-school-print-orientation\\s*=\\s*[\"']landscape[\"']", RegexOptions.IgnoreCase)) return true;
        if (Regex.IsMatch(html, "@page\\s*\\{[^}]*size\\s*:\\s*[^;}]*portrait", RegexOptions.IgnoreCase)) return false;
        if (Regex.IsMatch(html, "@page\\s*\\{[^}]*size\\s*:\\s*[^;}]*landscape", RegexOptions.IgnoreCase)) return true;
        return html.Contains("data-ct-document", StringComparison.Ordinal);
    }
    public static void Validate(string html)
    {
        if (string.IsNullOrWhiteSpace(html)) throw new InvalidDataException("لا يوجد مستند جاهز للطباعة.");
        if (html.Length > 48 * 1024 * 1024) throw new InvalidDataException("حجم المستند كبير؛ اختر عدد صفحات أقل.");
    }

    public static (double Width, double Height) Paper(string html)
    {
        if (Regex.IsMatch(html ?? "", @"@page\s*\{[^}]*size\s*:\s*A5\b", RegexOptions.IgnoreCase)) return (148 / 25.4, 210 / 25.4);
        return (210 / 25.4, 297 / 25.4);
    }

    public static string SafeTitle(string? title)
    {
        var safe = string.Join("_", (title ?? "").Split(Path.GetInvalidFileNameChars())).Trim().TrimEnd('.');
        if (safe.Length > 80) safe = safe.Substring(0, 80).TrimEnd('.');
        if (string.IsNullOrWhiteSpace(safe) || Regex.IsMatch(safe, @"^(CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9])(?:\.|$)", RegexOptions.IgnoreCase)) return "School-document";
        return safe;
    }

    public static void VerifyPdf(string path)
    {
        using var stream = File.OpenRead(path);
        if (stream.Length < 100 || stream.Length > 80L * 1024 * 1024) throw new InvalidDataException("حجم PDF غير صالح.");
        var header = new byte[5];
        if (stream.Read(header, 0, 5) != 5 || Encoding.ASCII.GetString(header) != "%PDF-")
            throw new InvalidDataException("لم ينتج عارض المستندات ملف PDF صالحًا.");
    }

    public static void RecordFailure(string platform, string phase, Exception error)
    {
        // Do not log the HTML, title, account credentials, file paths or exception message.
        try
        {
            var dir = Path.Combine(Microsoft.Maui.Storage.FileSystem.Current.AppDataDirectory, "diagnostics");
            Directory.CreateDirectory(dir);
            var path = Path.Combine(dir, "printing.log");
            if (File.Exists(path) && new FileInfo(path).Length > 256 * 1024) File.Move(path, path + ".previous", true);
            File.AppendAllText(path, DateTime.UtcNow.ToString("O") + " " + platform + " " + phase + " " + error.GetType().Name + " 0x" + error.HResult.ToString("X8") + Environment.NewLine);
        }
        catch { System.Diagnostics.Trace.WriteLine("Printing diagnostics unavailable: " + error.GetType().Name); }
    }
}
