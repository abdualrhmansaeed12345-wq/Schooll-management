using System.Globalization;
using System.Net;
using System.Net.NetworkInformation;
using System.Net.Security;
using System.Net.Sockets;
using System.Security.Authentication;
using System.Security.Cryptography;
using System.Security.Cryptography.X509Certificates;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using SchoolSetup;

namespace SchoolManagement.Mobile;

internal static class Program
{
    private static readonly List<object> Results = new();
    private static int failures;
    private const string School = "SCH-TESTAB22";
    private static string Encode(byte[] bytes) => Convert.ToBase64String(bytes).TrimEnd('=').Replace('+', '-').Replace('/', '_');
    private static byte[] Decode(string text) => Convert.FromBase64String(text.Replace('-', '+').Replace('_', '/') + new string('=', (4 - text.Length % 4) % 4));
    private static void Assert(bool value) { if (!value) throw new InvalidOperationException("Assertion failed."); }
    private static void Check(string name, Action action)
    {
        try { action(); Results.Add(new { name, ok = true }); }
        catch (Exception error) { failures++; Results.Add(new { name, ok = false, error = error.GetType().Name }); Console.WriteLine("FAIL " + name + ": " + error.GetType().Name); }
    }
    private static async Task CheckAsync(string name, Func<Task> action)
    {
        try { await action(); Results.Add(new { name, ok = true }); }
        catch (Exception error) { failures++; Results.Add(new { name, ok = false, error = error.GetType().Name }); Console.WriteLine("FAIL " + name + ": " + error.GetType().Name); }
    }
    private static void Reject(string name, Action action) => Check(name, () =>
    {
        try { action(); } catch (Exception error) when (error is InvalidDataException or CryptographicException or JsonException or FormatException or ArgumentException) { return; }
        throw new InvalidOperationException("Invalid material was accepted.");
    });
    private static string Fingerprint(RSA key) => Convert.ToHexString(SHA256.HashData(key.ExportSubjectPublicKeyInfo())).ToLowerInvariant();
    private static string Grant(RSA issuer, RSA host, DateTimeOffset time, string school = School, string scope = "school-host-device", string? digest = null)
    {
        var payload = JsonSerializer.SerializeToUtf8Bytes(new
        {
            version = 1, appId = SchoolDeviceGrant476.AppId, purpose = scope, scope, keyId = SchoolDeviceGrant476.KeyId,
            schoolId = school, deviceFingerprint = Fingerprint(host),
            dataDigest = digest ?? SchoolHostRoute492.HostDigest(school, Fingerprint(host)),
            authorizationId = "AUTH476-" + new string('a', 32), issuedAt = time.ToString("O", CultureInfo.InvariantCulture)
        });
        return "SCHD476." + Encode(payload) + "." + Encode(issuer.SignData(payload, HashAlgorithmName.SHA256, RSASignaturePadding.Pkcs1));
    }
    private static string Resign(string proof, RSA host, Action<JsonObject> mutate)
    {
        var node = JsonNode.Parse(Decode(proof.Split('.')[1]))!.AsObject(); mutate(node);
        return SignPayload(JsonSerializer.SerializeToUtf8Bytes(node), host);
    }
    private static string SignPayload(byte[] payload, RSA host)
    {
        var signed = Encoding.ASCII.GetBytes("SchoolHostRoute492\n").Concat(payload).ToArray();
        return "SCHH492." + Encode(payload) + "." + Encode(host.SignData(signed, HashAlgorithmName.SHA256, RSASignaturePadding.Pss));
    }
    private static void ReplaceGrant(JsonObject node, string grant)
    {
        var parts = grant.Split('.');
        node["hostCertificate"] = new JsonObject { ["payload"] = parts[1], ["signature"] = parts[2] };
    }

