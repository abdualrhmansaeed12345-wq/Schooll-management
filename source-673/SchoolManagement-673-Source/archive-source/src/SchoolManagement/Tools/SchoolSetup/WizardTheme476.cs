using System.Drawing.Drawing2D;
using System.ComponentModel;

namespace SchoolSetup;

internal static class WizardTheme476
{
    internal static readonly Color Navy = Color.FromArgb(18, 38, 62);
    internal static readonly Color Gold = Color.FromArgb(186, 149, 83);
    internal static readonly Color Muted = Color.FromArgb(83, 101, 123);
    internal static readonly Color Line = Color.FromArgb(218, 226, 236);
    internal static readonly Color Canvas = Color.FromArgb(243, 246, 250);
    internal static int Scale(Control control, int value) => Math.Max(1, (int)Math.Round(value * control.DeviceDpi / 96f * control.Font.SizeInPoints / 11f));

    internal static void Apply(Control parent)
    {
        foreach (Control control in parent.Controls)
        {
            if (control is SetupStepButton477) { }
            else if (control is Button button)
            {
                button.FlatStyle = FlatStyle.Flat; button.FlatAppearance.BorderSize = 1;
                button.FlatAppearance.BorderColor = Color.FromArgb(211, 219, 229);
                button.BackColor = Color.White; button.ForeColor = Navy;
                button.Padding = new Padding(12, 7, 12, 7); button.MinimumSize = new Size(0, 39);
                button.Cursor = Cursors.Hand;
                button.FlatAppearance.MouseOverBackColor = Color.FromArgb(238, 243, 249);
            }
            else if (control is Label label) label.ForeColor = label.Tag as string == "hint" ? Muted : Navy;
            else if (control is TextBox input) { input.BorderStyle = BorderStyle.FixedSingle; input.BackColor = input.ReadOnly ? Color.FromArgb(246, 248, 251) : Color.White; input.ForeColor = Navy; }
            else if (control is ComboBox choice) { choice.FlatStyle = FlatStyle.Flat; choice.BackColor = Color.FromArgb(244, 247, 251); choice.ForeColor = Navy; }
            Apply(control);
        }
    }

    internal static void Primary(Button button)
    {
        button.BackColor = Navy; button.ForeColor = Color.White;
        button.FlatAppearance.BorderColor = Navy; button.Font = new Font(button.Font, FontStyle.Bold);
        button.FlatAppearance.MouseOverBackColor = Color.FromArgb(31, 59, 86);
        button.FlatAppearance.MouseDownBackColor = Color.FromArgb(12, 29, 49);
    }

    internal static void Danger(Button button)
    {
        button.BackColor = Color.FromArgb(255, 246, 246); button.ForeColor = Color.FromArgb(151, 37, 43);
        button.FlatAppearance.BorderColor = Color.FromArgb(229, 185, 188);
        button.FlatAppearance.MouseOverBackColor = Color.FromArgb(255, 235, 236);
    }

    internal static GraphicsPath Round(Rectangle rectangle, int radius)
    {
        var path = new GraphicsPath(); var d = Math.Max(2, radius * 2);
        path.AddArc(rectangle.Left, rectangle.Top, d, d, 180, 90);
        path.AddArc(rectangle.Right - d, rectangle.Top, d, d, 270, 90);
        path.AddArc(rectangle.Right - d, rectangle.Bottom - d, d, d, 0, 90);
        path.AddArc(rectangle.Left, rectangle.Bottom - d, d, d, 90, 90); path.CloseFigure(); return path;
    }
}

// One unmirrored coordinate system for both painting and native child controls.
internal sealed class SetupWorkspace477 : Panel
{
    private readonly TableLayoutPanel content;
    internal SetupWorkspace477(TableLayoutPanel layout) { content = layout; RightToLeft = RightToLeft.No; Controls.Add(content); }
    protected override void OnLayout(LayoutEventArgs e)
    {
        if (content is null) { base.OnLayout(e); return; }
        var inset = WizardTheme476.Scale(this, 22);
        var width = Math.Min(Math.Max(1, ClientSize.Width - inset * 2), Math.Max(1280, WizardTheme476.Scale(this, 1024)));
        content.RowStyles[^1].Height = WizardTheme476.Scale(this, 28);
        content.Bounds = new Rectangle((ClientSize.Width - width) / 2, inset, width, Math.Max(1, ClientSize.Height - inset * 2));
        base.OnLayout(e);
    }
}

