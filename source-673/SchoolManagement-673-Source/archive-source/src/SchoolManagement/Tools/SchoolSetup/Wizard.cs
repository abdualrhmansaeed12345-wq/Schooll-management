using System.Diagnostics;
using System.Text.Json;

namespace SchoolSetup;

internal sealed partial class Wizard : Form
{
    private sealed record NetworkChoice(string Address, string Adapter) { public override string ToString() => Address + " — " + Adapter; }
    private readonly TextBox school = new() { Width = 285, RightToLeft = RightToLeft.No, Name = "schoolCode" };
    private readonly ComboBox network = new() { Width = 285, DropDownStyle = ComboBoxStyle.DropDown, RightToLeft = RightToLeft.No, Name = "schoolNetworkAddress", MaxLength = 64 };
    private readonly ComboBox connectionMode = new() { Width = 350, DropDownStyle = ComboBoxStyle.DropDownList, Name = "schoolConnectionMode" };
    private readonly Label networkHelp = Note("اختر عنوانًا مكتشفًا أو اكتب عنوان IPv4 الفعلي يدويًا. لا يلزم توفر MAC أو بوابة افتراضية.");
    private SetupConnectionMode722 ConnectionMode => connectionMode.SelectedIndex switch { 1 => SetupConnectionMode722.LocalOnly, 2 => SetupConnectionMode722.External, _ => SetupConnectionMode722.Lan };
    private string NetworkAddress => ConnectionMode == SetupConnectionMode722.External ? "" : network.SelectedItem is NetworkChoice choice && network.Text == choice.ToString() ? choice.Address : network.Text.Trim();
    private readonly TextBox log = new() { Dock = DockStyle.Fill, Multiline = true, ReadOnly = true, ScrollBars = ScrollBars.Vertical, BackColor = Color.FromArgb(246,248,251), Name = "setupLog" };
    private readonly TextBox phoneLink = new() { Width = 650, ReadOnly = true, RightToLeft = RightToLeft.No, PlaceholderText = "يظهر رابط الهاتف هنا أثناء الاختبار" };
    private readonly TextBox publicOrigin469 = new() { Width = 430, RightToLeft = RightToLeft.No, Name = "publicSchoolOrigin", PlaceholderText = "https://school.example.com" };
    private readonly Label location = new() { AutoSize = false, Dock = DockStyle.Fill, AutoEllipsis = true, Height = 26, RightToLeft = RightToLeft.No, TextAlign = ContentAlignment.MiddleLeft, Margin = new Padding(0, 8, 0, 0) };
    private readonly ToolTip locationTip = new() { AutoPopDelay = 10000 };
    private FlowLayoutPanel scopeRow = null!;
    private readonly ComboBox updateScope = new() { Width = 285, DropDownStyle = ComboBoxStyle.DropDownList, RightToLeft = RightToLeft.Yes, Name = "applicationUpdateScope" };
    private readonly ComboBox setupMode = new() { Width = 285, DropDownStyle = ComboBoxStyle.DropDownList, RightToLeft = RightToLeft.Yes };
    private readonly TextBox installLocation = new() { Width = 610, RightToLeft = RightToLeft.No, Name = "installationPath" };
    private readonly Button browseLocation = new() { Text = "اختيار القرص أو المجلد…", AutoSize = true, Name = "browseInstallation" };
    private readonly Button applyLocation = new() { Text = "اعتماد المسار", AutoSize = true, Name = "applyInstallationPath" };
    private readonly SetupStepHost477 tabs = new() { Dock = DockStyle.Fill, Name = "setupSteps" };
    private readonly SetupResults477 results;
    private readonly Button previous = new() { Text = "السابق", AutoSize = true, Name = "previousPage" };
    private readonly Button next = new() { Text = "التالي", AutoSize = true, Name = "nextPage" };
    private readonly Label pagePosition = new() { AutoSize = true, Padding = new Padding(10, 7, 10, 0) };
    private readonly bool embedded = Package.Embedded;
    private readonly bool setupRepairOnly = Package.SetupRepairOnly;
    private Button installAction = null!;
    private bool NewSchool => setupMode.SelectedIndex == 0;
    private bool busy, changingLocation, locationLocked, closeAfterRemoval, discoveringNetworks;
    private string installedRoot = "";
    private bool Installed => installedRoot.Length > 0 && File.Exists(Path.Combine(installedRoot, "payload-manifest.json")) && !File.Exists(Path.Combine(installedRoot, "installation.incomplete"));

