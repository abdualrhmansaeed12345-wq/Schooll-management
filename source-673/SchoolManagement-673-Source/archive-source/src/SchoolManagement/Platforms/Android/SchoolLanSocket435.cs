#if ANDROID
using System;
using System.IO;
using System.Linq;
using System.Net;
using System.Net.Sockets;
using System.Runtime.InteropServices;
using System.Threading;
using System.Threading.Tasks;
using Android.Content;
using Android.Net;

namespace SchoolManagement.Mobile;

// Select only the Wi-Fi route for the explicitly paired local IPv4. Do not bind
// the entire process (that would also send VPS traffic into an offline Wi-Fi).
internal static class SchoolLanSocket435
{
    // MAUI's default-network event can remain unchanged while a school Wi-Fi
    // without Internet disappears/returns and mobile data stays the default.
    // Observe Wi-Fi itself; never request another network or bind the process.
    internal static IDisposable ObserveWifi(Action changed)
    {
        var manager = Android.App.Application.Context.GetSystemService(Context.ConnectivityService) as ConnectivityManager
            ?? throw new IOException("خدمة مراقبة الشبكة المحلية غير متاحة.");
        return new WifiObservation(manager, changed);
    }
    private sealed class WifiObservation : IDisposable
    {
        private readonly ConnectivityManager _manager;
        private readonly WifiCallback _callback;
        private int _disposed;
        internal WifiObservation(ConnectivityManager manager, Action changed)
        {
            _manager = manager; _callback = new WifiCallback(changed);
            using var builder = new NetworkRequest.Builder();
            builder.AddTransportType(TransportType.Wifi);
            using var request = builder.Build() ?? throw new IOException("تعذر إعداد مراقبة شبكة Wi-Fi المحلية.");
            // No Internet/Validated capability: local school Wi-Fi is enough.
            try { _manager.RegisterNetworkCallback(request, _callback); }
            catch { _callback.Detach(); _callback.Dispose(); throw; }
        }
        public void Dispose()
        {
            if (Interlocked.Exchange(ref _disposed, 1) != 0) return;
            _callback.Detach();
            try { _manager.UnregisterNetworkCallback(_callback); }
            catch (Java.Lang.IllegalArgumentException error)
            { System.Diagnostics.Trace.WriteLine("School Wi-Fi observer already released: " + error.GetType().Name); }
            finally { _callback.Dispose(); }
        }
    }
    private sealed class WifiCallback : ConnectivityManager.NetworkCallback
    {
        private Action? _changed;
        internal WifiCallback(Action changed) { _changed = changed; }
        internal void Detach() => Interlocked.Exchange(ref _changed, null);
        public override void OnAvailable(Network network) => Volatile.Read(ref _changed)?.Invoke();
        public override void OnLost(Network network) => Volatile.Read(ref _changed)?.Invoke();
        public override void OnLinkPropertiesChanged(Network network, LinkProperties properties) => Volatile.Read(ref _changed)?.Invoke();
    }
    [DllImport("libandroid.so", SetLastError = true)]
    private static extern int android_setsocknetwork(ulong network, int fd);
    private static bool Contains(string address, int prefix, IPAddress target)
    {
        if (!IPAddress.TryParse(address, out var ip) || ip.AddressFamily != AddressFamily.InterNetwork || prefix is < 1 or > 32) return false;
        var a = ip.GetAddressBytes(); var b = target.GetAddressBytes();
        for (var i = 0; i < prefix; i++) if (((a[i / 8] ^ b[i / 8]) & (1 << (7 - i % 8))) != 0) return false;
        return true;
    }
    internal static void BindWifi(Socket socket, IPAddress address)
    {
        var cm = Android.App.Application.Context.GetSystemService(Context.ConnectivityService) as ConnectivityManager
            ?? throw new IOException("خدمة الشبكة المحلية غير متاحة.");
        var matching = cm.GetAllNetworks().Where(n =>
        {
            var capabilities = cm.GetNetworkCapabilities(n); var link = cm.GetLinkProperties(n);
            return capabilities?.HasTransport(TransportType.Wifi) == true && link?.LinkAddresses?.Any(a =>
                Contains(a.Address?.HostAddress ?? "", a.PrefixLength, address)) == true;
        }).ToArray();
        if (matching.Length != 1) throw new IOException("اتصل بشبكة كمبيوتر المدرسة، وتحقق من عنوانها المحلي. لم تُرسل بيانات إلى شبكة بديلة.");
            bool held = false;
            try
            {
                socket.SafeHandle.DangerousAddRef(ref held);
                if (android_setsocknetwork(unchecked((ulong)matching[0].NetworkHandle), socket.SafeHandle.DangerousGetHandle().ToInt32()) != 0)
                    throw new IOException("تعذر ربط اتصال المزامنة بشبكة Wi-Fi المحلية: " + Marshal.GetLastWin32Error());
            }
            finally { if (held) socket.SafeHandle.DangerousRelease(); }
    }
    internal static async ValueTask<Stream> ConnectAsync(IPAddress address, int port, CancellationToken ct)
    {
        var socket = new Socket(AddressFamily.InterNetwork, System.Net.Sockets.SocketType.Stream, ProtocolType.Tcp) { NoDelay = true };
        try
        {
            BindWifi(socket, address);
            await socket.ConnectAsync(new IPEndPoint(address, port), ct).ConfigureAwait(false);
            return new NetworkStream(socket, ownsSocket: true);
        }
        catch { socket.Dispose(); throw; }
    }
}
#endif