internal sealed class SetupHeader476 : Control
{
    internal SetupHeader476()
    {
        Dock = DockStyle.Fill; AutoSize = true; MinimumSize = new Size(0, 92); Margin = new Padding(0, 0, 0, 16); RightToLeft = RightToLeft.No;
        AccessibleName = "نظام إدارة المدارس المتكامل — معالج التثبيت والربط";
        SetStyle(ControlStyles.UserPaint | ControlStyles.AllPaintingInWmPaint | ControlStyles.OptimizedDoubleBuffer | ControlStyles.ResizeRedraw, true);
    }
    public override Size GetPreferredSize(Size proposedSize) => new(proposedSize.Width, WizardTheme476.Scale(this, 92));
    protected override void OnPaint(PaintEventArgs e)
    {
        base.OnPaint(e); if (Width < 10 || Height < 10) return;
        int S(int n) => WizardTheme476.Scale(this, n);
        e.Graphics.SmoothingMode = SmoothingMode.AntiAlias;
        using var shape = WizardTheme476.Round(new Rectangle(0, 0, Width - 1, Height - 1), S(12));
        using var fill = new LinearGradientBrush(ClientRectangle, WizardTheme476.Navy, Color.FromArgb(31, 59, 86), LinearGradientMode.Horizontal);
        e.Graphics.FillPath(fill, shape);
        var icon = new Rectangle(Width - S(82), (Height - S(58)) / 2, S(58), S(58));
        using var pen = new Pen(Color.FromArgb(215, 183, 124), S(2)); using var white = new SolidBrush(Color.FromArgb(237, 243, 249));
        var left = new[] { new Point(icon.Left, icon.Top + S(8)), new Point(icon.Left + S(27), icon.Top + S(13)), new Point(icon.Left + S(27), icon.Bottom - S(6)), new Point(icon.Left, icon.Bottom - S(11)) };
        var right = new[] { new Point(icon.Left + S(31), icon.Top + S(13)), new Point(icon.Right, icon.Top + S(8)), new Point(icon.Right, icon.Bottom - S(11)), new Point(icon.Left + S(31), icon.Bottom - S(6)) };
        e.Graphics.FillPolygon(white, left); e.Graphics.FillPolygon(white, right); e.Graphics.DrawPolygon(pen, left); e.Graphics.DrawPolygon(pen, right);
        using var title = new Font(Font.FontFamily, Font.SizeInPoints * 1.72f, FontStyle.Bold);
        using var subtitle = new Font(Font.FontFamily, Font.SizeInPoints * .95f);
        var flags = TextFormatFlags.Right | TextFormatFlags.RightToLeft | TextFormatFlags.VerticalCenter | TextFormatFlags.EndEllipsis | TextFormatFlags.NoPadding;
        var titleLeft = Width > S(950) ? S(180) : S(22);
        var textWidth = Math.Max(1, Width - titleLeft - S(112));
        TextRenderer.DrawText(e.Graphics, "نظام إدارة المدارس المتكامل", title, new Rectangle(titleLeft, S(13), textWidth, S(36)), Color.White, flags);
        TextRenderer.DrawText(e.Graphics, "إعداد المدرسة والربط الآمن  •  من التثبيت إلى التشغيل", subtitle, new Rectangle(titleLeft, S(51), textWidth, S(26)), Color.FromArgb(218, 229, 241), flags);
        if (Width > S(950))
        {
            var badge = new Rectangle(S(24), (Height - S(36)) / 2, S(140), S(36));
            using var badgePath = WizardTheme476.Round(badge, S(8)); using var badgeFill = new SolidBrush(Color.FromArgb(39, 63, 88));
            e.Graphics.FillPath(badgeFill, badgePath);
            TextRenderer.DrawText(e.Graphics, "معالج الإعداد", subtitle, badge, Color.FromArgb(235, 220, 189), TextFormatFlags.HorizontalCenter | TextFormatFlags.VerticalCenter | TextFormatFlags.RightToLeft);
        }
    }
}

