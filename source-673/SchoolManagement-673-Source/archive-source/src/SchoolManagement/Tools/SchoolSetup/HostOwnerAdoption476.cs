using SchoolManagement.Mobile;

namespace SchoolSetup;

// Explicit local host admission. No service or directory mutation is performed
// here: the operator runs the normal preparation steps after owner approval.
internal sealed class HostOwnerAdoption476 : Form
{
    private readonly string root, school;
    private SchoolInstallationProof476.HostRequest476? request;
    private readonly TextBox requestText = new() { Multiline = true, ReadOnly = true, Dock = DockStyle.Fill, ScrollBars = ScrollBars.Vertical, RightToLeft = RightToLeft.No };
    private readonly TextBox grantText = new() { Multiline = true, Dock = DockStyle.Fill, ScrollBars = ScrollBars.Vertical, RightToLeft = RightToLeft.No };
    private readonly Label status = new() { AutoSize = true, Dock = DockStyle.Fill, ForeColor = Color.FromArgb(23, 51, 77) };
    private readonly Button generate = new() { Text = "إنشاء / متابعة طلب الجهاز", AutoSize = true };
    private readonly Button apply = new() { Text = "تحقق واعتمد تصريح الإدارة", AutoSize = true, Enabled = false };
    private bool busy;
    internal bool LocalHostApproved { get; private set; }

