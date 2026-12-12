#if WINDOWS
using System;
using System.Collections.Generic;
using System.Linq;
using System.Net.NetworkInformation;
using System.Security.Cryptography;
using System.Text;
using System.Threading;
using System.Threading.Tasks;
using Windows.Devices.WiFiDirect;
using Windows.Security.Credentials;
using Microsoft.Maui.ApplicationModel;

namespace SchoolManagement.Mobile;

// Application-lifetime publisher. Tab/form lifecycle never owns or stops it.
internal static class SchoolLanNetwork435
{
    private static readonly SemaphoreSlim Gate = new(1, 1);
    private static WiFiDirectAdvertisementPublisher? _publisher;
    private static WiFiDirectConnectionListener? _listener;
    // WiFiDirectDevice owns the peer connection; a short-lived event-local
    // reference lets Windows release an otherwise successful phone connection.
    private static readonly Dictionary<string, WiFiDirectDevice> Peers = new();
    private static TaskCompletionSource<bool>? _starting;
    private static string _school = "", _ssid = "", _keyHash = "";
    private static string _message = "الشبكة غير مشغلة.";
    private static bool Running => _publisher?.Status == WiFiDirectAdvertisementPublisherStatus.Started;
    private static string Hash(string value) => Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(value)));
    // Address discovery is advisory. A denied or disappearing adapter must not
    // turn a successful settings write into an error or interrupt connected peers.
    internal static (string[] Addresses, bool Partial) ReadAddresses761<T>(
        Func<T[]> adapters, Func<T, IEnumerable<string>> read)
    {
        static bool Unavailable(Exception e) => e is NetworkInformationException
            or UnauthorizedAccessException or System.Security.SecurityException
            or PlatformNotSupportedException or ObjectDisposedException or System.Net.Sockets.SocketException;
        var addresses = new List<string>();
        var partial = false;
        T[] interfaces;
        try { interfaces = adapters(); }
        catch (Exception e) when (Unavailable(e)) { return (Array.Empty<string>(), true); }
        foreach (var item in interfaces)
        {
            try
            {
                foreach (var address in read(item))
                    if (HybridProfile435.PrivateV4(address)) addresses.Add(address);
            }
            catch (Exception e) when (Unavailable(e)) { partial = true; }
        }
        return (addresses.Distinct().ToArray(), partial);
    }

    private static object Describe(string school, SchoolWifiSettings435? saved, bool savedNow = false)
    {
        var network = ReadAddresses761(NetworkInterface.GetAllNetworkInterfaces, nic =>
            nic.OperationalStatus == OperationalStatus.Up
                ? nic.GetIPProperties().UnicastAddresses.Select(a => a.Address.ToString())
                : Array.Empty<string>());
        return new {
            supportedPlatform = true, running = Running,
            status = _publisher?.Status.ToString() ?? "Stopped",
            ssid = Running ? _ssid : saved?.Ssid ?? (_school == school ? _ssid : ""),
            schoolId = school, runningSchoolId = _school,
            hasSavedPassword = saved is not null, settingsSaved = savedNow,
            message = network.Partial
                ? _message + " تعذّر عرض بعض عناوين الشبكة. افحص اتصال الجهاز ثم حدّث العناوين."
                : _message,
            addresses = network.Addresses,
            addressesPartial = network.Partial,
            internetSharing = false, startsAutomatically = false,
            persistsAcrossTabs = true
        };
    }
    internal static async Task<object> StatusAsync(string school)
    {
        await Gate.WaitAsync();
        try { return Describe(school, await SchoolWifiSettingsStore435.ReadAsync(school)); }
        finally { Gate.Release(); }
    }
    private static SchoolWifiSettings435 Resolve(string school, string ssid, string password, SchoolWifiSettings435? saved)
    {
        if (string.IsNullOrWhiteSpace(ssid)) ssid = saved?.Ssid ?? "";
        if (password.Length == 0)
        {
            if (saved is null || saved.Ssid != ssid) throw new InvalidOperationException("أدخل كلمة الشبكة أول مرة؛ لا توجد كلمة محفوظة لهذا الاسم.");
            password = saved.Password;
        }
        var value = new SchoolWifiSettings435(school, ssid, password);
        SchoolWifiSettingsStore435.Validate(value);
        return value;
    }
    private static void CheckRunningSettings(SchoolWifiSettings435 value)
    {
        if (Running && (_school != value.SchoolId || _ssid != value.Ssid || _keyHash != Hash(value.Password)))
            throw new InvalidOperationException("الشبكة تعمل بإعدادات مختلفة. أوقف البث صراحة قبل تغيير الاسم أو كلمة المرور؛ لم يُقطع اتصال المستخدمين.");
    }
    internal static async Task<object> SaveSettingsAsync(string school, string ssid, string password)
    {
        await Gate.WaitAsync();
        try
        {
            var saved = await SchoolWifiSettingsStore435.ReadAsync(school);
            var value = Resolve(school, ssid, password, saved); CheckRunningSettings(value);
            await SchoolWifiSettingsStore435.SaveAsync(value);
            _message = Running ? "الشبكة تعمل والإعدادات محفوظة مشفرة على هذا الكمبيوتر." : "حُفظ اسم الشبكة وكلمة مرورها مشفرة؛ اضغط تشغيل البث للبدء.";
            return Describe(school, value, true);
        }
        finally { Gate.Release(); }
    }
    internal static async Task<object> StartAsync(string school, string ssid, string password)
    {
        await Gate.WaitAsync();
        try
        {
            var saved = await SchoolWifiSettingsStore435.ReadAsync(school);
            var value = Resolve(school, ssid, password, saved); CheckRunningSettings(value);
            if (Running)
            {
                // Repeat clicks/returning to the tab must not restart the radio.
                await SchoolWifiSettingsStore435.SaveAsync(value);
                _message = "الشبكة تعمل بالفعل؛ لم نُعد تشغيلها ولم نقطع اتصال المستخدمين.";
                return Describe(school, value, true);
            }
            StopPublisher();
            _starting = new TaskCompletionSource<bool>(TaskCreationOptions.RunContinuationsAsynchronously);
            var publisher = new WiFiDirectAdvertisementPublisher();
            _publisher = publisher; _school = school; _ssid = value.Ssid; _keyHash = Hash(value.Password);
            publisher.Advertisement.IsAutonomousGroupOwnerEnabled = true;
            publisher.Advertisement.ListenStateDiscoverability = WiFiDirectAdvertisementListenStateDiscoverability.Normal;
            publisher.Advertisement.LegacySettings.IsEnabled = true;
            publisher.Advertisement.LegacySettings.Ssid = value.Ssid;
            publisher.Advertisement.LegacySettings.Passphrase = new PasswordCredential { Password = value.Password };
            publisher.StatusChanged += StatusChanged;
            try
            {
                _listener = new WiFiDirectConnectionListener();
                _listener.ConnectionRequested += ConnectionRequested;
                publisher.Start(); await _starting.Task.WaitAsync(TimeSpan.FromSeconds(12));
            }
            catch { StopPublisher(); _message = "لم يبدأ البث. الإعدادات المحفوظة وبيانات المدرسة لم تُحذف."; throw; }
            try
            {
                await SchoolWifiSettingsStore435.SaveAsync(value);
                _message = "الشبكة تعمل والإعدادات محفوظة. التنقل بين التبويبات لا يوقفها؛ أبق البرنامج والكمبيوتر يعملان.";
                return Describe(school, value, true);
            }
            catch (Exception e) when (e is not OutOfMemoryException)
            {
                // Do not disconnect connected clients just because persistence failed.
                _message = "بدأ البث، لكن لم يتأكد حفظ كلمة الشبكة. لا تغلق البرنامج؛ أعد حفظ الإعدادات. بيانات المدرسة محفوظة.";
                return Describe(school, saved);
            }
        }
        finally { Gate.Release(); }
    }
    private static async void ConnectionRequested(WiFiDirectConnectionListener sender, WiFiDirectConnectionRequestedEventArgs e)
    {
        WiFiDirectConnectionRequest? request = null;
        WiFiDirectDevice? device = null;
        try
        {
            // Capture before yielding: WinRT event arguments do not own a
            // connection request once their event handler has returned.
            request = e.GetConnectionRequest();
            if (!ReferenceEquals(_listener, sender) || !Running) return;
            var id = request.DeviceInformation.Id;
            // Windows requires FromIdAsync on the UI thread. Network access is
            // already protected by the configured WPA passphrase; school/user
            // authentication still happens separately through the pinned API.
            device = await MainThread.InvokeOnMainThreadAsync(async () => await WiFiDirectDevice.FromIdAsync(id));
            if (device is null) throw new InvalidOperationException("لم يؤكد Windows اتصال الجهاز بالشبكة.");
            await Gate.WaitAsync();
            try
            {
                // Stop/restart may finish while Windows is accepting the peer.
                if (!ReferenceEquals(_listener, sender) || !Running || device.ConnectionStatus != WiFiDirectConnectionStatus.Connected) return;
                if (Peers.TryGetValue(id, out var old) && !ReferenceEquals(old, device)) ReleasePeer(old);
                Peers[id] = device;
                device.ConnectionStatusChanged -= PeerStatusChanged;
                device.ConnectionStatusChanged += PeerStatusChanged;
                device = null; // Application lifetime now owns this connection.
            }
            finally { Gate.Release(); }
        }
        catch (Exception error) when (error is not OutOfMemoryException)
        {
            System.Diagnostics.Trace.WriteLine("School Wi-Fi peer connection failed: " + error.GetType().Name);
            if (ReferenceEquals(_listener, sender)) _message = "تعذر تثبيت اتصال جهاز بالشبكة. أعد اتصال الجهاز؛ البث وبيانات المدرسة محفوظان.";
        }
        finally { device?.Dispose(); request?.Dispose(); }
    }
    private static async void PeerStatusChanged(WiFiDirectDevice sender, object args)
    {
        await Gate.WaitAsync();
        try
        {
            if (sender.ConnectionStatus != WiFiDirectConnectionStatus.Disconnected) return;
            var entry = Peers.FirstOrDefault(x => ReferenceEquals(x.Value, sender));
            if (entry.Key is not null) { Peers.Remove(entry.Key); ReleasePeer(sender); }
        }
        catch (Exception error) when (error is not OutOfMemoryException)
        { System.Diagnostics.Trace.WriteLine("School Wi-Fi peer cleanup failed: " + error.GetType().Name); }
        finally { Gate.Release(); }
    }
    private static void ReleasePeer(WiFiDirectDevice device)
    {
        device.ConnectionStatusChanged -= PeerStatusChanged;
        device.Dispose();
    }
    private static void StatusChanged(WiFiDirectAdvertisementPublisher sender, WiFiDirectAdvertisementPublisherStatusChangedEventArgs e)
    {
        if (!ReferenceEquals(_publisher, sender)) return;
        _message = e.Status == WiFiDirectAdvertisementPublisherStatus.Started
            ? "الشبكة تعمل. يمكنك التنقل بين التبويبات دون إيقاف البث."
            : "حالة بث الشبكة: " + e.Status + " / " + e.Error;
        if (e.Status == WiFiDirectAdvertisementPublisherStatus.Started) _starting?.TrySetResult(true);
        if (e.Status is WiFiDirectAdvertisementPublisherStatus.Aborted or WiFiDirectAdvertisementPublisherStatus.Stopped)
            _starting?.TrySetException(new InvalidOperationException("توقف بث Wi-Fi Direct. افحص الكرت وأوقف Mobile Hotspot عند تعارضه. " + e.Error));
    }
    private static void StopPublisher()
    {
        var publisher = _publisher; _publisher = null; _starting = null;
        var listener = _listener; _listener = null;
        if (listener is not null) listener.ConnectionRequested -= ConnectionRequested;
        foreach (var peer in Peers.Values) ReleasePeer(peer);
        Peers.Clear();
        if (publisher is not null) { publisher.StatusChanged -= StatusChanged; publisher.Stop(); }
    }
    internal static async Task<object> StopAsync(string school)
    {
        await Gate.WaitAsync();
        try
        {
            if (_publisher is not null && _school != school) throw new InvalidOperationException("هذه الشبكة تخص مساحة مدرسة أخرى؛ لم يتوقف البث.");
            StopPublisher(); _message = "توقف البث بطلبك. اسم الشبكة وكلمة مرورها محفوظان للتشغيل القادم.";
            return Describe(school, await SchoolWifiSettingsStore435.ReadAsync(school));
        }
        finally { Gate.Release(); }
    }
}
#endif
