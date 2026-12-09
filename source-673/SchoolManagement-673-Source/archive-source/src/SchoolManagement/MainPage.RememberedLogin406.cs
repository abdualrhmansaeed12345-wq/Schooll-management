using System;
using System.IO;
using System.Text.Json;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.Maui.Storage;

namespace SchoolManagement.Mobile;

public sealed partial class MainPage
{
    private readonly SemaphoreSlim _rememberedLoginGate406 = new(1,1);
    private async Task HandleRememberedLogin406Async(string url)
    {
        var id=GetQueryValue(url,"id");var epoch=_workspaceEpoch;var file=WorkspaceFileName;var view=_webView;
        var document=_documentReadiness313.Generation;
        bool Current()=>view==_webView&&epoch==_workspaceEpoch&&file==WorkspaceFileName&&_documentReadiness313.IsCurrent(document);
        if(id.Length is < 1 or > 100 || GetQueryValue(url,"epoch")!=epoch || _demoWorkspace)return;
        await _rememberedLoginGate406.WaitAsync();
        try
        {
            if(!Current())return;
            var text=await ReadUtf8JavaScriptAsync("(function(){const id="+JsonSerializer.Serialize(id)+",r=window.__schoolRememberRequests406?.[id];if(window.__schoolRememberRequests406)delete window.__schoolRememberRequests406[id];return JSON.stringify(r||null);})()");
            if(string.IsNullOrEmpty(text)||text.Length>16384)throw new InvalidDataException("بيانات تذكر الدخول غير صالحة.");
            using var request=JsonDocument.Parse(text);var r=request.RootElement;
            string action=WorkspacePolicy.Text(r,"action"),username=WorkspacePolicy.Text(r,"username").Trim(),school=WorkspacePolicy.Text(r,"schoolId");
            if(action is not ("read" or "write" or "clear")||username.Length>200||school.Length>200)throw new InvalidDataException("طلب تذكر الدخول غير صالح.");
            var state=await ReadUtf8JavaScriptAsync("(function(){const d=window.db||{},s=d.settings||{},school=String(s.schoolCode||s.syncV6?.schoolId||d.v12?.tenant?.schoolId||''),name="+JsonSerializer.Serialize(username)+",u=(d.users||[]).find(u=>String(u.username||'').trim().toLowerCase()===name.toLowerCase());return JSON.stringify({school,loggedIn:!!window.currentUser,own:!!u&&!!window.currentUser&&String(u.id)===String(window.currentUser.id)&&String(u.username||'')===String(window.currentUser.username||''),allowed:!!u&&u.active!==false&&!u.deletedAt&&!['blocked','disabled','stopped'].includes(String(u.status||'')),userId:String(u?.id||''),stamp:JSON.stringify([u?.passwordVersion||0,u?.passwordHash||u?.hash||'',u?.passwordSalt||u?.salt||'',u?.passwordChangedAt||''])});})()");
            using var stateDocument=JsonDocument.Parse(state);var current=stateDocument.RootElement;
            if(!Current()||WorkspacePolicy.Text(current,"school")!=school)throw new InvalidOperationException("تغيرت المدرسة أثناء تذكر الدخول.");
            var key=RememberedLogin406.Key(SchoolStorage.AppDataDirectory,file,school);
            string userId=WorkspacePolicy.Text(current,"userId"),stamp=WorkspacePolicy.Text(current,"stamp");
            if(action!="clear"&&(stamp.Length>8192||WorkspacePolicy.Text(r,"stamp")!=stamp))throw new InvalidOperationException("تغيرت بيانات الحساب أثناء تذكر الدخول.");
            bool Flag(string name)=>current.TryGetProperty(name,out var node)&&node.ValueKind==JsonValueKind.True;
            string password="";
            if(action=="clear")SecureStorage.Default.Remove(key);
            else if(action=="write")
            {
                password=WorkspacePolicy.Text(r,"password");
                if(!Flag("own")||!Flag("allowed")||username.Length==0||password.Length is < 1 or > 4096)throw new InvalidOperationException("تذكر كلمة المرور يحتاج حسابًا دخل بنجاح.");
                await SecureStorage.Default.SetAsync(key,JsonSerializer.Serialize(new RememberedLoginCredential406(username,userId,school,stamp,password)));
                password="";
            }
            else if(Flag("allowed")&&!Flag("loggedIn")&&username.Length>0)
            {
                var stored=await SecureStorage.Default.GetAsync(key);
                if(!string.IsNullOrEmpty(stored)&&stored.Length<=16384)
                {
                    var saved=JsonSerializer.Deserialize<RememberedLoginCredential406>(stored);
                    if(RememberedLogin406.Matches(saved,username,userId,school,stamp))password=saved!.Password;
                }
            }
            if(Current())await view.EvaluateJavaScriptAsync("window.SchoolLogin?.receiveRemembered406("+JsonSerializer.Serialize(id)+","+JsonSerializer.Serialize(new{ok=true,password})+");");
        }
        catch(Exception)
        {
            if(Current())await view.EvaluateJavaScriptAsync("window.SchoolLogin?.receiveRemembered406("+JsonSerializer.Serialize(id)+",{ok:false,message:'تعذر الوصول إلى بيانات الدخول المحفوظة على الجهاز. يمكنك إدخال كلمة المرور يدويًا.'});");
        }
        finally{_rememberedLoginGate406.Release();}
    }
}
