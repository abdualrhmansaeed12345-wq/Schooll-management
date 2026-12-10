using System.Security.Cryptography;
using SchoolManagement.Mobile;

internal static class OwnerFixtureSigner481
{
    // This helper never copies, exports, replaces or creates an issuer key and
    // never writes the customer registry. Only hard-coded synthetic school IDs
    // may be signed. The production read-only loader and signer remain in use.
    private static void AssertSynthetic(string school)
    {
        if (school is not (Fixture481.School or Fixture481.OtherSchool))
            throw new InvalidOperationException("Refusing to sign any non-fixture school.");
    }

    internal static string SignApplication(string request)
    {
        var parsed = SchoolAppApproval481.ParseRequest(request);
        AssertSynthetic(parsed.SchoolId);
        using var owner = ReadOnlyOwnerKey476.Open();
        var code = SchoolAppApproval481.Issue(request, owner);
        _ = SchoolAppApproval481.Verify(code, request);
        return code;
    }

    internal static string SignDevice(string request)
    {
        var parsed = SchoolDeviceGrant476.ParseRequest(request);
        AssertSynthetic(parsed.SchoolId);
        using var owner = ReadOnlyOwnerKey476.Open();
        var code = SchoolDeviceGrant476.Issue(request, owner);
        SchoolDeviceGrant476.Verify(code, parsed);
        return code;
    }

    internal static Dictionary<string, string> OwnerHashes()
    {
        var home = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Alhumairi", "SchoolActivationOwner413");
        if (!Directory.Exists(home)) throw new InvalidOperationException("Existing owner profile is required; the fixture will not create it.");
        return Directory.EnumerateFiles(home, "*", SearchOption.AllDirectories)
            .ToDictionary(p => Path.GetRelativePath(home, p), Fixture481.Hash, StringComparer.OrdinalIgnoreCase);
    }
}
