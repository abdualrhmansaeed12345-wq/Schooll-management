using System.Drawing.Imaging;
using System.Security.Cryptography;
using System.Text;
using SchoolManagement.Mobile;

internal static class Program
{
    [STAThread]
    private static void Main(string[] args)
    {
        Application.SetHighDpiMode(HighDpiMode.PerMonitorV2);
        Application.EnableVisualStyles(); Application.SetCompatibleTextRenderingDefault(false);
        Application.SetDefaultFont(new Font("Segoe UI", 10F));
        var qaOutput = args.Length == 2 && args[0] == "--ui-qa" ? Path.GetFullPath(args[1]) : null;
        if (qaOutput is not null) ReadOnlyOwnerKey476.OwnerIoDisabledForQa497 = true;
        Application.Run(new AuthorizerForm476(qaOutput));
    }
}

internal sealed class AuthorizerForm476 : Form
{
    private static readonly Color Navy = Color.FromArgb(14, 46, 76), Gold = Color.FromArgb(187, 152, 71), Muted = Color.FromArgb(93, 111, 128);
    private readonly TextBox request = CodeBox(), response = CodeBox(true), school = DetailBox(), scope = DetailBox(), hostFingerprint = DetailBox(), fingerprint = DetailBox(), digest = DetailBox();
    private readonly Label status = new() { Dock = DockStyle.Fill, ForeColor = Muted, TextAlign = ContentAlignment.MiddleLeft, AutoEllipsis = false };
    private readonly Button issue = Button("إصدار تصريح الجهاز", true), copy = Button("نسخ التصريح"), review = Button("قراءة الطلب"), paste = Button("لصق الطلب"), open = Button("فتح ملف طلب"), clear = Button("مسح");
    private readonly Label purposeNote = new() { Dock = DockStyle.Fill, TextAlign = ContentAlignment.MiddleLeft, Font = new Font("Segoe UI", 9.5F), ForeColor = Navy };
    private SchoolDeviceGrant476.Request? parsed;
    private SchoolAppApproval481.Request? bundle;
    private string reviewedText = "";
    private readonly string? qaOutput;

