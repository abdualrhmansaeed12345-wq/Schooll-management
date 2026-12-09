using System.Net;
using System.Diagnostics;
using System.Net.NetworkInformation;
using System.Net.Security;
using System.Net.Sockets;
using System.Security.Cryptography;
using System.Security.Cryptography.X509Certificates;
using System.Text;
using System.Text.Json;
using SchoolManagement.Mobile;

SchoolStorage.AppDataDirectory = Path.Combine(Path.GetTempPath(), "SchoolLogin459-" + Guid.NewGuid().ToString("N"));
var checks = new List<string>();
void Check(bool ok, string name) { if (!ok) throw new Exception(name); checks.Add(name); }
var ip = IPAddress.Parse("192.168.50.1"); var local = IPAddress.Parse("192.168.50.3"); var mask = IPAddress.Parse("255.255.255.0");
var peer = new IPEndPoint(ip, SchoolFirstConnection459.Port); var nonce = new string('a', 32);
var p = new HybridProfile435 { SchoolId = "SCH-QAFIRST", AuthorityId = "LAN435-" + new string('b', 32), LocalEndpoint = "https://10.30.0.1:7443/api/sync", CertificateSha256 = new string('c', 64) };
byte[] Packet(HybridProfile435? profile = null, string? n = null) => JsonSerializer.SerializeToUtf8Bytes(new { protocol = "school-bootstrap459", nonce = n ?? nonce, schoolId = p.SchoolId, profile = profile ?? p });
SchoolFirstConnection459.Candidate? Parse(byte[] bytes, IPEndPoint? sender = null, IPAddress? vpn = null) => SchoolFirstConnection459.Parse(bytes, sender ?? peer, local, mask, nonce, p.SchoolId, vpn);
var hint = Parse(Packet())!;
Check(hint?.Endpoint.Host == ip.ToString() && hint.Profile.LocalEndpoint == p.LocalEndpoint, "DHCP physical address never changes logical outbox endpoint");
Check(Parse(Packet(n: "wrong")) == null, "nonce rejects old reply");
Check(Parse(Packet(p with { SchoolId = "SCH-OTHERAA" })) == null, "another school rejected");
Check(Parse(Packet(), new IPEndPoint(IPAddress.Parse("192.168.51.1"), peer.Port)) == null, "cross-subnet response rejected");
Check(Parse(Packet(), new IPEndPoint(ip, 1234)) == null, "wrong discovery port rejected");
Check(Parse(new byte[2001]) == null, "oversize bounded");
Check(Parse(Encoding.UTF8.GetBytes("{}")) == null, "missing fields rejected");
var text = Encoding.UTF8.GetString(Packet());
Check(Parse(Encoding.UTF8.GetBytes(text.Replace("\"protocol\":", "\"password\":\"bad\",\"protocol\":"))) == null, "credential or extra field rejected");
Check(Parse(Encoding.UTF8.GetBytes(text.Replace("\"protocol\":", "\"nonce\":\"other\",\"protocol\":"))) == null, "duplicate fields rejected");
Check(Parse(Packet(p with { CloudEndpoint = "https://example.org/hybrid435/" + p.SchoolId + "/api/sync" })) == null, "first LAN discovery cannot inject hosting");
Check(Parse(Packet(p with { CertificateSha256 = "bad" })) == null, "bad certificate pin rejected");
var overlay = IPAddress.Parse("100.90.0.3"); var vpnProfile = p with { PrivateEndpoint = "https://100.90.0.3:7443/api/sync" };
Check(Parse(Packet(vpnProfile), new IPEndPoint(overlay, peer.Port), overlay)?.Vpn == true, "VPN reply only exact DNS target");
Check(Parse(Packet(), new IPEndPoint(overlay, peer.Port), overlay) == null, "VPN reply must declare exact pinned VPN route");
Check(Parse(Packet(vpnProfile), new IPEndPoint(IPAddress.Parse("100.90.0.4"), peer.Port), overlay) == null, "other VPN host rejected");
Check(!SchoolFirstConnection459.VpnAddress(IPAddress.Parse("100.128.0.1")), "VPN address range bounded");
Check(SchoolFirstConnection459.Unique(new[] { hint!, hint! }) == hint, "duplicate interfaces same authority accepted");
var ambiguous = false; try { SchoolFirstConnection459.Unique(new[] { hint!, hint! with { Profile = p with { CertificateSha256 = new string('d', 64) } } }); } catch (InvalidDataException) { ambiguous = true; }
Check(ambiguous, "two different school authorities fail closed");
Check(HybridProfileStore435.Read(p.SchoolId) == null && !SchoolApprovedAlias459.Matches(vpnProfile), "hint parsing never persists trust");
SchoolApprovedAlias459.Confirm(vpnProfile);
Check(SchoolApprovedAlias459.Matches(vpnProfile) && !SchoolApprovedAlias459.Matches(vpnProfile with { CertificateSha256 = new string('d', 64) }), "approved alias bound to exact certificate and profile");
Check(HybridProfileStore435.Read(p.SchoolId) == null, "alias marker alone is not a paired school");

