using System;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.Maui.ApplicationModel;

namespace SchoolManagement.Mobile;

public sealed partial class MainPage
{
    private CancellationTokenSource? _networkWake436;
    private readonly object _networkObservationGate440 = new();
    private IDisposable? _wifiObservation440;
    private int _networkStopped440;
    internal void StartNetworkObservation440()
    {
#if ANDROID
        lock (_networkObservationGate440)
        {
            if (_networkStopped440 != 0 || _wifiObservation440 is not null) return;
            try { _wifiObservation440 = SchoolLanSocket435.ObserveWifi(() => { _ = NotifyNetworkChanged436Async(); }); }
            catch (Exception error) when (error is not OutOfMemoryException)
            { System.Diagnostics.Trace.WriteLine("School Wi-Fi observation unavailable: " + error.GetType().Name); }
        }
#endif
    }
    internal async Task NotifyNetworkChanged436Async()
    {
        if (Volatile.Read(ref _networkStopped440) != 0) return;
        HybridHttpTransport435.InvalidateRoutes436();
        var ticket = new CancellationTokenSource();
        var previous = Interlocked.Exchange(ref _networkWake436, ticket);
        try { previous?.Cancel(); } catch (ObjectDisposedException) { /* Earlier wake already finished. */ }
        var epoch = _workspaceEpoch;
        try
        {
            await Task.Delay(350, ticket.Token);
            if (!_pageReady || epoch != _workspaceEpoch || _demoWorkspace || ticket.IsCancellationRequested || Volatile.Read(ref _networkStopped440) != 0) return;
            await MainThread.InvokeOnMainThreadAsync(async () =>
            {
                if (_pageReady && epoch == _workspaceEpoch && !ticket.IsCancellationRequested && Volatile.Read(ref _networkStopped440) == 0)
                    await _webView.EvaluateJavaScriptAsync("window.SchoolHybrid435?.networkChanged436();'';");
            });
        }
        catch (OperationCanceledException) { }
        catch (Exception error) { System.Diagnostics.Trace.WriteLine("Network wake deferred: " + error.GetType().Name); }
        finally { Interlocked.CompareExchange(ref _networkWake436, null, ticket); ticket.Dispose(); }
    }
    internal async Task NotifyAppResumed603Async()
    {
        var epoch = _workspaceEpoch;
        var document = _documentReadiness313.Generation;
        try
        {
            await MainThread.InvokeOnMainThreadAsync(async () =>
            {
                if (_pageReady && epoch == _workspaceEpoch && !_demoWorkspace &&
                    _documentReadiness313.IsCurrent(document) && Volatile.Read(ref _networkStopped440) == 0)
                    await _webView.EvaluateJavaScriptAsync("document.dispatchEvent(new Event('school-native-resumed603'));'';");
            });
        }
        catch (Exception error) { System.Diagnostics.Trace.WriteLine("Resume sync wake deferred: " + error.GetType().Name); }
    }
    internal void CancelNetworkWake436()
    {
        lock (_networkObservationGate440)
        {
            Interlocked.Exchange(ref _networkStopped440, 1);
            _wifiObservation440?.Dispose(); _wifiObservation440 = null;
        }
        try { Interlocked.Exchange(ref _networkWake436, null)?.Cancel(); } catch (ObjectDisposedException) { /* Window already released its wake. */ }
    }
}