    internal AuthorizerForm476(string? qaOutput = null)
    {
        this.qaOutput = qaOutput;
        Text = "اعتماد أجهزة المدرسة والبرنامج — إدارة البرنامج 497"; Icon = SystemIcons.Shield;
        ClientSize = new Size(980, 920); MinimumSize = new Size(850, 780); StartPosition = FormStartPosition.CenterScreen;
        AutoScaleMode = AutoScaleMode.Dpi; RightToLeft = RightToLeft.Yes; RightToLeftLayout = false;
        BackColor = Color.FromArgb(241, 244, 247); ForeColor = Navy;
        var root = new TableLayoutPanel { Dock = DockStyle.Fill, ColumnCount = 1, RowCount = 3, Margin = Padding.Empty };
        root.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100)); root.RowStyles.Add(new RowStyle(SizeType.Absolute, 100)); root.RowStyles.Add(new RowStyle(SizeType.Percent, 100)); root.RowStyles.Add(new RowStyle(SizeType.Absolute, 40));
        Controls.Add(root);
        var head = new Panel { Dock = DockStyle.Fill, BackColor = Navy, Padding = new Padding(26, 16, 26, 10), Margin = Padding.Empty };
        head.Controls.Add(new Label { Dock = DockStyle.Top, Height = 30, Text = "أداة إدارة البرنامج • اعتماد الأجهزة والبرنامج", ForeColor = Color.FromArgb(232, 212, 163), TextAlign = ContentAlignment.MiddleLeft });
        head.Controls.Add(new Label { Dock = DockStyle.Top, Height = 40, Text = "اعتماد الأجهزة والبرنامج", Font = new Font("Segoe UI", 21F, FontStyle.Bold), ForeColor = Color.White, TextAlign = ContentAlignment.MiddleLeft });
        head.Paint += (_, e) => { using var pen = new Pen(Gold, 4); e.Graphics.DrawLine(pen, 0, head.Height - 2, head.Width, head.Height - 2); };
        root.Controls.Add(head, 0, 0);
        var scroll = new Panel { Dock = DockStyle.Fill, AutoScroll = true, Padding = new Padding(22, 18, 22, 10), Margin = Padding.Empty };
        var body = new TableLayoutPanel { Dock = DockStyle.Top, AutoSize = true, ColumnCount = 1, Margin = Padding.Empty, Padding = Padding.Empty };
        body.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100)); scroll.Controls.Add(body); root.Controls.Add(scroll, 0, 1);
        var requestCard = Card("١  طلب الجهاز من المدرسة", 190, out var requestBody);
        var requestGrid = new TableLayoutPanel { Dock = DockStyle.Fill, ColumnCount = 1, RowCount = 2 };
        requestGrid.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100)); requestGrid.RowStyles.Add(new RowStyle(SizeType.Percent, 100)); requestGrid.RowStyles.Add(new RowStyle(SizeType.Absolute, 44));
        request.Dock = DockStyle.Fill; request.MaxLength = SchoolAppApproval481.MaxRequestLength; request.PlaceholderText = "SAPP481.… أو SDEV476.…";
        requestGrid.Controls.Add(request, 0, 0); requestGrid.Controls.Add(Buttons(review, paste, open, clear), 0, 1); requestBody.Controls.Add(requestGrid); body.Controls.Add(requestCard);
        var detailsCard = Card("٢  راجع النطاق والمدرسة والجهاز", 248, out var detailsBody);
        var details = new TableLayoutPanel { Dock = DockStyle.Fill, ColumnCount = 2, RowCount = 5 };
        details.ColumnStyles.Add(new ColumnStyle(SizeType.Absolute, 150)); details.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100));
        scope.RightToLeft = RightToLeft.Yes; scope.Font = new Font("Segoe UI", 10F, FontStyle.Bold); scope.BackColor = Color.FromArgb(250, 245, 231); AddDetail(details, 0, "نطاق التصريح", scope); AddDetail(details, 1, "رمز المدرسة", school); AddDetail(details, 2, "بصمة الخادم", hostFingerprint); AddDetail(details, 3, "بصمة المستخدم", fingerprint); AddDetail(details, 4, "بصمة البيانات", digest); detailsBody.Controls.Add(details); body.Controls.Add(detailsCard);
        var action = new TableLayoutPanel { Dock = DockStyle.Top, Height = 100, ColumnCount = 2, BackColor = Color.FromArgb(250, 245, 231), Padding = new Padding(14, 10, 14, 10), Margin = new Padding(0, 0, 0, 14) };
        action.ColumnStyles.Add(new ColumnStyle(SizeType.Absolute, 220)); action.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100));
        issue.Enabled = false; issue.Width = 205; issue.Dock = DockStyle.Fill; action.Controls.Add(issue, 0, 0);
        purposeNote.Text = ScopeHelp("school-data-device"); action.Controls.Add(purposeNote, 1, 0); body.Controls.Add(action);
        var responseCard = Card("٣  التصريح الموقّع لإرساله إلى مدير المدرسة", 172, out var responseBody);
        var responseGrid = new TableLayoutPanel { Dock = DockStyle.Fill, ColumnCount = 1, RowCount = 2 };
        responseGrid.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100)); responseGrid.RowStyles.Add(new RowStyle(SizeType.Percent, 100)); responseGrid.RowStyles.Add(new RowStyle(SizeType.Absolute, 44));
        response.Dock = DockStyle.Fill; response.MaxLength = SchoolAppApproval481.MaxGrantLength; responseGrid.Controls.Add(response, 0, 0); copy.Enabled = false; responseGrid.Controls.Add(Buttons(copy), 0, 1); responseBody.Controls.Add(responseGrid); body.Controls.Add(responseCard);
        status.Padding = new Padding(22, 0, 22, 0); status.Font = new Font("Segoe UI", 9F); status.BackColor = Color.FromArgb(234, 239, 244);
        root.Controls.Add(status, 0, 2);
        request.TextChanged += (_, _) => ResetReview();
        review.Click += (_, _) => Run(ReviewRequest);
        paste.Click += (_, _) => Run(() => { if (Clipboard.ContainsText()) request.Text = Clipboard.GetText(); else throw new InvalidDataException("الحافظة لا تحتوي نص طلب الجهاز."); });
        open.Click += (_, _) => Run(OpenRequest);
        clear.Click += (_, _) => request.Clear();
        issue.Click += (_, _) => Run(Issue);
        copy.Click += (_, _) => Run(() => { if (string.IsNullOrWhiteSpace(response.Text)) throw new InvalidOperationException("أصدر التصريح أولًا."); Clipboard.SetText(response.Text); ShowStatus("تم نسخ التصريح. أرسله إلى مدير المدرسة لاعتماد هذا الجهاز.", false); });
        Shown += (_, _) => OnReady();
    }
    private void OnReady()
    {
        if (qaOutput is null) { ResetReview(); return; }
        BeginInvoke(() =>
        {
            Directory.CreateDirectory(Path.GetDirectoryName(qaOutput)!);
            foreach (var target in new[] { "school-data-device", "school-host-device", "school-license-clock" })
            {
                var synthetic = SchoolDeviceGrant476.CreateRequest("SCH-QATESTAB", Hex("device-ui-476-synthetic"), Hex("data-ui-476-synthetic"), target);
                request.Text = synthetic; ReviewRequest();
                if (parsed is null || parsed.Scope != target || scope.Text != ScopeName(target) || school.Text != "SCH-QATESTAB" || fingerprint.Text.Length != 64 || digest.Text.Length != 64) throw new InvalidOperationException("QA request/scope review failed.");
                request.Text += "x";
                if (parsed is not null || issue.Enabled || copy.Enabled || response.Text.Length != 0 || scope.Text.Length != 0) throw new InvalidOperationException("QA changed-request invalidation failed.");
                request.Text = synthetic; ReviewRequest(); issue.Enabled = false;
                if (target == "school-license-clock" && (!purposeNote.Text.Contains("±5") || !purposeNote.Text.Contains("لا يجدد"))) throw new InvalidOperationException("QA clock instruction missing.");
                ShowStatus("معاينة اصطناعية للواجهة؛ لم يُحمّل مفتاح المالك ولم يُصدر تصريح.", false);
                using var bitmap = new Bitmap(Width, Height); DrawToBitmap(bitmap, new Rectangle(0, 0, Width, Height));
                var suffix = target switch { "school-data-device" => "data", "school-host-device" => "host", _ => "clock" };
                bitmap.Save(Path.Combine(Path.GetDirectoryName(qaOutput)!, Path.GetFileNameWithoutExtension(qaOutput) + "-" + suffix + ".png"), ImageFormat.Png);
            }
            foreach (var includeHost in new[] { true, false })
            {
                var hostKey = Hex("host-ui-481-synthetic");
                var host = includeHost ? SchoolDeviceGrant476.CreateRequest("SCH-QATESTAB", hostKey, SchoolAppApproval481.HostDigest("SCH-QATESTAB", hostKey), "school-host-device") : "";
                var data = SchoolDeviceGrant476.CreateRequest("SCH-QATESTAB", Hex("device-ui-481-synthetic"), Hex("data-ui-481-synthetic"));
                var synthetic = SchoolAppApproval481.CreateRequest(host, data);
                request.Text = synthetic; ReviewRequest();
                if (bundle is null || bundle.RequiresHost != includeHost || bundle.SchoolId != "SCH-QATESTAB" || school.Text != "SCH-QATESTAB" ||
                    fingerprint.Text.Length != 64 || digest.Text.Length != 64 || hostFingerprint.Text != (includeHost ? hostKey : "—")) throw new InvalidOperationException("QA unified request review failed.");
                request.Text += "x";
                if (bundle is not null || parsed is not null || issue.Enabled || copy.Enabled || response.Text.Length != 0 || hostFingerprint.Text.Length != 0) throw new InvalidOperationException("QA unified changed-request invalidation failed.");
                request.Text = synthetic; ReviewRequest(); issue.Enabled = false;
                ShowStatus("معاينة طلب واحد اصطناعي؛ لم يُحمّل مفتاح المالك ولم يُصدر تصريح.", false);
                using var bitmap = new Bitmap(Width, Height); DrawToBitmap(bitmap, new Rectangle(0, 0, Width, Height));
                bitmap.Save(Path.Combine(Path.GetDirectoryName(qaOutput)!, Path.GetFileNameWithoutExtension(qaOutput) + (includeHost ? "-app.png" : "-app-data.png")), ImageFormat.Png);
            }
            Close();
        });
    }
    private void ResetReview()
    {
        parsed = null; bundle = null; reviewedText = ""; purposeNote.Text = ScopeHelp("school-data-device"); school.Clear(); scope.Clear(); hostFingerprint.Clear(); fingerprint.Clear(); digest.Clear(); response.Clear(); issue.Enabled = false; copy.Enabled = false;
        ShowStatus(qaOutput is not null || ReadOnlyOwnerKey476.Exists ? "ألصق طلب الجهاز ثم اضغط قراءة الطلب لمراجعة بياناته." : "مفتاح المالك غير متاح لهذا المستخدم. افتح الأداة بحساب Windows الخاص بالمالك.", false);
    }
    private void ReviewRequest()
    {
        var value = request.Text.Trim();
        var combined = value.StartsWith("SAPP481.", StringComparison.Ordinal) ? SchoolAppApproval481.ParseRequest(value) : null;
        var result = combined?.Data ?? SchoolDeviceGrant476.ParseRequest(value);
        parsed = result; bundle = combined; reviewedText = value;
        var reviewedScope = combined?.RequiresHost == true ? SchoolAppApproval481.Purpose : result.Scope;
        school.Text = result.SchoolId; scope.Text = ScopeName(reviewedScope); hostFingerprint.Text = combined?.Host?.DeviceFingerprint ?? (result.Scope == "school-host-device" ? result.DeviceFingerprint : "—");
        fingerprint.Text = result.DeviceFingerprint; digest.Text = result.DataDigest; purposeNote.Text = ScopeHelp(reviewedScope);
        issue.Enabled = qaOutput is null && ReadOnlyOwnerKey476.Exists;
        ShowStatus(issue.Enabled ? "الطلب صالح. راجع نطاق التصريح ورمز المدرسة والبصمتين قبل الإصدار." : qaOutput is not null ? "طلب اختبار صالح للمعاينة." : "الطلب صالح، لكن مفتاح المالك غير موجود لحساب Windows الحالي.", false);
    }
    private void OpenRequest()
    {
        using var dialog = new OpenFileDialog { Title = "اختيار طلب جهاز المدرسة", Filter = "ملف طلب نصي (*.txt)|*.txt|كل الملفات (*.*)|*.*", Multiselect = false };
        if (dialog.ShowDialog(this) != DialogResult.OK) return;
        if (new FileInfo(dialog.FileName).Length > SchoolAppApproval481.MaxRequestLength) throw new InvalidDataException("ملف الطلب أكبر من الحد المسموح.");
        request.Text = File.ReadAllText(dialog.FileName, new UTF8Encoding(false, true)); ReviewRequest();
    }
    private void Issue()
    {
        if (qaOutput is not null) throw new InvalidOperationException("لا يصدر اختبار الواجهة أي تصاريح.");
        var expected = parsed ?? throw new InvalidOperationException("اقرأ الطلب وراجع بياناته أولًا.");
        if (reviewedText != request.Text.Trim()) throw new InvalidOperationException("تغيّر الطلب؛ أعد قراءته قبل الإصدار.");
        var reviewedScope = bundle?.RequiresHost == true ? SchoolAppApproval481.Purpose : expected.Scope;
        var confirmation = "نطاق التصريح: " + ScopeName(reviewedScope) + "\nرمز المدرسة: " + expected.SchoolId +
            (bundle?.Host is { } host ? "\n\nبصمة خادم المدرسة:\n" + host.DeviceFingerprint : "") +
            "\n\nبصمة الجهاز:\n" + expected.DeviceFingerprint + "\n\nبصمة الطلب:\n" + expected.DataDigest + "\n\n" + ScopeHelp(reviewedScope) + "\n\nإصدار التصريح لهذا الطلب والجهاز؟";
        if (MessageBox.Show(this, confirmation, "تأكيد إصدار تصريح الجهاز", MessageBoxButtons.OKCancel, MessageBoxIcon.Question, MessageBoxDefaultButton.Button2, MessageBoxOptions.RightAlign | MessageBoxOptions.RtlReading) != DialogResult.OK) return;
        using var owner = ReadOnlyOwnerKey476.Open();
        string code;
        if (bundle is not null) { code = SchoolAppApproval481.Issue(reviewedText, owner); _ = SchoolAppApproval481.Verify(code, reviewedText); }
        else { code = SchoolDeviceGrant476.Issue(reviewedText, owner); SchoolDeviceGrant476.Verify(code, expected); }
        response.Text = code; copy.Enabled = true; ShowStatus("صدر تصريح «" + ScopeName(reviewedScope) + "» للجهاز المحدد. انسخه لمدير المدرسة.", false);
    }
    private void Run(Action action) { try { action(); } catch (Exception ex) { ShowStatus(ex is InvalidOperationException or InvalidDataException or CryptographicException ? ex.Message : "تعذر إتمام العملية. راجع الطلب وصلاحية الوصول ثم أعد المحاولة.", true); } }
    private void ShowStatus(string text, bool error) { status.Text = text; status.ForeColor = error ? Color.FromArgb(177, 42, 35) : Muted; }
    private static string ScopeName(string value) => value switch { SchoolAppApproval481.Purpose => "اعتماد البرنامج والخادم معًا", "school-data-device" => "اعتماد بيانات البرنامج", "school-host-device" => "اعتماد خادم المدرسة", "school-license-clock" => "تصحيح وقت التفعيل على هذا الجهاز", _ => throw new InvalidDataException("نطاق التصريح غير معروف.") };
    private static string ScopeHelp(string value) => value switch
    {
        SchoolAppApproval481.Purpose => "تصريح واحد داخل برنامج المدرسة يعتمد الخادم وبيانات المستخدم معًا.\nتبقى مدة الاشتراك وملكية الربط السحابي كما هما.",
        "school-license-clock" => "اضبط ساعة جهاز المدرسة الصحيحة أولًا ثم طبّق التصريح فور إصداره.\nالفرق المسموح بين وقت الجهاز ووقت إصدار الإدارة ±5 دقائق.\nلا يجدد الاشتراك ولا يغير تاريخ انتهائه.",
        "school-host-device" => "يعتمد جهاز الخادم المحدد لهذه المدرسة.\nنقل ملكية الربط السحابي إجراء منفصل؛ لا يغيّر مدة الاشتراك.",
        _ => "اعتماد الهوية المعروضة على الجهاز المحدد.\nلا يغيّر مدة اشتراك المدرسة."
    };
    private static string Hex(string text) => Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(text))).ToLowerInvariant();
    private static TextBox CodeBox(bool readOnly = false) => new() { Multiline = true, WordWrap = true, ScrollBars = ScrollBars.Vertical, ReadOnly = readOnly, RightToLeft = RightToLeft.No, Font = new Font("Consolas", 9.5F), BackColor = Color.White, ForeColor = Navy, BorderStyle = BorderStyle.FixedSingle };
    private static TextBox DetailBox() => new() { ReadOnly = true, RightToLeft = RightToLeft.No, Font = new Font("Consolas", 10F), BackColor = Color.White, ForeColor = Navy, BorderStyle = BorderStyle.None, Dock = DockStyle.Fill, Margin = new Padding(5, 8, 5, 3) };
    private static Button Button(string text, bool primary = false)
    {
        var button = new Button { Text = text, Height = 36, Width = 135, BackColor = primary ? Navy : Color.White, ForeColor = primary ? Color.White : Navy, Font = new Font("Segoe UI", 10F, primary ? FontStyle.Bold : FontStyle.Regular), FlatStyle = FlatStyle.Flat, Margin = new Padding(4), Cursor = Cursors.Hand, UseVisualStyleBackColor = false };
        if (primary) button.EnabledChanged += (_, _) => { button.BackColor = button.Enabled ? Navy : Color.FromArgb(222, 228, 234); button.ForeColor = button.Enabled ? Color.White : Muted; };
        return button;
    }
    private static FlowLayoutPanel Buttons(params Button[] buttons) { var row = new FlowLayoutPanel { Dock = DockStyle.Fill, FlowDirection = FlowDirection.RightToLeft, RightToLeft = RightToLeft.No, WrapContents = false, Margin = Padding.Empty }; row.Controls.AddRange(buttons); return row; }
    private static Panel Card(string title, int height, out Panel body)
    {
        var card = new Panel { Dock = DockStyle.Top, Height = height, BackColor = Color.White, Padding = new Padding(16, 10, 16, 12), Margin = new Padding(0, 0, 0, 14) };
        card.Paint += (_, e) => { using var pen = new Pen(Color.FromArgb(217, 224, 231)); e.Graphics.DrawRectangle(pen, 0, 0, card.Width - 1, card.Height - 1); };
        body = new Panel { Dock = DockStyle.Fill }; card.Controls.Add(body);
        card.Controls.Add(new Label { Text = title, Dock = DockStyle.Top, Height = 30, TextAlign = ContentAlignment.MiddleLeft, Font = new Font("Segoe UI", 11F, FontStyle.Bold), ForeColor = Navy });
        return card;
    }
    private static void AddDetail(TableLayoutPanel panel, int row, string label, TextBox field)
    {
        panel.RowStyles.Add(new RowStyle(SizeType.Percent, 100F / panel.RowCount));
        panel.Controls.Add(new Label { Text = label, Dock = DockStyle.Fill, TextAlign = ContentAlignment.MiddleLeft, ForeColor = Muted }, 0, row); panel.Controls.Add(field, 1, row);
    }
}

