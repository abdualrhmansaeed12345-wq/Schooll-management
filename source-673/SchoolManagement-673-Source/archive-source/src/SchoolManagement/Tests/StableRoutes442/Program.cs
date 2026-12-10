using System.Diagnostics;
using System.Net;
using System.Net.NetworkInformation;
using System.Net.Security;
using System.Net.Sockets;
using System.Reflection;
using System.Security.Authentication;
using System.Security.Cryptography;
using System.Security.Cryptography.X509Certificates;
using System.Text;
using System.Text.Json;
using SchoolManagement.Mobile;

var checks = new List<string>();
void Check(bool condition, string message) { if (!condition) throw new Exception(message); checks.Add(message); }
var address = NetworkInterface.GetAllNetworkInterfaces().Where(n => n.OperationalStatus == OperationalStatus.Up)
    .SelectMany(n => n.GetIPProperties().UnicastAddresses).Select(n => n.Address).FirstOrDefault(a => HybridProfile435.PrivateV4(a.ToString()))
    ?? throw new Exception("A private IPv4 interface is required; actual TLS tests cannot be skipped as passed.");
using var key = RSA.Create(2048);
var request = new CertificateRequest("CN=Synthetic route QA only", key, HashAlgorithmName.SHA256, RSASignaturePadding.Pkcs1);
using var generated = request.CreateSelfSigned(DateTimeOffset.UtcNow.AddMinutes(-5), DateTimeOffset.UtcNow.AddHours(1));
using var certificate = X509CertificateLoader.LoadPkcs12(generated.Export(X509ContentType.Pfx), null, X509KeyStorageFlags.Exportable);
var profile = new HybridProfile435
{
    SchoolId = "SCH-QAROUTES", AuthorityId = "LAN435-" + new string('a', 32), LocalEndpoint = "https://192.168.254.254:7443/api/sync",
    CertificateSha256 = certificate.GetCertHashString(HashAlgorithmName.SHA256).ToLowerInvariant()
};
var clients = typeof(HybridHttpTransport435).GetMethod("Get", BindingFlags.Static | BindingFlags.NonPublic)!.Invoke(null, new object[] { profile })!;
FieldInfo Field(string name) => clients.GetType().GetField(name, BindingFlags.Instance | BindingFlags.NonPublic)!;
var original = new DeadOriginal();
Field("Local").SetValue(clients, new HttpClient(original));
void Expire() => Field("LocalVerifiedUntil").SetValue(clients, 0L);
int CachedCount() => (int)Field("Discovered").GetValue(clients)!.GetType().GetProperty("Count")!.GetValue(Field("Discovered").GetValue(clients))!;
async Task<bool> Refused(Func<Task> action)
{
    try { await action(); return false; }
    catch (Exception e) when (e is HttpRequestException or AuthenticationException or IOException or OperationCanceledException) { return true; }
}
var servers = new List<TlsPrimary>();
TlsPrimary NewRoute() { var server = new TlsPrimary(address, certificate, profile); servers.Add(server); return server; }
try
{
    var first = NewRoute(); HybridLanDiscovery437.Candidates = new[] { new Uri(first.Endpoint) };
    Check(await HybridHttpTransport435.VerifyAsync(profile, default) == "local" && first.Identities == 1, "a discovered LAN address is accepted through the actual original TLS pin and authority");
    Check(original.Requests == 1 && HybridLanDiscovery437.Calls == 1, "initial discovery follows one unreachable logical address probe");
    Expire(); var timer = Stopwatch.StartNew();
    Check(await HybridHttpTransport435.VerifyAsync(profile, default) == "local" && first.Identities == 2, "cache expiry revalidates the actual discovered primary");
    timer.Stop(); var revalidationMs = timer.Elapsed.TotalMilliseconds;
    Check(original.Requests == 1 && HybridLanDiscovery437.Calls == 1, "healthy discovered route skips repeated obsolete-address timeout and UDP discovery");
    first.DropNextPost = true;
    using (var body = new StringContent("{\"action\":\"sync_operations\",\"operationId\":\"synthetic-once\"}", Encoding.UTF8, "application/json"))
        Check(await Refused(async () => { using var response = await HybridHttpTransport435.SendAsync(profile, body, default); }) && first.Posts == 1 && original.Posts == 0,
            "a lost business response is not replayed on another route");
    Check(await HybridHttpTransport435.VerifyAsync(profile, default) == "local" && original.Requests == 1 && HybridLanDiscovery437.Calls == 1,
        "route revalidation after a lost response also avoids the obsolete address");
    var last = first;
    for (var move = 0; move < 6; move++)
    {
        var next = NewRoute(); var oldIdentities = last.Identities;
        HybridLanDiscovery437.Candidates = new[] { new Uri(next.Endpoint) };
        HybridHttpTransport435.InvalidateRoutes436();
        Check(await HybridHttpTransport435.VerifyAsync(profile, default) == "local" && next.Identities == 1 && last.Identities == oldIdentities,
            "network generation change " + (move + 1) + " discovers the new route without first probing the remembered old network");
        Check(CachedCount() <= 4, "discovered client cache remains bounded after route change " + (move + 1));
        last = next;
    }
    Check(servers.Count > 4 && original.Requests == 7, "more than four address changes do not require an application restart");
    last.PostStarted = new(TaskCreationOptions.RunContinuationsAsynchronously); last.PostRelease = new(TaskCreationOptions.RunContinuationsAsynchronously);
    using var pendingBody = new StringContent("{\"action\":\"sync_operations\",\"operationId\":\"synthetic-inflight\"}", Encoding.UTF8, "application/json");
    var pending = HybridHttpTransport435.SendAsync(profile, pendingBody, default);
    await last.PostStarted.Task.WaitAsync(TimeSpan.FromSeconds(8));
    var latest = NewRoute(); HybridLanDiscovery437.Candidates = new[] { new Uri(latest.Endpoint) }; HybridHttpTransport435.InvalidateRoutes436();
    Check(await HybridHttpTransport435.VerifyAsync(profile, default) == "local" && latest.Identities == 1, "a new network route can be verified while the previous POST is in flight");
    last.PostRelease.SetResult(true);
    using (var response = await pending) Check(response.IsSuccessStatusCode && last.Posts == 1 && latest.Posts == 0, "cache retirement neither disposes nor replays an in-flight POST");
    latest.WrongAuthority = true; Expire();
    Check(await Refused(async () => { await HybridHttpTransport435.VerifyAsync(profile, default); }) && latest.Posts == 0,
        "a remembered LAN endpoint with the wrong authority cannot send credentials or business requests");
    original.TrustFailure = true; Field("Selected").SetValue(clients, null); Expire(); var discoveries = HybridLanDiscovery437.Calls;
    Check(await Refused(async () => { await HybridHttpTransport435.VerifyAsync(profile, default); }) && HybridLanDiscovery437.Calls == discoveries,
        "an original-address trust failure still stops fallback before any discovered destination");
    using var cancelled = new CancellationTokenSource(); cancelled.Cancel(); var count = original.Requests;
    Check(await Refused(async () => { await HybridHttpTransport435.VerifyAsync(profile, cancelled.Token); }) && original.Requests == count,
        "cancellation stops probes before HTTP is sent");
    Console.WriteLine(JsonSerializer.Serialize(new { checksPassed = checks.Count, checks, actualPinnedTls = true, discoveryBoundarySimulated = true, logicalAddressUnchanged = profile.LocalEndpoint, warmRevalidationMilliseconds = revalidationMs, physicalNetworkMovesTested = false, productionDataTouched = false, physicalPhoneTested = false }));
}
finally { foreach (var server in servers) await server.DisposeAsync(); }