    internal Wizard(SetupInput initial)
    {
        Text = "SchoolSetup — إعداد نظام إدارة المدارس المتكامل";
        Width = 1120; Height = 900; MinimumSize = new Size(850, 700); StartPosition = FormStartPosition.CenterScreen;
        // Text is Arabic; geometry is explicit. Native window mirroring must not
        // mirror a second time the rectangles used by the step navigation.
        RightToLeft = RightToLeft.Yes; RightToLeftLayout = false; Font = new Font("Segoe UI", 11); AutoScaleDimensions = new SizeF(96,96); AutoScaleMode = AutoScaleMode.Dpi;
        BackColor = Color.FromArgb(243, 246, 250);
        var layout = new TableLayoutPanel { ColumnCount = 1, RowCount = 5, RightToLeft = RightToLeft.No, Margin = Padding.Empty, Padding = Padding.Empty };
        layout.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100));
        layout.RowStyles.Add(new RowStyle(SizeType.AutoSize)); layout.RowStyles.Add(new RowStyle(SizeType.Percent, 100));
        layout.RowStyles.Add(new RowStyle(SizeType.AutoSize)); layout.RowStyles.Add(new RowStyle(SizeType.AutoSize));
        layout.RowStyles.Add(new RowStyle(SizeType.Absolute, 28));
        layout.Controls.Add(new SetupHeader476(),0,0);
        layout.Controls.Add(tabs,0,1);
        var navigation = new SetupFooter477(previous, pagePosition, next) { Dock = DockStyle.Fill, Margin = new Padding(0, 8, 0, 8) };
        layout.Controls.Add(navigation,0,2);
        results = new SetupResults477(log) { Dock = DockStyle.Fill, Margin = new Padding(0, 0, 0, 8) };
        layout.Controls.Add(results,0,3); layout.Controls.Add(location,0,4);
        Controls.Add(new SetupWorkspace477(layout) { Dock = DockStyle.Fill });
        previous.Click += (_, _) => { if (!busy && tabs.SelectedIndex > 0) tabs.SelectedIndex--; };
        next.Click += (_, _) => { if (!busy && tabs.SelectedIndex + 1 < tabs.TabCount) tabs.SelectedIndex++; };
        tabs.SelectedIndexChanged += (_, _) => UpdateNavigation();

        var files = Page("١. ملفات البرنامج", "اختر مكان التثبيت على القرص المناسب، ثم ثبّت الملفات. تحديث مدرسة قائمة يحافظ على مسارها وبياناتها؛ اختيار مجلد آخر لا ينقل المدرسة إليه.");
        var locationRow = Row(); locationRow.Controls.Add(LabelFor("مسار التثبيت")); locationRow.Controls.Add(installLocation);
        files.Controls.Add(locationRow); var chooseRow = Row(); chooseRow.Controls.Add(browseLocation); chooseRow.Controls.Add(applyLocation); files.Controls.Add(chooseRow);
        scopeRow = Row(); scopeRow.Controls.Add(LabelFor("نطاق التحديث")); scopeRow.Controls.Add(updateScope); files.Controls.Add(scopeRow);
        updateScope.Items.AddRange(["تحديث البرنامج والمزامنة", "تحديث البرنامج فقط", "تحديث المزامنة فقط"]); updateScope.SelectedIndex = (int)Enum.Parse<UpdateScope>(initial.Scope);
        var fileActions = Row(); files.Controls.Add(fileActions);
        installAction = Add(fileActions, "تثبيت ملفات البرنامج", Install);
        installAction.Name = "installApplication";
        Add(fileActions, "فتح برنامج المدرسة", OpenClient, admin: false);
        files.Controls.Add(Note("يمكنك اختيار D: أو قرص محلي ثابت آخر. زر الاختيار يحدد المجلد الأب ويضيف IntegratedSchool، أو يختار التثبيت القائم نفسه. يحفظ البرنامج بياناته المحلية داخل Client\\SchoolData في المسار المختار."));
        files.Controls.Add(Note("داخل Winlator / Wine استخدم مجلدًا عاديًا داخل قرص Windows المحلي، مثل C:\\IntegratedSchool. تبقى المسارات الشبكية والروابط وجذر القرص ومجلد Windows مرفوضة لحماية التثبيت."));
        if (setupRepairOnly) files.Controls.Add(Note("هذا الملف تحديث صغير للمثبت القائم 719 فقط. اختر مجلد المدرسة الحالي. لا يحتوي برنامج المدرسة أو الخادم، ولا يصلح للتثبيت الأول أو لترقية إصدار مختلف."));
        else if (embedded) files.Controls.Add(Note("لتحديث مدرسة قائمة اختر مجلدها الحالي ثم «تحديث النظام المثبت». تُحفظ نسخة رجوع للملفات قبل الاستبدال، وتبقى بيانات المدرسة والمرفقات والاعتماد في مسارها. أغلق برنامج المدرسة ومعالجها القديم قبل بدء التحديث."));
        files.Controls.Add(Section("الصيانة والإزالة"));
        var maintenanceActions = Row(); files.Controls.Add(maintenanceActions);
        Add(maintenanceActions, "استرداد تحديث متوقف", () => Task.Run(() => Package.RecoverApplication(installedRoot, Append)));
        var removeAction = Add(maintenanceActions, "إزالة البرنامج بالكامل…", RemoveInstallation, codeRequired: false);
        removeAction.Name = "removeInstallation";
        files.Controls.Add(Note("الإزالة اختيارية وتفتح نافذة تأكيد مستقلة تعرض المسار والخدمات. حذف المجلد بالكامل يشمل بيانات المدرسة والمرفقات والنسخ المحفوظة داخله."));

        var schoolPage = Page("٢. المدرسة والشبكة", "اختر تشغيل خادم المدرسة على الشبكة، أو التشغيل المحلي على هذا الجهاز، أو الاتصال باستضافة خارجية. تحتفظ المدرسة القائمة بهويتها وبياناتها.");
        setupMode.Items.AddRange(["مدرسة جديدة / متابعة التهيئة", "مدرسة قائمة برمزها الحالي"]);
        connectionMode.Items.AddRange(["خادم المدرسة على LAN / Wi-Fi مع دعم VPN", "تشغيل محلي فقط على هذا الجهاز", "الاتصال باستضافة خارجية"]);
        connectionMode.SelectedIndex = initial.ConnectionMode switch { "LocalOnly" => 1, "External" => 2, _ => 0 };
        AddField(schoolPage, "طريقة الاتصال", connectionMode);
        AddField(schoolPage, "نوع التهيئة", setupMode); AddField(schoolPage, "رمز المدرسة", school); AddField(schoolPage, "عنوان الكمبيوتر", network);
        schoolPage.Controls.Add(networkHelp);
        school.PlaceholderText = "SCH-ABC234 أو اتركه للتوليد التلقائي";
        var schoolActions = Row(); schoolPage.Controls.Add(schoolActions);
        Add(schoolActions, "تحديث عناوين الشبكة", () => Networks(false), admin: false, locationRequired: false).Name = "refreshNetworkAddresses";
        Add(schoolActions, "اكتشاف IP بطريقة بديلة", () => Networks(true), admin: false, locationRequired: false).Name = "alternateNetworkDiscovery";
        Add(schoolActions, "استخدام هذا الكمبيوتر فقط (127.0.0.1)", ConfigureLocalOnly, admin: false, locationRequired: false).Name = "createLocalConnection";
        Add(schoolActions, "فحص العنوان المدخل", VerifyNetworkAddress, admin: false, locationRequired: false).Name = "verifyNetworkAddress";
        Add(schoolActions, "فحص المتطلبات", CheckSetupRequirements);
        var prepareAction = Add(schoolActions, "تهيئة المدرسة / متابعة الإعداد", PrepareSchool);
        schoolPage.Controls.Add(Note("تصريح الإدارة يُطلب من داخل برنامج المدرسة فقط. تجهز هذه الخطوة ملفات الخدمة وتحافظ على رمز المدرسة، ثم تبدأ الخدمة بعد اعتماد الجهاز داخل البرنامج."));
        schoolPage.Controls.Add(Note("لنقل نسخة سابقة اختر مدرسة قائمة برمزها الحالي. بعد اعتماد الجهاز افتح «ربط المستخدمين» ثم «استعادة نسخة على خادم الكمبيوتر» قبل إنشاء أي مساحة. للمدرسة الجديدة أكمل إعداد المدير وسجّل المساحة من البرنامج."));

        var accounts = Page("٣. ربط المستخدمين", "بعد التسجيل ومزامنة الحسابات، انسخ بطاقة الاتصال الكاملة للمستخدمين. يربط المستخدم جهازه بها مرة واحدة، ثم يدخل بحسابه ورمز المدرسة المحفوظ. لا يلزم دليل مدارس مركزي.");
        var accountActions = Row(); accounts.Controls.Add(accountActions);
        Add(accountActions, "استعادة نسخة على خادم الكمبيوتر", RestoreComputer767, codeRequired: true);
        Add(accountActions, "نسخ ملف الربط", CopyProfile, admin: false, codeRequired: true);
        Add(accountActions, "نسخ رمز دخول المستخدمين", CopyLoginCode, admin: false, codeRequired: true);
        Add(accountActions, "فحص جاهزية اتصال المدرسة", CheckPublication, codeRequired: true);
        Add(accountActions, "إعادة تصدير بطاقة الاتصال", CopyLegacyLoginCode, admin: false, codeRequired: true);
        accounts.Controls.Add(Note("رمز الدخول لا يتضمن كلمة مرور. احتفظ برمز المدرسة الحالي عند تحديث البرنامج أو استعادة بياناتها."));

        var tests = Page("٤. اختبار الاتصال", "اختبر الخدمة، ثم افتح رابط الاختبار على الهاتف. اختبار الشبكة لا يحل محل تجربة تسجيل الدخول والحفظ والمزامنة بحساب المستخدم.");
        var testActions = Row(); tests.Controls.Add(testActions);
        Add(testActions, "فحص الخدمة والتسجيل", () => Runtime("Test"), codeRequired: true);
        Add(testActions, "اختبار الهاتف على Wi-Fi المدرسة", () => Runtime("PhoneTest"), codeRequired: true);
        Add(testActions, "اختبار الهاتف عبر VPN", () => Runtime("PhoneTestVpn"), codeRequired: true);
        Add(testActions, "عرض النتائج المحفوظة", ShowReports, admin: false, codeRequired: true);
        var phonePanel = Row(); var copyPhone = new Button { Text = "نسخ رابط اختبار الهاتف", AutoSize = true };
        copyPhone.Click += (_, _) => { if (Uri.TryCreate(phoneLink.Text, UriKind.Absolute, out var link) && link.Scheme == "https") { try { Clipboard.SetText(link.AbsoluteUri); } catch (Exception error) { Append("تعذر النسخ: " + error.Message); } } };
        phonePanel.Controls.Add(copyPhone); phonePanel.Controls.Add(phoneLink); tests.Controls.Add(phonePanel);

        var vpn = Page("٥. الاتصال البعيد", "هذه خطوة اختيارية. يمكنك الاكتفاء بالشبكة المحلية، أو إعداد VPN، أو إدخال عنوان HTTPS لخدمة تختارها المدرسة. يجب أن يصل العنوان إلى خدمتها المتوافقة عبر نفق أو وسيط؛ صفحة الموقع وحدها لا تكفي. تبقى قاعدة البيانات على الكمبيوتر ويستمر الاتصال المحلي دون إنترنت.");
        AddField(vpn, "عنوان الاتصال الدائم", publicOrigin469);
        var publicActions469 = Row(); vpn.Controls.Add(publicActions469);
        Add(publicActions469, "تشغيل الإنترنت العام (دون VPN على الهاتف)", EnableFunnelAndPublish573, codeRequired: true);
        Add(publicActions469, "تجهيز النفق فقط (متقدم)", PrepareFunnel469, codeRequired: true);
        Add(publicActions469, "١. تجهيز عنوان الاتصال العام", () => PublicRoute469("plan"), codeRequired: true);
        Add(publicActions469, "٢. تفعيل وفحص الاتصال العام", () => PublicRoute469("enable"), codeRequired: true);
        Add(publicActions469, "فحص الاتصال العام", () => PublicRoute469("check"), admin: false, codeRequired: true);
        Add(publicActions469, "استعادة ربط غير مكتمل", () => PublicRoute469("recover"), codeRequired: true);
        vpn.Controls.Add(Note("أدخل أصل النطاق مثل https://school.example.com دون صفحة فرعية أو بيانات دخول. تُجهز خدمة /hybrid435/رمز-المدرسة/api/sync على النطاق نفسه، ثم يُفحص HTTPS وهوية المدرسة قبل اعتماد الربط. أكمل إعداد Tunnel للعنوان والوجهة اللذين تظهرهما خطوة التجهيز. الهاتف لا يحتاج VPN عند نجاح القناة العامة؛ يبقى VPN أدناه متاحًا كما هو."));
        var vpnActions = Row(); vpn.Controls.Add(vpnActions);
        Add(vpnActions, "VPN: فحص الحالة", () => Runtime("VpnStatus"), admin: false);
        Add(vpnActions, "VPN: تثبيت وإصلاح الخدمة", () => Runtime("VpnRepair"));
        Add(vpnActions, "VPN: فتح Tailscale للدخول", () => Runtime("VpnOpen"), admin: false);
        Add(vpnActions, "ربط VPN برمز المدرسة", ConfigureVpn, codeRequired: true);
        vpn.Controls.Add(Note("ربط VPN الخاص لا يفتح الخدمة للإنترنت العام. للدخول عبر بيانات الهاتف دون VPN اختر تشغيل الإنترنت العام، ثم افحص من هاتف خارج Wi-Fi المدرسة. نجاح النفق أو HTTPS وحده لا يعني نجاح نشر رمز المدرسة أو تسجيل الدخول والمزامنة."));

        browseLocation.Click += (_, _) => BrowseLocation();
        applyLocation.Click += (_, _) => TryApplyLocation();
        installLocation.KeyDown += (_, e) => { if (e.KeyCode == Keys.Enter) { e.SuppressKeyPress = true; TryApplyLocation(); } };
        setupMode.SelectedIndexChanged += (_, _) => {
            if (changingLocation || installedRoot.Length == 0) return;
            if (NewSchool && Provisioning449.HasExistingWorkspace(installedRoot) && !Provisioning449.HasState(installedRoot)) {
                setupMode.SelectedIndex = 1; Append("توجد مدرسة قائمة؛ أبقينا وضعها ورمزها وبياناتها. لا يمكن حجز مدرسة جديدة فوقها.");
            }
            UpdateIdentityEditing();
        };
        network.Text = initial.LanIPv4;
        connectionMode.SelectedIndexChanged += (_, _) => UpdateConnectionMode();
        UpdateConnectionMode();
        try {
            var existing = embedded && initial.InstallRoot.Length == 0 ? InstallationLocation453.DiscoverExisting() : Array.Empty<string>();
            var selected = InstallationLocation453.InitialRoot(Program.Root, embedded, initial.InstallRoot, existing);
            if (selected.Length > 0) SetLocation(selected, initial.SchoolId, initial.Mode);
            else { Append("توجد عدة تثبيتات قائمة. اختر مسار المدرسة المطلوب من تبويب ملفات البرنامج؛ لم يُحدد أي منها تلقائيًا."); foreach (var root in existing) Append("تثبيت قائم: " + root); }
        } catch (Exception error) { Append("تعذر اعتماد مسار التثبيت: " + error.Message + " اختر المسار الصحيح من تبويب ملفات البرنامج."); }
        Append("الحزمة تضم ملفات التشغيل. لا يلزم مصدر المشروع أو .NET SDK أو Node.js على جهاز العميل.");
        if (!Program.Admin) Append("عند بدء الإعداد سيطلب Windows صلاحيات المسؤول. يبقى المسار المختار ورمز المدرسة وعنوان الشبكة محفوظة بعد الموافقة.");
        else if (initial.InstallRoot.Length > 0) Append("تم الاحتفاظ بمسار التثبيت والاختيارات بعد طلب صلاحيات Windows. اضغط الخطوة المطلوبة للمتابعة.");
        WizardTheme476.Apply(this);
        WizardTheme476.Primary(installAction); WizardTheme476.Primary(next); WizardTheme476.Danger(removeAction);
        WizardTheme476.Primary(prepareAction);
        UpdateNavigation(); UpdateLocationEditing();
        Load += (_, _) => FitWindowToScreen477();
        Shown += async (_, _) => { if (ConnectionMode == SetupConnectionMode722.Lan && network.Text.Length == 0) await Networks(false); };
        DpiChanged += (_, _) => BeginInvoke(() => FitWindowToScreen477());
        FormClosed += (_, _) => locationTip.Dispose();
        FormClosing += (_, e) => { if (busy) { e.Cancel = true; MessageBox.Show("انتظر انتهاء الخطوة الحالية للحفاظ على التهيئة. اختبار الهاتف ينتهي بعد خمس دقائق كحد أقصى.", Text); } };
    }

    private void FitWindowToScreen477()
    {
        if (WindowState != FormWindowState.Normal) return;
        var area = Screen.FromControl(this).WorkingArea;
        var available = new Size(Math.Max(1, area.Width - 32), Math.Max(1, area.Height - 32));
        MinimumSize = new Size(Math.Min(850, available.Width), Math.Min(700, available.Height));
        var size = new Size(Math.Min(Width, available.Width), Math.Min(Height, available.Height));
        var left = Math.Clamp(Left, area.Left + 16, area.Right - size.Width - 16);
        var top = Math.Clamp(Top, area.Top + 16, area.Bottom - size.Height - 16);
        Bounds = new Rectangle(new Point(left, top), size);
    }

    private static FlowLayoutPanel Row() => new SetupRow477();
    private static Label LabelFor(string text) => new() { Text = text, AutoSize = true, TextAlign = ContentAlignment.MiddleLeft, RightToLeft = RightToLeft.Yes, Margin = new Padding(0,0,0,5), Tag = "field" };
    private static Label Note(string text) => new() { AutoSize = true, Text = text, Margin = new Padding(0,8,0,10), RightToLeft = RightToLeft.Yes, TextAlign = ContentAlignment.MiddleLeft, Font = new Font("Segoe UI", 10), Tag = "hint" };
    private static Label Section(string text) => new() { AutoSize = true, Text = text, Margin = new Padding(0,16,0,6), RightToLeft = RightToLeft.Yes, TextAlign = ContentAlignment.MiddleLeft, Font = new Font("Segoe UI", 11, FontStyle.Bold) };
    private FlowLayoutPanel Page(string title, string description)
    {
        return tabs.AddPage(title, description);
    }
    private static void AddField(FlowLayoutPanel page, string text, Control input) { var row = Row(); row.Controls.Add(LabelFor(text)); row.Controls.Add(input); page.Controls.Add(row); }
    private void UpdateNavigation()
    {
        previous.Enabled = !busy && tabs.SelectedIndex > 0;
        next.Enabled = !busy && tabs.SelectedIndex + 1 < tabs.TabCount;
        pagePosition.Text = $"الخطوة {tabs.SelectedIndex + 1} من {tabs.TabCount}";
        results.SetBusy(busy);
    }
    private void UpdateIdentityEditing()
    {
        school.ReadOnly = installedRoot.Length > 0 &&
            (File.Exists(Path.Combine(installedRoot,"artifacts","LocalHost435","selected-school.json")) ||
             NewSchool && (Provisioning449.HasState(installedRoot) ||
                           Directory.Exists(Path.Combine(installedRoot, "HostAuthorization476"))));
    }
    private void UpdateLocationEditing()
    {
        installLocation.ReadOnly = !embedded || locationLocked;
        browseLocation.Enabled = applyLocation.Enabled = embedded && !locationLocked && !busy;
        if (installedRoot.Length > 0) { location.Text = "مسار التثبيت: " + installedRoot; locationTip.SetToolTip(location, installedRoot); }
        else location.Text = "اختر مسار التثبيت من تبويب ملفات البرنامج قبل تنفيذ أي خطوة.";
    }
    private void UpdateInstallationActions()
    {
        var canUpgrade = Installed && embedded && !setupRepairOnly;
        installAction.Text = !Installed ? "تثبيت ملفات البرنامج" : !embedded ? "فحص ملفات البرنامج" : setupRepairOnly ? "تحديث المثبت فقط" : "تحديث النظام المثبت";
        scopeRow.Visible = canUpgrade;
        updateScope.Enabled = canUpgrade;
    }
    private void SetLocation(string value, string initialSchool = "", string initialMode = "Auto")
    {
        var root = InstallationLocation453.ValidateTarget(value);
        if (!embedded && !root.Equals(InstallationLocation453.Normalize(Program.Root), StringComparison.OrdinalIgnoreCase)) throw new IOException("التثبيت القائم يحتفظ بمساره؛ استخدم حزمة التثبيت لاختيار مدرسة أخرى.");
        var selectedSchool = ""; var selection = Path.Combine(root,"artifacts","LocalHost435","selected-school.json");
        if (File.Exists(selection)) {
            using var json = JsonDocument.Parse(File.ReadAllText(selection)); selectedSchool = json.RootElement.GetProperty("schoolId").GetString() ?? "";
            if (!SetupInput.ValidSchool(selectedSchool)) throw new IOException("ملف هوية التثبيت غير صالح. احتفظ به للمراجعة ولا تحجز رمزًا بديلًا.");
        }
        var hasReservation = Provisioning449.HasState(root); var hasSchool = Provisioning449.HasExistingWorkspace(root);
        changingLocation = true;
        try {
            installedRoot = root; installLocation.Text = root; installLocation.SelectionStart = 0; installLocation.SelectionLength = 0; installLocation.ScrollToCaret(); phoneLink.Clear();
            school.Text = selectedSchool.Length > 0 ? selectedSchool : initialSchool;
            setupMode.SelectedIndex = (initialMode is "Auto" or "New") && (!hasSchool || hasReservation) ? 0 : 1;
        } finally { changingLocation = false; }
        if (selectedSchool.Length > 0 && initialSchool.Length > 0 && initialSchool != selectedSchool) Append("الرمز المدخل مختلف؛ أبقينا هوية المدرسة الموجودة في المسار المختار.");
        UpdateIdentityEditing(); UpdateLocationEditing();
        UpdateInstallationActions();
        Append(Installed ? "تم اختيار التثبيت القائم. التحديث يحافظ على مساره وهوية المدرسة وبياناتها." : "مسار التثبيت الجديد: " + root);
        if (hasReservation) Append("توجد ملكية تهيئة محفوظة. المتابعة تستخدم المدرسة والرمز والمفتاح أنفسها دون إنشاء هوية جديدة.");
        if (Package.InstalledReleaseForDisplay(root) is { } release) Append("إصدار البرنامج المثبت: " + release.Components["Client"].Version + "؛ حزمة المزامنة: " + release.Components["Sync"].Number);
        if (school.Text.Length == 0) Append("لم يُحدد رمز المدرسة بعد. " + SetupInput.CodeHelp);
    }
    private bool TryApplyLocation()
    {
        try {
            var root = InstallationLocation453.ValidateTarget(installLocation.Text);
            if (!root.Equals(installedRoot, StringComparison.OrdinalIgnoreCase)) SetLocation(root);
            return true;
        } catch (Exception error) { Append(error.Message); tabs.SelectedIndex = 0; installLocation.Focus(); MessageBox.Show(error.Message, "مسار التثبيت", MessageBoxButtons.OK, MessageBoxIcon.Information); return false; }
    }
    private void BrowseLocation()
    {
        if (busy || locationLocked || !embedded) return;
        using var picker = new FolderBrowserDialog { Description = "اختر القرص أو المجلد الأب للتثبيت الجديد، أو مجلد التثبيت القائم لتحديثه.", UseDescriptionForTitle = true, ShowNewFolderButton = false };
        if (installedRoot.Length > 0) { var parent = Path.GetDirectoryName(installedRoot); if (parent != null && Directory.Exists(parent)) picker.SelectedPath = parent; }
        if (picker.ShowDialog(this) != DialogResult.OK) return;
        try { SetLocation(InstallationLocation453.FromFolderSelection(picker.SelectedPath)); }
        catch (Exception error) { Append(error.Message); MessageBox.Show(error.Message, "مسار التثبيت", MessageBoxButtons.OK, MessageBoxIcon.Information); }
    }

    private void UpdateConnectionMode()
    {
        network.Enabled = ConnectionMode == SetupConnectionMode722.Lan;
        if (ConnectionMode == SetupConnectionMode722.LocalOnly) { network.SelectedIndex = -1; network.Text = "127.0.0.1"; }
        if (ConnectionMode == SetupConnectionMode722.External) { network.SelectedIndex = -1; network.Text = ""; }
        if (ConnectionMode == SetupConnectionMode722.Lan && network.Text == "127.0.0.1") { network.SelectedIndex = -1; network.Text = ""; }
        networkHelp.Text = ConnectionMode switch
        {
            SetupConnectionMode722.LocalOnly => "العنوان المحلي 127.0.0.1 متاح لهذا الجهاز فقط. يفتح البرنامج للعمل محليًا دون إنشاء خدمة مزامنة أو شبكة Wi-Fi. لاستقبال أجهزة أخرى اختر LAN / Wi-Fi بعنوان الجهاز الفعلي.",
            SetupConnectionMode722.External => "يفتح البرنامج لإدخال رابط الاستضافة والدعوة ورمز المدرسة في شاشة الاتصال الحالية. لا يشترط اكتشاف كرت شبكة محلي، ولا تُنشأ هوية مدرسة أو قاعدة خادم بديلة.",
            _ => "اختر عنوان هذا الكمبيوتر على شبكة المدرسة المحلية (LAN / Wi-Fi). لاستخدامه من خارج المدرسة أضف عنوان VPN في خطوة الاتصال البعيد لنفس المدرسة."
        };
    }
    private async Task Networks(bool alternate)
    {
        if (discoveringNetworks) return;
        discoveringNetworks = true;
        var previous = NetworkAddress;
        try
        {
            var report = await SetupNetwork722.DiscoverAsync(alternate);
            if (IsDisposed || Disposing) return;
            foreach (var diagnostic in report.Diagnostics) Append(diagnostic);
            // Preserve manual typing and connection mode if the user changes them during discovery.
            var retained = ConnectionMode == SetupConnectionMode722.Lan && NetworkAddress != previous ? NetworkAddress : previous;
            network.Items.Clear();
            foreach (var item in report.Candidates) network.Items.Add(new NetworkChoice(item.Address, item.Adapter));
            if (ConnectionMode != SetupConnectionMode722.Lan) { UpdateConnectionMode(); return; }
            var selected = network.Items.OfType<NetworkChoice>().FirstOrDefault(n => n.Address == retained);
            if (selected != null) network.SelectedItem = selected;
            else if (retained.Length > 0) { network.SelectedIndex = -1; network.Text = retained; }
            else if (network.Items.Count > 0) network.SelectedIndex = 0;
            else Append("لم يُكتشف عنوان LAN خاص. اكتب عنوان الجهاز الظاهر في ipconfig ثم افحصه، أو اختر التشغيل المحلي فقط أو الاستضافة الخارجية.");
        }
        catch (Exception error) { Append("تعذر اكتشاف الشبكة: " + error.Message + " يمكنك إدخال العنوان يدويًا."); }
        finally { discoveringNetworks = false; }
    }
    private async Task VerifyNetworkAddress()
    {
        if (ConnectionMode == SetupConnectionMode722.External) { Append("الاستضافة الخارجية لا تحتاج عنوانًا محليًا. فحص رابطها وهوية المدرسة يتم داخل برنامج المدرسة."); return; }
        var address = SetupNetwork722.ValidateAddress(NetworkAddress, ConnectionMode);
        await SetupNetwork722.VerifyBindableAsync(address, ConnectionMode);
        Append("نجح ربط العنوان " + address + " واختبار اتصال TCP داخل هذا الجهاز. يلزم اختبار الخدمة والمزامنة من جهاز آخر لإثبات اتصال الشبكة.");
    }
    private async Task ConfigureLocalOnly()
    {
        connectionMode.SelectedIndex = 1;
        await VerifyNetworkAddress();
        Append("جُهّز اختيار التشغيل المحلي على 127.0.0.1. بعد تثبيت الملفات اضغط «تهيئة المدرسة / متابعة الإعداد» لفتح البرنامج. لم تُنشأ نقطة اتصال Wi-Fi أو خدمة مزامنة جديدة.");
    }
    private async Task CheckSetupRequirements()
    {
        if (ConnectionMode == SetupConnectionMode722.Lan) { await Runtime("Preflight"); return; }
        if (!Installed) throw new IOException("ثبّت ملفات البرنامج أولًا.");
        await Task.Run(() => Package.VerifyCompletePackage(installedRoot));
        if (ConnectionMode == SetupConnectionMode722.LocalOnly) await VerifyNetworkAddress();
        Append("تم التحقق من ملفات التثبيت. هذا الوضع لا ينشئ خادم مدرسة محليًا؛ أكمل الدخول أو الاستعادة داخل البرنامج.");
    }
    private void Append(string text)
    {
        if (IsDisposed || Disposing) return;
        if (InvokeRequired) { BeginInvoke(() => Append(text)); return; }
        if (text.StartsWith("PHONE_TEST_LINK450:", StringComparison.Ordinal)) {
            try {
                using var report = JsonDocument.Parse(text[19..]);
                var url = report.RootElement.GetProperty("url").GetString();
                if (!Uri.TryCreate(url, UriKind.Absolute, out var link) || link.Scheme != "https") throw new IOException("رابط الاختبار غير صالح.");
                phoneLink.Text = url;
                text = "رابط الهاتف جاهز في تبويب اختبار الاتصال. انسخه وافتحه على الهاتف ثم اضغط تأكيد الوصول. بصمة الشهادة: " + report.RootElement.GetProperty("certificateSha256").GetString();
            } catch (Exception error) when (error is JsonException or KeyNotFoundException or InvalidOperationException or IOException) {
                phoneLink.Clear(); text = "تعذر قراءة رابط اختبار الهاتف؛ راجع سجل الاختبار: " + error.Message;
            }
        }
        log.AppendText(text + Environment.NewLine); log.SelectionStart = log.TextLength; log.ScrollToCaret();
    }
    private Button Add(FlowLayoutPanel group, string text, Func<Task> action, bool admin = true, bool codeRequired = false, bool locationRequired = true)
    {
        var button = new Button { Text = text, AutoSize = true, Padding = new Padding(10,6,10,6), Margin = new Padding(4) };
        button.Click += async (_, _) => {
            if (busy || locationRequired && !TryApplyLocation()) return;
            if ((codeRequired || admin) && SetupInput.Validate(school.Text, codeRequired) is { } error) {
                Append(error); tabs.SelectedIndex = 1; school.Focus(); school.SelectAll(); MessageBox.Show(error, "رمز المدرسة", MessageBoxButtons.OK, MessageBoxIcon.Information); return;
            }
            school.Text = SetupInput.Normalize(school.Text);
            if (!Program.Admin && admin) {
                try {
                    _ = Process.Start(new SetupInput(school.Text, NetworkAddress, ((UpdateScope)updateScope.SelectedIndex).ToString(), NewSchool ? "New" : "Existing", installedRoot, ConnectionMode.ToString()).Elevation(Environment.ProcessPath!, Program.Root)) ?? throw new IOException("تعذر فتح معالج صلاحيات Windows.");
                    Close();
                }
                catch (System.ComponentModel.Win32Exception) { Append("لم تمنح صلاحيات المسؤول؛ بقي المسار والاختيارات ولم تتغير الخدمة."); }
                catch (Exception elevationError) { Append("تعذر طلب صلاحيات Windows: " + elevationError.Message); }
                return;
            }
            busy = true; tabs.Enabled = false; UpdateNavigation(); UpdateLocationEditing();
            try { await action(); }
            catch (Exception e)
            {
                var detail = e.Message.Split(new[] { '\r', '\n' }, StringSplitOptions.RemoveEmptyEntries).FirstOrDefault() ?? "";
                if (e is UnauthorizedAccessException) detail = "لا توجد صلاحية لقراءة ملفات التثبيت. افتح المعالج بصلاحيات المسؤول وتحقق من المسار.";
                if (detail.Length > 320 || detail.Contains("SCH1.") || detail.Contains("SAPP481.") || detail.Contains('{'))
                    detail = "راجع هوية المدرسة وملفات التهيئة في المسار المحدد.";
                Append("لم تكتمل الخطوة — " + detail);
                MessageBox.Show(detail + "\r\nراجع سجل المعالج. لا تعِد إنشاء المدرسة أو تحذف بياناتها.", text, MessageBoxButtons.OK, MessageBoxIcon.Warning);
            }
            finally { busy = false; tabs.Enabled = true; UpdateNavigation(); UpdateLocationEditing(); UpdateIdentityEditing(); if (closeAfterRemoval) BeginInvoke(() => Close()); }
        };
        group.Controls.Add(button); return button;
    }
    private async Task RemoveInstallation()
    {
        if (!Installed) throw new IOException("اختر مجلد البرنامج المثبت قبل طلب الإزالة.");
        await Task.Run(() => Uninstall476.Launch(installedRoot));
        Append("فُتحت نافذة تأكيد الإزالة. لن يُحذف شيء قبل موافقتك داخلها.");
        closeAfterRemoval = true;
    }

    private async Task Install()
    {
        if (!Installed) { await Task.Run(() => Package.Extract(installedRoot, Append)); Append("تم التحقق من بصمات ملفات الحزمة."); }
        else if (embedded)
        {
            // The small repair envelope may replace installer tools only. A full
            // release must use the existing versioned transaction, including its
            // integrity checks, owned-service lifecycle and rollback journal.
            if (setupRepairOnly) await Task.Run(() => Package.UpdateSetupTools(installedRoot, Append));
            else
            {
                var scope = (UpdateScope)updateScope.SelectedIndex;
                await Task.Run(() => Package.UpdateReadyApplication(installedRoot, scope, Append));
            }
            locationLocked = true; UpdateLocationEditing();
            UpdateInstallationActions();
            if (setupRepairOnly) Append("اكتمل تحديث ملفات المثبت فقط. يمكنك متابعة المدرسة والشبكة؛ لم تُعد تهيئة متطلبات البرنامج أو صلاحيات مجلد بياناته.");
            else
            {
                Append("اكتمل فحص وتحديث المكونات المختارة فوق التثبيت الحالي. يمكنك فتح برنامج المدرسة من المسار نفسه؛ لا يلزم حذف النظام أو إعادة إنشاء المدرسة.");
                if (Package.InstalledReleaseForDisplay(installedRoot) is { } release)
                    Append("إصدار البرنامج الآن: " + release.Components["Client"].Version + "؛ حزمة المزامنة: " + release.Components["Sync"].Number);
            }
            return;
        }
        else { await Task.Run(() => Package.VerifyCompletePackage(installedRoot)); Append("فُحص التثبيت القائم."); }
        locationLocked = true; UpdateLocationEditing();
        UpdateInstallationActions();
        await Runtime("InstallFiles");
    }
    private async Task Runtime(string action, bool repairMove766 = false)
    {
        if (!Installed) throw new InvalidOperationException("ثبّت ملفات البرنامج أولًا.");
        ClientLauncher.Check(installedRoot);
        var args = new List<string> { "-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-File", Path.Combine(installedRoot,"Tools","SchoolSetup","Runtime.ps1"), "-Action", action };
        if (action != "InstallFiles") { args.AddRange(["-SchoolId",school.Text.Trim().ToUpperInvariant()]); if (action is "Preflight" or "Prepare" or "PreparePending481") args.AddRange(["-LanIPv4",SetupNetwork722.ValidateAddress(NetworkAddress, SetupConnectionMode722.Lan)]); }
        var isPhone = action is "PhoneTest" or "PhoneTestVpn";
        if (isPhone) phoneLink.Clear();
        if (repairMove766) args.Add("-RepairMovedBridge766");
        string? failure766 = null;
        void Report766(string line)
        {
            if (line.StartsWith("MOVED_BRIDGE_766 ", StringComparison.Ordinal) ||
                line.StartsWith("تختلف قاعدة جدار الحماية", StringComparison.Ordinal)) failure766 = line;
            Append(line);
        }
        try { await Program.Run(Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.System),"WindowsPowerShell","v1.0","powershell.exe"), args, installedRoot, Report766); }
        catch (InvalidOperationException) when (failure766 != null)
        {
            if (!failure766.StartsWith("MOVED_BRIDGE_766 ", StringComparison.Ordinal)) throw new IOException(failure766);
            if (repairMove766 || action is not ("Prepare" or "PreparePending481") ||
                MessageBox.Show("مسار بوابة المدرسة القديمة غير موجود بعد تغيير القرص. هل تريد توجيه قواعد المدرسة المطابقة إلى البرنامج المثبت هنا مع إبقاء المنافذ ونطاق الشبكة كما هي؟", "تصحيح مسار بوابة المدرسة", MessageBoxButtons.YesNo, MessageBoxIcon.Question, MessageBoxDefaultButton.Button2) != DialogResult.Yes)
                throw new IOException("راجع مسار التثبيت وقاعدة بوابة المدرسة في جدار الحماية ثم تابع التهيئة برمزها الحالي.");
            await Runtime(action, true);
        }
        finally { if (isPhone) await ShowReports(); }
    }
    private async Task ConfigureVpn()
    {
        await Runtime("Vpn");
        if (!Provisioning449.HasState(installedRoot)) {
            Append("حُفظ مسار VPN لهذه المدرسة القائمة. أعد تصدير رمز الاتصال الكامل للمستخدمين؛ لا توجد ملكية نشر تلقائي محفوظة لهذا التثبيت.");
            return;
        }
        try {
            Provisioning449.WriteSeedAfterPrepare(installedRoot, school.Text);
            if (Provisioning449.DirectoryBase.Length == 0) {
                Append("حُفظ مسار VPN للمدرسة نفسها. أعد تصدير بطاقة الاتصال الكاملة للأجهزة مرة واحدة لتتلقى العنوان الجديد. لا يلزم موقع مركزي؛ اختبر الهاتف عبر VPN.");
                return;
            }
            // A retained request may first need its exact replay before publishing the changed VPN route.
            await Provisioning449.PublishIfReadyAsync(installedRoot, school.Text, CancellationToken.None);
            await Provisioning449.PublishIfReadyAsync(installedRoot, school.Text, CancellationToken.None);
            _ = Provisioning449.ReadyShortCode(installedRoot, school.Text);
            Append("نُشر مسار VPN الجديد وتأكدت مطابقته لشهادة ربط المدرسة. يدخل المستخدم بالرمز نفسه؛ يجب أن يكون الهاتف متصلًا بشبكة VPN الخاصة بالمدرسة.");
        } catch (Exception error) {
            Append("مسار VPN محفوظ ومتحقق منه على الكمبيوتر، لكن لم يتأكد نشر المسار الحالي للمستخدمين بعد. ستعيد الخدمة المحاولة؛ استخدم «فحص نشر رمز الدخول» لعرض النتيجة. " + error.Message);
            throw new IOException("لم يكتمل تأكيد نشر مسار VPN الحالي؛ لم تتغير هوية المدرسة أو حساباتها.", error);
        }
    }
    private async Task PublicRoute469(string action)
    {
        if (!Installed) throw new IOException("ثبّت تحديث ملفات البرنامج أولًا.");
        ClientLauncher.Check(installedRoot);
        var args = new List<string> { Path.Combine(installedRoot, "Tools", "SchoolSetup", "public-route469.cjs"), action, installedRoot, school.Text };
        if (action is "plan" or "enable" or "check") {
            if (string.IsNullOrWhiteSpace(publicOrigin469.Text)) throw new IOException("أدخل عنوان HTTPS الدائم الذي تريد تجهيزه أو فحصه. لم يُستخدم عنوان سابق بدلًا منه.");
            args.Add(publicOrigin469.Text.Trim());
        }
        string output, publicFailure = "";
        void Progress(string line) { if (line.StartsWith("PUBLIC_", StringComparison.Ordinal)) publicFailure = line; Append(line); }
        try { output = await Program.Run(Path.Combine(installedRoot, "Dependencies", "Node", "node.exe"), args, installedRoot, Progress); }
        catch (Exception error) when (publicFailure.Length > 0 || error.Message.Contains("PUBLIC_", StringComparison.Ordinal)) {
            var detail = publicFailure.Length > 0 ? publicFailure : error.Message;
            if (detail.Contains("PUBLIC_ORIGIN_CHANGED", StringComparison.Ordinal)) throw new IOException("العنوان المكتوب يختلف عن الخطة أو الاتصال المحفوظ. جهّز العنوان الظاهر أولًا ثم فعّل الربط؛ لم يُعتمد العنوان القديم.", error);
            if (detail.Contains("TIMEOUT", StringComparison.Ordinal)) throw new IOException("انتهت مهلة فحص العنوان العام. راجع DNS وHTTPS والنفق إلى الكمبيوتر ثم أعد الفحص؛ لم تُعلن جاهزية الاتصال.", error);
            if (detail.Contains("PUBLIC_IDENTITY_", StringComparison.Ordinal)) throw new IOException("لم يثبت العنوان خدمة المزامنة وهوية المدرسة نفسها. صفحة الموقع أو التحويل إلى صفحة أخرى لا تكفي. راجع الخدمة المتوافقة والنفق؛ لم تُرسل بيانات دخول المدرسة.", error);
            throw new IOException("تعذر اعتماد عنوان الاتصال العام. استخدم أصل نطاق HTTPS ثابتًا لخدمة المدرسة، وراجع نتيجة الفحص أدناه: " + detail, error);
        }
        if (action == "plan") {
            using var plan = JsonDocument.Parse(output);
            var endpoint = PublicEndpoint469(plan.RootElement, school.Text);
            publicOrigin469.Text = endpoint.GetLeftPart(UriPartial.Authority);
            Append("عنوان الخدمة الجاري تجهيزه: " + endpoint.AbsoluteUri + ". لم يكتمل الربط حتى ينجح الفحص.");
            Append("جهّز Tunnel ثابتًا على الكمبيوتر للعنوان: " + plan.RootElement.GetProperty("tunnelHostname").GetString());
            Append("وجهة النفق داخل الكمبيوتر: " + plan.RootElement.GetProperty("tunnelService").GetString() + ". لا يُدخل هذا العنوان في الهاتف. بعد تجهيز النفق استخدم التفعيل والفحص.");
            return;
        }
        if (action == "recover") { Append("استُعيد ربط الاتصال السابق مع الاحتفاظ بقاعدة المدرسة وخدمتها."); return; }
        using var verified = JsonDocument.Parse(output);
        var verifiedEndpoint = PublicEndpoint469(verified.RootElement, school.Text);
        publicOrigin469.Text = verifiedEndpoint.GetLeftPart(UriPartial.Authority);
        Append("اجتاز هذا العنوان فحص HTTPS وهوية المدرسة: " + verifiedEndpoint.AbsoluteUri);
        if (Provisioning449.DirectoryBase.Length == 0) {
            if (Provisioning449.HasState(installedRoot)) Provisioning449.WriteSeedAfterPrepare(installedRoot, school.Text);
            Append("حُفظ عنوان HTTPS الذي اخترته لنفس المدرسة. أعد تصدير بطاقة الاتصال للأجهزة ثم اختبر الدخول والحفظ من شبكة أخرى. لا يلزم حجز مركزي؛ تبقى قاعدة المدرسة على الكمبيوتر ويجب بقاؤه مشغّلًا.");
            return;
        }
        if (!Provisioning449.HasState(installedRoot)) {
            Append("ثبت وصول HTTPS إلى خادم المدرسة. لا توجد ملكية نشر محفوظة لهذا التثبيت؛ يلزم ربط الدليل بالملكية القائمة قبل اعتماد الدخول بالرمز المختصر. لم تُنشأ مدرسة بديلة."); return;
        }
        try {
            await Provisioning449.PublishIfReadyAsync(installedRoot, school.Text, CancellationToken.None);
            await Provisioning449.PublishIfReadyAsync(installedRoot, school.Text, CancellationToken.None);
            _ = Provisioning449.ReadyShortCode(installedRoot, school.Text);
            Append("تأكد HTTPS ونشر المسار للرمز المختصر. اختبر الدخول والحفظ بحساب المستخدم من بيانات الهاتف مع إيقاف Wi-Fi وVPN؛ لم يُختبر الحساب أو المزامنة بعد.");
        } catch (Exception error) {
            Append("HTTPS متحقق لكن نشر رمز المدرسة المختصر لم يتأكد. لا تعِد حجز المدرسة ولا تحذف البيانات. استخدم فحص نشر رمز الدخول ثم أعد فحص الاتصال العام. " + error.Message);
            throw new IOException("الاتصال العام متحقق؛ نشر رمز الدخول المختصر غير مؤكد.", error);
        }
    }
    private async Task EnableFunnelAndPublish573()
    {
        if (!Installed) throw new IOException("ثبّت تحديث ملفات البرنامج أولًا.");
        if (MessageBox.Show("سيُتاح مسار المزامنة عبر HTTPS للإنترنت العام مع بقاء مصادقة الحسابات. لا تُفتح قاعدة البيانات مباشرة. هل توافق على تفعيل النفق العام لهذه المدرسة؟", Text, MessageBoxButtons.YesNo, MessageBoxIcon.Question) != DialogResult.Yes) return;
        await PrepareFunnel469();
        // Reuse the existing transactional gateway reload, identity probe and signed publication.
        await PublicRoute469("enable");
    }
    private async Task PrepareFunnel469()
    {
        if (!Installed) throw new IOException("ثبّت تحديث ملفات البرنامج أولًا.");
        ClientLauncher.Check(installedRoot);
        var args = new[] { "-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-File", Path.Combine(installedRoot, "Tools", "SourceDelivery435", "Configure-SchoolFunnel469.ps1"), "-SchoolId", school.Text };
        var output = await Program.Run(Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.System), "WindowsPowerShell", "v1.0", "powershell.exe"), args, installedRoot, Append);
        var reportLine = output.Split(['\r','\n'], StringSplitOptions.RemoveEmptyEntries).LastOrDefault(line => line.TrimStart().StartsWith("{", StringComparison.Ordinal))
            ?? throw new IOException("لم يصل عنوان النفق العام في نتيجة التجهيز؛ راجع سجل الخطوة قبل التفعيل.");
        using var report = JsonDocument.Parse(reportLine);
        publicOrigin469.Text = PublicEndpoint469(report.RootElement, school.Text).GetLeftPart(UriPartial.Authority);
        Append("جهز عميل الكمبيوتر النفق العام. استخدم «تفعيل وفحص الاتصال العام» لتأكيد الوصول ونشر الرمز. الهاتف لا يحتاج Tailscale أو VPN.");
    }
    private static Uri PublicEndpoint469(JsonElement result, string schoolId)
    {
        if (!result.TryGetProperty("schoolId", out var school) || school.GetString() != schoolId ||
            !result.TryGetProperty("publicEndpoint", out var address) || address.ValueKind != JsonValueKind.String ||
            !Uri.TryCreate(address.GetString(), UriKind.Absolute, out var endpoint) || endpoint.Scheme != "https" ||
            endpoint.UserInfo.Length != 0 || endpoint.Query.Length != 0 || endpoint.Fragment.Length != 0 ||
            endpoint.AbsolutePath != "/hybrid435/" + schoolId + "/api/sync")
            throw new IOException("نتيجة فحص العنوان العام لا تطابق المدرسة الحالية. لم يُنشر اتصال مختلف.");
        return endpoint;
    }
    private async Task PrepareSchool()
    {
        if (!Installed) throw new IOException("ثبّت ملفات البرنامج أولًا، ثم تابع تهيئة المدرسة.");
        if (ConnectionMode != SetupConnectionMode722.Lan)
        {
            if (ConnectionMode == SetupConnectionMode722.LocalOnly)
            {
                await VerifyNetworkAddress();
                var isNew = NewSchool;
                var entered = SetupInput.Normalize(school.Text);
                school.Text = await Task.Run(() => Provisioning449.PrepareLocalOnly744(installedRoot, isNew, entered));
                Append("هوية المدرسة جاهزة على هذا الكمبيوتر: " + school.Text);
            }
            await OpenClient();
            return;
        }
        await VerifyNetworkAddress();
        if (NewSchool) {
            Append("جارٍ إنشاء هوية المدرسة محليًا أو استكمال هويتها المحفوظة…");
            var requested = SetupInput.Normalize(school.Text);
            var reservation = await Task.Run(() => Provisioning449.EnsureLocalIdentity488(installedRoot, requested));
            school.Text = reservation.SchoolId;
            Append("رمز المدرسة المحفوظ محليًا: " + reservation.SchoolId + ". سيُحتفظ به عند إعادة المحاولة.");
        } else if (SetupInput.Validate(school.Text, true) is { } error) throw new IOException(error);
        var approved = ApplicationApproval481.HasApprovedHost(installedRoot, school.Text);
        await Runtime(approved ? "Prepare" : "PreparePending481");
        if (NewSchool) {
            Provisioning449.WriteSeedAfterPrepare(installedRoot, school.Text);
        }
        Append(approved ? "خدمة المدرسة جاهزة باعتماد الجهاز المحفوظ. أكمل حساب المدير والتسجيل المحلي داخل البرنامج، ثم انسخ بطاقة الاتصال للمستخدمين بعد مزامنة الحسابات." : "حُفظ رمز المدرسة وتهيئتها. افتح برنامج المدرسة لإكمال تصريح الإدارة مرة واحدة؛ تبقى الخدمة متوقفة حتى نجاح الاعتماد.");
        if (NewSchool || !approved) await OpenClient();
    }
    private Task OpenClient()
    {
        if (ConnectionMode == SetupConnectionMode722.Lan && NewSchool && Provisioning449.PublicSchool(installedRoot).Length == 0)
            throw new IOException("هيّئ المدرسة من الخطوة ٢ أولًا حتى يفتح البرنامج برمزها المحلي المحفوظ.");
        ClientLauncher.Start(installedRoot);
        if (ConnectionMode != SetupConnectionMode722.Lan)
        {
            Append(ConnectionMode == SetupConnectionMode722.External
                ? "فُتح برنامج المدرسة. استخدم شاشة الاستضافة الحالية لإدخال الرابط والدعوة وهوية المدرسة الأصلية. لم تُنشأ خدمة محلية أو تصريح جهاز إضافي."
                : "فُتح برنامج المدرسة للعمل محليًا. أكمل تصريح الجهاز المعتاد مرة واحدة ثم الدخول أو الاستعادة. 127.0.0.1 يخص هذا الجهاز ولا يتيح المزامنة مع الأجهزة الأخرى.");
            return Task.CompletedTask;
        }
        Append(NewSchool ? "في البرنامج: أكمل تصريح الجهاز عند طلبه، ثم بيانات المدرسة وحساب المدير، وأنشئ مساحة المدرسة وزامن المستخدمين. يُستخدم الرمز المحلي نفسه وتبدأ الخدمة بعد الاعتماد. انسخ بطاقة اتصال المستخدمين؛ إضافة VPN أو HTTPS لاحقًا لا تغير هوية المدرسة." : "في البرنامج: أكمل تصريح الجهاز عند طلبه، واستخدم حساب المدير ورمز المدرسة القائم، ثم اختبر الخدمة وسجّل المساحة وزامن المستخدمين. احتفظ بنفس الهوية عند الاستعادة أو التحديث.");
        return Task.CompletedTask;
    }
    private Task CopyProfile() => CopyConnection766(false);
    private async Task CopyConnection766(bool loginCode)
    {
        ClientLauncher.Check(installedRoot);
        var selected = school.Text;
        var root = installedRoot;
        var profile = await Task.Run(() => Provisioning449.ExportProfile766(root, selected));
        var code = SchoolLoginCode462.Create(profile, selected);
        var value = loginCode ? code : profile;
        for (int attempt = 0; attempt < 4; attempt++)
        {
            if (selected != school.Text || root != installedRoot) throw new IOException("تغيّرت المدرسة المختارة. أعد النسخ.");
            try
            {
                Clipboard.SetDataObject(value, true, 0, 0);
                Append(loginCode
                    ? "نُسخ رمز دخول المستخدمين SCH1. لا يتضمن كلمة مرور. اختبر اتصال جهاز آخر بعد تشغيل الخدمة ومزامنة الحسابات."
                    : "نُسخ ملف الربط العام. الصقه داخل لوحة الشبكة المحلية ثم تحقّق من الشهادة واختبر الخدمة. النسخ وحده لا يؤكد الاتصال.");
                return;
            }
            catch (System.Runtime.InteropServices.ExternalException)
            {
                if (attempt < 3) await Task.Delay(120 * (attempt + 1));
            }
        }
        using var dialog = new Form { Text = "الحافظة مشغولة. اضغط Ctrl+C لنسخ بيانات الربط المحددة", Width = 610, Height = 300, StartPosition = FormStartPosition.CenterParent };
        using var field = new TextBox { Multiline = true, ReadOnly = true, Dock = DockStyle.Fill, ScrollBars = ScrollBars.Vertical, RightToLeft = RightToLeft.No, Text = value };
        dialog.Controls.Add(field);
        dialog.Shown += (_, _) => { field.Focus(); field.SelectAll(); };
        dialog.ShowDialog(this);
        Append("تعذّر النسخ التلقائي. عُرضت بيانات الاتصال العامة للنسخ اليدوي.");
    }
    private Task CopyLoginCode() => CopyLegacyLoginCode();
    private async Task CheckPublication()
    {
        if (Provisioning449.DirectoryBase.Length == 0) {
            var ready = await Provisioning449.CheckLocalReady488(installedRoot, school.Text, CancellationToken.None);
            Append(ready.Registered && ready.AccountLoginReady
                ? "الخدمة المحلية وهوية المدرسة والحسابات جاهزة. انسخ بطاقة الاتصال؛ لا يوجد دليل مركزي مطلوب. اختبر دخول المستخدم من جهاز آخر."
                : ready.Registered ? "المدرسة مسجلة محليًا؛ أكمل مزامنة الحسابات قبل دخول الأجهزة." : "الخدمة متاحة؛ أكمل تسجيل مساحة المدرسة محليًا من البرنامج.");
            return;
        }
        await Provisioning449.PublishIfReadyAsync(installedRoot, school.Text, CancellationToken.None);
        var path = Path.Combine(installedRoot,"Public","school-directory-status449.json");
        if (File.Exists(path)) Append(File.ReadAllText(path));
        else Append("لا يوجد نشر مملوك لهذا التثبيت. المدرسة القائمة محفوظة؛ تصدير رمز اتصالها الكامل متاح.");
    }
    private Task CopyLegacyLoginCode() => CopyConnection766(true);

    private Task ShowReports()
    {
        var id=SetupInput.Normalize(school.Text);if(!SetupInput.ValidSchool(id)) throw new IOException(SetupInput.CodeHelp);
        foreach(var name in new[]{"setup-readiness.json","phone-acceptance.json"}) {
            var file=Path.Combine(installedRoot,"artifacts","LocalHost435",id,name);
            Append(File.Exists(file)?name+Environment.NewLine+File.ReadAllText(file):name+": لم يُنفذ بعد.");
        }
        Append("وصول الهاتف اختبار شبكة فعلي. الدخول والصلاحيات وACK والتنزيل تسجّل كإقرار يدوي من المختبر، ولا تُعلن ناجحة آليًا.");
        return Task.CompletedTask;
    }
}

