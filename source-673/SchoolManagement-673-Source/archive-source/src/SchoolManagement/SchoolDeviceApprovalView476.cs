using System;
using System.Threading.Tasks;
using Microsoft.Maui.Controls;
using Microsoft.Maui.Graphics;
using Microsoft.Maui.ApplicationModel.DataTransfer;
namespace SchoolManagement.Mobile;
internal sealed class SchoolDeviceApprovalView476 : ContentView
{
    private readonly SchoolDeviceApprovalRequired476 _approval;
    private readonly Func<Task> _approved;
    private readonly Entry _school;
    private readonly Editor _request, _code;
    private readonly Label _message;
    private readonly Button _generate, _copy, _apply;
    private string _requestText = "";
    private bool _busy;
    internal SchoolDeviceApprovalView476(SchoolDeviceApprovalRequired476 approval, Func<Task> approved)
    {
        _approval = approval; _approved = approved; FlowDirection = SchoolUiLanguage742.Language == "en" ? Microsoft.Maui.FlowDirection.LeftToRight : Microsoft.Maui.FlowDirection.RightToLeft; BackgroundColor = Color.FromArgb("#F4F6FA");
        _school = new Entry { Text = approval.School, Placeholder = "SCH-XXXXXX", FlowDirection = Microsoft.Maui.FlowDirection.LeftToRight, TextColor = Color.FromArgb("#142D4E"), FontSize = 16 };
        _request = new Editor { IsReadOnly = true, AutoSize = EditorAutoSizeOption.TextChanges, MinimumHeightRequest = 95, MaximumHeightRequest = 150, FlowDirection = Microsoft.Maui.FlowDirection.LeftToRight, FontSize = 13, TextColor = Color.FromArgb("#142D4E"), BackgroundColor = Colors.White };
        _code = new Editor { Placeholder = "SCHD476.…", AutoSize = EditorAutoSizeOption.TextChanges, MinimumHeightRequest = 105, MaximumHeightRequest = 180, FlowDirection = Microsoft.Maui.FlowDirection.LeftToRight, FontSize = 13, TextColor = Color.FromArgb("#142D4E"), BackgroundColor = Colors.White };
        _message = new Label { Text = approval.Message, TextColor = Color.FromArgb("#8C4B12"), FontSize = 15 };
        _generate = new Button { Text = SchoolUiLanguage742.Text("إنشاء طلب اعتماد الجهاز"), BackgroundColor = Color.FromArgb("#142D4E"), TextColor = Colors.White };
        _copy = new Button { Text = SchoolUiLanguage742.Text("نسخ الطلب للإدارة"), BackgroundColor = Color.FromArgb("#D5B675"), TextColor = Color.FromArgb("#142D4E") };
        _apply = new Button { Text = SchoolUiLanguage742.Text("التحقق من تصريح الإدارة والمتابعة"), BackgroundColor = Color.FromArgb("#142D4E"), TextColor = Colors.White };
        _generate.Clicked += async (_, _) => await GenerateAsync();
        _copy.Clicked += async (_, _) => { if (_requestText.Length == 0) await GenerateAsync(); if (_requestText.Length > 0) { await Clipboard.Default.SetTextAsync(_requestText); _message.Text = SchoolUiLanguage742.Text("نُسخ طلب الجهاز. أرسله إلى إدارة البرنامج ثم ألصق التصريح الموقّع أدناه."); } };
        _apply.Clicked += async (_, _) =>
        {
            if (_busy) return; SetBusy(true);
            try
            {
                if (_requestText.Length == 0) throw new InvalidOperationException("أنشئ طلب هذا الجهاز أولًا.");
                var code = _code.Text ?? ""; var request = _requestText;
                await Task.Run(() => SchoolDataBinding476.Apply(_approval.Context, request, code));
                _message.Text = SchoolUiLanguage742.Text("اعتمد الجهاز لهذه المدرسة. جارٍ إعادة التحقق…"); await _approved();
            }
            catch (Exception error) { _message.Text = SchoolUiLanguage742.Text("تعذّر إكمال خطوة الاعتماد. ") + (string.IsNullOrWhiteSpace(error.Message) ? SchoolUiLanguage742.Text("أعد المحاولة من هذه الشاشة.") : error.Message); }
            finally { SetBusy(false); }
        };
        var body = new VerticalStackLayout { Padding = new Microsoft.Maui.Thickness(24), Spacing = 12, MaximumWidthRequest = 820, HorizontalOptions = LayoutOptions.Fill, Children = {
            new Label { Text = SchoolUiLanguage742.Text("اعتماد جهاز المدرسة"), FontSize = 25, FontAttributes = FontAttributes.Bold, TextColor = Color.FromArgb("#142D4E") },
            new Label { Text = SchoolUiLanguage742.Text("تصريح من إدارة البرنامج لهذا الكمبيوتر ونسخة البيانات المحددة."), FontSize = 15, TextColor = Color.FromArgb("#52657D") },
            _message, new Label { Text = SchoolUiLanguage742.Text("رمز المدرسة"), TextColor = Color.FromArgb("#142D4E") }, _school,
            _generate, _request, _copy,
            new Label { Text = SchoolUiLanguage742.Text("تصريح الإدارة"), TextColor = Color.FromArgb("#142D4E") }, _code, _apply,
            new Label { Text = SchoolUiLanguage742.Text("لا يتضمن الطلب سجلات الطلاب أو كلمات المرور. لا يغيّر تصريح الجهاز مدة اشتراك المدرسة، وتبقى الملفات الأصلية محفوظة."), FontSize = 13, TextColor = Color.FromArgb("#52657D") }
        }};
        Content = new ScrollView { Content = body };
        Loaded += async (_, _) => { if (SchoolDeviceGrant476.ValidSchool(_school.Text ?? "") && _requestText.Length == 0) await GenerateAsync(); };
    }
    private async Task GenerateAsync()
    {
        if (_busy) return; SetBusy(true);
        _message.Text = SchoolUiLanguage742.Text("جارٍ إنشاء طلب اعتماد الجهاز…");
        try
        {
            var school = _school.Text ?? "";
            var request = await Task.Run(() => SchoolDataBinding476.CreateRequest(_approval.Context, school));
            if (string.IsNullOrWhiteSpace(request)) throw new InvalidOperationException("لم يرجع النظام نص الطلب. أعد المحاولة.");
            _requestText = request;
            _request.Text = request;
            _message.Text = SchoolUiLanguage742.Text("هذا الطلب يخص الجهاز والمدرسة ونسخة البيانات الحالية فقط.");
        }
        catch (Exception error) { _requestText = ""; _request.Text = ""; _message.Text = error.Message; }
        finally { SetBusy(false); }
    }
    private void SetBusy(bool busy) { _busy = busy; _generate.IsEnabled = _copy.IsEnabled = _apply.IsEnabled = !busy; }
}
