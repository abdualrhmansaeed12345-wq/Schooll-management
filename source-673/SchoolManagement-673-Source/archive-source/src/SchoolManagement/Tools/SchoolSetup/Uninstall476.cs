using System.Diagnostics;
using System.Runtime.InteropServices;
using System.ServiceProcess;
using System.Text;
using Microsoft.Win32;

namespace SchoolSetup;

internal static class Uninstall476
{
    private static readonly byte[] PayloadFooter = Encoding.ASCII.GetBytes("SCHOOLSETUP_PAYLOAD_V1");

    internal static void Launch(string root)
    {
        if (!Program.Admin) throw new IOException("تحتاج إزالة البرنامج إلى صلاحيات مسؤول Windows.");
        _ = InstallationRemoval476.Inspect(root, new WindowsRemovalHost476());
        var folder = Path.Combine(Path.GetTempPath(), "SchoolRemoval476-" + Guid.NewGuid().ToString("N"));
        Directory.CreateDirectory(folder);
        for (string? current = folder; current != null; current = Path.GetDirectoryName(current)) InstallationRemoval476.RejectLink(current);
        var executable = Path.Combine(folder, "SchoolSetup.exe");
        CopyHostWithoutPayload(Environment.ProcessPath ?? throw new IOException("تعذر تحديد ملف المعالج."), executable);
        var info = new ProcessStartInfo(executable) { UseShellExecute = false, WorkingDirectory = folder };
        info.ArgumentList.Add("--remove-installation"); info.ArgumentList.Add(root);
        _ = Process.Start(info) ?? throw new IOException("تعذر فتح نافذة تأكيد الإزالة. لم يُحذف أي ملف.");
    }

    internal static void CopyHostWithoutPayload(string source, string target)
    {
        using var input = new FileStream(source, FileMode.Open, FileAccess.Read, FileShare.Read);
        var length = input.Length;
        if (length >= PayloadFooter.Length + sizeof(long))
        {
            input.Position = length - PayloadFooter.Length;
            var footer = new byte[PayloadFooter.Length]; input.ReadExactly(footer);
            if (footer.SequenceEqual(PayloadFooter))
            {
                input.Position = length - PayloadFooter.Length - sizeof(long);
                Span<byte> payloadBytes = stackalloc byte[sizeof(long)]; input.ReadExactly(payloadBytes);
                var payloadLength = BitConverter.ToInt64(payloadBytes);
                var coreLength = length - PayloadFooter.Length - sizeof(long) - payloadLength;
                if (payloadLength <= 0 || coreLength <= 0) throw new IOException("تعذر التحقق من ملف معالج الإزالة.");
                length = coreLength;
            }
        }
        input.Position = 0;
        using var output = new FileStream(target, FileMode.CreateNew, FileAccess.Write, FileShare.None);
        var buffer = new byte[128 * 1024];
        while (length > 0)
        {
            var read = input.Read(buffer, 0, (int)Math.Min(buffer.Length, length));
            if (read == 0) throw new EndOfStreamException("تعذر تجهيز معالج الإزالة.");
            output.Write(buffer, 0, read); length -= read;
        }
        output.Flush(true);
    }

    internal static void Run(string root)
    {
        if (!Program.Admin) throw new IOException("أعد فتح إزالة البرنامج بصلاحيات مسؤول Windows.");
        var normalized = InstallationRemoval476.ValidateRoot(root);
        if (InstallationRemoval476.Within(Program.Root, normalized)) throw new IOException("يلزم تشغيل معالج الإزالة المؤقت خارج مجلد البرنامج.");
        if (!Path.GetFileName(Program.Root).StartsWith("SchoolRemoval476-", StringComparison.Ordinal) || !InstallationRemoval476.Within(Program.Root, Path.GetTempPath().TrimEnd('\\')))
            throw new IOException("ابدأ الإزالة من زر «إزالة البرنامج بالكامل» داخل معالج التثبيت.");
        using var form = new RemovalDialog476(InstallationRemoval476.Inspect(normalized, new WindowsRemovalHost476()));
        Application.Run(form);
    }
}

