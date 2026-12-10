using System;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.Maui.Controls;
using Microsoft.Maui.Graphics;
using Microsoft.Maui.ApplicationModel.DataTransfer;

namespace SchoolManagement.Mobile;

internal sealed class SchoolApplicationApprovalView481 : ContentView
{
    private readonly SchoolApplicationApprovalRequired481 _approval;
    private readonly Func<Task> _approved;
    private readonly Editor _request, _code;
    private readonly Label _message;
    private readonly Button _generate, _copy, _apply;
    private SchoolApplicationAuthorization481.Context? _context;
    private string? _savedCode;
    private bool _busy;
    private long _phaseEpoch731;
    internal SchoolApplicationApprovalView481(SchoolApplicationApprovalRequired481 approval, Func<Task> approved)
    {
        _approval = approval; _approved = approved; _context = approval.Context; _savedCode = approval.SavedCode;
        Unloaded += (_, _) => Interlocked.Increment(ref _phaseEpoch731);
        FlowDirection = SchoolUiLanguage742.Language == "en" ? Microsoft.Maui.FlowDirection.LeftToRight : Microsoft.Maui.FlowDirection.RightToLeft; BackgroundColor = Color.FromArgb("#F4F6FA");
        _request = new Editor { Text = _context?.Request ?? "", IsReadOnly = true, AutoSize = EditorAutoSizeOption.TextChanges, MinimumHeightRequest = 95, MaximumHeightRequest = 150, FlowDirection = Microsoft.Maui.FlowDirection.LeftToRight, FontSize = 13, TextColor = Color.FromArgb("#142D4E"), BackgroundColor = Colors.White };
        _code = new Editor { Placeholder = "SCHAPP481.…", AutoSize = EditorAutoSizeOption.TextChanges, MinimumHeightRequest = 105, MaximumHeightRequest = 180, FlowDirection = Microsoft.Maui.FlowDirection.LeftToRight, FontSize = 13, TextColor = Color.FromArgb("#142D4E"), BackgroundColor = Colors.White, IsVisible = _savedCode is null };
        _message = new Label { Text = approval.Message, TextColor = Color.FromArgb("#8C4B12"), FontSize = 15 };
        _generate = new Button { Text = SchoolUiLanguage742.Text("إنشاء طلب اعتماد الجهاز"), BackgroundColor = Color.FromArgb("#142D4E"), TextColor = Colors.White };
        _copy = new Button { Text = SchoolUiLanguage742.Text("نسخ الطلب للإدارة"), BackgroundColor = Color.FromArgb("#D5B675"), TextColor = Color.FromArgb("#142D4E") };
        _apply = new Button { Text = _savedCode is null ? SchoolUiLanguage742.Text("اعتماد الجهاز وفتح المدرسة") : SchoolUiLanguage742.Text("متابعة الاعتماد المحفوظ وفتح المدرسة"), BackgroundColor = Color.FromArgb("#142D4E"), TextColor = Colors.White };
        _generate.Clicked += async (_, _) => await GenerateAsync();
        _copy.Clicked += async (_, _) =>
        {
            if (_busy) return;
            if (_context is null) await GenerateAsync();
            if (_context is not null)
            {
                try { await Clipboard.Default.SetTextAsync(_context.Request); _message.Text = SchoolUiLanguage742.Text("نُسخ الطلب الموحد. أرسله إلى إدارة البرنامج، ثم ألصق رمز التصريح الذي ترسله الإدارة."); }
                catch (Exception error) { _message.Text = SchoolUiLanguage742.Text("تعذر نسخ الطلب: ") + error.Message; }
            }
        };
        _apply.Clicked += async (_, _) =>
        {
            if (_busy) return; SetBusy(true);
            var phaseEpoch = Interlocked.Increment(ref _phaseEpoch731);
            var phaseOpen = true;
            try
            {
                if (_context is null) throw new InvalidOperationException("أنشئ طلب هذا الجهاز أولًا.");
                var context = _context;
                var code = _savedCode ?? _code.Text ?? "";
                _message.Text = SchoolUiLanguage742.Text("جارٍ التحقق من التصريح وملفات المدرسة…");
                await SchoolApplicationAuthorization481.ApplyCurrentAsync(context, code, phase => Dispatcher.Dispatch(() =>
                {
                    if (!phaseOpen || phaseEpoch != Volatile.Read(ref _phaseEpoch731) || !_busy || !ReferenceEquals(context, _context)) return;
                    _message.Text = phase switch
                    {
                        SchoolApplicationAuthorization481.Phase731.VerifyingPermit => "جارٍ التحقق من التصريح وملفات المدرسة…",
                        SchoolApplicationAuthorization481.Phase731.SavingDeviceApproval => "جارٍ تأكيد ملفات المدرسة وحفظ اعتماد هذا الجهاز…",
                        SchoolApplicationAuthorization481.Phase731.StartingSchoolService => "تم التحقق من التصريح. جارٍ تشغيل خدمة المدرسة وفحص اتصالها؛ وافق على نافذة صلاحيات Windows إذا ظهرت…",
                        SchoolApplicationAuthorization481.Phase731.VerifyingLocalAdmission => "جارٍ فحص اعتماد المدرسة على هذا الجهاز قبل فتحها…",
                        _ => _message.Text
                    };
                }));
                phaseOpen = false;
                if (phaseEpoch != Volatile.Read(ref _phaseEpoch731)) return;
                _message.Text = SchoolUiLanguage742.Text("اكتمل اعتماد الجهاز. جارٍ فتح المدرسة…");
                await _approved();
            }
            catch (Exception error) { if (phaseEpoch == Volatile.Read(ref _phaseEpoch731)) _message.Text = SchoolUiLanguage742.Text("تعذّر إكمال خطوة الاعتماد. ") + SchoolUiLanguage742.Text(string.IsNullOrWhiteSpace(error.Message) ? "أعد المحاولة من هذه الشاشة." : error.Message); }
            finally
            {
                phaseOpen = false;
                // Unloading retires presentation ownership, not this task's
                // busy state. No newer command can start while _busy is true;
                // a reattached instance must become usable when it finishes.
                SetBusy(false);
            }
        };
        var body = new VerticalStackLayout { Padding = new Microsoft.Maui.Thickness(24), Spacing = 12, MaximumWidthRequest = 820, HorizontalOptions = LayoutOptions.Fill, Children = {
            new Label { Text = SchoolUiLanguage742.Text("اعتماد جهاز المدرسة"), FontSize = 25, FontAttributes = FontAttributes.Bold, TextColor = Color.FromArgb("#142D4E") },
            new Label { Text = SchoolUiLanguage742.Text("طلب واحد لاعتماد البرنامج وخدمة المدرسة على هذا الكمبيوتر."), FontSize = 15, TextColor = Color.FromArgb("#52657D") },
            _message,
            new Label { Text = SchoolUiLanguage742.Text("رمز المدرسة"), FontSize = 14, TextColor = Color.FromArgb("#52657D") },
            new Label { Text = approval.School, FontSize = 19, FontAttributes = FontAttributes.Bold, TextColor = Color.FromArgb("#142D4E"), FlowDirection = Microsoft.Maui.FlowDirection.LeftToRight },
            _generate, _request, _copy,
            new Label { Text = SchoolUiLanguage742.Text("تصريح إدارة البرنامج"), TextColor = Color.FromArgb("#142D4E") }, _code, _apply,
            new Label { Text = SchoolUiLanguage742.Text("يُحفظ الاعتماد لهذا الجهاز وحساب Windows الحالي. لا يتضمن الطلب سجلات الطلاب أو كلمات المرور، وتبقى مدة اشتراك المدرسة كما هي."), FontSize = 13, TextColor = Color.FromArgb("#52657D") }
        }};
        Content = new ScrollView { Content = body };
        SetBusy(false);
    }
    private async Task GenerateAsync()
    {
        if (_busy) return; SetBusy(true);
        _message.Text = SchoolUiLanguage742.Text("جارٍ إنشاء طلب الاعتماد. وافق على نافذة صلاحيات Windows إذا ظهرت.");
        await Task.Yield();
        try
        {
            var context = await SchoolApplicationAuthorization481.CreateCurrentAsync(_approval.Root, _approval.School);
            if (string.IsNullOrWhiteSpace(context.Request)) throw new InvalidOperationException("لم يرجع النظام نص الطلب. أعد المحاولة.");
            if (_context is not null && _context.Request != context.Request)
            {
                _savedCode = null;
                _code.Text = "";
            }
            _context = context;
            _request.Text = context.Request;
            _code.IsVisible = _savedCode is null;
            _apply.Text = SchoolUiLanguage742.Text(_savedCode is null ? "اعتماد الجهاز وفتح المدرسة" : "متابعة الاعتماد المحفوظ وفتح المدرسة");
            _message.Text = SchoolUiLanguage742.Text("الطلب جاهز. بعد اعتماد الإدارة مرة واحدة سيُحفظ التصريح، ولن يُطلب مجددًا عند إعادة فتح البرنامج على هذا الجهاز.");
        }
        catch (Exception error) { _message.Text = error.Message; }
        finally { SetBusy(false); }
    }
    private void SetBusy(bool busy) { _busy = busy; _generate.IsEnabled = _copy.IsEnabled = !busy; _apply.IsEnabled = !busy && _context is not null; }
}
