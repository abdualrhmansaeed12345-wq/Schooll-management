using System;
using System.IO;
using System.Collections.Generic;
using System.Text;
using System.Threading.Tasks;
using Microsoft.Maui;
using Microsoft.Maui.Handlers;
using Microsoft.Maui.Storage;
using Microsoft.Web.WebView2.Core;

namespace SchoolManagement.Mobile;
public sealed class SchoolWebViewHandler : WebViewHandler
{
    private readonly System.Threading.SemaphoreSlim _load = new(1, 1);
    private bool _bridge;
    private bool _clientRestrictions;
    private bool _webResourcesRegistered;
    private readonly Dictionary<string, byte[]> _webResources = new(StringComparer.OrdinalIgnoreCase);
    private CoreWebView2Environment? _environment;
    private CoreWebView2? _failureSource407;
    private Windows.Foundation.TypedEventHandler<CoreWebView2, CoreWebView2ProcessFailedEventArgs>? _failureHandler407;
    private string _documentUrl = "";
    private NativeDocumentResource447? _documentResource447;
    private Microsoft.Maui.Controls.HtmlWebViewSource? _documentSource447;
    private Microsoft.Maui.Controls.HtmlWebViewSource? _releasedSource447;
    private ulong _documentNavigationId447;
    private void ProcessFailed407(CoreWebView2 sender, CoreWebView2ProcessFailedEventArgs failure)
    {
        if (!ReferenceEquals(sender, _failureSource407)) return;
        NativeStartupDiagnostics327.Record(SchoolStorage.AppDataDirectory, "", "windows-process-failed", 0,
            nativeCode: (int)failure.ProcessFailedKind);
        // Only a lost main renderer/browser requires recreation. An unresponsive
        // but live editor must not be discarded while a large save is running.
        if (failure.ProcessFailedKind is CoreWebView2ProcessFailedKind.BrowserProcessExited
            or CoreWebView2ProcessFailedKind.RenderProcessExited)
            (VirtualView as SchoolWebView)?.RendererGone?.Invoke();
    }
    protected override void DisconnectHandler(Microsoft.UI.Xaml.Controls.WebView2 platformView)
    {
        if (_failureSource407 is not null && _failureHandler407 is not null) _failureSource407.ProcessFailed -= _failureHandler407;
        _failureSource407 = null;
        _failureHandler407 = null;
        _documentResource447 = null;
        _documentSource447 = null;
        _releasedSource447 = null;
        _webResources.Clear();
        if (VirtualView is SchoolWebView closed725)
        {
            closed725.LazyBlobs723.Clear();
            closed725.BootstrapSnapshot724 = null;
            closed725.BootstrapBlob724 = null;
            closed725.BootstrapPage725 = null;
            closed725.BootstrapCanonical725 = null;
            closed725.BootstrapTextProof724 = null;
        }
        base.DisconnectHandler(platformView);
    }
    public SchoolWebViewHandler() : base(new PropertyMapper<IWebView, IWebViewHandler>(WebViewHandler.Mapper)
    {
        [nameof(IWebView.Source)] = (handler, _) => ((SchoolWebViewHandler)handler).LoadDocument()
    }) { }
    private static CoreWebView2WebResourceResponse WorkspaceResponse725(CoreWebView2 core, NativeWorkspaceResource725.Response response)
    {
        var stream = new Windows.Storage.Streams.InMemoryRandomAccessStream();
        var output = stream.AsStreamForWrite();
        output.Write(response.Body, 0, response.Body.Length);
        output.Flush();
        stream.Seek(0);
        return core.Environment.CreateWebResourceResponse(stream, response.Status, response.Status == 200 ? "OK" : "Forbidden",
            "Content-Type: " + response.Mime + "; charset=utf-8\r\nCache-Control: no-store\r\nX-Content-Type-Options: nosniff\r\nAccess-Control-Allow-Origin: https://school.local");
    }
    private async void LoadDocument()
    {
        if ((VirtualView as Microsoft.Maui.Controls.WebView)?.Source is not Microsoft.Maui.Controls.HtmlWebViewSource source) return;
        // Clearing the already loaded source releases its large UTF16 string.
        // The mapper must not turn that cleanup into an empty navigation.
        if (ReferenceEquals(source, _releasedSource447) && string.IsNullOrEmpty(source.Html)) return;
        await _load.WaitAsync();
        try
        {
            if (!ReferenceEquals((VirtualView as Microsoft.Maui.Controls.WebView)?.Source, source) || ReferenceEquals(source, _releasedSource447) && string.IsNullOrEmpty(source.Html)) return;
            var html = source.Html;
            var environment = _environment ??= await CoreWebView2Environment.CreateWithOptionsAsync(null, Path.Combine(SchoolStorage.AppDataDirectory, "webview"), null);
            await PlatformView.EnsureCoreWebView2Async(environment);
            var core = PlatformView.CoreWebView2;
            if (!ReferenceEquals((VirtualView as Microsoft.Maui.Controls.WebView)?.Source, source) || source.Html != html) return;
            if (!ReferenceEquals(_failureSource407, core))
            {
                if (_failureSource407 is not null && _failureHandler407 is not null) _failureSource407.ProcessFailed -= _failureHandler407;
                _failureSource407 = core;
                // WinRT may supply a different managed wrapper as the event
                // sender. Capture the subscription identity so a valid failure
                // is recognized and an old subscription cannot recover a new view.
                _failureHandler407 = (_, failure) => ProcessFailed407(core, failure);
                core.ProcessFailed += _failureHandler407;
            }
            var folder = Path.Combine(SchoolStorage.AppDataDirectory, "ui");
            Directory.CreateDirectory(folder);
            var assets = new[] { "certificate-assets.js", "certificate-templates.js", "certificates/qrcode.js", "certificates/jspdf.umd.min.js", "layouts/card-navy.js", "layouts/card-blue.js", "layouts/card-teal.js", "layouts/timetable.js", "layouts/primary.js", "layouts/exams.js", "layouts/attendance.js" };
            var newDocument447 = await Task.Run(() => new NativeDocumentResource447(html));
            if (!ReferenceEquals(core, _failureSource407) || !ReferenceEquals((VirtualView as Microsoft.Maui.Controls.WebView)?.Source, source)) return;
            foreach (var asset in assets)
            {
                if (!_webResources.ContainsKey(asset))
                {
                    var bytes = await EmbeddedUiAssets.ReadBytesAsync(asset);
                    if (!ReferenceEquals(core, _failureSource407)) return;
                    _webResources[asset] = bytes;
                }
                var oldFile = Path.GetFullPath(Path.Combine(folder, asset));
                if (oldFile.StartsWith(Path.GetFullPath(folder) + Path.DirectorySeparatorChar, StringComparison.OrdinalIgnoreCase) && File.Exists(oldFile)) File.Delete(oldFile);
            }
            var oldIndex = Path.Combine(folder, "index.html");
            if (File.Exists(oldIndex)) File.Delete(oldIndex);
            if (!_webResourcesRegistered)
            {
                _webResourcesRegistered = true;
                core.AddWebResourceRequestedFilter("https://school.local/*", CoreWebView2WebResourceContext.All, CoreWebView2WebResourceRequestSourceKinds.All);
                core.WebResourceRequested += (resourceSender447, request) =>
                {
                    var localUri725 = new Uri(request.Request.Uri);
                    if (NativeWorkspaceResource725.Handles(localUri725))
                    {
                        try
                        {
                            if (!ReferenceEquals(core, _failureSource407) ||
                                !string.Equals(core.Source, _documentUrl, StringComparison.OrdinalIgnoreCase) ||
                                VirtualView is not SchoolWebView source725)
                                throw new InvalidDataException("The workspace document is no longer current.");
                            var origin725 = request.Request.Headers.Contains("Origin") ? request.Request.Headers.GetHeader("Origin") : null;
                            using var body725 = request.Request.Content?.AsStreamForRead();
                            var response725 = NativeWorkspaceResource725.Read(localUri725, request.Request.Method, origin725, body725,
                                source725.LazyBlobs723, new(source725.BootstrapSnapshot724, source725.BootstrapBlob724,
                                    source725.BootstrapPage725, source725.BootstrapTextProof724, source725.BootstrapCanonical725));
                            request.Response = WorkspaceResponse725(core, response725);
                        }
                        catch (Exception error725)
                        {
                            System.Diagnostics.Trace.WriteLine("Local workspace resource rejected: " + error725.GetType().Name);
                            request.Response = WorkspaceResponse725(core, new(403, "text/plain", Encoding.UTF8.GetBytes("Local workspace is unavailable.")));
                        }
                        return;
                    }
                    var path = Uri.UnescapeDataString(localUri725.AbsolutePath.TrimStart('/'));
#if DESKTOP_QA
                    File.AppendAllText(Path.Combine(SchoolStorage.AppDataDirectory, "webview-trace253.txt"), "request: " + path + Environment.NewLine);
#endif
                    var document447 = path.Equals("index.html", StringComparison.OrdinalIgnoreCase) ? _documentResource447 : null;
                    if (document447 is null && !_webResources.TryGetValue(path, out _)) return;
                    var mime = path.EndsWith(".html", StringComparison.OrdinalIgnoreCase) ? "text/html" : "text/javascript";
#if DESKTOP_QA
                    var resourceClock403 = System.Diagnostics.Stopwatch.StartNew();
#endif
                    var stream = new Windows.Storage.Streams.InMemoryRandomAccessStream();
                    var output447 = stream.AsStreamForWrite();
                    // WebView owns the response stream. Dispose only the helper's
                    // private input after its exact contents have been copied.
                    if (document447 is not null) document447.CopyTo(output447);
                    else { var bytes = _webResources[path]; output447.Write(bytes, 0, bytes.Length); }
                    output447.Flush();
                    stream.Seek(0);
                    request.Response = core.Environment.CreateWebResourceResponse(stream, 200, "OK", "Content-Type: " + mime + "; charset=utf-8\r\nCache-Control: no-store");
#if DESKTOP_QA
                    File.AppendAllText(Path.Combine(SchoolStorage.AppDataDirectory, "webview-trace253.txt"), "resource-stream403: " + path + "; bytes=" + (document447?.OriginalBytes ?? _webResources[path].LongLength) + "; ms=" + resourceClock403.Elapsed.TotalMilliseconds.ToString(System.Globalization.CultureInfo.InvariantCulture) + Environment.NewLine);
#endif
                };
            }
            core.Settings.AreDevToolsEnabled = false;
            core.Settings.AreDefaultContextMenusEnabled = false;
            core.Settings.AreBrowserAcceleratorKeysEnabled = false;
            core.Settings.IsStatusBarEnabled = false;
            if (!_clientRestrictions)
            {
                _clientRestrictions = true;
                await core.AddScriptToExecuteOnDocumentCreatedAsync(NativeWorkspaceResource725.BridgeScript);
                await core.AddScriptToExecuteOnDocumentCreatedAsync("""
                    document.addEventListener('contextmenu', event => event.preventDefault(), true);
                    document.addEventListener('dragstart', event => event.preventDefault(), true);
                    document.addEventListener('keydown', event => {
                        const key = String(event.key || '').toLowerCase();
                        if (key === 'f12' || ((event.ctrlKey || event.metaKey) && ['s', 'u', 'p'].includes(key))) {
                            event.preventDefault();
                            event.stopImmediatePropagation();
                        }
                    }, true);
                    """);
            }
            if (!_bridge)
            {
                _bridge = true;
                core.WebMessageReceived += (_, e) =>
                {
                    if (!string.Equals(e.Source, _documentUrl, StringComparison.OrdinalIgnoreCase)) return;
                    try { var url = e.TryGetWebMessageAsString(); if (AppNavigationPolicy.IsAppCommand(url)) (VirtualView as SchoolWebView)?.NativeCommand?.Invoke(url); } catch { }
                };
                core.NavigationStarting += (_, e) =>
                {
                    if (ReferenceEquals(core, _failureSource407))
                        _documentNavigationId447 = e.NavigationId;
                };
                core.NavigationCompleted += async (_, e) =>
                {
#if DESKTOP_QA
                    if (!e.IsSuccess) File.WriteAllText(Path.Combine(SchoolStorage.AppDataDirectory, "webview-error253.txt"), "navigate: " + e.WebErrorStatus);
#endif
                    if (!e.IsSuccess || !ReferenceEquals(core, _failureSource407) || e.NavigationId != _documentNavigationId447 || !string.Equals(core.Source, _documentUrl, StringComparison.OrdinalIgnoreCase)) return;
                    var document447 = _documentResource447;
                    var source447 = _documentSource447;
                    var url447 = _documentUrl;
                    var navigation447 = e.NavigationId;
                    var loadedHtml447 = source447?.Html;
                    (VirtualView as SchoolWebView)?.LocalDocumentLoaded?.Invoke();
                    if (document447 is null || source447 is null) return;
                    try { await document447.CompactAsync(); }
                    catch (Exception error) { System.Diagnostics.Trace.WriteLine("Local document compression deferred: " + error.GetType().Name); }
                    if (!ReferenceEquals(core, _failureSource407) || navigation447 != _documentNavigationId447 || !ReferenceEquals(document447, _documentResource447) || !string.Equals(url447, _documentUrl, StringComparison.OrdinalIgnoreCase) || !string.Equals(core.Source, url447, StringComparison.OrdinalIgnoreCase) || !ReferenceEquals((VirtualView as Microsoft.Maui.Controls.WebView)?.Source, source447) || source447.Html != loadedHtml447) return;
                    _releasedSource447 = source447;
                    source447.Html = "";
                };
                core.NewWindowRequested += (sender, e) => { e.Handled = true; if (e.Uri.StartsWith("https://wa.me/", StringComparison.OrdinalIgnoreCase)) _ = Microsoft.Maui.ApplicationModel.Launcher.Default.OpenAsync(new Uri(e.Uri)); };
            }
            if (!ReferenceEquals((VirtualView as Microsoft.Maui.Controls.WebView)?.Source, source) || source.Html != html) return;
            _documentResource447 = newDocument447;
            _documentSource447 = source;
            _documentNavigationId447 = 0;
            _documentUrl = AppNavigationPolicy.DocumentBaseUrl + "?v=" + Guid.NewGuid().ToString("N");
            core.Navigate(_documentUrl);
        }
        catch (Exception ex)
        {
            if (!ReferenceEquals((VirtualView as Microsoft.Maui.Controls.WebView)?.Source, source)) return;
#if DESKTOP_QA
            File.WriteAllText(Path.Combine(SchoolStorage.AppDataDirectory, "webview-error253.txt"), "handler: " + ex.ToString());
#endif
            PlatformView.NavigateToString("<html dir='rtl'><meta charset='utf-8'><h2>تعذر فتح النظام</h2><p>" + System.Net.WebUtility.HtmlEncode(ex.Message) + "</p></html>");
        }
        finally { _load.Release(); }
    }
}

