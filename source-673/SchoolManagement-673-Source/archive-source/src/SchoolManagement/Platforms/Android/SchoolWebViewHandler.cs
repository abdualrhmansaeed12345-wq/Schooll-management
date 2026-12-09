using Android.Webkit;
using Microsoft.Maui.Handlers;
using Microsoft.Maui;
using Microsoft.Maui.Platform;
using Microsoft.Maui.ApplicationModel;


namespace SchoolManagement.Mobile;

public sealed class SchoolWebViewHandler : WebViewHandler
{
    internal string StartupGeneration327 { get; set; } = "";
    internal long StartupStarted327 { get; set; }
    private void RecordStartupPhase327(string phase, int? nativeCode = null)
    {
        try
        {
            NativeStartupDiagnostics327.Record(SchoolStorage.AppDataDirectory, StartupGeneration327, phase,
                System.Environment.TickCount64 - StartupStarted327, nativeCode: nativeCode);
        }
        catch (System.Exception ex) { System.Diagnostics.Trace.WriteLine("Native startup diagnostics unavailable: " + ex.GetType().Name); }
    }
    private AppJavascriptBridge? _bridge;
    private NativeHashQueue730? _hashQueue730;
    private ParentTouchDisabler? _parentTouchDisabler;
    private bool CancelNavigation(string? url) => NavigatingCanceled(url);

    public SchoolWebViewHandler() : base(new PropertyMapper<IWebView, IWebViewHandler>(WebViewHandler.Mapper)
    {
        ["WebViewClient"] = (handler, _) => handler.PlatformView.SetWebViewClient(new SchoolWebViewClient((SchoolWebViewHandler)handler))
    }) { }

    private sealed class SchoolWebViewClient : MauiWebViewClient
    {
        private readonly SchoolWebViewHandler _owner;
        public SchoolWebViewClient(SchoolWebViewHandler owner) : base(owner) => _owner = owner;

        private static int TextProofPosition724(string? value, int defaultValue)
        {
            if (value is null) return defaultValue;
            if (!int.TryParse(value, System.Globalization.NumberStyles.None,
                System.Globalization.CultureInfo.InvariantCulture, out var result))
                throw new System.IO.InvalidDataException("Invalid media text proof position.");
            return result;
        }

        private static System.Collections.Generic.Dictionary<string,string> CanonicalHeaders725(string allowOrigin)
        {
            var headers=new System.Collections.Generic.Dictionary<string,string>{{"Cache-Control","no-store"},{"X-Content-Type-Options","nosniff"}};
            if(allowOrigin.Length!=0)headers.Add("Access-Control-Allow-Origin",allowOrigin);
            return headers;
        }

        public override bool ShouldOverrideUrlLoading(WebView? view, IWebResourceRequest? request)
        {
            // A link must not reload the raw asset directory. Programmatic HTML
            // loads bypass this callback and are allowed by OnPageStarted.
            if (AppNavigationPolicy.IsInitialDocument(request?.Url?.ToString())) return true;
            return base.ShouldOverrideUrlLoading(view, request);
        }

        public override bool ShouldOverrideUrlLoading(WebView? view, string? url)
        {
            if (AppNavigationPolicy.IsInitialDocument(url)) return true;
            return _owner.CancelNavigation(url);
        }

