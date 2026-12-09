using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Net;
using System.Net.Http;
using System.Net.Security;
using System.Net.Sockets;
using System.Security.Authentication;
using System.Security.Cryptography.X509Certificates;
using System.Threading;
using System.Threading.Tasks;
namespace SchoolManagement.Mobile;

// User-authorized scope: SyncHttpTransport only. Race TCP connections before
// sending HTTP/data. No pinned IP, changed host/proxy, TLS bypass or POST replay.
internal static class SyncEndpointConnector
{
    internal static async ValueTask<Stream> ConnectAsync(SocketsHttpConnectionContext context, CancellationToken token)
    {
        var endpoint = context.DnsEndPoint;
        var addresses = await Dns.GetHostAddressesAsync(endpoint.Host, token).ConfigureAwait(false);
        var stream = await ConnectResolvedAsync(addresses, endpoint.Port, token).ConfigureAwait(false);
        var request = context.InitialRequestMessage;
        var uri = request.RequestUri;
        // The system proxy receives its standard CONNECT sequence and TLS.
        if (uri == null || uri.Scheme != Uri.UriSchemeHttps || endpoint.Port != uri.Port
            || !endpoint.Host.Equals(uri.IdnHost, StringComparison.OrdinalIgnoreCase)) return stream;
        var ssl = new SslStream(stream, false, (_, certificate, chain, errors) =>
            request.Options.TryGetValue(SyncHttpTransport.DiagnosticKey, out var diagnostic)
                ? diagnostic.Validate(request, certificate as X509Certificate2, chain, errors)
                : errors == SslPolicyErrors.None);
        try
        {
            // .NET 7+ accepts authenticated SslStream from ConnectCallback.
            // Preserve the URL hostname as both SNI and certificate name.
            await ssl.AuthenticateAsClientAsync(new SslClientAuthenticationOptions
            {
                TargetHost = uri.IdnHost, EnabledSslProtocols = SslProtocols.None,
                ApplicationProtocols = new List<SslApplicationProtocol> { SslApplicationProtocol.Http11 }
            }, token).ConfigureAwait(false);
            return ssl;
        }
        catch { ssl.Dispose(); throw; }
    }

    internal static async Task<Stream> ConnectResolvedAsync(IPAddress[] addresses, int port, CancellationToken token,
        Func<IPAddress, int, CancellationToken, Task<Stream>>? connect = null, int staggerMs = 200)
    {
        var candidates = addresses.Distinct().Take(8).ToArray();
        if (candidates.Length == 0) throw new SocketException((int)SocketError.HostNotFound);
        using var race = CancellationTokenSource.CreateLinkedTokenSource(token);
        var tasks = candidates.Select((address, index) => Attempt(address, index)).ToList();
        Stream? winner = null;
        Exception? failure = null;
        try
        {
            while (tasks.Count > 0)
            {
                var done = await Task.WhenAny(tasks).ConfigureAwait(false);
                tasks.Remove(done);
                try { winner = await done.ConfigureAwait(false); break; }
                catch (Exception error) { failure = error; token.ThrowIfCancellationRequested(); }
            }
        }
        finally
        {
            race.Cancel();
            foreach (var task in tasks)
                try { (await task.ConfigureAwait(false)).Dispose(); } catch { }
        }
        if (token.IsCancellationRequested) { winner?.Dispose(); token.ThrowIfCancellationRequested(); }
        return winner ?? throw new HttpRequestException("نجح حل اسم DNS، لكن تعذر اتصال TCP بخدمة المدرسة. تحقق من الشبكة أو VPN/الوكيل ثم أعد المحاولة؛ لم تُرسل العملية بعد.", failure);

        async Task<Stream> Attempt(IPAddress address, int index)
        {
            await Task.Delay(index * staggerMs, race.Token).ConfigureAwait(false);
            using var attempt = CancellationTokenSource.CreateLinkedTokenSource(race.Token);
            // Mobile/carrier TCP can need one retransmission. Keep each attempt
            // below the outer 8-second connection deadline, race before HTTP only.
            attempt.CancelAfter(TimeSpan.FromSeconds(6));
            return await (connect ?? ConnectSocket)(address, port, attempt.Token).ConfigureAwait(false);
        }
    }

    private static async Task<Stream> ConnectSocket(IPAddress address, int port, CancellationToken token)
    {
        var socket = new Socket(address.AddressFamily, SocketType.Stream, ProtocolType.Tcp) { NoDelay = true };
        try
        {
            await socket.ConnectAsync(new IPEndPoint(address, port), token).ConfigureAwait(false);
            return new NetworkStream(socket, ownsSocket: true);
        }
        catch { socket.Dispose(); throw; }
    }
}