internal sealed class WindowsRemovalHost476 : IRemovalHost476
{
    public IReadOnlyList<RemovalService476> ReadServices()
    {
        using var services = Registry.LocalMachine.OpenSubKey(@"SYSTEM\CurrentControlSet\Services");
        if (services == null) throw new IOException("تعذر قراءة تسجيل خدمات Windows؛ لم تبدأ الإزالة.");
        var result = new List<RemovalService476>();
        foreach (var name in services.GetSubKeyNames())
        {
            using var key = services.OpenSubKey(name);
            if (key?.GetValue("ImagePath") is string command) result.Add(new(name, command));
        }
        return result;
    }

    public void EnsureClientClosed(string root)
    {
        foreach (var process in Process.GetProcessesByName("SchoolManagement.Mobile"))
            using (process)
            {
                string? executable;
                try { executable = process.MainModule?.FileName; }
                catch (System.ComponentModel.Win32Exception error) { throw new IOException("تعذر فحص برنامج مدرسة مفتوح. احفظ العمل وأغلقه قبل الإزالة.", error); }
                if (executable != null && InstallationRemoval476.Within(executable, root))
                    throw new IOException("احفظ عملك وأغلق برنامج المدرسة قبل الإزالة. لم يُغلق البرنامج قسرًا.");
            }
    }

    public void StopAndRemoveServices(IReadOnlyList<RemovalService476> services, Action<string>? progress)
    {
        foreach (var selected in services)
        {
            using (var key = Registry.LocalMachine.OpenSubKey(@"SYSTEM\CurrentControlSet\Services\" + selected.Name))
                if (key?.GetValue("ImagePath") as string != selected.Command) throw new IOException("تغير تسجيل الخدمة؛ توقفت الإزالة قبل إيقافها: " + selected.Name);
            progress?.Invoke("إيقاف خدمة البرنامج: " + selected.Name);
            using (var service = new ServiceController(selected.Name))
            {
                service.Refresh();
                if (service.Status != ServiceControllerStatus.Stopped)
                {
                    if (service.Status == ServiceControllerStatus.StartPending) service.WaitForStatus(ServiceControllerStatus.Running, TimeSpan.FromSeconds(60));
                    if (service.Status != ServiceControllerStatus.StopPending) service.Stop();
                    service.WaitForStatus(ServiceControllerStatus.Stopped, TimeSpan.FromSeconds(60));
                }
            }
            // A normal SCM stop allows SchoolService to flush and stop its owned children.
            Program.Run(Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.System), "sc.exe"), ["delete", selected.Name], Path.GetTempPath()).GetAwaiter().GetResult();
            progress?.Invoke("أُزيل تسجيل الخدمة: " + selected.Name);
        }
    }

    public void EnsureNoOwnedProcesses(string root)
    {
        foreach (var process in Process.GetProcesses())
            using (process)
            {
                string? executable;
                try { executable = process.MainModule?.FileName; }
                catch (System.ComponentModel.Win32Exception) { continue; } // Unrelated protected OS processes have no accessible executable; locked files still fail closed.
                catch (InvalidOperationException) { continue; } // The process ended during enumeration.
                if (executable != null && InstallationRemoval476.Within(executable, root))
                    throw new IOException("ما زالت عملية من هذا التثبيت تعمل: " + process.ProcessName + ". أغلقها ثم أعد الإزالة؛ لم تُحذف ملفاتها.");
            }
    }

