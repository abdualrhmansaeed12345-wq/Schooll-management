#if DESKTOP_QA && WINDOWS
using System;
using System.IO;
using System.Collections.Generic;
using System.Text.Json;
using System.Threading.Tasks;
namespace SchoolManagement.Mobile;
public sealed partial class MainPage
{
    private bool _printQaStarted635;
    private async Task PrintQa635Async()
    {
        if (_printQaStarted635) return;
        _printQaStarted635 = true;
        await RunPrintQa635Async();
    }

    internal static bool IsSyntheticPrintQa672()
    {
        if (Environment.GetEnvironmentVariable("SCHOOL_PRINT_QA635") != "1") return false;
        var root = SchoolStorage.BaseDataDirectory;
        return Path.GetFileName(root).StartsWith("SchoolDesktopQA-Print635-", StringComparison.Ordinal)
            && File.Exists(Path.Combine(root, "SYNTHETIC635"));
    }

    internal static async Task RunPrintQa635Async()
    {
        var root = SchoolStorage.BaseDataDirectory;
        var report = Path.Combine(root, "print635-result.json");
        try
        {
            if (!Path.GetFileName(root).StartsWith("SchoolDesktopQA-Print635-", StringComparison.Ordinal) ||
                !File.Exists(Path.Combine(root, "SYNTHETIC635"))) throw new InvalidOperationException("Isolated synthetic print QA only.");
            var files = new List<object>();
            foreach (var name in new[] { "credentials", "invoice", "academic", "a5" })
            {
                var html = await File.ReadAllTextAsync(Path.Combine(root, name + ".html"));
                var pdf = await SchoolPdfService.CreateAsync(html, name, () => Task.FromResult(true));
                SchoolPrintLayout.VerifyPdf(pdf);
                var destination = Path.Combine(root, name + ".pdf");
                File.Copy(pdf, destination, true); File.Delete(pdf);
                files.Add(new { name, bytes = new FileInfo(destination).Length });
            }
            var rejected = false;
            try { await SchoolPdfService.CreateAsync("<html><body>Denied</body></html>", "Denied", () => Task.FromResult(false)); }
            catch (OperationCanceledException) { rejected = true; }
            if (!rejected) throw new InvalidOperationException("Expired session was not refused.");
            // A refused request must not lock future printing.
            var repeat = await SchoolPdfService.CreateAsync("<html><meta charset='utf-8'><body dir='rtl'>إعادة اختبار</body></html>", "repeat");
            SchoolPrintLayout.VerifyPdf(repeat); File.Delete(repeat);
            var previewClosed638 = false;
            if (Environment.GetEnvironmentVariable("SCHOOL_PRINT_PREVIEW638") == "1")
            {
                // Runner observes both actual WinUI controls, waits, and invokes
                // Close. A preview that closes by itself must fail the runner.
                await File.WriteAllTextAsync(Path.Combine(root, "preview638-started.txt"), "synthetic");
                var previewHtml = await File.ReadAllTextAsync(Path.Combine(root, "invoice.html"));
                await SchoolPrintService.PrintAsync(previewHtml, "preview638", false, () => Task.FromResult(true));
                previewClosed638 = true;
                var after = await SchoolPdfService.CreateAsync(previewHtml, "after-preview638");
                SchoolPrintLayout.VerifyPdf(after); File.Delete(after);
            }
            await File.WriteAllTextAsync(report, JsonSerializer.Serialize(new { ok = true, synthetic = true, actualWebView2 = true, files, rejectedExpiredSession = rejected, previewClosed638 }));
        }
        catch (Exception e) { await File.WriteAllTextAsync(report, JsonSerializer.Serialize(new { ok = false, synthetic = true, error = e.ToString() })); }
    }
}
#endif
