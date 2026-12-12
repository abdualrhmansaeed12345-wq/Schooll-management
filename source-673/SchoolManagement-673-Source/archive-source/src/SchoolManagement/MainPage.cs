using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Net.Http;
using System.Reflection;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.Maui.ApplicationModel;
using Microsoft.Maui.ApplicationModel.DataTransfer;
using Microsoft.Maui;
using Microsoft.Maui.Controls;
using Microsoft.Maui.Graphics;
using Microsoft.Maui.Media;
using Microsoft.Maui.Storage;

namespace SchoolManagement.Mobile;

public sealed partial class MainPage : ContentPage
{
    private SchoolWebView _webView = null!;
    // The template contains packaged assets only. Workspace data and credentials are inserted per load.
    private static readonly object UiTemplateGate715 = new();
    private static Task<string>? _preparedApplicationHtml;
    private static Task<string> ApplicationTemplate715Async()
    {
        lock (UiTemplateGate715)
        {
            if (_preparedApplicationHtml is null || _preparedApplicationHtml.IsFaulted || _preparedApplicationHtml.IsCanceled)
                _preparedApplicationHtml = Task.Run(async () =>
                {
                    using var source = new StreamReader(await EmbeddedUiAssets.OpenAsync("index.html"), Encoding.UTF8);
                    var text = await source.ReadToEndAsync();
                    const string stylePattern = @"<link rel=""stylesheet"" href=""([A-Za-z0-9_.-]+[.]css)"">";
                    const string scriptPattern = @"<script src=""([A-Za-z0-9_.-]+[.]js)""></script>";
                    var markup = new System.Text.RegularExpressions.Regex("(?:" + stylePattern + ")|(?:" + scriptPattern + ")");
                    var assetTags = markup.Matches(text);
                    static string AssetName(System.Text.RegularExpressions.Match match) =>
                        match.Groups[1].Success ? match.Groups[1].Value : match.Groups[2].Value;
                    var names = assetTags.Select(AssetName).Distinct(StringComparer.Ordinal);
                    string[] workerAssets = { "lazy-records725.js", "lazy-media723.js", "operation-delta250.js", "geography-catalog534.js", "operation-batch305.js", "local-year-sync316.js", "sync-merge.js", "sync-ack317.js", "local-save-parts403.js", "local-baseline428.js", "sync-endpoint.js", "background-sync349.js" };
                    var assets = new System.Collections.Concurrent.ConcurrentDictionary<string, string>(StringComparer.Ordinal);
                    var workerSources349 = new System.Collections.Concurrent.ConcurrentDictionary<string, string>(StringComparer.Ordinal);
                    await Parallel.ForEachAsync(names, new ParallelOptions { MaxDegreeOfParallelism = 4 }, async (name, cancellation) =>
                    {
                        using var reader = new StreamReader(await EmbeddedUiAssets.OpenAsync(name), Encoding.UTF8);
#if ANDROID
                        if (name.EndsWith(".js", StringComparison.Ordinal) && name != "portal-login.js" &&
                            !workerAssets.Contains(name, StringComparer.Ordinal)) return;
#endif
                        var code = await reader.ReadToEndAsync(cancellation);
                        if (name.EndsWith(".css", StringComparison.Ordinal))
                        {
                            assets[name] = "<style>" + await UiFontEmbedding308.InlineAsync(code, EmbeddedUiAssets.OpenAsync) + "</style>";
                            return;
                        }
                        if (workerAssets.Contains(name, StringComparer.Ordinal)) workerSources349[name] = code;
#if ANDROID
                        if (name != "portal-login.js") return;
#endif
                        assets[name] = "<script>" + code.Replace("</script", "<\\/script", StringComparison.OrdinalIgnoreCase) + "</script>";
                    });
                    // Only inspect the template's original tags. Inlined code and the worker are data here.
                    var document = markup.Replace(text, match =>
                    {
#if ANDROID
                        // Keep public APK scripts at the same file origin and parser position.
                        // Inlining them exceeds Chromium's expanded data-URL document limit.
                        if (match.Groups[2].Success) return match.Value;
#endif
                        return assets[AssetName(match)];
                    });
                    if (workerSources349.Count == workerAssets.Length)
                    {
                        var worker = string.Join("\n", workerAssets.Select(name => workerSources349[name]));
                        var options = new JsonSerializerOptions
                        {
                            Encoder = System.Text.Encodings.Web.JavaScriptEncoder.Create(
                                System.Text.Unicode.UnicodeRanges.BasicLatin, System.Text.Unicode.UnicodeRanges.Arabic)
                        };
                        document = UiDocumentScripts356.InsertAtHead(document, "<script>window.__schoolBackgroundProtocol368=1;window.__schoolBackgroundWorkerSource349=" + JsonSerializer.Serialize(worker, options) + ";</script>");
                    }
                    if (!document.Contains("SCHOOL_V139_UNIFIED", StringComparison.Ordinal) ||
                        !document.Contains("id=\"spLoginPanel\"", StringComparison.Ordinal) ||
                        !assets.TryGetValue("portal-login.js", out var portalLogin737) ||
                        !portalLogin737.Contains("window.SchoolLogin =", StringComparison.Ordinal))
                        throw new InvalidDataException("The unified login assets are missing.");
                    return document;
                });
            return _preparedApplicationHtml;
        }
    }
    private readonly Grid _root = new Grid();
    private readonly NativeLoginProof _loginProof = new();
    private readonly Label _loading = new Label { IsVisible = false, InputTransparent = true, HorizontalTextAlignment = TextAlignment.Center, VerticalTextAlignment = TextAlignment.Center, VerticalOptions = LayoutOptions.Fill, HorizontalOptions = LayoutOptions.Fill, BackgroundColor = Color.FromArgb("#F3F6F9"), TextColor = Color.FromArgb("#082E55") };
    private bool _workbookPickerBusy;
    private readonly SemaphoreSlim _loadLock = new SemaphoreSlim(1, 1);
    private Task? _saveTask;
    private Task? _flushTask400;
#if ANDROID || WINDOWS
    private long _notificationRequestGeneration404;
    private readonly LatestBackgroundWork328 _backupWork328 = new(AutomaticBackupService.ReportQueueFailure);
#endif
    private bool _saveAgain;
    private string _latestSaveSequence = "0";
    private string? _latestSaveGeneration319;
    private bool _resumeBusy;
    private bool _rendererRecoveryBusy;
    private bool _skipSessionRestore326;
    private bool _pageReady;
    private readonly AppDocumentReadiness313 _documentReadiness313 = new();
    private long _startupStarted327;
    private bool _reloadingApplicationHtml;
    private bool _portalBiometricBusy;
    private const string BiometricCredentialKey = "school.portal.biometric.credentials.v1";
    private const string NativeSessionCredentialKey = "school.native.session.credentials.v1";
    private const string NativeDatabaseFileName = "school-management-v1393.json";
    // A whole UI JSON snapshot has several simultaneous managed/JS copies.
    // Oversize data remains exportable by streaming native recovery.
    private const long MaxNativeDatabaseBytes = SchoolNativeSaveCodec335.LogicalLimit720;
    private static readonly long MaxNativeWorkingBytes720 = SnapshotBudget594();
#if ANDROID
    private static readonly long MaxNativeMappedImportBytes723 =
        SchoolNativeSaveCodec335.MappedImportBudget723(true, Environment.Is64BitProcess);
#else
    private const long MaxNativeMappedImportBytes723 = MaxNativeDatabaseBytes;
#endif
    private static long SnapshotBudget594()
    {
#if ANDROID
        try
        {
            var manager = Android.App.Application.Context.GetSystemService(Android.Content.Context.ActivityService) as Android.App.ActivityManager;
            if (manager is not null)
            {
                using var memory = new Android.App.ActivityManager.MemoryInfo();
                manager.GetMemoryInfo(memory);
                return SchoolNativeSaveCodec335.SnapshotBudget594(true, Environment.Is64BitProcess, manager.MemoryClass, memory.TotalMem, manager.IsLowRamDevice);
            }
        }
        catch (Exception) { /* Unknown memory capability: keep the previous safe limit. */ }
        return SchoolNativeSaveCodec335.SnapshotBudget594(true, false, 0, 0, true);
#else
        return SchoolNativeSaveCodec335.SnapshotBudget594(false, Environment.Is64BitProcess, 0, 0, false);
#endif
    }
    private const int NativeSaveReadChunkChars326 = 192000;
    private const string NativeDeviceCodePreferenceKey = "school.activation.device.code.v1392";
    private const string NativeInstallationIdPreferenceKey = "school.account.installation.id.v1393";


    public MainPage() : this(false) { }

    internal MainPage(bool deferStartup)
    {
        if (!deferStartup) InitializeMainPage666();
    }

    internal bool MainPageInitialized666 { get; private set; }
    private Task<string>? _firstUiTemplate746;

    internal void InitializeMainPage666()
    {
        if (MainPageInitialized666) return;
        // Read packaged UI while the native WebView is being created. Its normal
        // loading path awaits this same task and presents any preparation error.
        _firstUiTemplate746 = ApplicationTemplate715Async();
        // A fresh app launch still asks for username/password. A successful
        // session-set enables recovery on this same page instance only, so a
        // renderer restart during work can resume without asking for a school key.
        _skipSessionRestore326 = true;
        Title = "نظام إدارة المدارس المتكامل";
        BackgroundColor = Color.FromArgb("#F3F6F9");

#if ANDROID
        CreateWebView();
        Content = _root;
#else
        Content = _root;
        CreateWebView();
#endif
#if ANDROID
        // A failed WebView constructor must not retain an abandoned page through
        // this static event. Subscribe only after the page has been constructed.
        MainActivity.NotificationOpened292 += OpenNativeNotification387;
#endif
#if ANDROID || WINDOWS
        SchoolNotificationService.Received = payload => MainThread.InvokeOnMainThreadAsync(async () =>
        {
            if (_pageReady && !_demoWorkspace) await _webView.EvaluateJavaScriptAsync("if(window.SchoolNativeServices)SchoolNativeServices.receiveNotifications(" + payload + ");");
        });
        SchoolNotificationService.SessionRejected = payload => MainThread.InvokeOnMainThreadAsync(async () =>
        {
            if (!_pageReady || _demoWorkspace) return;
            await _webView.EvaluateJavaScriptAsync("window.SchoolNativeServices?.rejectNotifications404(" + payload + ");");
        });
#endif
        MainPageInitialized666 = true;
        async void LoadWhenAttached(object? sender, EventArgs args)
        {
#if DESKTOP_QA && WINDOWS
            if (Environment.GetEnvironmentVariable("SCHOOL_PRINT_QA635") == "1") { await PrintQa635Async(); return; }
#endif
            await RequestApplicationLoad667Async(_webView);
        }
        Loaded += LoadWhenAttached;
        if (IsLoaded)
            LoadWhenAttached(this, EventArgs.Empty);
    }

#if ANDROID
    private async void OpenNativeNotification387()
    {
        try { await OpenPendingNativeNotification250Async(); }
        catch (Exception error) { System.Diagnostics.Trace.WriteLine("Notification opening unavailable: " + error.GetType().Name); }
    }
#endif

    private void CreateWebView()
    {
        _pageReady = false;
        _webView = new SchoolWebView
        {
            NativeCommand = DispatchAppCommand,
            LocalDocumentLoaded = async () => { await MarkLocalDocumentLoadedAsync();
#if DESKTOP_QA && WINDOWS
                BeginDesktopSetupQa();
#endif
            },
            Opacity = 1,
            InputTransparent = true,
            ZIndex = 1,
            RendererGone = async () => await RecoverRendererAsync(true),
            StartupPayloadFailed403 = token => HandleStartupFailure723(token, "TRANSFER_FAILED"),
            HorizontalOptions = LayoutOptions.Fill,
            VerticalOptions = LayoutOptions.Fill
        };

        _webView.Navigated += OnNavigated;
        _webView.Navigating += OnNavigating;
        _webView.HandlerChanging += (sender, args) =>
        {
            if (!_rendererRecoveryBusy && args.OldHandler != null && sender is SchoolWebView view)
            {
                // A restored handler must not replay HTML containing an old DB snapshot.
                _pageReady = false;
                view.Source = null;
            }
        };
        _webView.HandlerChanged += async (sender, _) =>
        {
            if (sender is SchoolWebView view)
                await RequestApplicationLoad667Async(view);
        };
        // Set the cover before attaching either native child. The blank WebView
        // must not be exposed while device binding or document preparation runs.
        ShowLoading641("نظام إدارة المدارس المتكامل");
        _root.Children.Add(_loading);
        _root.Children.Add(_webView);
    }

    private async Task RequestApplicationLoad667Async(SchoolWebView view)
    {
#if ANDROID
        // HandlerChanged fires inside ToPlatform, before MAUI adds the view
        // to its Android parent. Starting here can reorder the loading
        // overlay while the native children collection is still empty.
        Dispatcher.DispatchDelayed(TimeSpan.FromMilliseconds(1), async () => await LoadIfAttachedAsync());
        await Task.CompletedTask;
#else
        await LoadIfAttachedAsync();
#endif

        async Task LoadIfAttachedAsync()
        {
            if (view == _webView && view.Handler != null && view.Source == null)
                await LoadApplicationHtmlAsync();
        }
    }

    private string _workspaceRecovery290="";
    private string _nativeSaveError290="";
    private void RecordStartupPhase327(string phase, long? characters = null, long? bytes = null, Exception? error = null, string? generation = null)
    {
        try
        {
            generation ??= _documentReadiness313.Generation;
            _startupProgress723.Stage(generation, phase, Environment.TickCount64);
#if ANDROID
            if (_webView.Handler is SchoolWebViewHandler handler && _documentReadiness313.IsCurrent(generation))
            {
                handler.StartupGeneration327 = generation;
                handler.StartupStarted327 = _startupStarted327;
            }
#endif
            NativeStartupDiagnostics327.Record(SchoolStorage.AppDataDirectory, generation, phase,
                Environment.TickCount64 - _startupStarted327, characters, bytes, error);
        }
        catch (Exception ex) { System.Diagnostics.Trace.WriteLine("Native startup diagnostics unavailable: " + ex.GetType().Name); }
    }
    // Only cover a non-interactive document; remove this native frame before enabling touch.
    private void ShowLoading641(string message)
    {
        _loading.Text = message;
        _loading.ZIndex = 3;
        _loading.IsVisible = true;
    }