        public override WebResourceResponse? ShouldInterceptRequest(WebView? view,IWebResourceRequest? request)
        {
            var text=request?.Url?.ToString();
            if(System.Uri.TryCreate(text,System.UriKind.Absolute,out var canonicalUri725)&&
                canonicalUri725.Scheme=="https"&&canonicalUri725.Host=="school.local"&&
                canonicalUri725.AbsolutePath is "/__school_canonical725" or "/__school_bootstrap_canonical725")
            {
                // Intercept even rejected capabilities: private commands never
                // fall through to a network request or another workspace.
                var allowOrigin="";
                try
                {
                    var source=_owner.VirtualView as SchoolWebView??throw new System.IO.InvalidDataException("Page is unavailable.");
                    string? origin=null;
                    var originSeen=false;
                    if(request?.RequestHeaders is { } headers)foreach(var header in headers)
                        if(string.Equals(header.Key,"Origin",System.StringComparison.OrdinalIgnoreCase))
                        {
                            if(originSeen)throw new System.IO.InvalidDataException("Duplicate canonical origin.");
                            origin=header.Value;originSeen=true;
                        }
                    var appOwnedHtml=source.Source is Microsoft.Maui.Controls.HtmlWebViewSource html&&
                        !string.IsNullOrEmpty(html.Html)&&html.BaseUrl==AppNavigationPolicy.DocumentBaseUrl;
                    var response=NativeWorkspaceResource725.ReadAndroidCanonical(canonicalUri725,request?.Method??"",origin,appOwnedHtml,
                        source.LazyBlobs723,new(source.BootstrapSnapshot724,source.BootstrapBlob724,
                            source.BootstrapPage725,source.BootstrapTextProof724,source.BootstrapCanonical725),out allowOrigin);
                    return new WebResourceResponse(response.Mime,"UTF-8",response.Status,"OK",
                        CanonicalHeaders725(allowOrigin),
                        new System.IO.MemoryStream(response.Body,writable:false));
                }
                catch(System.Exception error)
                {
                    System.Diagnostics.Trace.WriteLine("Local canonical records rejected: "+error.GetType().Name);
                    return new WebResourceResponse("text/plain","UTF-8",403,"Forbidden",
                        CanonicalHeaders725(allowOrigin),
                        new System.IO.MemoryStream(System.Text.Encoding.UTF8.GetBytes("Local records are unavailable."),writable:false));
                }
            }
            if(System.Uri.TryCreate(text,System.UriKind.Absolute,out var stagedUri724)&&
                stagedUri724.Scheme=="https"&&stagedUri724.Host=="school.local"&&
                stagedUri724.AbsolutePath is "/__school_bootstrap724" or "/__school_bootstrap_blob724" or "/__school_bootstrap_signatures724" or "/__school_bootstrap_page725")
            {
                // Reserved local URLs must also be intercepted on rejection.
                // No staged capability or body can fall through to the network.
                try
                {
                    if(request?.Method!="GET"||stagedUri724.Port!=443||stagedUri724.UserInfo.Length!=0||stagedUri724.Fragment.Length!=0)
                        throw new System.IO.InvalidDataException("Invalid staged-school request.");
                    var token=request.Url?.GetQueryParameter("token")??"";
                    var generation=request.Url?.GetQueryParameter("generation")??"";
                    var source=_owner.VirtualView as SchoolWebView??throw new System.IO.InvalidDataException("Page is unavailable.");
                    var snapshot=stagedUri724.AbsolutePath=="/__school_bootstrap724";
                    var textProof=stagedUri724.AbsolutePath=="/__school_bootstrap_signatures724";
                    var recordPage=stagedUri724.AbsolutePath=="/__school_bootstrap_page725";
                    byte[] body;
                    if(snapshot)
                        body=(source.BootstrapSnapshot724??throw new System.IO.InvalidDataException("Staged school is unavailable."))(token,generation);
                    else if(recordPage)
                    {
                        var sha=request.Url?.GetQueryParameter("sha")??"";
                        var value=(source.BootstrapPage725??throw new System.IO.InvalidDataException("Staged record pages are unavailable."))(token,generation,sha);
                        body=System.Text.Encoding.UTF8.GetBytes(value);
                    }
                    else if(textProof)
                    {
                        var after=TextProofPosition724(request.Url?.GetQueryParameter("after"),0);
                        var count=TextProofPosition724(request.Url?.GetQueryParameter("count"),512);
                        var value=(source.BootstrapTextProof724??throw new System.IO.InvalidDataException("Staged media text proof is unavailable."))(token,generation,after,count);
                        body=System.Text.Encoding.UTF8.GetBytes(value);
                    }
                    else
                    {
                        var sha=request.Url?.GetQueryParameter("sha")??"";
                        var value=(source.BootstrapBlob724??throw new System.IO.InvalidDataException("Staged media is unavailable."))(token,generation,sha);
                        body=System.Text.Encoding.UTF8.GetBytes(value);
                    }
                    return new WebResourceResponse(snapshot||textProof||recordPage?"application/json":"text/plain","UTF-8",200,"OK",
                        new System.Collections.Generic.Dictionary<string,string>{{"Access-Control-Allow-Origin","*"},{"Cache-Control","no-store"},{"X-Content-Type-Options","nosniff"}},
                        new System.IO.MemoryStream(body,writable:false));
                }
                catch(System.Exception error)
                {
                    System.Diagnostics.Trace.WriteLine("Staged-school read rejected: "+error.GetType().Name);
                    return new WebResourceResponse("text/plain","UTF-8",403,"Forbidden",
                        new System.Collections.Generic.Dictionary<string,string>{{"Access-Control-Allow-Origin","*"},{"Cache-Control","no-store"},{"X-Content-Type-Options","nosniff"}},
                        new System.IO.MemoryStream(System.Text.Encoding.UTF8.GetBytes("Staged school is unavailable."),writable:false));
                }
            }
            if(System.Uri.TryCreate(text,System.UriKind.Absolute,out var uri)&&
                uri.Scheme=="https"&&uri.Host=="school.local"&&uri.AbsolutePath is "/__school_blob723" or "/__school_blob_signatures723" or "/__school_page725")
            {
                // This reserved URL is always intercepted, including errors; a
                // stale/forged capability is never sent to an external server.
                try
                {
                    if(request?.Method!="GET"||uri.Port!=443||uri.UserInfo.Length!=0||uri.Fragment.Length!=0)
                        throw new System.IO.InvalidDataException("Invalid local media request.");
                    var generation=request.Url?.GetQueryParameter("generation")??"";
                    var sha=request.Url?.GetQueryParameter("sha")??"";
                    var source=_owner.VirtualView as SchoolWebView??throw new System.IO.InvalidDataException("Page is unavailable.");
                    var textProof=uri.AbsolutePath=="/__school_blob_signatures723";
                    var recordPage=uri.AbsolutePath=="/__school_page725";
                    var body=textProof
                        ? System.Text.Json.JsonSerializer.Serialize(source.LazyBlobs723.TextProofBatch724(generation,
                            TextProofPosition724(request.Url?.GetQueryParameter("after"),0),
                            TextProofPosition724(request.Url?.GetQueryParameter("count"),512)))
                        : recordPage ? source.LazyBlobs723.ReadPage725(generation,sha) : source.LazyBlobs723.Read(generation,sha);
                    return new WebResourceResponse(textProof||recordPage?"application/json":"text/plain","UTF-8",200,"OK",
                        new System.Collections.Generic.Dictionary<string,string>{{"Access-Control-Allow-Origin","*"},{"Cache-Control","no-store"},{"X-Content-Type-Options","nosniff"}},
                        new System.IO.MemoryStream(System.Text.Encoding.UTF8.GetBytes(body),writable:false));
                }
                catch(System.Exception error)
                {
                    System.Diagnostics.Trace.WriteLine("Local media read rejected: "+error.GetType().Name);
                    return new WebResourceResponse("text/plain","UTF-8",403,"Forbidden",
                        new System.Collections.Generic.Dictionary<string,string>{{"Access-Control-Allow-Origin","*"},{"Cache-Control","no-store"}},
                        new System.IO.MemoryStream(System.Text.Encoding.UTF8.GetBytes("Local media is unavailable."),writable:false));
                }
            }
            return base.ShouldInterceptRequest(view,request);
        }

