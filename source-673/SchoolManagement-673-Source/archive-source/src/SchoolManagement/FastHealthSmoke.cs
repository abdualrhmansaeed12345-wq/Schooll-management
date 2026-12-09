#if DESKTOP_QA && WINDOWS
using System;
using System.Diagnostics;
using System.IO;
using System.Text.Json;
using System.Threading.Tasks;
namespace SchoolManagement.Mobile;
public sealed partial class MainPage
{
    private bool _fastHealthQaStarted;
    private void BeginFastHealthQa()
    {
        if(_fastHealthQaStarted)return;_fastHealthQaStarted=true;_ = RunFastHealthQaAsync();
    }
    private async Task RunFastHealthQaAsync()
    {
        var path=Path.Combine(SchoolStorage.AppDataDirectory,"fast-health-smoke.json");var watch=Stopwatch.StartNew();
        try
        {
            await Task.Delay(1500);
            var endpoint=SyncEndpointPolicy.Parse(Environment.GetEnvironmentVariable("SCHOOL_QA_HTTPS_HEALTH_URL")??"");
            await _webView.EvaluateJavaScriptAsync("window.__qaFastHealth={phase:'waiting'};SchoolFastHealth.check("+JsonSerializer.Serialize(endpoint.AbsoluteUri)+").then(x=>window.__qaFastHealth={phase:'complete',ok:x.ok,status:x.status},e=>window.__qaFastHealth={phase:'complete',ok:false,code:e.code,message:e.message});'started'");
            for(var i=0;i<32;i++)
            {
                await Task.Delay(400);
                var state=NormalizeJavaScriptString(await _webView.EvaluateJavaScriptAsync("JSON.stringify(window.__qaFastHealth||{})").WaitAsync(TimeSpan.FromSeconds(2)));
                if(state.Contains("complete")){await File.WriteAllTextAsync(path,JsonSerializer.Serialize(new{finished=true,milliseconds=watch.ElapsedMilliseconds,result=state,nativeWebView=true,credentialsUsed=false,schoolDataUploaded=false}));return;}
            }
            throw new TimeoutException("Health UI did not settle within its bounded window.");
        }
        catch(Exception e){await File.WriteAllTextAsync(path,JsonSerializer.Serialize(new{finished=false,milliseconds=watch.ElapsedMilliseconds,error=e.Message,credentialsUsed=false,schoolDataUploaded=false}));}
    }
}
#endif
