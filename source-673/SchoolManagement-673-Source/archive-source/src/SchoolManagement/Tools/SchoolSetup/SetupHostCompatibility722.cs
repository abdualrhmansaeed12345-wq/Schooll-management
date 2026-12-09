using System.ComponentModel;
using System.Runtime.InteropServices;
using System.Security.Principal;
using System.ServiceProcess;
using System.Text.RegularExpressions;

namespace SchoolSetup;

/// <summary>
/// Installer-only SCM fallback for hosts whose CIM provider is unavailable.
/// Reads the service manager itself; registry guesses never establish ownership.
/// The school executable and restricted service identity remain fixed.
/// </summary>
internal static class SetupHostCompatibility722
{
    internal sealed record ServiceSnapshot(bool Exists, string Name, string PathName, string StartName, string State, uint StartType);

    internal static ServiceSnapshot ServiceInfo(string name)
    {
        ValidateServiceName(name);
        if (!OperatingSystem.IsWindows()) throw new PlatformNotSupportedException("خدمة المدرسة تحتاج مدير خدمات Windows متوافقًا.");
        var manager = OpenSCManager(null, null, 0x0001); // SC_MANAGER_CONNECT
        if (manager == IntPtr.Zero) throw Failure("تعذر فتح مدير خدمات Windows");
        try
        {
            var service = OpenService(manager, name, 0x0001 | 0x0004); // QUERY_CONFIG | QUERY_STATUS
            if (service == IntPtr.Zero)
            {
                var error = Marshal.GetLastWin32Error();
                if (error == 1060) return new(false, name, "", "", "Missing", 0);
                throw Failure("تعذر قراءة خدمة المدرسة", error);
            }
            try
            {
                QueryServiceConfig(service, IntPtr.Zero, 0, out var needed);
                var error = Marshal.GetLastWin32Error();
                if (error != 122 || needed == 0 || needed > 65536)
                    throw Failure("لم يؤكد مدير الخدمات حجم إعدادات الخدمة", error);
                var buffer = Marshal.AllocHGlobal(checked((int)needed));
                try
                {
                    if (!QueryServiceConfig(service, buffer, needed, out _)) throw Failure("تعذر قراءة مسار الخدمة وحساب تشغيلها");
                    var config = Marshal.PtrToStructure<ServiceConfig>(buffer);
                    if (!QueryServiceStatusEx(service, 0, out var status, Marshal.SizeOf<ServiceStatus>(), out _))
                        throw Failure("تعذر التحقق من حالة خدمة المدرسة");
                    var state = status.CurrentState switch
                    {
                        1 => "Stopped", 2 => "Start Pending", 3 => "Stop Pending", 4 => "Running",
                        5 => "Continue Pending", 6 => "Pause Pending", 7 => "Paused",
                        _ => throw new InvalidOperationException("أعاد مدير الخدمات حالة غير معروفة؛ لم تتغير الخدمة.")
                    };
                    return new(true, name, config.BinaryPathName ?? "", config.ServiceStartName ?? "", state, config.StartType);
                }
                finally { Marshal.FreeHGlobal(buffer); }
            }
            finally { CloseServiceHandle(service); }
        }
        finally { CloseServiceHandle(manager); }
    }

    internal static ServiceSnapshot[] SchoolServices()
    {
        if (!OperatingSystem.IsWindows()) throw new PlatformNotSupportedException("لا يتوفر مدير خدمات Windows.");
        ServiceController[] services;
        try { services = ServiceController.GetServices(); }
        catch (Exception error) when (error is Win32Exception or InvalidOperationException)
        { throw new InvalidOperationException("تعذر تعداد الخدمات للتحقق من عدم وجود خادم مدرسة آخر. لم تُنشأ خدمة إضافية.", error); }
        try
        {
            var schools = new List<ServiceSnapshot>();
            foreach (var service in services)
                if (service.ServiceName.StartsWith("IntegratedSchool-", StringComparison.OrdinalIgnoreCase))
                {
                    // Even an unexpectedly named old school service blocks new
                    // hosting. Never hide it because a modern name check fails.
                    if (!IsServiceName(service.ServiceName))
                        throw new InvalidOperationException("توجد خدمة مدرسة باسم غير متوقع؛ راجع التثبيت القائم قبل إنشاء خادم آخر.");
                    var snapshot = ServiceInfo(service.ServiceName);
                    if (snapshot.Exists) schools.Add(snapshot);
                }
            return schools.ToArray();
        }
        finally { foreach (var service in services) service.Dispose(); }
    }

