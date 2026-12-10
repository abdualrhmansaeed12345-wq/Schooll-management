using System;
using System.Threading.Tasks;
using Microsoft.Maui;
using Microsoft.Maui.Controls;
using Microsoft.Maui.Graphics;
namespace SchoolManagement.Mobile;
// Render a lightweight native frame before activating the WebView and local UI.
// Account authentication, school storage and all operation handlers are unchanged.
internal sealed class StartupPage : ContentPage
{
    private readonly Action<MainPage> _ready;
    private readonly ContentPage _host;
    private readonly MainPage? _retainedPage;
    private readonly Label _status;
    private readonly ActivityIndicator _progress;
    private readonly Button _retry;
    private readonly Button _returnOriginal;
    private readonly View _startupFrame;
    private bool _starting;
    private bool _completed;
    public StartupPage(Action<MainPage> ready, MainPage? retainedPage = null)
    {
        _ready = ready;
        _retainedPage = retainedPage;
        _host = retainedPage is null ? this : retainedPage;
        _host.BackgroundColor = Color.FromArgb("#F2F8FC");
        _status = new Label { Text = SchoolUiLanguage742.Text("جارٍ تجهيز النظام…"), FontSize = 16, TextColor = Color.FromArgb("#17627A"), HorizontalTextAlignment = TextAlignment.Center };
        _progress = new ActivityIndicator { IsRunning = true, Color = Color.FromArgb("#079BA5"), HeightRequest = 40 };
        _retry = new Button { Text = SchoolUiLanguage742.Text("إعادة المحاولة"), IsVisible = false, BackgroundColor = Color.FromArgb("#0A4776"), TextColor = Colors.White };
        _retry.Clicked += async (_, _) => await StartAsync();
        _returnOriginal = new Button { Text = SchoolUiLanguage742.Text("الرجوع إلى مساحة البيانات الأصلية"), IsVisible = false, BackgroundColor = Color.FromArgb("#0A4776"), TextColor = Colors.White };
        _returnOriginal.Clicked += async (_, _) =>
        {
            if (_starting || _completed || !_returnOriginal.IsEnabled) return;
            _returnOriginal.IsEnabled = false;
            try
            {
                // Change only the selected workspace preference. Every device
                // and host authorization check is executed again by StartAsync.
                SchoolStorage.UseOriginalDirectory387();
                await StartAsync();
            }
            catch (Exception ex)
            {
                _status.Text = SchoolUiLanguage742.Text("تعذر الرجوع إلى المساحة الأصلية؛ لم تُحذف الملفات. ") + ex.Message;
            }
            finally { _returnOriginal.IsEnabled = true; }
        };
        _host.Content = new VerticalStackLayout { Spacing = 20, Padding = new Microsoft.Maui.Thickness(24), VerticalOptions = LayoutOptions.Center, Children = {
            new Label { Text = SchoolUiLanguage742.Text("نظام إدارة المدارس المتكامل"), FontSize = 23, FontAttributes = FontAttributes.Bold, TextColor = Color.FromArgb("#083B64"), HorizontalTextAlignment = TextAlignment.Center }, _progress, _status, _returnOriginal, _retry } };
        _startupFrame = _host.Content;
        _host.Loaded += async (_, _) => await StartAsync();
    }
    private async Task StartAsync()
    {
        if (_starting || _completed) return;
        _starting = true;
        _host.Content = _startupFrame;
        _retry.IsVisible = false;
        _returnOriginal.IsVisible = false;
        _progress.IsRunning = true;
        _status.Text = SchoolUiLanguage742.Text("جارٍ تجهيز النظام…");
        try
        {
            // Yield to the native dispatcher so Android can finish displaying the
            // first window before WebView startup and packaged resources are loaded.
            await Task.Yield();
            if (_host.Handler == null) { _status.Text = SchoolUiLanguage742.Text("نافذة النظام غير جاهزة. أعد المحاولة بعد ظهورها."); _retry.IsVisible = true; return; }
            // Resolve only an unavailable recovery selection before the
            // authorization wrapper can turn it into an unrecoverable retry loop.
            // Never open MainPage or authorize any workspace in this branch.
            if (OperatingSystem.IsWindows())
            {
                string? problem;
                try { problem = SchoolStorage.UnavailableRecoverySelection387(); }
                catch (Exception ex)
                {
                    _status.Text = SchoolUiLanguage742.Text("تعذر فحص مساحة الاسترداد؛ ملفات المدرسة محفوظة. ") + ex.Message;
                    _retry.IsVisible = true;
                    return;
                }
                if (problem is not null)
                {
                    _status.Text = problem + SchoolUiLanguage742.Text(" يمكنك الرجوع إلى المساحة الأصلية دون حذف الملفات؛ سيُعاد التحقق من اعتماد الجهاز.");
                    _returnOriginal.IsVisible = true;
                    _retry.IsVisible = true;
                    return;
                }
            }
            // Setup only prepares the school. Both device scopes are admitted in
            // one native prompt before MainPage can open any business data.
            await SchoolApplicationAuthorization481.EnsureCurrentAsync();
            var page = _retainedPage ?? new MainPage();
            if (_retainedPage is not null)
                page.InitializeMainPage666();
            _ready(page);
            _completed = true;
        }
        catch (SchoolApplicationApprovalRequired481 ex)
        {
            _host.Content = new SchoolApplicationApprovalView481(ex, StartAsync);
        }
        catch (SchoolDeviceApprovalRequired476 ex)
        {
            _host.Content = new SchoolDeviceApprovalView476(ex, StartAsync);
        }
        catch (SchoolDeviceBindingException476 ex)
        {
            _status.Text = ex.Message;
            _retry.IsVisible = true;
        }
        catch (SchoolHostOwnershipException476 ex)
        {
            // Ownership refusal is not corrupt-data recovery; never offer a way
            // to bypass this gate by creating or switching a recovery workspace.
            _status.Text = ex.Message;
            _retry.IsVisible = true;
        }
        catch (Exception ex)
        {
            try { NativeStartupDiagnostics327.Record(SchoolStorage.BaseDataDirectory, "", "native-recovery-failed", 0, error: ex); }
            catch (Exception logError) { System.Diagnostics.Trace.WriteLine("Startup diagnostics unavailable: " + logError.GetType().Name); }
            _host.Content = new NativeRecoveryView387(StartAsync, SchoolUiLanguage742.Text("تعذر إنشاء الواجهة. نوع الخطأ: ") + ex.GetType().Name + SchoolUiLanguage742.Text(". ملفات المدرسة الأصلية محفوظة."));
        }
        finally { _starting = false; _progress.IsRunning = false; }
    }
}
