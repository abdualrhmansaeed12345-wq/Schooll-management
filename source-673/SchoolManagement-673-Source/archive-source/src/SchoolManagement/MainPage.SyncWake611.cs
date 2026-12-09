using System;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.Maui.ApplicationModel;
namespace SchoolManagement.Mobile;

public sealed partial class MainPage
{
    // A lease is scoped to the packaged document and workspace. No request body,
    // password, security key or pupil data enters the foreground service.
    private CancellationTokenSource? _syncWake611;
    private string _syncLease611="";
    private async Task HandleSyncWake611Async(string url)
    {
        var id=GetQueryValue(url,"id");
        if(string.IsNullOrEmpty(id)||id.Length>80||!System.Text.RegularExpressions.Regex.IsMatch(id,"^[A-Za-z0-9-]+$"))return;
        if(GetQueryValue(url,"mode")=="stop"){if(id==_syncLease611)StopSyncWake611();return;}
        if(GetQueryValue(url,"mode")!="start"||!_pageReady||_demoWorkspace)return;
        var epoch=_workspaceEpoch;var generation=_documentReadiness313.Generation;
        var valid=NormalizeJavaScriptString(await _webView.EvaluateJavaScriptAsync("String(window.SchoolSyncWake611?.owns("+System.Text.Json.JsonSerializer.Serialize(id)+")===true)").WaitAsync(TimeSpan.FromSeconds(3)));
        if(valid!="true"||epoch!=_workspaceEpoch||!_documentReadiness313.IsCurrent(generation))return;
        StopSyncWake611();
        _syncLease611=id;var source=new CancellationTokenSource();_syncWake611=source;
#if ANDROID
        try
        {
            var context=Android.App.Application.Context;
            var intent=new Android.Content.Intent(context,typeof(SchoolSyncForeground611));
            if(Android.OS.Build.VERSION.SdkInt>=Android.OS.BuildVersionCodes.O)context.StartForegroundService(intent);
            else context.StartService(intent);
        }
        catch(Exception error){System.Diagnostics.Trace.WriteLine("Sync service start deferred: "+error.GetType().Name);}
#endif
        _=PulseSyncWake611Async(source,id,epoch,generation);
    }
    private async Task PulseSyncWake611Async(CancellationTokenSource source,string id,string epoch,string generation)
    {
        var token=source.Token;var timer=System.Diagnostics.Stopwatch.StartNew();
        try
        {
            while(!token.IsCancellationRequested&&timer.Elapsed<TimeSpan.FromMinutes(20))
            {
                await Task.Delay(TimeSpan.FromSeconds(5),token);
                if(epoch!=_workspaceEpoch||!_documentReadiness313.IsCurrent(generation))break;
                try{
                    await MainThread.InvokeOnMainThreadAsync(async()=>{
                        if(token.IsCancellationRequested||epoch!=_workspaceEpoch||!_documentReadiness313.IsCurrent(generation))return;
                        await _webView.EvaluateJavaScriptAsync("if(window.SchoolSyncWake611?.owns("+System.Text.Json.JsonSerializer.Serialize(id)+"))document.dispatchEvent(new Event('school-native-sync-pulse611'));'';").WaitAsync(TimeSpan.FromSeconds(4),token);
                    });
                }catch(Exception e)when(e is not OperationCanceledException){System.Diagnostics.Trace.WriteLine("Sync renderer wake deferred: "+e.GetType().Name);}
            }
        }catch(OperationCanceledException){}
        finally{
            if(ReferenceEquals(_syncWake611,source))await MainThread.InvokeOnMainThreadAsync(()=>{if(ReferenceEquals(_syncWake611,source))StopSyncWake611();});
            source.Dispose();
        }
    }
    internal void StopSyncWake611()
    {
        var source=_syncWake611;_syncWake611=null;_syncLease611="";
        try{source?.Cancel();}catch(ObjectDisposedException){}
#if ANDROID
        try{var context=Android.App.Application.Context;context.StopService(new Android.Content.Intent(context,typeof(SchoolSyncForeground611)));}catch(Exception){}
#endif
    }
}
