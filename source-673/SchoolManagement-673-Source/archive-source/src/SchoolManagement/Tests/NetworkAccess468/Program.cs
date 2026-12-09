using System.Collections;
using System.Net;
using System.Reflection;
using System.Security.Authentication;
using System.Text;
using System.Text.Json;
using SchoolManagement.Mobile;

if (args.Length != 2) throw new ArgumentException("synthetic-fixtures result-path");
using var input = JsonDocument.Parse(File.ReadAllText(args[0]));
var fixtures = input.RootElement.GetProperty("fixtures").EnumerateArray().ToDictionary(
    x => x.GetProperty("profile").GetProperty("schoolId").GetString()!, x => x.Clone());
HybridProfile435 Profile(string name) => HybridProfile435.Parse(fixtures["SCH-" + name].GetProperty("profile").GetRawText());
var results = new List<object>(); var failed = 0;
var directory = new Directory468(fixtures);
var dc = (HttpClient)typeof(SchoolDirectory449).GetField("Client", BindingFlags.NonPublic | BindingFlags.Static)!.GetValue(null)!;
typeof(HttpMessageInvoker).GetField("_handler", BindingFlags.NonPublic | BindingFlags.Instance)!.SetValue(dc, directory);
void Check(bool yes, string reason) { if (!yes) throw new Exception(reason); }
async Task Case(string name, Func<Task> action)
{
    try { Reset(); await action(); results.Add(new { name, ok = true }); Console.WriteLine("PASS " + name); }
    catch (Exception e) { failed++; results.Add(new { name, ok = false, error = e.ToString() }); Console.WriteLine("FAIL " + name + ": " + e.Message); }
}
void Clear(Type type, string field)
{
    var value = type.GetField(field, BindingFlags.NonPublic | BindingFlags.Static)!.GetValue(null)!;
    value.GetType().GetMethod("Clear")!.Invoke(value, null);
}
void Reset()
{
    Clear(typeof(HybridHttpTransport435), "Pool"); Clear(typeof(SchoolDirectory449), "Cache"); Clear(typeof(SchoolRouteRefresh450), "Cache");
    if (Directory.Exists(SchoolStorage.AppDataDirectory))
    {
        var qaRoot = Path.GetFullPath(SchoolStorage.AppDataDirectory);
        Check(qaRoot.StartsWith(Path.GetFullPath(AppContext.BaseDirectory), StringComparison.OrdinalIgnoreCase) && Path.GetFileName(qaRoot).StartsWith("SyntheticSchoolState449-"), "QA storage scope");
        foreach (var file in Directory.GetFiles(qaRoot, "*", SearchOption.AllDirectories)) File.Delete(file);
    }
    PackagedSchoolConnection435.Profiles.Clear(); HybridLanDiscovery437.Candidates = Array.Empty<Uri>();
    directory.Mode = "good"; directory.Calls = 0; directory.SecretSeen = false;
}
object Pair(HybridProfile435 p) => typeof(HybridHttpTransport435).GetMethod("Get", BindingFlags.NonPublic | BindingFlags.Static)!.Invoke(null, new object[] { p })!;
void Set(HybridProfile435 p, string field, HttpMessageHandler handler)
{
    var pair = Pair(p); pair.GetType().GetField(field, BindingFlags.NonPublic | BindingFlags.Instance)!.SetValue(pair, new HttpClient(handler));
}
(Primary468 local, Primary468 remote, Primary468 cloud) Routes(HybridProfile435 p, bool lan = false, bool vpn = true, bool relay = true)
{
    var local = new Primary468(p, "local") { Unavailable = !lan };
    var remote = new Primary468(p, "local") { Unavailable = !vpn };
    var cloud = new Primary468(p, "relay") { Unavailable = !relay };
    Set(p, "Local", local); if (p.PrivateEndpoint != null) Set(p, "Private", remote); Set(p, "Cloud", cloud);
    return (local, remote, cloud);
}
object State(HybridProfile435 p, bool bound = false) => new { school = bound ? p.SchoolId : "", endpoint = bound ? p.LocalEndpoint : "", logged = false, manager = false, pending = bound, linked = bound, locked = bound, records = false, demo = false, actorKey = "" };
bool Ok(JsonElement result) => result.TryGetProperty("ok", out var x) && x.ValueKind == JsonValueKind.True;
async Task<JsonElement> Login(HybridProfile435 p, MainPage? page = null) => await (page ?? new MainPage()).Invoke(new { action = "login-profile", schoolId = p.SchoolId }, State(p));
void Connected(JsonElement result, string route) => Check(Ok(result) && result.GetProperty("route").GetString() == route, "Expected " + route + ": " + result);
void PublicOnly(params Primary468[] peers) => Check(!directory.SecretSeen && peers.All(x => x.Posts == 0), "No credentials or business POST before primary verification");
StringContent Body(HybridProfile435 p) => new(JsonSerializer.Serialize(new { action = "sync_push", schoolId = p.SchoolId, username = "synthetic-468", password = "synthetic-never-directory", operations = new[] { new { id = "OP-SYNTHETIC468" } } }), Encoding.UTF8, "application/json");

