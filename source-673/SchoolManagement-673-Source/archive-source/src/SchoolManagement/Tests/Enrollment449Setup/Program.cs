using System.Net;
using System.Net.Sockets;
using System.Net.Security;
using System.Reflection;
using System.Security.Authentication;
using System.Security.AccessControl;
using System.Security.Cryptography;
using System.Security.Cryptography.X509Certificates;
using System.Security.Principal;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using SchoolManagement.Mobile;
using SchoolSetup;

internal static class EnrollmentTests449
{
    private static int assertions;
    private static void Check(bool value, string description) { if (!value) throw new Exception(description); assertions++; }
    private static async Task Rejected(Func<Task> action, string description) { try { await action(); } catch { assertions++; return; } throw new Exception(description); }
    private static string Hash(byte[] value) => Convert.ToHexString(SHA256.HashData(value)).ToLowerInvariant();
    private static string Private(string root, string name) => Path.Combine(root, "Provisioning449", name);
    private static string ProfilePath(string root, string school) => Path.Combine(root, "artifacts", "LocalHost435", school, "bridge", "school-connection.public.json");
    private static string Profile(string school, bool vpn = false) => JsonSerializer.Serialize(new { version = 1, schoolId = school, authorityId = "LAN435-" + new string('a', 32), localEndpoint = "https://192.168.17.2:18443/api/sync", cloudEndpoint = "", certificateSha256 = new string('b', 64), mode = "local-relay", privateEndpoint = vpn ? "https://100.75.24.10:18443/api/sync" : "" });
    private static void WriteProfile(string root, string school, bool vpn = false)
    {
        var file = ProfilePath(root, school); Directory.CreateDirectory(Path.GetDirectoryName(file)!);
        File.WriteAllText(file, SchoolRouteAttestation449.CanonicalProfileJson(Profile(school, vpn)));
        File.WriteAllText(Path.Combine(root, "artifacts", "LocalHost435", "selected-school.json"), JsonSerializer.Serialize(new { schoolId = school }));
    }
    private static Task Ready(string root, string school, HttpClient client, bool ready = true, bool registered = true) => Provisioning449.PublishIfReadyAsync(root, school, CancellationToken.None, client, (_, _) => Task.FromResult(new Provisioning449.LocalReadiness(registered, ready)));
    private static Task<Provisioning449.LocalReadiness> ActualProbe(string profile) => (Task<Provisioning449.LocalReadiness>)typeof(Provisioning449).GetMethod("ProbeLocalAsync", BindingFlags.NonPublic | BindingFlags.Static)!.Invoke(null, [profile, CancellationToken.None])!;
    public static async Task<int> Main(string[] args)
    {
        Console.OutputEncoding = Encoding.UTF8;
        if (args.Length != 1 || !OperatingSystem.IsWindows()) throw new Exception("Windows isolated fixture root required");
        var fixture = Path.GetFullPath(args[0]); var resultPath = Path.Combine(fixture, "result.json");
        using var publisher = ECDsa.Create(); publisher.ImportPkcs8PrivateKey(File.ReadAllBytes(Path.Combine(fixture, "publisher-test.pk8")), out _);
        using var registry = new FakeRegistry449(publisher); using var transport = new HttpClient(registry);
        var a = Path.Combine(fixture, "installation-a"); var b = Path.Combine(fixture, "installation-b");
        try
        {
            registry.DropReserve = true;
            await Rejected(() => Provisioning449.ReserveAsync(a, default, transport), "Lost reservation reply must remain retryable");
            var keyHash = Hash(File.ReadAllBytes(Private(a, "owner.dpapi")));
            var reserveBytes = File.ReadAllBytes(Private(a, "reserve-request.json"));
            var reservation = await Provisioning449.ReserveAsync(a, default, transport);
            Check(File.ReadAllBytes(Private(a, "reserve-request.json")).SequenceEqual(reserveBytes), "Reserve replay changed signed request bytes");
            Check(Hash(File.ReadAllBytes(Private(a, "owner.dpapi"))) == keyHash, "Reserve replay regenerated ownership key");
            Check(registry.ReserveRequests == 2 && registry.Schools.Count == 1, "Lost reply created second school");
            var cached = await Provisioning449.ReserveAsync(a, default, transport);
            Check(cached == reservation && registry.ReserveRequests == 2, "Cached reservation changed identity or contacted publisher");
            var second = await Provisioning449.ReserveAsync(b, default, transport);
            Check(second.SchoolId != reservation.SchoolId && second.OwnerKeyFingerprint != reservation.OwnerKeyFingerprint, "Two installations share a school or owner");

            using (var aclDoc = JsonDocument.Parse(File.ReadAllText(Private(a, "owner-acl.json"))))
            {
                var p = aclDoc.RootElement; var expected = new[] { "S-1-5-18", "S-1-5-32-544", "S-1-5-19", WindowsIdentity.GetCurrent().User!.Value }.Distinct().Order().ToArray();
                var actual = p.GetProperty("principals").EnumerateArray().Select(v => v.GetProperty("sid").GetString()!).Order().ToArray();
                Check(expected.SequenceEqual(actual) && p.GetProperty("inheritanceProtected").GetBoolean(), "Private ACL receipt does not describe exactly approved principals");
                Check(p.GetProperty("protection").GetString() == "DPAPI-LocalMachine", "Wrong owner protection scope");
            }
            var privateArea = new DirectoryInfo(Path.Combine(a, "Provisioning449")); var originalAcl = privateArea.GetAccessControl();
            var relaxed = privateArea.GetAccessControl(); relaxed.AddAccessRule(new FileSystemAccessRule(new SecurityIdentifier("S-1-1-0"), FileSystemRights.Read, AccessControlType.Allow)); privateArea.SetAccessControl(relaxed);
            await Rejected(() => Task.FromResult(Provisioning449.ReadReservation(a)), "Unexpected Everyone ACL was accepted");
            var restoredAcl = new DirectorySecurity(); restoredAcl.SetSecurityDescriptorSddlForm(originalAcl.GetSecurityDescriptorSddlForm(AccessControlSections.Access), AccessControlSections.Access);
            privateArea.SetAccessControl(restoredAcl); Check(Provisioning449.ReadReservation(a) == reservation, "Safe ACL restore did not preserve reservation");
            File.Move(Private(a, "owner.dpapi"), Private(a, "owner.saved"));
            await Rejected(() => Provisioning449.ReserveAsync(a, default, transport), "Missing key silently regenerated");
            Check(!File.Exists(Private(a, "owner.dpapi")), "Missing owner key was replaced");
            File.Move(Private(a, "owner.saved"), Private(a, "owner.dpapi"));
            var legacy = Path.Combine(fixture, "existing-school"); Directory.CreateDirectory(Path.Combine(legacy, "Client", "SchoolData")); File.WriteAllText(Path.Combine(legacy, "Client", "SchoolData", "database.json"), "{}");
            await Rejected(() => Provisioning449.ReserveAsync(legacy, default, transport), "Existing workspace was assigned a new school");
            Check(!Directory.Exists(Path.Combine(legacy, "Provisioning449")), "Existing workspace acquired new private ownership state");

            WriteProfile(a, reservation.SchoolId); Provisioning449.WriteSeedAfterPrepare(a, reservation.SchoolId);
            Check(Provisioning449.PublicSchool(a) == reservation.SchoolId, "Prepared seed did not preserve reserved school");
            await Rejected(() => Task.Run(() => Provisioning449.WriteSeedAfterPrepare(a, second.SchoolId)), "Seed accepted another school");
            var calls = registry.PublishRequests; await Ready(a, reservation.SchoolId, transport, false);
            Check(registry.PublishRequests == calls && !File.Exists(Path.Combine(a, "Public", "school-route449.public.json")), "Accounts not ready but public route was announced");
            registry.DropPublish = true; await Rejected(() => Ready(a, reservation.SchoolId, transport), "Lost publish response was ignored");
            var publishBytes = File.ReadAllBytes(Private(a, "publish-request.json"));
            await Ready(a, reservation.SchoolId, transport);
            Check(File.ReadAllBytes(Private(a, "publish-request.json")).SequenceEqual(publishBytes), "Publish retry changed signed request");
            Check(Provisioning449.ReadyShortCode(a, reservation.SchoolId) == reservation.SchoolId, "Exact readback did not establish short-code readiness");
            Check(registry.Schools[reservation.SchoolId].Revision == 1, "Duplicate publish advanced revision");

            // Reverting the local VPN setting cannot cause an unacknowledged intervening publish to be skipped.
            WriteProfile(a, reservation.SchoolId, true); registry.DropPublish = true;
            await Rejected(() => Ready(a, reservation.SchoolId, transport), "Lost changed-route reply was ignored");
            var changedRequest = File.ReadAllBytes(Private(a, "publish-request.json"));
            WriteProfile(a, reservation.SchoolId, false); await Ready(a, reservation.SchoolId, transport);
            Check(File.ReadAllBytes(Private(a, "publish-request.json")).SequenceEqual(changedRequest), "Pending changed route was discarded during local revert");
            await Ready(a, reservation.SchoolId, transport);
            Check(registry.Schools[reservation.SchoolId].ProfileHash == SchoolRouteAttestation449.ProfileHash(Profile(reservation.SchoolId)), "Route revert did not converge after replay");
            Check(Provisioning449.ReadyShortCode(a, reservation.SchoolId) == reservation.SchoolId, "Route revert readiness failed");

            // A response replayed after its attestation expires may acknowledge revision but may never be advertised.
            WriteProfile(b, second.SchoolId); Provisioning449.WriteSeedAfterPrepare(b, second.SchoolId); registry.NextIssuedAt = DateTimeOffset.UtcNow.AddDays(-40).ToUnixTimeSeconds(); registry.DropPublish = true;
            await Rejected(() => Ready(b, second.SchoolId, transport), "Lost first publication reply was not retained as pending");
            Check(!File.Exists(Private(b, "publish-receipt.json")), "Lost publication reply created a local receipt");
            var expiredPending = File.ReadAllBytes(Private(b, "publish-request.json")); await Ready(b, second.SchoolId, transport);
            Check(File.ReadAllBytes(Private(b, "publish-request.json")).SequenceEqual(expiredPending), "Expired lost-ACK recovery changed the original signed request");
            Check(!File.Exists(Path.Combine(b, "Public", "school-route449.public.json")), "Expired replay was announced publicly");
            var oldRequest = File.ReadAllBytes(Private(b, "publish-request.json")); await Ready(b, second.SchoolId, transport, false);
            Check(!File.ReadAllBytes(Private(b, "publish-request.json")).SequenceEqual(oldRequest), "Expired receipt was not renewed with new owned request");
            Check(Provisioning449.ReadyShortCode(b, second.SchoolId) == second.SchoolId, "Expired receipt renewal failed");
            calls = registry.PublishRequests; await Ready(b, second.SchoolId, transport, false, false); Check(registry.PublishRequests == calls, "Unregistered primary renewed an old school proof");
            await Rejected(() => Task.FromResult(Provisioning449.ReadyShortCode(b, second.SchoolId)), "Known unregistered primary was shown ready for new logins");

            // Signed wrong-school/readback mismatches cannot become a public success.
            var c = Path.Combine(fixture, "installation-c"); var third = await Provisioning449.ReserveAsync(c, default, transport); WriteProfile(c, third.SchoolId); registry.WrongResolveSchool = true;
            await Rejected(() => Ready(c, third.SchoolId, transport), "Wrong-school readback was accepted");
            Check(!File.Exists(Path.Combine(c, "Public", "school-route449.public.json")), "Failed readback announced readiness");
            registry.WrongResolveSchool = false; await Ready(c, third.SchoolId, transport);
            Check(Provisioning449.ReadyShortCode(c, third.SchoolId) == third.SchoolId, "Exact retry after readback failure did not recover");

            var d = Path.Combine(fixture, "installation-d"); var fourth = await Provisioning449.ReserveAsync(d, default, transport); WriteProfile(d, fourth.SchoolId);
            registry.NextIssuedAt = DateTimeOffset.UtcNow.AddDays(-24).ToUnixTimeSeconds(); await Ready(d, fourth.SchoolId, transport);
            Check(Provisioning449.ReadyShortCode(d, fourth.SchoolId) == fourth.SchoolId, "Initial activation before owner retirement was not ready");
            calls = registry.PublishRequests; await Ready(d, fourth.SchoolId, transport, false);
            Check(registry.PublishRequests == calls + 1 && Provisioning449.ReadyShortCode(d, fourth.SchoolId) == fourth.SchoolId, "Disabled original owner prevented legitimate proof renewal");
            var ownedReceipt = JsonNode.Parse(File.ReadAllText(Private(d, "publish-receipt.json")))!.AsObject();
            var ownedRequest = Path.Combine(Private(d, "receipts"), ownedReceipt["requestId"]!.GetValue<string>() + ".request.json");
            File.Move(ownedRequest, ownedRequest + ".saved");
            await Rejected(() => Ready(d, fourth.SchoolId, transport, false), "Public proof without an owned original request authorized renewal");
            File.Move(ownedRequest + ".saved", ownedRequest);

            var saved = JsonNode.Parse(File.ReadAllText(Private(a, "publish-receipt.json")))!.AsObject(); saved["checkedAtUtc"] = DateTimeOffset.UtcNow.AddMinutes(-6).ToString("O"); File.WriteAllText(Private(a, "publish-receipt.json"), saved.ToJsonString());
            var resolves = registry.ResolveRequests; await Ready(a, reservation.SchoolId, transport); Check(registry.ResolveRequests == resolves + 1, "Periodic readback was skipped");
            saved = JsonNode.Parse(File.ReadAllText(Private(a, "publish-receipt.json")))!.AsObject(); saved["checkedAtUtc"] = DateTimeOffset.UtcNow.AddMinutes(-6).ToString("O"); File.WriteAllText(Private(a, "publish-receipt.json"), saved.ToJsonString()); registry.Unavailable = true;
            await Rejected(() => Ready(a, reservation.SchoolId, transport), "Directory outage became false success");
            Check(Provisioning449.ReadyShortCode(a, reservation.SchoolId) == reservation.SchoolId && Hash(File.ReadAllBytes(Private(a, "owner.dpapi"))) == keyHash, "Outage destroyed valid offline route or ownership"); registry.Unavailable = false;
            Check(SetupInput.Parse(["--setup-mode", "New"]).Mode == "New", "New mode did not survive command parsing");
            var elevated = new SetupInput(reservation.SchoolId, "192.168.17.2", "All", "New").Elevation("SchoolSetup.exe", fixture);
            Check(elevated.ArgumentList.Contains("--setup-mode") && elevated.ArgumentList.Contains("New") && !elevated.ArgumentList.Any(s => s.Contains("password")), "Elevation lost public mode or included credentials");

            await using (var primary = new SyntheticPrimary449(reservation.SchoolId))
            {
                var ready = await ActualProbe(primary.Profile); Check(ready.Registered && ready.AccountLoginReady, "Exact pinned TLS and ready manager were not accepted");
                var vpnProfile = JsonNode.Parse(primary.Profile)!.AsObject(); vpnProfile["privateEndpoint"] = "https://100.75.24.10:18443/api/sync";
                var accountBeforeRoute = primary.AccountRequests;
                await Rejected(() => ActualProbe(vpnProfile.ToJsonString()), "Unadvertised VPN route was published");
                Check(primary.AccountRequests == accountBeforeRoute, "Unadvertised route proceeded to account readiness");
                primary.AdvertisedPrivate = vpnProfile["privateEndpoint"]!.GetValue<string>();
                var vpnReady = await ActualProbe(vpnProfile.ToJsonString()); Check(vpnReady.Registered && vpnReady.AccountLoginReady, "Advertised pinned VPN route was refused");
                await Rejected(() => ActualProbe(primary.Profile), "Old local-only profile passed after gateway changed route");
                primary.AdvertisedPrivate = "";
                primary.CloudReplicaReady = true; await Rejected(() => ActualProbe(primary.Profile), "Replica identity was accepted as the authoritative primary"); primary.CloudReplicaReady = false;
                primary.AdvertisedCloud = "https://wrong.example/hybrid435/" + reservation.SchoolId + "/api/sync"; await Rejected(() => ActualProbe(primary.Profile), "Unexpected cloud endpoint was accepted"); primary.AdvertisedCloud = "";
                primary.AccountReady = false; ready = await ActualProbe(primary.Profile); Check(ready.Registered && !ready.AccountLoginReady, "Registration and owner readiness were conflated on real TLS response"); primary.AccountReady = true;
                var wrongPin = JsonNode.Parse(primary.Profile)!.AsObject(); wrongPin["certificateSha256"] = new string('f', 64); var requests = primary.Requests;
                await Rejected(() => ActualProbe(wrongPin.ToJsonString()), "Wrong TLS pin was accepted"); Check(primary.Requests == requests, "Wrong pin allowed an HTTP request");
                primary.IdentitySchool = second.SchoolId; requests = primary.AccountRequests;
                await Rejected(() => ActualProbe(primary.Profile), "Wrong school identity was accepted"); Check(primary.AccountRequests == requests, "Wrong identity proceeded to account lookup");
                primary.IdentitySchool = reservation.SchoolId; primary.OversizedAccounts = true;
                await Rejected(() => ActualProbe(primary.Profile), "Oversized account readiness response was accepted");
            }

            File.WriteAllText(resultPath, JsonSerializer.Serialize(new { ok = true, assertions, reserveRequests = registry.ReserveRequests, publishRequests = registry.PublishRequests, resolveRequests = registry.ResolveRequests, schools = registry.Schools.Count, realSchoolDataAccessed = false, protectedWith = "DPAPI LocalMachine + exact four-principal ACL" }));
            Console.WriteLine(File.ReadAllText(resultPath)); return 0;
        }
        catch (Exception error) { File.WriteAllText(resultPath, JsonSerializer.Serialize(new { ok = false, assertions, error = error.ToString() })); Console.Error.WriteLine(error); return 1; }
    }
}

