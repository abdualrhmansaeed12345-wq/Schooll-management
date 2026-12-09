using System.Net;
using System.Net.NetworkInformation;
using System.Net.Security;
using System.Net.Sockets;
using System.Security.Cryptography;
using System.Security.Cryptography.X509Certificates;
using System.Text;
using System.Text.Json;
using SchoolManagement.Mobile;

var root = Path.GetFullPath(Environment.GetEnvironmentVariable("SCHOOL_NETWORK437_TEST_ROOT") ?? throw new Exception("Project root required"));
SchoolStorage.AppDataDirectory = Path.Combine(root, "artifacts", "Network437", "native-state-" + Guid.NewGuid().ToString("N"));
var checks = new List<string>();
void Check(bool condition, string description) { if (!condition) throw new Exception(description); checks.Add(description); }
var address = NetworkInterface.GetAllNetworkInterfaces().Where(x => x.OperationalStatus == OperationalStatus.Up)
    .SelectMany(x => x.GetIPProperties().UnicastAddresses).Select(x => x.Address).FirstOrDefault(x => HybridProfile435.PrivateV4(x.ToString()))
    ?? throw new Exception("A private IPv4 interface is required for the actual TLS test; no test was skipped as passed.");
using var key = RSA.Create(2048);
var certRequest = new CertificateRequest("CN=Synthetic School QA only", key, HashAlgorithmName.SHA256, RSASignaturePadding.Pkcs1);
using var generated = certRequest.CreateSelfSigned(DateTimeOffset.UtcNow.AddMinutes(-5), DateTimeOffset.UtcNow.AddHours(1));
using var certificate = X509CertificateLoader.LoadPkcs12(generated.Export(X509ContentType.Pfx), null, X509KeyStorageFlags.Exportable);
await using var lan = new TlsSchool(address, certificate);
await using var vpn = new TlsSchool(address, certificate);
var profile = new HybridProfile435 { SchoolId = "SCH-QANETWORK", AuthorityId = "LAN435-" + new string('a', 32), LocalEndpoint = lan.Endpoint, PrivateEndpoint = vpn.Endpoint, CertificateSha256 = certificate.GetCertHashString(HashAlgorithmName.SHA256).ToLowerInvariant() };
lan.Profile = vpn.Profile = profile;
HybridProfileStore435.Save(profile);
Check(HybridProfileStore435.Read(profile.SchoolId) == profile, "paired private route persists without changing school or logical endpoint");
Check((profile with { PrivateEndpoint = null }).Validate().PrivateEndpoint == null, "legacy public profiles still valid");
foreach (var invalid in new[] { "http://10.0.0.1:7443/api/sync", "https://8.8.8.8:7443/api/sync", "https://127.0.0.1:7443/api/sync", "https://169.254.169.254:7443/api/sync", "https://100.128.0.1:7443/api/sync", profile.LocalEndpoint })
{ var rejected = false; try { (profile with { PrivateEndpoint = invalid }).Validate(); } catch (InvalidDataException) { rejected = true; } Check(rejected, "reject private route " + invalid); }
Check((profile with { PrivateEndpoint = "https://100.64.0.2:7443/api/sync" }).Validate().PrivateEndpoint != null, "shared VPN address accepted only in optional route");
var nonce = new string('b', 32);
byte[] Hint(string school, string n, int port = 7443) => JsonSerializer.SerializeToUtf8Bytes(new { protocol = "school-lan437", nonce = n, schoolId = school, authorityId = profile.AuthorityId, port });
var local = IPAddress.Parse("192.168.50.2"); var mask = IPAddress.Parse("255.255.255.0"); var sender = IPAddress.Parse("192.168.50.1");
Check(HybridLanDiscovery437.Candidate(Hint(profile.SchoolId, nonce), sender, local, mask, nonce, profile)?.Host == sender.ToString(), "bounded same-subnet discovery hint parsed");
Check(HybridLanDiscovery437.Candidate(Hint(profile.SchoolId, "wrong"), sender, local, mask, nonce, profile) == null, "discovery nonce rejects stale or unsolicited replies");
Check(HybridLanDiscovery437.Candidate(Hint("SCH-OTHERAA", nonce), sender, local, mask, nonce, profile) == null, "discovery cannot select another school");
Check(HybridLanDiscovery437.Candidate(Hint(profile.SchoolId, nonce), IPAddress.Parse("192.168.51.1"), local, mask, nonce, profile) == null, "discovery rejects another subnet");
Check(HybridLanDiscovery437.Candidate(Hint(profile.SchoolId, nonce, 443), sender, local, mask, nonce, profile) == null, "discovery rejects non-school port");
Check(HybridLanDiscovery437.Candidate(new byte[1025], sender, local, mask, nonce, profile) == null, "discovery response size is bounded");
Check(await HybridHttpTransport435.VerifyAsync(profile, default) == "local", "real TLS LAN chosen ahead of private path");
async Task<string> Send(string id)
{
    using var content = new StringContent(JsonSerializer.Serialize(new { action = "sync_operations", schoolId = profile.SchoolId, operationId = id }), Encoding.UTF8, "application/json");
    using var response = await HybridHttpTransport435.SendAsync(profile, content, default);
    return await response.Content.ReadAsStringAsync();
}
var first = await Send("same-operation");
Check(lan.Posts == 1 && vpn.Posts == 0, "one POST uses LAN only");
lan.DropNext = true;
var failed = false; try { await Send("lost-response"); } catch (Exception e) when (e is HttpRequestException or IOException) { failed = true; }
Check(failed && lan.Posts == 2 && vpn.Posts == 0, "lost POST response never replays through another route");
await lan.Stop(); HybridHttpTransport435.InvalidateRoutes436();
Check(await HybridHttpTransport435.VerifyAsync(profile, default) == "private", "real TLS private route selected after LAN stops");
Check(await HybridHttpTransport435.VerifyPackagedPrimaryAsync(profile, default) == "private", "first login can use installed-package TLS trust over private route");
var retry = await Send("same-operation");
Check(first == retry && vpn.Posts == 1 && TlsSchool.Applied.Count == 2, "same operation id reaches same synthetic authority, no duplicate effect");
Check(HybridProfileStore435.Find(new Uri(profile.LocalEndpoint)) == profile, "route switch preserves Outbox logical URL and authority");
using (var cancelled = new CancellationTokenSource())
{
    cancelled.Cancel(); var refused = false;
    try { await HybridHttpTransport435.VerifyAsync(profile, cancelled.Token); } catch (OperationCanceledException) { refused = true; }
    Check(refused, "cancellation stops route work before another send");
}
var wrongPin = profile with { CertificateSha256 = new string('0', 64) };
var trustRejected = false; try { await HybridHttpTransport435.VerifyAsync(wrongPin, default); } catch (Exception e) { trustRejected = HybridConnectionProblem436.Describe(e).Code == "HYBRID_TRUST_REJECTED"; }
Check(trustRejected && vpn.Posts == 1, "wrong private TLS pin rejected without any credential POST");
vpn.WrongAuthority = true; HybridHttpTransport435.InvalidateRoutes436();
trustRejected = false; try { await HybridHttpTransport435.VerifyAsync(profile, default); } catch (Exception e) { trustRejected = HybridConnectionProblem436.Describe(e).Code == "HYBRID_TRUST_REJECTED"; }
Check(trustRejected && vpn.Posts == 1, "correct TLS with wrong school authority rejected before POST");
vpn.WrongAuthority = false;
vpn.IdentityStarted = new(TaskCreationOptions.RunContinuationsAsynchronously); vpn.IdentityRelease = new(TaskCreationOptions.RunContinuationsAsynchronously);
HybridHttpTransport435.InvalidateRoutes436();
var switching = HybridHttpTransport435.VerifyAsync(profile, default);
await vpn.IdentityStarted.Task.WaitAsync(TimeSpan.FromSeconds(12));
HybridHttpTransport435.InvalidateRoutes436(); vpn.IdentityRelease.SetResult(true);
var changed = false; try { await switching; } catch (IOException) { changed = true; }
Check(changed && vpn.Posts == 1, "network change during probe prevents stale-route caching or POST");
vpn.IdentityStarted = vpn.IdentityRelease = null;
await using var restoredLan = new TlsSchool(address, certificate, new Uri(profile.LocalEndpoint).Port) { Profile = profile };
HybridHttpTransport435.InvalidateRoutes436();
Check(await HybridHttpTransport435.VerifyAsync(profile, default) == "local", "return to LAN uses original logical address without logging in again");
var report = new { ok = true, checksPassed = checks.Count, checks, actualNativeTls = true, syntheticAuthority = true, productionDatabaseTouched = false, physicalPhoneTested = false, realVpnOrCgnatTested = false };
File.WriteAllText(Path.Combine(root, "artifacts", "Network437", "NATIVE_TESTS.json"), JsonSerializer.Serialize(report, new JsonSerializerOptions { WriteIndented = true }));
Console.WriteLine(JsonSerializer.Serialize(report));