    private async Task LoadApplicationHtmlAsync()
    {
        try { await SchoolDataBinding476.EnsureCurrentAsync(); }
        catch (SchoolDeviceApprovalRequired476 approval) { await ShowDeviceApproval476Async(approval, LoadApplicationHtmlAsync); return; }
        catch (SchoolDeviceBindingException476 error) { _webView.InputTransparent = true; _webView.Source = null; ShowLoading641(error.Message); return; }
        catch (SchoolHostOwnershipException476 error) { _webView.InputTransparent = true; _webView.Source = null; ShowLoading641(error.Message); return; }
        if (!await _loadLock.WaitAsync(0)) return;
        _webView.LazyBlobs723.Clear();
        var documentGeneration313 = _documentReadiness313.Begin();
#if ANDROID
        // An absent seed is a completed transfer for this document. A later
        // verified SQLite seed replaces only this independent channel.
        _webView.StartupSeed724.PrepareSeed724(documentGeneration313, string.Empty);
#endif
        _startupStarted327 = Environment.TickCount64;
        _startupProgress723.Begin(documentGeneration313, _startupStarted327);
        _startupFailedGeneration723 = "";
        RecordStartupPhase327("prepare-begin");
        _pageReady = false;
        ClearStartupRecovery250();
        _webView.Opacity = 1;
        _webView.InputTransparent = true;
        ShowLoading641("نظام إدارة المدارس المتكامل");
        try
        {
            // Watch asset/SQLite preparation too, not only the eventual navigation.
            BeginStartupWatch250();
#if ANDROID || WINDOWS
            InitializeBootstrap724(documentGeneration313);
#endif
            var templateTask715 = Interlocked.Exchange(ref _firstUiTemplate746, null) ?? ApplicationTemplate715Async();
            if (_saveTask != null) await _saveTask.WaitAsync(TimeSpan.FromSeconds(20));
            // Prepare the packaged UI off the UI thread. Two replacement passes avoid
            // copying the entire multi-megabyte document once per asset.
            RecordStartupPhase327("assets-begin");
            RecordStartupPhase327("sqlite-begin");
            SchoolSqliteWorkspaceStore.UiStartupSeed447? startupSeed447 = null;
            SchoolSqliteWorkspaceStore.UiRead447? lazyStartup723 = null;
            string lazyStartupPath723 = string.Empty;
            long verifiedStartupBytes723 = 0;
            string? streamedStartup720=null;
            int streamedBytes720=0;
            var startupSchool723 = string.Empty;
            var pristineStartup723 = false;
            var databaseJson401 = await Task.Run(() =>
            {
                var invalidDatabaseFound = false;var mismatchedSchool=false;
                var appData = SchoolStorage.AppDataDirectory;
                
                var path = Path.Combine(appData, WorkspaceFileName);
                var sqlitePath = SchoolSqliteWorkspaceStore.DatabasePath(appData, WorkspaceFileName);
                var canStartFresh = !_demoWorkspace && _schoolWorkspace.Length == 0 && _accountWorkspace495.Length == 0 &&
                    !_schoolWorkspaceReady && !SchoolStorage.RecoveredWorkspace387 && !OfficialWorkspaceLocked;
                pristineStartup723 = canStartFresh || _demoWorkspace;
                if (SchoolSqliteWorkspaceStore.Exists(sqlitePath) &&
                    !(canStartFresh && SchoolSqliteWorkspaceStore.IsUnusedSchema719(sqlitePath)))
                {
                    try
                    {
                        SchoolSqliteWorkspaceStore.UiRead447? startup447;
#if ANDROID || WINDOWS
                        try { startup447 = SchoolSqliteWorkspaceStore.TryReadForUi447(sqlitePath, MaxNativeWorkingBytes720, projectBlobs723: true,
                            progressBytes723: count => _startupProgress723.Preparation(documentGeneration313,
                                Interlocked.Add(ref verifiedStartupBytes723, count), Environment.TickCount64), projectArrays725: true); }
#else
                        try { startup447 = SchoolSqliteWorkspaceStore.TryReadForUi447(sqlitePath, MaxNativeWorkingBytes720); }
#endif
#if ANDROID
                        catch (SchoolSqliteWorkspaceStore.HydrationLimit387Exception)
                        {
                            var file = SnapshotFile720.Create(appData,MaxNativeDatabaseBytes,
                                output => SchoolSqliteWorkspaceStore.WriteVerified720(sqlitePath,output,MaxNativeDatabaseBytes));
                            try
                            {
                                using var meta=WorkspaceMetadata423.Read(file.Memory.Span);
                                var document=meta.RootElement;
                                if(WorkspacePolicy.Demo(document)!=_demoWorkspace ||
                                    (!_demoWorkspace && _schoolWorkspace.Length>0 &&
                                    (!string.Equals(WorkspacePolicy.School(document),_schoolWorkspace,StringComparison.OrdinalIgnoreCase) ||
                                      _accountWorkspace495.Length>0 && !WorkspacePolicy.AccountBinding495(document,_schoolWorkspace,_accountWorkspace495))))
                                    throw new InvalidDataException("هوية مساحة المدرسة تختلف عن بيانات التثبيت.");
                                if(!_demoWorkspace && WorkspacePolicy.Official(document)){_officialCache=true;_schoolWorkspaceReady=true;}
                                startupSchool723 = WorkspacePolicy.School(document);
                                streamedBytes720=file.Memory.Length;
                                int characters=Encoding.UTF8.GetCharCount(file.Memory.Span);
                                streamedStartup720=_webView.StartupChunks403.PrepareReader720(documentGeneration313,characters,file.Reader720(),file);
                                return string.Empty;
                            }
                            catch{((IDisposable)file).Dispose();throw;}
                        }
#endif
                        catch (Exception error447) when (error447 is InvalidDataException or JsonException or Microsoft.Data.Sqlite.SqliteException)
                        {
                            // Keep the existing verified-history recovery when
                            // the current snapshot cannot provide a planning base.
                            // The legacy reader still rejects corrupt/unreadable data.
                            System.Diagnostics.Trace.WriteLine("Startup planning base unavailable: " + error447.GetType().Name);
                            startup447 = null;
                        }
                        var bytes = startup447?.JsonBytes ?? SchoolSqliteWorkspaceStore.TryRead(sqlitePath, MaxNativeDatabaseBytes) ?? SchoolSqliteWorkspaceStore.TryReadLatestHistory(sqlitePath, MaxNativeDatabaseBytes);
                        var verifiedSeed447 = startup447?.Seed;
                        if (startup447?.LazyBlobs723 is { Count: > 0 } || startup447?.LazyArrays725 is { Count: > 0 })
                        {
                            lazyStartup723 = startup447;
                            lazyStartupPath723 = sqlitePath;
                        }
                        startup447 = null; // Do not retain another hydrated byte array across startup awaits.
                        if (bytes == null || bytes.LongLength > MaxNativeDatabaseBytes)
                            throw new InvalidDataException("لم تُقرأ مساحة SQLite ضمن ميزانية الواجهة. احتُفظ بها؛ استخدم شاشة الاسترداد لتصديرها دون إنشاء مدرسة فارغة.");
                        if (bytes != null && bytes.LongLength <= MaxNativeDatabaseBytes)
                        {
                            using var doc = WorkspaceMetadata423.Read(bytes);
                            if (verifiedSeed447 is not null &&
                                (!string.Equals(verifiedSeed447.receipt.schoolId, WorkspacePolicy.School(doc.RootElement), StringComparison.OrdinalIgnoreCase) ||
                                 verifiedSeed447.receipt.isDemo != WorkspacePolicy.Demo(doc.RootElement))) verifiedSeed447 = null;
                            if (doc.RootElement.ValueKind == JsonValueKind.Object && WorkspacePolicy.Demo(doc.RootElement) == _demoWorkspace)
                            {
                                if (!_demoWorkspace && !string.IsNullOrEmpty(_schoolWorkspace))
                                {
                                    var dataSchool = WorkspacePolicy.School(doc.RootElement);
                                    if (!string.Equals(dataSchool, _schoolWorkspace, StringComparison.OrdinalIgnoreCase) || _accountWorkspace495.Length > 0 && !WorkspacePolicy.AccountBinding495(doc.RootElement, _schoolWorkspace, _accountWorkspace495)) mismatchedSchool = true;
                                    else
                                    {
                                        if (WorkspacePolicy.Official(doc.RootElement)) { _officialCache = true; _schoolWorkspaceReady = true; }
                                        startupSeed447 = verifiedSeed447;
                                        startupSchool723 = dataSchool;
                                        return Encoding.UTF8.GetString(bytes);
                                    }
                                }
                                else
                                {
                                    if (!_demoWorkspace && WorkspacePolicy.Official(doc.RootElement)) { _officialCache = true; _schoolWorkspaceReady = true; }
                                    startupSeed447 = verifiedSeed447;
                                    startupSchool723 = WorkspacePolicy.School(doc.RootElement);
                                    return Encoding.UTF8.GetString(bytes);
                                }
                            }
                            else invalidDatabaseFound = true;
                        }
                    }
                    catch (Exception ex) when (ex is IOException || ex is JsonException || ex is InvalidDataException || ex is Microsoft.Data.Sqlite.SqliteException)
                    {
                        invalidDatabaseFound = true;
                        _workspaceRecovery290 = "تعذرت قراءة SQLite. ملفات المدرسة محفوظة؛ افتح الاسترداد لتصديرها أو اختيار نسخة سليمة في مساحة منفصلة.";
                        throw new InvalidDataException(_workspaceRecovery290, ex);
                    }
                }
                var candidates = _demoWorkspace || !string.IsNullOrEmpty(_schoolWorkspace) ? new[] { path, path + ".bak" } : new[] { path, path + ".bak", Path.Combine(appData,"school-management-v1392.json"), Path.Combine(appData,"school-management.json") };
                foreach (var candidate in candidates)
                {
                    try
                    {
                    if (!File.Exists(candidate)) continue;
                    if (new FileInfo(candidate).Length > MaxNativeDatabaseBytes)
                        throw new InvalidDataException("تجاوزت قاعدة البيانات ميزانية تجهيز الواجهة. احتُفظ بها؛ صدّرها من شاشة الاسترداد دون مسح التطبيق.");
                    var bytes = File.ReadAllBytes(candidate);
                    using var doc = WorkspaceMetadata423.Read(bytes);
                    if (doc.RootElement.ValueKind != JsonValueKind.Object || WorkspacePolicy.Demo(doc.RootElement) != _demoWorkspace) { invalidDatabaseFound = true; continue; }
                    if (!_demoWorkspace && !string.IsNullOrEmpty(_schoolWorkspace)) {
                        var dataSchool=WorkspacePolicy.School(doc.RootElement);
                        if(!string.Equals(dataSchool,_schoolWorkspace,StringComparison.OrdinalIgnoreCase)||_accountWorkspace495.Length>0&&!WorkspacePolicy.AccountBinding495(doc.RootElement,_schoolWorkspace,_accountWorkspace495)){mismatchedSchool=true;continue;}
                    }
                    if (!_demoWorkspace && WorkspacePolicy.Official(doc.RootElement)) {_officialCache = true;_schoolWorkspaceReady=true;}
                    startupSchool723 = WorkspacePolicy.School(doc.RootElement);
                    SchoolSqliteWorkspaceStore.ImportLegacyIfNeeded(sqlitePath, bytes, WorkspacePolicy.School(doc.RootElement), _demoWorkspace, candidate);
                    if (!string.Equals(candidate, path, StringComparison.OrdinalIgnoreCase))
                    {
                        try { File.WriteAllBytes(path, bytes); } catch { }
                    }
                    return Encoding.UTF8.GetString(bytes);
                    }
                    catch (IOException) { invalidDatabaseFound = true; }
                    catch (JsonException) { invalidDatabaseFound = true; }
                    catch (Microsoft.Data.Sqlite.SqliteException) { invalidDatabaseFound = true; }
                }
                if(mismatchedSchool){
                    // Keep the mismatched file intact. Reopen the primary workspace,
                    // never overwrite another school's data and never require clearing app data.
                    _workspaceRecovery290="تعذر فتح آخر مساحة لأن رمزها غير مطابق. احتُفظ بملفاتها دون تغيير؛ أعد الدخول برمز مدرستك.";
                    _schoolWorkspace="";_accountWorkspace495="";_schoolWorkspaceReady=false;Preferences.Default.Remove("school.workspace.selected-school.v289");Preferences.Default.Remove("school.workspace.selected-account.v495");SecureStorage.Default.Remove(NativeSessionCredentialKey);
                    var primaryBytes=ReadWorkspaceBytes292(WorkspacePolicy.OfficialFile);
                    if(primaryBytes is { Length: > 0 } && primaryBytes.LongLength<=MaxNativeDatabaseBytes){using var data=JsonDocument.Parse(primaryBytes);if(!WorkspacePolicy.Demo(data.RootElement)){_officialCache=WorkspacePolicy.Official(data.RootElement);startupSchool723=WorkspacePolicy.School(data.RootElement);return Encoding.UTF8.GetString(primaryBytes);}}
                    if (SchoolSqliteWorkspaceStore.Exists(SchoolSqliteWorkspaceStore.DatabasePath(appData, WorkspacePolicy.OfficialFile)))
                        throw new InvalidDataException("المساحة الأصلية موجودة وتعذرت قراءتها. استخدم شاشة الاسترداد دون مسحها.");
                    return string.Empty;
                }
                if (invalidDatabaseFound) throw new InvalidDataException("تعذر قراءة قاعدة البيانات ونسختها الاحتياطية. احتُفظ بالملفات دون تغيير؛ تواصل مع الدعم لاستعادتها.");
                return string.Empty;
            });
#if ANDROID || WINDOWS
            // The small projection becomes readable only after the same school,
            // account and snapshot checks used by the ordinary startup path.
            if (lazyStartup723 is not null && ReferenceEquals(startupSeed447, lazyStartup723.Seed))
                _webView.LazyBlobs723.Prepare(documentGeneration313, lazyStartupPath723, lazyStartup723, count => _startupProgress723.Preparation(documentGeneration313,
                    Interlocked.Add(ref verifiedStartupBytes723, count), Environment.TickCount64));
#endif
            lazyStartup723 = null; // The session retains capabilities, not another JSON byte array.
#if WINDOWS
            SchoolProvisioning449.Prepared? preparedSetup449 = null;
            if (!_demoWorkspace && !SchoolStorage.RecoveredWorkspace387 && string.IsNullOrEmpty(_workspaceRecovery290))
            {
                try
                {
                    preparedSetup449 = SchoolProvisioning449.ReadForCurrentInstallation();
                    if (preparedSetup449 is not null && !string.IsNullOrEmpty(_schoolWorkspace) &&
                        !string.Equals(_schoolWorkspace, preparedSetup449.SchoolId, StringComparison.Ordinal)) preparedSetup449 = null;
                }
                catch (Exception error) when ((databaseJson401.Length > 0 || OfficialWorkspaceLocked || _schoolWorkspaceReady) &&
                    (error is InvalidDataException or IOException or UnauthorizedAccessException or JsonException or DecoderFallbackException))
                {
                    // Optional installer metadata cannot block an existing workspace.
                    // For a truly new workspace the outer recovery path keeps a broken
                    // descriptor from silently generating an unrelated school identity.
                    System.Diagnostics.Trace.WriteLine("SchoolSetup bootstrap rejected: " + error.GetType().Name);
                }
            }
#endif
            var databaseBytes327 = streamedBytes720>0 ? streamedBytes720 : await Task.Run(() => Encoding.UTF8.GetByteCount(databaseJson401));
            RecordStartupPhase327("sqlite-ready", databaseJson401.Length, databaseBytes327);

            var nativeDeviceCode = GetOrCreateNativeDeviceCode();
            var nativeInstallationId = GetOrCreateNativeInstallationId();
            // Display-only device description. Never use a hardware serial or
            // this editable label as device identity or authorization evidence.
            var nativeDeviceLabel509 = Microsoft.Maui.Devices.DeviceInfo.Current.Platform + " · " +
                                       Microsoft.Maui.Devices.DeviceInfo.Current.Model;
            nativeDeviceLabel509 = new string(nativeDeviceLabel509.Where(c => !char.IsControl(c)).Take(80).ToArray());
            var nativeSessionJson = "null";
            RecordStartupPhase327("session-begin");
            try
            {
                var storedSession = !_demoWorkspace && OfficialWorkspaceLocked && !_skipSessionRestore326
                    ? await SecureStorage.Default.GetAsync(NativeSessionCredentialKey).WaitAsync(TimeSpan.FromSeconds(3))
                    : null;
                if (!string.IsNullOrWhiteSpace(storedSession) && storedSession.Length <= 16384)
                {
                    using var storedDocument = JsonDocument.Parse(storedSession);
                    var root = storedDocument.RootElement;
                    if (root.ValueKind == JsonValueKind.Object &&
                        root.TryGetProperty("username", out var storedUsername) && storedUsername.ValueKind == JsonValueKind.String &&
                        root.TryGetProperty("password", out var storedPassword) && storedPassword.ValueKind == JsonValueKind.String &&
                        !string.IsNullOrWhiteSpace(storedUsername.GetString()) && !string.IsNullOrEmpty(storedPassword.GetString()))
                        nativeSessionJson = root.GetRawText();
                }
            }
            catch { nativeSessionJson = "null"; /* A temporary storage timeout is not an explicit logout. */ }
            RecordStartupPhase327("session-ready");
            if (_demoWorkspace || !OfficialWorkspaceLocked || _skipSessionRestore326) nativeSessionJson = "null";
#if ANDROID
            var startupPayload403 = streamedStartup720 ?? _webView.StartupChunks403.Prepare(documentGeneration313, databaseJson401);
#else
            var startupPayload403 = await Task.Run(() => UiStartupPayload401.Script(databaseJson401));
#endif
            var packageMetadata = typeof(MainPage).Assembly.GetCustomAttributes<AssemblyMetadataAttribute>();
            var clientVersion = packageMetadata.FirstOrDefault(a => a.Key == "SchoolClientVersion")?.Value;
            var clientBuild = packageMetadata.FirstOrDefault(a => a.Key == "SchoolClientBuild")?.Value;
            var hostBootstrap = "<script>window.__schoolPortalNativeHost=true;window.__schoolNativeHost=true;window.__schoolStartupIntegrity723=true;window.__schoolQuery326=true;window.__schoolNativeSaveGzip335=true;window.__schoolNativeSaveParts403=true;window.__schoolStagedSave751=true;window.__schoolNativeSaveJournal408=true;window.__schoolNativeSaveJournal648=true;window.__schoolNativeJournalPayload650=true;window.__schoolNativeBaseline428=true;window.__schoolNativeDeviceCode=" +
                            JsonSerializer.Serialize(nativeDeviceCode) +
                            ";window.__schoolNativeInstallationId=" + JsonSerializer.Serialize(nativeInstallationId) +
                            ";window.__schoolNativeDeviceLabel509=" + JsonSerializer.Serialize(nativeDeviceLabel509) +
                            ";window.__schoolUiLanguage742=" + JsonSerializer.Serialize(SchoolUiLanguage742.Language) +
                            ";window.__schoolClientVersion=" + JsonSerializer.Serialize(clientVersion) +
                            ";window.__schoolClientBuild=" + JsonSerializer.Serialize(clientBuild) +
                            ";window.__schoolNativeSession=" + nativeSessionJson +
                            ";</script>";
            var bootstrap = "<script>window.__schoolNativeMaxSnapshotBytes412=" + MaxNativeDatabaseBytes.ToString(System.Globalization.CultureInfo.InvariantCulture) + ";</script>";
            bootstrap += "<script>window.__schoolNativeOfficeBaseline447=true;window.__schoolNativeMultiSchool489=true;window.__schoolNativeCachedMount714=true;window.__schoolNativeHosted489=true;window.__schoolNativeApprovedSnapshot489=true;window.__schoolNativeAuthoritativeRestore512=true;</script>";
#if ANDROID
            bootstrap += "<script>window.__schoolNativeWorkspaceChunks721=true;</script>";
#elif WINDOWS
            bootstrap += "<script>window.__schoolDesktopHost=true;</script>";
#endif
#if ANDROID || WINDOWS
            bootstrap += "<script>window.__schoolNativeBootstrap724=true;</script>";
            if (_webView.LazyBlobs723.Active)
                bootstrap += "<script>window.__schoolLazyBlobs723=true;window.__schoolLazyBlobUrl723=" +
                    JsonSerializer.Serialize(UiLazyBlobSession723.BaseUrl) +
                    ";window.__schoolLazySignatureUrl723=\"https://school.local/__school_blob_signatures723\";</script>";
            if (_webView.LazyBlobs723.HasPages725)
                bootstrap += "<script>window.__schoolLazyRecords725=true;window.__schoolLazyCanonical725=true;window.__schoolLazyPageUrl725=" +
                    JsonSerializer.Serialize(UiLazyBlobSession723.PageBaseUrl725) + ";</script>";
#endif
            bootstrap += "<script>window.__workspaceParentCredentials290="+_parentLogin290+";</script>";_parentLogin290="null";
            bootstrap += "<script>window.__workspaceRecovery290="+JsonSerializer.Serialize(_workspaceRecovery290)+";</script>";
            bootstrap += "<script>window.__schoolUiGeneration313="+JsonSerializer.Serialize(documentGeneration313)+";</script>";
            bootstrap += "<script>window.__schoolStartupWorkspace723=" + JsonSerializer.Serialize(new {
                version = 1, generation = documentGeneration313, hasSnapshot = databaseBytes327 > 0,
                pristine = pristineStartup723, schoolId = startupSchool723, isDemo = _demoWorkspace
            }) + ";</script>";
            if (startupSeed447 is not null)
            {
                var startupSeedJson724 = await Task.Run(() => JsonSerializer.Serialize(new {
                    version = 1, documentGeneration447 = documentGeneration313,
                    receipt = startupSeed447.receipt, manifest = startupSeed447.manifest
                }));
#if ANDROID
                // The manifest grows with the school. Keep it out of the HTML
                // string that Android expands into a bounded Base64 data URL.
                bootstrap += _webView.StartupSeed724.PrepareSeed724(documentGeneration313, startupSeedJson724);
#else
                bootstrap += "<script>window.__schoolStartupSeed447=" + startupSeedJson724 + ";</script>";
#endif
            }
            bootstrap += "<script>window.__schoolRecoveryScope406="+JsonSerializer.Serialize(SchoolStorage.RecoveredWorkspace387 ? Path.GetFileName(SchoolStorage.AppDataDirectory) : "")+";</script>";
            bootstrap += "<script>window.__schoolDisasterRecovery574=" + JsonSerializer.Serialize(SchoolStorage.RecoveredWorkspace387 && !_demoWorkspace && _officialCache ? LegacyRecovery387.ReconnectSchool574(SchoolStorage.AppDataDirectory) : "") + ";</script>";
            bootstrap += "<script>window.__schoolDeferredRecovery575=" + JsonSerializer.Serialize(SchoolStorage.RecoveredWorkspace387 && !_demoWorkspace && _officialCache ? LegacyRecovery387.DeferredRecovery575(SchoolStorage.AppDataDirectory) : "") + ";</script>";


            bootstrap += "<script>window.__workspaceSchool="+JsonSerializer.Serialize(_schoolWorkspace)+";window.__workspaceSchoolReady="+(_schoolWorkspaceReady?"true":"false")+";</script>";
            bootstrap += "<script>window.__workspaceAccount495="+JsonSerializer.Serialize(_accountWorkspace495)+";window.__workspaceAccountKey495="+JsonSerializer.Serialize(_accountWorkspace495.Length>0?Path.GetFileNameWithoutExtension(WorkspacePolicy.AccountFile495(_schoolWorkspace,_accountWorkspace495)):"")+";</script>";
            bootstrap += "<script>window.__workspaceDemo="+(_demoWorkspace?"true":"false")+";window.__workspaceOfficialLocked="+(OfficialWorkspaceLocked?"true":"false")+";window.__workspaceRole="+JsonSerializer.Serialize(_demoRole)+";window.__workspaceEpoch="+JsonSerializer.Serialize(_workspaceEpoch)+";</script>";
#if WINDOWS
            if (preparedSetup449 is not null)
                bootstrap += "<script>window.__schoolPreparedSetup449=" + JsonSerializer.Serialize(new {
                    protocol = 1, schoolId = preparedSetup449.SchoolId,
                    ownerKeyFingerprint = preparedSetup449.OwnerKeyFingerprint, profile = preparedSetup449.Profile,
                    pristine = SchoolProvisioning449.MaySeed(databaseJson401.Length == 0, _demoWorkspace, OfficialWorkspaceLocked,
                        SchoolStorage.RecoveredWorkspace387, _workspaceRecovery290, _schoolWorkspace, _schoolWorkspaceReady, preparedSetup449.SchoolId),
                    workspaceEpoch = _workspaceEpoch, documentGeneration = documentGeneration313
                }) + ";</script>";
            else if (databaseJson401.Length == 0 && streamedBytes720 == 0 && startupSeed447 is null &&
                !_demoWorkspace && !OfficialWorkspaceLocked && !_schoolWorkspaceReady &&
                !SchoolStorage.RecoveredWorkspace387 && string.IsNullOrEmpty(_workspaceRecovery290) &&
                SchoolInstallationProof476.FindManagedRoot(AppContext.BaseDirectory) is { } localRoot744)
            {
                var school = SchoolInstallationProof476.LocalOnlySchool744(localRoot744);
                if (school.Length > 0)
                {
                    SchoolInstallationProof476.AssertRuntimeSchool(localRoot744, school);
                    if (!string.IsNullOrEmpty(_schoolWorkspace) && _schoolWorkspace != school)
                        throw new InvalidDataException("مساحة المدرسة المختارة تختلف عن المدرسة المحلية المعتمدة.");
                    bootstrap += "<script>window.__schoolLocalIdentity744=" + JsonSerializer.Serialize(new {
                        protocol = 1, mode = "local-only", schoolId = school, pristine = true,
                        workspaceEpoch = _workspaceEpoch, documentGeneration = documentGeneration313
                    }) + ";</script>";
                }
            }
#endif
            var template = await templateTask715;
            RecordStartupPhase327("assets-ready", template.Length);
            var assembled = await Task.Run(() =>
            {
                var document = UiDocumentScripts356.InsertStartupAtHead(template, hostBootstrap, startupPayload403, bootstrap);
                return (Html: document, Bytes: Encoding.UTF8.GetByteCount(document));
            });
            var html = assembled.Html;
            _pageReady = false;
            RecordStartupPhase327("source-assigning", html.Length, assembled.Bytes);
            _webView.Source = new HtmlWebViewSource { Html = html, BaseUrl = AppNavigationPolicy.DocumentBaseUrl };
            RecordStartupPhase327("source-assigned");
            BeginStartupWatch250();
        }
        catch (Exception ex)
        {
            _webView.LazyBlobs723.Clear();
            RecordStartupPhase327("prepare-failed", error: ex);
            ClearStartupRecovery250();
#if DESKTOP_QA && WINDOWS
            File.WriteAllText(Path.Combine(SchoolStorage.AppDataDirectory, "webview-error253.txt"), "prepare: " + ex.ToString());
#endif
            OfferStartupOptions768("تعذر تجهيز النظام المحلي. نوع الخطأ: " + ex.GetType().Name + ". تستطيع إنقاذ الملفات أو إعادة المحاولة دون حذف قاعدة البيانات.", documentGeneration313);
        }
        finally { RecordStartupPhase327("prepare-end"); _loadLock.Release(); }
    }

    private Task? _readinessProbe719;
    private string _readinessGeneration719 = string.Empty;

    private Task MarkLocalDocumentLoadedAsync()
    {
        if (_pageReady || _nativeRecovery387 != null) return Task.CompletedTask;
        var generation = _documentReadiness313.Generation;
        if (_readinessGeneration719 == generation && _readinessProbe719 is { IsCompleted: false })
            return _readinessProbe719;
        _readinessGeneration719 = generation;
        return _readinessProbe719 = ProbeDocumentReady719Async(_webView, generation);
    }

    private async Task ProbeDocumentReady719Async(SchoolWebView view, string generation)
    {
        try
        {
            RecordStartupPhase327("readiness-probe", generation: generation);
            var result = NormalizeJavaScriptString(await view.EvaluateJavaScriptAsync(AppDocumentReadiness313.Probe(generation)).WaitAsync(TimeSpan.FromSeconds(5)));
            if (view == _webView && result.StartsWith("failed723:", StringComparison.Ordinal))
            {
                HandleStartupFailure723(generation, result[10..]);
                return;
            }
            var transfersComplete724 = true;
#if ANDROID
            transfersComplete724 = view.StartupTransfersComplete724(generation);
#endif
            if (view != _webView || _nativeRecovery387 != null || _startupFailedGeneration723 == generation || !transfersComplete724 || !_documentReadiness313.Accept(generation, result)) {
                RecordStartupPhase327(view != _webView ? "readiness-stale" : "readiness-not-ready", generation: generation);
#if DESKTOP_QA && WINDOWS
                File.WriteAllText(Path.Combine(SchoolStorage.AppDataDirectory, "webview-error253.txt"), "navigation completed but SchoolLogin was not ready");
#endif
                return;
            }
            _pageReady = true;
            RecordStartupPhase327("readiness-ready", generation: generation);
            ClearStartupRecovery250();
            _webView.Opacity = 1;
            _loading.IsVisible = false;
            _webView.InputTransparent = false;
            await OpenPendingNativeNotification250Async();
        }
        catch (Exception ex) { RecordStartupPhase327("readiness-failed", error: ex, generation: generation); }
    }

    private async void OnNavigated(object? sender, WebNavigatedEventArgs e)
    {
        if (e.Result != Microsoft.Maui.WebNavigationResult.Success ||
            sender != _webView || !AppNavigationPolicy.IsInitialDocument(e.Url) ||
            string.Equals(e.Url, "about:blank", StringComparison.OrdinalIgnoreCase)) return;
        // Ignore empty lifecycle documents; readiness belongs to the actual UI.
        var generation = _documentReadiness313.Generation;
        await MarkLocalDocumentLoadedAsync();
        if (!_pageReady || !_documentReadiness313.IsCurrent(generation)) return;
        // Mark the Android/native host independently from biometric availability.
        // Sync must never drop back to WebView fetch/CORS just because the device has no biometric sensor.
        try { await _webView.EvaluateJavaScriptAsync("window.__schoolNativeHost=true;"); } catch { }
        await UpdateBiometricAvailabilityAsync();
        await OpenPendingNativeNotification250Async();
    }

