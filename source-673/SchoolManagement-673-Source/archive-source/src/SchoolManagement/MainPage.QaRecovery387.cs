#if DESKTOP_QA && ANDROID
using System;
using System.IO;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using System.Threading.Tasks;
using Microsoft.Data.Sqlite;
using Microsoft.Maui.ApplicationModel;
namespace SchoolManagement.Mobile;

// Never compiled into a production delivery. Inputs and storage are confined
// to the existing isolated QA package, containing synthetic fixture data only.
public sealed partial class MainPage
{
    private bool _qaBusy387;
    internal async Task RunRecoveryQa387Async(string test)
    {
        if (!SchoolQaIsolation326.IsAndroidPackage(Android.App.Application.Context.PackageName ?? "") || _qaBusy387) return;
        _qaBusy387 = true;
        var root = SchoolStorage.BaseDataDirectory;
        try
        {
            if (test == "seed")
            {
                await WaitQaReady387();
                var text = await File.ReadAllTextAsync(Path.Combine(root, "qa-fixture387.json"));
                using (var data = JsonDocument.Parse(text))
                    if (data.RootElement.GetProperty("settings").GetProperty("schoolCode").GetString() != "SCH-QANATIVE387A") throw new InvalidDataException("Synthetic fixture required.");
                await _webView.EvaluateJavaScriptAsync("SchoolAutoSync.pause();window.db=" + text + ";currentUser=db.users[0];window.currentUser=currentUser;window.__qa387Done=false;window.__qa387Failed=false;saveDb('synthetic offline QA387');SchoolOfflineData.committed().then(()=>window.__qa387Done=true).catch(()=>window.__qa387Failed=true);true");
                for (var n=0;n<180;n++)
                {
                    if (NormalizeJavaScriptString(await _webView.EvaluateJavaScriptAsync("String(window.__qa387Failed)")) == "true") throw new IOException("Native save failed.");
                    if (NormalizeJavaScriptString(await _webView.EvaluateJavaScriptAsync("String(window.__qa387Done)")) == "true") break;
                    if (n == 179) throw new TimeoutException("No durable native acknowledgement.");
                    await Task.Delay(500);
                }
                VerifyQaRows387(root);
            }
            else if (test == "verify") { await WaitQaReady387(); VerifyQaRows387(SchoolStorage.AppDataDirectory); }
            else if (test == "crash-write")
            {
                VerifyQaRows387(root);
                await Task.Run(async () =>
                {
                    using var db = new SqliteConnection("Data Source="+QaDb387(root)+";Pooling=false"); db.Open();
                    using var tx=db.BeginTransaction(); using var command=db.CreateCommand(); command.Transaction=tx;
                    command.CommandText="CREATE TABLE qa_uncommitted387(id TEXT);INSERT INTO qa_uncommitted387 VALUES('not-committed');"; command.ExecuteNonQuery();
                    await File.WriteAllTextAsync(Path.Combine(root,"qa-crash387.ready"),"synthetic transaction open");
                    await Task.Delay(TimeSpan.FromMinutes(3)); // Harness force-stops only this isolated package.
                });
                throw new TimeoutException("Harness did not stop the isolated writer.");
            }
            else if (test == "verify-crash")
            {
                await WaitQaReady387(); VerifyQaRows387(root);
                using var db=new SqliteConnection("Data Source="+QaDb387(root)+";Pooling=false"); db.Open(); using var command=db.CreateCommand();
                command.CommandText="SELECT COUNT(*) FROM sqlite_master WHERE name='qa_uncommitted387'";
                if(Convert.ToInt64(command.ExecuteScalar())!=0)throw new InvalidDataException("Uncommitted transaction survived.");
            }
            else if (test == "migration-failure")
            {
                await WaitQaReady387(); VerifyQaRows387(root);
                await Task.Run(() =>
                {
                    var before=SchoolSqliteWorkspaceStore.TryRead(QaDb387(root))!;
                    using var db=new SqliteConnection("Data Source="+QaDb387(root)+";Pooling=false");db.Open();using var command=db.CreateCommand();
                    command.CommandText="CREATE TRIGGER qa_abort387 BEFORE INSERT ON workspace_snapshot BEGIN SELECT RAISE(ABORT,'synthetic write failure'); END";command.ExecuteNonQuery();
                    var rejected=false;
                    try{var changed=JsonNode.Parse(before)!.AsObject();changed["qa387Changed"]=true;SchoolSqliteWorkspaceStore.Save(QaDb387(root),Encoding.UTF8.GetBytes(changed.ToJsonString()),"SCH-QANATIVE387A",false,"qa-failure");}
                    catch(SqliteException){rejected=true;}
                    finally{command.CommandText="DROP TRIGGER qa_abort387";command.ExecuteNonQuery();}
                    if(!rejected||!before.AsSpan().SequenceEqual(SchoolSqliteWorkspaceStore.TryRead(QaDb387(root))))throw new InvalidDataException("Failed storage write altered committed data.");
                });
            }
            else if (test == "recovery-export")
            {
                await WaitQaReady387(); VerifyQaRows387(root); ShowNativeRecovery387("فشل تحميل HTML — اختبار اصطناعي387؛ البيانات محفوظة.");
                await Task.Delay(500);
                if (_nativeRecovery387 == null || !_root.Children.Contains(_nativeRecovery387)) throw new InvalidOperationException("Native recovery did not appear.");
                var key=await NativeRecoveryBackup387.KeyAsync();
                var backup=Path.Combine(root,"qa-export387.smrec");
                await Task.Run(()=>RecoveryArchive387.Create(root,Microsoft.Maui.Storage.FileSystem.Current.CacheDirectory,backup,key));
                var restored=await Task.Run(()=>RecoveryArchive387.RestoreSeparate(backup,Path.Combine(root,"RecoverySpaces387"),key));
                VerifyQaRows387(restored.Path); SchoolStorage.UseRecoveredDirectory387(restored.Path);
            }
            else if (test == "retry") { await ReturnToLogin326Async(); await WaitQaReady387(); VerifyQaRows387(SchoolStorage.AppDataDirectory); }
            else if (test == "original") { SchoolStorage.UseOriginalDirectory387(); await ReturnToLogin326Async(); await WaitQaReady387(); VerifyQaRows387(root); }
            else throw new InvalidDataException("Unknown bounded QA case.");
            await File.WriteAllTextAsync(Path.Combine(root,"qa-result387-"+test+".json"),JsonSerializer.Serialize(new{test,ok=true,at=DateTimeOffset.UtcNow,synthetic=true,students=10000,invoices=10000,grades=10000}));
        }
        catch(Exception ex)
        {
            await File.WriteAllTextAsync(Path.Combine(root,"qa-result387-"+test+".json"),JsonSerializer.Serialize(new{test,ok=false,error=ex.GetType().Name,at=DateTimeOffset.UtcNow,synthetic=true}));
        }
        finally{_qaBusy387=false;}
    }
    private async Task WaitQaReady387()
    {
        for(var n=0;n<180;n++){if(_pageReady)return;await Task.Delay(500);}throw new TimeoutException("QA page not ready.");
    }
    private static string QaDb387(string root)=>Path.Combine(root,"school-management-v1393.db3");
    private static void VerifyQaRows387(string root)
    {
        using var json=JsonDocument.Parse(SchoolSqliteWorkspaceStore.TryRead(QaDb387(root))??throw new IOException("No committed workspace."));
        foreach(var name in new[]{"students","invoices","monthlyAssessments"})if(json.RootElement.GetProperty(name).GetArrayLength()!=10000)throw new InvalidDataException("Synthetic row count changed.");
    }
}
#endif