internal sealed class SetupRow477 : FlowLayoutPanel
{
    private bool fitting;
    internal SetupRow477()
    {
        AutoSize = true; AutoSizeMode = AutoSizeMode.GrowAndShrink; RightToLeft = RightToLeft.No;
        FlowDirection = FlowDirection.RightToLeft; WrapContents = true; Margin = new Padding(0, 4, 0, 4);
    }
    protected override void OnLayout(LayoutEventArgs e)
    {
        if (!fitting && ClientSize.Width > 120 && Controls.Count > 0)
        {
            fitting = true;
            try
            {
                int S(int n) => WizardTheme476.Scale(this, n);
                var width = Math.Max(1, ClientSize.Width - Padding.Horizontal);
                if (Controls.Count == 2 && Controls[0] is Label label && Controls[1] is TextBox or ComboBox)
                {
                    var inline = width >= S(620); FlowDirection = inline ? FlowDirection.RightToLeft : FlowDirection.TopDown; WrapContents = false;
                    var labelWidth = inline ? S(150) : width;
                    label.MinimumSize = new Size(labelWidth, 0); label.MaximumSize = new Size(labelWidth, 0); label.Padding = new Padding(0, inline ? S(5) : 0, 0, 0);
                    var fieldInput = Controls[1]; fieldInput.Width = inline ? width - labelWidth - S(12) : width; fieldInput.Margin = new Padding(0, S(2), inline ? S(12) : 0, S(4));
                }
                else if (Controls.Cast<Control>().All(c => c is Button))
                {
                    FlowDirection = FlowDirection.RightToLeft; WrapContents = true;
                    var columns = Math.Min(Controls.Count, width >= S(800) ? 3 : width >= S(440) ? 2 : 1);
                    var gap = S(10); var cell = Math.Min(S(300), Math.Max(S(100), (width - columns * gap) / columns));
                    var height = Controls.Cast<Button>().Max(b => Math.Max(S(48), TextRenderer.MeasureText(b.Text, b.Font, new Size(Math.Max(1, cell - S(26)), S(150)), TextFormatFlags.WordBreak | TextFormatFlags.RightToLeft).Height + S(18)));
                    foreach (Button button in Controls)
                    {
                        button.AutoSize = false; button.MinimumSize = Size.Empty; button.MaximumSize = Size.Empty;
                        button.Size = new Size(cell, height); button.Margin = new Padding(gap / 2, S(4), gap - gap / 2, S(4));
                        button.RightToLeft = RightToLeft.Yes; button.TextAlign = ContentAlignment.MiddleCenter;
                    }
                }
                else if (Controls.Count == 2 && Controls[0] is Button copy && Controls[1] is TextBox input)
                {
                    var stacked = width < S(620); FlowDirection = stacked ? FlowDirection.TopDown : FlowDirection.RightToLeft; WrapContents = false;
                    copy.AutoSize = false; copy.Size = new Size(stacked ? width : S(225), S(48)); copy.Margin = new Padding(0, S(4), 0, S(4));
                    input.Width = stacked ? width : Math.Max(S(180), width - copy.Width - S(12)); input.Margin = new Padding(stacked ? 0 : S(6), S(10), stacked ? 0 : S(6), S(4));
                }
            }
            finally { fitting = false; }
        }
        base.OnLayout(e);
    }
}

internal sealed class SetupPageContent477 : FlowLayoutPanel
{
    private bool fitting;
    internal SetupPageContent477()
    {
        AutoSize = true; AutoSizeMode = AutoSizeMode.GrowAndShrink; Dock = DockStyle.Top; RightToLeft = RightToLeft.No;
        FlowDirection = FlowDirection.TopDown; WrapContents = false; Margin = Padding.Empty;
    }
    protected override void OnLayout(LayoutEventArgs e)
    {
        if (!fitting && ClientSize.Width > 120)
        {
            fitting = true;
            try
            {
                foreach (Control item in Controls)
                {
                    var width = Math.Max(1, ClientSize.Width - item.Margin.Horizontal);
                    item.MaximumSize = new Size(width, 0); item.MinimumSize = new Size(width, 0); item.Width = width;
                }
            }
            finally { fitting = false; }
        }
        base.OnLayout(e);
    }
}