internal sealed class SyntheticPrimary449 : IAsyncDisposable
{
    private readonly TcpListener listener = new(IPAddress.Loopback, 0);
    private readonly CancellationTokenSource stop = new();
    private readonly RSA key = RSA.Create(2048);
    private readonly X509Certificate2 certificate;
    private readonly Task worker;
    private readonly string school;
    internal string IdentitySchool;
    internal string AdvertisedPrivate = "";
    internal bool CloudReplicaReady;
    internal string AdvertisedCloud = "";
    internal bool AccountReady = true, OversizedAccounts;
    internal int Requests, AccountRequests;
    internal string Profile { get; }
    internal SyntheticPrimary449(string schoolId)
    {
        school = schoolId; IdentitySchool = schoolId;
        var request = new CertificateRequest("CN=SyntheticEnrollment449", key, HashAlgorithmName.SHA256, RSASignaturePadding.Pkcs1);
        request.CertificateExtensions.Add(new X509KeyUsageExtension(X509KeyUsageFlags.DigitalSignature | X509KeyUsageFlags.KeyEncipherment, false));
        request.CertificateExtensions.Add(new X509EnhancedKeyUsageExtension(new OidCollection { new Oid("1.3.6.1.5.5.7.3.1") }, false));
        var san = new SubjectAlternativeNameBuilder(); san.AddIpAddress(IPAddress.Loopback); request.CertificateExtensions.Add(san.Build());
        // Windows Schannel needs a reloaded fixture key; no production certificate is used.
        using (var generated = request.CreateSelfSigned(DateTimeOffset.UtcNow.AddHours(-1), DateTimeOffset.UtcNow.AddDays(1)))
            certificate = X509CertificateLoader.LoadPkcs12(generated.Export(X509ContentType.Pfx), null, X509KeyStorageFlags.Exportable);
        listener.Start(); var port = ((IPEndPoint)listener.LocalEndpoint).Port;
        Profile = JsonSerializer.Serialize(new { version = 1, schoolId, authorityId = "LAN435-" + new string('a', 32), localEndpoint = "https://192.168.17.2:" + port + "/api/sync", cloudEndpoint = "", certificateSha256 = Convert.ToHexString(SHA256.HashData(certificate.RawData)).ToLowerInvariant(), mode = "local-relay" });
        worker = Run();
    }
    private async Task Run()
    {
        while (!stop.IsCancellationRequested)
        {
            TcpClient client;
            try { client = await listener.AcceptTcpClientAsync(stop.Token); } catch (OperationCanceledException) { break; }
            using (client)
            using (var tls = new SslStream(client.GetStream(), false))
            {
                try
                {
                    await tls.AuthenticateAsServerAsync(new SslServerAuthenticationOptions { ServerCertificate = certificate, EnabledSslProtocols = SslProtocols.Tls12 }, stop.Token);
                    using var reader = new StreamReader(tls, Encoding.ASCII, false, 4096, true);
                    var first = await reader.ReadLineAsync(stop.Token); if (first is null) continue;
                    var length = 0; string? line;
                    while ((line = await reader.ReadLineAsync(stop.Token)) is { Length: > 0 }) if (line.StartsWith("Content-Length:", StringComparison.OrdinalIgnoreCase)) length = int.Parse(line[15..]);
                    if (length is < 0 or > 4096) throw new IOException("Unexpected synthetic request size");
                    var body = new char[length]; var read = 0; while (read < length) { var n = await reader.ReadAsync(body.AsMemory(read), stop.Token); if (n == 0) throw new IOException("Truncated synthetic request"); read += n; }
                    Interlocked.Increment(ref Requests); var account = first.StartsWith("POST ", StringComparison.Ordinal); if (account) Interlocked.Increment(ref AccountRequests);
                    var text = account ? OversizedAccounts ? new string('x', 40000) : JsonSerializer.Serialize(new { ok = true, directoryVersion = 1, schoolId = school, accountLoginReady = AccountReady }) : JsonSerializer.Serialize(new { ok = true, hybridProtocol = 435, schoolId = IdentitySchool, authorityId = "LAN435-" + new string('a', 32), role = "local", backendReady = true, cloudReplicaReady = CloudReplicaReady, cloudEndpoint = AdvertisedCloud, privateEndpoint = AdvertisedPrivate });
                    var response = Encoding.UTF8.GetBytes(text); var headers = Encoding.ASCII.GetBytes("HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nContent-Length: " + response.Length + "\r\nConnection: close\r\n\r\n");
                    await tls.WriteAsync(headers, stop.Token); await tls.WriteAsync(response, stop.Token); await tls.FlushAsync(stop.Token);
                }
                catch (Exception error) when (error is AuthenticationException or IOException or OperationCanceledException) { }
            }
        }
    }
    public async ValueTask DisposeAsync() { stop.Cancel(); listener.Stop(); await worker; certificate.Dispose(); key.Dispose(); stop.Dispose(); }
}