    private async void OnNavigating(object? sender, WebNavigatingEventArgs e)
    {
        var url = e.Url ?? string.Empty;

        // Every native command is canceled before awaiting any operation, even when
        // an older script sends a command this version does not implement.
        if (AppNavigationPolicy.IsAppCommand(url))
        {
            e.Cancel = true;
            DispatchAppCommand(url);
            return;
        }
        if (AppNavigationPolicy.IsInitialDocument(url)) return;

        // Authentication and sync return JSON through HttpClient. No request should
        // replace the packaged page with a file path, form submission or remote HTML.
        e.Cancel = true;
        if (url.StartsWith("tel:", StringComparison.OrdinalIgnoreCase) ||
            url.StartsWith("mailto:", StringComparison.OrdinalIgnoreCase) ||
            url.StartsWith("sms:", StringComparison.OrdinalIgnoreCase) ||
            url.StartsWith("https://wa.me/", StringComparison.OrdinalIgnoreCase) ||
            url.StartsWith("https://api.whatsapp.com/", StringComparison.OrdinalIgnoreCase))
        {
            try { await Launcher.Default.OpenAsync(url); } catch { }
        }
    }

    private void DispatchAppCommand(string url)
    {
        // Defer native work until the WebView event returns; avoid script reentrancy.
        Dispatcher.Dispatch(async () =>
        {
            try { await HandleAppCommandAsync(url); }
            catch(Exception ex) { await ShowJsToastAsync("تعذر تنفيذ العملية: " + ex.Message); }
        });
    }

    private static string JsText(string value) => "decodeURIComponent(escape(atob('" + Convert.ToBase64String(Encoding.UTF8.GetBytes(value)) + "')))";

    private async Task<Func<Task<bool>>> CapturePrintSessionAsync()
    {
        var view = _webView;
        const string identity = "JSON.stringify(window.currentUser&&currentUser.active!==false&&!currentUser.deletedAt?[String(currentUser.id??''),String(currentUser.role??''),String(currentUser.branchId??''),currentUser.isFullAdmin===true,String(currentUser.sessionVersion??''),String(window.__workspaceEpoch??''),String(window.__schoolUiGeneration313??''),String(window.db?.settings?.schoolCode||window.db?.v12?.tenant?.schoolId||'')]:null)";
        var initial = NormalizeJavaScriptString(await view.EvaluateJavaScriptAsync(identity));
        if (string.IsNullOrWhiteSpace(initial) || initial == "null" || view != _webView)
            throw new InvalidOperationException("سجّل الدخول بحساب مخوّل قبل إخراج المستند.");
        return async () =>
        {
            if (view != _webView) return false;
            try { return initial == NormalizeJavaScriptString(await view.EvaluateJavaScriptAsync(identity)) && view == _webView; }
            catch { return false; }
        };
    }

    private async Task HandleAppCommandAsync(string url)
    {
#if ANDROID || WINDOWS
        if (url is "schoolapp://ui-language742/ar" or "schoolapp://ui-language742/en")
        {
            SchoolUiLanguage742.Set(url.EndsWith("/en", StringComparison.Ordinal) ? "en" : "ar");
            return;
        }
        if (url.StartsWith("schoolapp://bootstrap-cancel724?", StringComparison.OrdinalIgnoreCase))
        {
            CancelNativeBootstrap724(url);
            return;
        }
#endif
        if (url.StartsWith("schoolapp://entry-ready768?", StringComparison.OrdinalIgnoreCase))
        {
            // A wake-up only. Readiness still requires the live WebView's own probe.
            if (_documentReadiness313.IsCurrent(GetQueryValue(url, "generation")) && _nativeRecovery387 == null)
                await MarkLocalDocumentLoadedAsync();
            return;
        }
        if (url.StartsWith("schoolapp://startup-failed723?", StringComparison.OrdinalIgnoreCase))
        {
            HandleStartupFailure723(GetQueryValue(url, "generation"), GetQueryValue(url, "code"));
            return;
        }
        if(url.StartsWith("schoolapp://workspace-",StringComparison.OrdinalIgnoreCase)){ await HandleWorkspaceCommandAsync(url); return; }
        if (url.Equals("schoolapp://session-recover-login", StringComparison.OrdinalIgnoreCase)) { await ReturnToLogin326Async(); return; }
        if (url.Equals("schoolapp://independent-restore574", StringComparison.OrdinalIgnoreCase))
        {
            await RestoreIndependent574Async(false);
            return;
        }
        if (url.Equals("schoolapp://hosted-recovery577", StringComparison.OrdinalIgnoreCase))
        {
            await RestoreHostedFromApp577Async();
            return;
        }
        if (url.Equals("schoolapp://native-recovery387", StringComparison.OrdinalIgnoreCase))
        {
            var manager = NormalizeJavaScriptString(await _webView.EvaluateJavaScriptAsync("String(!!(window.currentUser&&window.SchoolSetupCore?.manager(window.currentUser)))"));
            if (manager != "true") throw new InvalidOperationException("النسخة الكاملة من إعدادات الإدارة تحتاج حساب مدير المدرسة.");
            await ShowSchoolRecovery489Async();
            return;
        }
        if(!AllowWorkspaceCommand(url)){await ShowJsToastAsync("هذه الوظيفة متاحة لحساب المدرسة فقط، وليست للبيانات التجريبية.");return;}
        if(url.StartsWith("schoolapp://approved-snapshot489?",StringComparison.OrdinalIgnoreCase)){await HandleApprovedSnapshot489Async(url);return;}
        if(url.StartsWith("schoolapp://hosted-school489?",StringComparison.OrdinalIgnoreCase)){await HandleHosted489Async(url);return;}
        if(url.StartsWith("schoolapp://school-hybrid435?",StringComparison.OrdinalIgnoreCase)){await HandleHybrid435Async(url);return;}
        if(url.StartsWith("schoolapp://school-license417?",StringComparison.OrdinalIgnoreCase)){await HandleSchoolLicense417Async(url);return;}
        if(url.StartsWith("schoolapp://login-remember406?",StringComparison.OrdinalIgnoreCase)){await HandleRememberedLogin406Async(url);return;}
        if(url.StartsWith("schoolapp://staff-device406?",StringComparison.OrdinalIgnoreCase)){await HandleStaffDevice406Async(url);return;}
        if(url.StartsWith("schoolapp://sync-health?",StringComparison.OrdinalIgnoreCase)){await HandleFastHealthAsync(url);return;}
        if(url.StartsWith("schoolapp://sync-background611?",StringComparison.OrdinalIgnoreCase)){await HandleSyncWake611Async(url);return;}
        if (url.Equals("schoolapp://session-clear", StringComparison.OrdinalIgnoreCase))
        {
            StopSyncWake611();
            SecureStorage.Default.Remove(NativeSessionCredentialKey);
            try { await _webView.EvaluateJavaScriptAsync("window.__schoolNativeSession=null;window.__schoolSessionPersist=null;"); } catch { }
            return;
        }
        if (url.Equals("schoolapp://session-set", StringComparison.OrdinalIgnoreCase))
        {
            var sessionJson = await ReadUtf8JavaScriptAsync("JSON.stringify(window.__schoolSessionPersist||null)");
            if (string.IsNullOrWhiteSpace(sessionJson) || sessionJson.Length > 16384)
                throw new InvalidDataException("بيانات جلسة الدخول غير صالحة.");
            using var sessionDocument = JsonDocument.Parse(sessionJson);
            var root = sessionDocument.RootElement;
            if (root.ValueKind != JsonValueKind.Object ||
                !root.TryGetProperty("username", out var usernameNode) || usernameNode.ValueKind != JsonValueKind.String ||
                !root.TryGetProperty("password", out var passwordNode) || passwordNode.ValueKind != JsonValueKind.String ||
                !root.TryGetProperty("userId", out var userIdNode) || userIdNode.ValueKind != JsonValueKind.String ||
                !root.TryGetProperty("schoolId", out var schoolIdNode) || schoolIdNode.ValueKind != JsonValueKind.String)
                throw new InvalidDataException("بيانات جلسة الدخول ناقصة.");
            var username = (usernameNode.GetString() ?? string.Empty).Trim();
            var password = passwordNode.GetString() ?? string.Empty;
            var userId = userIdNode.GetString() ?? string.Empty;
            var schoolId = schoolIdNode.GetString() ?? string.Empty;
            if (username.Length is < 1 or > 200 || password.Length is < 1 or > 4096 || userId.Length > 200 || schoolId.Length > 200)
                throw new InvalidDataException("بيانات جلسة الدخول خارج الحدود المسموحة.");
            var validSession = NormalizeJavaScriptString(await _webView.EvaluateJavaScriptAsync(
                "String(!!window.currentUser&&String(currentUser.username||'')===" + JsonSerializer.Serialize(username) +
                "&&String(currentUser.id||'')===" + JsonSerializer.Serialize(userId) +
                "&&String((window.db?.settings?.schoolCode||window.db?.settings?.syncV6?.schoolId||window.db?.v12?.tenant?.schoolId||''))===" + JsonSerializer.Serialize(schoolId) + ")"));
            if (validSession != "true") throw new InvalidOperationException("تعذر اعتماد جلسة الدخول الحالية.");
            SchoolDataBinding476.RequireCurrentSchool(schoolId);
            await SecureStorage.Default.SetAsync(NativeSessionCredentialKey, JsonSerializer.Serialize(new { userId, username, password, schoolId }));
            if(_accountWorkspace495.Length==0 && !_demoWorkspace && string.Equals(_schoolWorkspace,schoolId,StringComparison.OrdinalIgnoreCase))
                RememberManagerFile720(WorkspaceFileName,schoolId,username,userId);
            _skipSessionRestore326 = false;
            await _webView.EvaluateJavaScriptAsync("window.__schoolSessionPersist=null;");
            return;
        }
        if (url.StartsWith("schoolapp://print", StringComparison.OrdinalIgnoreCase))
        {
            var authorize = await CapturePrintSessionAsync();
            var requestId = GetQueryValue(url, "id");
            if (string.IsNullOrWhiteSpace(requestId) || requestId.Length > 100) throw new InvalidDataException("طلب الطباعة غير صالح.");
            var selector = "window.__schoolPrintRequest635?.id===" + JsonSerializer.Serialize(requestId) + "&&String(currentUser?.id??'')===window.__schoolPrintRequest635.actor&&String(window.__workspaceEpoch??'')===window.__schoolPrintRequest635.epoch";
            var html = await ReadUtf8JavaScriptAsync("(" + selector + ")?window.__schoolPrintRequest635.html:''");
            if (NormalizeJavaScriptString(await _webView.EvaluateJavaScriptAsync("String(" + selector + ")")) != "true" || !await authorize()) throw new InvalidOperationException("تغيرت جلسة المستند.");
            await _webView.EvaluateJavaScriptAsync("if(" + selector + ")delete window.__schoolPrintRequest635;");
            SchoolPrintLayout.Validate(html);
            var title = GetQueryValue(url, "title");
#if WINDOWS
            const string preview = "معاينة قبل الطباعة", direct = "طباعة مباشرة (الطابعة الافتراضية)", selectPrinter = "اختيار طابعة", save = "حفظ PDF", share = "مشاركة PDF";
            var choice = await LocalizedActions742("إخراج المستند", "إلغاء", null, preview, direct, selectPrinter, save, share);
            if (!await authorize()) return;
            if (choice == direct || choice == preview || choice == selectPrinter)
            {
                try
                {
                    if (choice == direct)
                    {
                        await SchoolPrintService.PrintToDefaultAsync(html, title, authorize);
                        if (await authorize()) await ShowJsToastAsync("أُرسل المستند إلى الطابعة الافتراضية.");
                    }
                    else await SchoolPrintService.PrintAsync(html, title, choice == selectPrinter, authorize);
                }
                catch (Exception error)
                {
                    if (await authorize()) await LocalizedAlert742("تعذر إكمال الطباعة", error.Message, "إغلاق");
                }
            }
            else if (choice == save || choice == share)
            {
                var path = await SchoolPdfService.CreateAsync(html, title, authorize);
                try
                {
                    if (!await authorize()) return;
                    if (choice == share)
                        await Share.Default.RequestAsync(new ShareFileRequest { Title = "مستند المدرسة", File = new ShareFile(path, "application/pdf") });
                    else
                    {
                        var result = await DownloadService.SaveAsync(Path.GetFileName(path), "application/pdf", await File.ReadAllBytesAsync(path));
                        if (!result.Success) throw new IOException(result.Message);
                        if (await authorize()) await ShowJsToastAsync(result.Message);
                    }
                }
                finally { if (choice != share) try { File.Delete(path); } catch { } }
            }
#else
            await SchoolPrintService.PrintAsync(html, title, false, authorize);
#endif
            return;
        }
        if (url.StartsWith("schoolapp://document-export", StringComparison.OrdinalIgnoreCase))
        {
            var key = await ReadUtf8JavaScriptAsync("String(window.__schoolDocumentRequest?.id||'')");
            try
            {
                var authorize = await CapturePrintSessionAsync();
                var html = await ReadUtf8JavaScriptAsync("window.__schoolDocumentRequest?.html||''");
                if (!await authorize()) return;
                if (string.IsNullOrEmpty(html)) throw new InvalidDataException("لا توجد شهادة جاهزة للتصدير.");
                var title = GetQueryValue(url, "title");
#if WINDOWS
                var path = await SchoolPdfService.CreateAsync(html, title, authorize);
#else
                var encoded = await ReadJavaScriptStringInChunksAsync("window.__schoolDocumentRequest?.base64||''");
                var pdf = Convert.FromBase64String(encoded);
                if (pdf.Length < 100 || pdf.Length > 80 * 1024 * 1024 || Encoding.ASCII.GetString(pdf, 0, 5) != "%PDF-") throw new InvalidDataException("ملف PDF غير صالح.");
                var folder = Path.Combine(FileSystem.Current.CacheDirectory, "documents", Guid.NewGuid().ToString("N")); Directory.CreateDirectory(folder);
                var safeTitle = string.Join("_", title.Split(Path.GetInvalidFileNameChars()));
                if (safeTitle.Length > 100) safeTitle = safeTitle.Substring(0, 100);
                var path = Path.Combine(folder, safeTitle + ".pdf");
                await File.WriteAllBytesAsync(path, pdf);
#endif
#if DESKTOP_QA
                if (GetQueryValue(url, "mode") == "qa")
                {
                    await _webView.EvaluateJavaScriptAsync("window.SchoolDocuments?.exported(" + JsText(key) + ",true," + JsText(path) + ");");
                    return;
                }
#endif
                if (!await authorize()) { try { File.Delete(path); } catch { } return; }
                string message;
                if (GetQueryValue(url, "mode") == "share")
                {
                    await Share.Default.RequestAsync(new ShareFileRequest { Title = title, File = new ShareFile(path, "application/pdf") });
                    message = "تم فتح قائمة المشاركة. اختر المستلم وأكمل الإرسال.";
                }
                else
                {
                    var result = await DownloadService.SaveAsync(Path.GetFileName(path), "application/pdf", await File.ReadAllBytesAsync(path));
                    message = result.Message;
                    if (!result.Success) throw new InvalidOperationException(message);
                }
                await _webView.EvaluateJavaScriptAsync("window.SchoolDocuments?.exported(" + JsText(key) + ",true," + JsText(message) + ");");
            }
            catch (Exception e)
            {
                await _webView.EvaluateJavaScriptAsync("window.SchoolDocuments?.exported(" + JsText(key) + ",false," + JsText(e.Message) + ");");
            }
            return;
        }
#if ANDROID || WINDOWS
        if (url.StartsWith("schoolapp://notifications-permission", StringComparison.OrdinalIgnoreCase))
        {
#if ANDROID
            var loggedIn = NormalizeJavaScriptString(await _webView.EvaluateJavaScriptAsync("String(!!(window.currentUser&&currentUser.active!==false))"));
            if (loggedIn == "true") await SchoolNotificationService.RequestPermissionAsync();
#endif
            return;
        }
        if (url.StartsWith("schoolapp://notifications-poll", StringComparison.OrdinalIgnoreCase))
        { await SchoolNotificationService.PollAsync(); return; }
        if (url.StartsWith("schoolapp://notifications-settings", StringComparison.OrdinalIgnoreCase))
        {
#if ANDROID
            var activity = Platform.CurrentActivity ?? throw new InvalidOperationException("تعذر فتح إعدادات الهاتف.");
            var intent = OperatingSystem.IsAndroidVersionAtLeast(26)
                ? new Android.Content.Intent(Android.Provider.Settings.ActionAppNotificationSettings).PutExtra(Android.Provider.Settings.ExtraAppPackage, activity.PackageName)
                : new Android.Content.Intent(Android.Provider.Settings.ActionApplicationDetailsSettings, Android.Net.Uri.Parse("package:" + activity.PackageName));
            activity.StartActivity(intent);
#else
            await ShowJsToastAsync("تظهر إشعارات المدرسة في أعلى النظام على الكمبيوتر.");
#endif
            return;
        }
        if (url.StartsWith("schoolapp://notifications-dismiss", StringComparison.OrdinalIgnoreCase))
        {
            var ids = await ReadUtf8JavaScriptAsync("JSON.stringify(window.__schoolReadNoticeIds||null)");
            await SchoolNotificationService.DismissReadAsync(ids); return;
        }
        if (url.StartsWith("schoolapp://notification-opened", StringComparison.OrdinalIgnoreCase))
        {
#if ANDROID
            var openedId = await ReadUtf8JavaScriptAsync("String(window.__schoolNotificationOpened292||'')");
            if (openedId == Preferences.Default.Get(MainActivity.PendingNotificationIdKey, ""))
            {
                Preferences.Default.Remove(MainActivity.PendingNotificationOpenKey);
                Preferences.Default.Remove(MainActivity.PendingNotificationIdKey);
                Preferences.Default.Remove(MainActivity.NotificationSchoolExtra);
                Preferences.Default.Remove(MainActivity.NotificationUserExtra);
            }
#endif
            return;
        }
        if (url.StartsWith("schoolapp://notifications-clear", StringComparison.OrdinalIgnoreCase))
        {
            Interlocked.Increment(ref _notificationRequestGeneration404);
            await SchoolNotificationService.ClearAsync(); return;
        }
        if (url.StartsWith("schoolapp://notifications-configure", StringComparison.OrdinalIgnoreCase))
        {
            var notificationGeneration = Interlocked.Increment(ref _notificationRequestGeneration404);
            var notificationView = _webView; var notificationDocument = _documentReadiness313.Generation;
            var notificationWorkspace = _workspaceEpoch;
            var json = await ReadUtf8JavaScriptAsync("JSON.stringify(window.__schoolNotificationSession||null)");
            var valid = NormalizeJavaScriptString(await _webView.EvaluateJavaScriptAsync("String(window.SchoolNativeServices?.isNotificationSessionCurrent404(" + JsonSerializer.Serialize(json) + ")===true)"));
            if (valid == "true" && notificationGeneration == Interlocked.Read(ref _notificationRequestGeneration404) &&
                notificationWorkspace == _workspaceEpoch && ReferenceEquals(notificationView, _webView) &&
                _documentReadiness313.IsCurrent(notificationDocument)) await SchoolNotificationService.ConfigureAsync(json);
            return;
        }
        if (url.StartsWith("schoolapp://backup-pick", StringComparison.OrdinalIgnoreCase) || url.StartsWith("schoolapp://pick-backup-folder", StringComparison.OrdinalIgnoreCase))
        {
            if (_manualBackupBusy406) { await ShowJsToastAsync("نافذة حفظ النسخة مفتوحة؛ أكمل اختيار المكان أولًا."); return; }
            _manualBackupBusy406 = true;
            try
            {
            if (!await IsManagementSessionAsync()) throw new InvalidOperationException("النسخ الكامل متاح للإدارة فقط.");
            var view406 = _webView; var epoch406 = _workspaceEpoch; var generation406 = _documentReadiness313.Generation;
            var directory406 = SchoolStorage.AppDataDirectory; var file406 = WorkspaceFileName;
            bool Current406() => view406 == _webView && epoch406 == _workspaceEpoch && directory406 == SchoolStorage.AppDataDirectory && file406 == WorkspaceFileName && _documentReadiness313.IsCurrent(generation406);
            if (!Current406()) throw new InvalidOperationException("تغيرت مساحة النسخ الاحتياطي.");
            var school406 = (await ReadUtf8JavaScriptAsync("String(window.db?.settings?.schoolCode||window.db?.v12?.tenant?.schoolId||'')")).ToUpperInvariant();
            var path406 = SchoolSqliteWorkspaceStore.DatabasePath(directory406, file406);
            await AutomaticBackupService.ChooseStagedAsync(url.Contains("folder", StringComparison.OrdinalIgnoreCase), school406 == "" ? "local" : school406,
                async () =>
                {
                    if (!Current406() || !await IsManagementSessionAsync()) throw new InvalidOperationException("تغير حساب النسخ الاحتياطي.");
                    await FlushDatabaseAsync();
                    if (!Current406()) throw new InvalidOperationException("تغيرت مساحة النسخ الاحتياطي.");
                    return await StagePortableBackupAsync(path406, school406, Current406);
                }, Current406);
            await UpdateBackupStatusAsync();
            }
            finally { _manualBackupBusy406 = false; }
            return;
        }
        if (url.StartsWith("schoolapp://backup-policy", StringComparison.OrdinalIgnoreCase))
        {
            if (!await IsManagementSessionAsync()) return;
            var value = NormalizeJavaScriptString(await _webView.EvaluateJavaScriptAsync("String(window.__schoolBackupInterval||10)"));
            if (int.TryParse(value, out var interval)) AutomaticBackupService.SetInterval(interval);
            await UpdateBackupStatusAsync(); return;
        }
        if (url.StartsWith("schoolapp://attachment-bulk-", StringComparison.OrdinalIgnoreCase))
        {
            await BulkAttachmentCommand597Async(url); return;
        }
        if (url.StartsWith("schoolapp://attachment-pick", StringComparison.OrdinalIgnoreCase))
        {
            if (NormalizeJavaScriptString(await _webView.EvaluateJavaScriptAsync("String(!!window.SchoolStudentFiles?.canPick?.())")) != "true") return;
            var request = await ReadUtf8JavaScriptAsync("JSON.stringify(window.__schoolAttachmentRequest||{})");
            using var doc = JsonDocument.Parse(request);
            var root = doc.RootElement;
            var maximum = root.TryGetProperty("maxFileBytes", out var maxValue) && maxValue.TryGetInt32(out var parsedMaximum) ? parsedMaximum : 5 * 1024 * 1024;
            var allowed = root.TryGetProperty("allowedMimes", out var allowedValue) && allowedValue.ValueKind == JsonValueKind.Array
                ? allowedValue.EnumerateArray().Select(value => value.GetString() ?? "").Where(value => !string.IsNullOrWhiteSpace(value)).ToArray()
                : Array.Empty<string>();
            var requestId = root.GetProperty("id").GetString()!;
            var compressImages = !root.TryGetProperty("compressImages", out var compressValue) || compressValue.ValueKind != JsonValueKind.False;
            string? result;
            try { result = await StudentAttachmentService.PickAsync(requestId, maximum, allowed, compressImages); }
            catch (Exception ex) { result = JsonSerializer.Serialize(new { requestId, error = ex is InvalidDataException ? ex.Message : "تعذر قراءة المرفق أو انتهت مهلة القراءة. اختر الملف مجدداً أو جرّب نسخة أصغر." }); }
            result ??= JsonSerializer.Serialize(new { requestId, cancelled = true });
            if (result != null) await SendAttachmentToPageAsync(result);
            return;
        }
        if (url.StartsWith("schoolapp://attachment-open", StringComparison.OrdinalIgnoreCase))
        {
            if (NormalizeJavaScriptString(await _webView.EvaluateJavaScriptAsync("String(!!window.SchoolStudentFiles?.canOpen())")) != "true") return;
            var json = await ReadUtf8JavaScriptAsync("JSON.stringify(window.__schoolAttachmentOpen||{})");
            await StudentAttachmentService.OpenAsync(json); return;
        }
        if (url.StartsWith("schoolapp://backup-stop", StringComparison.OrdinalIgnoreCase))
        {
            if (!await IsManagementSessionAsync()) return;
            AutomaticBackupService.Stop(); await UpdateBackupStatusAsync(); return;
        }
        if (url.StartsWith("schoolapp://backup-status", StringComparison.OrdinalIgnoreCase))
        {
            if (await IsManagementSessionAsync()) await UpdateBackupStatusAsync();
            return;
        }
#endif
        if (url.Equals("schoolapp://reload", StringComparison.OrdinalIgnoreCase))
        {
            if (_reloadingApplicationHtml) return;
            _reloadingApplicationHtml = true;
            try { await FlushDatabaseAsync(); await LoadApplicationHtmlAsync(); }
            finally { _reloadingApplicationHtml = false; }
            return;
        }

        if (url.StartsWith("schoolapp://exit", StringComparison.OrdinalIgnoreCase))
        {
            await _webView.EvaluateJavaScriptAsync("window.SchoolAutoSync?.pause();window.SchoolSession250?.clear();document.activeElement?.blur();");
            await FlushDatabaseAsync();
            if (_saveTask != null) await _saveTask;
#if ANDROID
            SecureStorage.Default.Remove(NativeSessionCredentialKey);
            if (!_demoWorkspace) { Interlocked.Increment(ref _notificationRequestGeneration404); await SchoolNotificationService.ClearAsync(); }
            _pageReady = false; _demoWorkspace = false; _demoRole = ""; _parentLogin290 = "null";
            _workspaceEpoch = Guid.NewGuid().ToString("N");
            _verifiedOfficialUser = ""; _verifiedOfficialSchool = ""; _verifiedOfficialManager495 = false;
            await LoadApplicationHtmlAsync();
            Platform.CurrentActivity?.MoveTaskToBack(true);
#else
            Application.Current?.Quit();
#endif
            return;
        }

        if (url.StartsWith("schoolapp://portal-biometric-", StringComparison.OrdinalIgnoreCase))
        {

            await HandlePortalBiometricAsync(url);
            return;
        }

        if (url.StartsWith("schoolapp://biometric", StringComparison.OrdinalIgnoreCase))
        {

            await AuthenticateBiometricAsync();
            return;
        }

        if (url.StartsWith("schoolapp://asset-save", StringComparison.OrdinalIgnoreCase))
        {

            var name = GetQueryValue(url, "name");
            if (!string.IsNullOrWhiteSpace(name))
                await SaveBundledAssetAsync(name);
            return;
        }

        if (url.StartsWith("schoolapp://asset", StringComparison.OrdinalIgnoreCase))
        {

            var name = GetQueryValue(url, "name");
            if (!string.IsNullOrWhiteSpace(name))
                await OpenBundledAssetAsync(name);
            return;
        }

        if (url.StartsWith("schoolapp://pick-workbook", StringComparison.OrdinalIgnoreCase))
        {

            var kind = GetQueryValue(url, "kind");
            await PickWorkbookAsync(string.IsNullOrWhiteSpace(kind) ? "staff" : kind);
            return;
        }

        if (url.StartsWith("schoolapp://pick-file", StringComparison.OrdinalIgnoreCase))
        {

            var kind = GetQueryValue(url, "kind");
            await PickGenericFileAsync(kind, GetQueryValue(url, "source"));
            return;
        }

        if (url.StartsWith("schoolapp://download-xlsx", StringComparison.OrdinalIgnoreCase))
        {
            await SavePendingWorkbookAsync(GetQueryValue(url, "name"), GetQueryValue(url, "id"));
            return;
        }

        if (url.StartsWith("schoolapp://save-request", StringComparison.OrdinalIgnoreCase) || url.StartsWith("schoolapp://download", StringComparison.OrdinalIgnoreCase))
        {

            var name = GetQueryValue(url, "name");
            var mime = GetQueryValue(url, "mime");
            await SavePendingBase64Async(name, mime);
            return;
        }

        if (url.StartsWith("schoolapp://db-save", StringComparison.OrdinalIgnoreCase))
        {

            await SaveNativeDatabaseAsync(GetQueryValue(url, "seq"), GetQueryValue(url, "generation"));
            return;
        }

        if (url.StartsWith("schoolapp://sync-http", StringComparison.OrdinalIgnoreCase))
        {

            await HandleNativeSyncAsync(GetQueryValue(url, "id"));
            return;
        }

        if (url.StartsWith("schoolapp://backup-export", StringComparison.OrdinalIgnoreCase))
        {

            await ExportPasswordFreeBackupAsync(GetQueryValue(url, "name"));
            return;
        }

        if (url.StartsWith("schoolapp://backup-restore", StringComparison.OrdinalIgnoreCase))
        {

            await RestorePasswordFreeBackupAsync();
            return;
        }

        if (url.StartsWith("schoolapp://share-text", StringComparison.OrdinalIgnoreCase))
        {

            var text = GetQueryValue(url, "text");
            if (!string.IsNullOrWhiteSpace(text))
            {
                try
                {
                    await Microsoft.Maui.ApplicationModel.DataTransfer.Share.Default.RequestAsync(
                        new Microsoft.Maui.ApplicationModel.DataTransfer.ShareTextRequest
                        {
                            Title = "طلب تفعيل نظام إدارة المدارس",
                            Text = text
                        });
                }
                catch { }
            }
            return;
        }

        if (url.StartsWith("schoolapp://query-page?", StringComparison.OrdinalIgnoreCase)) { await HandleQueryPage326Async(url); return; }
        // Unknown commands never become file:// navigations.
    }

#if ANDROID || WINDOWS
    private async Task<bool> IsManagementSessionAsync() => NormalizeJavaScriptString(await _webView.EvaluateJavaScriptAsync("String(!!(window.SchoolWorkspaceCore&&SchoolWorkspaceCore.admin(window.currentUser)))")) == "true";
    private IReadOnlyList<FileResult>? _bulkFiles597;
    private string _bulkId597="";
    private bool _bulkBusy597;
    private async Task BulkAttachmentCommand597Async(string url)
    {
        if (!Uri.TryCreate(url,UriKind.Absolute,out var uri)) return;
        var query=uri.Query.TrimStart('?').Split('&').Select(x=>x.Split('=',2)).Where(x=>x.Length==2).ToDictionary(x=>x[0],x=>Uri.UnescapeDataString(x[1]));
        if(!query.TryGetValue("id",out var id)||id.Length>100||!System.Text.RegularExpressions.Regex.IsMatch(id,"^BULK597-[A-Za-z0-9-]+$"))return;
        if(uri.Host=="attachment-bulk-clear597"){if(id==_bulkId597){_bulkFiles597=null;_bulkId597="";}return;}
        if(_bulkBusy597)return;
        var view=_webView;var epoch=_workspaceEpoch;var generation=_documentReadiness313.Generation;
        var pick=uri.Host=="attachment-bulk-pick597";var index=-1;
        if(!pick&&(uri.Host!="attachment-bulk-read597"||!query.TryGetValue("index",out var raw)||!int.TryParse(raw,out index)||index<0))return;
        var guard="String(!!window.SchoolStudentFiles?.bulkNativeAllowed597?.("+JsonSerializer.Serialize(id)+","+(pick?"null":index.ToString(System.Globalization.CultureInfo.InvariantCulture))+"))";
        async Task<bool> Current597()=>view==_webView&&epoch==_workspaceEpoch&&_documentReadiness313.IsCurrent(generation)&&NormalizeJavaScriptString(await view.EvaluateJavaScriptAsync(guard))=="true";
        if(!await Current597())return;
        _bulkBusy597=true;
        try
        {
            if(pick)
            {
                _bulkFiles597=null;_bulkId597="";
                var files=await StudentAttachmentService.PickBulk597Async();
                if(!await Current597())return;
                _bulkFiles597=files;_bulkId597=id;
                await view.EvaluateJavaScriptAsync("SchoolStudentFiles.bulkPreview597("+JsonSerializer.Serialize(id)+","+JsonSerializer.Serialize(files.Select(f=>new{name=Path.GetFileName(f.FileName)}))+");");
            }
            else
            {
                if(id!=_bulkId597||_bulkFiles597 is null||index>=_bulkFiles597.Count)throw new InvalidDataException("أعد اختيار ملفات الدفعة.");
                var payload=await StudentAttachmentService.ReadBulk597Async(_bulkFiles597[index],id,index);
                if(!await Current597())return;
                await SendBulkAttachment597Async(payload,view,id,index,Current597);
            }
        }
        catch(Exception ex)
        {
            if(await Current597()){
                var error=ex is InvalidDataException?ex.Message:"تعذر اختيار أو قراءة المرفق.";
                if(pick)await view.EvaluateJavaScriptAsync("SchoolStudentFiles.bulkPreview597("+JsonSerializer.Serialize(id)+",[],"+JsonSerializer.Serialize(error)+");");
                else await SendBulkAttachment597Async(JsonSerializer.Serialize(new{requestId=id,index,error}),view,id,index,Current597);
            }
        }
        finally{_bulkBusy597=false;}
    }
    private async Task SendBulkAttachment597Async(string json,SchoolWebView view,string id,int index,Func<Task<bool>> current)
    {
        if(!await current())return;
        var token=JsonSerializer.Serialize(id+"-"+index);
        var guard="window.SchoolStudentFiles?.bulkNativeAllowed597?.("+JsonSerializer.Serialize(id)+","+index+")";
        // Do not reuse the single-file chunk buffer. A document switch or
        // cancelled batch invalidates every subsequent transfer chunk.
        await view.EvaluateJavaScriptAsync("if("+guard+")window.__bulkIncoming597={token:"+token+",parts:[]};");
        try
        {
            // Windows WebView2 round-trips dominate bulk transfer time for
            // uncompressed images. Retain the existing per-part session and
            // request guards while sending moderately larger, bounded chunks.
#if WINDOWS
            const int chunkSize597=128000;
#else
            const int chunkSize597=48000;
#endif
            for(var offset=0;offset<json.Length;offset+=chunkSize597)
            {
                if(!await current())return;
                await view.EvaluateJavaScriptAsync("if("+guard+"&&window.__bulkIncoming597?.token==="+token+")window.__bulkIncoming597.parts.push("+JsonSerializer.Serialize(json.Substring(offset,Math.Min(chunkSize597,json.Length-offset)))+");");
            }
            if(await current())await view.EvaluateJavaScriptAsync("if("+guard+"&&window.__bulkIncoming597?.token==="+token+")SchoolStudentFiles.picked(JSON.parse(window.__bulkIncoming597.parts.join('')));");
        }
        finally
        {
            try{await view.EvaluateJavaScriptAsync("if(window.__bulkIncoming597?.token==="+token+")delete window.__bulkIncoming597;");}catch{}
        }
    }
    private async Task SendAttachmentToPageAsync(string json)
    {
        // Transfer bounded JSON text chunks without a second whole-file Base64 copy.
        var value = json;
        await _webView.EvaluateJavaScriptAsync("window.__schoolAttachmentIncoming=[];");
        for (var offset = 0; offset < value.Length; offset += 48000)
            await _webView.EvaluateJavaScriptAsync("window.__schoolAttachmentIncoming.push(" + JsonSerializer.Serialize(value.Substring(offset, Math.Min(48000, value.Length - offset))) + ");");
        await _webView.EvaluateJavaScriptAsync("try{SchoolStudentFiles.picked(JSON.parse(window.__schoolAttachmentIncoming.join(\"\")));}finally{delete window.__schoolAttachmentIncoming;}");
    }
    private Task UpdateBackupStatusAsync() => _webView.EvaluateJavaScriptAsync("if(window.SchoolWorkspace)SchoolWorkspace.backupStatus(" + JsonSerializer.Serialize(new { enabled = AutomaticBackupService.Enabled, interval = AutomaticBackupService.Interval, message = AutomaticBackupService.Message }) + ");");
#endif

