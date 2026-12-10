using System.Net;
using System.Reflection;
using System.Security.Authentication;
using System.Text;
using System.Text.Json;
using SchoolManagement.Mobile;

var checks = new List<string>();
void Check(bool condition, string message) { if (!condition) throw new Exception(message); checks.Add(message); }
HybridProfile435 Profile(bool vpn = false) => new()
{
    SchoolId = "SCH-QAAUTOAA", AuthorityId = "LAN435-" + new string('a', 32),
    LocalEndpoint = "https://192.168.50.1:7443/api/sync",
    PrivateEndpoint = vpn ? "https://100.64.0.2:7443/api/sync" : null,
    CloudEndpoint = "https://relay.example.invalid/hybrid435/SCH-QAAUTOAA/api/sync",
    CertificateSha256 = new string('a', 64)
};
// Replace only the HTTP boundary, while executing the production route resolver,
// identity validation, cancellation, cache and one-send semantics unchanged.
void Install(HybridProfile435 profile, Boundary local, Boundary? vpn, Boundary cloud)
{
    var clients = typeof(HybridHttpTransport435).GetMethod("Get", BindingFlags.Static | BindingFlags.NonPublic)!.Invoke(null, new object[] { profile })!;
    void Put(string field, Boundary handler) => clients.GetType().GetField(field, BindingFlags.Instance | BindingFlags.NonPublic)!.SetValue(clients, new HttpClient(handler));
    Put("Local", local); if (vpn != null) Put("Private", vpn); Put("Cloud", cloud);
    HybridHttpTransport435.InvalidateRoutes436();
}
async Task<bool> Refused(Func<Task> run)
{
    try { await run(); return false; }
    catch (Exception error) when (error is HttpRequestException or AuthenticationException or IOException or OperationCanceledException) { return true; }
}
var profile = Profile();
var local = new Boundary(profile, "local"); var relay = new Boundary(profile, "relay") { Down = true };
Install(profile, local, null, relay);
Check(await HybridHttpTransport435.VerifyPackagedPrimaryAsync(profile, default) == "local" && relay.Requests == 0, "first local login succeeds without contacting a broken Internet relay");
Check(local.Methods.SequenceEqual(new[] { "GET" }), "route preparation sends only a credential-free identity request");

local = new Boundary(profile, "local") { Down = true }; relay = new Boundary(profile, "relay");
Install(profile, local, null, relay);
Check(await HybridHttpTransport435.VerifyPackagedPrimaryAsync(profile, default) == "relay" && relay.Requests == 1, "first remote login can authenticate the relay already authorized by the installed package");
Check(relay.Paths.Single() == "/hybrid435/SCH-QAAUTOAA/identity", "relay proof is scoped to the exact configured school route");
using (var packet = new StringContent(JsonSerializer.Serialize(new { action = "account_login", schoolId = profile.SchoolId, username = "syntheticteacher", password = "Synthetic-Only1" }), Encoding.UTF8, "application/json"))
using (var response = await HybridHttpTransport435.SendAsync(profile, packet, default))
    Check(relay.Posts == 1 && local.Posts == 0 && response.IsSuccessStatusCode, "credentials are posted once only after configured relay identity succeeds");

local = new Boundary(profile, "local") { TrustFailure = true }; relay = new Boundary(profile, "relay");
Install(profile, local, null, relay);
Check(await Refused(async () => { await HybridHttpTransport435.VerifyPackagedPrimaryAsync(profile, default); }) && relay.Requests == 0, "wrong local TLS trust never falls back to another credential destination");
local = new Boundary(profile, "local") { Down = true }; relay = new Boundary(profile, "relay") { WrongAuthority = true };
Install(profile, local, null, relay);
Check(await Refused(async () => { await HybridHttpTransport435.VerifyPackagedPrimaryAsync(profile, default); }) && relay.Posts == 0, "a relay with the wrong school authority is rejected before credentials");
local = new Boundary(profile, "local") { Down = true }; relay = new Boundary(profile, "relay") { WrongSchool = true };
Install(profile, local, null, relay);
Check(await Refused(async () => { await HybridHttpTransport435.VerifyPackagedPrimaryAsync(profile, default); }) && relay.Posts == 0, "a relay with another school code is rejected before credentials");