        public override void OnPageStarted(WebView? view, string? url, Android.Graphics.Bitmap? favicon)
        {
            _owner._hashQueue730?.Invalidate();
            _owner.RecordStartupPhase327("android-page-started");
            base.OnPageStarted(view, url, favicon);
        }

        public override void OnReceivedError(WebView? view, IWebResourceRequest? request, WebResourceError? error)
        {
            if (request?.IsForMainFrame == true)
                _owner.RecordStartupPhase327("android-mainframe-error", error == null ? null : (int)error.ErrorCode);
            base.OnReceivedError(view, request, error);
        }

        public override void OnPageFinished(WebView? view, string? url)
        {
            _owner.RecordStartupPhase327("android-page-finished");
            base.OnPageFinished(view,url);
            if(AppNavigationPolicy.IsInitialDocument(url))
                MainThread.BeginInvokeOnMainThread(()=> (_owner.VirtualView as SchoolWebView)?.LocalDocumentLoaded?.Invoke());
        }

        public override bool OnRenderProcessGone(WebView? view, RenderProcessGoneDetail? detail)
        {
            _owner._hashQueue730?.Invalidate();
            _owner.RecordStartupPhase327("android-renderer-gone", detail != null && System.OperatingSystem.IsAndroidVersionAtLeast(26) ? detail.DidCrash() ? 1 : 0 : null);
            MainThread.BeginInvokeOnMainThread(() =>
            {
                (_owner.VirtualView as SchoolWebView)?.RendererGone?.Invoke();
                view?.Destroy();
            });
            return true;
        }
    }