sealed class TlsSchool : IAsyncDisposable
{
    private readonly TcpListener listener;
    private readonly CancellationTokenSource stopping = new();
    private readonly Task serving;
    private readonly X509Certificate2 certificate;
    public HybridProfile435 Profile { get; set; } = null!;
    public string Endpoint { get; }
    public int Posts;
    public bool DropNext, WrongAuthority;
    public TaskCompletionSource<bool>? IdentityStarted, IdentityRelease;
    public static readonly System.Collections.Concurrent.ConcurrentDictionary<string, string> Applied = new();
    public TlsSchool(IPAddress address, X509Certificate2 cert, int port = 0)
    {
        certificate = cert; listener = new TcpListener(address, port); listener.Start();
        Endpoint = $"https://{address}:{((IPEndPoint)listener.LocalEndpoint).Port}/api/sync";
        serving = Task.Run(Run);
    }
    private async Task Run()
    {
        var active = new List<Task>();
        try { while (!stopping.IsCancellationRequested) { var client = await listener.AcceptTcpClientAsync(stopping.Token); active.Add(Respond(client)); } }
        catch (OperationCanceledException) { }
        finally { await Task.WhenAll(active); }
    }
    private async Task Respond(TcpClient client)
    {
        using (client)
        using (var tls = new SslStream(client.GetStream()))
        {
            try
            {
                await tls.AuthenticateAsServerAsync(certificate);
                using var reader = new StreamReader(tls, Encoding.UTF8, false, 4096, true);
                var request = await reader.ReadLineAsync(); if (request == null) return;
                var length = 0; string? header;
                while ((header = await reader.ReadLineAsync()) is { Length: > 0 })
                    if (header.StartsWith("Content-Length:", StringComparison.OrdinalIgnoreCase)) length = int.Parse(header.Split(':')[1]);
                string body;
                if (request.StartsWith("GET "))
                {
                    IdentityStarted?.TrySetResult(true);
                    if (IdentityRelease != null) await IdentityRelease.Task.WaitAsync(TimeSpan.FromSeconds(6));
                    body = JsonSerializer.Serialize(new { ok = true, hybridProtocol = 435, schoolId = Profile.SchoolId, authorityId = WrongAuthority ? "LAN435-" + new string('f', 32) : Profile.AuthorityId, role = "local", backendReady = true, cloudReplicaReady = false, cloudEndpoint = Profile.CloudEndpoint, privateEndpoint = Profile.PrivateEndpoint });
                }
                else
                {
                    var chars = new char[length]; await reader.ReadBlockAsync(chars); Interlocked.Increment(ref Posts);
                    using var packet = JsonDocument.Parse(new string(chars)); var id = packet.RootElement.GetProperty("operationId").GetString()!;
                    body = Applied.GetOrAdd(id, _ => JsonSerializer.Serialize(new { ok = true, operationId = id, revision = Applied.Count + 1 }));
                    if (DropNext) { DropNext = false; return; }
                }
                var bytes = Encoding.UTF8.GetBytes(body);
                var headers = Encoding.ASCII.GetBytes($"HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nContent-Length: {bytes.Length}\r\nConnection: close\r\nX-School-Authority435: {Profile.AuthorityId}\r\n\r\n");
                await tls.WriteAsync(headers); await tls.WriteAsync(bytes); await tls.FlushAsync();
            }
            catch (Exception e) when (e is IOException or System.Security.Authentication.AuthenticationException) { Console.Error.WriteLine("Synthetic TLS connection ended: " + e.Message); }
        }
    }
    public async Task Stop() { if (!stopping.IsCancellationRequested) { stopping.Cancel(); listener.Stop(); } await serving; }
    public async ValueTask DisposeAsync() { await Stop(); stopping.Dispose(); }
}
namespace SchoolManagement.Mobile { internal static class SchoolStorage { internal static string AppDataDirectory { get; set; } = ""; } }