var privateProfile = Profile(true);
local = new Boundary(privateProfile, "local") { Down = true }; var vpn = new Boundary(privateProfile, "local"); relay = new Boundary(privateProfile, "relay");
Install(privateProfile, local, vpn, relay);
Check(await HybridHttpTransport435.VerifyPackagedPrimaryAsync(privateProfile, default) == "private" && relay.Requests == 0, "first remote login prefers the exact pinned private primary before relay");
local = new Boundary(privateProfile, "local") { Down = true }; vpn = new Boundary(privateProfile, "local") { Down = true }; relay = new Boundary(privateProfile, "relay");
Install(privateProfile, local, vpn, relay);
Check(await HybridHttpTransport435.VerifyPackagedPrimaryAsync(privateProfile, default) == "relay", "unreachable LAN and private paths can select the configured authorized relay before login POST");
relay.DropPost = true;
using (var packet = new StringContent("{\"action\":\"sync_operations\",\"operationId\":\"synthetic-once\"}", Encoding.UTF8, "application/json"))
    Check(await Refused(async () => { using var response = await HybridHttpTransport435.SendAsync(privateProfile, packet, default); }) && relay.Posts == 1 && local.Posts == 0 && vpn.Posts == 0, "a lost response is returned to the Outbox without replaying the business request on another route");
using (var cancelled = new CancellationTokenSource())
{
    cancelled.Cancel(); var count = relay.Requests;
    Check(await Refused(async () => { await HybridHttpTransport435.VerifyPackagedPrimaryAsync(privateProfile, cancelled.Token); }) && relay.Requests == count, "cancelled first-login route work cannot send credentials or cache a new route");
}
Console.WriteLine(JsonSerializer.Serialize(new { checksPassed = checks.Count, checks, productionRouteResolver = true, httpBoundarySimulated = true, actualTlsVerification = false, productionDataTouched = false, physicalPhoneTested = false }));

sealed class Boundary(HybridProfile435 profile, string role) : HttpMessageHandler
{
    internal int Requests, Posts;
    internal bool Down, TrustFailure, WrongAuthority, WrongSchool, DropPost;
    internal readonly List<string> Methods = new(), Paths = new();
    protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
    {
        cancellationToken.ThrowIfCancellationRequested();
        Requests++; Methods.Add(request.Method.Method); Paths.Add(request.RequestUri!.AbsolutePath);
        if (TrustFailure) throw new AuthenticationException("Synthetic trust failure");
        if (Down) throw new HttpRequestException("Synthetic unreachable route");
        var identity = request.Method == HttpMethod.Get;
        if (!identity) { Posts++; if (DropPost) throw new HttpRequestException("Synthetic lost POST response"); }
        var response = new HttpResponseMessage(HttpStatusCode.OK)
        {
            Content = new StringContent(identity ? JsonSerializer.Serialize(new
            {
                ok = true, hybridProtocol = 435, schoolId = WrongSchool ? "SCH-OTHERAA" : profile.SchoolId,
                authorityId = WrongAuthority ? "LAN435-" + new string('b', 32) : profile.AuthorityId,
                role, backendReady = true, cloudReplicaReady = false,
                cloudEndpoint = profile.CloudEndpoint, privateEndpoint = profile.PrivateEndpoint
            }) : "{\"ok\":true}", Encoding.UTF8, "application/json")
        };
        response.Headers.Add("X-School-Authority435", profile.AuthorityId);
        return Task.FromResult(response);
    }
}
namespace SchoolManagement.Mobile
{
    internal static class SchoolStorage { internal static string AppDataDirectory { get; } = Path.Combine(Path.GetTempPath(),"SchoolTransport441-"+Guid.NewGuid().ToString("N")); }
    internal static class HybridLanDiscovery437
    {
        internal static Task<IReadOnlyList<Uri>> FindAsync(HybridProfile435 profile, CancellationToken token)
        { token.ThrowIfCancellationRequested(); return Task.FromResult<IReadOnlyList<Uri>>(Array.Empty<Uri>()); }
    }
}
