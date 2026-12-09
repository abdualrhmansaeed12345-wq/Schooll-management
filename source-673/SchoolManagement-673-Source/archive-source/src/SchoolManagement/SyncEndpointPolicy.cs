using System;
using System.IO;
using System.Text.RegularExpressions;

namespace SchoolManagement.Mobile;

internal static class SyncEndpointPolicy
{
    public const string BrowserOnlyMessage = "الاستضافة تعرض فحص متصفح (JavaScript/Cookies) بدلاً من بيانات المزامنة، وتمنع اتصال التطبيقات. استخدم رابط PHP على استضافة تسمح بـ API؛ تغيير HTTP إلى HTTPS لا يزيل هذا الحظر. بياناتك محفوظة محلياً.";

    public static Uri Parse(string value)
    {
        var clean = Regex.Replace(value.Trim(), "[\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]", "");
        if (!Uri.TryCreate(clean, UriKind.Absolute, out var uri) ||
            uri.Scheme != "https" ||
            uri.UserInfo.Length != 0 || Regex.IsMatch(clean, @"\s"))
            throw new InvalidDataException("رابط المزامنة يجب أن يبدأ بـ https:// بشهادة صالحة، ودون مسافات أو بيانات دخول داخله.");
        if (Regex.IsMatch(Uri.UnescapeDataString(uri.AbsolutePath), @"\.php[^/]+$", RegexOptions.IgnoreCase))
            throw new InvalidDataException("يوجد نص زائد بعد .php في الرابط. انسخ رابط ملف PHP فقط دون الكلمات التالية له.");
        if (uri.Fragment.Length != 0)
            throw new InvalidDataException("احذف الجزء الذي يبدأ بعلامة # من رابط المزامنة.");
        return uri;
    }

    internal static string Provider(Uri uri) =>
        uri.Host.EndsWith(".supabase.co", StringComparison.OrdinalIgnoreCase) || uri.AbsolutePath.StartsWith("/functions/v1/", StringComparison.Ordinal)
            ? "supabase" : uri.AbsolutePath.EndsWith(".php", StringComparison.OrdinalIgnoreCase) ? "php" : "api";
    internal static string RequestMediaType(Uri uri) => Provider(uri) == "php" ? "text/plain" : "application/json";
    internal static bool AllowFormFallback(Uri uri) => Provider(uri) == "php";

    // Business 404 codes must reach onboarding unchanged; they prove the function ran.
    internal static bool MissingSupabaseFunction414(Uri uri, int status, bool isJson, string serverCode) =>
        status == 404 && Provider(uri) == "supabase" &&
        (!isJson || string.IsNullOrWhiteSpace(serverCode) ||
         serverCode is "NOT_FOUND" or "FUNCTION_NOT_FOUND" or "SUPABASE_FUNCTION_NOT_FOUND");

    public static bool IsBrowserOnly(string text)
    {
        var sample = text[..Math.Min(text.Length, 20000)];
        return Regex.IsMatch(sample, @"<\s*(?:html|script|body|!doctype)", RegexOptions.IgnoreCase) &&
            Regex.IsMatch(sample, @"/aes\.js|slowAES|__test=|requires javascript to work|enable javascript and cookies|checking your browser", RegexOptions.IgnoreCase);
    }
}
