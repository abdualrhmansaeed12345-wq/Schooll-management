#if DESKTOP_QA && WINDOWS
using System;
using System.IO;
using System.Text.Json;
using System.Threading.Tasks;
namespace SchoolManagement.Mobile;

// Fixture setup only; the following manual UI checks exercise the real backup
// and restore buttons, WebView bridge, file picker and committed SQLite paths.
public sealed partial class MainPage
{
    private async Task PreparePortableBackupUiQa406Async()
    {
        var root=SchoolStorage.BaseDataDirectory;
        var report=Path.Combine(root,"backup-ui-ready406.json");
        try
        {
            if (!Path.GetFileName(root).StartsWith("SchoolDesktopQA406Backup-",StringComparison.Ordinal)) throw new InvalidOperationException("Isolated synthetic workspace required.");
            var fixture=await File.ReadAllTextAsync(Path.Combine(root,"qa-fixture406.json"));
            using (var data=JsonDocument.Parse(fixture)) if (WorkspacePolicy.School(data.RootElement)!="SCH-QABACKUP406") throw new InvalidDataException("Unexpected fixture school.");
            var proof=await File.ReadAllTextAsync(Path.Combine(root,"qa-proof406.txt"));
            await _webView.EvaluateJavaScriptAsync("SchoolAutoSync.pause();db="+fixture+";window.db=db;currentUser=db.users[0];window.currentUser=currentUser;window.__qaProof406='pending';localStorage.setItem('school.v1393.fixed-identity',JSON.stringify({schoolCode:'SCH-QABACKUP406',securityCode:'synthetic-only-406'}));SchoolStudentConsistency.capture(db);SchoolPortalProofStore276.put('PENDING-PAY-QABACKUP406',"+JsonSerializer.Serialize(proof)+").then(()=>window.__qaProof406='ready').catch(e=>window.__qaProof406=String(e.message));true");
            await WaitSetupQaAsync("window.__qaProof406==='ready'");
            await _webView.EvaluateJavaScriptAsync("v139NativeSaveDatabase403(db);true");
            await FlushDatabaseAsync();
            await _webView.EvaluateJavaScriptAsync("document.getElementById('schoolFirstRunSetup')?.remove();document.getElementById('loginView').classList.add('hidden');document.getElementById('shellView').classList.remove('hidden');window.v133ShowBackup();true");
            await File.WriteAllTextAsync(report,JsonSerializer.Serialize(new{ready=true,synthetic=true,nativeAck=true,workspace=WorkspaceFileName}));
        }
        catch(Exception error) { await File.WriteAllTextAsync(report,JsonSerializer.Serialize(new{ready=false,error=error.ToString()})); }
    }
}
#endif
