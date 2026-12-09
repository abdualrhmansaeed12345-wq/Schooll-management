using System.Text;
using System.Text.RegularExpressions;
using SchoolManagement.SyncApi.Infrastructure;

namespace SchoolManagement.SyncApi.Services;

internal sealed partial class NativeSyncService
{
    // Only the application's generated SK-12-12 alphabet has presentation aliases.
    // Custom secrets, account passwords and leading zeroes are never case-folded.
    private static string GeneratedSecurityKey509(string value)
    {
        var candidate = value.Trim().Trim('\uFEFF').Trim()
            .Normalize(NormalizationForm.FormKC).ToUpperInvariant();
        candidate = Regex.Replace(candidate, "[\u2010-\u2015\u2212\uFE63\uFF0D]", "-");
        return Regex.IsMatch(candidate, "^SK-(?:[A-HJ-NP-Z2-9]{24}|[A-HJ-NP-Z2-9]{12}-[A-HJ-NP-Z2-9]{12})$") ? candidate : "";
    }
    private static bool SchoolSecurityKeyValid509(string storedHash, string supplied)
    {
        // Preserve every existing exact credential before considering the narrow
        // generated-key formatter. No stored key or token hash is rotated here.
        if (Hashing.FixedEqualsHex(storedHash, Hashing.Sha256Hex(supplied))) return true;
        var generated = GeneratedSecurityKey509(supplied);
        return generated.Length > 0 && generated != supplied &&
            Hashing.FixedEqualsHex(storedHash, Hashing.Sha256Hex(generated));
    }
}
