using Microsoft.Maui;
using Microsoft.Maui.Hosting;
namespace SchoolManagement.Mobile.WinUI;
public partial class App : MauiWinUIApplication
{
    private static System.Threading.Mutex? _installationLease415;
    [System.Runtime.InteropServices.DllImport("user32.dll", CharSet = System.Runtime.InteropServices.CharSet.Unicode)]
    private static extern int MessageBoxW(System.IntPtr owner, string text, string title, uint flags);
    public App()
    {
        var directory = System.AppContext.BaseDirectory;
#if DESKTOP_QA
        directory = System.Environment.GetEnvironmentVariable("SCHOOL_DESKTOP_QA_DIR") ?? directory;
#endif
        try
        {
            if (!SchoolInstanceLease415.TryAcquire(directory, out _installationLease415))
            {
                MessageBoxW(System.IntPtr.Zero, "برنامج المدرسة مفتوح من هذا المجلد بالفعل. استخدم النافذة المفتوحة أو أغلقها بالطريقة العادية قبل إعادة التشغيل. لم تُفتح قاعدة البيانات في هذه النسخة الثانية.", "نظام إدارة المدارس", 0x00000040 | 0x00100000 | 0x00080000);
                System.Environment.Exit(0);
                return;
            }
        }
        catch (System.Exception)
        {
            MessageBoxW(System.IntPtr.Zero, "تعذر تأمين جلسة كتابة واحدة لهذا المجلد. لم تُفتح البيانات؛ راجع صلاحية مجلد البرنامج.", "حماية البيانات المحلية", 0x00000010 | 0x00100000 | 0x00080000);
            System.Environment.Exit(1);
            return;
        }
        InitializeComponent();
    }
    protected override MauiApp CreateMauiApp() => MauiProgram.CreateMauiApp();
}