internal sealed class SetupStepHost477 : UserControl
{
    private readonly Panel navigation = new() { RightToLeft = RightToLeft.No, BackColor = WizardTheme476.Canvas };
    private readonly Panel surface = new() { RightToLeft = RightToLeft.No, BackColor = Color.White, Padding = new Padding(1) };
    private readonly Label heading = new() { Text = "خطوات الإعداد", RightToLeft = RightToLeft.Yes, TextAlign = ContentAlignment.MiddleLeft };
    private readonly Label position = new() { RightToLeft = RightToLeft.Yes, TextAlign = ContentAlignment.MiddleLeft, ForeColor = WizardTheme476.Muted, Tag = "hint" };
    private readonly List<Panel> pages = [];
    private readonly List<SetupStepButton477> buttons = [];
    private readonly ToolTip tips = new();
    private int selected = -1;
    private bool layingOut;
    internal int TabCount => pages.Count;
    internal IReadOnlyList<Panel> Pages => pages;
    internal IReadOnlyList<SetupStepButton477> StepButtons => buttons;
    internal event EventHandler? SelectedIndexChanged;
    [DesignerSerializationVisibility(DesignerSerializationVisibility.Hidden)]
    internal int SelectedIndex
    {
        get => selected;
        set
        {
            if (value == selected || value < 0 || value >= pages.Count) return;
            selected = value;
            for (var i = 0; i < pages.Count; i++) { pages[i].Visible = i == selected; buttons[i].Selected = i == selected; }
            position.Text = $"الخطوة {selected + 1} من {pages.Count}";
            pages[selected].BringToFront(); SelectedIndexChanged?.Invoke(this, EventArgs.Empty); PerformLayout();
        }
    }
    internal SetupStepHost477()
    {
        RightToLeft = RightToLeft.No; Margin = Padding.Empty; BackColor = WizardTheme476.Canvas;
        SetStyle(ControlStyles.OptimizedDoubleBuffer | ControlStyles.ResizeRedraw, true);
        Controls.Add(surface); Controls.Add(navigation); navigation.Controls.Add(heading); navigation.Controls.Add(position);
        surface.Paint += (_, e) => { using var line = new Pen(WizardTheme476.Line); e.Graphics.DrawRectangle(line, 0, 0, surface.Width - 1, surface.Height - 1); };
    }
    internal FlowLayoutPanel AddPage(string title, string description)
    {
        var clean = title.Contains('.') ? title[(title.IndexOf('.') + 1)..].Trim() : title;
        var page = new Panel { AutoScroll = true, BackColor = Color.White, RightToLeft = RightToLeft.No, Dock = DockStyle.Fill, Name = "setupPage" + (pages.Count + 1), Visible = false };
        var content = new SetupPageContent477();
        content.Controls.Add(new Label { AutoSize = true, Text = clean, RightToLeft = RightToLeft.Yes, TextAlign = ContentAlignment.MiddleLeft, Font = new Font("Segoe UI", 20, FontStyle.Bold), Margin = new Padding(0, 0, 0, 10) });
        content.Controls.Add(new Label { AutoSize = true, Text = description, RightToLeft = RightToLeft.Yes, TextAlign = ContentAlignment.MiddleLeft, Tag = "hint", Margin = new Padding(0, 0, 0, 18) });
        page.Controls.Add(content); pages.Add(page); surface.Controls.Add(page);
        var index = pages.Count - 1;
        var subtitles = new[] { "المسار وملفات التشغيل", "رمز المدرسة واعتماد الجهاز", "تجهيز دخول المستخدمين", "الخدمة والهاتف والمزامنة", "الاتصال من خارج المدرسة" };
        var button = new SetupStepButton477(index + 1, clean, subtitles[index]) { Name = "setupStep" + (index + 1), TabIndex = index };
        button.Click += (_, _) => SelectedIndex = index;
        button.KeyDown += (_, e) => {
            if (e.KeyCode is Keys.Up or Keys.Down) { var target = Math.Clamp(index + (e.KeyCode == Keys.Up ? -1 : 1), 0, buttons.Count - 1); SelectedIndex = target; buttons[target].Focus(); e.Handled = e.SuppressKeyPress = true; }
        };
        buttons.Add(button); navigation.Controls.Add(button); tips.SetToolTip(button, clean + " — " + subtitles[index]);
        var fittingPage = false;
        void FitPage() {
            if (fittingPage) return;
            fittingPage = true;
            try {
                var width = Math.Max(1, page.ClientSize.Width - page.Padding.Horizontal - SystemInformation.VerticalScrollBarWidth - 2);
                content.MaximumSize = new Size(width, 0); content.MinimumSize = new Size(width, 0); content.Width = width;
                var preferred = content.GetPreferredSize(new Size(width, 0)).Height;
                var bottom = content.Controls.Cast<Control>().Select(c => c.Bottom + c.Margin.Bottom).DefaultIfEmpty(0).Max();
                // Docked auto-sized content does not always contribute its full
                // lower extent to WinForms scrolling after a DPI/width change.
                page.AutoScrollMinSize = new Size(0, Math.Max(content.Height, Math.Max(preferred, bottom)) + page.Padding.Vertical);
            } finally { fittingPage = false; }
        }
        content.SizeChanged += (_, _) => FitPage(); content.Layout += (_, _) => FitPage();
        page.SizeChanged += (_, _) => FitPage(); page.PaddingChanged += (_, _) => FitPage();
        if (selected < 0) SelectedIndex = 0; else position.Text = $"الخطوة {selected + 1} من {pages.Count}";
        PerformLayout(); return content;
    }
    protected override void OnLayout(LayoutEventArgs e)
    {
        if (!layingOut && ClientSize.Width > 100 && ClientSize.Height > 60)
        {
            layingOut = true;
            try
            {
                int S(int n) => WizardTheme476.Scale(this, n);
                var horizontal = Height < S(360); var gap = S(16);
                if (horizontal)
                {
                    var height = S(64); navigation.Bounds = new Rectangle(0, 0, Width, height);
                    surface.Bounds = new Rectangle(0, height + S(10), Width, Math.Max(1, Height - height - S(10)));
                    heading.Visible = position.Visible = false;
                    var cell = buttons.Count == 0 ? Width : (Width - S(6) * (buttons.Count - 1)) / buttons.Count;
                    for (var i = 0; i < buttons.Count; i++) { buttons[i].Horizontal = true; buttons[i].Compact = true; buttons[i].NumbersOnly = Width < S(480); buttons[i].Bounds = new Rectangle(Width - (i + 1) * cell - i * S(6), 0, cell, height); }
                }
                else
                {
                    var width = S(225); navigation.Bounds = new Rectangle(Width - width, 0, width, Height);
                    surface.Bounds = new Rectangle(0, 0, Math.Max(1, Width - width - gap), Height);
                    heading.Visible = position.Visible = true;
                    heading.Bounds = new Rectangle(0, 0, width - S(8), S(30)); position.Bounds = new Rectangle(0, S(30), width - S(8), S(25));
                    var height = buttons.Count == 0 ? S(72) : Math.Min(S(82), Math.Max(S(44), (Height - S(72) - (buttons.Count - 1) * S(8)) / buttons.Count));
                    for (var i = 0; i < buttons.Count; i++) { buttons[i].Horizontal = false; buttons[i].Compact = height < S(68); buttons[i].NumbersOnly = false; buttons[i].Bounds = new Rectangle(0, S(68) + i * (height + S(8)), width, height); }
                }
                foreach (var page in pages) page.Padding = new Padding(S(22), S(20), S(14), S(20));
            }
            finally { layingOut = false; }
        }
        base.OnLayout(e);
    }
    protected override void Dispose(bool disposing) { if (disposing) tips.Dispose(); base.Dispose(disposing); }
}