    internal static ServiceSnapshot CreateSchoolService(string root, string schoolId, bool pendingApproval)
    {
        var name = "IntegratedSchool-" + schoolId;
        ValidateServiceName(name);
        if (!OperatingSystem.IsWindows() || !new WindowsPrincipal(WindowsIdentity.GetCurrent()).IsInRole(WindowsBuiltInRole.Administrator))
            throw new UnauthorizedAccessException("يلزم تصريح المسؤول لإنشاء خدمة المدرسة المقيدة.");
        var executable = Path.Combine(Path.GetFullPath(root), "SchoolSetup.exe");
        if (!File.Exists(executable) || executable.IndexOfAny(new[] { '"', '\r', '\n' }) >= 0)
            throw new InvalidDataException("مسار مثبت المدرسة غير صالح؛ لم تُنشأ خدمة.");
        var command = '"' + executable + "\" --service " + schoolId;
        if (ServiceInfo(name).Exists) throw new InvalidOperationException("خدمة المدرسة موجودة؛ لم تُستبدل إعداداتها.");
        var manager = OpenSCManager(null, null, 0x0001 | 0x0002); // CONNECT | CREATE_SERVICE
        if (manager == IntPtr.Zero) throw Failure("تعذر فتح مدير الخدمات لإنشاء الخدمة المقيدة");
        try
        {
            var service = CreateService(manager, name, "School " + schoolId, 0x0001 | 0x0004,
                0x0010, pendingApproval ? 3u : 2u, 1, command, null, IntPtr.Zero, null, "NT AUTHORITY\\LocalService", null);
            if (service == IntPtr.Zero) throw Failure("تعذر إنشاء خدمة المدرسة بحساب LocalService؛ ملفات التهيئة محفوظة");
            CloseServiceHandle(service);
        }
        finally { CloseServiceHandle(manager); }
        var actual = ServiceInfo(name);
        if (!actual.Exists || actual.PathName != command ||
            actual.StartName is not ("NT AUTHORITY\\LocalService" or "NT AUTHORITY\\Local Service") ||
            actual.StartType != (pendingApproval ? 3u : 2u) || actual.State != "Stopped")
            throw new InvalidOperationException("لم تثبت مطابقة مسار الخدمة وحسابها المقيد؛ لم يبدأ تشغيلها.");
        return actual;
    }

    private static bool IsServiceName(string name) => Regex.IsMatch(name, @"\AIntegratedSchool-SCH-[A-Z2-9]{6,24}\z", RegexOptions.CultureInvariant);
    private static void ValidateServiceName(string name)
    {
        if (!IsServiceName(name)) throw new ArgumentException("اسم خدمة المدرسة غير صالح.");
    }
    private static Win32Exception Failure(string operation, int? error = null)
    {
        var code = error ?? Marshal.GetLastWin32Error();
        return new Win32Exception(code, operation + " (" + code + "). لم تُتجاوز صلاحيات Windows أو Wine.");
    }

    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
    private struct ServiceConfig
    {
        public uint ServiceType, StartType, ErrorControl;
        [MarshalAs(UnmanagedType.LPWStr)] public string? BinaryPathName;
        [MarshalAs(UnmanagedType.LPWStr)] public string? LoadOrderGroup;
        public uint TagId;
        public IntPtr Dependencies;
        [MarshalAs(UnmanagedType.LPWStr)] public string? ServiceStartName;
        [MarshalAs(UnmanagedType.LPWStr)] public string? DisplayName;
    }
    [StructLayout(LayoutKind.Sequential)]
    private struct ServiceStatus
    {
        public uint ServiceType, CurrentState, ControlsAccepted, Win32ExitCode, ServiceSpecificExitCode,
            CheckPoint, WaitHint, ProcessId, ServiceFlags;
    }
    [DllImport("advapi32.dll", EntryPoint = "OpenSCManagerW", CharSet = CharSet.Unicode, SetLastError = true)]
    private static extern IntPtr OpenSCManager(string? machine, string? database, uint access);
    [DllImport("advapi32.dll", EntryPoint = "OpenServiceW", CharSet = CharSet.Unicode, SetLastError = true)]
    private static extern IntPtr OpenService(IntPtr manager, string name, uint access);
    [DllImport("advapi32.dll", EntryPoint = "QueryServiceConfigW", CharSet = CharSet.Unicode, SetLastError = true)]
    [return: MarshalAs(UnmanagedType.Bool)]
    private static extern bool QueryServiceConfig(IntPtr service, IntPtr config, uint size, out uint needed);
    [DllImport("advapi32.dll", SetLastError = true)]
    [return: MarshalAs(UnmanagedType.Bool)]
    private static extern bool QueryServiceStatusEx(IntPtr service, int level, out ServiceStatus status, int size, out int needed);
    [DllImport("advapi32.dll", EntryPoint = "CreateServiceW", CharSet = CharSet.Unicode, SetLastError = true)]
    private static extern IntPtr CreateService(IntPtr manager, string name, string displayName, uint access,
        uint serviceType, uint startType, uint errorControl, string binaryPath, string? group, IntPtr tag,
        string? dependencies, string startName, string? password);
    [DllImport("advapi32.dll", SetLastError = true)]
    [return: MarshalAs(UnmanagedType.Bool)]
    private static extern bool CloseServiceHandle(IntPtr handle);
}