    internal static async Task<int> Main(string[] args)
    {
        if (args.Length >= 3 && args[0] == "--probe-existing-public-profile") return await ProbeExisting(args[1], args[2]);
        var output = args.Length > 0 ? Path.GetFullPath(args[0]) : Path.Combine(Path.GetTempPath(), "Native492-" + Guid.NewGuid().ToString("N"));
        Directory.CreateDirectory(output);
        var clock = DateTimeOffset.UtcNow;
        using var issuer = RSA.Create(3072); using var host = RSA.Create(3072);
        using var otherHost = RSA.Create(3072); using var rogueIssuer = RSA.Create(3072);
        var profile = new HybridProfile435
        {
            SchoolId = School, AuthorityId = "LAN435-" + new string('a', 32),
            LocalEndpoint = "https://192.168.45.10:7443/api/sync",
            PrivateEndpoint = "https://100.77.55.9:7443/api/sync",
            CloudEndpoint = "https://school.example/hybrid435/" + School + "/api/sync",
            CertificateSha256 = new string('b', 64)
        }.Validate();
        var json = JsonSerializer.Serialize(profile);
        var grant = Grant(issuer, host, clock.AddMinutes(-2));
        var proof = SchoolHostRoute492.CreateWithKeyForTests(json, 17, host, grant, issuer, clock);
        SchoolHostRoute492.Details Verify(string value) => SchoolHostRoute492.VerifyWithKeyForTests(value, School, issuer, clock);
        var verified = Verify(proof);

        Check("synthetic root and host delegation verifies exact school/key/routes", () =>
        {
            Assert(verified.Route.SchoolId == School && verified.Route.Revision == 17);
            Assert(verified.OwnerFingerprint == Fingerprint(host));
            Assert(verified.Route.ProfileJson == SchoolRouteAttestation449.CanonicalProfileJson(json));
            Assert(verified.Route.ExpiresAtUnix - verified.Route.IssuedAtUnix == 86400);
            Assert(proof.Length < SchoolRouteAttestation449.MaximumAttestationCharacters);
        });
        Reject("production fixed root rejects synthetic issuer route", () => SchoolHostRoute492.Verify(proof, School, clock));
        Reject("production fixed root rejects synthetic issuer grant", () => SchoolDeviceGrant476.Verify(grant,
            new(School, Fingerprint(host), SchoolHostRoute492.HostDigest(School, Fingerprint(host)), "school-host-device"), clock));
        Reject("production issuer cannot sign from a synthetic grant", () => SchoolHostRoute492.Create(json, 18, host, grant, clock));
        Reject("cross-school proof", () => SchoolHostRoute492.VerifyWithKeyForTests(proof, "SCH-OTHERAAA", issuer, clock));
        Reject("expired proof", () => SchoolHostRoute492.VerifyWithKeyForTests(proof, School, issuer, clock.AddDays(1).AddSeconds(1)));
        Reject("proof from future", () => SchoolHostRoute492.VerifyWithKeyForTests(proof, School, issuer, clock.AddMinutes(-6)));
        Reject("oversized proof", () => Verify(proof + new string('a', 13000)));
        Reject("wrong protocol prefix", () => Verify("SCHH493." + proof[(proof.IndexOf('.') + 1)..]));
        Reject("noncanonical base64", () => Verify(proof.Split('.')[0] + "." + proof.Split('.')[1] + "=." + proof.Split('.')[2]));
        Reject("truncated host signature", () => Verify(proof[..^8]));
        Reject("untrusted host re-signs an approved host route", () => Verify(Resign(proof, otherHost, _ => { })));
        Reject("untrusted host key cannot reuse the grant", () => Verify(Resign(proof, otherHost, n => n["ownerPublicKey"] = Encode(otherHost.ExportSubjectPublicKeyInfo()))));
        Reject("altered profile without signature", () =>
        {
            var parts = proof.Split('.'); var n = JsonNode.Parse(Decode(parts[1]))!;
            n["profile"]!["cloudEndpoint"] = "https://changed.example/hybrid435/" + School + "/api/sync";
            Verify(parts[0] + "." + Encode(JsonSerializer.SerializeToUtf8Bytes(n)) + "." + parts[2]);
        });
        var changes = new (string Name, Action<JsonObject> Change)[]
        {
            ("protocol", n => n["protocol"] = 2), ("purpose", n => n["purpose"] = "school-data-device"),
            ("key id", n => n["keyId"] = "untrusted"), ("school id", n => n["schoolId"] = "SCH-OTHERAAA"),
            ("zero revision", n => n["revision"] = 0), ("unsafe revision", n => n["revision"] = 9007199254740992L),
            ("negative issue time", n => n["issuedAtUnix"] = -1), ("future issue time", n => n["issuedAtUnix"] = clock.ToUnixTimeSeconds() + 301),
            ("expired lifetime", n => n["expiresAtUnix"] = clock.ToUnixTimeSeconds()),
            ("overlong lifetime", n => n["expiresAtUnix"] = clock.ToUnixTimeSeconds() + 86401),
            ("unknown outer field", n => n["password"] = "synthetic-forbidden"),
            ("profile mode", n => n["profile"]!["mode"] = "other"),
            ("profile public local IP", n => n["profile"]!["localEndpoint"] = "https://8.8.8.8:7443/api/sync"),
            ("profile path", n => n["profile"]!["localEndpoint"] = "https://192.168.45.10:7443/other"),
            ("profile certificate", n => n["profile"]!["certificateSha256"] = "invalid"),
            ("profile authority", n => n["profile"]!["authorityId"] = "invalid"),
            ("cross-school profile", n => n["profile"]!["schoolId"] = "SCH-OTHERAAA"),
            ("profile secret field", n => n["profile"]!["token"] = "synthetic-forbidden"),
            ("profile public VPN IP", n => n["profile"]!["privateEndpoint"] = "https://8.8.4.4:7443/api/sync"),
            ("certificate extra field", n => n["hostCertificate"]!["extra"] = true)
        };
        foreach (var (name, mutation) in changes)
            Reject("reject signed invalid " + name, () => Verify(Resign(proof, host, mutation)));
        Reject("wrong host grant scope", () => Verify(Resign(proof, host, n => ReplaceGrant(n, Grant(issuer, host, clock.AddMinutes(-2), scope: "school-data-device")))));
        Reject("wrong host grant school", () => Verify(Resign(proof, host, n => ReplaceGrant(n, Grant(issuer, host, clock.AddMinutes(-2), school: "SCH-OTHERAAA")))));
        Reject("wrong host grant key", () => Verify(Resign(proof, host, n => ReplaceGrant(n, Grant(issuer, otherHost, clock.AddMinutes(-2))))));
        Reject("wrong host grant digest", () => Verify(Resign(proof, host, n => ReplaceGrant(n, Grant(issuer, host, clock.AddMinutes(-2), digest: new string('f', 64))))));
        Reject("wrong host grant root", () => Verify(Resign(proof, host, n => ReplaceGrant(n, Grant(rogueIssuer, host, clock.AddMinutes(-2))))));
        Reject("grant issued after its route proof", () => Verify(Resign(proof, host, n => ReplaceGrant(n, Grant(issuer, host, clock.AddMinutes(6))))));
        Reject("duplicate top-level JSON fields", () =>
        {
            var payload = Encoding.UTF8.GetString(Decode(proof.Split('.')[1]));
            Verify(SignPayload(Encoding.UTF8.GetBytes("{\"protocol\":1," + payload[1..]), host));
        });
        Check("same profile before renewal threshold stays current", () => Assert(!HostRoutePublication492.NeedsRefresh(verified, verified.Route.ProfileHash, verified.OwnerFingerprint, clock.AddHours(17))));
        Check("running host renews at six hours remaining", () => Assert(HostRoutePublication492.NeedsRefresh(verified, verified.Route.ProfileHash, verified.OwnerFingerprint, clock.AddHours(18))));
        Check("running host renews after a full day without restart", () => Assert(HostRoutePublication492.NeedsRefresh(verified, verified.Route.ProfileHash, verified.OwnerFingerprint, clock.AddHours(25))));
        Check("profile change immediately needs fresh proof", () => Assert(HostRoutePublication492.NeedsRefresh(verified, new string('e', 64), verified.OwnerFingerprint, clock)));
        Check("host owner change never reuses old proof", () => Assert(HostRoutePublication492.NeedsRefresh(verified, verified.Route.ProfileHash, new string('e', 64), clock)));
        Check("revision stays monotonic after clock rollback", () => Assert(HostRoutePublication492.NextRevision(clock.ToUnixTimeMilliseconds(), clock.AddDays(-2)) == clock.ToUnixTimeMilliseconds() + 1));
        Reject("unsafe publication revision rejected", () => HostRoutePublication492.NextRevision(9007199254740991L, clock));

        var nonce = new string('a', 32);
        var local = IPAddress.Parse("192.168.45.20"); var mask = IPAddress.Parse("255.255.255.0");
        var peer = new IPEndPoint(IPAddress.Parse("192.168.45.10"), SchoolFirstConnection459.Port);
        byte[] Packet(HybridProfile435 p, string n = "", string? attestation = null) => attestation is null
            ? JsonSerializer.SerializeToUtf8Bytes(new { protocol = "school-bootstrap459", nonce = n.Length == 0 ? nonce : n, schoolId = p.SchoolId, profile = p })
            : JsonSerializer.SerializeToUtf8Bytes(new { protocol = "school-bootstrap459", nonce = n.Length == 0 ? nonce : n, schoolId = p.SchoolId, profile = p, attestation });
        var legacyHint = profile with { CloudEndpoint = "" };
        Check("legacy unsigned LAN hint remains only a hint", () =>
        {
            var value = SchoolFirstConnection459.Parse(Packet(legacyHint), peer, local, mask, nonce, School);
            Assert(value is not null && SchoolFirstConnection459.Attested449(value, School) is null);
        });
        Check("unsigned cloud route cannot bootstrap login", () => Assert(SchoolFirstConnection459.Parse(Packet(profile), peer, local, mask, nonce, School) is null));
        Check("network proof signed by synthetic root is rejected by production parser", () => Assert(SchoolFirstConnection459.Parse(Packet(profile, attestation: proof), peer, local, mask, nonce, School) is null));
        Check("discovery replay nonce rejected", () => Assert(SchoolFirstConnection459.Parse(Packet(legacyHint, new string('b', 32)), peer, local, mask, nonce, School) is null));
        Check("discovery off-subnet source rejected", () => Assert(SchoolFirstConnection459.Parse(Packet(legacyHint), new(IPAddress.Parse("192.168.46.10"), SchoolFirstConnection459.Port), local, mask, nonce, School) is null));
        Check("discovery wrong source port rejected", () => Assert(SchoolFirstConnection459.Parse(Packet(legacyHint), new(peer.Address, 12345), local, mask, nonce, School) is null));
        Check("discovery wrong school rejected", () => Assert(SchoolFirstConnection459.Parse(Packet(legacyHint), peer, local, mask, nonce, "SCH-OTHERAAA") is null));
        Check("discovery packet limit enforced", () => Assert(SchoolFirstConnection459.Parse(new byte[16385], peer, local, mask, nonce, School) is null));

        using (var ec = ECDsa.Create(ECCurve.NamedCurves.nistP256))
        {
            using var p = JsonDocument.Parse(SchoolRouteAttestation449.CanonicalProfileJson(json));
            var payload = JsonSerializer.SerializeToUtf8Bytes(new { protocol = 1, purpose = "school-route", keyId = SchoolRouteAttestation449.KeyId, schoolId = School, revision = 9,
                issuedAtUnix = clock.ToUnixTimeSeconds(), expiresAtUnix = clock.AddHours(1).ToUnixTimeSeconds(), profile = p.RootElement });
            var signed = Encoding.UTF8.GetBytes("SchoolRoute449\n").Concat(payload).ToArray();
            var legacy = "SCHR1." + Encode(payload) + "." + Encode(ec.SignData(signed, HashAlgorithmName.SHA256, DSASignatureFormat.IeeeP1363FixedFieldConcatenation));
            Check("legacy SCHR1 cryptographic parser preserved", () => Assert(SchoolRouteAttestation449.VerifyWithKey(legacy, School, Convert.ToBase64String(ec.ExportSubjectPublicKeyInfo()), clock).Revision == 9));
            Reject("legacy SCHR1 expiry retained", () => SchoolRouteAttestation449.VerifyWithKey(legacy, School, Convert.ToBase64String(ec.ExportSubjectPublicKeyInfo()), clock.AddHours(2)));
            Reject("legacy fixture cannot bypass production publisher key", () => SchoolHostRoute492.VerifyAny(legacy, School, clock));
            var legacyDetails = SchoolRouteAttestation449.VerifyWithKey(legacy, School, Convert.ToBase64String(ec.ExportSubjectPublicKeyInfo()), clock);
            await File.WriteAllTextAsync(Path.Combine(output, "synthetic-legacy-proof492.json"), JsonSerializer.Serialize(new { protocol = 1,
                schoolId = School, revision = legacyDetails.Revision, profileHash = legacyDetails.ProfileHash, attestation = legacy }));
            var expiredPayload = JsonSerializer.SerializeToUtf8Bytes(new { protocol = 1, purpose = "school-route", keyId = SchoolRouteAttestation449.KeyId, schoolId = School, revision = 8,
                issuedAtUnix = clock.AddDays(-2).ToUnixTimeSeconds(), expiresAtUnix = clock.AddDays(-1).ToUnixTimeSeconds(), profile = p.RootElement });
            var expiredSigned = Encoding.UTF8.GetBytes("SchoolRoute449\n").Concat(expiredPayload).ToArray();
            var expiredLegacy = "SCHR1." + Encode(expiredPayload) + "." + Encode(ec.SignData(expiredSigned, HashAlgorithmName.SHA256, DSASignatureFormat.IeeeP1363FixedFieldConcatenation));
            await File.WriteAllTextAsync(Path.Combine(output, "synthetic-expired-legacy-proof492.json"), JsonSerializer.Serialize(new { protocol = 1,
                schoolId = School, revision = 8, profileHash = legacyDetails.ProfileHash, attestation = expiredLegacy }));
        }

        var repairReceipt = HostRoutePublication492.ReceiptBytes(School, proof, verified);
        var mirror = Path.Combine(output, "MirrorFixture492-" + Guid.NewGuid().ToString("N"), "Public", "school-route492.public.json");
        Check("interrupted public receipt second write is observable", () =>
        {
            try { HostRoutePublication492.EnsurePublicCopy(mirror, repairReceipt); }
            catch (IOException) { return; }
            throw new InvalidOperationException("Missing target parent was not detected.");
        });
        Check("next publication loop repairs missing public copy with same revision", () =>
        {
            Directory.CreateDirectory(Path.GetDirectoryName(mirror)!);
            Assert(HostRoutePublication492.EnsurePublicCopy(mirror, repairReceipt));
            Assert(File.ReadAllBytes(mirror).SequenceEqual(repairReceipt));
            Assert(!HostRoutePublication492.EnsurePublicCopy(mirror, repairReceipt));
        });
        Check("next publication loop repairs truncated public copy", () =>
        {
            File.WriteAllText(mirror, "{}");
            Assert(HostRoutePublication492.EnsurePublicCopy(mirror, repairReceipt));
            Assert(File.ReadAllBytes(mirror).SequenceEqual(repairReceipt));
        });
        await TlsChecks();
        var receipt = HostRoutePublication492.ReceiptBytes(School, proof, verified);
        await File.WriteAllBytesAsync(Path.Combine(output, "synthetic-public-proof492.json"), receipt);
        await File.WriteAllTextAsync(Path.Combine(output, "synthetic-profile492.json"), SchoolRouteAttestation449.CanonicalProfileJson(json));
        var oldClock = clock.AddDays(-2);
        var oldProof = SchoolHostRoute492.CreateWithKeyForTests(json, 16, host, Grant(issuer, host, oldClock.AddMinutes(-2)), issuer, oldClock);
        var oldVerified = SchoolHostRoute492.VerifyWithKeyForTests(oldProof, School, issuer, oldClock);
        await File.WriteAllBytesAsync(Path.Combine(output, "synthetic-expired-proof492.json"), HostRoutePublication492.ReceiptBytes(School, oldProof, oldVerified));
        var updatedProfile = profile with { CloudEndpoint = "https://updated.example/hybrid435/" + School + "/api/sync" };
        var updatedJson = SchoolRouteAttestation449.CanonicalProfileJson(JsonSerializer.Serialize(updatedProfile));
        var updatedProof = SchoolHostRoute492.CreateWithKeyForTests(updatedJson, 18, host, grant, issuer, clock);
        var updatedVerified = SchoolHostRoute492.VerifyWithKeyForTests(updatedProof, School, issuer, clock);
        await File.WriteAllBytesAsync(Path.Combine(output, "synthetic-updated-proof492.json"), HostRoutePublication492.ReceiptBytes(School, updatedProof, updatedVerified));
        await File.WriteAllTextAsync(Path.Combine(output, "synthetic-updated-profile492.json"), updatedJson);
        await File.WriteAllTextAsync(Path.Combine(output, "HOST_DISCOVERY492.json"), JsonSerializer.Serialize(new
        { ok = failures == 0, total = Results.Count, passed = Results.Count - failures, failed = failures, actualProductionKeysRead = false, tests = Results }, new JsonSerializerOptions { WriteIndented = true }));
        Console.WriteLine($"Host discovery: {Results.Count - failures}/{Results.Count} passed; actual production keys read: false");
        return failures == 0 ? 0 : 1;
    }

