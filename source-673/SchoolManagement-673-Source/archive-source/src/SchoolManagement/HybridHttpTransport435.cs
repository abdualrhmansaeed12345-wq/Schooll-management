using System;
using System.Collections.Concurrent;
using System.IO;
using System.Net;
using System.Net.Http;
using System.Net.Security;
using System.Net.Sockets;
using System.Security.Authentication;
using System.Security.Cryptography;
using System.Security.Cryptography.X509Certificates;
using System.Text.Json;
using System.Threading;
using System.Threading.Tasks;
using System.Collections.Generic;
using System.Linq;

namespace SchoolManagement.Mobile;

internal static class HybridHttpTransport435
{
    private sealed class Clients
    {
        internal required HttpClient Local;
        internal required HttpClient Cloud;
        internal HttpClient? Private;
        internal readonly SemaphoreSlim ProbeGate = new(1, 1);
        internal readonly ConcurrentDictionary<string, HttpClient> Discovered = new();
        internal Route? Selected;
        internal long SelectedGeneration = -1;
        internal long LocalVerifiedUntil;
        internal long LocalRetryAfter448;
    }
    private sealed record Route(string Kind, Uri Endpoint, HttpClient Client);
    private static readonly ConcurrentDictionary<string, Clients> Pool = new();
    private static long NetworkGeneration;
    internal static string LastRoute { get; private set; } = "";
    internal static void InvalidateRoutes436()
    {
        Interlocked.Increment(ref NetworkGeneration);
        foreach (var pair in Pool.Values)
        {
            Interlocked.Exchange(ref pair.LocalVerifiedUntil, 0);
            Interlocked.Exchange(ref pair.LocalRetryAfter448, 0);
        }
        LastRoute = ""; // Never dispose in-flight requests or resend writes on a new route.
    }
    private static Clients Get(HybridProfile435 p)
    {
        p.Validate();
        var key = p.SchoolId + "|" + p.AuthorityId + "|" + p.LocalEndpoint + "|" + p.PrivateEndpoint + "|" + p.CloudEndpoint + "|" + p.CertificateSha256;
        if (!Pool.ContainsKey(key) && Pool.Count >= 32) throw new InvalidOperationException("أعد فتح التطبيق لتجديد اتصالات المدارس.");
        return Pool.GetOrAdd(key, _ => new Clients { Local = Make(p, true), Cloud = Make(p, false), Private = string.IsNullOrEmpty(p.PrivateEndpoint) ? null : Make(p, true, new Uri(p.PrivateEndpoint), false) });
    }
    private static HttpClient Make(HybridProfile435 p, bool local, Uri? destination = null, bool wifi = true)
    {
        var h = new SocketsHttpHandler
        {
            AllowAutoRedirect = false, UseCookies = false, UseProxy = !local,
            ConnectTimeout = TimeSpan.FromSeconds(local ? 2 : 8),
            PooledConnectionLifetime = TimeSpan.FromMinutes(2), MaxConnectionsPerServer = 4,
            AutomaticDecompression = DecompressionMethods.GZip | DecompressionMethods.Deflate
        };
        if (local)
        {
            h.ConnectCallback = async (context, ct) =>
            {
                var endpoint = destination ?? new Uri(p.LocalEndpoint);
                var address = IPAddress.Parse(endpoint.Host);
                if (context.DnsEndPoint.Host != address.ToString() || context.DnsEndPoint.Port != endpoint.Port)
                    throw new AuthenticationException("العنوان لا يطابق شهادة المدرسة المقترنة.");
#if ANDROID
                if (wifi) return await SchoolLanSocket435.ConnectAsync(address, context.DnsEndPoint.Port, ct).ConfigureAwait(false);
#endif
                // The OS VPN routes this socket; never bind an overlay address to Wi-Fi.
                var socket = new Socket(AddressFamily.InterNetwork, SocketType.Stream, ProtocolType.Tcp) { NoDelay = true };
                try { await socket.ConnectAsync(address, context.DnsEndPoint.Port, ct).ConfigureAwait(false); return new NetworkStream(socket, true); }
                catch { socket.Dispose(); throw; }
            };
            h.SslOptions.RemoteCertificateValidationCallback = (_, certificate, _, _) =>
            {
                if (certificate is null) return false;
                using var cert = new X509Certificate2(certificate);
                var now = DateTime.UtcNow;
                if (now < cert.NotBefore.ToUniversalTime() || now > cert.NotAfter.ToUniversalTime()) return false;
                var actual = cert.GetCertHash(HashAlgorithmName.SHA256);
                var expected = Convert.FromHexString(p.CertificateSha256);
                // Exact, explicitly paired certificate only; NEVER a global accept-all callback.
                return actual.Length == expected.Length && CryptographicOperations.FixedTimeEquals(actual, expected);
            };
        }
        else h.SslOptions.RemoteCertificateValidationCallback = (_, _, _, errors) => errors == SslPolicyErrors.None;
        return new HttpClient(h) { Timeout = TimeSpan.FromSeconds(82) };
    }
    private static async Task Probe(HybridProfile435 p, Route route, CancellationToken ct, bool firstAliasHint = false, bool exactRoutes492 = false)
    {
        var local = route.Kind != "relay";
        var identity = new Uri(route.Endpoint, local ? "/hybrid435/identity" : "/hybrid435/" + p.SchoolId + "/identity");
        using var deadline = CancellationTokenSource.CreateLinkedTokenSource(ct);
        deadline.CancelAfter(TimeSpan.FromMilliseconds(route.Kind == "local" ? 1800 : 4000));
        using var response = await route.Client.GetAsync(identity, HttpCompletionOption.ResponseHeadersRead, deadline.Token).ConfigureAwait(false);
        if (!response.IsSuccessStatusCode) throw new HttpRequestException("تعذر فحص خدمة المدرسة المقترنة.");
        await using var stream = await response.Content.ReadAsStreamAsync(deadline.Token).ConfigureAwait(false);
        using var memory = new MemoryStream(); var buffer = new byte[4096];
        for (;;) { var n = await stream.ReadAsync(buffer, deadline.Token).ConfigureAwait(false); if (n == 0) break; if (memory.Length + n > 8192) throw new InvalidDataException("رد تعريف الخادم أكبر من الحد."); memory.Write(buffer, 0, n); }
        using var document = JsonDocument.Parse(memory.ToArray()); var d = document.RootElement;
        string Text(string key) => d.TryGetProperty(key, out var x) && x.ValueKind == JsonValueKind.String ? x.GetString() ?? "" : "";
        bool Yes(string key) => d.TryGetProperty(key, out var x) && x.ValueKind == JsonValueKind.True;
        if (exactRoutes492 && (Text("cloudEndpoint") != p.CloudEndpoint || Text("privateEndpoint") != (p.PrivateEndpoint ?? "")))
            throw new AuthenticationException("\u0645\u0633\u0627\u0631\u0627\u062a \u0627\u0644\u062e\u0627\u062f\u0645 \u0644\u0627 \u062a\u0637\u0627\u0628\u0642 \u0625\u062b\u0628\u0627\u062a \u0627\u062a\u0635\u0627\u0644 \u0627\u0644\u0645\u062f\u0631\u0633\u0629 \u0627\u0644\u0645\u0648\u0642\u0651\u0639\u061b \u0644\u0645 \u062a\u064f\u0631\u0633\u0644 \u0628\u064a\u0627\u0646\u0627\u062a \u0627\u0644\u062f\u062e\u0648\u0644.");
        if (!Yes("ok") || !d.TryGetProperty("hybridProtocol", out var version) || !version.TryGetInt32(out var protocol) || protocol != 435 ||
            Text("schoolId") != p.SchoolId || Text("authorityId") != p.AuthorityId || Text("role") != (local ? "local" : "relay") ||
            !d.TryGetProperty("cloudReplicaReady", out var replica) || replica.ValueKind != JsonValueKind.False ||
            p.CloudEndpoint.Length > 0 && Text("cloudEndpoint") != p.CloudEndpoint ||
            !string.IsNullOrEmpty(p.PrivateEndpoint) && Text("privateEndpoint") != p.PrivateEndpoint &&
                !(Text("privateEndpoint").Length == 0 && (firstAliasHint || SchoolApprovedAlias459.Matches(p))))
            throw new AuthenticationException("هوية الخادم لا تطابق المدرسة المقترنة؛ لم تُرسل بيانات الدخول.");
        if (!Yes("backendReady")) throw new HttpRequestException("خدمة الكمبيوتر المحلية غير جاهزة. لم يؤكد الخادم حفظ أي عملية.");
    }
    // Credential-free registration check, only over the already pinned authority.
    internal static async Task<string> CheckSchoolAsync(HybridProfile435 p, CancellationToken ct)
    {
        var json = JsonSerializer.Serialize(new { action = "account_route", schoolId = p.SchoolId });
        using var content = new StringContent(json, System.Text.Encoding.UTF8, "application/json");
        using var response = await SendAsync(p, content, ct).ConfigureAwait(false);
        await using var source = await response.Content.ReadAsStreamAsync(ct).ConfigureAwait(false);
        using var memory = new MemoryStream(); var buffer = new byte[2048];
        for (;;) { var n = await source.ReadAsync(buffer, ct).ConfigureAwait(false); if (n == 0) break; if (memory.Length + n > 16384) throw new InvalidDataException("رد فحص المدرسة أكبر من الحد الآمن."); memory.Write(buffer, 0, n); }
        using var document = JsonDocument.Parse(memory.ToArray()); var value = document.RootElement;
        var code = value.TryGetProperty("code", out var errorCode) ? errorCode.GetString() : "";
        if (code == "SCHOOL_NOT_REGISTERED") throw new HybridConnectionProblem436("SCHOOL_NOT_REGISTERED", "وصلنا إلى خدمة الكمبيوتر، لكن مساحة المدرسة لم تُسجل فيها. أكمل إنشاء المساحة من جهاز المدير؛ لا تنشئ مدرسة ثانية.");
        if (!response.IsSuccessStatusCode || !value.TryGetProperty("ok", out var ok) || ok.ValueKind != JsonValueKind.True ||
            !value.TryGetProperty("schoolId", out var school) || school.GetString() != p.SchoolId)
            throw new HybridConnectionProblem436("HYBRID_SCHOOL_CHECK_FAILED", "الخادم متاح، لكنه لم يؤكد تسجيل المدرسة المطلوبة. راجع رمز المدرسة وإعداد خادمها؛ لم تُرسل كلمة مرور.");
        return LastRoute;
    }
    internal static async Task VerifyLocalAsync(HybridProfile435 p, CancellationToken ct) { await LocalRoute(p.Validate(), Get(p), ct).ConfigureAwait(false); }
    internal static async Task<string> VerifyPackagedPrimaryAsync(HybridProfile435 p, CancellationToken ct)
    {
        // The installed package already authorizes these exact routes and authority.
        // First login can therefore use the same local/private/relay resolver as
        // subsequent requests. Every route is still authenticated before a POST;
        // no discovered relay or user-supplied address can become a trust anchor.
        return await VerifyAsync(p, ct).ConfigureAwait(false);
    }

