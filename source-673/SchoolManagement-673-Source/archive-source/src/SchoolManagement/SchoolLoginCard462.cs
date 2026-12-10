using System;
using System.IO;
using System.Linq;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;
namespace SchoolManagement.Mobile;

// Existing SCH1 descriptor supplied by the user, never by UDP discovery.
// Native parsing is independent of JS. No passwords, grants or private keys.
internal static class SchoolLoginCard462
{
    internal static HybridProfile435 Parse(string text)
    {
        text = (text ?? "").Trim();
        if (text.Length is < 7 or > 6000 || !text.StartsWith("SCH1.", StringComparison.Ordinal))
            throw new InvalidDataException("انسخ رمز اتصال المدرسة الكامل من الإدارة إلى حقل رمز المدرسة.");
        var encoded = text[5..];
        if (!Regex.IsMatch(encoded, @"\A[A-Za-z0-9_-]+\z") || encoded.Length % 4 == 1)
            throw new InvalidDataException("ترميز رمز اتصال المدرسة غير صالح.");
        try
        {
            var bytes = Convert.FromBase64String(encoded.Replace('-', '+').Replace('_', '/') + new string('=', (4 - encoded.Length % 4) % 4));
            using var document = JsonDocument.Parse(new UTF8Encoding(false, true).GetString(bytes));
            var d = document.RootElement;
            var allowed = new[] { "v", "e", "s", "n", "u", "h" };
            if (d.ValueKind != JsonValueKind.Object || d.EnumerateObject().Any(x => !allowed.Contains(x.Name)) ||
                d.EnumerateObject().Select(x => x.Name).Distinct().Count() != d.EnumerateObject().Count() ||
                !d.TryGetProperty("v", out var version) || version.ValueKind != JsonValueKind.Number || !version.TryGetInt32(out var v) || v != 1)
                throw new InvalidDataException("صيغة رمز المدرسة غير مدعومة أو تحتوي حقولًا غير عامة.");
            string Text(string name, int limit, bool required = false)
            {
                if (!d.TryGetProperty(name, out var value)) { if (!required) return ""; throw new InvalidDataException("رمز المدرسة ناقص."); }
                if (value.ValueKind != JsonValueKind.String) throw new InvalidDataException("حقول رمز المدرسة غير صالحة.");
                var s = value.GetString() ?? "";
                if (s.Length > limit || required && s.Length == 0 || s.Any(c => c < 32 || c == 127))
                    throw new InvalidDataException("حقول رمز المدرسة تتجاوز الحد المسموح.");
                return s;
            }
            var school = Text("s", 100, true); var endpoint = Text("e", 1024, true);
            _ = Text("n", 120); _ = Text("u", 100);
            if (!d.TryGetProperty("h", out var h) || h.ValueKind != JsonValueKind.Object ||
                h.EnumerateObject().Select(x => x.Name).Distinct().Count() != h.EnumerateObject().Count())
                throw new InvalidDataException("رمز المدرسة لا يحتوي ملف اتصال عام كاملًا.");
            foreach (var key in new[] { "schoolId", "authorityId", "localEndpoint", "cloudEndpoint", "certificateSha256", "mode" })
                if (!h.TryGetProperty(key, out var field) || field.ValueKind != JsonValueKind.String)
                    throw new InvalidDataException("رمز المدرسة ناقص أو يحتوي حقلًا عامًا غير صالح.");
            if (!h.TryGetProperty("version", out var hv) || hv.ValueKind != JsonValueKind.Number || !hv.TryGetInt32(out var hvi) || hvi != 1 ||
                h.TryGetProperty("privateEndpoint", out var vpn) && vpn.ValueKind is not (JsonValueKind.String or JsonValueKind.Null))
                throw new InvalidDataException("إصدار ملف اتصال المدرسة أو قناة الشبكة الخاصة غير صالح.");
            var profile = HybridProfile435.Parse(h.GetRawText());
            if (school != profile.SchoolId || endpoint != profile.LocalEndpoint)
                throw new InvalidDataException("هوية رمز المدرسة أو عنوانه لا يطابق ملف الاتصال.");
            return profile;
        }
        catch (Exception error) when (error is FormatException or JsonException or DecoderFallbackException)
        { throw new InvalidDataException("تعذر قراءة رمز اتصال المدرسة؛ انسخه كاملًا دون تعديل.", error); }
    }

    internal static void AssertBinding(HybridProfile435 profile, HybridProfile435? previous,
        string currentSchool, string currentEndpoint, bool protectedWorkspace, bool boundEndpoint)
    {
        profile.Validate();
        if (protectedWorkspace && currentSchool != profile.SchoolId)
            throw new InvalidOperationException("الجهاز يحتوي مدرسة أخرى أو عمليات معلقة؛ لم تتغير بياناته أو وجهته.");
        if (boundEndpoint && currentEndpoint != profile.LocalEndpoint)
            throw new InvalidOperationException("مساحة المدرسة مرتبطة بخادم مختلف؛ لم يُغيّر أصل المزامنة.");
        if (previous != null && (previous.SchoolId != profile.SchoolId || previous.AuthorityId != profile.AuthorityId ||
            previous.LocalEndpoint != profile.LocalEndpoint || previous.CertificateSha256 != profile.CertificateSha256))
            throw new InvalidOperationException("رمز الاتصال لا يطابق ثقة المدرسة المحفوظة؛ لم تتغير الشهادة أو السلطة.");
    }
}
