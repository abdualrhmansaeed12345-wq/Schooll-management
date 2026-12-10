using System.Net;

// Deterministic API doubles. Production source is compiled unchanged, and no
// operating-system radio, network, credential store or school data is accessed.
namespace Microsoft.Maui.ApplicationModel
{
    public static class MainThread
    {
        public static bool Invoking;
        public static async Task<T> InvokeOnMainThreadAsync<T>(Func<Task<T>> callback)
        { Invoking = true; try { return await callback(); } finally { Invoking = false; } }
        public static Task InvokeOnMainThreadAsync(Func<Task> callback) => callback();
    }
}
namespace SchoolManagement.Mobile
{
    internal static class HybridHttpTransport435
    {
        public static int Invalidations;
        internal static void InvalidateRoutes436() => Interlocked.Increment(ref Invalidations);
    }
    public sealed partial class MainPage
    {
        internal bool _pageReady = true, _demoWorkspace;
        internal long _workspaceEpoch = 1;
        internal FakeWebView _webView = new();
    }
    internal sealed class FakeWebView
    {
        internal int Calls;
        internal Task<string> EvaluateJavaScriptAsync(string script)
        {
            if (script != "window.SchoolHybrid435?.networkChanged436();'';") throw new Exception("Unexpected JS or operation send");
            Interlocked.Increment(ref Calls); return Task.FromResult("");
        }
    }
#if WINDOWS
    internal static class HybridProfile435 { internal static bool PrivateV4(string address) => IPAddress.TryParse(address, out var ip) && ip.GetAddressBytes()[0] is 10 or 192; }
    internal sealed record SchoolWifiSettings435(string SchoolId, string Ssid, string Password);
    internal static class SchoolWifiSettingsStore435
    {
        private static readonly Dictionary<string,SchoolWifiSettings435> Saved = new();
        internal static Task<SchoolWifiSettings435?> ReadAsync(string school) => Task.FromResult(Saved.GetValueOrDefault(school));
        internal static Task SaveAsync(SchoolWifiSettings435 value) { Validate(value); Saved[value.SchoolId] = value; return Task.CompletedTask; }
        internal static void Validate(SchoolWifiSettings435 value) { if(value.Password.Length < 8) throw new InvalidOperationException("Weak synthetic key"); }
    }
#endif
}
#if WINDOWS
namespace Windows.Security.Credentials { public sealed class PasswordCredential { public string Password { get; set; } = ""; } }
namespace Windows.Devices.WiFiDirect
{
    public enum WiFiDirectAdvertisementPublisherStatus { Created, Started, Stopped, Aborted }
    public enum WiFiDirectAdvertisementListenStateDiscoverability { Normal }
    public enum WiFiDirectConnectionStatus { Connected, Disconnected }
    public sealed class WiFiDirectAdvertisementPublisherStatusChangedEventArgs
    { public WiFiDirectAdvertisementPublisherStatus Status {get;set;} public string Error => "Synthetic"; }
    public sealed class LegacySettings
    { public bool IsEnabled { get; set; } public string Ssid { get; set; } = ""; public Windows.Security.Credentials.PasswordCredential Passphrase {get;set;} = new(); }
    public sealed class Advertisement
    { public bool IsAutonomousGroupOwnerEnabled {get;set;} public WiFiDirectAdvertisementListenStateDiscoverability ListenStateDiscoverability {get;set;} public LegacySettings LegacySettings {get;} = new(); }
    public sealed class WiFiDirectAdvertisementPublisher
    {
        public static int Starts, Stops;
        public WiFiDirectAdvertisementPublisherStatus Status { get; private set; }
        public Advertisement Advertisement {get;} = new();
        public event Action<WiFiDirectAdvertisementPublisher,WiFiDirectAdvertisementPublisherStatusChangedEventArgs>? StatusChanged;
        public void Start() { Starts++; Status=WiFiDirectAdvertisementPublisherStatus.Started; StatusChanged?.Invoke(this,new(){Status=Status}); }
        public void Stop() { Stops++; Status=WiFiDirectAdvertisementPublisherStatus.Stopped; StatusChanged?.Invoke(this,new(){Status=Status}); }
    }
    public sealed class WiFiDirectConnectionListener
    {
        public static WiFiDirectConnectionListener? Current;
        public WiFiDirectConnectionListener() { Current=this; }
        public event Action<WiFiDirectConnectionListener,WiFiDirectConnectionRequestedEventArgs>? ConnectionRequested;
        public WiFiDirectConnectionRequest Request(string id) { var request = new WiFiDirectConnectionRequest(id); ConnectionRequested?.Invoke(this,new(request)); return request; }
    }
    public sealed class DeviceInformation { public string Id {get;} public DeviceInformation(string id) { Id=id; } }
    public sealed class WiFiDirectConnectionRequest : IDisposable
    {
        public DeviceInformation DeviceInformation {get;} public bool Disposed;
        public WiFiDirectConnectionRequest(string id) { DeviceInformation = new(id); }
        public void Dispose() => Disposed = true;
    }
    public sealed class WiFiDirectConnectionRequestedEventArgs
    { private readonly WiFiDirectConnectionRequest Request; public WiFiDirectConnectionRequestedEventArgs(WiFiDirectConnectionRequest request) { Request=request; } public WiFiDirectConnectionRequest GetConnectionRequest()=>Request; }
    public sealed class WiFiDirectDevice : IDisposable
    {
        public static Func<string,Task<WiFiDirectDevice?>> Factory = id => Task.FromResult<WiFiDirectDevice?>(new(id));
        public static bool WrongThread;
        public string DeviceId {get;} public bool Disposed;
        public WiFiDirectConnectionStatus ConnectionStatus {get;private set;} = WiFiDirectConnectionStatus.Connected;
        public event Action<WiFiDirectDevice,object>? ConnectionStatusChanged;
        public int Subscribers => ConnectionStatusChanged?.GetInvocationList().Length ?? 0;
        public WiFiDirectDevice(string id) { DeviceId=id; }
        public static Task<WiFiDirectDevice?> FromIdAsync(string id) { if(!Microsoft.Maui.ApplicationModel.MainThread.Invoking)WrongThread=true; return Factory(id); }
        public void Disconnect() { ConnectionStatus=WiFiDirectConnectionStatus.Disconnected; ConnectionStatusChanged?.Invoke(this,new()); }
        public void Dispose() { Disposed=true; }
    }
}
#endif
#if ANDROID
namespace Java.Lang { public sealed class IllegalArgumentException : Exception { } }
namespace Android.Content
{
    public sealed class Context { public const string ConnectivityService = "connectivity"; public object GetSystemService(string name) => Android.Net.ConnectivityManager.Current; }
}
namespace Android.App { public static class Application { public static Android.Content.Context Context {get;} = new(); } }
namespace Android.Net
{
    public enum TransportType { Wifi, Cellular }
    public sealed class FakeAddress { public string HostAddress {get;set;}=""; }
    public sealed class LinkAddress { public FakeAddress? Address {get;set;} public int PrefixLength {get;set;} }
    public sealed class LinkProperties { public List<LinkAddress> LinkAddresses {get;} = new(); }
    public sealed class NetworkCapabilities { public bool Wifi; public bool HasTransport(TransportType transport) => transport==TransportType.Wifi && Wifi; }
    public sealed class Network { public long NetworkHandle {get;set;} public NetworkCapabilities Capabilities {get;}=new(){Wifi=true}; public LinkProperties Link {get;} = new(); }
    public sealed class NetworkRequest : IDisposable
    {
        public TransportType? Transport;
        public void Dispose() { }
        public sealed class Builder : IDisposable
        { private TransportType? Transport; public Builder AddTransportType(TransportType transport) { Transport=transport;return this; } public NetworkRequest Build()=>new(){Transport=Transport}; public void Dispose(){ } }
    }
    public sealed class ConnectivityManager
    {
        public static ConnectivityManager Current {get;} = new();
        public int Registered, Unregistered; public NetworkCallback? Callback; public NetworkRequest? Request;
        public Network[] Networks=Array.Empty<Network>();
        public Network[] GetAllNetworks()=>Networks;
        public NetworkCapabilities GetNetworkCapabilities(Network network)=>network.Capabilities;
        public LinkProperties GetLinkProperties(Network network)=>network.Link;
        public void RegisterNetworkCallback(NetworkRequest request,NetworkCallback callback) { Registered++;Request=request;Callback=callback; }
        public void UnregisterNetworkCallback(NetworkCallback callback) { Unregistered++; if(ReferenceEquals(Callback,callback))Callback=null; }
        public class NetworkCallback : IDisposable
        { public virtual void OnAvailable(Network network){} public virtual void OnLost(Network network){} public virtual void OnLinkPropertiesChanged(Network network,LinkProperties properties){} public void Dispose(){} }
    }
}
#endif
