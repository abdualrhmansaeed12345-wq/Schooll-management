using System.Diagnostics;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;

namespace SchoolSetup;

internal sealed partial class Wizard
{
    private async Task RestoreComputer767()
    {
        if (!Program.Admin || !Installed || ConnectionMode != SetupConnectionMode722.Lan)
            throw new IOException("اختر خادم المدرسة على LAN مع دعم VPN وثبّت البرنامج والخدمة أولًا.");
        var root = installedRoot;
        var id = SetupInput.Normalize(school.Text);
        ClientLauncher.Check(root);
        if (!ApplicationApproval481.HasApprovedHost(root, id))
            throw new IOException("هيّئ المدرسة برمز النسخة واعتمد الجهاز داخل البرنامج أولًا. لا تنشئ مساحة بيانات جديدة.");
        Append("جارٍ فحص حزمة المزامنة وهوية خدمة المدرسة على هذا الكمبيوتر…");
        await Task.Run(() => Package.VerifyCompletePackage(root));
        var backend = Package.SafePath(root, "artifacts/Build435/Runtime/Backend");
        var version = System.Reflection.AssemblyName.GetAssemblyName(Package.SafePath(backend,"SchoolManagement.SyncApi.dll")).Version;
        if (version is null || version < new Version(13,10,575))
            throw new IOException("حدّث البرنامج والمزامنة معًا إلى الإصدار 767 أو أحدث ثم أعد الفحص.");
        var home = Package.SafePath(root, "artifacts/LocalHost435/" + id);
        var port = JsonNode.Parse(await File.ReadAllTextAsync(Package.SafePath(home,"host.json")))!["databasePort"]!.GetValue<int>();
        var ready = await Provisioning449.CheckLocalReady488(root, id, CancellationToken.None);
        if (ready.Registered)
            Append("توجد مدرسة مسجلة. يمكن التحقق من إيصال استعادة سابقة فقط. لن يُستبدل أي سجل.");
        using var choose = new OpenFileDialog { Filter = "نسخة إدارة كاملة (*.smedb)|*.smedb", CheckFileExists = true, RestoreDirectory = true };
        if (choose.ShowDialog(this) != DialogResult.OK) return;
        if (choose.FileName.StartsWith(@"\\") || new DriveInfo(Path.GetPathRoot(choose.FileName)!).DriveType == DriveType.Network)
            throw new IOException("انسخ ملف الاستعادة إلى قرص محلي على هذا الكمبيوتر ثم اختره.");
        using var ask = new Form { Text = "استعادة على خادم الكمبيوتر — " + id, RightToLeft = RightToLeft.Yes,
            RightToLeftLayout = true, StartPosition = FormStartPosition.CenterParent, ClientSize = new Size(515,430),
            AutoScroll = true, MinimizeBox = false, MaximizeBox = false, FormBorderStyle = FormBorderStyle.FixedDialog };
        var panel = new FlowLayoutPanel { Dock = DockStyle.Fill, FlowDirection = FlowDirection.TopDown,
            WrapContents = false, AutoScroll = true, Padding = new Padding(12) };
        ask.Controls.Add(panel);
        TextBox Field(string title, bool secret = true)
        {
            panel.Controls.Add(new Label { Text = title, AutoSize = true, Margin = new Padding(4,7,4,2) });
            var box = new TextBox { Width = 440, RightToLeft = RightToLeft.No, UseSystemPasswordChar = secret, MaxLength = 1024 };
            panel.Controls.Add(box);
            return box;
        }
        var username = Field("اسم مستخدم المدير في النسخة الأصلية",false);
        var password = Field("كلمة مرور المدير الأصلية");
        var oldCode = Field("رمز الأمان المحفوظ في النسخة");
        var newCode = Field("رمز أمان جديد للخادم (10 إلى 128 حرفًا إنجليزيًا أو رقمًا أو _ أو -)");
        var again = Field("أعد كتابة الرمز الجديد واحتفظ به للدخول بعد النقل");
        var submit = new Button { Text = "فحص النسخة وعرض المعاينة", AutoSize = true };
        var cancel = new Button { Text = "إلغاء", DialogResult = DialogResult.Cancel, AutoSize = true };
        submit.Click += (_,_) => {
            if (username.Text.Trim().Length == 0 || password.TextLength == 0 || oldCode.Text.Trim().Length == 0 ||
                newCode.Text != again.Text || newCode.Text == oldCode.Text.Trim() ||
                !System.Text.RegularExpressions.Regex.IsMatch(newCode.Text,@"\A[A-Za-z0-9_-]{10,128}\z"))
            { MessageBox.Show(ask,"أكمل بيانات المدير وتأكد من تطابق الرمز الجديد واختلافه عن القديم."); return; }
            ask.DialogResult = DialogResult.OK;
        };
        var actions = Row();
        actions.Controls.AddRange([submit, cancel]);
        panel.Controls.Add(actions); ask.AcceptButton = submit; ask.CancelButton = cancel;
        if (ask.ShowDialog(this) != DialogResult.OK) return;
        var request = new JsonObject { ["file"] = choose.FileName, ["schoolId"] = id, ["databasePort"] = port,
            ["username"] = username.Text.Trim(), ["password"] = password.Text, ["oldToken577"] = oldCode.Text.Trim(),
            ["newToken577"] = newCode.Text };
        password.Clear(); oldCode.Clear(); newCode.Clear(); again.Clear();
        try
        {
            Append("جارٍ التحقق من النسخة وحساب المدير. لم يبدأ استيراد البيانات بعد…");
            var result = await ComputerCommand767(backend, home, request);
            var hash = result["backupSha256"]!.GetValue<string>();
            if (result["schoolId"]?.ToString() != id || hash.Length != 64) throw new IOException("لم يطابق إيصال الفحص المدرسة.");
            if (result["previewOnly"]?.GetValue<bool>() == true)
            {
                var summary = $"المدرسة {id}\nالطلاب {result["students"]}    الموظفون {result["staff"]}\nالفواتير {result["invoices"]}    المدفوعات {result["payments"]}\nالعمليات المحلية غير المحسومة {result["pendingLocalOperations"]}\n\n" +
                    "ستُحفظ حالة السجلات كما في النسخة. لن يُعاد إرسال الطابور القديم. احتفظ بالأصل وراجع المعلّق وأوقف إدخال البيانات على الخادم السابق قبل النقل. هل تعتمد النسخة على هذا الكمبيوتر؟";
                if (MessageBox.Show(this, summary, "مراجعة الاستعادة", MessageBoxButtons.YesNo, MessageBoxIcon.Warning,
                        MessageBoxDefaultButton.Button2, MessageBoxOptions.RtlReading | MessageBoxOptions.RightAlign) != DialogResult.Yes) return;
                ClientLauncher.Check(root);
                await Provisioning449.CheckLocalReady488(root,id,CancellationToken.None);
                request["previewDigest577"] = result["previewDigest577"]!.GetValue<string>();
                request["acceptLostHistory577"] = true; request["apply577"] = true;
                Append("جارٍ حفظ السجلات والمرفقات ومطابقة النسخة داخل قاعدة الخادم. اترك المعالج مفتوحًا…");
                result = await ComputerCommand767(backend, home, request);
            }
            if (result["roundtripVerified"]?.GetValue<bool>() != true || result["schoolId"]?.ToString() != id || result["backupSha256"]?.ToString() != hash)
                throw new IOException("لم يثبت الاعتماد. أعد فحص الملف نفسه بالرموز نفسها للتحقق من الإيصال.");
            var done = "تم التحقق من اعتماد النسخة على خادم الكمبيوتر. من الاتصال البعيد اختر «ربط VPN برمز المدرسة» ثم انسخ رمز دخول المستخدمين. سجّل الدخول في مساحة جديدة برمز الأمان الجديد وراجع الأعداد قبل استئناف العمل.";
            Append(done); MessageBox.Show(this,done,"استعادة المدرسة");
        }
        finally { request.Clear(); }
    }