    private async Task UpdateBiometricAvailabilityAsync()
    {
        try
        {
            var available = BiometricService.IsAvailable();
            var script = "window.__schoolNativeHost=true;window.__v11BiometricAvailable=" + (available ? "true" : "false") + ";if(window.SchoolLogin)window.SchoolLogin.refresh();if(window.v11RefreshBiometricButton)window.v11RefreshBiometricButton();if(window.v139DedupeMenu)window.v139DedupeMenu();";
            await _webView.EvaluateJavaScriptAsync(script);
        }
        catch { }
    }

    private async Task AuthenticateBiometricAsync()
    {
        try
        {
            var result = await BiometricService.AuthenticateAsync();
            var script = "if(window.v11OnBiometricResult)window.v11OnBiometricResult(" +
                         (result.Success ? "true" : "false") + "," + JsonSerializer.Serialize(result.Message) + ");else if(window.schoolV12OnBiometricResult)window.schoolV12OnBiometricResult(" +
                         (result.Success ? "true" : "false") + "," + JsonSerializer.Serialize(result.Message) + ");";
            await _webView.EvaluateJavaScriptAsync(script);
        }
        catch (Exception ex)
        {
            var script = "if(window.v11OnBiometricResult)window.v11OnBiometricResult(false," + JsonSerializer.Serialize("تعذر تشغيل البصمة: " + ex.Message) + ");else if(window.schoolV12OnBiometricResult)window.schoolV12OnBiometricResult(false," + JsonSerializer.Serialize("تعذر تشغيل البصمة: " + ex.Message) + ");";
            try { await _webView.EvaluateJavaScriptAsync(script); } catch { }
        }
    }


    private async Task PortalBiometricMessageAsync(string message)
    {
        await _webView.EvaluateJavaScriptAsync("if(window.SchoolLogin)window.SchoolLogin.onNativeMessage(" + JsonSerializer.Serialize(message) + ");");
        await _webView.EvaluateJavaScriptAsync("if(window.SchoolSecurity)window.SchoolSecurity.message(" + JsonSerializer.Serialize(message) + ");");
    }

    private async Task UpdateBiometricStatusAsync()
    {
        var identity = await ReadUtf8JavaScriptAsync("JSON.stringify(window.SchoolSecurity?SchoolSecurity.identity():{})");
        var saved = await SecureStorage.Default.GetAsync(BiometricCredentialKey);
        var enabled = false;
        if (!string.IsNullOrEmpty(saved))
        {
            try
            {
                using var current = JsonDocument.Parse(identity); using var stored = JsonDocument.Parse(saved);
                enabled = new[] { "username", "school", "endpoint" }.All(k => current.RootElement.TryGetProperty(k, out var a) && stored.RootElement.TryGetProperty(k, out var b) && a.GetString() == b.GetString());
            }
            catch (JsonException) { }
        }
        await _webView.EvaluateJavaScriptAsync("if(window.SchoolSecurity)SchoolSecurity.status(" + JsonSerializer.Serialize(new { available = BiometricService.IsAvailable(), enabled }) + ");");
    }

    private async Task HandlePortalBiometricAsync(string url)
    {
        if (_portalBiometricBusy) return;
        _portalBiometricBusy = true;
        try
        {
            if (url.StartsWith("schoolapp://portal-biometric-status", StringComparison.OrdinalIgnoreCase))
            { await UpdateBiometricStatusAsync(); return; }
            if (url.StartsWith("schoolapp://portal-biometric-settings", StringComparison.OrdinalIgnoreCase))
            {
#if ANDROID
                var activity = Platform.CurrentActivity ?? throw new InvalidOperationException("تعذر فتح إعدادات الجهاز.");
                var action = OperatingSystem.IsAndroidVersionAtLeast(30) ? Android.Provider.Settings.ActionBiometricEnroll : Android.Provider.Settings.ActionSecuritySettings;
                try { activity.StartActivity(new Android.Content.Intent(action)); }
                catch (Android.Content.ActivityNotFoundException) { activity.StartActivity(new Android.Content.Intent(Android.Provider.Settings.ActionSecuritySettings)); }
#else
                await PortalBiometricMessageAsync("استخدم كلمة المرور على الكمبيوتر.");
#endif
                return;
            }
            if (url.StartsWith("schoolapp://portal-biometric-test", StringComparison.OrdinalIgnoreCase))
            { var test = await BiometricService.AuthenticateAsync(); await PortalBiometricMessageAsync(test.Message); return; }
            if (url.StartsWith("schoolapp://portal-biometric-forget", StringComparison.OrdinalIgnoreCase))
            {
                SecureStorage.Default.Remove(BiometricCredentialKey);
                await PortalBiometricMessageAsync("تم إلغاء بيانات الدخول بالبصمة على هذا الجهاز.");
                return;
            }
            var enrolling = url.StartsWith("schoolapp://portal-biometric-enroll", StringComparison.OrdinalIgnoreCase);
            string? credentialJson;
            if (enrolling)
            {
                credentialJson = await ReadUtf8JavaScriptAsync("JSON.stringify(window.__spBiometricEnrollment||null)");
                await _webView.EvaluateJavaScriptAsync("window.__spBiometricEnrollment=null;");
            }
            else credentialJson = await SecureStorage.Default.GetAsync(BiometricCredentialKey);
            if (string.IsNullOrWhiteSpace(credentialJson) || credentialJson == "null")
            {
                await PortalBiometricMessageAsync("سجّل الدخول بكلمة المرور ثم فعّل البصمة من أمان الحساب.");
                return;
            }
            using var doc = JsonDocument.Parse(credentialJson);
            var root = doc.RootElement;
            var username = root.GetProperty("username").GetString() ?? "";
            var password = root.GetProperty("password").GetString() ?? "";
            var school = root.GetProperty("school").GetString() ?? "";
            var endpoint = root.GetProperty("endpoint").GetString() ?? "";
            if (string.IsNullOrWhiteSpace(username) || string.IsNullOrEmpty(password))
                throw new InvalidDataException("بيانات البصمة غير مكتملة. سجل الدخول بكلمة المرور مجدداً.");
            if (enrolling && NormalizeJavaScriptString(await _webView.EvaluateJavaScriptAsync("String(!!window.currentUser&&currentUser.username===" + JsonSerializer.Serialize(username) + "&&String(db.settings.schoolCode)===" + JsonSerializer.Serialize(school) + ")")) != "true")
                throw new InvalidOperationException("تغيرت جلسة الحساب. سجّل الدخول مجدداً.");
            var result = await BiometricService.AuthenticateAsync();
            if (!result.Success) { await PortalBiometricMessageAsync(result.Message); return; }
            if (enrolling)
            {
                if (NormalizeJavaScriptString(await _webView.EvaluateJavaScriptAsync("String(!!window.currentUser&&currentUser.username===" + JsonSerializer.Serialize(username) + "&&String(db.settings.schoolCode)===" + JsonSerializer.Serialize(school) + ")")) != "true")
                    throw new InvalidOperationException("تغير الحساب أثناء التحقق. لم تُحفظ بيانات البصمة.");
                await SecureStorage.Default.SetAsync(BiometricCredentialKey, credentialJson);
                await PortalBiometricMessageAsync("تم تفعيل الدخول بالبصمة لهذا الحساب على جهازك.");
            }
            else
            {
                // Replay through normal account authentication: revoked devices, disabled users
                // and changed passwords must still be rejected by the school server.
                await _webView.EvaluateJavaScriptAsync("if(window.SchoolLogin)window.SchoolLogin.onNativeLogin(" +
                    JsonSerializer.Serialize(username) + "," + JsonSerializer.Serialize(password) + "," +
                    JsonSerializer.Serialize(school) + "," + JsonSerializer.Serialize(endpoint) + ");");
            }
        }
        catch (Exception ex) { await PortalBiometricMessageAsync("تعذر الدخول بالبصمة: " + ex.Message); }
        finally { _portalBiometricBusy = false; try { await UpdateBiometricStatusAsync(); } catch { } }
    }

    protected override bool OnBackButtonPressed()
    {
        if (_pageReady)
        {
            MainThread.BeginInvokeOnMainThread(async () =>
            {
                try
                {
                    await _webView.EvaluateJavaScriptAsync(
                        "(function(){try{" +
                        "if(window.SchoolBack){return window.SchoolBack.back();}" +
                        "if(window.v11HandleAndroidBack){return window.v11HandleAndroidBack();}" +
                        "if(window.schoolAndroidBack){return window.schoolAndroidBack();}" +
                        "return false;}catch(e){return false;}})();");
                }
                catch { }
            });
            return true;
        }

        return base.OnBackButtonPressed();
    }