    internal static async Task<string> VerifyPublishedPrimary468Async(HybridProfile435 p, CancellationToken ct)
    {
        // Only for a profile already authenticated by SchoolDirectory449. Preserve
        // first-alias compatibility with older pinned primaries, just as login-card
        // does, while allowing the publisher-authorized relay on first Store login.
        var route = await ResolveRoute(p, ct, firstAliasHint: true).ConfigureAwait(false);
        LastRoute = route.Kind;
        return route.Kind;
    }

    internal static async Task<string> VerifyLoginCard462Async(HybridProfile435 p, CancellationToken ct)
    {
        // An explicitly supplied school card authorizes its exact routes. This is
        // never used for an unsigned discovery hint. LAN/VPN keep the primary pin;
        // HTTPS keeps WebPKI plus exact school/authority/relay identity checks.
        // Existing resolver rules forbid fallback after a remote trust failure,
        // and business POSTs are still sent once through the original Outbox flow.
        var route = await ResolveRoute(p, ct, firstAliasHint: true).ConfigureAwait(false);
        LastRoute = route.Kind;
        return route.Kind;
    }

    internal static Task VerifyCloudAsync(HybridProfile435 p, CancellationToken ct) => Probe(p.Validate(), new Route("relay", new Uri(p.CloudEndpoint), Get(p).Cloud), ct);
    internal static async Task VerifyFirstCandidate459Async(HybridProfile435 p, Uri endpoint, bool vpn, CancellationToken ct, bool requireCompleteProfile = false)
    {
        p.Validate();
        if (endpoint.Scheme != "https" || endpoint.Port != new Uri(p.LocalEndpoint).Port || endpoint.AbsolutePath != "/api/sync" || endpoint.UserInfo.Length != 0 || endpoint.Query.Length != 0 || endpoint.Fragment.Length != 0 ||
            !(vpn ? HybridProfile435.OverlayV4(endpoint.Host) && endpoint.AbsoluteUri == p.PrivateEndpoint : HybridProfile435.PrivateV4(endpoint.Host))) throw new InvalidDataException("مسار اكتشاف المدرسة غير صالح.");
        // Probe only the exact hinted certificate/school/authority. This method
        // cannot send credentials and does not persist or authorize the hint.
        using var client = Make(p, true, endpoint, !vpn);
        // A delegated first login proves the exact currently signed relay/VPN fields
        // through this pinned direct primary. It cannot fall back to a relay here.
        await Probe(requireCompleteProfile ? p : p with { CloudEndpoint = "" }, new Route(vpn ? "private" : "local", endpoint, client),
            ct, firstAliasHint: !requireCompleteProfile, exactRoutes492: requireCompleteProfile).ConfigureAwait(false);
    }
    internal static void RememberFirstRoute459(HybridProfile435 p, Uri endpoint, bool vpn)
    {
        // Called only AFTER native confirmation and durable profile save.
        var pair = Get(p);
        var client = vpn ? pair.Private ?? throw new InvalidOperationException("مسار VPN غير محفوظ.") : DiscoveredClient(p, pair, endpoint);
        pair.Selected = new Route(vpn ? "private" : "local", endpoint, client);
        pair.SelectedGeneration = Interlocked.Read(ref NetworkGeneration);
        Interlocked.Exchange(ref pair.LocalVerifiedUntil, Environment.TickCount64 + 2000);
        Interlocked.Exchange(ref pair.LocalRetryAfter448, vpn ? Environment.TickCount64 + 60000 : 0);
    }
    private static bool IsTrustFailure(Exception e) => e is AuthenticationException || e.InnerException != null && IsTrustFailure(e.InnerException);
    internal static bool MayRefreshPublishedRoute450(Exception error, CancellationToken cancellation) =>
        !cancellation.IsCancellationRequested && (Unreachable(error, cancellation) || IsTrustFailure(error) ||
            error is HybridConnectionProblem436 { Code: "INTERNET_ROUTE_REQUIRED" });
    private static bool Unreachable(Exception e, CancellationToken ct) => !ct.IsCancellationRequested && !IsTrustFailure(e) && e is not InvalidDataException && (e is HttpRequestException or OperationCanceledException or SocketException or IOException);
    private static HttpClient DiscoveredClient(HybridProfile435 p, Clients pair, Uri candidate)
    {
        // An explicit manager local probe can run beside the normal resolver.
        lock (pair.Discovered)
        {
            if (pair.Discovered.TryGetValue(candidate.AbsoluteUri, out var client)) return client;
            // Retire a cached hint rather than making the fifth Wi-Fi network
            // unusable until restart. Do not dispose it here: an already selected
            // request may still be using that client.
            if (pair.Discovered.Count >= 4)
                foreach (var old in pair.Discovered.Keys)
                    if (old != pair.Selected?.Endpoint.AbsoluteUri && pair.Discovered.TryRemove(old, out _)) break;
            return pair.Discovered.GetOrAdd(candidate.AbsoluteUri, _ => Make(p, true, candidate));
        }
    }
    private static async Task<Route> LocalRoute(HybridProfile435 p, Clients pair, CancellationToken ct, bool firstAliasHint = false)
    {
        var original = new Route("local", new Uri(p.LocalEndpoint), pair.Local);
        if (pair.Selected is { Kind: "local" } remembered && remembered.Endpoint != original.Endpoint &&
            pair.SelectedGeneration == Interlocked.Read(ref NetworkGeneration))
        {
            // Revalidate the discovered primary first on the same network. Probing
            // the obsolete logical address on every cache expiry adds its timeout
            // and another discovery window to each otherwise healthy sync cycle.
            try { await Probe(p, remembered, ct, firstAliasHint).ConfigureAwait(false); return remembered; }
            catch (Exception error) when (!ct.IsCancellationRequested && (Unreachable(error, ct) || IsTrustFailure(error)))
            {
                pair.Discovered.TryRemove(remembered.Endpoint.AbsoluteUri, out _);
                System.Diagnostics.Trace.WriteLine("Remembered school LAN route unavailable: " + error.GetType().Name);
            }
        }
        try { await Probe(p, original, ct, firstAliasHint).ConfigureAwait(false); return original; }
        catch (Exception e) when (Unreachable(e, ct))
        {
            // Discovery is a bounded, credential-free hint. Only the original TLS pin
            // and authority can authorize a candidate; the logical Outbox URL stays fixed.
            foreach (var candidate in await HybridLanDiscovery437.FindAsync(p, ct).ConfigureAwait(false))
            {
                if (candidate == original.Endpoint) continue;
                var route = new Route("local", candidate, DiscoveredClient(p, pair, candidate));
                try { await Probe(p, route, ct, firstAliasHint).ConfigureAwait(false); return route; }
                // An untrusted discovery responder cannot replace the paired server,
                // nor prevent trying the already paired private/relay address.
                catch (Exception candidateError) when (!ct.IsCancellationRequested && (Unreachable(candidateError, ct) || IsTrustFailure(candidateError)))
                { System.Diagnostics.Trace.WriteLine("Unverified school discovery hint discarded: " + candidateError.GetType().Name); }
            }
            throw;
        }
    }
    private static async Task<Route> InternetRoute461(HybridProfile435 p, Clients pair, CancellationToken ct)
    {
        if(p.CloudEndpoint.Length>0)
        {
            var cloud=new Route("relay",new Uri(p.CloudEndpoint),pair.Cloud);
            try { await Probe(p,cloud,ct).ConfigureAwait(false); return cloud; }
            catch(Exception error) when(Unreachable(error,ct)&&pair.Private!=null) { }
        }
        if(pair.Private!=null)
        {
            var remote=new Route("private",new Uri(p.PrivateEndpoint!),pair.Private);
            await Probe(p,remote,ct).ConfigureAwait(false);return remote;
        }
        throw new HybridConnectionProblem436("INTERNET_ROUTE_REQUIRED","قناة الإنترنت لهذه المدرسة غير مجهزة؛ لم يتغير اتصالها الحالي أو بياناتها.");
    }
    internal static async Task<string> VerifyInternet461Async(HybridProfile435 p, CancellationToken ct)
    {
        var pair=Get(p);
        await pair.ProbeGate.WaitAsync(ct).ConfigureAwait(false);
        try
        {
            var generation=Interlocked.Read(ref NetworkGeneration);
            var route=await InternetRoute461(p,pair,ct).ConfigureAwait(false);
            if(generation!=Interlocked.Read(ref NetworkGeneration))throw new IOException("تغيرت الشبكة أثناء فحص قناة الإنترنت.");
            return route.Kind;
        }
        finally{pair.ProbeGate.Release();}
    }
    private static async Task<Route> ResolveRoute(HybridProfile435 p, CancellationToken ct, bool firstAliasHint = false)
    {
        var pair = Get(p);
        await pair.ProbeGate.WaitAsync(ct).ConfigureAwait(false);
        try
        {
            var generation = Interlocked.Read(ref NetworkGeneration);
            var internetOnly461=HybridInternetPolicy461.Enabled(p);
            if (Interlocked.Read(ref pair.LocalVerifiedUntil) > Environment.TickCount64 && pair.SelectedGeneration == generation &&
                pair.Selected is { } saved && (!internetOnly461 || saved.Kind != "local") &&
                (internetOnly461 || saved.Kind == "local" || Interlocked.Read(ref pair.LocalRetryAfter448) > Environment.TickCount64)) return saved;
            Route? route = null;
            var failedRemote = "";
            if (!internetOnly461 && pair.SelectedGeneration == generation &&
                Interlocked.Read(ref pair.LocalRetryAfter448) > Environment.TickCount64 &&
                pair.Selected is { Kind: "private" or "relay" } remembered)
            {
                // Keep the same identity/pin checks every 15 seconds without repeating
                // an unavailable LAN timeout and discovery on each remote refresh.
                try { await Probe(p, remembered, ct, firstAliasHint).ConfigureAwait(false); route = remembered; }
                catch (Exception error) when (Unreachable(error, ct))
                {
                    failedRemote = remembered.Kind;
                    Interlocked.Exchange(ref pair.LocalRetryAfter448, 0);
                }
                catch
                {
                    // A trust failure remains a failure; it never authorizes fallback.
                    Interlocked.Exchange(ref pair.LocalRetryAfter448, 0);
                    throw;
                }
            }
            var localCheck = route is null && !internetOnly461;
            if (route is null)
            {
                try { route = internetOnly461 ? await InternetRoute461(p,pair,ct).ConfigureAwait(false) : await LocalRoute(p, pair, ct, firstAliasHint).ConfigureAwait(false); }
                catch (Exception e) when (!internetOnly461 && !ct.IsCancellationRequested && (Unreachable(e, ct) && (pair.Private != null || p.CloudEndpoint.Length > 0) || IsTrustFailure(e) && pair.Private != null))
                {
                    if (pair.Private != null && failedRemote != "private")
                    {
                        route = new Route("private", new Uri(p.PrivateEndpoint!), pair.Private);
                        try { await Probe(p, route, ct, firstAliasHint).ConfigureAwait(false); }
                        catch (Exception privateError) when (Unreachable(privateError, ct) && Unreachable(e, ct) && p.CloudEndpoint.Length > 0 && failedRemote != "relay")
                        { route = new Route("relay", new Uri(p.CloudEndpoint), pair.Cloud); await Probe(p, route, ct).ConfigureAwait(false); }
                    }
                    else if (Unreachable(e, ct) && p.CloudEndpoint.Length > 0 && failedRemote != "relay")
                    { route = new Route("relay", new Uri(p.CloudEndpoint), pair.Cloud); await Probe(p, route, ct).ConfigureAwait(false); }
                    else throw;
                }
                catch (Exception e) when (!internetOnly461 && Unreachable(e, ct) && pair.Private is null && p.CloudEndpoint.Length == 0)
                {
                    // Keep the existing signed-route refresh eligible. A LAN-only
                    // card cannot reach the computer from an unrelated network.
                    throw new HybridConnectionProblem436("INTERNET_ROUTE_REQUIRED", "تعذر الوصول إلى الشبكة المحلية، وبطاقة المدرسة المحفوظة لا تحتوي عنوان VPN أو قناة إنترنت. داخل المدرسة تحقق من تشغيل الكمبيوتر والخادم. للاتصال من خارجها، أكمل ربط VPN على الكمبيوتر وأعد تصدير بطاقة الاتصال، أو جهّز قناة HTTPS؛ ثم استورد البطاقة المحدثة على الجهاز واتصل بشبكة VPN نفسها عند استخدامها.", e);
                }
            }
            if (generation != Interlocked.Read(ref NetworkGeneration)) throw new IOException("تغيرت الشبكة أثناء فحص المسار؛ لم تُرسل العملية. ستعيد قائمة الانتظار المحاولة.");
            pair.Selected = route;
            pair.SelectedGeneration = generation;
            Interlocked.Exchange(ref pair.LocalVerifiedUntil, Environment.TickCount64 + (route.Kind == "local" ? 3000 : 15000));
            // LAN recovery is retried at most one minute later on this network.
            // Remote-only refreshes do not extend that deadline; network changes clear it.
            if (route.Kind == "local") Interlocked.Exchange(ref pair.LocalRetryAfter448, 0);
            else if (localCheck) Interlocked.Exchange(ref pair.LocalRetryAfter448, Environment.TickCount64 + 60000);
            return route;
        }
        finally { pair.ProbeGate.Release(); }
    }
    internal static async Task<string> VerifyAsync(HybridProfile435 p, CancellationToken ct)
    {
        var route = await ResolveRoute(p, ct).ConfigureAwait(false);
        LastRoute = route.Kind;
        return route.Kind;
    }
    internal static async Task<HttpResponseMessage> SendAsync(HybridProfile435 p, HttpContent content, CancellationToken ct)
    {
        var pair = Get(p);
        var route = await ResolveRoute(p, ct).ConfigureAwait(false);
        using var request = new HttpRequestMessage(HttpMethod.Post, route.Endpoint) { Content = content };
        LastRoute = route.Kind;
        try
        {
            // Once a business request is sent, a failure is returned to the original
            // ACK/outbox engine. Never POST it again on another route here.
            var response = await route.Client.SendAsync(request, HttpCompletionOption.ResponseHeadersRead, ct).ConfigureAwait(false);
            if (!response.Headers.TryGetValues("X-School-Authority435", out var values) || !System.Linq.Enumerable.Contains(values, p.AuthorityId))
            {
                response.Dispose(); throw new AuthenticationException("لم يثبت رد المزامنة سلطة المدرسة؛ النتيجة غير مؤكدة.");
            }
            return response;
        }
        catch { Interlocked.Exchange(ref pair.LocalVerifiedUntil, 0); throw; }
    }
}
