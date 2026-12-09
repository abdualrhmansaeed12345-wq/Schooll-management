using System;
using System.IO;
using System.Reflection;
using System.Text;

namespace SchoolManagement.Mobile;

// Public package identity or metadata written by the installed SchoolSetup.
// No credential or database is bundled.
// Trust is anchored in the installed package, not an untrusted Wi-Fi responder.
internal static class PackagedSchoolConnection435
{
    private static readonly Lazy<HybridProfile435?> Profile = new(Read);
    private static HybridProfile435? Read()
    {
        using var stream = Assembly.GetExecutingAssembly().GetManifestResourceStream("SchoolPackaged/school-connection.public.json");
        if (stream is null) return null; // Generic builds retain the original routing.
        if (stream.Length is < 2 or > 6000) throw new InvalidDataException("ملف المدرسة المرفق بالتطبيق غير صالح. راجع نسخة التطبيق دون مسح بياناتك.");
        using var reader = new StreamReader(stream, new UTF8Encoding(false, true), true);
        var json = reader.ReadToEnd();
        using var document = System.Text.Json.JsonDocument.Parse(json);
        if (document.RootElement.ValueKind == System.Text.Json.JsonValueKind.Object)
            foreach (var field in document.RootElement.EnumerateObject())
                if (field.Value.ValueKind == System.Text.Json.JsonValueKind.Null && field.Name != "privateEndpoint")
                    throw new InvalidDataException("ملف المدرسة المرفق يحتوي قيمة فارغة غير صالحة.");
        return HybridProfile435.Parse(json);
    }
    private static HybridProfile435? GetProfile()
    {
        var packaged = Profile.Value;
        if (packaged is not null) return packaged;
#if WINDOWS
        try { return SchoolProvisioning449.ReadForCurrentInstallation()?.Profile; }
        catch (Exception error) when (error is InvalidDataException or IOException or UnauthorizedAccessException or System.Text.Json.JsonException or DecoderFallbackException)
        {
            // An established school remains usable when optional installer metadata
            // is unavailable. Pristine bootstrap separately refuses a broken seed.
            System.Diagnostics.Trace.WriteLine("Installed school descriptor rejected: " + error.GetType().Name);
            return null;
        }
#else
        return null;
#endif
    }
    internal static string SchoolId => GetProfile()?.SchoolId ?? "";
    internal static HybridProfile435? ForSchool(string schoolId)
    {
        var profile = GetProfile();
        return profile != null && string.Equals(profile.SchoolId, schoolId, StringComparison.Ordinal) ? profile : null;
    }
    internal static HybridProfile435 RefreshRoutes(HybridProfile435 saved)
    {
        saved.Validate();
        // A package update may add a missing route to the SAME pinned authority.
        // It cannot rotate trust, replace the logical Outbox URL or override a
        // route the manager already configured explicitly on this device.
        if (!string.IsNullOrEmpty(saved.PrivateEndpoint) && saved.CloudEndpoint.Length > 0) return saved;
        HybridProfile435? installed;
        try { installed = ForSchool(saved.SchoolId); }
        catch (Exception error) when (error is InvalidDataException or IOException or System.Text.Json.JsonException or DecoderFallbackException)
        {
            // Bad package metadata must not break an established offline/LAN school.
            System.Diagnostics.Trace.WriteLine("Installed school route refresh rejected: " + error.GetType().Name);
            return saved;
        }
        if (installed is null ||
            !string.Equals(saved.AuthorityId, installed.AuthorityId, StringComparison.Ordinal) ||
            !string.Equals(saved.LocalEndpoint, installed.LocalEndpoint, StringComparison.Ordinal) ||
            !string.Equals(saved.CertificateSha256, installed.CertificateSha256, StringComparison.Ordinal)) return saved;
        return (saved with
        {
            PrivateEndpoint = string.IsNullOrEmpty(saved.PrivateEndpoint) ? installed.PrivateEndpoint : saved.PrivateEndpoint,
            CloudEndpoint = saved.CloudEndpoint.Length == 0 ? installed.CloudEndpoint : saved.CloudEndpoint
        }).Validate();
    }
}