sealed class DeadOriginal : HttpMessageHandler
{
    internal int Requests, Posts; internal bool TrustFailure;
    protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken ct)
    {
        ct.ThrowIfCancellationRequested(); Requests++; if (request.Method == HttpMethod.Post) Posts++;
        if (TrustFailure) throw new AuthenticationException("Synthetic wrong original trust");
        throw new HttpRequestException("Synthetic obsolete logical address");
    }
}
sealed class TlsPrimary : IAsyncDisposable
{
    readonly TcpListener listener; readonly CancellationTokenSource stopping = new(); readonly Task serving;
    readonly X509Certificate2 certificate; readonly HybridProfile435 profile;
    internal string Endpoint { get; } internal int Identities, Posts; internal bool DropNextPost, WrongAuthority;
    internal TaskCompletionSource<bool>? PostStarted, PostRelease;
    internal TlsPrimary(IPAddress address, X509Certificate2 certificate, HybridProfile435 profile)
    {
        this.certificate = certificate; this.profile = profile; listener = new TcpListener(address, 0); listener.Start();
        Endpoint = $"https://{address}:{((IPEndPoint)listener.LocalEndpoint).Port}/api/sync"; serving = Run();
    }
    async Task Run()
    {
        var active = new List<Task>();
        try { while (!stopping.IsCancellationRequested) active.Add(Respond(await listener.AcceptTcpClientAsync(stopping.Token))); }
        catch (OperationCanceledException) { }
        finally { await Task.WhenAll(active); }
    }
    async Task Respond(TcpClient client)
    {
        using (client) using (var tls = new SslStream(client.GetStream()))
        {
            try
            {
                await tls.AuthenticateAsServerAsync(certificate);
                using var reader = new StreamReader(tls, Encoding.UTF8, false, 4096, true);
                var request = await reader.ReadLineAsync(); if (request == null) return;
                string? header; var length = 0;
                while ((header = await reader.ReadLineAsync()) is { Length: > 0 })
                    if (header.StartsWith("Content-Length:", StringComparison.OrdinalIgnoreCase)) length = int.Parse(header.Split(':')[1]);
                string body;
                if (request.StartsWith("GET "))
                {
                    Interlocked.Increment(ref Identities);
                    body = JsonSerializer.Serialize(new { ok = true, hybridProtocol = 435, schoolId = profile.SchoolId, authorityId = WrongAuthority ? "LAN435-" + new string('b', 32) : profile.AuthorityId, role = "local", backendReady = true, cloudReplicaReady = false, cloudEndpoint = "" });
                }
                else
                {
                    var chars = new char[length]; await reader.ReadBlockAsync(chars); Interlocked.Increment(ref Posts);
                    PostStarted?.TrySetResult(true); if (PostRelease != null) await PostRelease.Task.WaitAsync(TimeSpan.FromSeconds(10));
                    if (DropNextPost) { DropNextPost = false; return; }
                    body = "{\"ok\":true,\"synthetic\":true}";
                }
                var data = Encoding.UTF8.GetBytes(body);
                var headers = Encoding.ASCII.GetBytes($"HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nContent-Length: {data.Length}\r\nConnection: close\r\nX-School-Authority435: {profile.AuthorityId}\r\n\r\n");
                await tls.WriteAsync(headers); await tls.WriteAsync(data); await tls.FlushAsync();
            }
            catch (Exception e) when (e is IOException or AuthenticationException) { Console.Error.WriteLine("Synthetic TLS connection ended: " + e.GetType().Name); }
        }
    }
    public async ValueTask DisposeAsync() { stopping.Cancel(); listener.Stop(); await serving; stopping.Dispose(); }
}
namespace SchoolManagement.Mobile
{
    internal static class SchoolStorage { internal static string AppDataDirectory { get; } = Path.Combine(Path.GetTempPath(),"SchoolRoutes442-"+Guid.NewGuid().ToString("N")); }
    internal static class HybridLanDiscovery437
    {
        internal static int Calls; internal static IReadOnlyList<Uri> Candidates = Array.Empty<Uri>();
        internal static Task<IReadOnlyList<Uri>> FindAsync(HybridProfile435 p, CancellationToken ct)
        { ct.ThrowIfCancellationRequested(); Calls++; return Task.FromResult(Candidates); }
    }
}