internal sealed class SetupStepButton477(int number, string title, string subtitle) : Button
{
    private bool selected;
    [DesignerSerializationVisibility(DesignerSerializationVisibility.Hidden)]
    internal bool Selected { get => selected; set { selected = value; Invalidate(); } }
    [DesignerSerializationVisibility(DesignerSerializationVisibility.Hidden)]
    internal bool Compact { get; set; }
    [DesignerSerializationVisibility(DesignerSerializationVisibility.Hidden)]
    internal bool NumbersOnly { get; set; }
    [DesignerSerializationVisibility(DesignerSerializationVisibility.Hidden)]
    internal bool Horizontal { get; set; }
    protected override void OnCreateControl()
    {
        base.OnCreateControl(); RightToLeft = RightToLeft.No; FlatStyle = FlatStyle.Flat; Cursor = Cursors.Hand;
        AccessibleName = $"الخطوة {number}: {title}"; Text = title; UseVisualStyleBackColor = false;
        SetStyle(ControlStyles.UserPaint | ControlStyles.AllPaintingInWmPaint | ControlStyles.OptimizedDoubleBuffer | ControlStyles.ResizeRedraw, true);
    }
    protected override void OnPaint(PaintEventArgs e)
    {
        if (Width < 10 || Height < 10) return;
        int S(int n) => WizardTheme476.Scale(this, n);
        e.Graphics.Clear(Parent?.BackColor ?? WizardTheme476.Canvas);
        var bounds = new Rectangle(1, 1, Width - 3, Height - 3); e.Graphics.SmoothingMode = SmoothingMode.AntiAlias;
        using var shape = WizardTheme476.Round(bounds, S(9));
        using var fill = new SolidBrush(selected ? WizardTheme476.Navy : Color.White); using var line = new Pen(selected ? WizardTheme476.Navy : WizardTheme476.Line);
        e.Graphics.FillPath(fill, shape); e.Graphics.DrawPath(line, shape);
        var circleSize = S(Horizontal && !NumbersOnly ? 22 : 30);
        var circle = new Rectangle(Horizontal || NumbersOnly ? (Width - circleSize) / 2 : Width - circleSize - S(13), Horizontal && !NumbersOnly ? S(5) : (Height - circleSize) / 2, circleSize, circleSize);
        using var circleFill = new SolidBrush(selected ? WizardTheme476.Gold : Color.FromArgb(235, 240, 247)); e.Graphics.FillEllipse(circleFill, circle);
        using var numberFont = new Font(Font.FontFamily, Font.SizeInPoints, FontStyle.Bold);
        TextRenderer.DrawText(e.Graphics, new[] { "١", "٢", "٣", "٤", "٥" }[number - 1], numberFont, circle, selected ? Color.White : WizardTheme476.Muted, TextFormatFlags.HorizontalCenter | TextFormatFlags.VerticalCenter | TextFormatFlags.NoPadding);
        if (!NumbersOnly)
        {
            using var titleFont = new Font(Font.FontFamily, Font.SizeInPoints * (Horizontal ? .88f : 1), FontStyle.Bold);
            var text = Horizontal ? new Rectangle(S(5), S(29), Width - S(10), Height - S(32)) : new Rectangle(S(11), Compact ? S(5) : S(14), Math.Max(1, circle.Left - S(19)), Compact ? Height - S(10) : S(28));
            TextRenderer.DrawText(e.Graphics, title, titleFont, text, selected ? Color.White : WizardTheme476.Navy, (Horizontal ? TextFormatFlags.HorizontalCenter : TextFormatFlags.Right) | TextFormatFlags.RightToLeft | TextFormatFlags.VerticalCenter | TextFormatFlags.WordBreak | TextFormatFlags.EndEllipsis | TextFormatFlags.NoPadding);
            if (!Compact)
            {
                using var small = new Font(Font.FontFamily, Font.SizeInPoints * .78f);
                TextRenderer.DrawText(e.Graphics, subtitle, small, new Rectangle(S(11), S(43), text.Width, S(23)), selected ? Color.FromArgb(218, 229, 241) : WizardTheme476.Muted, TextFormatFlags.Right | TextFormatFlags.RightToLeft | TextFormatFlags.VerticalCenter | TextFormatFlags.EndEllipsis | TextFormatFlags.NoPadding);
            }
        }
        if (selected) { using var accent = new SolidBrush(WizardTheme476.Gold); e.Graphics.FillRectangle(accent, Width - S(4), S(15), S(3), Height - S(30)); }
        if (Focused && ShowFocusCues) ControlPaint.DrawFocusRectangle(e.Graphics, Rectangle.Inflate(bounds, -S(5), -S(5)), selected ? Color.White : WizardTheme476.Navy, selected ? WizardTheme476.Navy : Color.White);
    }
}