    private static async Task<int> ProbeExisting(string profilePath, string output)
    {
        var profile = HybridProfile435.Parse(await File.ReadAllTextAsync(Path.GetFullPath(profilePath)));
        var results = new List<object>(); var failed = 0;
        foreach (var route in new[] { (Name: "LAN", Url: profile.LocalEndpoint, Vpn: false), (Name: "VPN", Url: profile.PrivateEndpoint, Vpn: true) })
        {
            if (string.IsNullOrEmpty(route.Url)) continue;
            using var timeout = new CancellationTokenSource(TimeSpan.FromSeconds(10));
            var watch = System.Diagnostics.Stopwatch.StartNew();
            try
            {
                await HybridHttpTransport435.VerifyFirstCandidate459Async(profile, new Uri(route.Url), route.Vpn, timeout.Token, requireCompleteProfile: true);
                results.Add(new { route = route.Name, ok = true, elapsedMs = watch.ElapsedMilliseconds });
                Console.WriteLine(route.Name + " direct pinned native TLS: PASS");
            }
            catch (Exception error)
            {
                failed++; results.Add(new { route = route.Name, ok = false, elapsedMs = watch.ElapsedMilliseconds, error = error.GetBaseException().GetType().Name, message = error.GetBaseException().Message });
                Console.WriteLine(route.Name + " direct pinned native TLS: " + error.GetBaseException().GetType().Name + ": " + error.GetBaseException().Message);
            }
        }
        await File.WriteAllTextAsync(Path.GetFullPath(output), JsonSerializer.Serialize(new { ok = failed == 0, credentialsSent = false,
            readOnlyPublicMetadata = true, actualProductionPrivateKeysRead = false, hostProofWasNotPartOfThisProbe = true, results }, new JsonSerializerOptions { WriteIndented = true }));
        return failed == 0 ? 0 : 1;
    }