    private static async Task<JsonObject> ComputerCommand767(string backend,string home,JsonObject request)
    {
        var utf8 = new UTF8Encoding(false);
        var start = new ProcessStartInfo(Package.SafePath(backend,"SchoolManagement.SyncApi.exe")) {
            WorkingDirectory = backend, UseShellExecute = false, CreateNoWindow = true, RedirectStandardInput = true,
            RedirectStandardOutput = true, RedirectStandardError = true, StandardInputEncoding = utf8,
            StandardOutputEncoding = utf8, StandardErrorEncoding = utf8 };
        start.ArgumentList.Add("--school-restore767=true");
        start.Environment["SCHOOL_DB_CONNECTION"] = "";
        start.Environment["SCHOOL_DB_CONNECTION_FILE"] = Package.SafePath(home,"database.private");
        start.Environment["SCHOOL_BOOTSTRAP_KEY"] = "";
        start.Environment["SCHOOL_BOOTSTRAP_KEY_FILE"] = Package.SafePath(home,"bootstrap.private");
        start.Environment["NativeApi__Enabled"] = "true";
        start.Environment["SyncV2__RowStorageEnabled"] = "true";
        start.Environment["NativeApi__HostedRegistration489Enabled"] = "false";
        start.Environment["SchoolDirectory__Enabled"] = "false";
        start.Environment["Supabase__Enabled"] = "false";
        using var child = Process.Start(start) ?? throw new IOException("تعذر تشغيل فاحص النسخة.");
        var stdout = child.StandardOutput.ReadToEndAsync();
        var stderr = child.StandardError.BaseStream.CopyToAsync(Stream.Null);
        await child.StandardInput.WriteLineAsync(request.ToJsonString());
        child.StandardInput.Close();
        await child.WaitForExitAsync(); await stderr;
        const string prefix = "RESTORE767 ";
        var line = (await stdout).Split('\n').LastOrDefault(s => s.StartsWith(prefix,StringComparison.Ordinal));
        if (line is null || JsonNode.Parse(line[prefix.Length..]) is not JsonObject reply)
            throw new IOException("تعذر تأكيد الاسترداد. تحقق من تحديث خدمة الكمبيوتر ثم أعد فحص نفس النسخة والرموز.");
        if (reply["ok"]?.GetValue<bool>() != true || child.ExitCode != 0)
            throw new IOException(reply["message"]?.ToString() ?? "لم يتأكد اعتماد الاستعادة.");
        return reply;
    }
}
