using Android.App;
using Android.OS;
using Android.Content;
using Android.Content.PM;
using Android.Widget;
using SchoolManagement.Mobile;
using Microsoft.Maui.Storage;

[Activity(Name="school.qa.restore689.TestActivity",MainLauncher=true,Exported=true,LaunchMode=LaunchMode.SingleTop)]
public sealed class TestActivity : Activity
{
    static Task? work;
    protected override void OnCreate(Bundle? state)
    {
        base.OnCreate(state);
        var label=new TextView(this){Text="Synthetic school restore test"};SetContentView(label);
        if(work is {IsCompleted:false})return;
        var folder=FilesDir!.AbsolutePath;
        var url=Intent?.GetStringExtra("url");
        if(!Uri.TryCreate(url,UriKind.Absolute,out var address)||address.Host!="10.0.2.2"||address.Scheme!="https")return;
        System.Environment.SetEnvironmentVariable("TEST_URL",url);
        System.Environment.SetEnvironmentVariable("TEST_INVITE",Intent!.GetStringExtra("invite"));
        FilePicker.File=Path.Combine(folder,"fixture.smedb");
        SchoolStorage.BaseDataDirectory=folder;
        var manager=(ActivityManager)GetSystemService(ActivityService)!;
        var memory=new ActivityManager.MemoryInfo();manager.GetMemoryInfo(memory);
        long budget=SchoolNativeSaveCodec335.SnapshotBudget594(true,System.Environment.Is64BitProcess,manager.MemoryClass,memory.TotalMem,manager.IsLowRamDevice);
        work=Task.Run(async()=>{
            try{
                var archive=FilePicker.File;
                string local;
                try{
                    var restored=LegacyRecovery387.RestoreSeparate(archive,Path.Combine(folder,"local"),budget,false,"SCH-BACKUPAB",credentials576:new("qaadmin","SyntheticOwnerPassword576!","SyntheticOldRecoveryToken576-12345"));
                    var school=LegacyRecovery387.PrepareForReconnect574(restored.Path,budget);
                    var snapshot=SchoolSqliteWorkspaceStore.TryReadForUi447(SchoolSqliteWorkspaceStore.DatabasePath(restored.Path,WorkspacePolicy.OfficialFile),budget);
                    using var data=System.Text.Json.JsonDocument.Parse(snapshot!.JsonBytes);
                    var root=data.RootElement;
                    if(school!="SCH-BACKUPAB" || root.GetProperty("students")[0].GetProperty("id").GetString()!="ST-461" || root.GetProperty("studentDocuments").GetArrayLength()!=new FileInfo(archive).Length/1048576 || root.GetProperty("invoices")[0].GetProperty("paid").GetInt32()!=40)throw new Exception("Local snapshot mismatch");
                    local="verified";
                }catch(InvalidDataException) when(new FileInfo(archive).Length>budget+1048576){local="rejected-device-budget";}
                File.WriteAllText(Path.Combine(folder,"local-result"),local);
                var page=new MainPage();await page.Run();
                File.WriteAllText(Path.Combine(folder,"result"),page.Success?"PASS":"FAIL "+page.LastStage);
            }catch(Exception ex){File.WriteAllText(Path.Combine(folder,"result"),"FAIL "+ex.GetType().Name);}
        });
    }
}