    internal HostOwnerAdoption476(string installationRoot, string schoolId)
    {
        root = InstallationLocation453.ValidateTarget(installationRoot); school = schoolId;
        if (!InstallationLocation453.LooksInstalled(root) || !SetupInput.ValidSchool(school)) throw new IOException("اختر تثبيت المدرسة ورمزها الحالي قبل طلب الاعتماد.");
        Text = "اعتماد جهاز خادم المدرسة"; Width = 900; Height = 750; MinimumSize = new(760, 640); StartPosition = FormStartPosition.CenterParent;
        RightToLeft = RightToLeft.Yes; RightToLeftLayout = true; Font = new Font("Segoe UI", 11); BackColor = Color.FromArgb(243, 246, 250);
        var layout = new TableLayoutPanel { Dock = DockStyle.Fill, Padding = new Padding(22), ColumnCount = 1, RowCount = 10 };
        layout.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100));
        foreach (var height in new[] { 42, 56, 54, 28, 115, 45, 28, 115, 65, 50 }) layout.RowStyles.Add(new RowStyle(SizeType.Absolute, height));
        layout.AutoScroll = true;
        layout.Controls.Add(new Label { Text = "اعتماد خادم المدرسة • " + school, Dock = DockStyle.Fill, Font = new Font(Font.FontFamily, 17, FontStyle.Bold), ForeColor = Color.FromArgb(14, 38, 64), TextAlign = ContentAlignment.MiddleLeft }, 0, 0);
        layout.Controls.Add(new TextBox { Text = root, ReadOnly = true, Multiline = true, Dock = DockStyle.Fill, RightToLeft = RightToLeft.No, BorderStyle = BorderStyle.FixedSingle }, 0, 1);
        layout.Controls.Add(new Label { Text = "أرسل الطلب إلى إدارة البرنامج، ثم ألصق تصريح الخادم الموقّع. يثبت التصريح هذا الكمبيوتر لرمز المدرسة نفسه. نقل ملكية الربط السحابي يحتاج إجراء الإدارة المنفصل عند نقل الخادم.", Dock = DockStyle.Fill }, 0, 2);
        layout.Controls.Add(new Label { Text = "طلب جهاز الخادم — SDEV476", Dock = DockStyle.Fill }, 0, 3); layout.Controls.Add(requestText, 0, 4);
        var requestActions = new FlowLayoutPanel { Dock = DockStyle.Fill, AutoSize = true, FlowDirection = FlowDirection.LeftToRight };
        var copy = new Button { Text = "نسخ الطلب", AutoSize = true }; requestActions.Controls.Add(generate); requestActions.Controls.Add(copy); layout.Controls.Add(requestActions, 0, 5);
        layout.Controls.Add(new Label { Text = "تصريح الإدارة — SCHD476 لخادم المدرسة", Dock = DockStyle.Fill }, 0, 6); layout.Controls.Add(grantText, 0, 7);
        layout.Controls.Add(status, 0, 8);
        var actions = new FlowLayoutPanel { Dock = DockStyle.Fill, AutoSize = true, FlowDirection = FlowDirection.LeftToRight }; var close = new Button { Text = "إغلاق", AutoSize = true };
        actions.Controls.Add(apply); actions.Controls.Add(close); layout.Controls.Add(actions, 0, 9); Controls.Add(layout);
        copy.Click += (_, _) => { if (requestText.TextLength > 0) try { Clipboard.SetText(requestText.Text); } catch (Exception error) { status.Text = "تعذر نسخ الطلب: " + error.Message; } };
        close.Click += (_, _) => Close(); grantText.TextChanged += (_, _) => RefreshActions();
        generate.Click += async (_, _) => await Execute(async () => {
            request = await Task.Run(() => SchoolInstallationProof476.CreateHostRequest476(root, school));
            requestText.Text = request.Request;
            status.Text = request.LocalCandidate ? "الطلب يخص مفتاح خادم محلي جديد لهذا الكمبيوتر. اعتماد الإدارة مطلوب، وربط الدليل السحابي يبقى بحاجة إلى نقل رسمي من الإدارة." : "الطلب يستخدم مفتاح هذا التثبيت الأصلي. أرسله إلى إدارة البرنامج لاعتماد الخادم.";
        });
        apply.Click += async (_, _) => await Execute(async () => {
            var captured = request ?? throw new InvalidOperationException("أنشئ الطلب أولًا."); var code = grantText.Text.Trim();
            await Task.Run(() => SchoolInstallationProof476.ApplyHostAuthorization476(root, captured, code));
            status.Text = captured.LocalCandidate ? "تم اعتماد هذا الخادم للمدرسة. تابع التهيئة المحلية؛ نقل ملكية الدليل السحابي يعالجه مسؤول البرنامج قبل نشر المسار الجديد." : "تم اعتماد هذا الخادم للمدرسة. يمكنك متابعة التهيئة وفتح البرنامج بالرمز نفسه.";
            LocalHostApproved = captured.LocalCandidate;
            grantText.Clear();
        });
        FormClosing += (_, e) => { if (busy) e.Cancel = true; };
        WizardTheme476.Apply(this); WizardTheme476.Primary(apply); RefreshActions();
        try { status.Text = SchoolInstallationProof476.ReadOwnedSchool(Path.Combine(root, "Client")) == school ? "هذا الكمبيوتر معتمد بالفعل لهذه المدرسة. يبقى التحديث محافظًا على الاعتماد الحالي." : "يحتاج تشغيل بيانات المدرسة إلى تصريح الإدارة لهذا الجهاز."; }
        catch (SchoolHostOwnershipException476) { status.Text = "يلزم طلب اعتماد لهذا الجهاز قبل متابعة تشغيل المدرسة."; }
    }
    private void RefreshActions() { generate.Enabled = !busy; apply.Enabled = !busy && request is not null && grantText.TextLength > 0; apply.BackColor = apply.Enabled ? Color.FromArgb(14, 38, 64) : Color.FromArgb(215, 222, 231); apply.ForeColor = apply.Enabled ? Color.White : Color.FromArgb(70, 83, 100); }
    private async Task Execute(Func<Task> action)
    {
        if (!Program.Admin) { status.Text = "اعتماد الخادم يحتاج صلاحيات مسؤول Windows. افتح الخطوة من معالج التثبيت."; return; }
        if (busy) return; busy = true; RefreshActions();
        try { await action(); }
        catch (Exception error) { status.Text = error.Message; MessageBox.Show(this, error.Message, "اعتماد الخادم", MessageBoxButtons.OK, MessageBoxIcon.Information); }
        finally { busy = false; RefreshActions(); }
    }
}