    private async Task PickWorkbookAsync(string kind)
    {
        if (_workbookPickerBusy) return;
        _workbookPickerBusy = true;
        var view453 = _webView; var epoch453 = _workspaceEpoch; var generation453 = _documentReadiness313.Generation;
        var token453 = Guid.NewGuid().ToString("N");
        var guard453 = NativeImportRead453.CurrentContextScript("workbook", token453);
        bool Current453() => view453 == _webView && epoch453 == _workspaceEpoch && _documentReadiness313.IsCurrent(generation453);
        async Task<bool> SessionCurrent453() { if (!Current453()) return false; try { return NormalizeJavaScriptString(await view453.EvaluateJavaScriptAsync(guard453)) == "true" && Current453(); } catch (Exception context453) { System.Diagnostics.Trace.WriteLine("Import context unavailable: " + context453.GetType().Name); return false; } }
        try
        {
            await view453.EvaluateJavaScriptAsync(NativeImportRead453.BeginContextScript("workbook", token453));
            if (!Current453()) return;
            var file = await FilePicker.Default.PickAsync(new PickOptions
            {
                PickerTitle = kind == "grades" ? "اختر الدرجات الشهرية أو امتحان الفصل Excel" : kind is "results" or "historicalResults" ? "اختر كشف النتائج Excel" : kind == "students" ? "اختر كشف الطلاب Excel" : kind == "locations" ? "اختر ملف المواقع Excel" : kind == "fees" ? "اختر تعريفات الرسوم Excel" : "اختر ملف المعلمين والموظفين"
            });
            if (!await SessionCurrent453()) return;
            if (file is null) { await ShowWorkbookStatusAsync(kind, "cancelled", "تم إلغاء اختيار الملف.", guard453); return; }
            await ShowWorkbookStatusAsync(kind, "reading", "جارٍ قراءة الملف؛ يمكنك متابعة حالة الاستيراد هنا.", guard453);
            if (!await SessionCurrent453()) return;
            using var importTimeout453 = new CancellationTokenSource(TimeSpan.FromSeconds(60));
            var extension = Path.GetExtension(file.FileName ?? string.Empty).ToLowerInvariant();
            if (extension is not ".csv" and not ".xlsx") throw new InvalidDataException("الصيغة المدعومة هي XLSX أو CSV. احفظ ملف XLS القديم بصيغة XLSX أولاً.");
            await using var input453 = await file.OpenReadAsync();
            var bytes453 = await NativeImportRead453.ReadAsync(input453, NativeImportRead453.MaximumWorkbookBytes, "ملف الاستيراد", importTimeout453.Token);
            if (!await SessionCurrent453()) return;
            ExcelWorkbookReader.WorkbookPayload payload;
            if (extension == ".csv")
            {
                using var stream453 = new MemoryStream(bytes453, writable: false);
                using var reader453 = new StreamReader(stream453, Encoding.UTF8, true);
                var text453 = await reader453.ReadToEndAsync(importTimeout453.Token);
                payload = new ExcelWorkbookReader.WorkbookPayload
                {
                    FileName = file.FileName ?? "import.csv",
                    Sheets = new List<ExcelWorkbookReader.WorksheetPayload>
                    {
                        new()
                        {
                            Name = kind is "results" or "historicalResults" ? "كشف النتائج" : kind == "students" ? "الطلاب" : kind == "locations" ? "المواقع" : kind == "fees" ? "الرسوم" : "المعلمون",
                            Rows = await Task.Run(() => NativeImportRead453.ParseCsv(text453, importTimeout453.Token), importTimeout453.Token)
                        }
                    }
                };
            }
            else payload = await Task.Run(() => ExcelWorkbookReader.Read(bytes453, file.FileName ?? "workbook.xlsx", importTimeout453.Token), importTimeout453.Token);
            if (!await SessionCurrent453()) return;
            await ShowWorkbookStatusAsync(kind, "read", $"تمت قراءة {payload.Sheets.Count} ورقة من {file.FileName}.", guard453);
            if (!await SessionCurrent453()) return;
            await SendWorkbookToJavaScriptAsync(kind, payload, Current453, guard453);
            if (await SessionCurrent453()) await ShowWorkbookStatusAsync(kind, "delivered", "تم إرسال ملف Excel إلى شاشة الاستيراد. راجع المعاينة ثم اضغط اعتماد الاستيراد.", guard453);
        }
        catch (Exception ex)
        {
            if (await SessionCurrent453())
            {
                await ShowWorkbookStatusAsync(kind, "error", "تعذر قراءة الملف: " + ex.Message, guard453);
                await ShowJsToastAsync("تعذر قراءة الملف: " + ex.Message, guard453);
            }
        }
        finally
        {
            if (Current453()) try { await view453.EvaluateJavaScriptAsync(NativeImportRead453.ClearContextScript("workbook", token453)); }
            catch (Exception cleanup453) { System.Diagnostics.Trace.WriteLine("Import context cleanup deferred: " + cleanup453.GetType().Name); }
            _workbookPickerBusy = false;
        }
    }

    private bool _genericFilePickerBusy313;
    private async Task PickGenericFileAsync(string kind, string source = "file")
    {
        if (_genericFilePickerBusy313) return;
        _genericFilePickerBusy313 = true;
        var pickerWorkspaceEpoch = _workspaceEpoch;
        var pickerDocumentGeneration = _documentReadiness313.Generation;
        var pickerView453 = _webView; var token453 = Guid.NewGuid().ToString("N");
        var guard453 = NativeImportRead453.CurrentContextScript("file", token453);
        bool Current453() => pickerView453 == _webView && pickerWorkspaceEpoch == _workspaceEpoch && _documentReadiness313.IsCurrent(pickerDocumentGeneration);
        async Task<bool> SessionCurrent453() { if (!Current453()) return false; try { return NormalizeJavaScriptString(await pickerView453.EvaluateJavaScriptAsync(guard453)) == "true" && Current453(); } catch (Exception context453) { System.Diagnostics.Trace.WriteLine("File context unavailable: " + context453.GetType().Name); return false; } }
        try
        {
            await pickerView453.EvaluateJavaScriptAsync(NativeImportRead453.BeginContextScript("file", token453));
            if (!Current453()) return;
            var registrationProof = string.Equals(kind, "or275-registration", StringComparison.OrdinalIgnoreCase)
                || string.Equals(kind, "or275-payment", StringComparison.OrdinalIgnoreCase)
                || kind.StartsWith("portal-data-", StringComparison.OrdinalIgnoreCase);
            var profileImage = kind.StartsWith("profile-image522-", StringComparison.Ordinal);
            FileResult? file;
            if (profileImage)
            {
                file = await FilePicker.Default.PickAsync(new PickOptions { PickerTitle = "اختر صورة من الجهاز", FileTypes = FilePickerFileType.Images });
            }
            else if (source == "gallery" && registrationProof)
            {
                // Payment/registration proofs use Android's document picker,
                // including content providers, without a broad gallery permission.
                // Read the selected item via OpenReadAsync, never FullPath.
                file = await FilePicker.Default.PickAsync(new PickOptions { PickerTitle = "اختر صورة إثبات الحوالة أو المرفق", FileTypes = FilePickerFileType.Images });
            }
            else if (source == "gallery")
            {
#if ANDROID
                var photos = await MediaPicker.Default.PickPhotosAsync(new MediaPickerOptions { Title = "اختر صورة من المعرض", SelectionLimit = 1 });
                if (photos.Count > 1) throw new InvalidDataException("اختر صورة واحدة لكل مرفق.");
                file = photos.FirstOrDefault();
#else
                file = await FilePicker.Default.PickAsync(new PickOptions { PickerTitle = "اختر صورة", FileTypes = FilePickerFileType.Images });
#endif
            }
            else file = await FilePicker.Default.PickAsync(new PickOptions { PickerTitle = "اختر صورة JPEG/PNG أو ملف PDF" });
            if (file is null || !await SessionCurrent453()) return;
            await using var input = await file.OpenReadAsync();
            using var fileTimeout453 = new CancellationTokenSource(TimeSpan.FromSeconds(30));
            // Registration keeps its established image preparation/type policy.
            // Other legacy pickers now have a hard read budget before Base64.
            var imageLimit = registrationProof ? 1_500_000 : 1024 * 1024;
            var prepared453 = registrationProof || profileImage
                ? await AttachmentReadPolicy326.ReadAsync(input, imageLimit, compressImages: true, fileTimeout453.Token)
                : await NativeImportRead453.ReadAsync(input, NativeImportRead453.MaximumGenericFileBytes, "المرفق", fileTimeout453.Token);
            if (!await SessionCurrent453()) return;
            var proofName517 = registrationProof ? ProofAttachmentFormat517.FileName(file.FileName, prepared453) : file.FileName ?? "file";
            var base64 = Convert.ToBase64String(prepared453);
            await SendBase64FileToJavaScriptAsync(kind, proofName517, base64, Current453, guard453);
        }
        catch (Exception ex)
        {
            if (await SessionCurrent453()) await ShowJsToastAsync("تعذر فتح الملف: " + ex.Message, guard453);
        }
        finally
        {
            if (Current453()) try { await pickerView453.EvaluateJavaScriptAsync(NativeImportRead453.ClearContextScript("file", token453)); }
            catch (Exception cleanup453) { System.Diagnostics.Trace.WriteLine("File context cleanup deferred: " + cleanup453.GetType().Name); }
            _genericFilePickerBusy313 = false;
        }
    }

    private async Task SendWorkbookToJavaScriptAsync(string kind, ExcelWorkbookReader.WorkbookPayload payload, Func<bool>? current = null, string? contextGuard453 = null)
    {
        var view453 = _webView;
        var json = await Task.Run(() => JsonSerializer.Serialize(payload, new JsonSerializerOptions
        {
            PropertyNamingPolicy = JsonNamingPolicy.CamelCase
        }));
        if (view453 != _webView || current?.Invoke() == false) throw new InvalidOperationException("تغيرت مساحة ملف الاستيراد.");
        var base64 = Convert.ToBase64String(Encoding.UTF8.GetBytes(json));
        await SendChunksAsync("__v11WorkbookChunks", base64, current, contextGuard453);
        var kindLiteral = JsonSerializer.Serialize(kind ?? string.Empty);
        await view453.EvaluateJavaScriptAsync(
            "(function(){try{" +
            "if(!(" + (contextGuard453 ?? "true") + ")){window.__v11WorkbookChunks=[];return;}" +
            "var b=(window.__v11WorkbookChunks||[]).join('');" +
            "var raw=atob(b),a=new Uint8Array(raw.length);for(var i=0;i<raw.length;i++)a[i]=raw.charCodeAt(i);" +
            "var data=JSON.parse(new TextDecoder('utf-8').decode(a));" +
            "window.__v11WorkbookChunks=[];if(" + kindLiteral + "==='grades'&&window.SchoolGradeImport332)window.SchoolGradeImport332.receive(data);else if(" + kindLiteral + "==='students'&&window.SchoolStudentImport)window.SchoolStudentImport.receive(data);else if(window.v133OnNativeWorkbook)window.v133OnNativeWorkbook(" + kindLiteral + ",data);else if(window.v11OnNativeWorkbook)window.v11OnNativeWorkbook(" + kindLiteral + ",data);" +
            "}catch(e){if(window.toast)toast('تعذر استلام Excel: '+e.message);}})();");
    }

    private async Task SendBase64FileToJavaScriptAsync(string kind, string fileName, string base64, Func<bool>? current = null, string? contextGuard453 = null)
    {
        var view453 = _webView;
        await SendChunksAsync("__v11FileChunks", base64, current, contextGuard453);
        var kindLiteral = JsonSerializer.Serialize(kind ?? string.Empty);
        var fileLiteral = JsonSerializer.Serialize(fileName ?? string.Empty);
        await view453.EvaluateJavaScriptAsync(
            "(function(){try{if(!(" + (contextGuard453 ?? "true") + ")){window.__v11FileChunks=[];return;}var b=(window.__v11FileChunks||[]).join('');window.__v11FileChunks=[];" +
            "if(window.v11OnNativeFile)window.v11OnNativeFile(" + kindLiteral + ",{fileName:" + fileLiteral + ",base64:b});" +
            "}catch(e){if(window.toast)toast('تعذر استلام الملف: '+e.message);}})();");
    }

    private async Task SendChunksAsync(string arrayName, string value, Func<bool>? current = null, string? contextGuard453 = null)
    {
        var view=_webView;
        void CheckContext(){if(view!=_webView||current?.Invoke()==false)throw new InvalidOperationException("تغيرت مساحة العمل قبل اكتمال نقل الملف.");}
        async Task Send453(string script)
        {
            CheckContext();
            if (contextGuard453 is null) await view.EvaluateJavaScriptAsync(script);
            else
            {
                var result = await view.EvaluateJavaScriptAsync("(function(){if(!(" + contextGuard453 + "))return 'changed';" + script + "return 'sent';})()");
                if (NormalizeJavaScriptString(result) != "sent") throw new InvalidOperationException("تغير حساب أو سنة الاستيراد؛ لم يُسلّم الملف إلى الحساب الآخر.");
            }
            CheckContext();
        }
        await Send453("window." + arrayName + "=[];");
        var chunkSize = OperatingSystem.IsWindows() ? 192000 : 64000;
        for (var i = 0; i < value.Length; i += chunkSize)
        {
            var part = value.Substring(i, Math.Min(chunkSize, value.Length - i));
            await Send453("window." + arrayName + ".push(" + JsonSerializer.Serialize(part) + ");");
        }
        CheckContext();
    }