    protected override WebView CreatePlatformView()
    {
        var view = base.CreatePlatformView();
        _hashQueue730?.Dispose();
        var hashQueue730 = _hashQueue730 = new NativeHashQueue730();
        // Pending bank transfer requests use localStorage and IndexedDB on every supported Android version.
        view.Settings.DomStorageEnabled = true;
        view.Focusable = true;
        view.FocusableInTouchMode = true;
        view.Clickable = true;
        // Keep long portal/report pages easy to drag with a finger.  The HTML
        // uses touch-action/pan-y as well; nested scrolling prevents the native
        // WebView from fighting scrollable tables and cards.
        view.NestedScrollingEnabled = true;
        view.VerticalScrollBarEnabled = true;
        view.HorizontalScrollBarEnabled = true;
        view.OverScrollMode = Android.Views.OverScrollMode.IfContentScrolls;
        // MAUI can place the WebView below a gesture-aware parent on some Android devices.
        // Keep the finger gesture with WebView so its page and nested panes can scroll.
        _parentTouchDisabler = new ParentTouchDisabler();
        view.SetOnTouchListener(_parentTouchDisabler);
        _bridge = new AppJavascriptBridge(command => (VirtualView as SchoolWebView)?.NativeCommand?.Invoke(command),
            (token, offset, count) => (VirtualView as SchoolWebView)?.StartupChunks403.Read(token, offset, count) ?? "",
            (token, length) => (VirtualView as SchoolWebView)?.StartupChunks403.Complete(token, length) == true,
            token =>
            {
                if (VirtualView is SchoolWebView source && source.StartupChunks403.Fail(token))
                    MainThread.BeginInvokeOnMainThread(() => { RecordStartupPhase327("android-startup-data-failed"); source.StartupPayloadFailed403?.Invoke(token); });
            },
            (generation,sha) => (VirtualView as SchoolWebView)?.LazyBlobs723.Read(generation,sha) ?? throw new System.IO.InvalidDataException("Page is unavailable."),
            (generation,json) => (VirtualView as SchoolWebView)?.LazyBlobs723.Hash(generation,json) ?? throw new System.IO.InvalidDataException("Page is unavailable."),
            (generation,after,count) => System.Text.Json.JsonSerializer.Serialize(
                (VirtualView as SchoolWebView)?.LazyBlobs723.TextProofBatch724(generation,after,count) ??
                throw new System.IO.InvalidDataException("Page is unavailable.")),
            (token,offset,count) => (VirtualView as SchoolWebView)?.StartupSeed724.Read(token,offset,count) ?? "",
            (token,length) => (VirtualView as SchoolWebView)?.StartupSeed724.Complete(token,length) == true,
            token =>
            {
                if (VirtualView is SchoolWebView source && source.StartupSeed724.Fail(token))
                    MainThread.BeginInvokeOnMainThread(() => { RecordStartupPhase327("android-startup-data-failed"); source.StartupPayloadFailed403?.Invoke(token); });
            },
            (generation,sha) => (VirtualView as SchoolWebView)?.LazyBlobs723.ReadPage725(generation,sha) ?? throw new System.IO.InvalidDataException("Page is unavailable."),
            (generation,request) => (VirtualView as SchoolWebView)?.LazyBlobs723.Canonical725(generation,request) ?? throw new System.IO.InvalidDataException("Page is unavailable."),
            (generation,requestId,json) => StartHash730(view,hashQueue730,generation,requestId,json));
        // Install before Source is mapped. Adding an interface after LoadDataWithBaseURL
        // makes it unavailable until the next page load on some Android WebViews.
        view.AddJavascriptInterface(_bridge, "SchoolAppHost");
        return view;
    }