internal sealed class FakeRegistry449(ECDsa publisher) : HttpMessageHandler
{
    internal sealed class School(string id, string fingerprint, byte[] spki) { internal string Id = id, Fingerprint = fingerprint; internal byte[] Spki = spki; internal long Revision; internal string Profile = "", ProfileHash = "", Attestation = ""; }
    internal Dictionary<string, School> Schools { get; } = [];
    private readonly Dictionary<string, (string Hash, string Response)> receipts = [];
    internal int ReserveRequests, PublishRequests, ResolveRequests;
    internal bool DropReserve, DropPublish, WrongResolveSchool, Unavailable;
    internal long? NextIssuedAt;
    private static string B64(byte[] v) => Convert.ToBase64String(v).TrimEnd('=').Replace('+', '-').Replace('/', '_');
    private static byte[] Un64(string v) => Convert.FromBase64String(v.Replace('-', '+').Replace('_', '/') + new string('=', (4 - v.Length % 4) % 4));
    private static string Hash(byte[] v) => Convert.ToHexString(SHA256.HashData(v)).ToLowerInvariant();
    private static HttpResponseMessage Response(object value) => new(HttpStatusCode.OK) { Content = new StringContent(value is string text ? text : JsonSerializer.Serialize(value), Encoding.UTF8, "application/json") };
    protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken token)
    {
        if (request.RequestUri is null || !request.RequestUri.AbsoluteUri.StartsWith(Provisioning449.DirectoryBase, StringComparison.Ordinal)) throw new Exception("Unexpected publisher destination");
        if (Unavailable) return new(HttpStatusCode.ServiceUnavailable) { Content = new StringContent("{\"ok\":false,\"code\":\"SCHOOL_DIRECTORY_UNAVAILABLE\"}") };
        var bytes = await request.Content!.ReadAsByteArrayAsync(token); var body = Provisioning449.Parse(bytes); var action = request.RequestUri.Segments.Last();
        if (action == "resolve")
        {
            ResolveRequests++; var school = Schools[body.GetProperty("schoolId").GetString()!];
            return Response(new { ok = true, protocol = 1, schoolId = WrongResolveSchool ? "SCH-WRONG9999999" : school.Id, revision = school.Revision, profile = JsonSerializer.Deserialize<JsonElement>(school.Profile), attestation = school.Attestation });
        }
        var payload = Un64(body.GetProperty("payload").GetString()!); var data = Provisioning449.Parse(payload); var requestId = data.GetProperty("requestId").GetString()!;
        var spki = action == "reserve" ? Un64(data.GetProperty("ownerPublicKey").GetString()!) : Schools[data.GetProperty("schoolId").GetString()!].Spki;
        using var owner = RSA.Create(); owner.ImportSubjectPublicKeyInfo(spki, out _);
        var signed = Encoding.UTF8.GetBytes("SchoolDirectory449\n").Concat(payload).ToArray();
        if (owner.KeySize != 3072 || !owner.VerifyData(signed, Un64(body.GetProperty("signature").GetString()!), HashAlgorithmName.SHA256, RSASignaturePadding.Pss)) throw new Exception("Owner proof failed");
        if (action == "reserve") ReserveRequests++; else PublishRequests++;
        var receiptKey = Hash(spki) + ":" + requestId;
        if (receipts.TryGetValue(receiptKey, out var receipt)) { if (receipt.Hash != Hash(bytes)) throw new Exception("Request replay changed bytes"); return Response(receipt.Response); }
        object response;
        if (action == "reserve")
        {
            var fingerprint = Hash(spki); var school = Schools.Values.FirstOrDefault(s => s.Fingerprint == fingerprint);
            if (school is null) { var id = "SCH-TEST" + (Schools.Count + 22222222).ToString(); school = new School(id, fingerprint, spki); Schools.Add(id, school); }
            response = new { ok = true, protocol = 1, schoolId = school.Id, revision = school.Revision, state = school.Revision == 0 ? "Reserved" : "Active", ownerKeyFingerprint = fingerprint };
        }
        else
        {
            var school = Schools[data.GetProperty("schoolId").GetString()!];
            if (data.GetProperty("expectedRevision").GetInt64() != school.Revision) throw new Exception("Expected revision mismatch");
            var profile = SchoolRouteAttestation449.CanonicalProfileJson(data.GetProperty("profile")); var hash = SchoolRouteAttestation449.ProfileHash(profile);
            if (school.ProfileHash != hash) school.Revision++; school.Profile = profile; school.ProfileHash = hash;
            var issued = NextIssuedAt ?? DateTimeOffset.UtcNow.ToUnixTimeSeconds(); NextIssuedAt = null;
            var proofPayload = JsonSerializer.SerializeToUtf8Bytes(new { protocol = 1, purpose = "school-route", keyId = "school-routing-449", schoolId = school.Id, revision = school.Revision, issuedAtUnix = issued, expiresAtUnix = issued + 30 * 86400, profile = JsonSerializer.Deserialize<JsonElement>(profile) });
            var proofData = Encoding.UTF8.GetBytes("SchoolRoute449\n").Concat(proofPayload).ToArray();
            school.Attestation = "SCHR1." + B64(proofPayload) + "." + B64(publisher.SignData(proofData, HashAlgorithmName.SHA256, DSASignatureFormat.IeeeP1363FixedFieldConcatenation));
            response = new { ok = true, protocol = 1, schoolId = school.Id, revision = school.Revision, state = "Active", profileHash = hash, attestation = school.Attestation };
        }
        var responseJson = JsonSerializer.Serialize(response); receipts.Add(receiptKey, (Hash(bytes), responseJson));
        if (action == "reserve" && DropReserve) { DropReserve = false; throw new HttpRequestException("Synthetic lost reservation response"); }
        if (action == "publish" && DropPublish) { DropPublish = false; throw new HttpRequestException("Synthetic lost publish response"); }
        return Response(responseJson);
    }
}