    private static async Task TlsChecks()
    {
        var ip = NetworkInterface.GetAllNetworkInterfaces().Where(n => n.OperationalStatus == OperationalStatus.Up)
            .SelectMany(n => n.GetIPProperties().UnicastAddresses).Select(a => a.Address).FirstOrDefault(a => HybridProfile435.PrivateV4(a.ToString()));
        if (ip is null) { await CheckAsync("direct TLS fixture has a private interface", () => throw new InvalidOperationException("No private test interface.")); return; }
        async Task Run(string name, string mutation, bool rejects)
        {
            await CheckAsync(name, async () =>
            {
                await using var fixture = new DirectTlsFixture(ip, mutation);
                using var timeout = new CancellationTokenSource(TimeSpan.FromSeconds(8));
                var profile = fixture.Profile;
                if (mutation == "pin") profile = profile with { CertificateSha256 = new string('a', 64) };
                if (mutation == "extra-cloud") profile = profile with { CloudEndpoint = "" };
                if (mutation == "extra-vpn") profile = profile with { PrivateEndpoint = null };
                if (mutation == "empty-routes") profile = profile with { CloudEndpoint = "", PrivateEndpoint = null };
                Exception? failure = null;
                try { await HybridHttpTransport435.VerifyFirstCandidate459Async(profile, new Uri(profile.LocalEndpoint), false, timeout.Token, requireCompleteProfile: true); }
                catch (Exception error) { failure = error; }
                if ((!rejects && failure is not null) || fixture.Requests.Count == 0)
                    Console.WriteLine("TLS-DIAG " + mutation + " client=" + failure?.GetBaseException().GetType().Name + ":" + failure?.GetBaseException().Message + " server=" + fixture.ServerFailure);
                bool TrustFailure(Exception e) => e is AuthenticationException || e.InnerException is not null && TrustFailure(e.InnerException);
                Assert(rejects ? failure is not null && TrustFailure(failure) : failure is null);
                if (mutation != "pin") Assert(fixture.Requests.Count == 1 && fixture.Requests[0].StartsWith("GET /hybrid435/identity ", StringComparison.Ordinal));
                Assert(fixture.Requests.All(r => !r.StartsWith("POST ", StringComparison.Ordinal)));
            });
        }
        await Run("actual pinned direct TLS verifies complete school profile before credentials", "", false);
        await Run("direct TLS rejects wrong certificate without fallback", "pin", true);
        await Run("direct TLS rejects another school before credentials", "school", true);
        await Run("direct TLS rejects another authority before credentials", "authority", true);
        await Run("direct TLS rejects stale signed cloud route without relay fallback", "cloud", true);
        await Run("direct TLS rejects stale signed VPN route", "vpn", true);
        await Run("signed blank cloud route rejects newly advertised cloud route", "extra-cloud", true);
        await Run("signed blank VPN route rejects newly advertised VPN route", "extra-vpn", true);
        await Run("matching signed empty routes still allow direct LAN", "empty-routes", false);
    }