await Case("signed directory: first Store login over Internet relay", async () => {
    var p = Profile("RELAYAAA"); var r = Routes(p); var result = await Login(p);
    Connected(result, "relay"); Check(HybridProfileStore435.Read(p.SchoolId) == p && r.cloud.Gets == 1, "Signed route must persist after verified relay"); PublicOnly(r.local, r.remote, r.cloud);
});
await Case("signed directory: first Store login via VPN on mobile Internet", async () => {
    var p = Profile("VPNAAAAA"); var r = Routes(p); Connected(await Login(p), "private");
    Check(r.remote.Gets == 1 && SchoolApprovedAlias459.Matches(p), "VPN identity and approved alias"); PublicOnly(r.local, r.remote, r.cloud);
});
await Case("signed directory: LAN school works without remote route", async () => {
    var p = Profile("LANAAAAA"); var r = Routes(p, lan: true); Connected(await Login(p), "local"); Check(r.cloud.Gets == 0, "LAN must work without cloud"); PublicOnly(r.local, r.remote, r.cloud);
});
await Case("signed relay remains usable when configured VPN is offline", async () => {
    var p = Profile("BOTHAAAA"); var r = Routes(p, vpn: false); Connected(await Login(p), "relay"); Check(r.remote.Gets == 1 && r.cloud.Gets == 1, "VPN then trusted relay"); PublicOnly(r.local, r.remote, r.cloud);
});
await Case("LAN wins when LAN and VPN and relay are available", async () => {
    var p = Profile("BOTHAAAA"); var r = Routes(p, lan: true); Connected(await Login(p), "local"); Check(r.remote.Gets == 0 && r.cloud.Gets == 0, "Local-first routing");
});
await Case("signed VPN alias remains compatible with older primary identity responses", async () => {
    var p = Profile("VPNAAAAA"); var r = Routes(p); r.remote.OmitAlias = true;
    Connected(await Login(p), "private"); Check(SchoolApprovedAlias459.Matches(p), "Same pinned primary proves publisher-signed first alias"); PublicOnly(r.local, r.remote, r.cloud);
});
await Case("signed LAN profile with VPN alias accepts older primary identity responses", async () => {
    var p = Profile("BOTHAAAA"); var r = Routes(p, lan: true); r.local.OmitAlias = true;
    Connected(await Login(p), "local"); Check(SchoolApprovedAlias459.Matches(p), "Existing first-alias compatibility must survive relay fix"); PublicOnly(r.local, r.remote, r.cloud);
});
await Case("changed hotspot LAN address is a verified physical hint only", async () => {
    var p = Profile("HINTAAAA"); var r = Routes(p); var candidate = new Uri("https://192.168.88.20:7443/api/sync");
    HybridLanDiscovery437.Candidates = new[] { candidate }; var pair = Pair(p);
    var discovered = pair.GetType().GetField("Discovered", BindingFlags.NonPublic | BindingFlags.Instance)!.GetValue(pair)!;
    discovered.GetType().GetMethod("TryAdd")!.Invoke(discovered, new object[] { candidate.AbsoluteUri, new HttpClient(new Primary468(p, "local")) });
    Connected(await Login(p), "local"); Check(HybridProfileStore435.Read(p.SchoolId)?.LocalEndpoint == p.LocalEndpoint, "Outbox logical origin must remain stable"); PublicOnly(r.local, r.remote, r.cloud);
});
foreach (var mode in new[] { "expired", "tampered", "wrongSchool", "profileMismatch" })
await Case("signed directory rejects " + mode + " before primary contact", async () => {
    var p = Profile("RELAYAAA"); var r = Routes(p); directory.Mode = mode;
    Check(!Ok(await Login(p)) && HybridProfileStore435.Read(p.SchoolId) == null && r.local.Gets + r.cloud.Gets == 0, "Invalid public trust must fail closed"); PublicOnly(r.local, r.remote, r.cloud);
});
foreach (var mode in new[] { "wrongAuthority", "backendOffline", "replica" })
await Case("relay rejects " + mode + " without saving connection or sending credentials", async () => {
    var p = Profile("RELAYAAA"); var r = Routes(p); r.cloud.Mode = mode;
    Check(!Ok(await Login(p)) && r.cloud.Gets == 1 && HybridProfileStore435.Read(p.SchoolId) == null, "Actual relay identity must be checked"); PublicOnly(r.local, r.remote, r.cloud);
});
await Case("unsigned manual login card cannot authorize relay as first trust", async () => {
    var p = Profile("RELAYAAA"); var r = Routes(p);
    var card = "SCH1." + Convert.ToBase64String(JsonSerializer.SerializeToUtf8Bytes(new { v = 1, s = p.SchoolId, e = p.LocalEndpoint, h = p })).TrimEnd('=').Replace('+', '-').Replace('/', '_');
    var result = await new MainPage().Invoke(new { action = "login-card", card }, State(p));
    Check(!Ok(result) && r.cloud.Gets == 0 && HybridProfileStore435.Read(p.SchoolId) == null && directory.Calls == 0, "Unsigned manual trust restriction preserved"); PublicOnly(r.local, r.remote, r.cloud);
});
await Case("two schools keep distinct identities and saved profiles", async () => {
    var a = Profile("RELAYAAA"); var b = Profile("VPNAAAAA"); var ar = Routes(a); var br = Routes(b);
    Connected(await Login(a), "relay"); Connected(await Login(b), "private");
    Check(HybridProfileStore435.Read(a.SchoolId) == a && HybridProfileStore435.Read(b.SchoolId) == b && directory.Calls == 2, "No selected-school hardcoding or cross-school storage"); PublicOnly(ar.cloud, br.remote);
});
await Case("locked school with pending work refuses a different school", async () => {
    var a = Profile("RELAYAAA"); var b = Profile("VPNAAAAA"); var r = Routes(b);
    var result = await new MainPage().Invoke(new { action = "login-profile", schoolId = b.SchoolId }, State(a, true));
    Check(!Ok(result) && directory.Calls == 0 && r.remote.Gets == 0 && HybridProfileStore435.Read(b.SchoolId) == null, "Pending school binding must remain intact");
});
await Case("workspace changes during verified relay probe prevent durable save", async () => {
    var p = Profile("RELAYAAA"); var r = Routes(p); var page = new MainPage(); r.cloud.OnGet = page.ChangeEpoch;
    var result = await Login(p, page); Check(!Ok(result) && r.cloud.Gets == 1 && HybridProfileStore435.Read(p.SchoolId) == null, "Late verification must not mutate newer workspace"); PublicOnly(r.local, r.remote, r.cloud);
});
await Case("remembered school can reopen offline without directory lookup", async () => {
    var p = Profile("VPNAAAAA"); var r = Routes(p, vpn: false); HybridProfileStore435.Save(p);
    Connected(await Login(p), "remembered"); Check(directory.Calls == 0 && r.local.Gets + r.remote.Gets + r.cloud.Gets == 0, "Offline-first reopening preserved");
});
await Case("network change invalidates remote cache and returns to local school LAN", async () => {
    var p = Profile("VPNAAAAA"); var r = Routes(p); Connected(await Login(p), "private"); r.local.Unavailable = false;
    HybridHttpTransport435.InvalidateRoutes436(); Check(await HybridHttpTransport435.VerifyAsync(p, default) == "local" && r.local.Gets == 2, "LAN recovery after network change");
});
await Case("pinned VPN remains usable when another school's LAN reuses the address", async () => {
    var p = Profile("VPNAAAAA"); var r = Routes(p, lan: true); r.local.Mode = "tlsFailure";
    Connected(await Login(p), "private"); Check(r.cloud.Gets == 0 && r.local.Posts == 0, "Only explicitly pinned VPN may follow a LAN trust failure");
});
await Case("relay does not bypass a local certificate or identity rejection", async () => {
    var p = Profile("RELAYAAA"); var r = Routes(p, lan: true); r.local.Mode = "tlsFailure";
    Check(!Ok(await Login(p)) && r.cloud.Gets == 0 && HybridProfileStore435.Read(p.SchoolId) == null, "LAN TLS trust rejection cannot authorize relay fallback"); PublicOnly(r.local, r.cloud);
});
await Case("signed later VPN route refreshes remembered LAN without changing Outbox origin", async () => {
    var published = Profile("VPNAAAAA"); var original = published with { PrivateEndpoint = null }; var old = Routes(original); var r = Routes(published);
    HybridProfileStore435.Save(original);
    using var body = Body(original); using var response = await SyncHttpTransport.PostAsync(new Uri(original.LocalEndpoint), body, new SyncTlsDiagnostics());
    Check(response.IsSuccessStatusCode && r.remote.Posts == 1 && old.local.Posts == 0 && directory.Calls == 1, "Actual saved-profile transport must learn signed VPN");
    Check(HybridProfileStore435.Read(original.SchoolId) == original && !directory.SecretSeen, "No workspace rewrite or secrets sent to directory");
});
await Case("lost business ACK is propagated without duplicate route replay", async () => {
    var p = Profile("VPNAAAAA"); var r = Routes(p); Connected(await Login(p), "private"); r.remote.FailPost = true;
    using var body = Body(p); var refused = false;
    try { using var response = await SyncHttpTransport.PostAsync(new Uri(p.LocalEndpoint), body, new SyncTlsDiagnostics()); }
    catch (HttpRequestException) { refused = true; }
    Check(refused && r.remote.Posts == 1 && r.local.Posts == 0 && r.cloud.Posts == 0, "Uncertain ACK must remain pending for original idempotent retry");
});
var output = new { ok = failed == 0, checks = results.Count, passed = results.Count - failed, failed, tests = results, source = "actual native MainPage, directory, P256 verifier, route refresh and HTTP pipeline", boundary = "in-memory HTTP/UDP/packaged metadata boundaries; ephemeral test publisher public key; not a real VPN or TLS socket", actualPhysicalPhone = false, productionTouched = false, resultUtc = DateTimeOffset.UtcNow };
File.WriteAllText(args[1], JsonSerializer.Serialize(output, new JsonSerializerOptions { WriteIndented = true }));
Console.WriteLine(JsonSerializer.Serialize(new { output.ok, output.checks, output.passed, output.failed }));
Environment.ExitCode = failed == 0 ? 0 : 1;