internal sealed class SetupFooter477 : Panel
{
    private readonly Button previous, next;
    private readonly Label position;
    internal SetupFooter477(Button previousButton, Label positionLabel, Button nextButton)
    {
        previous = previousButton; next = nextButton; position = positionLabel; RightToLeft = RightToLeft.No;
        AutoSize = true; Controls.Add(previous); Controls.Add(position); Controls.Add(next);
        previous.AutoSize = next.AutoSize = position.AutoSize = false;
        position.TextAlign = ContentAlignment.MiddleCenter; position.RightToLeft = RightToLeft.Yes; position.Padding = Padding.Empty;
    }
    public override Size GetPreferredSize(Size proposedSize) => new(proposedSize.Width, WizardTheme476.Scale(this, 44));
    protected override void OnLayout(LayoutEventArgs e)
    {
        int S(int n) => WizardTheme476.Scale(this, n);
        if (previous is not null) { var width = S(120); previous.Bounds = new Rectangle(0, 0, width, Height); next.Bounds = new Rectangle(Math.Max(0, Width - width), 0, width, Height); position.Bounds = new Rectangle(width + S(8), 0, Math.Max(1, Width - 2 * width - S(16)), Height); }
        base.OnLayout(e);
    }
}

internal sealed class SetupResults477 : Panel
{
    private readonly TextBox log;
    private readonly Label heading = new() { Text = "سجل التنفيذ", RightToLeft = RightToLeft.Yes, TextAlign = ContentAlignment.MiddleLeft };
    private readonly Label summary = new() { RightToLeft = RightToLeft.Yes, TextAlign = ContentAlignment.MiddleLeft, AutoEllipsis = true, Tag = "hint" };
    private readonly Button toggle = new() { Text = "عرض التفاصيل", Name = "toggleSetupLog" };
    private bool expanded, wasBusy;
    internal bool Expanded => expanded;
    internal SetupResults477(TextBox text)
    {
        log = text; AutoSize = true; RightToLeft = RightToLeft.No; BackColor = Color.White;
        Controls.Add(heading); Controls.Add(summary); Controls.Add(log); Controls.Add(toggle);
        log.Dock = DockStyle.None; log.Visible = false; log.RightToLeft = RightToLeft.Yes;
        log.TextChanged += (_, _) => { summary.Text = log.Lines.LastOrDefault(x => !string.IsNullOrWhiteSpace(x)) ?? "اختر الخطوة المطلوبة لبدء الإعداد."; };
        toggle.Click += (_, _) => { expanded = !expanded; RefreshExpansion(); };
        SetStyle(ControlStyles.OptimizedDoubleBuffer | ControlStyles.ResizeRedraw, true);
    }
    internal void SetBusy(bool busy)
    {
        heading.Text = busy ? "جارٍ تنفيذ الخطوة…" : "سجل التنفيذ";
        if (busy && !wasBusy) { expanded = true; RefreshExpansion(); } wasBusy = busy;
    }
    private void RefreshExpansion()
    {
        toggle.Text = expanded ? "إخفاء التفاصيل" : "عرض التفاصيل"; log.Visible = expanded; summary.Visible = !expanded;
        PerformLayout(); Parent?.PerformLayout(); Invalidate();
    }
    public override Size GetPreferredSize(Size proposedSize) => new(proposedSize.Width, WizardTheme476.Scale(this, expanded ? 202 : 66));
    protected override void OnLayout(LayoutEventArgs e)
    {
        if (log is not null)
        {
            int S(int n) => WizardTheme476.Scale(this, n);
            toggle.Bounds = new Rectangle(S(12), S(expanded ? 8 : 13), S(142), S(40));
            heading.Bounds = new Rectangle(S(170), S(8), Math.Max(1, Width - S(186)), S(expanded ? 38 : 22));
            summary.Bounds = new Rectangle(S(170), S(32), Math.Max(1, Width - S(186)), S(26));
            log.Bounds = new Rectangle(S(14), S(54), Math.Max(1, Width - S(28)), Math.Max(1, Height - S(68)));
        }
        base.OnLayout(e);
    }
    protected override void OnPaint(PaintEventArgs e) { base.OnPaint(e); using var line = new Pen(WizardTheme476.Line); e.Graphics.DrawRectangle(line, 0, 0, Width - 1, Height - 1); }
}
