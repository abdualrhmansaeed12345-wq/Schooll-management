using System;
using System.Net;
using System.Net.Http;
using System.Net.Security;
using System.Threading;
using System.Threading.Tasks;
namespace SchoolManagement.Mobile;
// Reuse verified connections across chunks. Credentials stay on the individual request.
internal static class SyncHttpTransport
{
    internal static readonly HttpRequestOptionsKey<SyncTlsDiagnostics> DiagnosticKey = new("School.SyncTlsDiagnostics");
    private static readonly HttpClient Client = CreateClient();
    private static readonly HttpClient HealthClient = CreateClient();
    private static HttpClient CreateClient()
    {
        var handler = CreateHandler();
        // Finish below the 90-second reliable-sync watchdog and the 100-second
        // WebView bridge watchdog, so callers receive a structured native result.
        var client = new HttpClient(handler) { Timeout = TimeSpan.FromSeconds(85) };
        client.DefaultRequestHeaders.ExpectContinue = false;
        client.DefaultRequestHeaders.TryAddWithoutValidation("User-Agent", "SchoolManagement/13.10.128");
        client.DefaultRequestHeaders.TryAddWithoutValidation("Accept", "application/json,text/plain,*/*");
        return client;
    }
    // Internal factory lets QA exercise this exact handler with an isolated
    // loopback proxy; production never overrides the user's system proxy.
    internal static SocketsHttpHandler CreateHandler() =>
        new SocketsHttpHandler
        {
            AllowAutoRedirect = false,
            UseCookies = false,
            ConnectTimeout = TimeSpan.FromSeconds(8),
            PooledConnectionLifetime = TimeSpan.FromMinutes(5),
            ConnectCallback = SyncEndpointConnector.ConnectAsync,
            MaxConnectionsPerServer = 4,
            AutomaticDecompression = DecompressionMethods.GZip | DecompressionMethods.Deflate,
            SslOptions = new SslClientAuthenticationOptions
            {
                RemoteCertificateValidationCallback = (_, _, _, errors) => errors == SslPolicyErrors.None
            }
        };
    public static Task<HttpResponseMessage> HealthAsync(Uri endpoint,HttpContent content,SyncTlsDiagnostics diagnostics,CancellationToken token) => SendAsync(HealthClient,endpoint,content,diagnostics,token);
    public static Task<HttpResponseMessage> PostAsync(Uri endpoint,HttpContent content,SyncTlsDiagnostics diagnostics,CancellationToken token=default) => SendAsync(Client,endpoint,content,diagnostics,token);
    private static async Task<HttpResponseMessage> SendAsync(HttpClient client, Uri endpoint, HttpContent content, SyncTlsDiagnostics diagnostics, CancellationToken cancellationToken = default)
    {
        if(endpoint.Scheme != Uri.UriSchemeHttps)throw new InvalidOperationException("خدمة المزامنة تتطلب HTTPS صالحاً.");
#if DESKTOP_QA
        if (SchoolQaHttpRelay326.IsCandidate(endpoint))
            return await SchoolQaHttpRelay326.SendAsync(endpoint, content, cancellationToken).ConfigureAwait(false);
#endif
        var localProfile435 = HybridProfileStore435.Find(endpoint);
        if (localProfile435 != null)
            // Cached offline login can bypass the login-profile bridge. Apply the
            // same additive, exact-anchor package routes to this request as well.
            return await SchoolRouteRefresh450.SendAsync(PackagedSchoolConnection435.RefreshRoutes(localProfile435), content, cancellationToken).ConfigureAwait(false);
        using var request = new HttpRequestMessage(HttpMethod.Post, endpoint) { Content = content };
        request.Options.Set(DiagnosticKey, diagnostics);
        return await client.SendAsync(request, HttpCompletionOption.ResponseHeadersRead, cancellationToken).ConfigureAwait(false);
    }
}
