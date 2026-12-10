using Microsoft.Maui.Controls;
using Microsoft.Maui;

namespace SchoolManagement.Mobile;

public sealed class App : Application
{
    protected override Window CreateWindow(IActivationState? activationState)
    {
#if WINDOWS && DESKTOP_QA
        // This host is available only in the separate QA binary and only for a
        // marked synthetic print directory. No school UI or records are loaded.
        if (global::SchoolManagement.Mobile.MainPage.IsSyntheticPrintQa672())
        {
            var surface = new ContentPage { Content = new Label { Text = "Synthetic WebView2 print test" } };
            var host = new Window(surface);
            var started = false;
            host.Activated += async (_, _) =>
            {
                if (started) return;
                started = true;
                await System.Threading.Tasks.Task.Yield();
                await global::SchoolManagement.Mobile.MainPage.RunPrintQa635Async();
            };
            return host;
        }
#endif
        MainPage? page = null;
        Window? window = null;
#if ANDROID
        // Retain one page handler. Replacing the root during Android fragment
        // creation can insert the new native view at an invalid child index.
        var retainedPage = new MainPage(deferStartup: true);
        _ = new StartupPage(ready => { page = ready; ready.StartNetworkObservation440(); }, retainedPage);
        window = new Window(retainedPage);
#else
        var startup = new StartupPage(ready => { page = ready; ready.StartNetworkObservation440(); window!.Page = ready; });
        window = new Window(startup);
#endif
#if WINDOWS
        // WinUI can raise Created before AppWindow is ready on unpackaged desktop
        // deployments. Accessing AppWindow at that point can throw a native
        // stowed exception and close the process before the WebView is shown.
        // Maximize only after the dispatcher has created the native window.
        window.Created += (_, _) =>
        {
            try
            {
                window.Dispatcher.Dispatch(() =>
                {
                    try
                    {
                        if (window.Handler?.PlatformView is Microsoft.UI.Xaml.Window native &&
                            native.AppWindow?.Presenter is Microsoft.UI.Windowing.OverlappedPresenter presenter)
                            presenter.Maximize();
                    }
                    catch { /* A maximization failure must not terminate the app. */ }
                });
            }
            catch { /* A dispatcher failure must not terminate the app. */ }
        };
#endif
#if WINDOWS
        window.Activated += (_, _) => { if (page != null) _ = page.NotifyAppResumed603Async(); };
#endif
        window.Stopped += async (_, _) => { if (page != null) await page.PauseAsync(); };
        window.Resumed += async (_, _) => { if (page != null) { await page.ResumeAsync(); await page.NotifyAppResumed603Async(); await page.NotifyNetworkChanged436Async(); } };
        System.EventHandler<Microsoft.Maui.Networking.ConnectivityChangedEventArgs> networkChanged436 = async (_, _) =>
        { if (page != null) await page.NotifyNetworkChanged436Async(); };
        // Android's connectivity callback is optional. A platform failure here
        // used to escape CreateWindow before startup could show its recovery UI.
        Microsoft.Maui.Networking.IConnectivity? connectivity = null;
        try
        {
            var observer = Microsoft.Maui.Networking.Connectivity.Current;
            observer.ConnectivityChanged += networkChanged436;
            connectivity = observer;
        }
        catch (System.Exception error) when (error is not System.OutOfMemoryException)
        {
            System.Diagnostics.Trace.WriteLine("Connectivity observation unavailable: " + error.GetType().Name);
        }
        window.Destroying += (_, _) =>
        {
            try
            {
                if (connectivity != null) connectivity.ConnectivityChanged -= networkChanged436;
            }
            catch (System.Exception error) when (error is not System.OutOfMemoryException)
            {
                System.Diagnostics.Trace.WriteLine("Connectivity observation cleanup failed: " + error.GetType().Name);
            }
            page?.StopSyncWake611();page?.CancelNetworkWake436();
        };
        return window;
    }
}
