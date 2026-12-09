using System;
using System.IO;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.Maui.ApplicationModel;
using Microsoft.Maui.Storage;
using Microsoft.UI.Xaml;
using Microsoft.Web.WebView2.Core;
using WebView = Microsoft.UI.Xaml.Controls.WebView2;
using NativeWindow = Microsoft.UI.Xaml.Window;

namespace SchoolManagement.Mobile;

internal static class SchoolPdfService
{
    private static readonly SemaphoreSlim Gate = new(1, 1);
    public static Task<string> CreateAsync(string html, string title, Func<Task<bool>>? authorized = null)
        => RenderAsync(html, title, null, authorized);

    internal static async Task<string> RenderAsync(string html, string title, CoreWebView2PrintDialogKind? dialog, Func<Task<bool>>? authorized = null, bool printToDefault = false)
    {
        SchoolPrintLayout.Validate(html);
        if (!MainThread.IsMainThread)
            return await MainThread.InvokeOnMainThreadAsync(() => RenderAsync(html, title, dialog, authorized, printToDefault));
        if (!await Gate.WaitAsync(0)) throw new InvalidOperationException("أغلق نافذة الطباعة الحالية أولاً.");
        NativeWindow? window = null;
        WebView? view = null;
        CoreWebView2? core = null;
        string? output = null;
        var completed = false;
        var phase = "window";
        var closed = new TaskCompletionSource<bool>(TaskCreationOptions.RunContinuationsAsynchronously);
        try
        {
            async Task CheckSession()
            {
                if (closed.Task.IsCompleted || authorized is not null && !await authorized())
                    throw new OperationCanceledException("انتهت جلسة المستند؛ افتح التقرير من حسابك الحالي.");
            }
            async Task<T> Bounded<T>(Task<T> task, TimeSpan timeout)
            {
                await WaitReady(task, closed.Task, timeout);
                return await task;
            }
            await CheckSession();
            view = new WebView();
            var surface = new Microsoft.UI.Xaml.Controls.Grid();
            surface.RowDefinitions.Add(new Microsoft.UI.Xaml.Controls.RowDefinition { Height = GridLength.Auto });
            surface.RowDefinitions.Add(new Microsoft.UI.Xaml.Controls.RowDefinition { Height = new GridLength(1, GridUnitType.Star) });
            Microsoft.UI.Xaml.Controls.Grid.SetRow(view, 1);
            surface.Children.Add(view);
            window = new NativeWindow { Title = "معاينة المستند", Content = surface };
            window.Closed += (_, _) => closed.TrySetResult(true);
            var loaded = new TaskCompletionSource<bool>(TaskCreationOptions.RunContinuationsAsynchronously);
            view.Loaded += (_, _) => loaded.TrySetResult(true);
            window.Activate();
            phase = "loaded";
            if (view.IsLoaded) loaded.TrySetResult(true);
            await WaitReady(loaded.Task, closed.Task, TimeSpan.FromSeconds(25));
            await CheckSession();
            phase = "webview-environment";
            async Task<CoreWebView2Environment> CreateEnvironment() => await CoreWebView2Environment.CreateWithOptionsAsync(null, Path.Combine(SchoolStorage.AppDataDirectory, "print-webview"), null);
            var environment = await Bounded(CreateEnvironment(), TimeSpan.FromSeconds(30));
            await CheckSession();
            phase = "webview-initialize";
            async Task InitializeView() => await view.EnsureCoreWebView2Async(environment);
            await WaitReady(InitializeView(), closed.Task, TimeSpan.FromSeconds(35));
            core = view.CoreWebView2 ?? throw new InvalidOperationException("لم يكتمل تهيئة عارض المستندات WebView2.");
            var settings = core.Settings ?? throw new InvalidOperationException("إعدادات عارض المستندات غير متاحة.");
            settings.IsScriptEnabled = false;
            settings.AreDevToolsEnabled = false;
            settings.AreDefaultContextMenusEnabled = false;
            settings.AreBrowserAcceleratorKeysEnabled = false;
            settings.IsWebMessageEnabled = false;
            // Serve only an in-memory self-contained document. No credentials or
            // document HTML are written to a temporary file or sent over a network.
            var address = "https://school-print.invalid/" + Guid.NewGuid().ToString("N") + "/document.html";
            core.NavigationStarting += (_, e) => { if (!string.Equals(e.Uri, address, StringComparison.Ordinal)) e.Cancel = true; };
            core.NewWindowRequested += (_, e) => e.Handled = true;
            core.AddWebResourceRequestedFilter("*", CoreWebView2WebResourceContext.All);
            core.WebResourceRequested += (_, e) =>
            {
                var stream = new Windows.Storage.Streams.InMemoryRandomAccessStream();
                if (string.Equals(e.Request.Uri, address, StringComparison.Ordinal))
                {
                    var bytes = Encoding.UTF8.GetBytes(html);
                    var writer = stream.AsStreamForWrite();
                    writer.Write(bytes, 0, bytes.Length);
                    writer.Flush();
                    stream.Seek(0);
                    e.Response = environment.CreateWebResourceResponse(stream, 200, "OK",
                        "Content-Type: text/html; charset=utf-8\r\nCache-Control: no-store\r\nContent-Security-Policy: default-src 'none'; img-src data:; font-src data:; style-src 'unsafe-inline' data:; base-uri 'none'; form-action 'none'");
                }
                else e.Response = environment.CreateWebResourceResponse(stream, 403, "Blocked", "Cache-Control: no-store");
            };
            var ready = new TaskCompletionSource<bool>(TaskCreationOptions.RunContinuationsAsynchronously);
            core.NavigationCompleted += (_, e) =>
            {
                if (e.IsSuccess) ready.TrySetResult(true);
                else ready.TrySetException(new IOException("تعذر تحميل الوثيقة المحلية."));
            };
            core.ProcessFailed += (_, _) => ready.TrySetException(new IOException("توقف عارض المستندات."));
            phase = "document-load";
            core.Navigate(address);
            await WaitReady(ready.Task, closed.Task, TimeSpan.FromSeconds(45));
            phase = "document-assets";
            var assetsReady = false;
            for (var i = 0; i < 100; i++)
            {
                await CheckSession();
                async Task<string> ReadAssets() => await core.ExecuteScriptAsync("String(document.fonts.status==='loaded'&&Array.from(document.images).every(x=>x.complete))");
                var answer = await Bounded(ReadAssets(), TimeSpan.FromSeconds(10));
                if (answer?.Trim('"') == "true") { assetsReady = true; break; }
                await Task.Delay(100);
            }
            if (!assetsReady) throw new IOException("لم تكتمل تهيئة الخطوط والصور؛ أعد فتح المستند.");
            await CheckSession();
            var landscape = SchoolPrintLayout.Landscape(html);
            CoreWebView2PrintSettings CreatePrintSettings()
            {
                var printSettings = environment.CreatePrintSettings() ?? throw new InvalidOperationException("إعدادات الطباعة غير متاحة.");
                printSettings.Orientation = landscape ? CoreWebView2PrintOrientation.Landscape : CoreWebView2PrintOrientation.Portrait;
                var paper = SchoolPrintLayout.Paper(html);
                printSettings.PageWidth = paper.Width; printSettings.PageHeight = paper.Height;
                printSettings.MarginTop = printSettings.MarginBottom = printSettings.MarginLeft = printSettings.MarginRight = 0;
                printSettings.ShouldPrintBackgrounds = true; printSettings.ShouldPrintHeaderAndFooter = false;
                return printSettings;
            }
            if (dialog.HasValue)
            {
                phase = "preview-layout";
                // Window placement is optional. Some WinUI/WebView2 installations
                // cannot access AppWindow/DisplayArea even though PDF renders.
                // Never close a valid preview because positioning is unavailable.
                try
                {
                    var appWindow = window.AppWindow;
                    if (appWindow is not null)
                    {
                        var display = Microsoft.UI.Windowing.DisplayArea.GetFromWindowId(
                            appWindow.Id, Microsoft.UI.Windowing.DisplayAreaFallback.Nearest);
                        if (display is not null)
                        {
                            var area = display.WorkArea;
                            var scale = view.XamlRoot?.RasterizationScale ?? 1;
                            int width = Math.Min(area.Width, (int)Math.Ceiling((landscape ? 1150 : 840) * scale));
                            int height = Math.Min(area.Height, (int)Math.Ceiling((landscape ? 840 : 1000) * scale));
                            if (width > 0 && height > 0)
                                appWindow.MoveAndResize(new Windows.Graphics.RectInt32(
                                    area.X + (area.Width - width) / 2, area.Y + (area.Height - height) / 2, width, height));
                        }
                    }
                }
                catch (Exception error) { SchoolPrintLayout.RecordFailure("Windows", "preview-placement", error); }
                await CheckSession();
                phase = "preview-controls";
                var print = new Microsoft.UI.Xaml.Controls.Button { Content = "اختيار الطابعة والطباعة" };
                var dismiss = new Microsoft.UI.Xaml.Controls.Button { Content = "إغلاق المعاينة" };
                var listPrinters674 = new Microsoft.UI.Xaml.Controls.Button { Content = "عرض طابعات ويندوز" };
                var pdf = new Microsoft.UI.Xaml.Controls.Button { Content = "حفظ PDF" };
                var printerList = new Microsoft.UI.Xaml.Controls.ComboBox { PlaceholderText = "اختر طابعة ويندوز", MinWidth = 240 };
                var send = new Microsoft.UI.Xaml.Controls.Button { Content = "طباعة على الطابعة المختارة" };
                var fallbackRow = new Microsoft.UI.Xaml.Controls.StackPanel { Spacing = 6, Visibility = Visibility.Collapsed };
                fallbackRow.Children.Add(printerList);
                fallbackRow.Children.Add(send);
                var message = new Microsoft.UI.Xaml.Controls.TextBlock { TextWrapping = TextWrapping.Wrap };
                var commands = new Microsoft.UI.Xaml.Controls.StackPanel
                {
                    Spacing = 6,
                    Padding = new Thickness(8),
                    FlowDirection = FlowDirection.RightToLeft
                };
                var buttons = new Microsoft.UI.Xaml.Controls.StackPanel { Orientation = Microsoft.UI.Xaml.Controls.Orientation.Horizontal, Spacing = 8 };
                buttons.Children.Add(print);
                buttons.Children.Add(pdf);
                buttons.Children.Add(dismiss);
                commands.Children.Add(buttons);
                commands.Children.Add(listPrinters674);
                commands.Children.Add(new Microsoft.UI.Xaml.Controls.TextBlock { Text = "Ctrl+P — اختيار الطابعة والطباعة", TextWrapping = TextWrapping.Wrap });
                commands.Children.Add(fallbackRow);
                commands.Children.Add(message);
                var commandScroll674 = new Microsoft.UI.Xaml.Controls.ScrollViewer { Content = commands, MaxHeight = 220, VerticalScrollBarVisibility = Microsoft.UI.Xaml.Controls.ScrollBarVisibility.Auto, HorizontalScrollBarVisibility = Microsoft.UI.Xaml.Controls.ScrollBarVisibility.Disabled };
                surface.Children.Add(commandScroll674);
                dismiss.Click += (_, _) => window.Close();
                var openingPrinter640 = false;
                // Explicit fallback even if the native dialog returns without showing any UI.
                async Task ShowInstalledPrinters674()
                {
                    await CheckSession();
                    var printers = await Bounded(Task.Run(InstalledPrinters671), TimeSpan.FromSeconds(10));
                    await CheckSession();
                    printerList.ItemsSource = printers;
                    printerList.SelectedIndex = -1;
                    send.IsEnabled = printers.Count > 0;
                    fallbackRow.Visibility = printers.Count > 0 ? Visibility.Visible : Visibility.Collapsed;
                    message.Text = printers.Count > 0 ? "اختر إحدى طابعات ويندوز أدناه." : "لم تُعثر على طابعة متاحة. يمكنك حفظ المستند PDF.";
                    if (printers.Count > 0) printerList.Focus(FocusState.Programmatic);
                }
                async Task OpenPrinter()
                {
                    await CheckSession();
                    try
                    {
                        core.ShowPrintUI(CoreWebView2PrintDialogKind.System);
                        message.Text = "";
                    }
                    catch (Exception error)
                    {
                        SchoolPrintLayout.RecordFailure("Windows", "preview-system-printer", error);
                        await CheckSession();
                        try
                        {
                            core.ShowPrintUI(CoreWebView2PrintDialogKind.Browser);
                            message.Text = "تم فتح خيارات الطباعة البديلة.";
                        }
                        catch (Exception fallback)
                        {
                            SchoolPrintLayout.RecordFailure("Windows", "preview-browser-printer", fallback);
                            await ShowInstalledPrinters674();
                        }
                    }
                }
                async Task RequestPrinter640(string origin = "button")
                {
                    if (openingPrinter640 || closed.Task.IsCompleted) return;
                    openingPrinter640 = true; print.IsEnabled = false;
                    try
                    {
                        await CheckSession();
#if DESKTOP_QA
                        if (origin == "keyboard" && Environment.GetEnvironmentVariable("SCHOOL_PRINT_PREVIEW638") == "1" && File.Exists(Path.Combine(SchoolStorage.BaseDataDirectory, "SYNTHETIC635")))
                            await File.WriteAllTextAsync(Path.Combine(SchoolStorage.BaseDataDirectory, "preview640-keyboard.txt"), "authorized-keyboard-request");
#endif
                        await OpenPrinter();
                    }
                    catch (OperationCanceledException) { if (!closed.Task.IsCompleted) window.Close(); }
                    catch (Exception error) { SchoolPrintLayout.RecordFailure("Windows", "preview-printer", error); message.Text = "تعذر بدء الطباعة؛ أعد المحاولة."; }
                    finally { openingPrinter640 = false; print.IsEnabled = true; }
                }
                print.Click += async (_, _) => await RequestPrinter640();
                async Task RunPreviewCommand671(Func<Task> execute)
                {
                    if (openingPrinter640 || closed.Task.IsCompleted) return;
                    openingPrinter640 = true;
                    try { await CheckSession(); await execute(); }
                    catch (OperationCanceledException) { if (!closed.Task.IsCompleted) window.Close(); }
                    catch (Exception error)
                    {
                        SchoolPrintLayout.RecordFailure("Windows", "preview-command", error);
                        if (!closed.Task.IsCompleted) message.Text = "تعذر إكمال عملية الطباعة أو الحفظ. المعاينة ما زالت مفتوحة.";
                    }
                    finally { openingPrinter640 = false; }
                }
                listPrinters674.Click += async (_, _) => await RunPreviewCommand671(ShowInstalledPrinters674);
                send.Click += async (_, _) => await RunPreviewCommand671(async () =>
                {
                    if (printerList.SelectedItem is not string printer) { message.Text = "اختر الطابعة أولاً."; return; }
                    var chosen = CreatePrintSettings();
                    chosen.PrinterName = printer;
                    await CheckSession();
                    async Task<CoreWebView2PrintStatus> Print() => await core.PrintAsync(chosen);
                    var status = await Bounded(Print(), TimeSpan.FromSeconds(60));
                    if (!closed.Task.IsCompleted) message.Text = status == CoreWebView2PrintStatus.Succeeded
                        ? "أُرسل المستند إلى الطابعة."
                        : "تعذر إرسال المستند إلى الطابعة المحددة. يمكنك حفظه PDF.";
                });
                pdf.Click += async (_, _) => await RunPreviewCommand671(async () =>
                {
                    var picker = new Windows.Storage.Pickers.FileSavePicker { SuggestedFileName = SchoolPrintLayout.SafeTitle(title) };
                    picker.FileTypeChoices.Add("PDF", new List<string> { ".pdf" });
                    WinRT.Interop.InitializeWithWindow.Initialize(picker, WinRT.Interop.WindowNative.GetWindowHandle(window));
                    var destination = await picker.PickSaveFileAsync();
                    if (destination is null) return;
                    await CheckSession();
                    var directory = Path.Combine(FileSystem.Current.CacheDirectory, "documents", Guid.NewGuid().ToString("N"));
                    Directory.CreateDirectory(directory);
                    var temporary = Path.Combine(directory, "document.pdf");
                    try
                    {
                        async Task<bool> Render() => await core.PrintToPdfAsync(temporary, CreatePrintSettings());
                        if (!await Bounded(Render(), TimeSpan.FromSeconds(60))) throw new IOException("تعذر إنشاء PDF.");
                        await CheckSession();
                        SchoolPrintLayout.VerifyPdf(temporary);
                        File.Copy(temporary, destination.Path, overwrite: true);
                        message.Text = "تم حفظ المستند PDF.";
                    }
                    finally
                    {
                        try { Directory.Delete(directory, recursive: true); }
                        catch (Exception error) { SchoolPrintLayout.RecordFailure("Windows", "preview-pdf-cleanup", error); }
                    }
                });
                var shortcut640 = new Microsoft.UI.Xaml.Input.KeyboardAccelerator
                {
                    Key = Windows.System.VirtualKey.P,
                    Modifiers = Windows.System.VirtualKeyModifiers.Control
                };
                shortcut640.Invoked += async (_, e) =>
                {
                    e.Handled = true;
                    await RequestPrinter640("keyboard");
                };
                surface.KeyboardAccelerators.Add(shortcut640);
                // WebView2 may consume keyboard events while its content has
                // focus. Only the host-injected listener may request printing.
                // Document scripts, external navigation and network stay blocked.
                var printNonce640 = "school-print640:" + Guid.NewGuid().ToString("N");
                try
                {
                    settings.IsWebMessageEnabled = true;
                    core.WebMessageReceived += async (_, e) =>
                    {
                        if (!string.Equals(e.Source, address, StringComparison.Ordinal)) return;
                        string token; try { token = e.TryGetWebMessageAsString(); } catch { return; }
                        if (!string.Equals(token, printNonce640, StringComparison.Ordinal)) return;
                        await RequestPrinter640("keyboard");
                    };
                    var tokenJson = System.Text.Json.JsonSerializer.Serialize(printNonce640);
                    async Task<string> InstallShortcut640() => await core.ExecuteScriptAsync(
                        "(()=>{document.addEventListener('keydown',e=>{if(e.ctrlKey&&!e.altKey&&!e.shiftKey&&!e.metaKey&&(e.code==='KeyP'||String(e.key).toLowerCase()==='p')){e.preventDefault();e.stopImmediatePropagation();if(!e.repeat)window.chrome.webview.postMessage(" + tokenJson + ");}},true);return true;})()");
                    await Bounded(InstallShortcut640(), TimeSpan.FromSeconds(10));
                }
                catch (Exception error) when (error is not OperationCanceledException)
                {
                    settings.IsWebMessageEnabled = false;
                    SchoolPrintLayout.RecordFailure("Windows", "preview-shortcut-install", error);
                }
                // Selecting a printer is optional and failure must not destroy
                // the rendered document. All entry points share the session gate.
                if (dialog.Value == CoreWebView2PrintDialogKind.System) await RequestPrinter640();
                // Keep the backing WebView alive until the user closes preview.
                // Close an abandoned document on logout/role/workspace changes.
                while (!closed.Task.IsCompleted)
                {
                    await Task.WhenAny(closed.Task, Task.Delay(500));
                    if (!closed.Task.IsCompleted && authorized is not null && !await authorized()) break;
                }
                completed = true;
                return "";
            }
            if (printToDefault)
            {
                phase = "default-printer";
                var settingsForPrinter = CreatePrintSettings();
                await CheckSession();
                async Task<CoreWebView2PrintStatus> SendToPrinter() => await core.PrintAsync(settingsForPrinter);
                var status = await Bounded(SendToPrinter(), TimeSpan.FromSeconds(60));
                if (status != CoreWebView2PrintStatus.Succeeded)
                    throw new IOException(status == CoreWebView2PrintStatus.PrinterUnavailable
                        ? "الطابعة الافتراضية غير متاحة. اختر طابعة من إعدادات ويندوز أو احفظ المستند PDF."
                        : "تعذر إرسال المستند إلى الطابعة الافتراضية.");
                completed = true;
                return "";
            }
            phase = "pdf-settings";
            var pdfSettings = CreatePrintSettings();
            var folder = Path.Combine(FileSystem.Current.CacheDirectory, "documents", Guid.NewGuid().ToString("N"));
            Directory.CreateDirectory(folder);
            output = Path.Combine(folder, SchoolPrintLayout.SafeTitle(title) + ".pdf");
            phase = "pdf-render";
            async Task<bool> RenderPdf() => await core.PrintToPdfAsync(output, pdfSettings);
            if (!await Bounded(RenderPdf(), TimeSpan.FromSeconds(60))) throw new IOException("تعذر إنشاء PDF من عارض المستندات.");
            await CheckSession();
            SchoolPrintLayout.VerifyPdf(output);
            completed = true;
            return output;
        }
        catch (OperationCanceledException) { throw; }
        catch (Exception error)
        {
            SchoolPrintLayout.RecordFailure("Windows", phase, error);
            throw new InvalidOperationException("تعذر تجهيز المستند في مرحلة " + phase + ". يمكنك إعادة المحاولة أو حفظ PDF. رمز التشخيص: " + error.HResult.ToString("X8") + (phase == "default-printer" && error is IOException ? " — " + error.Message : ""), error);
        }
        finally
        {
            try { if (!closed.Task.IsCompleted) window?.Close(); } catch (Exception e) { SchoolPrintLayout.RecordFailure("Windows", "close", e); }
            try { view?.Close(); } catch (Exception e) { SchoolPrintLayout.RecordFailure("Windows", "dispose", e); }
            if (!completed && output is not null) try { File.Delete(output); } catch { }
            Gate.Release();
        }
    }
    [StructLayout(LayoutKind.Sequential)]
    private struct PrinterInfo4
    {
        public nint Name;
        public nint Server;
        public uint Attributes;
    }

