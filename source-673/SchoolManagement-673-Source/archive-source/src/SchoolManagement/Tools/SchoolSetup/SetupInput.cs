using System.Diagnostics;
using System.Net;
using System.Net.Sockets;
using System.Text.RegularExpressions;

namespace SchoolSetup;

internal sealed record SetupInput(string SchoolId, string LanIPv4, string Scope = "All", string Mode = "Auto", string InstallRoot = "", string ConnectionMode = "Lan")
{
    internal const string CodeHelp = "للمدرسة الجديدة اختر «مدرسة جديدة / متابعة التهيئة» واكتب SCH- ثم ٦ إلى ٢٤ حرفًا إنجليزيًا أو رقمًا من ٢ إلى ٩، أو اتركه فارغًا لتوليد رمز. يُثبّت الرمز عند أول تهيئة. للمدرسة القائمة استخدم رمز SCH- نفسه الظاهر في برنامج المدير؛ لا تنشئ رمزًا بديلًا.";
    internal static string Normalize(string value) => value.Trim().ToUpperInvariant();
    internal static bool ValidSchool(string value) => Regex.IsMatch(value, @"\ASCH-[A-Z2-9]{6,24}\z");
    internal static string? Validate(string value, bool required)
    {
        var code = Normalize(value);
        if (code.Length == 0) return required ? "رمز المدرسة لم يُدخل بعد. " + CodeHelp : null;
        return ValidSchool(code) ? null : "رمز المدرسة غير صالح. انسخ الرمز كاملًا؛ لا تدخل كلمة مرور المدير أو رمز الأمان SK-. " + CodeHelp;
    }
    internal static SetupInput Parse(string[] args)
    {
        string code = "", address = "", scope = "All", mode = "Auto", installRoot = "", connectionMode = "Lan";
        for (int i = 0; i < args.Length; i += 2)
        {
            if (i + 1 >= args.Length) throw new ArgumentException("وسائط المعالج غير مكتملة.");
            switch (args[i])
            {
                case "--school-id": code = Normalize(args[i + 1]); break;
                case "--lan-ip": address = args[i + 1]; break;
                case "--update-scope": scope = args[i + 1]; break;
                case "--setup-mode": mode = args[i + 1]; break;
                case "--install-root": installRoot = InstallationLocation453.Normalize(args[i + 1]); break;
                case "--connection-mode": connectionMode = args[i + 1]; break;
                case "--elevation-attempted": if (args[i + 1] != "true") throw new ArgumentException("حالة طلب صلاحيات المسؤول غير صالحة."); break;
                default: throw new ArgumentException("وسيط غير معروف للمعالج.");
            }
        }
        if (Validate(code, false) is { } error) throw new ArgumentException(error);
        if (address.Length > 0 && (!IPAddress.TryParse(address, out var ip) || ip.AddressFamily != AddressFamily.InterNetwork))
            throw new ArgumentException("عنوان الشبكة غير صالح.");
        if (scope is not ("All" or "Client" or "Sync")) throw new ArgumentException("نطاق التحديث غير صالح.");
        if (mode is not ("Auto" or "New" or "Existing")) throw new ArgumentException("وضع تهيئة المدرسة غير صالح.");
        if (connectionMode is not ("Lan" or "LocalOnly" or "External")) throw new ArgumentException("وضع الاتصال غير صالح.");
        if (connectionMode == "LocalOnly" && address.Length > 0 && address != "127.0.0.1") throw new ArgumentException("التشغيل المحلي فقط يستخدم 127.0.0.1.");
        if (connectionMode == "External" && address.Length > 0) throw new ArgumentException("الاستضافة الخارجية لا تحتاج عنوان شبكة محليًا.");
        return new(code, address, scope, mode, installRoot, connectionMode);
    }
    internal ProcessStartInfo Elevation(string executable, string directory)
    {
        var info = new ProcessStartInfo(executable) { UseShellExecute = true, Verb = "runas", WorkingDirectory = directory };
        // Only public input crosses UAC. Credentials and automatic provisioning commands are never passed.
        if (Normalize(SchoolId).Length > 0) { info.ArgumentList.Add("--school-id"); info.ArgumentList.Add(Normalize(SchoolId)); }
        if (LanIPv4.Length > 0) { info.ArgumentList.Add("--lan-ip"); info.ArgumentList.Add(LanIPv4); }
        info.ArgumentList.Add("--update-scope"); info.ArgumentList.Add(Scope);
        info.ArgumentList.Add("--setup-mode"); info.ArgumentList.Add(Mode);
        info.ArgumentList.Add("--connection-mode"); info.ArgumentList.Add(ConnectionMode);
        info.ArgumentList.Add("--elevation-attempted"); info.ArgumentList.Add("true");
        if (InstallRoot.Length > 0) { info.ArgumentList.Add("--install-root"); info.ArgumentList.Add(InstallationLocation453.Normalize(InstallRoot)); }
        return info;
    }
}

