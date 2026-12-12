using System.Diagnostics;
using System.ServiceProcess;
using System.Text.Json;
using Microsoft.Win32;

namespace SchoolSetup;

internal sealed class WindowsUpdateLifecycle(string root, bool syncImpact, Action<string>? progress, bool restoreRunning = false, string? restoreStartMode = null) : IUpdateLifecycle
{
    private string? serviceName, schoolId;
    private bool wasRunning;
    private bool pendingApproval;
    private string? previousStartMode;
    public bool WasRunning => wasRunning;
    public string? OriginalServiceStartMode => previousStartMode;
    public void Check()
    {
        foreach (var process in Process.GetProcessesByName("SchoolManagement.Mobile"))
        {
            using (process)
            {
                string? executable;
                try { executable = process.MainModule?.FileName; }
                catch (System.ComponentModel.Win32Exception e) { throw new IOException("تعذر فحص برنامج مدرسة يعمل. أغلقه قبل التحديث.", e); }
                if (string.Equals(executable, Path.Combine(root, "Client", "SchoolManagement.Mobile.exe"), StringComparison.OrdinalIgnoreCase))
                    throw new IOException("احفظ عملك وأغلق برنامج المدرسة قبل التحديث. لم يُغلق البرنامج قسرًا.");
            }
        }
        if (!syncImpact) return;
        var selected = Package.SafePath(root, "artifacts/LocalHost435/selected-school.json");
        if (File.Exists(selected))
        {
            using var json = JsonDocument.Parse(File.ReadAllText(selected)); schoolId = json.RootElement.GetProperty("schoolId").GetString();
            if (schoolId == null || !SetupInput.ValidSchool(schoolId)) throw new IOException("هوية المدرسة المثبتة غير صالحة؛ لم تتغير.");
            serviceName = "IntegratedSchool-" + schoolId;
        }
        foreach (var candidate in ServiceController.GetServices())
        {
            using (candidate)
            {
                if (!candidate.ServiceName.StartsWith("IntegratedSchool-", StringComparison.Ordinal)) continue;
                using var key = Registry.LocalMachine.OpenSubKey(@"SYSTEM\CurrentControlSet\Services\" + candidate.ServiceName);
                var command = key?.GetValue("ImagePath") as string ?? "";
                if (candidate.ServiceName != serviceName)
                {
                    if (command.Contains(Path.Combine(root, "SchoolSetup.exe"), StringComparison.OrdinalIgnoreCase)) throw new IOException("تهيئة الخدمة غير مكتملة أو متعددة الهويات؛ لم تُوقف أي خدمة.");
                    continue;
                }
                if (command != "\"" + Path.Combine(root, "SchoolSetup.exe") + "\" --service " + schoolId ||
                    key?.GetValue("ObjectName") as string is not ("NT AUTHORITY\\LocalService" or "NT AUTHORITY\\Local Service"))
                    throw new IOException("خدمة المدرسة لا تطابق مسار هذا التثبيت وحسابه؛ لم تُوقف.");
                wasRunning = restoreRunning || candidate.Status == ServiceControllerStatus.Running;
                if (candidate.Status is not (ServiceControllerStatus.Running or ServiceControllerStatus.Stopped)) throw new IOException("الخدمة في مرحلة بدء أو إيقاف؛ انتظر ثم أعد التحديث.");
                var currentStart = key?.GetValue("Start") is int mode ? mode : throw new IOException("تعذر قراءة طريقة بدء خدمة المدرسة؛ لم تبدأ عملية التحديث.");
                var currentMode = currentStart switch { 2 => key?.GetValue("DelayedAutostart") is int delayed && delayed == 1 ? "delayed-auto" : "auto", 3 => "demand", 4 => "disabled", _ => throw new IOException("طريقة بدء خدمة المدرسة غير مدعومة؛ لم تتغير.") };
                previousStartMode = ValidateStartMode(restoreStartMode) ?? currentMode;
                // Updating files does not authorize a legacy or copied host.
                // Stop it only after the package backup is complete, then leave
                // the new service manual until the application's signed grant.
                pendingApproval = !restoreRunning && !ApplicationApproval481.HasApprovedHost(root, schoolId ?? throw new IOException("هوية خدمة المدرسة مفقودة؛ لم تبدأ عملية التحديث."));
                return;
            }
        }
        serviceName = null;
    }
    public void Stop()
    {
        if (serviceName == null) return;
        using var service = new ServiceController(serviceName); service.Refresh();
        if (service.Status == ServiceControllerStatus.Stopped) return;
        progress?.Invoke("إيقاف خدمة المدرسة مؤقتًا لحفظ قاعدة البيانات وتحديث ملفات التشغيل...");
        service.Stop(); service.WaitForStatus(ServiceControllerStatus.Stopped, TimeSpan.FromSeconds(60));
    }
    public void StartAndCheck()
    {
        if (serviceName == null) return;
        if (pendingApproval)
        {
            using var pending = new ServiceController(serviceName); pending.Refresh();
            if (pending.Status != ServiceControllerStatus.Stopped) throw new IOException("خدمة المدرسة لم تتوقف؛ لم تعتمد جاهزية التحديث.");
            SetStartMode("demand");
            progress?.Invoke("تحدثت ملفات المدرسة. بقيت الخدمة متوقفة وبدؤها يدويًا حتى إكمال تصريح الإدارة من داخل البرنامج.");
            return;
        }
        if (wasRunning) StartAndVerify();
    }
    public void RestoreAndCheck()
    {
        if (serviceName == null) return;
        var mode = previousStartMode ?? "demand";
        // A previously running service may have been disabled by its operator.
        // Restore its former running state before putting that mode back.
        var temporaryManual = wasRunning && mode == "disabled";
        SetStartMode(temporaryManual ? "demand" : mode);
        try { if (wasRunning) StartAndVerify(); }
        finally { if (temporaryManual) SetStartMode(mode); }
    }
    internal static string? ValidateStartMode(string? mode) => mode is null or "auto" or "delayed-auto" or "demand" or "disabled" ? mode : throw new IOException("طريقة بدء الخدمة في سجل الاسترداد غير صالحة.");
    private void SetStartMode(string mode)
    {
        _ = ValidateStartMode(mode);
        Program.Run(Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.System), "sc.exe"), ["config", serviceName!, "start=", mode], root).GetAwaiter().GetResult();
    }
    private void StartAndVerify()
    {
        using var service = new ServiceController(serviceName ?? throw new IOException("لم تُحدد خدمة المدرسة للتحقق من تشغيلها.")); service.Refresh();
        if (service.Status == ServiceControllerStatus.Stopped) service.Start();
        service.WaitForStatus(ServiceControllerStatus.Running, TimeSpan.FromSeconds(60));
        Exception? last = null;
        for (int attempt = 0; attempt < 30; attempt++)
        {
            try
            {
                Program.Run(Path.Combine(root, "Dependencies", "Node", "node.exe"),
                    [Path.Combine(root, "Tools", "SourceDelivery435", "verify-local-connection435.cjs"),
                     "artifacts/LocalHost435/" + schoolId + "/bridge/school-connection.public.json", "--host-local"], root).GetAwaiter().GetResult();
                progress?.Invoke("عادت خدمة المدرسة واجتاز اتصال HTTPS فحص الهوية والشهادة وقاعدة البيانات."); return;
            }
            catch (Exception e) when (e is IOException or InvalidOperationException) { last = e; Thread.Sleep(1000); }
        }
        throw new IOException("لم تجتز خدمة المدرسة فحص التشغيل بعد التحديث. تحقّق من تشغيل الخدمة وشهادة المدرسة. إذا بقي التحديث متوقفًا استخدم «استرداد تحديث متوقف» في مسار التثبيت نفسه.", last);
    }
}

internal static class ClientLauncher
{
    internal static void Check(string root)
    {
        foreach (var marker in new[] { Package.UpdateMarker, "setup-tools-update.pending", "installation.incomplete" })
            if (File.Exists(Package.SafePath(root, marker))) throw new IOException("التثبيت أو التحديث لم يكتمل. افتح SchoolSetup واستخدم استرداد التحديث المتوقف قبل فتح برنامج المدرسة.");
    }
    internal static void Start(string root)
    {
        Check(root); var exe = Package.SafePath(root, "Client/SchoolManagement.Mobile.exe");
        if (!File.Exists(exe)) throw new IOException("ثبّت ملفات البرنامج أولًا.");
        Process.Start(new ProcessStartInfo("explorer.exe") { UseShellExecute = true, Arguments = "\"" + exe + "\"" });
    }
}
