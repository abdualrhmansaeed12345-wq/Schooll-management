using System.Net;
using System.Security.AccessControl;
using System.Security.Cryptography;
using System.Security.Principal;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using SchoolManagement.Mobile;
using SchoolSetup;

internal static class OwnershipProgram476
{
    private static readonly List<string> Passed = [];
    private static void Check(bool value, string description) { if (!value) throw new Exception(description); Passed.Add(description); }
    private static void Reject(Action action, string description)
    {
        try { action(); }
        catch (Exception error) when (error is IOException or SchoolHostOwnershipException476) { Passed.Add(description); return; }
        throw new Exception(description + " was accepted.");
    }
    private static string Hash(string path) => Convert.ToHexString(SHA256.HashData(File.ReadAllBytes(path)));
    public static async Task<int> Main(string[] args)
    {
        Console.OutputEncoding = Encoding.UTF8;
        if (!OperatingSystem.IsWindows() || args.Length != 1) throw new ArgumentException("A fresh isolated Windows fixture is required.");
        var fixture = Path.GetFullPath(args[0]);
        if (!Path.GetFileName(fixture).StartsWith("License476-", StringComparison.Ordinal) || Directory.Exists(fixture)) throw new ArgumentException("Refusing an existing or unnamed fixture.");
        Directory.CreateDirectory(fixture);
        try
        {
            var installation = Path.Combine(fixture, "installation");
            using var http = new HttpClient(new ReservationHandler476());
            var reservation = await Provisioning449.ReserveAsync(installation, default, http);
            var privatePath = Path.Combine(installation, "Provisioning449", "owner.dpapi");
            var originalKeyHash = Hash(privatePath);
            Reject(() => Provisioning449.AssertRuntimeOwnership(installation, reservation.SchoolId), "Reservation metadata without an owner-signed host permit cannot start a host.");
            Reject(() => SchoolInstallationProof476.AssertClientOwnership(Path.Combine(installation, "Client")), "Native client refuses an unapproved managed host before data opens.");
            var hostRequest = SchoolInstallationProof476.CreateHostRequest476(installation, reservation.SchoolId);
            using (var owner = ReadOnlyOwnerKey476.Open())
                SchoolInstallationProof476.ApplyHostAuthorization476(installation, hostRequest, SchoolDeviceGrant476.Issue(hostRequest.Request, owner));
            Provisioning449.AssertRuntimeOwnership(installation, reservation.SchoolId);
            Check(true, "Explicitly owner-approved original machine passes first prepare before the public seed.");
            var host = Path.Combine(installation, "artifacts", "LocalHost435", reservation.SchoolId);
            Directory.CreateDirectory(Path.Combine(host, "bridge"));
            File.WriteAllText(Path.Combine(installation, "artifacts", "LocalHost435", "selected-school.json"), JsonSerializer.Serialize(new { schoolId = reservation.SchoolId }));
            var profile = new { version = 1, schoolId = reservation.SchoolId, authorityId = "LAN435-" + new string('a', 32), localEndpoint = "https://192.168.17.2:18443/api/sync", cloudEndpoint = "", certificateSha256 = new string('b', 64), mode = "local-relay", privateEndpoint = "" };
            File.WriteAllText(Path.Combine(host, "bridge", "school-connection.public.json"), JsonSerializer.Serialize(profile));
            Provisioning449.WriteSeedAfterPrepare(installation, reservation.SchoolId);
            Directory.CreateDirectory(Path.Combine(installation, "Client"));
            SchoolInstallationProof476.AssertClientOwnership(Path.Combine(installation, "Client"));
            Provisioning449.AssertRuntimeOwnership(installation, reservation.SchoolId);
            Check(true, "Original protected machine opens its managed client and host.");
            Reject(() => Provisioning449.AssertRuntimeOwnership(installation, "SCH-QAOTHER222"), "Another school cannot use this host ownership.");
            var seedPath = Path.Combine(installation, "Public", "school-provisioning449.public.json");
            var seedBytes = File.ReadAllBytes(seedPath);
            var seed = JsonNode.Parse(seedBytes)!.AsObject(); seed["ownerKeyFingerprint"] = new string('f', 64);
            File.WriteAllText(seedPath, seed.ToJsonString());
            Reject(() => SchoolInstallationProof476.AssertManagedRoot(installation), "Client rejects a substituted public owner fingerprint.");
            Reject(() => Provisioning449.AssertRuntimeOwnership(installation, reservation.SchoolId), "Host rejects a substituted public owner fingerprint.");
            File.WriteAllBytes(seedPath, seedBytes);
            var encrypted = File.ReadAllBytes(privatePath); var damaged = encrypted.ToArray(); damaged[damaged.Length / 2] ^= 1;
            File.WriteAllBytes(privatePath, damaged);
            Reject(() => SchoolInstallationProof476.AssertManagedRoot(installation), "Client fails closed when Windows cannot decrypt protected owner data.");
            Reject(() => Provisioning449.AssertRuntimeOwnership(installation, reservation.SchoolId), "Host fails closed when Windows cannot decrypt protected owner data.");
            Check(Hash(privatePath) == Convert.ToHexString(SHA256.HashData(damaged)), "Failed proof does not repair, replace, or regenerate ownership.");
            File.WriteAllBytes(privatePath, encrypted);
            using (var otherKey = RSA.Create(3072))
            {
                var clear = otherKey.ExportPkcs8PrivateKey();
                try { File.WriteAllBytes(privatePath, MachineProtection449.Protect(clear)); }
                finally { CryptographicOperations.ZeroMemory(clear); }
            }
            Reject(() => SchoolInstallationProof476.AssertManagedRoot(installation), "Client rejects another decryptable private key on the same computer.");
            Reject(() => Provisioning449.AssertRuntimeOwnership(installation, reservation.SchoolId), "Host rejects another decryptable private key on the same computer.");
            File.WriteAllBytes(privatePath, encrypted);
            File.Move(privatePath, privatePath + ".saved");
            Reject(() => SchoolInstallationProof476.AssertManagedRoot(installation), "Client refuses a copied folder missing its private owner.");
            Reject(() => Provisioning449.AssertRuntimeOwnership(installation, reservation.SchoolId), "Host refuses a copied folder missing its private owner.");
            Check(!File.Exists(privatePath), "A missing ownership key is never recreated by runtime verification.");
            File.Move(privatePath + ".saved", privatePath);
            var area = new DirectoryInfo(Path.Combine(installation, "Provisioning449")); var originalAcl = area.GetAccessControl();
            var insecure = area.GetAccessControl(); insecure.AddAccessRule(new FileSystemAccessRule(new SecurityIdentifier("S-1-1-0"), FileSystemRights.Read, AccessControlType.Allow)); area.SetAccessControl(insecure);
            Reject(() => SchoolInstallationProof476.AssertManagedRoot(installation), "Client refuses an ownership directory exposed to Everyone.");
            Reject(() => Provisioning449.AssertRuntimeOwnership(installation, reservation.SchoolId), "Host refuses an ownership directory exposed to Everyone.");
            var restoredAcl = new DirectorySecurity(); restoredAcl.SetSecurityDescriptorSddlForm(originalAcl.GetSecurityDescriptorSddlForm(AccessControlSections.Access), AccessControlSections.Access); area.SetAccessControl(restoredAcl);
            SchoolInstallationProof476.AssertManagedRoot(installation); Provisioning449.AssertRuntimeOwnership(installation, reservation.SchoolId);
            Check(Hash(privatePath) == originalKeyHash, "Original ownership remains usable and byte-identical after all rejected attempts.");
            var publicOnly = Path.Combine(fixture, "public-only-copy"); Directory.CreateDirectory(Path.Combine(publicOnly, "Public")); File.WriteAllBytes(Path.Combine(publicOnly, "Public", "school-provisioning449.public.json"), seedBytes);
            Reject(() => SchoolInstallationProof476.AssertManagedRoot(publicOnly), "Public metadata alone cannot open the managed client.");
            Reject(() => Provisioning449.AssertRuntimeOwnership(publicOnly, reservation.SchoolId), "Public metadata alone cannot start the school host.");
            var legacy = Path.Combine(fixture, "legacy-installation"); Directory.CreateDirectory(legacy);
            SchoolInstallationProof476.AssertManagedRoot(legacy); Provisioning449.AssertRuntimeOwnership(legacy, reservation.SchoolId);
            Check(!Directory.Exists(Path.Combine(legacy, "Provisioning449")), "Legacy compatibility does not manufacture an ownership key or claim machine protection.");
            var clock = DateTimeOffset.Parse("2026-11-02T12:00:00Z");
            Check(SchoolLicenseClock476.Effective(null, clock) == clock, "First native clock observation uses current UTC.");
            Check(SchoolLicenseClock476.Effective(clock.ToString("O"), clock.AddMinutes(1)) == clock.AddMinutes(1), "Protected clock advances normally.");
            Check(SchoolLicenseClock476.Effective(clock.ToString("O"), clock.AddMinutes(-4)) == clock, "Minor clock correction never lowers protected expiry time.");
            var clockRejected = false;
            try { _ = SchoolLicenseClock476.Effective(clock.ToString("O"), clock.AddMinutes(-6)); } catch (SchoolLicenseClockException476) { clockRejected = true; }
            Check(clockRejected, "Clock rollback beyond five minutes requires clock correction.");
            clockRejected = false;
            try { _ = SchoolLicenseClock476.Effective("not-a-protected-date", clock); } catch (SchoolLicenseClockException476) { clockRejected = true; }
            Check(clockRejected, "Corrupt protected clock fails closed rather than resetting its history.");
            var result = new { ok = true, assertions = Passed.Count, passed = Passed, productionSchoolDataAccessed = false, realPublisherRequests = 0, physicalSecondComputerTested = false };
            File.WriteAllText(Path.Combine(fixture, "ownership-result.json"), JsonSerializer.Serialize(result, new JsonSerializerOptions { WriteIndented = true }));
            Console.WriteLine(JsonSerializer.Serialize(result)); return 0;
        }
        catch (Exception error)
        {
            File.WriteAllText(Path.Combine(fixture, "ownership-result.json"), JsonSerializer.Serialize(new { ok = false, passed = Passed, error = error.ToString() }));
            Console.Error.WriteLine(error); return 1;
        }
    }
}
internal sealed class ReservationHandler476 : HttpMessageHandler
{
    protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellation)
    {
        if (request.RequestUri?.AbsoluteUri != Provisioning449.DirectoryBase + "reserve") throw new InvalidOperationException("Unexpected test network operation.");
        using var envelope = JsonDocument.Parse(await request.Content!.ReadAsByteArrayAsync(cancellation));
        static byte[] Decode(string value) => Convert.FromBase64String(value.Replace('-', '+').Replace('_', '/') + new string('=', (4 - value.Length % 4) % 4));
        var payload = Decode(envelope.RootElement.GetProperty("payload").GetString()!); using var data = JsonDocument.Parse(payload);
        var publicKey = Decode(data.RootElement.GetProperty("ownerPublicKey").GetString()!);
        using var owner = RSA.Create(); owner.ImportSubjectPublicKeyInfo(publicKey, out _);
        var signed = Encoding.UTF8.GetBytes("SchoolDirectory449\n").Concat(payload).ToArray();
        if (!owner.VerifyData(signed, Decode(envelope.RootElement.GetProperty("signature").GetString()!), HashAlgorithmName.SHA256, RSASignaturePadding.Pss)) throw new CryptographicException("Test reservation proof was invalid.");
        var response = JsonSerializer.Serialize(new { ok = true, protocol = 1, schoolId = "SCH-QALICENSE222", revision = 0, state = "Reserved", ownerKeyFingerprint = Convert.ToHexString(SHA256.HashData(publicKey)).ToLowerInvariant() });
        return new(HttpStatusCode.OK) { Content = new StringContent(response, Encoding.UTF8, "application/json") };
    }
}
