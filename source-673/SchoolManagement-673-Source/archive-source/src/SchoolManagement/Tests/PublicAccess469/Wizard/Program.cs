using System.Drawing;
using System.Drawing.Imaging;
using System.Text.Json;
using System.Windows.Forms;
using SchoolSetup;

internal static class Program469
{
    [STAThread]
    private static void Main(string[] args)
    {
        if (args.Length != 2) throw new ArgumentException("synthetic-installation report-directory");
        ApplicationConfiguration.Initialize();
        Directory.CreateDirectory(args[1]);
        var checks = new List<string>();
        using var form = new Wizard(new SetupInput("SCH-REPAIRQA", "", "All", "Existing", Path.GetFullPath(args[0])));
        form.StartPosition = FormStartPosition.Manual; form.Location = new Point(-5000, -5000); form.ShowInTaskbar = false;
        form.Show(); Application.DoEvents();
        var tabs = form.Controls.Find("setupTabs", true).OfType<TabControl>().Single();
        if (tabs.TabCount != 5) throw new Exception("Existing five-tab design must remain intact");
        tabs.SelectedIndex = 4;
        foreach (var size in new[] { new Size(1000, 820), new Size(850, 700) })
        {
            form.Size = size; form.PerformLayout(); Application.DoEvents();
            var field = form.Controls.Find("publicSchoolOrigin", true).OfType<TextBox>().Single();
            if (field.RightToLeft != RightToLeft.No || !tabs.SelectedTab!.AutoScroll || !field.Visible) throw new Exception("Public URL field must retain LTR inside RTL scrollable setup");
            var buttons = Descendants(tabs.SelectedTab).OfType<Button>().ToArray();
            if (!buttons.Any(b => b.Text.Contains("Funnel") || b.Text.Contains("نفق عام")) || !buttons.Any(b => b.Text.Contains("تفعيل وفحص"))) throw new Exception("Public route controls missing");
            foreach (var row in Descendants(tabs.SelectedTab).OfType<FlowLayoutPanel>().Where(p => p.FlowDirection == FlowDirection.RightToLeft))
                if (!row.WrapContents) throw new Exception("Action row cannot wrap on smaller screens");
            using var bitmap = new Bitmap(form.Width, form.Height);
            form.DrawToBitmap(bitmap, new Rectangle(Point.Empty, form.Size));
            bitmap.Save(Path.Combine(args[1], $"wizard-public469-{size.Width}x{size.Height}.png"), ImageFormat.Png);
            checks.Add($"native five-tab RTL layout renders at {size.Width}x{size.Height} with public route fields, wrapping and scrolling");
        }
        form.Close();
        File.WriteAllText(Path.Combine(args[1], "WIZARD_UI469.json"), JsonSerializer.Serialize(new { ok = true, checks, actualNativeFormRendered = true, productionInstallationTouched = false, actionsExecuted = false }, new JsonSerializerOptions { WriteIndented = true }));
        Console.WriteLine(JsonSerializer.Serialize(new { ok = true, checks = checks.Count }));
    }
    private static IEnumerable<Control> Descendants(Control parent) { foreach (Control c in parent.Controls) { yield return c; foreach (var d in Descendants(c)) yield return d; } }
}