// Real TLS, not mocked HTTP. No business database is opened.
var address = NetworkInterface.GetAllNetworkInterfaces().Where(x => x.OperationalStatus == OperationalStatus.Up).SelectMany(x => x.GetIPProperties().UnicastAddresses).Select(x => x.Address).First(x => HybridProfile435.PrivateV4(x.ToString()));
using var key = RSA.Create(2048);
var request = new CertificateRequest("CN=Synthetic459", key, HashAlgorithmName.SHA256, RSASignaturePadding.Pkcs1);
using var generated = request.CreateSelfSigned(DateTimeOffset.UtcNow.AddMinutes(-2), DateTimeOffset.UtcNow.AddHours(1));
using var cert = X509CertificateLoader.LoadPkcs12(generated.Export(X509ContentType.Pfx), null, X509KeyStorageFlags.Exportable);
await using var server = new Tls459(address, cert);
var actual = p with { LocalEndpoint = server.Endpoint, CertificateSha256 = cert.GetCertHashString(HashAlgorithmName.SHA256).ToLowerInvariant() }; server.Profile = actual;
await HybridHttpTransport435.VerifyFirstCandidate459Async(actual, new Uri(server.Endpoint), false, default);
Check(server.Posts == 0 && HybridProfileStore435.Read(actual.SchoolId) == null, "real TLS proof is credential-free and does not save trust");
var wrongPin = false; try { await HybridHttpTransport435.VerifyFirstCandidate459Async(actual with { CertificateSha256 = new string('e', 64) }, new Uri(server.Endpoint), false, default); } catch (HttpRequestException) { wrongPin = true; }
Check(wrongPin && server.Posts == 0, "real TLS rejects different pin before POST");
server.Profile = actual with { SchoolId = "SCH-OTHERAA" };
var wrongSchool = false; try { await HybridHttpTransport435.VerifyFirstCandidate459Async(actual, new Uri(server.Endpoint), false, default); } catch (System.Security.Authentication.AuthenticationException) { wrongSchool = true; }
Check(wrongSchool && server.Posts == 0, "matching TLS certificate alone cannot authorize different school"); server.Profile = actual;
var alias = actual with { LocalEndpoint = $"https://10.255.254.253:{new Uri(server.Endpoint).Port}/api/sync", PrivateEndpoint = server.Endpoint };
await HybridHttpTransport435.VerifyFirstCandidate459Async(alias, new Uri(server.Endpoint), true, default);
Check(server.Posts == 0 && !SchoolApprovedAlias459.Matches(alias), "first alias proof does not auto-confirm trust");
var unapproved = false; try { await HybridHttpTransport435.VerifyAsync(alias, default); } catch (System.Security.Authentication.AuthenticationException) { unapproved = true; }
Check(unapproved && server.Posts == 0, "missing identity VPN field needs exact native approval marker");
SchoolApprovedAlias459.Confirm(alias);
Check(await HybridHttpTransport435.VerifyAsync(alias, default) == "private", "confirmed alias works through same pinned primary when legacy identity has no VPN field");
server.DeclaredPrivate = "https://100.90.0.9:7443/api/sync";
var conflictingAlias = false; try { await HybridHttpTransport435.VerifyFirstCandidate459Async(alias, new Uri(server.Endpoint), true, default); } catch (System.Security.Authentication.AuthenticationException) { conflictingAlias = true; }
Check(conflictingAlias && server.Posts == 0, "an explicitly different server VPN route is never bypassed"); server.DeclaredPrivate = null;
HybridProfileStore435.Save(actual); HybridHttpTransport435.RememberFirstRoute459(actual, new Uri(server.Endpoint), false);
using (var content = new StringContent("{\"action\":\"test\"}")) using (var response = await HybridHttpTransport435.SendAsync(actual, content, default)) Check(response.IsSuccessStatusCode && server.Posts == 1, "confirmed exact route sends one POST through existing authority transport");
// Actual Windows PowerShell sidecar and UDP sockets, with an isolated public
// fixture and a separate port. This never starts or edits PostgreSQL/a real school.
var root = Path.GetFullPath(Path.Combine(AppContext.BaseDirectory, "../../../../../"));
var fixture = Path.Combine(root, "artifacts", "LocalHost435", "SCH-QAFIRST");
if (Directory.Exists(fixture)) throw new Exception("Synthetic fixture path already exists; preserve it and choose another test identity");
Directory.CreateDirectory(Path.Combine(fixture, "bridge"));
File.WriteAllText(Path.Combine(fixture, "bridge", "school-connection.public.json"), JsonSerializer.Serialize(actual));
using var reservation = new UdpClient(new IPEndPoint(IPAddress.Loopback, 0)); var discoveryPort = ((IPEndPoint)reservation.Client.LocalEndPoint!).Port; reservation.Close();
var start = new ProcessStartInfo("powershell.exe") { UseShellExecute = false, CreateNoWindow = true, RedirectStandardOutput = true, RedirectStandardError = true };
foreach (var arg in new[] { "-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-File", Path.Combine(root,"Tools","SourceDelivery435","SchoolBootstrap459.ps1"), "-HostRoot", fixture, "-Port", discoveryPort.ToString() }) start.ArgumentList.Add(arg);
using var sidecar = Process.Start(start)!; var errors = sidecar.StandardError.ReadToEndAsync();
try
{
    using var udp = new UdpClient(new IPEndPoint(address, 0));
    var ready = await sidecar.StandardOutput.ReadLineAsync().WaitAsync(TimeSpan.FromSeconds(55));
    if (ready == null) throw new Exception("Sidecar failed before ready: " + await errors);
    using var deadline = new CancellationTokenSource(TimeSpan.FromSeconds(22));
    var bytes = JsonSerializer.SerializeToUtf8Bytes(new { protocol = "school-bootstrap459", nonce, schoolId = actual.SchoolId });
    JsonDocument? reply = null;
    for (var attempt = 0; attempt < 16 && reply == null; attempt++)
    {
        if (sidecar.HasExited) throw new Exception("Sidecar failed: " + await errors);
        await udp.SendAsync(bytes, new IPEndPoint(address, discoveryPort), deadline.Token);
        using var tick = CancellationTokenSource.CreateLinkedTokenSource(deadline.Token); tick.CancelAfter(900);
        try { var response = await udp.ReceiveAsync(tick.Token); reply = JsonDocument.Parse(response.Buffer); } catch (OperationCanceledException) when (!deadline.IsCancellationRequested) { }
    }
    Check(reply != null && reply.RootElement.GetProperty("nonce").GetString() == nonce && reply.RootElement.GetProperty("profile").GetProperty("certificateSha256").GetString() == actual.CertificateSha256, "real PS sidecar verifies loopback pinned primary and returns public UDP profile"); reply?.Dispose();
    var foreignNonce = new string('f', 32);
    var foreign = JsonSerializer.SerializeToUtf8Bytes(new { protocol = "school-bootstrap459", nonce = foreignNonce, schoolId = "SCH-OTHERAA" });
    await udp.SendAsync(foreign, new IPEndPoint(address, discoveryPort), deadline.Token);
    using var absent = new CancellationTokenSource(700); var rejected = true;
    try { while (true) { var r = await udp.ReceiveAsync(absent.Token); using var d = JsonDocument.Parse(r.Buffer); if (d.RootElement.GetProperty("nonce").GetString() == foreignNonce) { rejected = false; break; } } } catch (OperationCanceledException) when (absent.IsCancellationRequested) { }
    Check(rejected, "actual sidecar does not publish unrelated school");
}
finally { if (!sidecar.HasExited) { sidecar.Kill(true); await sidecar.WaitForExitAsync(); } Directory.Delete(fixture, true); }
Console.WriteLine(JsonSerializer.Serialize(new { ok = true, checks, count = checks.Count }));

