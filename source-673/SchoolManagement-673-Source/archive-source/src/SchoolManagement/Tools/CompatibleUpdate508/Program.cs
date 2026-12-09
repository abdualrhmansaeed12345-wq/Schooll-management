using System.Reflection;
using System.Security.Principal;
using System.Text;

namespace SchoolManagement.CompatibleUpdate508;

internal static class Program508
{
    private static async Task<int> Main(string[] args)
    {
        Console.OutputEncoding = new UTF8Encoding(false);
        Console.InputEncoding = Encoding.UTF8;
        var pauseAtEnd = args.Length == 0 && OperatingSystem.IsWindows() &&
            Environment.UserInteractive && !Console.IsInputRedirected && !Console.IsOutputRedirected;
        try
        {
            if (args.Length == 1 && args[0] == "--help")
            {
                Console.WriteLine("CreateCompatibleUpdate508.exe [--original \"C:\\Backups\\SchoolSetup.exe\"]");
                Console.WriteLine("CreateCompatibleUpdate508.exe --verify-kit");
                Console.WriteLine("تنشئ هذه الأداة حزمة تحديث فقط. لا تشغّل المثبّت القديم ولا تعدّل المدرسة المثبتة.");
                return 0;
            }
            if (!OperatingSystem.IsWindows())
                throw new IOException("هذه الأداة مخصصة لنظام Windows ‏64 بت.");
            if (new WindowsPrincipal(WindowsIdentity.GetCurrent()).IsInRole(WindowsBuiltInRole.Administrator))
                throw new IOException("شغّل الأداة تشغيلًا عاديًا بحسابك، دون اختيار «تشغيل كمسؤول».");
            var verifyOnly = args.Length == 1 && args[0] == "--verify-kit";
            if (!verifyOnly && args.Length != 0 && !(args.Length == 2 && args[0] == "--original"))
                throw new IOException("استخدم --help لعرض المعاملات المتاحة.");
            using var embedded = Assembly.GetExecutingAssembly().GetManifestResourceStream("CompatibleUpdate508.Manifest")
                ?? throw new IOException("هذه نسخة إعداد غير مختومة؛ لم تُضمّن بصمات الحزمة النهائية. لا تستخدمها للتحديث.");
            using var memory = new MemoryStream();
            embedded.CopyTo(memory);
            var root = Path.GetFullPath(Path.Combine(AppContext.BaseDirectory, ".."));
            Console.WriteLine("جارٍ التحقق من سلامة جميع ملفات حزمة التحديث...");
            var kit = CompatibleKit508.Verify(root, memory.ToArray());
            if (verifyOnly)
            {
                Console.WriteLine("ملفات الحزمة مطابقة للبصمات المضمّنة. لم تُقرأ مدرسة مثبتة ولم يبدأ تحديث.");
                return 0;
            }
            Console.WriteLine("اختر نسختك الموثوقة من ملف SchoolSetup.exe الكامل الأصلي الذي ثُبّتت به المدرسة.");
            Console.WriteLine("تُقرأ هذه النسخة فقط للاحتفاظ بمتطلبات التشغيل المطابقة. لا يتم تشغيلها.");
            var original = args.Length == 2 ? args[1] : Prompt508();
            var result = await CompatibleKit508.Build(kit, original, Console.WriteLine);
            Console.WriteLine("تم إنشاء حزمة تحديث 508 والتحقق منها:");
            Console.WriteLine(result.Installer);
            Console.WriteLine("SHA256: " + result.Sha256);
            Console.WriteLine("لم يُحدّث البرنامج المثبت بعد. اقرأ README_AR.txt، ثم شغّل المثبّت الناتج واختر تحديث التثبيت القائم.");
            return 0;
        }
        catch (Exception error)
        {
            Console.Error.WriteLine("توقّف إنشاء التحديث دون تشغيل أي مثبّت أو تعديل المدرسة المثبتة.");
            Console.Error.WriteLine(error.Message);
            return 1;
        }
        finally
        {
            if (pauseAtEnd)
            {
                Console.WriteLine("اضغط Enter لإغلاق هذه النافذة.");
                Console.ReadLine();
            }
        }
    }

    private static string Prompt508()
    {
        Console.Write("المسار الكامل للمثبّت الأصلي: ");
        var value = Console.ReadLine()?.Trim() ?? "";
        if (value.Length >= 2 && value[0] == '"' && value[^1] == '"') value = value[1..^1];
        if (value.Length == 0) throw new IOException("لم يُحدد ملف المثبّت الأصلي.");
        return value;
    }
}