    public void RemoveIntegration(string root)
    {
        foreach (var view in new[] { RegistryView.Registry64, RegistryView.Registry32 })
        {
            using var machine = RegistryKey.OpenBaseKey(RegistryHive.LocalMachine, view);
            using var key = machine.OpenSubKey(InstallationLocation453.RegistryPath, true);
            if (key == null) continue;
            if (key.GetValue("InstallRoots") is string[] roots)
                key.SetValue("InstallRoots", roots.Where(p => !p.TrimEnd('\\').Equals(root, StringComparison.OrdinalIgnoreCase)).ToArray(), RegistryValueKind.MultiString);
            if (key.GetValue("InstallRoot") is string registered && registered.TrimEnd('\\').Equals(root, StringComparison.OrdinalIgnoreCase)) key.DeleteValue("InstallRoot", false);
        }
        var menu = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.CommonPrograms), "نظام إدارة المدارس المتكامل");
        var links = new[] { Path.Combine(menu, "إعداد خدمة المدرسة.lnk"), Path.Combine(menu, "برنامج المدرسة.lnk"), Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.CommonDesktopDirectory), "نظام إدارة المدارس المتكامل.lnk") };
        foreach (var path in links.Where(File.Exists))
        {
            var type = Type.GetTypeFromProgID("WScript.Shell") ?? throw new IOException("تعذر تنظيف اختصار البرنامج؛ ملفات المدرسة أزيلت.");
            dynamic shell = Activator.CreateInstance(type)!;
            object? shortcutObject = null;
            try
            {
                dynamic shortcut = shell.CreateShortcut(path); shortcutObject = shortcut;
                string target = shortcut.TargetPath;
                if (target.Equals(Path.Combine(root, "SchoolSetup.exe"), StringComparison.OrdinalIgnoreCase)) File.Delete(path);
            }
            finally
            {
                if (shortcutObject != null) Marshal.FinalReleaseComObject(shortcutObject);
                Marshal.FinalReleaseComObject(shell);
            }
        }
        if (Directory.Exists(menu) && !Directory.EnumerateFileSystemEntries(menu).Any()) Directory.Delete(menu, false);
    }
}

internal sealed class RemovalDialog476 : Form
{
    private readonly RemovalPlan476 plan;
    private readonly TextBox confirmation = new() { Dock = DockStyle.Fill, RightToLeft = RightToLeft.No };
    private readonly CheckBox acknowledge = new() { AutoSize = true, Text = "أفهم أن الإزالة تحذف بيانات المدرسة نهائيًا من هذا المجلد." };
    private readonly Button remove = new() { Text = "إيقاف الخدمات وحذف المجلد", AutoSize = true, Enabled = false, BackColor = Color.FromArgb(164, 38, 44), ForeColor = Color.White, FlatStyle = FlatStyle.Flat, Padding = new Padding(14, 8, 14, 8) };
    private readonly Button cancel = new() { Text = "إلغاء", AutoSize = true, Padding = new Padding(14, 8, 14, 8) };
    private readonly TextBox log = new() { Dock = DockStyle.Fill, ReadOnly = true, Multiline = true, ScrollBars = ScrollBars.Vertical, BackColor = Color.White };
    private readonly Label status = new() { AutoSize = true, MaximumSize = new Size(680, 0), Text = "راجع المسار قبل المتابعة. الإلغاء يبقي البرنامج وبياناته كما هي." };
    private bool running;