namespace SchoolManagement.Mobile { internal static class SchoolStorage { internal static string AppDataDirectory = ""; } }
sealed class Tls459 : IAsyncDisposable
{
    readonly TcpListener listener; readonly X509Certificate2 cert; readonly CancellationTokenSource stop = new(); readonly Task loop;
    internal HybridProfile435 Profile = null!; internal int Posts; internal string Endpoint; internal string? DeclaredPrivate;
    internal Tls459(IPAddress ip, X509Certificate2 certificate) { cert = certificate; listener = new(IPAddress.Any, 0); listener.Start(); Endpoint = $"https://{ip}:{((IPEndPoint)listener.LocalEndpoint).Port}/api/sync"; loop = Loop(); }
    async Task Loop() { try { while (!stop.IsCancellationRequested) { var tcp = await listener.AcceptTcpClientAsync(stop.Token); _ = Serve(tcp); } } catch (OperationCanceledException) when (stop.IsCancellationRequested) { } }
    async Task Serve(TcpClient tcp)
    {
        using (tcp) using (var tls = new SslStream(tcp.GetStream()))
        try
        {
            await tls.AuthenticateAsServerAsync(new SslServerAuthenticationOptions { ServerCertificate = cert }, stop.Token);
            using var reader = new StreamReader(tls, Encoding.ASCII, false, 1024, true); var first = await reader.ReadLineAsync(stop.Token); string? line;
            while (!string.IsNullOrEmpty(line = await reader.ReadLineAsync(stop.Token))) { }
            var post = first?.StartsWith("POST ") == true; if (post) Interlocked.Increment(ref Posts);
            var body = post ? "{\"ok\":true}" : JsonSerializer.Serialize(new { ok = true, hybridProtocol = 435, schoolId = Profile.SchoolId, authorityId = Profile.AuthorityId, role = "local", backendReady = true, cloudReplicaReady = false, cloudEndpoint = "", privateEndpoint = DeclaredPrivate });
            var bytes = Encoding.UTF8.GetBytes(body); var head = Encoding.ASCII.GetBytes($"HTTP/1.1 200 OK\r\nContent-Length: {bytes.Length}\r\nConnection: close\r\nX-School-Authority435: {Profile.AuthorityId}\r\n\r\n");
            await tls.WriteAsync(head, stop.Token); await tls.WriteAsync(bytes, stop.Token);
        }
        catch (Exception e) when (e is IOException or System.Security.Authentication.AuthenticationException or OperationCanceledException) { /* Expected wrong-pin fixture disconnect. */ }
    }
    public async ValueTask DisposeAsync() { stop.Cancel(); listener.Stop(); await loop; stop.Dispose(); }
}
