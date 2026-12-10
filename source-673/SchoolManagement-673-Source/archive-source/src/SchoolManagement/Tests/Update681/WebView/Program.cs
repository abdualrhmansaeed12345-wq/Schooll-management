using Microsoft.Web.WebView2.WinForms;

class Program
{
    [STAThread]
    static void Main()
    {
        Application.EnableVisualStyles();
        using var form = new Form { Width = 1100, Height = 800 };
        using var view = new WebView2 { Dock = DockStyle.Fill };
        form.Controls.Add(view);
        form.Shown += async (_, _) => {
            try {
                var options = new Microsoft.Web.WebView2.Core.CoreWebView2EnvironmentOptions("--remote-debugging-port=9222");
                var environment = await Microsoft.Web.WebView2.Core.CoreWebView2Environment.CreateAsync(null, Environment.GetEnvironmentVariable("WEBVIEW2_USER_DATA_FOLDER"), options);
                await view.EnsureCoreWebView2Async(environment);
                view.NavigateToString("<html><body><main>Windows attachment test</main></body></html>");
            } catch (Exception ex) {
                File.WriteAllText(Path.Combine(Path.GetTempPath(), "school-681-runner-error.txt"), ex.ToString());
                Environment.Exit(1);
            }
        };
        Application.Run(form);
    }
}