    private bool StartHash730(WebView view,NativeHashQueue730 queue,string generation,string requestId,string json)
    {
        if(VirtualView is not SchoolWebView source ||
            source.Source is not Microsoft.Maui.Controls.HtmlWebViewSource document ||
            string.IsNullOrEmpty(document.Html) || document.BaseUrl!=AppNavigationPolicy.DocumentBaseUrl) return false;
        var session=source.LazyBlobs723;
        var currentSession=session.CaptureCurrent730(generation);
        bool Current()=>ReferenceEquals(_hashQueue730,queue)&&ReferenceEquals(VirtualView,source)&&
            ReferenceEquals(PlatformView,view)&&ReferenceEquals(source.Source,document)&&currentSession();
        return queue.TryStart(generation,requestId,json,Current,
            compact=>session.Hash(generation,compact),
            action=>MainThread.InvokeOnMainThreadAsync(action),
            reply=>view.EvaluateJavascript(NativeHashQueue730.CallbackScript(reply),null));
    }

    private sealed class ParentTouchDisabler : Java.Lang.Object, Android.Views.View.IOnTouchListener
    {
        public bool OnTouch(Android.Views.View? view, Android.Views.MotionEvent? eventArgs)
        {
            var parent = view?.Parent;
            if (parent == null || eventArgs == null) return false;

            switch (eventArgs.ActionMasked)
            {
                case Android.Views.MotionEventActions.Down:
                    view?.RequestFocus();
                    parent.RequestDisallowInterceptTouchEvent(true);
                    break;
                case Android.Views.MotionEventActions.Move:
                    parent.RequestDisallowInterceptTouchEvent(true);
                    break;
                case Android.Views.MotionEventActions.Up:
                case Android.Views.MotionEventActions.Cancel:
                    parent.RequestDisallowInterceptTouchEvent(false);
                    break;
            }

            return false;
        }
    }

    protected override void DisconnectHandler(WebView platformView)
    {
        _hashQueue730?.Dispose();
        _hashQueue730=null;
        (VirtualView as SchoolWebView)?.StartupChunks403.Clear();
        (VirtualView as SchoolWebView)?.StartupSeed724.Clear();
        (VirtualView as SchoolWebView)?.LazyBlobs723.Clear();
        if(VirtualView is SchoolWebView stagedView724)
        {
            stagedView724.BootstrapSnapshot724=null;
            stagedView724.BootstrapBlob724=null;
            stagedView724.BootstrapPage725=null;
            stagedView724.BootstrapCanonical725=null;
            stagedView724.BootstrapTextProof724=null;
        }
        platformView.SetOnTouchListener(null);
        platformView.RemoveJavascriptInterface("SchoolAppHost");
        base.DisconnectHandler(platformView);
        _parentTouchDisabler?.Dispose();
        _parentTouchDisabler = null;
        _bridge?.Dispose();
        _bridge = null;
    }
}
