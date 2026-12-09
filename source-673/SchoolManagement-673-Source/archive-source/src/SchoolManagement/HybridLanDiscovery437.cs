using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Net;
using System.Net.NetworkInformation;
using System.Net.Sockets;
using System.Security.Cryptography;
using System.Text.Json;
using System.Threading;
using System.Threading.Tasks;

namespace SchoolManagement.Mobile;

// UDP discovery supplies addresses only. The original paired TLS certificate,
// school and authority MUST be checked by HybridHttpTransport435 before POST.
internal static class HybridLanDiscovery437
{
    internal const int Port = 47435;
    internal static Uri? Candidate(ReadOnlySpan<byte> packet, IPAddress sender, IPAddress local, IPAddress mask, string nonce, HybridProfile435 profile)
    {
        if (packet.Length > 1024 || !HybridProfile435.PrivateV4(sender.ToString())) return null;
        var a = sender.GetAddressBytes(); var b = local.GetAddressBytes(); var m = mask.GetAddressBytes();
        if (a.Length != 4 || b.Length != 4 || m.Length != 4 || !m.Any(x => x != 0) || Enumerable.Range(0, 4).Any(i => (a[i] & m[i]) != (b[i] & m[i]))) return null;
        try
        {
            using var doc = JsonDocument.Parse(packet.ToArray()); var d = doc.RootElement;
            if (d.ValueKind != JsonValueKind.Object) return null;
            string Text(string name) => d.TryGetProperty(name, out var value) && value.ValueKind == JsonValueKind.String ? value.GetString() ?? "" : "";
            if (Text("protocol") != "school-lan437" || Text("nonce") != nonce || Text("schoolId") != profile.SchoolId || Text("authorityId") != profile.AuthorityId ||
                !d.TryGetProperty("port", out var port) || !port.TryGetInt32(out var number) || number is < 1024 or > 65535) return null;
            return new Uri($"https://{sender}:{number}/api/sync");
        }
        catch (JsonException) { return null; } // Untrusted hints are not application data.
    }
    internal static async Task<IReadOnlyList<Uri>> FindAsync(HybridProfile435 profile, CancellationToken ct)
    {
        ct.ThrowIfCancellationRequested();
        var nonce = Convert.ToHexString(RandomNumberGenerator.GetBytes(16)).ToLowerInvariant();
        var query = JsonSerializer.SerializeToUtf8Bytes(new { protocol = "school-lan437", nonce, schoolId = profile.SchoolId, authorityId = profile.AuthorityId });
        var interfaces = new List<(IPAddress Address, IPAddress Mask)>();
        try
        {
            foreach (var nic in NetworkInterface.GetAllNetworkInterfaces().Where(n => n.OperationalStatus == OperationalStatus.Up))
                foreach (var unicast in nic.GetIPProperties().UnicastAddresses)
                    if (unicast.Address.AddressFamily == AddressFamily.InterNetwork && HybridProfile435.PrivateV4(unicast.Address.ToString()) && unicast.IPv4Mask is { } mask && interfaces.Count < 8 && !interfaces.Any(x => x.Address.Equals(unicast.Address)))
                        interfaces.Add((unicast.Address, mask));
        }
        catch (Exception error) when (error is NetworkInformationException or PlatformNotSupportedException)
        { System.Diagnostics.Trace.WriteLine("School LAN discovery unavailable: " + error.GetType().Name); return Array.Empty<Uri>(); }
        using var deadline = CancellationTokenSource.CreateLinkedTokenSource(ct);
        deadline.CancelAfter(900);
        async Task<List<Uri>> OnInterface(IPAddress address, IPAddress mask)
        {
            var found = new List<Uri>();
            using var socket = new Socket(AddressFamily.InterNetwork, SocketType.Dgram, ProtocolType.Udp) { EnableBroadcast = true };
            try
            {
                socket.Bind(new IPEndPoint(address, 0));
#if ANDROID
                SchoolLanSocket435.BindWifi(socket, address);
#endif
                var a = address.GetAddressBytes(); var m = mask.GetAddressBytes();
                if (!m.Any(x => x != 0)) return found;
                var broadcast = new IPAddress(Enumerable.Range(0, 4).Select(i => (byte)(a[i] | ~m[i])).ToArray());
                await socket.SendToAsync(query, SocketFlags.None, new IPEndPoint(broadcast, Port), deadline.Token).ConfigureAwait(false);
                var buffer = new byte[1025];
                for (var packets = 0; packets < 16 && found.Count < 4; packets++)
                {
                    var received = await socket.ReceiveFromAsync(buffer, SocketFlags.None, new IPEndPoint(IPAddress.Any, 0), deadline.Token).ConfigureAwait(false);
                    if (received.RemoteEndPoint is IPEndPoint remote && remote.Port == Port && Candidate(buffer.AsSpan(0, received.ReceivedBytes), remote.Address, address, mask, nonce, profile) is { } candidate)
                        found.Add(candidate);
                }
            }
            catch (OperationCanceledException) when (!ct.IsCancellationRequested) { /* Bounded discovery window completed. */ }
            catch (Exception error) when (!ct.IsCancellationRequested && (error is SocketException or IOException))
            { System.Diagnostics.Trace.WriteLine("School LAN discovery interface unavailable: " + error.GetType().Name); }
            return found;
        }
        var result = await Task.WhenAll(interfaces.Select(x => OnInterface(x.Address, x.Mask))).ConfigureAwait(false);
        ct.ThrowIfCancellationRequested();
        return result.SelectMany(x => x).Distinct().Take(4).ToArray();
    }
}
