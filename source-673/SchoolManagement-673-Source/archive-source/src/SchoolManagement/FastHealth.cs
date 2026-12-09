using System;
using System.Net.Http;
using System.Text;
using System.Text.Json;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.Maui.ApplicationModel;
namespace SchoolManagement.Mobile;
public sealed partial class MainPage
{
    private async Task HandleFastHealthAsync(string command)
    {
        var id=GetQueryValue(command,"id");var epoch=GetQueryValue(command,"epoch");
        if(id.Length<1||id.Length>100||epoch!=_workspaceEpoch)return;
        var tls=new SyncTlsDiagnostics();string result;
        try
        {
            if(_demoWorkspace)throw new InvalidOperationException("التجربة لا تتصل بخادم المدرسة.");
            var uri=SyncEndpointPolicy.Parse(GetQueryValue(command,"endpoint"));
            // Shared HTTPS hosting can need more than twenty seconds to wake PHP.
            // Keep the native deadline below the JavaScript 40-second watchdog so
            // the page always receives the precise native result first.
            using var cancel=new CancellationTokenSource(TimeSpan.FromSeconds(35));
            using var content=new StringContent("{\"action\":\"health\"}",Encoding.UTF8,SyncEndpointPolicy.RequestMediaType(uri));
            using var response=await SyncHttpTransport.HealthAsync(uri,content,tls,cancel.Token).WaitAsync(TimeSpan.FromSeconds(35));
            if ((int)response.StatusCode == 404 && SyncEndpointPolicy.Provider(uri) == "supabase") throw new InvalidOperationException("دالة المزامنة غير منشورة على رابط Supabase المحدد؛ لم تُرسل بيانات المدرسة.");
            var text=await SyncResponseBody412.ReadAsync(response.Content,65536,cancel.Token);
            if(text.Length>65536||SyncEndpointPolicy.IsBrowserOnly(text))throw new InvalidOperationException("الرابط يعيد صفحة استضافة وليس استجابة خدمة المزامنة.");
            using var doc=JsonDocument.Parse(text.TrimStart('\uFEFF'));
            if(!response.IsSuccessStatusCode||!doc.RootElement.TryGetProperty("ok",out var ok)||ok.ValueKind!=JsonValueKind.True)throw new InvalidOperationException("خدمة المدرسة غير جاهزة. الرابط محفوظ ولم تُرسل بيانات المدرسة.");
            result=doc.RootElement.GetRawText();
        }
        catch(Exception e) when(e is TaskCanceledException||e is TimeoutException||e is OperationCanceledException)
        {result=JsonSerializer.Serialize(new{ok=false,code="HEALTH_TIMEOUT",message="انتهت مهلة فحص الاتصال. الرابط محفوظ؛ تحقق من الإنترنت والاستضافة ثم أعد الفحص."});}
        catch(HttpRequestException) when(tls.Errors!=System.Net.Security.SslPolicyErrors.None)
        {result=JsonSerializer.Serialize(new{ok=false,code="TLS_CERTIFICATE_REJECTED",message=tls.Describe(),requestedHost=tls.RequestedHost,certificateHost=tls.CertificateHost,nameMismatchOnly=tls.Errors==System.Net.Security.SslPolicyErrors.RemoteCertificateNameMismatch});}
        catch(Exception e)
        {result=JsonSerializer.Serialize(new{ok=false,code="HEALTH_FAILED",message="تعذر فحص الخدمة. "+e.Message});}
        if(epoch!=_workspaceEpoch)return;
        try
        {
            await MainThread.InvokeOnMainThreadAsync(async()=>await _webView.EvaluateJavaScriptAsync("window.SchoolFastHealth?.receive("+JsonSerializer.Serialize(id)+","+result+");")).WaitAsync(TimeSpan.FromSeconds(2));
        }
        catch { /* The JS deadline still completes the request if its page was closed. */ }
    }
}
