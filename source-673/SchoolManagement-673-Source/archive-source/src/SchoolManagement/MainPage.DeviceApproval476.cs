using System;
using System.Threading.Tasks;
using Microsoft.Maui.ApplicationModel;
using Microsoft.Maui.Controls;
using Microsoft.Maui.Graphics;
namespace SchoolManagement.Mobile;
public sealed partial class MainPage
{
    private bool _deviceApprovalShown476;
    private async Task ShowDeviceApproval476Async(SchoolDeviceApprovalRequired476 approval, Func<Task>? afterApproval = null)
    {
        if (_deviceApprovalShown476) return;
        _deviceApprovalShown476 = true;
        await MainThread.InvokeOnMainThreadAsync(async () =>
        {
            var page = new ContentPage { Title = "اعتماد جهاز المدرسة", BackgroundColor = Color.FromArgb("#F4F6FA") };
            page.Content = new SchoolDeviceApprovalView476(approval, async () =>
            {
                await Navigation.PopModalAsync(); _deviceApprovalShown476 = false;
                if (afterApproval is not null) await afterApproval();
                else await ShowJsToastAsync("اعتمد الجهاز لهذه المدرسة. أعد محاولة الدخول بحساب المدرسة وكلمة المرور.");
            });
            page.Disappearing += (_, _) => _deviceApprovalShown476 = false;
            await Navigation.PushModalAsync(page);
        });
    }
}