    private bool _workbookSaveBusy;
    private async Task SavePendingWorkbookAsync(string fileName, string requestId)
    {
        var view = _webView;
        var generation = _documentReadiness313.Generation;
        var epoch = _workspaceEpoch;
        bool Current() => view == _webView && epoch == _workspaceEpoch && _documentReadiness313.IsCurrent(generation);
        async Task Report(string phase, string message)
        {
            if (!Current()) return;
            var terminal = phase is "success" or "cancelled" or "error";
            var script = "(function(){var api=window.SchoolStudentManagement292;" +
                "if(api&&api.exportStatus){var handled=api.exportStatus(" + JsonSerializer.Serialize(requestId) + "," + JsonSerializer.Serialize(phase) + "," + JsText(message) + ");if(handled||" + JsonSerializer.Serialize(requestId.Length > 0) + ")return;}" +
                (terminal ? "if(window.toast)window.toast(" + JsText(message) + ");" : "") + "})();";
            // A notification failure must not turn a successfully saved file into a failed export.
            try { await view.EvaluateJavaScriptAsync(script).WaitAsync(TimeSpan.FromSeconds(3)); }
            catch (Exception error) { System.Diagnostics.Trace.WriteLine("Excel status notification failed: " + error.GetType().Name); }
        }
        if (_workbookSaveBusy) { await Report("error", "يوجد ملف Excel قيد الحفظ. أكمل نافذة الحفظ الحالية أولًا."); return; }
        _workbookSaveBusy = true;
        try
        {
            await Report("reading", "جارٍ استلام بيانات فصول السنة…");
            var expression = "(function(){var value=window.__schoolPendingWorkbookJson||'';var id=" + JsonSerializer.Serialize(requestId) + ";" +
                "if(id&&JSON.parse(value||'{}').requestId!==id)return '';window.__schoolPendingWorkbookJson='';return value;})()";
            var json = await ReadUtf8JavaScriptAsync(expression);
            if (string.IsNullOrWhiteSpace(json)) throw new InvalidDataException("لم تصل بيانات كشف Excel الخاصة بهذا الطلب. أعد التصدير.");
            using var document = JsonDocument.Parse(json);
            if (requestId.Length > 0 && (!document.RootElement.TryGetProperty("requestId", out var idNode) || idNode.GetString() != requestId))
                throw new InvalidDataException("تغير طلب Excel أثناء الحفظ. أعد التصدير.");
            await Report("creating", "جارٍ إنشاء مصنف Excel، ورقة مستقلة لكل فصل…");
            var bytes = await Task.Run(() => ExcelWorkbookWriter.Write(document.RootElement));
            if (!Current()) return;
            var safeName = Path.GetFileName(string.IsNullOrWhiteSpace(fileName) ? "كشف-الطلاب.xlsx" : fileName);
            if (!safeName.EndsWith(".xlsx", StringComparison.OrdinalIgnoreCase)) safeName += ".xlsx";
            await Report("choosing", "المصنف جاهز. اختر مكان الحفظ واضغط حفظ في النافذة المفتوحة.");
            if (!Current()) return;
            var result = await DownloadService.SaveAsync(safeName, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", bytes);
            await Report(result.Success ? "success" : result.Message.Contains("إلغاء", StringComparison.Ordinal) ? "cancelled" : "error", result.Message);
        }
        catch (Exception ex) { await Report("error", "تعذر تصدير Excel: " + ex.Message); }
        finally { _workbookSaveBusy = false; }
    }

    private async Task SavePendingBase64Async(string fileName, string mime)
    {
        try
        {
            var base64 = await ReadJavaScriptStringInChunksAsync("window.__v11PendingDownloadB64||''");
            await _webView.EvaluateJavaScriptAsync("window.__v11PendingDownloadB64='';");
            if (string.IsNullOrWhiteSpace(base64)) throw new InvalidDataException("لم تصل بيانات الملف من صفحة النظام.");

            var bytes = Convert.FromBase64String(base64);
            var safeName = Path.GetFileName(string.IsNullOrWhiteSpace(fileName) ? "school-export.dat" : fileName);
            var result = await DownloadService.SaveAsync(safeName, string.IsNullOrWhiteSpace(mime) ? "application/octet-stream" : mime, bytes);
            await ShowJsToastAsync(result.Message);
        }
        catch (Exception ex)
        {
            await ShowJsToastAsync("تعذر حفظ الملف: " + ex.Message);
        }
    }

    public async Task PauseAsync()
    {
        if (!_pageReady) return;
        try
        {
            await RememberView250Async();
            // Hiding a still-running native window is not logout. Keep its existing
            // authenticated sync scheduler alive; flushing keeps the durable outbox safe.
            await FlushDatabaseAsync();
        }
        catch { }
    }

    public async Task ResumeAsync()
    {
        if (_resumeBusy) return;
        _resumeBusy = true;
        var generation = _documentReadiness313.Generation;
        var view = _webView;
        var wasReady = _pageReady;
        try
        {
            var ready = NormalizeJavaScriptString(await view.EvaluateJavaScriptAsync(AppDocumentReadiness313.Probe(generation)).WaitAsync(TimeSpan.FromSeconds(8)));
            if (view != _webView || !_documentReadiness313.IsCurrent(generation)) return;
            if (_startupFailedGeneration723 == generation) return;
#if ANDROID
            if (!view.StartupTransfersComplete724(generation))
            {
                _pageReady = false;
                view.InputTransparent = true;
                _loading.IsVisible = true;
                if (view.Source == null) await LoadApplicationHtmlAsync();
                else BeginStartupWatch250();
                return;
            }
#endif
            if (ready != "ready")
            {
                if (!wasReady && _pageReady) return;
                // An occupied JS thread is not a renderer crash. Keep a previously
                // ready document and its editors visible; RendererGone handles loss.
                if (wasReady)
                {
                    RecordStartupPhase327("resume-probe-busy");
                    return;
                }
                _pageReady = false;
                _webView.Opacity = 0;
                _webView.InputTransparent = true;
                _loading.Text = "جارٍ استعادة واجهة النظام مع الحفاظ على البيانات…";
                _loading.IsVisible = true;
                _loading.ZIndex = 3;
                if (wasReady) await RecoverRendererAsync(true);
                else if (_webView.Source == null) await LoadApplicationHtmlAsync();
                else BeginStartupWatch250();
                return;
            }
            _pageReady = true;ClearStartupRecovery250();_webView.Opacity=1;_webView.InputTransparent=false;
#if ANDROID || WINDOWS
            if(!_demoWorkspace){await SchoolNotificationService.DeliverCachedAsync(); _ = SchoolNotificationService.PollAsync();}
#endif
            _loading.IsVisible = false;
            await _webView.EvaluateJavaScriptAsync("if(window.SchoolAutoSync)window.SchoolAutoSync.resume();if(window.SchoolLogin)window.SchoolLogin.refresh();");
            await OpenPendingNativeNotification250Async();
        }
        catch (Exception ex)
        {
            if (view != _webView || !_documentReadiness313.IsCurrent(generation) || (!wasReady && _pageReady)) return;
            if (wasReady)
            {
                RecordStartupPhase327("resume-probe-failed", error: ex);
                return;
            }
            _pageReady = false;
            _webView.Opacity = 0;
            _webView.InputTransparent = true;
            _loading.Text = "تعذر استئناف الواجهة تلقائياً. بياناتك محفوظة؛ يجري إعادة تجهيز الواجهة.";
            _loading.IsVisible = true;
            _loading.ZIndex = 3;
            if (_webView.Source == null)
            {
                try { await LoadApplicationHtmlAsync(); }
                catch { ShowStartupRecovery250(); }
            }
            else ShowStartupRecovery250();
        }
        finally { _resumeBusy = false; }
    }

    private async Task ReturnToLogin326Async()
    {
        RecordStartupPhase327("login-recovery");
        // A failed restore must not replay the same credentials on every renderer reload.
        // Keep SecureStorage and every school database/outbox; a successful manual login re-enables restore.
        _skipSessionRestore326 = true;
        _schoolWorkspace = SelectedSchool720();
        _accountWorkspace495 = WorkspacePolicy.SelectedAccount495(SchoolStorage.AppDataDirectory, Preferences.Default.Get("school.workspace.selected-school.v289", ""), Preferences.Default.Get("school.workspace.selected-account.v495", ""));
        _schoolWorkspaceReady = false;
        await RecoverRendererAsync();
    }

    private async Task RecoverRendererAsync(bool automatic = false)
    {
        if (_rendererRecoveryBusy) return;
        _pageReady = false;
        if (automatic && !_recoveryPolicy387.TryAutomatic(DateTimeOffset.UtcNow))
        {
            OfferStartupOptions768("تكرّر توقف عارض الواجهة؛ أوقفت إعادة تشغيله التلقائية. صدّر نسخة إنقاذ أو أعد المحاولة يدويًا.");
            return;
        }
        _rendererRecoveryBusy = true;
        RecordStartupPhase327("recovery-begin");
        try
        {
            // A timed-out asset load can still own the semaphore. Wait for it
            // before replacing the native WebView; never leave Retry as a no-op.
            RecordStartupPhase327("recovery-wait-load");
            if (!await _loadLock.WaitAsync(TimeSpan.FromSeconds(25)))
            {
                RecordStartupPhase327("recovery-load-busy");
                ShowStartupRecovery250();
                return;
            }
            _loadLock.Release();
            RecordStartupPhase327("renderer-recreate");
            ClearStartupRecovery250();
            var previous = _webView;
            previous.Navigated -= OnNavigated;
            previous.Navigating -= OnNavigating;
            previous.NativeCommand = null;
            previous.RendererGone = null;
            previous.StartupPayloadFailed403 = null;
            previous.StartupSeed724.Clear();
            previous.LazyBlobs723.Clear();
            _root.Children.Clear();
            _nativeRecovery387 = null;
            previous.Handler?.DisconnectHandler();
            CreateWebView();
            await LoadApplicationHtmlAsync();
        }
        catch (Exception ex) { RecordStartupPhase327("recovery-failed", error: ex); OfferStartupOptions768("تعذرت إعادة إنشاء عارض الواجهة. نوع الخطأ: " + ex.GetType().Name + ". صدّر نسخة إنقاذ أو أعد المحاولة."); }
        finally { RecordStartupPhase327("recovery-end"); _rendererRecoveryBusy = false; }
    }

    private Task FlushDatabaseAsync() => _flushTask400 ??= FlushDatabaseCore400Async();

    private async Task FlushDatabaseCore400Async()
    {
        // Yield before completing so the single-flight field is cleared even
        // when the document is not ready. Never start a second full snapshot.
        await Task.Yield();
        try
        {
            if (!_pageReady) return;
            var view = _webView;
            var document = _documentReadiness313.Generation;
            var epoch = _workspaceEpoch;
            var id = Guid.NewGuid().ToString("N");
            var started = NormalizeJavaScriptString(await view.EvaluateJavaScriptAsync("(()=>{if(typeof window.SchoolAutoSync?.flushLocal400!=='function')return 'legacy';const state=window.__schoolFlush400={id:'" + id + "',done:false};window.SchoolAutoSync.flushLocal400().then(()=>{state.done=true;state.ok=true;},e=>{state.done=true;state.ok=false;state.error=String(e?.message||e);});return 'started';})()"));
            if (started == "legacy")
            {
                var generation = NormalizeJavaScriptString(await view.EvaluateJavaScriptAsync("(()=>{if(window.db&&window.v139NativeSaveJson){window.v139NativeSaveJson(JSON.stringify(window.db));window.v139FlushNativeSave(false);}return String(window.__schoolNativeSaveGeneration||0);})()"));
                await SaveNativeDatabaseAsync("flush", generation);
                if (_nativeSaveError290.Length > 0) throw new IOException(_nativeSaveError290);
                return;
            }
            if (started != "started") throw new IOException("لم يبدأ تأكيد الحفظ المحلي.");
            var watch = System.Diagnostics.Stopwatch.StartNew();
            while (watch.Elapsed < TimeSpan.FromMinutes(5))
            {
                if (view != _webView || epoch != _workspaceEpoch || !_documentReadiness313.IsCurrent(document))
                    throw new IOException("تغيرت مساحة العمل قبل تأكيد الحفظ المحلي.");
                // Android removes the outer JSON-string quotes but retains its
                // escapes. Use the existing UTF-8 bridge for this JSON result,
                // just as registration, exports and other structured reads do.
                var state = await ReadUtf8JavaScriptAsync("JSON.stringify(window.__schoolFlush400||{})");
                using var result = JsonDocument.Parse(state);
                var value = result.RootElement;
                if (!value.TryGetProperty("id", out var identity) || identity.GetString() != id)
                    throw new IOException("تغير طلب تأكيد الحفظ المحلي.");
                if (value.TryGetProperty("done", out var done) && done.GetBoolean())
                {
                    if (value.TryGetProperty("ok", out var ok) && ok.GetBoolean()) return;
                    throw new IOException(value.TryGetProperty("error", out var error) ? error.GetString() : "تعذر تأكيد الحفظ المحلي.");
                }
                await Task.Delay(100);
            }
            throw new IOException("تأخر إقرار الحفظ المحلي؛ لم يُؤكد اكتمال الحفظ.");
        }
        finally { _flushTask400 = null; }
    }

    private Task SaveNativeDatabaseAsync(string sequence, string? generation = null)
    {
        _latestSaveSequence = string.IsNullOrWhiteSpace(sequence) ? "0" : sequence;
        _latestSaveGeneration319 = long.TryParse(generation, out var parsed) && parsed >= 0 ? parsed.ToString(System.Globalization.CultureInfo.InvariantCulture) : null;
        _saveAgain = true;
        return _saveTask ??= SaveDatabaseQueueAsync();
    }

    private async Task SaveDatabaseQueueAsync()
    {
        // One file writer; saves received during a write coalesce into the latest DB.
        await Task.Yield();
        try
        {
            while (_saveAgain)
            {
                _saveAgain = false;
                var sequence = _latestSaveSequence;
                var generation = _latestSaveGeneration319;
                await WriteNativeDatabaseAsync(sequence, generation);
            }
        }
        finally { _saveTask = null; }
    }

    private async Task WriteNativeDatabaseAsync(string sequence, string? generation)
    {
        var savingDemo = _demoWorkspace; var savingFile = WorkspaceFileName; var savingEpoch = _workspaceEpoch;
        var savingView = _webView; var savingDocument = _documentReadiness313.Generation;
        var savingDirectory387 = SchoolStorage.AppDataDirectory;
        var seq = string.IsNullOrWhiteSpace(sequence) ? "0" : sequence;
        bool CurrentDocument() => savingView == _webView && savingEpoch == _workspaceEpoch && savingFile == WorkspaceFileName && _documentReadiness313.IsCurrent(savingDocument);
        var documentGuard = "window.__schoolUiGeneration313===" + JsonSerializer.Serialize(savingDocument);
        var progress = "if(" + documentGuard + "&&window.v139NativeSaveProgress)window.v139NativeSaveProgress(" + JsonSerializer.Serialize(seq) + "," + JsonSerializer.Serialize(generation) + ",";
        string base64 = "", schoolId = "", storedSha403 = "";
        var durableWritten = false;
        var saveClock = System.Diagnostics.Stopwatch.StartNew();
        long readMs = 0, sqliteMs = 0;
        TraceNativeSave326(seq, generation, "reading-start", 0, 0, 0, false);
        try
        {
            if (_startupFailedGeneration723 == savingDocument)
                throw new InvalidDataException("فشل فتح مساحة المدرسة في هذه الشاشة؛ أُوقف الحفظ لحماية البيانات الأصلية.");
#if ANDROID
            if (!savingView.StartupTransfersComplete724(savingDocument))
                throw new InvalidDataException("لم تكتمل قراءة بيانات البداية؛ أُوقف الحفظ لحماية قاعدة المدرسة.");
#endif
            // A queued request must never read the payload of a newer UI generation.
            // ReadJavaScriptStringInChunksAsync freezes this checked value once.
            var payloadExpression406 = "window.v139NativeSavePayload406(" + JsonSerializer.Serialize(seq) + "," + JsonSerializer.Serialize(generation) + ")";
            base64 = await ReadJavaScriptStringInChunksAsync(payloadExpression406, progress, CurrentDocument);
            readMs = saveClock.ElapsedMilliseconds;
            TraceNativeSave326(seq, generation, "reading-complete", base64.Length, readMs, 0, false);
            if (string.IsNullOrWhiteSpace(base64))
                throw new InvalidDataException("لم تصل بيانات قاعدة البيانات من الصفحة.");
            if (base64.Length > (MaxNativeDatabaseBytes / 3L * 4L + 8L))
                throw new InvalidDataException($"بيانات الحفظ تتجاوز حد الجهاز الحالي ({MaxNativeDatabaseBytes / (1024 * 1024)} ميجابايت)؛ لم يكتمل الحفظ المحلي.");

            var writing = Task.Run(() =>
            {
            var partial403 = base64.StartsWith("PARTS403:", StringComparison.Ordinal);
            var lazy723 = base64.StartsWith("LAZY723:", StringComparison.Ordinal);
            var compact723 = partial403 || lazy723;
            if (lazy723 && !savingView.LazyBlobs723.Active)
                throw new InvalidDataException("انتهت جلسة مرفقات المدرسة؛ أعد فتحها قبل الحفظ.");
            var packet = partial403 ? base64[9..] : lazy723 ? base64[8..] : base64;
            // A compact save can span many independent SQLite pages. Stage its decoded
            // bytes on disk before crossing the small in-memory transport budget.
            long heapBudget = compact723 ? Math.Min(MaxNativeWorkingBytes720, 32L * 1024 * 1024) : MaxNativeWorkingBytes720;
            bool stage = SchoolNativeSaveCodec335.Stage720(packet,heapBudget);

            using var mapped = stage ? SnapshotFile720.Create(savingDirectory387,MaxNativeDatabaseBytes,
                stream=>SchoolNativeSaveCodec335.DecodeTo720(packet,savingDirectory387,stream,MaxNativeDatabaseBytes)) : null;
            ReadOnlyMemory<byte> bytes;
            try { bytes = mapped != null ? mapped.Memory : SchoolNativeSaveCodec335.Decode(packet,compact723?heapBudget:MaxNativeDatabaseBytes); }
            catch (Exception ex) { throw new InvalidDataException("بيانات قاعدة البيانات غير صالحة: " + ex.Message,ex); }
            if (bytes.Length > MaxNativeDatabaseBytes)
                throw new InvalidDataException($"بيانات الحفظ تتجاوز حد الجهاز الحالي ({MaxNativeDatabaseBytes / (1024 * 1024)} ميجابايت)؛ لم يكتمل الحفظ المحلي.");

            using (var doc = JsonDocument.Parse(bytes))
            {
                if (doc.RootElement.ValueKind != JsonValueKind.Object || !CurrentDocument() || (!compact723 && WorkspacePolicy.Demo(doc.RootElement) != savingDemo))
                    throw new InvalidDataException("لم تحفظ البيانات لأن مساحة العمل تغيّرت أو نوع البيانات غير مطابق.");
                if (compact723)
                {
                    schoolId = doc.RootElement.GetProperty("schoolId").GetString() ?? "";
                    if (doc.RootElement.GetProperty("isDemo").GetBoolean() != savingDemo) throw new InvalidDataException("تغير نوع مساحة العمل أثناء الحفظ.");
                }
                else
                {
                    schoolId = WorkspacePolicy.School(doc.RootElement);
                    if (!savingDemo && _accountWorkspace495.Length > 0 && !WorkspacePolicy.AccountCache495(doc.RootElement, _schoolWorkspace, _accountWorkspace495))
                        throw new InvalidDataException("لم تُحفظ بيانات حساب آخر داخل مساحة المستخدم؛ بقيت النسخة السابقة محفوظة.");
                }
            }

            if(!savingDemo&&!string.IsNullOrEmpty(_schoolWorkspace)&&!string.Equals(schoolId,_schoolWorkspace,StringComparison.OrdinalIgnoreCase))throw new InvalidDataException("لم تُحفظ بيانات مدرسة داخل مساحة مدرسة أخرى.");
            var legacyPath = Path.Combine(savingDirectory387, savingFile);
            SchoolSqliteWorkspaceStore.BackupLegacyJson(legacyPath);
            var sqlitePath = SchoolSqliteWorkspaceStore.DatabasePath(savingDirectory387, savingFile);
            if (lazy723)
                storedSha403 = SchoolSqliteWorkspaceStore.SaveLazy723(sqlitePath, bytes, schoolId, savingDemo, seq,
                    value => CurrentDocument() && WorkspacePolicy.Demo(value) == savingDemo && string.Equals(WorkspacePolicy.School(value), schoolId, StringComparison.OrdinalIgnoreCase) && (savingDemo || _accountWorkspace495.Length == 0 || WorkspacePolicy.AccountCache495(value, _schoolWorkspace, _accountWorkspace495)),
                    accountWorkspace: !savingDemo && _accountWorkspace495.Length > 0).Sha;
            else if (partial403)
                storedSha403 = SchoolSqliteWorkspaceStore.SaveParts403(sqlitePath, bytes, schoolId, savingDemo, seq,
                    value => CurrentDocument() && WorkspacePolicy.Demo(value) == savingDemo && string.Equals(WorkspacePolicy.School(value), schoolId, StringComparison.OrdinalIgnoreCase) && (savingDemo || _accountWorkspace495.Length == 0 || WorkspacePolicy.AccountCache495(value, _schoolWorkspace, _accountWorkspace495)),
                    accountWorkspace: !savingDemo && _accountWorkspace495.Length > 0).Sha;
            else storedSha403 = SchoolSqliteWorkspaceStore.Save(sqlitePath, bytes, schoolId, savingDemo, seq);
            if (!savingDemo && savingFile == WorkspacePolicy.OfficialFile)
                LegacyRecovery387.CompleteDeferredRecovery575(savingDirectory387, sqlitePath, MaxNativeDatabaseBytes);
            });
            // Keep progress alive while SQLite writes, without making its
            // committed ACK wait for an unrelated WebView progress callback.
            var sqliteProgress446 = NativeSaveProgress446.CurrentScript(progress, seq, generation);
            await NativeSaveProgress446.WaitAsync(writing,
                () => CurrentDocument() ? savingView.EvaluateJavaScriptAsync(sqliteProgress446) : Task.CompletedTask,
                progressError => System.Diagnostics.Debug.WriteLine("Native save progress unavailable: " + progressError.GetType().Name));
            sqliteMs = saveClock.ElapsedMilliseconds - readMs;
            durableWritten = true;
            if (!savingDemo) NativeRecoveryBackup387.Queue(savingDirectory387);
            TraceNativeSave326(seq, generation, "sqlite-committed", base64.Length, readMs, sqliteMs, true);
            if (!CurrentDocument()) return;

            _nativeSaveError290="";
            var metrics = JsonSerializer.Serialize(new { seq, generation, characters = base64.Length, chunkCharacters = NativeSaveReadChunkChars326, chunks = (base64.Length + NativeSaveReadChunkChars326 - 1) / NativeSaveReadChunkChars326, readMs, sqliteMs, totalMs = saveClock.ElapsedMilliseconds });
            var localReceipt403 = JsonSerializer.Serialize(new { sha = storedSha403, sequence = seq, schoolId = schoolId.ToUpperInvariant(), isDemo = savingDemo });
            await savingView.EvaluateJavaScriptAsync(
                "if(" + documentGuard + "&&Number(window.__schoolNativeSaveGeneration||0)===Number(" + JsonSerializer.Serialize(generation) + ")&&(" + JsonSerializer.Serialize(seq) + "==='flush'||Number(" + JsonSerializer.Serialize(seq) + ")>=Number(window.__schoolNativeSaveSeq||0)))window.__schoolNativeSaveMetrics326=" + metrics + ";" +
                "if(" + documentGuard + "&&window.v138NativeDbSaveComplete)window.v138NativeDbSaveComplete(" +
                JsonSerializer.Serialize(seq) + ",true,''," + JsonSerializer.Serialize(generation) + "," + localReceipt403 + ");").WaitAsync(TimeSpan.FromSeconds(15));
            TraceNativeSave326(seq, generation, "ack-delivered", base64.Length, readMs, sqliteMs, true);
        }
        catch (Exception ex)
        {
            TraceNativeSave326(seq, generation, durableWritten ? "ack-delivery-failed" : "save-failed", base64.Length, readMs, sqliteMs, durableWritten);
            if (!CurrentDocument()) return;
            _nativeSaveError290=ex.Message;
            if (durableWritten)
            {
                System.Diagnostics.Debug.WriteLine("SQLite committed; save ACK delivery failed: " + ex.GetType().Name);
                return;
            }
            try
            {
                if (!CurrentDocument()) return;
                await savingView.EvaluateJavaScriptAsync(
                    "if(" + documentGuard + "&&window.v138NativeDbSaveComplete)window.v138NativeDbSaveComplete(" +
                    JsonSerializer.Serialize(seq) + ",false," + JsonSerializer.Serialize(ex.Message) + "," + JsonSerializer.Serialize(generation) + ");").WaitAsync(TimeSpan.FromSeconds(15));
            }
            catch (Exception ackError) { System.Diagnostics.Debug.WriteLine("Native save failed: " + ex.GetType().Name + "; failure ACK delivery unavailable: " + ackError.GetType().Name); }
            return;
        }

#if ANDROID || WINDOWS
        // Optional external backup setup must not delay or overturn a committed SQLite ACK.
        _backupWork328.Enqueue(async () =>
        {
            var backupScope403 = string.IsNullOrEmpty(schoolId) ? "local" : schoolId;
            if (!CurrentDocument() || savingDemo || !AutomaticBackupService.CanQueue403(backupScope403)) return;
            var authorized = await MainThread.InvokeOnMainThreadAsync(IsManagementSessionAsync).WaitAsync(TimeSpan.FromSeconds(15));
            if (authorized && CurrentDocument() && AutomaticBackupService.CanQueue403(backupScope403))
            {
                await Task.Run(() =>
                {
                    if (!CurrentDocument() || !AutomaticBackupService.CanQueue403(backupScope403)) return;
                    var path403 = SchoolSqliteWorkspaceStore.DatabasePath(savingDirectory387, savingFile);
                    var count403 = SchoolSqliteWorkspaceStore.ReadBackupCount403(path403, schoolId, MaxNativeDatabaseBytes);
                    AutomaticBackupService.QueueStaged(count403, backupScope403,
                        () => StagePortableBackupAsync(path403, schoolId, CurrentDocument), CurrentDocument);
                });
            }
        });
#endif
    }

    private static void TraceNativeSave326(string sequence, string? generation, string phase, int characters, long readMs, long sqliteMs, bool durableWritten)
    {
        // Scalar performance metadata only; never the school, account or JSON payload.
        try
        {
            var seq = sequence == "flush" ? "flush" : long.TryParse(sequence, out var number) ? number.ToString(System.Globalization.CultureInfo.InvariantCulture) : "invalid";
            var path = Path.Combine(SchoolStorage.AppDataDirectory, "native-save-phases326.jsonl");
            if (File.Exists(path) && new FileInfo(path).Length > 131072) File.Move(path, path + ".previous", true);
            File.AppendAllText(path, JsonSerializer.Serialize(new { seq, generation, phase, characters, chunkCharacters = NativeSaveReadChunkChars326, chunks = (characters + NativeSaveReadChunkChars326 - 1) / NativeSaveReadChunkChars326, readMs, sqliteMs, durableWritten, at = DateTimeOffset.UtcNow }) + Environment.NewLine);
        }
        catch (Exception ex) { System.Diagnostics.Debug.WriteLine("Native save timing unavailable: " + ex.GetType().Name); }
    }

    private async Task HandleNativeSyncAsync(string requestId)
    {
        if (string.IsNullOrWhiteSpace(requestId)) return;
        // Bound preparation and the actual transport together, below the page's
        // 100-second watchdog. Cancellation must reach HTTP itself, not merely
        // abandon an awaiting task while a write is still in flight.
        var nativeClock478 = System.Diagnostics.Stopwatch.StartNew();
        using var nativeDeadline478 = new CancellationTokenSource(TimeSpan.FromSeconds(85));
        var transportStarted478 = false;
        var responseRead478 = false;
        var syncWorkspaceEpoch305 = _workspaceEpoch;
        var syncWorkspaceFile305 = WorkspaceFileName;
        var syncView403 = _webView;
        var syncGeneration403 = _documentReadiness313.Generation;
        var syncQueuePath403 = SchoolSqliteWorkspaceStore.DatabasePath(SchoolStorage.AppDataDirectory, syncWorkspaceFile305);
        bool SameWorkspace403() => syncWorkspaceEpoch305 == _workspaceEpoch && string.Equals(syncWorkspaceFile305, WorkspaceFileName, StringComparison.Ordinal);
        bool Current403() => SameWorkspace403() && ReferenceEquals(syncView403, _webView) && _documentReadiness313.IsCurrent(syncGeneration403);
        var key = JsonSerializer.Serialize(requestId);
        var inPage403 = "window.__schoolUiGeneration313===" + JsonSerializer.Serialize(syncGeneration403) + "&&!!((window.__v131SyncPending||{})[" + key + "])";
        object? loginProofRequest448 = null;
        async Task Reply403(string script)
        {
            if (!Current403() || !_loginProof.IsLatestAttempt(loginProofRequest448)) return;
            var remaining478 = TimeSpan.FromSeconds(100) - nativeClock478.Elapsed;
            if (remaining478 <= TimeSpan.Zero) throw new TimeoutException("The native reply budget expired.");
            var replyBudget478 = remaining478 < TimeSpan.FromSeconds(15) ? remaining478 : TimeSpan.FromSeconds(15);
            // This wall-clock check is an extra guard for a queued script. The
            // monotonic C# budget and the page's pending/document guards remain
            // authoritative if the operating-system clock changes.
            var replyExpires478 = DateTimeOffset.UtcNow.Add(replyBudget478).ToUnixTimeMilliseconds();
            await syncView403.EvaluateJavaScriptAsync("if(" + inPage403 + "&&Date.now()<=" + replyExpires478.ToString(System.Globalization.CultureInfo.InvariantCulture) + "){" + script + "}'';").WaitAsync(replyBudget478);
        }
        var tls = new SyncTlsDiagnostics();
        var authentication306 = false;
        object? loginProofPending448 = null;
        TraceNativeSync(requestId,"handler-enter");
        try
        {
            // v13.8 never parses a JSON object returned by EvaluateJavaScriptAsync.
            // C# Shell/MAUI can return that object double-escaped (\{...), which caused
            // "invalid start of a property name". Endpoint and request body are transferred
            // as independent strings; the body is UTF-8/Base64.
            if (!Current403()) return;
            var endpoint = NormalizeJavaScriptString(await syncView403.EvaluateJavaScriptAsync(
                "(" + inPage403 + ")?String((((window.__v131SyncPending||{})[" + key + "]||{}).endpoint)||''):''").WaitAsync(TimeSpan.FromSeconds(15), nativeDeadline478.Token));
            if (!Current403()) return;
            TraceNativeSync(requestId,"endpoint-read",endpoint.Length);
            var bodyBase64 = await ReadJavaScriptStringInChunksAsync(
                "(" + inPage403 + ")?String((((window.__v131SyncPending||{})[" + key + "]||{}).bodyB64)||''):''", currentDocument: Current403, cancellationToken: nativeDeadline478.Token);
            if (!Current403()) return;
            if (string.IsNullOrWhiteSpace(endpoint) || string.IsNullOrWhiteSpace(bodyBase64))
                throw new InvalidDataException("لم تصل بيانات المزامنة من الصفحة. أعد فتح شاشة المزامنة ثم حاول من جديد.");

            var preparedBody368 = await Task.Run(() =>
            {
                string decoded;
                try { decoded = Encoding.UTF8.GetString(Convert.FromBase64String(bodyBase64)); }
                catch (Exception ex) { throw new InvalidDataException("بيانات طلب المزامنة غير صالحة: " + ex.Message); }
                decoded = NormalizeSyncJsonObject(decoded);
                using var parsed = JsonDocument.Parse(decoded);
                var action = parsed.RootElement.TryGetProperty("action", out var node) ? node.GetString() ?? "" : "";
                return (Body: decoded, Action: action, SchoolId: WorkspacePolicy.Text(parsed.RootElement, "schoolId").Trim().ToUpperInvariant());
            }, nativeDeadline478.Token).WaitAsync(nativeDeadline478.Token);
            nativeDeadline478.Token.ThrowIfCancellationRequested();
            if (!Current403()) return;
            var body = preparedBody368.Body;
            TraceNativeSync(requestId,"body-read",body.Length);

            if(_demoWorkspace)throw new InvalidOperationException("البيانات التجريبية لا ترسل إلى خادم المدرسة.");
            var uri = SyncEndpointPolicy.Parse(endpoint);
#if WINDOWS
            // Hosted client admission is limited to a clean cache, verified HTTPS
            // route, and a real native login. Local data and host grants stay intact.
            var hostedAdmission588 = false;
            if (preparedBody368.Action == "hosted_register489")
            {
                if (_workspaceSwitchBusy || SchoolStorage.RecoveredWorkspace387 ||
                    NormalizeJavaScriptString(await syncView403.EvaluateJavaScriptAsync("String(!!window.currentUser)")) == "true" || !Current403())
                    throw new InvalidOperationException("أنشئ المدرسة من شاشة الدخول الرسمية.");
                await Task.Run(() => RequireDraftSubmission693(body, uri, preparedBody368.SchoolId), nativeDeadline478.Token);
                if (!Current403()) return;
            }
            else if (preparedBody368.Action != "ping" && !HostedLoginAdmission588.PublicDiscovery635(body))
            {
                if (!SchoolDeviceGrant476.ValidSchool(preparedBody368.SchoolId)) throw new InvalidOperationException("يلزم رمز المدرسة في طلب الاتصال لهذا الكمبيوتر.");
                try { SchoolDataBinding476.RequireCurrentSchool(preparedBody368.SchoolId); }
                catch (SchoolDeviceApprovalRequired476 approval)
                {
                    var profile588 = HostedSchoolProfileStore489.Read(preparedBody368.SchoolId);
                    var login588 = preparedBody368.Action == "account_login";
                    var page588 = preparedBody368.Action is "admin_bootstrap_page" or "admin_bootstrap_check";
                    using var request588 = JsonDocument.Parse(body);
                    var health588 = preparedBody368.Action == "health" &&
                        request588.RootElement.EnumerateObject().All(p => p.Name is "action" or "schoolId");
                    if (profile588 is null || uri.AbsoluteUri.TrimEnd('/') != profile588.Endpoint ||
                        uri.Scheme != Uri.UriSchemeHttps || SchoolStorage.RecoveredWorkspace387 ||
                        HybridProfileStore435.Read(preparedBody368.SchoolId) is not null ||
                        PackagedSchoolConnection435.ForSchool(preparedBody368.SchoolId) is not null ||
                        !(login588 || health588 || page588 && _loginProof.CapturePending(body, uri.AbsoluteUri, syncWorkspaceEpoch305) is not null) ||
                        !SchoolDataBinding476.MayAuthenticateHosted588(preparedBody368.SchoolId))
                    {
                        // Ordinary remote login cannot approve imported local data or an
                        // unverified route. Do not launch a second administrative request.
                        // A verified hosted route can instead complete native authentication.
                        if (login588 || page588)
                            throw new InvalidOperationException("تعذر التحقق من اتصال المدرسة أو اعتماد نسخة بياناتها المحلية. افتح تهيئة الاتصال وتحقق من عنوان الاستضافة ورمز المدرسة؛ لا يلزم تصريح إداري جديد للدخول المعتاد.");
                        await ShowDeviceApproval476Async(approval);
                        throw new InvalidOperationException("يلزم التحقق من اعتماد البيانات المحلية لهذه العملية؛ لم تتغير ملفات المدرسة.");
                    }
                    AssertHostedTarget489(profile588);
                    if (login588)
                    {
                        Task Guard588()
                        {
                            if (!Current403()) throw new OperationCanceledException("تغيرت جلسة الاتصال بالمدرسة.");
                            return Task.CompletedTask;
                        }
                        await VerifyHostedEndpoint489Async(profile588, Guard588, nativeDeadline478.Token);
                        await Guard588();
                    }
                    hostedAdmission588 = true;
                }
            }
#endif
            if (preparedBody368.Action is "account_login" or "login")
                body = await SchoolManagerTrust499.RestoreAsync(body,uri,GetOrCreateNativeInstallationId(),key499 => SecureStorage.Default.GetAsync(key499));
            if (!Current403()) return;
            if(preparedBody368.Action is "account_login" or "login" or "bootstrap")
            {
                _verifiedOfficialUser="";_verifiedOfficialSchool="";_verifiedOfficialManager495=false;
            }
            loginProofRequest448 = _loginProof.BeginRequest(body,uri.AbsoluteUri,syncWorkspaceEpoch305);
            loginProofPending448 = loginProofRequest448;
            // Release abandoned login sockets before the JS login watchdog.
            // Sync writes keep their longer budget and idempotent acknowledgement.
            var action306 = preparedBody368.Action;
            authentication306 = action306 is "account_login" or "login" or "login_otp_send" or "login_otp_check" or "account_route" or "change_password";
            // A validated grade transaction can take more than 18 seconds.
            // Cutting it off early loses its reply and makes the client recover
            // receipts repeatedly. Keep data requests within the transport's
            // 85-second ceiling and below the JS 90/100-second watchdogs.
            using var requestDeadline306 = CancellationTokenSource.CreateLinkedTokenSource(nativeDeadline478.Token);
            requestDeadline306.CancelAfter(TimeSpan.FromSeconds(action306 == "account_route" ? 10 : authentication306 ? 18 : action306 == "ping" ? 8 : 85));

            async Task<(bool Ok, int Status, string Text)> PostAsync(HttpContent content)
            {
                if (!Current403()) throw new OperationCanceledException("The originating synchronization document changed.");
                requestDeadline306.Token.ThrowIfCancellationRequested();
                TraceNativeSync(requestId,"http-start");
                transportStarted478 = true;
                using var response = await SyncHttpTransport.PostAsync(uri, content, tls, requestDeadline306.Token);
                TraceNativeSync(requestId,"http-headers",(int)response.StatusCode);
                var text = await SyncResponseBody412.ReadAsync(response.Content, SyncResponseBody412.Limit(action306, MaxNativeWorkingBytes720), requestDeadline306.Token);
                return (response.IsSuccessStatusCode, (int)response.StatusCode, text ?? "");
            }

            // text/plain avoids many free-hosting WAF/CORS rules while PHP still reads php://input.
#if ANDROID || WINDOWS
            var wireBody724 = NativeBootstrapWireBody724(body);
#else
            var wireBody724 = body;
#endif
            using var plain = new StringContent(wireBody724, Encoding.UTF8, SyncEndpointPolicy.RequestMediaType(uri));
            var result = await PostAsync(plain);
            responseRead478 = true;
            if (SyncEndpointPolicy.IsBrowserOnly(result.Text))
                throw new InvalidDataException(SyncEndpointPolicy.BrowserOnlyMessage);
            var looksHtml = result.Text.TrimStart().StartsWith("<", StringComparison.OrdinalIgnoreCase);

            // Some shared hosts accept form posts but reject raw request bodies. Retry transparently.
            // Retry also when the host returns an HTML advertising/WAF page with HTTP 200.
            if (SyncEndpointPolicy.AllowFormFallback(uri) && (looksHtml || result.Status == 415))
            {
                using var form = new FormUrlEncodedContent(new Dictionary<string, string> { ["payload"] = wireBody724 });
                var retry = await PostAsync(form);
                if (SyncEndpointPolicy.IsBrowserOnly(retry.Text))
                    throw new InvalidDataException(SyncEndpointPolicy.BrowserOnlyMessage);
                if (retry.Ok || retry.Status != result.Status || (!string.IsNullOrWhiteSpace(retry.Text) && !retry.Text.TrimStart().StartsWith("<", StringComparison.OrdinalIgnoreCase)))
                    result = retry;
            }

            if(!_loginProof.IsPendingResponse(loginProofRequest448)) return;
            var text = await Task.Run(() => string.IsNullOrWhiteSpace(result.Text)
                ? JsonSerializer.Serialize(new { ok = false, message = $"HTTP {result.Status}: الخادم أعاد استجابة فارغة ولم يصل تأكيد المزامنة. بيانات الجهاز محفوظة؛ تحقق من نشر خدمة المزامنة المختارة ومواردها." })
                : NormalizeServerJsonResponse(result.Text));
            var isJson = false;
            var serverMessage = "";
            var serverCode = "";
            var serverAccepted = true;
            await Task.Run(() => { try
            {
                using var parsed = JsonDocument.Parse(text);
                isJson = parsed.RootElement.ValueKind == JsonValueKind.Object;
                if(isJson && parsed.RootElement.TryGetProperty("ok",out var acceptedNode) && acceptedNode.ValueKind==JsonValueKind.False)serverAccepted=false;
                if (isJson && parsed.RootElement.TryGetProperty("message", out var messageNode)) serverMessage = messageNode.GetString() ?? "";
                if (isJson && parsed.RootElement.TryGetProperty("code", out var codeNode)) serverCode = codeNode.GetString() ?? "";
            }
            catch (JsonException) { /* A non-JSON response remains an explicit transport error. */ } });

            var ok = result.Ok && isJson && serverAccepted;
            if (preparedBody368.Action is ("account_login" or "login") && ok && !_demoWorkspace && Current403() && _loginProof.IsPendingResponse(loginProofRequest448))
            {
                await SchoolManagerTrust499.RememberAsync(body,text,uri,GetOrCreateNativeInstallationId(),
                    key499 => SecureStorage.Default.GetAsync(key499),
                    (key499,value499) => SecureStorage.Default.SetAsync(key499,value499),
                    () => Current403() && _loginProof.IsPendingResponse(loginProofRequest448));
                if (!Current403() || !_loginProof.IsPendingResponse(loginProofRequest448)) return;
            }
            if(ok && !_demoWorkspace && SameWorkspace403())
            {
                try
                {
                    await Task.Run(() => { if (!_demoWorkspace && SameWorkspace403()) SchoolSqliteSyncOutbox.Confirm(syncQueuePath403,uri.AbsoluteUri,body,text); });
                }
                catch { TraceNativeSync(requestId,"outbox-ack-deferred"); /* The verified snapshot journal still restores pending work. */ }
            }
            if(ok && !_demoWorkspace && Current403())
            {
                (string Username,string School) proof=("", "");
                try
                {
                    proof=_loginProof.Observe(body,text,uri.AbsoluteUri,syncWorkspaceEpoch305,loginProofRequest448);
                    loginProofPending448=_loginProof.CapturePending(body,uri.AbsoluteUri,syncWorkspaceEpoch305);
                }
                catch
                {
                    _loginProof.CancelPending(loginProofPending448);
#if ANDROID || WINDOWS
                    // A rejected staged page must not fall back to returning
                    // its document bodies to the JavaScript accumulator.
                    if (IsNativeBootstrapRequest724(body)) throw;
#endif
                }
#if WINDOWS
                if (hostedAdmission588 && preparedBody368.Action != "health")
                {
                    if (preparedBody368.Action == "account_login")
                        HostedLoginAdmission588.AssertResponse(body,text,preparedBody368.SchoolId);
                    if (proof.Username.Length > 0)
                    {
                        if (proof.School != preparedBody368.SchoolId || !Current403() ||
                            !_loginProof.IsLatestAttempt(loginProofRequest448))
                            throw new InvalidDataException("لم يعد اعتماد الاستضافة يخص جلسة المدرسة الحالية.");
                        SchoolDataBinding476.AdmitHosted588(proof.School,uri.AbsoluteUri);
                    }
                    else if (loginProofPending448 is null)
                    {
                        if (preparedBody368.Action != "account_login" ||
                            !HostedLoginAdmission588.IsIdentityOrAuthorizationOnly(text))
                            throw new InvalidDataException("لم يثبت الخادم نسخة المدرسة وحسابها؛ لم يُعتمد الجهاز.");
                    }
                }
#endif
                if(proof.Username.Length>0){_verifiedOfficialUser=proof.Username;_verifiedOfficialSchool=proof.School;_verifiedOfficialManager495=_loginProof.VerifiedManager495;}
#if ANDROID || WINDOWS
                if (IsNativeBootstrapRequest724(body))
                {
                    if (!Current403() || _bootstrapStage724 is null)
                        throw new OperationCanceledException("تغيّرت صفحة تنزيل المدرسة قبل اعتماد الصفحة.");
                    var receipt724 = _loginProof.PagedReceipt724(loginProofRequest448);
                    if (receipt724 is not null) text = _bootstrapStage724.RewriteResponse(text, receipt724);
                    else
                    {
                        using var localRequest724 = JsonDocument.Parse(body);
                        using var localResponse724 = JsonDocument.Parse(text);
                        if (localRequest724.RootElement.TryGetProperty("nativeBootstrap724Token", out _) ||
                            localResponse724.RootElement.TryGetProperty("pagedBootstrap", out _))
                            throw new InvalidDataException("لم يكتمل التحقق من صفحة تنزيل المدرسة؛ بقيت بيانات الجهاز محفوظة.");
                    }
                }
#endif
            }
            else if(!ok) _loginProof.CancelPending(loginProofPending448);
            var error = "";
            if (!ok)
            {
                if (SyncEndpointPolicy.MissingSupabaseFunction414(uri, result.Status, isJson, serverCode)) { serverCode = "SUPABASE_FUNCTION_NOT_FOUND"; error = "لم يُعثر على دالة المزامنة في هذا الرابط. تحقق من المسار والنشر؛ لم يُعتمد إنشاء أو إقرار مزامنة."; }
                else if (!string.IsNullOrWhiteSpace(serverCode) && isJson) error = "__SCHOOL_SERVER_ERROR__" + text;
                else if (!string.IsNullOrWhiteSpace(serverMessage)) error = serverMessage;
                else if (result.Status == 403) error = "HTTP 403: الاستضافة رفضت طلب المزامنة. تحقق من صلاحيات خدمة المزامنة ونوع الربط المختار.";
                else if (result.Status == 404) error = "HTTP 404: ملف خدمة المزامنة غير موجود في الرابط الذي أدخلته. راجع المسار واسم الملف.";
                else if (result.Status == 502 || result.Status == 503) error = $"HTTP {result.Status}: خدمة المزامنة متوقفة أو غير قادرة على إكمال الطلب حالياً.";
                else if (result.Status >= 500) error = $"HTTP {result.Status}: خطأ في خدمة المزامنة أو صلاحيات التخزين.";
                else if (!isJson) error = $"HTTP {result.Status}: الخادم أعاد صفحة HTML بدلاً من JSON. غالباً صفحة حظر/إعلان من الاستضافة.";
                else error = $"HTTP {result.Status}: فشل الاتصال بالخادم.";
            }

            TraceNativeSync(requestId,"http-body",text.Length);
            if(!ok && !error.StartsWith("__SCHOOL_SERVER_ERROR__",StringComparison.Ordinal))
                error="__SCHOOL_SERVER_ERROR__"+JsonSerializer.Serialize(new {ok=false,code=string.IsNullOrEmpty(serverCode)?"HTTP_"+result.Status:serverCode,httpStatus=result.Status,message=string.IsNullOrEmpty(error)?(string.IsNullOrEmpty(serverMessage)?"رفض الخادم العملية.":serverMessage):error});
            var b64 = await Task.Run(() => Convert.ToBase64String(Encoding.UTF8.GetBytes(text)));
            if (b64.Length > 48000)
            {
                await Reply403("window.v131NativeSyncBegin(" + key + "," + b64.Length + ");'';");
                for (var offset = 0; offset < b64.Length; offset += 24000)
                {
                    var part = b64.Substring(offset, Math.Min(24000, b64.Length - offset));
                    await Reply403("window.v131NativeSyncChunk(" + key + "," + offset + "," + JsonSerializer.Serialize(part) + ");'';");
                }
                b64 = "";
            }
            TraceNativeSync(requestId,"callback-start");
            await Reply403("if(window.v131NativeSyncComplete)window.v131NativeSyncComplete(" + JsonSerializer.Serialize(requestId) + "," + (ok ? "true" : "false") + "," + JsonSerializer.Serialize(b64) + "," + JsText(error) + ");'';");
        }
        catch (SyncResponseBody412.TooLargeException error412)
        {
            _loginProof.CancelPending(loginProofPending448);
            var failure412 = "__SCHOOL_SERVER_ERROR__" + JsonSerializer.Serialize(new { ok = false, code = "SYNC_RESPONSE_TOO_LARGE", httpStatus = 413, retryable = false, message = error412.Message });
            try { await Reply403("if(window.v131NativeSyncComplete)window.v131NativeSyncComplete(" + key + ",false,''," + JsText(failure412) + ");'';"); }
            catch (Exception callback412) { TraceNativeSync(requestId,"size-limit-callback-"+callback412.GetType().Name); }
        }
        catch (TimeoutException error478)
        {
            _loginProof.CancelPending(loginProofPending448);
            TraceNativeSync(requestId, responseRead478 ? "reply-timeout" : "request-read-timeout");
            var failure478 = "__SCHOOL_SERVER_ERROR__" + JsonSerializer.Serialize(new {
                ok = false,
                code = responseRead478 ? "NATIVE_RESPONSE_DELIVERY_TIMEOUT" : transportStarted478 ? (authentication306 ? "AUTH_TIMEOUT" : "NETWORK_TIMEOUT") : "NATIVE_REQUEST_READ_TIMEOUT",
                requestStarted = transportStarted478,
                responseReceived = responseRead478,
                message = responseRead478
                    ? "اكتمل الاتصال بالخادم، لكن تعذر إيصال الرد إلى الصفحة. ستراجع المزامنة إقرار العملية الأصلية دون إنشاء عملية بديلة."
                    : transportStarted478
                    ? "انتهت مهلة الاتصال دون نتيجة مؤكدة. ستراجع المزامنة إقرار العملية الأصلية دون إنشاء عملية بديلة."
                    : "تأخرت قراءة طلب المزامنة من الصفحة؛ لم يبدأ إرسال هذا الطلب. أعد المحاولة من مساحة المدرسة الحالية.",
                httpStatus = 408
            });
            try { await Reply403("if(window.v131NativeSyncComplete)window.v131NativeSyncComplete(" + key + ",false,''," + JsText(failure478) + ");'';"); }
            catch (Exception callback478) { TraceNativeSync(requestId,"reply-timeout-callback-"+callback478.GetType().Name); }
            System.Diagnostics.Debug.WriteLine("Native synchronization bridge timeout: " + error478.GetType().Name);
        }
        catch (OperationCanceledException)
        {
            _loginProof.CancelPending(loginProofPending448);
            TraceNativeSync(requestId,"http-timeout");
            var timeout = "__SCHOOL_SERVER_ERROR__" + JsonSerializer.Serialize(new {
                ok = false,
                code = authentication306 ? "AUTH_TIMEOUT" : "NETWORK_TIMEOUT",
                message = authentication306 ? "لم ترد خدمة الدخول في الوقت المحدد. تحقق من الإنترنت ورمز المدرسة ثم أعد الدخول؛ لم يُعتمد الحساب." : "انتهت مهلة نقل البيانات إلى الخادم. البيانات محفوظة على الجهاز؛ سيعاد الطلب بنفس المعرف دون تكرار العملية.",
                httpStatus = 408
            });
            try { await Reply403("if(window.v131NativeSyncComplete)window.v131NativeSyncComplete(" + JsonSerializer.Serialize(requestId) + ",false,''," + JsText(timeout) + ");'';"); } catch (Exception callback478) { TraceNativeSync(requestId,"timeout-callback-"+callback478.GetType().Name); }
        }
        catch (HttpRequestException ex)
        {
            _loginProof.CancelPending(loginProofPending448);
            TraceNativeSync(requestId,"http-error-"+ex.HttpRequestError+"-"+tls.Errors);
            var syncMessage = tls.Errors != System.Net.Security.SslPolicyErrors.None || ex.Message.Contains("SSL", StringComparison.OrdinalIgnoreCase) || ex.Message.Contains("certificate", StringComparison.OrdinalIgnoreCase) ? tls.Describe() : "تعذر الوصول إلى خدمة المدرسة: " + ex.Message;
            if (tls.Errors != System.Net.Security.SslPolicyErrors.None)
                syncMessage = "__SCHOOL_SERVER_ERROR__" + JsonSerializer.Serialize(new {
                    ok = false, code = "TLS_CERTIFICATE_REJECTED", message = tls.Describe(),
                    requestedHost = tls.RequestedHost, certificateHost = tls.CertificateHost,
                    nameMismatchOnly = tls.Errors == System.Net.Security.SslPolicyErrors.RemoteCertificateNameMismatch
                });
            else if (!authentication306 && transportStarted478 && !responseRead478 &&
                     ex.HttpRequestError is System.Net.Http.HttpRequestError.ConnectionError or System.Net.Http.HttpRequestError.ResponseEnded)
                syncMessage = "__SCHOOL_SERVER_ERROR__" + JsonSerializer.Serialize(new {
                    ok = false, code = "NETWORK_READ_INTERRUPTED", retryable = true, requestStarted = true, responseReceived = false,
                    message = "انقطع الاتصال أثناء نقل أو قراءة إقرار الخادم. ستراجع المزامنة حالة العملية الأصلية قبل إعادة المحاولة."
                });
            try { await Reply403("if(window.v131NativeSyncComplete)window.v131NativeSyncComplete(" + JsonSerializer.Serialize(requestId) + ",false,''," + JsText(syncMessage) + ");'';"); TraceNativeSync(requestId,"error-callback-complete"); } catch(Exception cb) {TraceNativeSync(requestId,"callback-error-"+cb.GetType().Name);}
        }
        catch (IOException ex) when (!authentication306 && transportStarted478 && !responseRead478 &&
            (ex.InnerException is System.Net.Sockets.SocketException || ex is System.Net.Http.HttpIOException ||
             ex.Message.Contains("net_io_readfailure", StringComparison.OrdinalIgnoreCase) ||
             ex.Message.Contains("Software caused connection abort", StringComparison.OrdinalIgnoreCase)))
        {
            _loginProof.CancelPending(loginProofPending448);
            TraceNativeSync(requestId,"network-read-interrupted602");
            var failure602 = "__SCHOOL_SERVER_ERROR__" + JsonSerializer.Serialize(new {
                ok = false, code = "NETWORK_READ_INTERRUPTED", retryable = true, requestStarted = true, responseReceived = false,
                message = "انقطع الاتصال أثناء قراءة إقرار الخادم؛ بقيت العملية الأصلية محفوظة للتحقق."
            });
            try { await Reply403("if(window.v131NativeSyncComplete)window.v131NativeSyncComplete(" + key + ",false,''," + JsText(failure602) + ");'';"); }
            catch (Exception callback602) { TraceNativeSync(requestId,"error-callback-"+callback602.GetType().Name); }
        }
        catch (Exception ex)
        {
            _loginProof.CancelPending(loginProofPending448);
            TraceNativeSync(requestId,"error-"+ex.GetType().Name);
            try { await Reply403("if(window.v131NativeSyncComplete)window.v131NativeSyncComplete(" + JsonSerializer.Serialize(requestId) + ",false,''," + JsText(ex.Message) + ");'';"); } catch (Exception callback478) { TraceNativeSync(requestId,"error-callback-"+callback478.GetType().Name); }
        }
    }

    private bool _manualBackupBusy406;
    private async Task ExportPasswordFreeBackupAsync(string fileName)
    {
        if (_manualBackupBusy406) { await ShowJsToastAsync("توجد نسخة قيد التجهيز؛ أكمل نافذة حفظها أولًا."); return; }
        _manualBackupBusy406 = true;
        var view = _webView; var epoch = _workspaceEpoch; var document = _documentReadiness313.Generation;
        var directory = SchoolStorage.AppDataDirectory; var workspaceFile = WorkspaceFileName;
        bool Current() => view == _webView && epoch == _workspaceEpoch && workspaceFile == WorkspaceFileName &&
            directory == SchoolStorage.AppDataDirectory && _documentReadiness313.IsCurrent(document);
        try
        {
            if (!_pageReady || _demoWorkspace)
                throw new InvalidOperationException("النسخ الكامل متاح للإدارة من مساحة المدرسة المفتوحة فقط.");
            // Let the destination picker open even while the WebView is busy.
            // The current manager is still verified below before any school data
            // is read, flushed, encoded or written. Cancellation does no data work.
            var safeName = Path.GetFileName(string.IsNullOrWhiteSpace(fileName) ? "School_Backup.smedb" : fileName);
            if (!safeName.EndsWith(".smedb",StringComparison.OrdinalIgnoreCase)) safeName += ".smedb";
            var destination = await DocumentDestinationService.ChooseAsync(safeName,"application/octet-stream");
            if (destination is null) return;
            if (!Current() || !await IsManagementSessionAsync()) throw new InvalidOperationException("تغير حساب النسخ الاحتياطي.");
            await FlushDatabaseAsync();
            if (!Current()) throw new InvalidOperationException("تغيرت مساحة العمل أثناء تجهيز النسخة؛ أعد الطلب من المدرسة المقصودة.");
            var school = (await ReadUtf8JavaScriptAsync("String(window.db?.settings?.schoolCode||window.db?.v12?.tenant?.schoolId||'')")).ToUpperInvariant();
            if (!Current() || !await IsManagementSessionAsync()) throw new InvalidOperationException("تغير حساب النسخ الاحتياطي.");
            // A legacy caller may have filled this buffer. It is never the
            // authority for a portable copy of the committed workspace.
            await view.EvaluateJavaScriptAsync("window.__v131BackupB64='';");
            var path = SchoolSqliteWorkspaceStore.DatabasePath(directory, workspaceFile);
            var snapshot406 = await StagePortableBackupAsync(path, school, Current);
            using var encoded = snapshot406.File;
            if (!Current() || !await IsManagementSessionAsync()) throw new InvalidOperationException("تغيرت مساحة العمل أو المستخدم قبل حفظ النسخة.");
            await DocumentDestinationService.WriteFileAsync(destination,encoded.Path,Current);
            if (Current()) await ShowJsToastAsync("تم حفظ النسخة والتحقق من مطابقة الملف المحفوظ.");
        }
        catch (Exception ex) { if (Current()) await ShowJsToastAsync("تعذر إنشاء النسخة: " + ex.Message); }
        finally { _manualBackupBusy406 = false; }
    }

    private bool _manualRestoreBusy406;
    private async Task RestorePasswordFreeBackupAsync()
    {
        if (_manualRestoreBusy406 || _independentRestoreBusy574) return;
        _manualRestoreBusy406 = true;
        var view=_webView;var epoch=_workspaceEpoch;var document=_documentReadiness313.Generation;
        var originalDirectory406 = SchoolStorage.AppDataDirectory;
        bool Current()=>view==_webView&&epoch==_workspaceEpoch&&originalDirectory406==SchoolStorage.AppDataDirectory&&_documentReadiness313.IsCurrent(document);
        RestoreProgress747? progress = null;
        string? selectedRecovery = null; bool paused=false;
        try
        {
            if (!await IsManagementSessionAsync()) throw new InvalidOperationException("استعادة نسخة المدرسة متاحة للإدارة فقط؛ استخدم شاشة الاسترداد عند تعذر الدخول.");
            var expectedSchool461 = (await ReadUtf8JavaScriptAsync("String(window.db?.settings?.schoolCode||window.db?.v12?.tenant?.schoolId||'')")).ToUpperInvariant();
            var expectedEndpoint461 = await ReadUtf8JavaScriptAsync("String(window.db?.settings?.syncUrl||window.db?.settings?.syncApiUrl||window.db?.settings?.syncV6?.endpoint||window.db?.v12?.tenant?.endpoint||'')");
            var file = await BackupSource.PickAsync("اختر نسخة .smedb");
            if (file is null) return;
            if(!Current())throw new InvalidOperationException("تغيرت مساحة العمل؛ اختر النسخة من جديد في المساحة المقصودة.");
            progress=BeginRestoreProgress747(Current);
            var paired=HybridRestoreTrust461.PairedEndpoint747(expectedSchool461,expectedEndpoint461);
            RecoveryArchive387.Result restored406;
            await using (var input=await file.OpenReadAsync())
            {
                var spaces=Path.Combine(SchoolStorage.BaseDataDirectory,"RecoverySpaces387");
                restored406=await Task.Run(()=>LegacyRecovery387.RestoreFromStream747(input,spaces,MaxNativeMappedImportBytes723,
                    allowDemo:false,expectedSchool:expectedSchool461,expectedEndpoint:expectedEndpoint461,pairedEndpoint:paired,progress:progress.Report));
            }
            progress.Report("التحقق من اتصال المدرسة المحفوظ");
            if (!Current() || !await IsManagementSessionAsync()) throw new InvalidOperationException("تغير حساب أو مساحة الاستعادة؛ بقيت البيانات الحالية كما هي.");
            await FlushDatabaseAsync();
            if (!Current()) throw new InvalidOperationException("تغيرت مساحة الاستعادة؛ بقيت البيانات الحالية كما هي.");
            await Task.Run(() => HybridRestoreTrust461.PrepareAsync(originalDirectory406,restored406.Path,expectedSchool461,MaxNativeDatabaseBytes,Current));
            if (!Current() || !await IsManagementSessionAsync()) throw new InvalidOperationException("تغيّر حساب الاستعادة قبل حفظ اتصال المدرسة.");
            await Task.Run(() => HostedRestoreTrust489.PrepareAsync(originalDirectory406,restored406.Path,expectedSchool461,MaxNativeDatabaseBytes,Current));
            if (!Current() || !await IsManagementSessionAsync()) throw new InvalidOperationException("تغير حساب الاستعادة قبل تفعيل النسخة.");
            SchoolDataBinding476.AuthorizeVerifiedRecovery(originalDirectory406, restored406.Path, expectedSchool461);
            await view.EvaluateJavaScriptAsync("window.SchoolAutoSync?.pause();");
            paused=true;
            if(!Current()||!await IsManagementSessionAsync())throw new InvalidOperationException("تغيّرت جلسة الاستعادة قبل فتح المدرسة.");
            progress.Report("فتح المدرسة المستعادة");
            // The new SQLite copy is verified in full before selecting it. No
            // save callback may overwrite the original workspace with a backup.
            SchoolStorage.UseRecoveredDirectory387(restored406.Path);
            selectedRecovery=restored406.Path;
            _workspaceEpoch = Guid.NewGuid().ToString("N"); _pageReady = false;
            AutomaticBackupService.Stop();
            _schoolWorkspace = ""; _accountWorkspace495 = ""; _schoolWorkspaceReady = false; _demoWorkspace = false; _demoRole = ""; _officialCache = false;
            _verifiedOfficialUser = ""; _verifiedOfficialSchool = ""; _verifiedOfficialManager495=false; _parentLogin290 = "null";
            Preferences.Default.Remove("school.workspace.selected-school.v289");
            Preferences.Default.Remove("school.workspace.selected-account.v495");
            _workspaceRecovery290 = "استُعيدت النسخة وتحققت مطابقة بياناتها في مساحة منفصلة. بياناتك السابقة محفوظة؛ يمكنك الرجوع إليها من شاشة الاسترداد. اختر وجهة النسخ التلقائي من جديد بعد مراجعة النسخة المستعادة.";
            await ReturnToLogin326Async();
        }
        catch (Exception ex)
        {
            progress?.Dispose();
            if(selectedRecovery!=null&&selectedRecovery==SchoolStorage.AppDataDirectory&&view==_webView)
                ShowNativeRecovery387("تعذر فتح النسخة المستعادة. "+ex.Message);
            else if(Current()) await LocalizedAlert742("تعذر استعادة النسخة",ex.Message,"إغلاق");
            else System.Diagnostics.Debug.WriteLine("Portable restore: "+ex.GetType().Name);
        }
        finally
        {
            if(paused&&selectedRecovery==null&&Current())
                try{await view.EvaluateJavaScriptAsync("window.SchoolAutoSync?.resumePolling();");}
                catch(Exception error){System.Diagnostics.Debug.WriteLine("Restore polling: "+error.GetType().Name);}
            _manualRestoreBusy406 = false;
            progress?.Dispose();
        }
    }

    private async Task<string> ReadUtf8JavaScriptAsync(string expression)
    {
        // MAUI Android trims JSON's outer quotes without unescaping its content.
        // Base64 preserves quotes, backslashes, Arabic text and chunk boundaries.
        var base64 = await ReadJavaScriptStringInChunksAsync("btoa(unescape(encodeURIComponent(String(" + expression + "))))");
        return Encoding.UTF8.GetString(Convert.FromBase64String(base64));
    }

    private async Task<string> ReadJavaScriptStringInChunksAsync(string expression, string? saveProgress = null, Func<bool>? currentDocument = null, CancellationToken cancellationToken = default)
    {
        var view = _webView;
        var snapshot = "window.__nativeRead_" + Guid.NewGuid().ToString("N");
        // Freeze the value before chunking: another save may replace it mid-read.
        try
        {
        cancellationToken.ThrowIfCancellationRequested();
        var lengthRaw = await view.EvaluateJavaScriptAsync("String((" + snapshot + "=String(" + expression + ")).length)").WaitAsync(TimeSpan.FromSeconds(15), cancellationToken);
        cancellationToken.ThrowIfCancellationRequested();
        var lengthText = NormalizeJavaScriptString(lengthRaw);
#if DESKTOP_QA
        await RecordQuery326ReadDiagnosticAsync(view, expression, snapshot, lengthRaw, lengthText);
#endif
        if (!int.TryParse(lengthText, out var length) || length <= 0) return string.Empty;
        // Saves carry frozen ASCII base64. A bounded 192k result replaces three
        // smaller WebView round trips without reserializing the whole database.
        var chunkSize = saveProgress != null || OperatingSystem.IsWindows() ? NativeSaveReadChunkChars326 : 64000;
        var builder = new StringBuilder(length);
        for (var offset = 0; offset < length; offset += chunkSize)
        {
            cancellationToken.ThrowIfCancellationRequested();
            if (currentDocument != null && !currentDocument()) throw new InvalidDataException("تغيّرت شاشة أو مساحة العمل أثناء الحفظ؛ لم يعتمد الطلب القديم.");
            var count = Math.Min(chunkSize, length - offset);
            var reading = saveProgress == null ? "" : saveProgress + "'reading'," + (offset + count) + "," + length + ");";
            var raw = await view.EvaluateJavaScriptAsync("(()=>{" + reading + "return " + snapshot + ".slice(" + offset + "," + (offset + count) + ");})()").WaitAsync(TimeSpan.FromSeconds(15), cancellationToken);
            cancellationToken.ThrowIfCancellationRequested();
            var part = NormalizeJavaScriptString(raw);
            if (saveProgress != null && part.Length != count) throw new InvalidDataException("لم يكتمل جزء الحفظ المحلي؛ احتُفظ بالعملية لإعادة المحاولة دون اعتماد بيانات ناقصة.");
            builder.Append(part);
        }
        return builder.ToString();
        }
        finally { try { await view.EvaluateJavaScriptAsync("delete " + snapshot).WaitAsync(TimeSpan.FromSeconds(3)); } catch { } }
    }

    private static string NormalizeJavaScriptString(string? value)
    {
        if (string.IsNullOrEmpty(value)) return string.Empty;
        try
        {
            // Some MAUI WebView implementations return a JSON encoded JS string.
            if (value.Length >= 2 && value[0] == '"')
                return JsonSerializer.Deserialize<string>(value) ?? string.Empty;
        }
        catch { }
        return value.Trim('"');
    }

    private static string GetOrCreateNativeDeviceCode()
    {
        try
        {
            var existing = Preferences.Default.Get(NativeDeviceCodePreferenceKey, string.Empty)?.Trim() ?? string.Empty;
            if (existing.StartsWith("SCH-", StringComparison.OrdinalIgnoreCase) && existing.Length >= 20)
                return existing.ToUpperInvariant();

            var hex = Convert.ToHexString(RandomNumberGenerator.GetBytes(12));
            var builder = new StringBuilder("SCH");
            for (var i = 0; i < 6; i++)
                builder.Append('-').Append(hex.Substring(i * 4, 4));
            var code = builder.ToString();
            Preferences.Default.Set(NativeDeviceCodePreferenceKey, code);
            return code;
        }
        catch
        {
            return "SCH-" + Guid.NewGuid().ToString("N").Substring(0, 24).ToUpperInvariant();
        }
    }

    private static string GetOrCreateNativeInstallationId()
    {
        try
        {
            var existing = Preferences.Default.Get(NativeInstallationIdPreferenceKey, string.Empty)?.Trim() ?? string.Empty;
            if (existing.StartsWith("APP-", StringComparison.OrdinalIgnoreCase) && existing.Length >= 36)
                return existing;

            // Random application-installation identity. It is never displayed and is not a hardware/device number.
            var value = "APP-" + Convert.ToHexString(RandomNumberGenerator.GetBytes(24));
            Preferences.Default.Set(NativeInstallationIdPreferenceKey, value);
            return value;
        }
        catch
        {
            return "APP-" + Guid.NewGuid().ToString("N") + Guid.NewGuid().ToString("N").Substring(0, 16);
        }
    }

    private static string NormalizeServerJsonResponse(string? raw)
    {
        var candidate = (raw ?? string.Empty).Trim().TrimStart('\uFEFF');
        if (string.IsNullOrWhiteSpace(candidate)) return candidate;

        try
        {
            using var doc = JsonDocument.Parse(candidate);
            if (doc.RootElement.ValueKind == JsonValueKind.Object) return candidate;
        }
        catch { }

        // A few free hosts wrap PHP output with a banner or warning while keeping the JSON
        // intact. Extract only a complete object when it still parses as JSON.
        var first = candidate.IndexOf('{');
        var last = candidate.LastIndexOf('}');
        if (first >= 0 && last > first)
        {
            var slice = candidate.Substring(first, last - first + 1);
            try
            {
                using var doc = JsonDocument.Parse(slice);
                if (doc.RootElement.ValueKind == JsonValueKind.Object) return slice;
            }
            catch { }
        }
        return candidate;
    }

    private static string NormalizeSyncJsonObject(string? raw)
    {
        var candidate = (raw ?? string.Empty).Trim().TrimStart('\uFEFF');
        if (string.IsNullOrWhiteSpace(candidate))
            throw new InvalidDataException("طلب المزامنة فارغ.");

        Exception? last = null;
        for (var attempt = 0; attempt < 4; attempt++)
        {
            try
            {
                using var doc = JsonDocument.Parse(candidate);
                if (doc.RootElement.ValueKind == JsonValueKind.Object)
                    return candidate;

                if (doc.RootElement.ValueKind == JsonValueKind.String)
                {
                    candidate = (doc.RootElement.GetString() ?? string.Empty).Trim();
                    continue;
                }

                throw new InvalidDataException("طلب المزامنة ليس كائن JSON.");
            }
            catch (Exception ex)
            {
                last = ex;
            }

            var unescaped = candidate
                .Replace("\\\"", "\"")
                .Replace("\\\\", "\\");
            if (string.Equals(unescaped, candidate, StringComparison.Ordinal))
                break;
            candidate = unescaped.Trim();
        }

        var preview = candidate.Length > 80 ? candidate.Substring(0, 80) + "â€¦" : candidate;
        throw new InvalidDataException("طلب المزامنة JSON غير صالح بعد إزالة الهروب الزائد. البداية: " + preview, last);
    }

    private static List<List<object?>> ParseCsv(string text) => NativeImportRead453.ParseCsv(text);

    private async Task ShowJsToastAsync(string message, string? contextGuard453 = null)
    {
        try
        {
            await _webView.EvaluateJavaScriptAsync("(function(){if(" + (contextGuard453 ?? "true") + "){if(window.toast)toast(" + JsonSerializer.Serialize(message ?? string.Empty) + ");}})();");
        }
        catch { }
    }

    private static string GetQueryValue(string url, string key)
    {
        var q = url.IndexOf('?', StringComparison.Ordinal);
        if (q < 0 || q == url.Length - 1) return string.Empty;

        foreach (var pair in url[(q + 1)..].Split('&', StringSplitOptions.RemoveEmptyEntries))
        {
            var parts = pair.Split('=', 2);
            if (parts.Length == 2 && string.Equals(Uri.UnescapeDataString(parts[0]), key, StringComparison.OrdinalIgnoreCase))
                return Uri.UnescapeDataString(parts[1]);
        }
        return string.Empty;
    }

    private async Task ShowWorkbookStatusAsync(string kind, string status, string message, string? contextGuard453 = null)
    {
        try
        {
            await _webView.EvaluateJavaScriptAsync(
                "(function(){if(!(" + (contextGuard453 ?? "true") + "))return;if(" + JsonSerializer.Serialize(kind) + "==='grades'&&window.SchoolGradeImport332)window.SchoolGradeImport332.nativeStatus(" + JsonSerializer.Serialize(status) + "," + JsonSerializer.Serialize(message) + ");else if(" + JsonSerializer.Serialize(kind) + "==='students'&&window.SchoolStudentImport)window.SchoolStudentImport.nativeStatus(" + JsonSerializer.Serialize(status) + "," + JsonSerializer.Serialize(message) + ");else if(window.v134NativeWorkbookStatus)window.v134NativeWorkbookStatus(" +
                JsonSerializer.Serialize(kind ?? string.Empty) + "," +
                JsonSerializer.Serialize(status ?? string.Empty) + "," +
                JsonSerializer.Serialize(message ?? string.Empty) + ");})();");
        }
        catch { }
    }

    private async Task SaveBundledAssetAsync(string assetName)
    {
        try
        {
            var safeName = Path.GetFileName(assetName);
            if (safeName is "School_Sync_API_v13.php" or "School_Sync_API_v13_9.php") safeName = "School_Sync_API_v13_9_3.php";
            if (string.IsNullOrWhiteSpace(safeName)) return;
            await using var input = await FileSystem.Current.OpenAppPackageFileAsync(safeName);
            using var memory = new MemoryStream();
            await input.CopyToAsync(memory);
            var ext = Path.GetExtension(safeName).ToLowerInvariant();
            var mime = ext == ".xlsx" ? "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" :
                       ext == ".csv" ? "text/csv" :
                       ext == ".php" ? "text/plain" : "application/octet-stream";
            var result = await DownloadService.SaveAsync(safeName, mime, memory.ToArray());
            await ShowJsToastAsync(result.Message);
        }
        catch (Exception ex)
        {
            await ShowJsToastAsync("تعذر حفظ الملف: " + ex.Message);
        }
    }

    private static async Task OpenBundledAssetAsync(string assetName)
    {
        try
        {
            var safeName = Path.GetFileName(assetName);
            if (safeName is "School_Sync_API_v13.php" or "School_Sync_API_v13_9.php") safeName = "School_Sync_API_v13_9_3.php";
            if (string.IsNullOrWhiteSpace(safeName)) return;

            var target = Path.Combine(FileSystem.Current.CacheDirectory, safeName);
            await using (var input = await FileSystem.Current.OpenAppPackageFileAsync(safeName))
            await using (var output = File.Create(target))
                await input.CopyToAsync(output);

            await Launcher.Default.OpenAsync(new OpenFileRequest
            {
                Title = safeName,
                File = new ReadOnlyFile(target)
            });
        }
        catch
        {
            // Keep the app usable even when the device has no PDF/office viewer.
        }
    }
}


