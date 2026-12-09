#if DESKTOP_QA && WINDOWS
using System;
using System.IO;
using System.Diagnostics;
using System.Text.Json;
using System.Threading.Tasks;
namespace SchoolManagement.Mobile;

public sealed partial class MainPage
{
    // Invoked only in the separate QA application with a new temporary profile.
    // Ends that profile's WebView browser to exercise the actual ProcessFailed
    // event, SQLite reload and immutable pending journal, without a live school.
    private async Task RunRendererRecoveryQa407Async()
    {
        var root = SchoolStorage.BaseDataDirectory;
        var report = Path.Combine(root, "renderer407-result.json");
        try
        {
            if (!Path.GetFileName(root).StartsWith("SchoolDesktopQA407Sync-", StringComparison.Ordinal)
                || !File.Exists(Path.Combine(root, "SYNTHETIC407"))) throw new InvalidOperationException("Isolated synthetic workspace required.");
            await _webView.EvaluateJavaScriptAsync("SchoolAutoSync.pause();SchoolOfficeSync.saved=()=>{};currentUser=db.users[0];window.currentUser=currentUser;true");
            await FlushDatabaseAsync();
            var databasePath = SchoolSqliteWorkspaceStore.DatabasePath(root, WorkspaceFileName);
            string PendingOriginals()
            {
                using var saved = JsonDocument.Parse(SchoolSqliteWorkspaceStore.TryRead(databasePath)!);
                if (WorkspacePolicy.School(saved.RootElement) != "SCH-QASYNC") throw new InvalidDataException("Unexpected fixture school.");
                return saved.RootElement.GetProperty("_localSyncAck317").GetProperty("operations").GetRawText();
            }
            var originals = PendingOriginals();
            const string observed = "JSON.stringify({students:db.students.length,grades:db.monthlyAssessments.length,operations:db._localSyncAck317.operations.map(o=>({id:o.operationId,hash:o.payloadHash,status:o.status}))})";
            var before = await ReadUtf8JavaScriptAsync(observed);
            using (var counts = JsonDocument.Parse(before))
                if (counts.RootElement.GetProperty("students").GetInt32() != 1000 || counts.RootElement.GetProperty("operations").GetArrayLength() != 80)
                    throw new InvalidDataException("The complete synthetic fixture was not loaded.");
            var previous = _webView;
            var platform = previous.Handler?.PlatformView as Microsoft.UI.Xaml.Controls.WebView2
                ?? throw new InvalidOperationException("Native WebView2 is unavailable.");
            var core = platform.CoreWebView2;
            var expectedProfile = Path.GetFullPath(Path.Combine(root, "webview"));
            if (!string.Equals(Path.GetFullPath(core.Environment.UserDataFolder), expectedProfile, StringComparison.OrdinalIgnoreCase))
                throw new InvalidOperationException("The renderer is outside the isolated QA profile.");
            await File.WriteAllTextAsync(Path.Combine(root, "renderer407-before.json"), before);
            var timer = Stopwatch.StartNew();
            using (var browser = Process.GetProcessById((int)core.BrowserProcessId)) browser.Kill();
            while ((_webView == previous || !_pageReady) && timer.Elapsed < TimeSpan.FromSeconds(90)) await Task.Delay(100);
            if (_webView == previous || !_pageReady) throw new TimeoutException("Fatal browser failure did not recover the native document.");
            await _webView.EvaluateJavaScriptAsync("SchoolAutoSync.pause();true");
            var after = await ReadUtf8JavaScriptAsync(observed);
            if (before != after || originals != PendingOriginals()) throw new InvalidDataException("The committed fixture or pending original changed during recovery.");
            await File.WriteAllTextAsync(report, JsonSerializer.Serialize(new { ok = true, synthetic = true, actualWebView2ProcessFailure = true, pendingOriginalsUnchanged = true, recoveryMs = timer.ElapsedMilliseconds }));
        }
        catch (Exception error) { await File.WriteAllTextAsync(report, JsonSerializer.Serialize(new { ok = false, error = error.ToString() })); }
    }
}
#endif
