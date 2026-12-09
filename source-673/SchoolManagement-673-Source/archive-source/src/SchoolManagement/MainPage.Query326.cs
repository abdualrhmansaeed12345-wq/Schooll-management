using System;
using System.IO;
using System.Text.Json;
using System.Text.Json.Nodes;
using System.Threading.Tasks;

namespace SchoolManagement.Mobile;
public sealed partial class MainPage
{
    // Transport JSON as ASCII base64 so a host cannot reinterpret record text as JavaScript escapes.
    private static string QueryJsonValue326(string json)
    {
        var encoded=Convert.ToBase64String(System.Text.Encoding.UTF8.GetBytes(json));
        return "JSON.parse(decodeURIComponent(escape(atob('"+encoded+"'))))";
    }

    private async Task HandleQueryPage326Async(string url)
    {
        var id=GetQueryValue(url,"id");if(string.IsNullOrWhiteSpace(id)||id.Length>160)return;
        var epoch=_workspaceEpoch;var file=WorkspaceFileName;var view=_webView;
        var document=_documentReadiness313.Generation;
        bool CurrentDocument()=>epoch==_workspaceEpoch&&file==WorkspaceFileName&&view==_webView&&_documentReadiness313.IsCurrent(document);
        var documentGuard="window.__schoolUiGeneration313==="+JsonSerializer.Serialize(document);
        // Evaluated independently of the public query helper, before and after
        // SQL. Restricted managers keep their existing authorized UI path.
        string SessionScript=@"(function(){const u=window.currentUser,d=window.db||{},s=d.settings||{},t=u?.roleTemplateScope||{},r=String(u?.role||'').replace(/[\s_-]/g,'').toLowerCase();
if(!u||u.active===false||u.deletedAt||s.branchScoped||s.officeScoped||d.v12?.branchScope250||d.v12?.scopedBootstrap)return '';
if(u.branchId&&u.isFullAdmin!==true||u.dataScope&&!['school','all'].includes(u.dataScope)||t.dataScope&&!['school','all'].includes(t.dataScope)||t.branchMode&&t.branchMode!=='all'||t.academicYearMode&&t.academicYearMode!=='all'||t.financialYearMode&&t.financialYearMode!=='all')return '';
if(!(u.isFullAdmin===true||['admin','administrator','systemadmin','systemadministrator','مديرالنظام'].includes(r)))return '';
const schoolId=String(s.schoolCode||d.v12?.tenant?.schoolId||s.syncV6?.schoolId||'');if(!schoolId)return '';
return JSON.stringify({schoolId,actor:[u.id,u.username,u.role,u.active,u.deletedAt,u.isFullAdmin,u.branchId,u.dataScope,u.roleTemplateScope,u.roleTemplatePermissions,u.officePermissions,u.v12Permissions,u.permissionsV1393T],view:[s.academicYearId,s.currentBranchId,s.activeBranchId,s.branchScoped,s.officeScoped,d.v12?.branchScope250,d.v12?.scopedBootstrap],saveSequence:String(window.__schoolNativeSaveSeq||0),saveGeneration:Number(window.__schoolNativeSaveGeneration||0),savePending:!!window.__schoolNativeSavePending,saveFailed:!!window.__schoolNativeSaveFailed});})()";
        // MAUI hosts may return null for a raw multiline expression. Encode the
        // trusted guard as UTF-8/base64, then transport its result the same way.
        // The identical authorization snapshot is still checked before and after SQL.
        var sessionCode64=Convert.ToBase64String(System.Text.Encoding.UTF8.GetBytes(SessionScript));
        var sessionExpression="(()=>{if(!("+documentGuard+"))return '';return (0,eval)(decodeURIComponent(escape(atob('"+sessionCode64+"'))));})()";
        async Task<string> ReadSession335Async()
        {
            // The small, trusted authorization snapshot needs one bridge call.
            // ASCII base64 avoids Android/Windows string escaping differences.
            var raw=await view.EvaluateJavaScriptAsync("btoa(unescape(encodeURIComponent(String("+sessionExpression+"))))").WaitAsync(TimeSpan.FromSeconds(15));
            return System.Text.Encoding.UTF8.GetString(Convert.FromBase64String(NormalizeJavaScriptString(raw)));
        }
        var session="";var replyCode="LOCAL_QUERY_FAILED";
        void SnapshotChanged(string message){replyCode="QUERY_SNAPSHOT_CHANGED";throw new InvalidOperationException(message);}
        async Task ReplyAsync(string result)
        {
            if(!CurrentDocument())return;
            await view.EvaluateJavaScriptAsync("if("+documentGuard+")window.SchoolQuery326?.receive("+QueryJsonValue326(JsonSerializer.Serialize(id))+","+QueryJsonValue326(result)+");").WaitAsync(TimeSpan.FromSeconds(15));
        }
        try
        {
            if(!CurrentDocument())return;
#if ANDROID || WINDOWS
            if(!await IsManagementSessionAsync())throw new InvalidOperationException("لا توجد صلاحية لقراءة سجل المدرسة.");
#else
            throw new InvalidOperationException("خدمة البحث المحلية غير متاحة.");
#endif
            session=await ReadSession335Async();
            if(!CurrentDocument())return;
            if(string.IsNullOrWhiteSpace(session))throw new InvalidOperationException("البحث المحلي الشامل متاح لمدير النظام الكامل بعد حفظ البيانات.");
            var context=JsonNode.Parse(session) as JsonObject ?? throw new InvalidOperationException("تعذر التحقق من نطاق البحث.");
            if(context["savePending"]?.GetValue<bool>()==true||context["saveFailed"]?.GetValue<bool>()==true)SnapshotChanged("جارٍ اعتماد الحفظ المحلي؛ ستُعاد قراءة الصفحة المحفوظة.");
            var request=GetQueryValue(url,"query");
            if(request.Length>16384)throw new InvalidOperationException("طلب البحث أكبر من الحد المسموح.");
            var requestNode=JsonNode.Parse(request) as JsonObject ?? throw new InvalidOperationException("طلب البحث غير صالح.");
            var school=(string?)context["schoolId"];
            if(string.IsNullOrWhiteSpace(school)||(string?)requestNode["schoolId"]!=school)throw new InvalidOperationException("تغيّرت المدرسة أثناء البحث.");
            if(_saveTask!=null)
            {
                try{await _saveTask.WaitAsync(TimeSpan.FromSeconds(45));}
                catch(TimeoutException){SnapshotChanged("لم يكتمل الحفظ المحلي أثناء قراءة الصفحة؛ تبقى البيانات السابقة ظاهرة.");}
            }
            if(!string.IsNullOrEmpty(_nativeSaveError290))throw new InvalidOperationException("أكمل الحفظ المحلي قبل البحث.");
            if(!CurrentDocument())return;
            if(session!=await ReadSession335Async())SnapshotChanged("تغيّرت الجلسة أو البيانات قبل البحث.");
            if(!CurrentDocument())return;
            var path=SchoolSqliteWorkspaceStore.DatabasePath(SchoolStorage.AppDataDirectory,file);
            var result=await Task.Run(()=>SchoolSqliteQuery326.Query(path,request));
            if(!CurrentDocument())return;
            if(!string.IsNullOrEmpty(_nativeSaveError290)||session!=await ReadSession335Async())SnapshotChanged("تغيّرت الجلسة أو البيانات أثناء البحث؛ أعد قراءة الصفحة.");
            if((string?)JsonNode.Parse(result)?["schoolId"]!=school)throw new InvalidOperationException("نتيجة البحث تخص مدرسة أخرى.");
            await ReplyAsync(result);
        }
        catch(Exception error)
        {
            if(!CurrentDocument())return;
            try
            {
                await ReplyAsync(JsonSerializer.Serialize(new{ok=false,code=replyCode,message=error.Message}));
            }
            catch(Exception deliveryError){System.Diagnostics.Debug.WriteLine("Local query reply unavailable: "+deliveryError.GetType().Name);}
        }
    }
}
