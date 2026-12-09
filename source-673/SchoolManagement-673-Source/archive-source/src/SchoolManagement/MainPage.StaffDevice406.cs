using System;
using System.IO;
using System.Net.Http;
using System.Text;
using System.Text.Json;
using System.Threading;
using System.Threading.Tasks;

namespace SchoolManagement.Mobile;

public sealed partial class MainPage
{
    private readonly SemaphoreSlim _staffDeviceGate406 = new(1,1);
    private async Task HandleStaffDevice406Async(string url)
    {
        var id=GetQueryValue(url,"id");var epoch=_workspaceEpoch;var file=WorkspaceFileName;var view=_webView;var generation=_documentReadiness313.Generation;
        bool Current()=>view==_webView&&epoch==_workspaceEpoch&&file==WorkspaceFileName&&_documentReadiness313.IsCurrent(generation);
        if(id.Length is < 1 or > 100||GetQueryValue(url,"epoch")!=epoch||_demoWorkspace)return;
        if(!await _staffDeviceGate406.WaitAsync(0)){await view.EvaluateJavaScriptAsync("window.SchoolStaffDevice406?.receive("+JsonSerializer.Serialize(id)+",{ok:false,message:'انتظر انتهاء طلب الجهاز الحالي.'});");return;}
        try
        {
            if(!Current())return;
            var text=await ReadUtf8JavaScriptAsync("(function(){const id="+JsonSerializer.Serialize(id)+",r=window.__schoolDeviceRequests406?.[id];if(window.__schoolDeviceRequests406)delete window.__schoolDeviceRequests406[id];if(!r||!window.SchoolStaffDevice406Core?.manager(window.currentUser))return '{}';const device=SchoolStaffDevice406Core.devices(window.db).find(x=>x.id===r.deviceId&&x.active!==false);return JSON.stringify({userId:String(window.currentUser.id),deviceId:device?.id,schoolId:SchoolStaffDevice406Core.school(window.db),endpoint:device?.endpoint,token:r.token||''});})()");
            if(text.Length>16384)throw new InvalidDataException("طلب جهاز غير صالح.");using var request=JsonDocument.Parse(text);var r=request.RootElement;
            var endpoint=WorkspacePolicy.Text(r,"endpoint");var user=WorkspacePolicy.Text(r,"userId");var device=WorkspacePolicy.Text(r,"deviceId");var school=WorkspacePolicy.Text(r,"schoolId");
            if(user.Length==0||device.Length==0||school.Length==0||!Current())throw new InvalidOperationException("تحتاج هذه العملية مدير المدرسة وجهازًا مفعّلًا.");
            using var timeout=new CancellationTokenSource(TimeSpan.FromSeconds(20));
            // No redirects: a device gateway cannot forward the access token elsewhere.
            using var handler=new HttpClientHandler{AllowAutoRedirect=false,UseCookies=false};
            using var client=new HttpClient(handler){Timeout=Timeout.InfiniteTimeSpan};
            var result=await StaffDeviceGateway406.FetchAsync(client,endpoint,WorkspacePolicy.Text(r,"token"),timeout.Token);
            if(!Current())return;
            var same=NormalizeJavaScriptString(await view.EvaluateJavaScriptAsync("String(!!(window.SchoolStaffDevice406Core?.manager(window.currentUser)&&String(window.currentUser.id)==="+JsonSerializer.Serialize(user)+"&&SchoolStaffDevice406Core.school(window.db)==="+JsonSerializer.Serialize(school)+"&&SchoolStaffDevice406Core.devices(window.db).some(x=>x.id==="+JsonSerializer.Serialize(device)+"&&x.active!==false&&x.endpoint==="+JsonSerializer.Serialize(endpoint)+")))"));
            if(same!="true")throw new InvalidOperationException("تغير المستخدم أو إعداد الجهاز أثناء الاتصال؛ أعد الجلب.");
            var encoded=Convert.ToBase64String(Encoding.UTF8.GetBytes(result));await SendChunksAsync("__schoolDeviceResult406",encoded,Current);
            if(Current())await view.EvaluateJavaScriptAsync("(function(){const a=window.__schoolDeviceResult406||[];delete window.__schoolDeviceResult406;const text=new TextDecoder().decode(Uint8Array.from(atob(a.join('')),c=>c.charCodeAt(0)));window.SchoolStaffDevice406?.receive("+JsonSerializer.Serialize(id)+",{ok:true,text});})()");
        }
        catch(Exception error)
        {
            var message=error is InvalidDataException or InvalidOperationException?error.Message:error is OperationCanceledException?"انتهت مهلة بوابة الجهاز؛ تحقق من اتصالها.":"تعذر الاتصال ببوابة الجهاز؛ تحقق من الرابط والشهادة واتصال الشبكة.";
            if(Current())await view.EvaluateJavaScriptAsync("window.SchoolStaffDevice406?.receive("+JsonSerializer.Serialize(id)+","+JsonSerializer.Serialize(new{ok=false,message})+");");
        }
        finally{_staffDeviceGate406.Release();}
    }
}