    internal RemovalDialog476(RemovalPlan476 selected)
    {
        plan = selected;
        Text = "إزالة نظام إدارة المدارس المتكامل"; Width = 780; Height = 760; MinimumSize = new Size(680, 640); StartPosition = FormStartPosition.CenterScreen;
        Font = new Font("Segoe UI", 11); RightToLeft = RightToLeft.Yes; RightToLeftLayout = true; AutoScaleMode = AutoScaleMode.Dpi; BackColor = Color.FromArgb(246, 248, 251);
        var layout = new TableLayoutPanel { Dock = DockStyle.Fill, Padding = new Padding(24), ColumnCount = 1, RowCount = 10 };
        layout.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100));
        for (int i = 0; i < 9; i++) layout.RowStyles.Add(new RowStyle(SizeType.AutoSize)); layout.RowStyles.Add(new RowStyle(SizeType.Percent, 100));
        layout.Controls.Add(new Label { Text = "إزالة البرنامج بالكامل", AutoSize = true, Font = new Font(Font.FontFamily, 21, FontStyle.Bold), ForeColor = Color.FromArgb(164, 38, 44), Margin = new Padding(0, 0, 0, 14) }, 0, 0);
        layout.Controls.Add(new Label { Text = "ستتوقف خدمات هذا التثبيت، ثم يُحذف المجلد التالي بكل محتوياته: البرنامج وقاعدة المدرسة والمرفقات والنسخ الاحتياطية المحفوظة داخله. احتفظ بنسخة خارج هذا المجلد قبل المتابعة إذا كنت تحتاج البيانات.", MaximumSize = new Size(680, 0), AutoSize = true, Margin = new Padding(0, 0, 0, 10) }, 0, 1);
        layout.Controls.Add(new TextBox { Text = plan.Root, ReadOnly = true, TabStop = false, Multiline = true, WordWrap = true, Height = 64, ScrollBars = ScrollBars.Vertical, Dock = DockStyle.Fill, RightToLeft = RightToLeft.No, Font = new Font("Segoe UI", 11, FontStyle.Bold) }, 0, 2);
        layout.Controls.Add(new Label { Text = $"عدد الملفات: {plan.FileCount:N0}  •  الحجم: {plan.Bytes / 1024d / 1024d:N1} ميجابايت\r\nالخدمات المرتبطة: " + (plan.Services.Count == 0 ? "لا توجد خدمة مسجلة لهذا المسار" : string.Join("، ", plan.Services.Select(s => s.Name))), AutoSize = true, MaximumSize = new Size(680, 0), Margin = new Padding(0, 10, 0, 10) }, 0, 3);
        layout.Controls.Add(new Label { Text = "للتأكيد اكتب اسم المجلد: " + Path.GetFileName(plan.Root), AutoSize = true }, 0, 4);
        layout.Controls.Add(confirmation, 0, 5); layout.Controls.Add(acknowledge, 0, 6);
        var buttons = new FlowLayoutPanel { FlowDirection = FlowDirection.RightToLeft, AutoSize = true, Dock = DockStyle.Fill, Padding = new Padding(0, 10, 0, 10) }; buttons.Controls.Add(remove); buttons.Controls.Add(cancel); layout.Controls.Add(buttons, 0, 7);
        layout.Controls.Add(status, 0, 8); layout.Controls.Add(log, 0, 9); Controls.Add(layout);
        void FitText() { foreach (Control item in layout.Controls) if (item is Label || item is CheckBox) item.MaximumSize = new Size(Math.Max(300, layout.ClientSize.Width - layout.Padding.Horizontal - 8), 0); }
        layout.Resize += (_, _) => FitText(); FitText();
        void RefreshConfirmation() => remove.Enabled = !running && acknowledge.Checked && confirmation.Text.Equals(Path.GetFileName(plan.Root), StringComparison.Ordinal);
        confirmation.TextChanged += (_, _) => RefreshConfirmation(); acknowledge.CheckedChanged += (_, _) => RefreshConfirmation(); cancel.Click += (_, _) => Close();
        remove.Click += async (_, _) => await Execute();
        FormClosing += (_, e) => { if (running) { e.Cancel = true; MessageBox.Show(this, "انتظر اكتمال الإزالة أو ظهور نتيجتها.", Text, MessageBoxButtons.OK, MessageBoxIcon.Information); } };
    }

    private void Append(string text)
    {
        if (InvokeRequired) { BeginInvoke(() => Append(text)); return; }
        log.AppendText(text + Environment.NewLine);
        File.AppendAllText(Path.Combine(Program.Root, "removal-result.txt"), DateTime.UtcNow.ToString("O") + " " + text + Environment.NewLine, Encoding.UTF8);
    }

    private async Task Execute()
    {
        running = true; remove.Enabled = cancel.Enabled = confirmation.Enabled = acknowledge.Enabled = false; status.Text = "جارٍ إيقاف الخدمات وإزالة المجلد المحدد…";
        try
        {
            await Task.Run(() => {
                using var mutex = new Mutex(false, @"Global\IntegratedSchoolSetup");
                bool locked;
                try { locked = mutex.WaitOne(0); } catch (AbandonedMutexException) { locked = true; }
                if (!locked) throw new IOException("هناك إعداد أو تحديث آخر قيد التنفيذ. انتظر انتهاءه ثم أعد الإزالة.");
                try { InstallationRemoval476.Execute(plan, new WindowsRemovalHost476(), Append); }
                finally { mutex.ReleaseMutex(); }
            });
            status.Text = "اكتملت الإزالة. حُذف مجلد البرنامج وأُزيلت خدماته واختصاراته الخاصة بهذا المسار.";
        }
        catch (Exception error)
        {
            status.Text = "لم تكتمل الإزالة. راجع النتيجة أدناه قبل إعادة المحاولة."; Append(error.Message);
        }
        finally { running = false; cancel.Enabled = true; cancel.Text = "إغلاق"; remove.Visible = false; }
    }
}
