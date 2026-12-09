using Android.App;
using Android.OS;
using Android.Webkit;
using System.Text.Json;
using SchoolManagement.Mobile;
using WebView=Android.Webkit.WebView;

namespace SchoolFirstSyncTest;

[Activity(Name="com.schoolqa.firstsync721.FirstSyncActivity",MainLauncher=true,Exported=true)]
public sealed class FirstSyncActivity : Activity
{
    private sealed class Reply(TaskCompletionSource<string> completion) : Java.Lang.Object,IValueCallback
    {
        public void OnReceiveValue(Java.Lang.Object? result) => completion.TrySetResult(result?.ToString()??"null");
    }
    private WebView view=null!;
    private string directory="";
    private const string School="SCH-LARGEQA";
    private const long Limit=512L*1024*1024;
    protected override void OnCreate(Bundle? state)
    {
        base.OnCreate(state);
        directory=FilesDir!.AbsolutePath;
        view=new WebView(this);
        view.Settings.JavaScriptEnabled=true;
        SetContentView(view);
        _=VerifyAsync(Intent?.GetBooleanExtra("cold",false)==true);
    }
    private async Task<string> Eval(string expression)
    {
        var done=new TaskCompletionSource<string>();
        using var callback=new Reply(done);
        view.EvaluateJavascript(expression,callback);
        return JsonSerializer.Deserialize<string>(await done.Task.WaitAsync(TimeSpan.FromSeconds(60)))??"";
    }
    private async Task VerifyAsync(bool cold)
    {
        var output=Path.Combine(directory,cold?"cold":"result");
        try
        {
            var sqlite=SchoolSqliteWorkspaceStore.DatabasePath(directory,"school.json");
            if(!cold)
            {
                var scripts=new List<string>();
                foreach(var asset in new[]{"reliable-sync.js","workspace-transfer721.js","fixture.js"})
                {
                    using var read=new StreamReader(Assets!.Open(asset));scripts.Add(read.ReadToEnd());
                }
                view.LoadDataWithBaseURL("https://fixture.invalid/","<meta charset=utf-8><script>"+string.Join("\n",scripts)+"</script>","text/html","UTF-8",null);
                var deadline=DateTime.UtcNow.AddMinutes(12);
                string result;
                do{await Task.Delay(300);result=await Eval("String(window.fixture721||'waiting')");}
                while(result=="waiting"&&DateTime.UtcNow<deadline);
                if(result!="ready")throw new InvalidDataException(result);
                File.WriteAllText(Path.Combine(directory,"progress"),"WebView verified complete paged school");
                using var staged=await WorkspaceChunkReader721.ReadAsync(directory,Limit,
                    at=>Eval("SchoolWorkspaceTransfer721.take('android-test',"+at+")"),()=>!IsFinishing);
                if(staged.Memory.Length<407*1024*1024)throw new InvalidDataException("Incomplete school");
                await Eval("String(SchoolWorkspaceTransfer721.close('android-test'))");
                await Task.Run(()=>{
                    var expected=Convert.ToHexString(SchoolSqliteWorkspaceStore.ComputeDigest720(staged.Memory.Span));
                    SchoolSqliteWorkspaceStore.Save(sqlite,staged.Memory,School,false,"first-sync-721");
                    File.WriteAllText(Path.Combine(directory,"digest"),expected);
                });
            }
            await Task.Run(()=>{
                using var stored=SnapshotFile720.Create(directory,Limit,s=>SchoolSqliteWorkspaceStore.WriteVerified720(sqlite,s,Limit));
                using var doc=JsonDocument.Parse(stored.Memory);var db=doc.RootElement;
                if(db.GetProperty("students").GetArrayLength()!=1300 || db.GetProperty("studentAttachments292").GetArrayLength()!=407 ||
                    !WorkspacePolicy.ManagementAccount495(db,"fixture") || WorkspacePolicy.School(db)!=School ||
                    Convert.ToHexString(SchoolSqliteWorkspaceStore.ComputeDigest720(stored.Memory.Span))!=File.ReadAllText(Path.Combine(directory,"digest")))
                    throw new InvalidDataException("Incorrect restored workspace");
            });
            File.WriteAllText(output,"PASS");
        }
        catch(Exception ex){File.WriteAllText(output,ex.ToString());}
    }
}