    private sealed class DirectTlsFixture : IAsyncDisposable
    {
        private readonly TcpListener listener;
        private readonly CancellationTokenSource stop = new();
        private readonly X509Certificate2 certificate;
        private readonly Task worker;
        internal HybridProfile435 Profile { get; }
        internal List<string> Requests { get; } = new();
        internal string ServerFailure { get; private set; } = "";
        internal DirectTlsFixture(IPAddress address, string mutation)
        {
            using var key = RSA.Create(2048);
            var request = new CertificateRequest("CN=isolated-school492", key, HashAlgorithmName.SHA256, RSASignaturePadding.Pkcs1);
            // Deliberately mismatched SAN: this fixture proves explicit pin trust,
            // not system-CA or hostname trust. Only the synthetic server key is imported.
            var san = new SubjectAlternativeNameBuilder(); san.AddIpAddress(IPAddress.Loopback); request.CertificateExtensions.Add(san.Build());
            using var generated = request.CreateSelfSigned(DateTimeOffset.UtcNow.AddMinutes(-5), DateTimeOffset.UtcNow.AddHours(1));
            certificate = X509CertificateLoader.LoadPkcs12(generated.Export(X509ContentType.Pfx), null, X509KeyStorageFlags.UserKeySet);
            listener = new TcpListener(address, 0); listener.Start(2);
            var port = ((IPEndPoint)listener.LocalEndpoint).Port;
            Profile = new() { SchoolId = School, AuthorityId = "LAN435-" + new string('c', 32), LocalEndpoint = $"https://{address}:{port}/api/sync",
                PrivateEndpoint = $"https://100.77.55.9:{port}/api/sync", CloudEndpoint = "https://school.example/hybrid435/" + School + "/api/sync",
                CertificateSha256 = Convert.ToHexString(certificate.GetCertHash(HashAlgorithmName.SHA256)).ToLowerInvariant() };
            worker = Task.Run(async () =>
            {
                try
                {
                    using var client = await listener.AcceptTcpClientAsync(stop.Token);
                    using var tls = new SslStream(client.GetStream(), false);
                    await tls.AuthenticateAsServerAsync(new SslServerAuthenticationOptions { ServerCertificate = certificate, EnabledSslProtocols = SslProtocols.Tls12 | SslProtocols.Tls13 }, stop.Token);
                    using var reader = new StreamReader(tls, Encoding.ASCII, false, 1024, true);
                    var first = await reader.ReadLineAsync(stop.Token); if (first is not null) Requests.Add(first);
                    for (var i = 0; i < 50; i++) { var line = await reader.ReadLineAsync(stop.Token); if (string.IsNullOrEmpty(line)) break; }
                    var body = JsonSerializer.SerializeToUtf8Bytes(new { ok = true, hybridProtocol = 435,
                        schoolId = mutation == "school" ? "SCH-OTHERAAA" : School, authorityId = mutation == "authority" ? "LAN435-" + new string('d', 32) : Profile.AuthorityId,
                        role = "local", backendReady = true, cloudReplicaReady = false,
                        cloudEndpoint = mutation == "empty-routes" ? "" : mutation == "cloud" ? "https://different.example/hybrid435/" + School + "/api/sync" : Profile.CloudEndpoint,
                        privateEndpoint = mutation is "vpn" or "empty-routes" ? "" : Profile.PrivateEndpoint });
                    var header = Encoding.ASCII.GetBytes($"HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nContent-Length: {body.Length}\r\nConnection: close\r\n\r\n");
                    await tls.WriteAsync(header, stop.Token); await tls.WriteAsync(body, stop.Token); await tls.FlushAsync(stop.Token);
                }
                catch (Exception error) when (error is IOException or OperationCanceledException or AuthenticationException or SocketException or ObjectDisposedException) { ServerFailure = error.GetBaseException().GetType().Name + ":" + error.GetBaseException().Message; }
            });
        }
        public async ValueTask DisposeAsync()
        {
            stop.Cancel(); listener.Stop();
            await worker.WaitAsync(TimeSpan.FromSeconds(3));
            certificate.Dispose(); stop.Dispose();
        }
    }
}
