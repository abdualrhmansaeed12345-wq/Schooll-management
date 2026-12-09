using System.Globalization;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using SchoolManagement.Mobile;
using SchoolActivation.Owner;
internal static class OwnerGrantProgram476
{
    private static readonly List<string> Passed = [];
    private static void Check(bool value, string description) { if (!value) throw new Exception(description); Passed.Add(description); }
    private static void Reject(Action action, string description)
    {
        try { action(); } catch (Exception error) when (error is InvalidDataException or CryptographicException or SchoolLicenseClockException476) { Passed.Add(description); return; }
        throw new Exception(description + " was accepted.");
    }
    private static string? Fingerprint(string path) => File.Exists(path) ? Convert.ToHexString(SHA256.HashData(File.ReadAllBytes(path))) : null;
    public static int Main(string[] args)
    {
        Console.OutputEncoding = Encoding.UTF8;
        if (!OperatingSystem.IsWindows() || args.Length != 1 || File.Exists(args[0])) throw new ArgumentException("Supply a new evidence file on the owner computer.");
        var keyBefore = Fingerprint(IssuerCore.PrivateFile) ?? throw new InvalidOperationException("Existing owner key unavailable; it will not be generated.");
        var registry = Path.Combine(IssuerCore.PrivateDirectory, "issued-grants420.json");
        var registryBefore = Fingerprint(registry);
        var school = "SCH-QALICENSE222"; var start = DateTimeOffset.UtcNow;
        var request = new SchoolRequest(school, "Synthetic licence verification 476", "QA-NONPRODUCTION-DEVICE", "");
        try
        {
            using (var owner = IssuerCore.OpenKey()) OwnerPortable420.AssertKey(owner);
            Passed.Add("Existing owner key matches the unchanged production trust anchor.");
            string? first = null;
            foreach (var months in new[] { 1, 2 })
            {
                var deadline = start.AddMonths(months);
                // Do not initialize, export the owner key, or append synthetic grants to real customer records.
                var code = IssuerCore.Issue(request, deadline, record: false);
                using var parsed = JsonDocument.Parse(IssuerCore.FromB64(code.Split('.')[1]));
                var actualDeadline = DateTimeOffset.Parse(parsed.RootElement.GetProperty("expiresAt").GetString()!, CultureInfo.InvariantCulture);
                Check(actualDeadline == deadline, months + " calendar month grant preserves the exact signed deadline.");
                Check(SchoolSignedGrant417.Verify(code, school, start) == code, months + " calendar month grant verifies with the client's pinned key.");
                Check(SchoolSignedGrant417.Verify(code, school, deadline.AddTicks(-1)) == code, months + " calendar month grant is valid immediately before expiry.");
                Reject(() => SchoolSignedGrant417.Verify(code, school, deadline), months + " calendar month grant expires at the exact signed instant.");
                Reject(() => SchoolSignedGrant417.Verify(code, school, deadline.AddTicks(1)), months + " calendar month grant stays expired after the signed instant.");
                Reject(() => SchoolSignedGrant417.Verify(code, "SCH-QAOTHER222", start), "School isolation for " + months + " calendar month grant.");
                var effective = SchoolLicenseClock476.Effective(deadline.ToString("O"), deadline.AddMinutes(-4));
                Reject(() => SchoolSignedGrant417.Verify(code, school, effective), "Small backwards correction cannot reactivate an expired " + months + " month grant.");
                Reject(() => SchoolLicenseClock476.Effective(deadline.ToString("O"), deadline.AddMinutes(-6)), "Larger rollback blocks the " + months + " month grant before validation.");
                if (first is not null) Check(SchoolSignedGrant417.PreferNewest(first, code, school, start) == code, "A previously issued grant cannot replace the later signed renewal.");
                first ??= code;
            }
            var parts = first!.Split('.');
            var altered = JsonNode.Parse(IssuerCore.FromB64(parts[1]))!.AsObject();
            altered["expiresAt"] = "2099-01-01T00:00:00Z";
            Reject(() => SchoolSignedGrant417.Verify(parts[0] + "." + IssuerCore.B64(Encoding.UTF8.GetBytes(altered.ToJsonString())) + "." + parts[2], school, start), "Changing a signed expiry invalidates the signature.");
            using (var substitute = RSA.Create(3072))
            {
                Reject(() => OwnerPortable420.Issue(substitute, new(school, "QA", "QA", ""), start.AddMonths(1)), "Owner application refuses a replacement private key.");
                var falseSignature = substitute.SignData(IssuerCore.FromB64(parts[1]), HashAlgorithmName.SHA256, RSASignaturePadding.Pkcs1);
                Reject(() => SchoolSignedGrant417.Verify(parts[0] + "." + parts[1] + "." + IssuerCore.B64(falseSignature), school, start), "Client refuses a grant signed by an untrusted private key.");
            }
            Check(Fingerprint(IssuerCore.PrivateFile) == keyBefore, "Production owner key remains byte-identical.");
            Check(Fingerprint(registry) == registryBefore, "Customer licence registry remains byte-identical.");
            var result = new { ok = true, assertions = Passed.Count, passed = Passed, productionLicenceRecordsWritten = 0, ownerPrivateKeyExported = false, syntheticCodesPersisted = false };
            File.WriteAllText(args[0], JsonSerializer.Serialize(result, new JsonSerializerOptions { WriteIndented = true }));
            Console.WriteLine(JsonSerializer.Serialize(result)); return 0;
        }
        catch (Exception error)
        {
            Console.Error.WriteLine(error.GetType().Name + ": " + error.Message);
            return 1;
        }
    }
}