    [DllImport("winspool.drv", CharSet = CharSet.Unicode, EntryPoint = "EnumPrintersW", SetLastError = true)]
    [return: MarshalAs(UnmanagedType.Bool)]
    private static extern bool EnumPrinters671(uint flags, string? name, uint level, nint buffer, uint bytes,
        out uint needed, out uint count);

    private static List<string> InstalledPrinters671()
    {
        const uint localAndConnected = 2 | 4;
        EnumPrinters671(localAndConnected, null, 4, 0, 0, out var needed, out _);
        if (needed == 0) return new List<string>();
        if (needed > 8 * 1024 * 1024) throw new IOException("قائمة الطابعات تتجاوز الحد المتاح.");
        var buffer = Marshal.AllocHGlobal(checked((int)needed));
        try
        {
            if (!EnumPrinters671(localAndConnected, null, 4, buffer, needed, out _, out var count))
                throw new System.ComponentModel.Win32Exception(Marshal.GetLastWin32Error());
            var stride = Marshal.SizeOf<PrinterInfo4>();
            if (count > needed / (uint)stride) throw new IOException("تعذر قراءة قائمة الطابعات.");
            var names = new HashSet<string>(StringComparer.CurrentCultureIgnoreCase);
            for (var i = 0; i < count; i++)
            {
                var entry = Marshal.PtrToStructure<PrinterInfo4>(IntPtr.Add(buffer, checked(i * stride)));
                var name = Marshal.PtrToStringUni(entry.Name);
                if (!string.IsNullOrWhiteSpace(name)) names.Add(name);
            }
            var result = new List<string>(names);
            result.Sort(StringComparer.CurrentCultureIgnoreCase);
            return result;
        }
        finally { Marshal.FreeHGlobal(buffer); }
    }

    private static async Task WaitReady(Task ready, Task closed, TimeSpan timeout)
    {
        var result = await Task.WhenAny(ready, closed, Task.Delay(timeout));
        if (result == closed) throw new OperationCanceledException("أُغلقت نافذة المستند.");
        if (result != ready) throw new TimeoutException("انتهت مهلة تجهيز نافذة المستند.");
        await ready;
    }
}

internal static class SchoolPrintService
{
    public static async Task PrintToDefaultAsync(string html, string title, Func<Task<bool>>? authorized = null)
        => await SchoolPdfService.RenderAsync(html, title, null, authorized, printToDefault: true);

    public static async Task PrintAsync(string html, string title, bool systemDialog, Func<Task<bool>>? authorized = null)
        => await SchoolPdfService.RenderAsync(html, title, systemDialog ? CoreWebView2PrintDialogKind.System : CoreWebView2PrintDialogKind.Browser, authorized);
}