internal sealed class Directory468(Dictionary<string, JsonElement> fixtures) : HttpMessageHandler
{
    internal string Mode = "good"; internal int Calls; internal bool SecretSeen;
    protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken ct)
    {
        ct.ThrowIfCancellationRequested(); Calls++;
        if (request.Method != HttpMethod.Post || request.RequestUri?.AbsoluteUri != SchoolDirectory449.ResolveEndpoint) throw new Exception("Unexpected external request");
        using var body = JsonDocument.Parse(await request.Content!.ReadAsStringAsync(ct));
        SecretSeen |= body.RootElement.EnumerateObject().Count() != 1 || !body.RootElement.TryGetProperty("schoolId", out _);
        var school = body.RootElement.GetProperty("schoolId").GetString()!; var item = fixtures[school]; var profile = HybridProfile435.Parse(item.GetProperty("profile").GetRawText());
        var proof = item.GetProperty(Mode == "expired" ? "expired" : "attestation").GetString()!;
        if (Mode == "tampered") { var parts = proof.Split('.'); parts[2] = (parts[2][0] == 'A' ? "B" : "A") + parts[2][1..]; proof = string.Join('.', parts); }
        if (Mode == "profileMismatch") profile = profile with { CertificateSha256 = new string('b', 64) };
        return new(HttpStatusCode.OK) { Content = new StringContent(JsonSerializer.Serialize(new { ok = true, protocol = 1, schoolId = Mode == "wrongSchool" ? "SCH-OTHERAAA" : school, revision = 1, profile, attestation = proof }), Encoding.UTF8, "application/json") };
    }
}
internal sealed class Primary468(HybridProfile435 profile, string role) : HttpMessageHandler
{
    internal bool Unavailable, FailPost, OmitAlias; internal int Gets, Posts; internal string Mode = "good"; internal Action? OnGet;
    protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken ct)
    {
        ct.ThrowIfCancellationRequested();
        if (request.Method == HttpMethod.Get)
        {
            Gets++; OnGet?.Invoke(); if (Mode == "tlsFailure") throw new HttpRequestException("Synthetic pinned TLS rejected", new AuthenticationException("Synthetic wrong certificate"));
            if (Unavailable) throw new HttpRequestException("Synthetic offline route");
            return Task.FromResult(new HttpResponseMessage(HttpStatusCode.OK) { Content = new StringContent(JsonSerializer.Serialize(new { ok = true, hybridProtocol = 435, schoolId = profile.SchoolId, authorityId = Mode == "wrongAuthority" ? "LAN435-" + new string('f', 32) : profile.AuthorityId, role, backendReady = Mode != "backendOffline", cloudReplicaReady = Mode == "replica", cloudEndpoint = profile.CloudEndpoint, privateEndpoint = OmitAlias ? "" : profile.PrivateEndpoint ?? "" }), Encoding.UTF8, "application/json") });
        }
        Posts++; if (FailPost) throw new HttpRequestException("Synthetic original business ACK lost");
        var response = new HttpResponseMessage(HttpStatusCode.OK) { Content = new StringContent(JsonSerializer.Serialize(new { ok = true, schoolId = profile.SchoolId, accepted = true }), Encoding.UTF8, "application/json") };
        response.Headers.TryAddWithoutValidation("X-School-Authority435", profile.AuthorityId); return Task.FromResult(response);
    }
}
