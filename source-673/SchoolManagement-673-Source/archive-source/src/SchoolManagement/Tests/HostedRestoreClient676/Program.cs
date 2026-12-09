using Microsoft.Maui.Controls;
using Microsoft.Maui.Storage;
using System.Reflection;
using System.Text.Json;
using SchoolManagement.Mobile;

#if !RESTORE_ANDROID_QA
FilePicker.File=args[0];
SchoolStorage.BaseDataDirectory=args[1];
var page=new MainPage();
await page.Run();
Console.WriteLine($"ACTUAL_CLIENT_RECEIPT={page.Success} PEAK_BYTES={System.Diagnostics.Process.GetCurrentProcess().PeakWorkingSet64}");
return page.Success ? 0 : 1;
#endif
namespace Microsoft.Maui
{
    public record Thickness(int Value);
    public enum FlowDirection {RightToLeft}
    public enum Keyboard {Url}
}
namespace Microsoft.Maui.Controls
{
    public class Entry {public string? Placeholder,Text;public bool IsPassword;public Microsoft.Maui.Keyboard Keyboard;}
    public class Label {public string? Text;}
    public class Button {public string? Text;public event EventHandler? Clicked;public void Click()=>Clicked?.Invoke(this,EventArgs.Empty);}
    public class ScrollView {public object? Content;}
    public class VerticalStackLayout {public Microsoft.Maui.Thickness? Padding;public int Spacing;public List<object> Children=new();}
    public class ContentPage
    {
        public object? Content;public string? Title;public Microsoft.Maui.FlowDirection FlowDirection;protected virtual void OnDisappearing(){}
        public Nav Navigation=new();
    }
    public class Nav
    {
        public List<ContentPage> ModalStack=new();
        public Task PushModalAsync(ContentPage page)
        {
            ModalStack.Add(page);
            var layout=(VerticalStackLayout)((ScrollView)page.Content!).Content!;
            var newToken=Environment.GetEnvironmentVariable("TEST_NEW_SCHOOL_TOKEN")??"SyntheticNewRecoveryToken576-1234567890";
            var values=new[]{Environment.GetEnvironmentVariable("TEST_URL")!,Environment.GetEnvironmentVariable("TEST_INVITE")!,"qaadmin","SyntheticOwnerPassword576!","SyntheticOldRecoveryToken576-12345",newToken,newToken};
            int i=0;foreach(var field in layout.Children.OfType<Entry>())field.Text=values[i++];
            layout.Children.OfType<Button>().First().Click();return Task.CompletedTask;
        }
        public Task PopModalAsync(){ModalStack.Clear();return Task.CompletedTask;}
    }
}
namespace Microsoft.Maui.Storage
{
    public record FileResult(string Path){public Task<Stream> OpenReadAsync()=>Task.FromResult<Stream>(System.IO.File.OpenRead(Path));}
    public class PickOptions{public string? PickerTitle;}
    public class FilePicker {public static string File="";public static FilePicker Default=new();public Task<FileResult?> PickAsync(PickOptions options)=>Task.FromResult<FileResult?>(new(File));}
    public class Preferences {public static Preferences Default=new();public string Get(string k,string v)=>"fixture676-native-device";public void Set(string k,string v){}public void Remove(string k){}}
    public class SecureStorage {public static SecureStorage Default=new();private readonly Dictionary<string,string> items=new(); public Task<string?> GetAsync(string k)=>Task.FromResult(items.GetValueOrDefault(k)); public Task SetAsync(string k,string v){items[k]=v;return Task.CompletedTask;} public void Remove(string k)=>items.Remove(k);}
}
namespace SchoolManagement.Mobile
{
    internal static class SchoolStorage{public static string BaseDataDirectory="",AppDataDirectory="mock";public static void UseRecoveredDirectory387(string s){}}
    #if !RESTORE_ANDROID_QA
    internal static class WorkspacePolicy{public static bool ValidSchool(string s)=>s=="SCH-BACKUPAB";}
    #endif
    internal static class AutomaticBackupService{public static void Stop(){}}
    class Ready {public int Generation=>1;public bool IsCurrent(int g)=>g==1;}
    class Web{public Task<string> EvaluateJavaScriptAsync(string js)=>Task.FromResult("mockManagerState");}
    public sealed partial class MainPage:ContentPage
    {
#if RESTORE_ANDROID_QA
        // Match an installed trusted test CA without disabling hostname or certificate verification.
        static partial void ConfigureTestRestoreTrust689(System.Net.Http.SocketsHttpHandler handler)
        {
            if(Android.App.Application.Context.PackageName!="school.qa.restore689")throw new InvalidOperationException();
            var context=Android.App.Application.Context;
            int id=context.Resources!.GetIdentifier("qa_ca","raw",context.PackageName);
            using var source=context.Resources.OpenRawResource(id);
            using var bytes=new MemoryStream();source.CopyTo(bytes);
            var root=System.Security.Cryptography.X509Certificates.X509CertificateLoader.LoadCertificate(bytes.ToArray());
            var policy=new System.Security.Cryptography.X509Certificates.X509ChainPolicy{
                TrustMode=System.Security.Cryptography.X509Certificates.X509ChainTrustMode.CustomRootTrust,
                RevocationMode=System.Security.Cryptography.X509Certificates.X509RevocationMode.NoCheck
            };
            policy.CustomTrustStore.Add(root);
            handler.SslOptions.CertificateChainPolicy=policy;
        }
#endif
        private readonly Ready _documentReadiness313=new();
        private readonly Web _webView=new();
        private readonly string NativeInstallationIdPreferenceKey="",NativeSessionCredentialKey="",WorkspaceFileName="test";
        private string _workspaceEpoch="A",_schoolWorkspace="",_accountWorkspace495="",_demoRole="",_verifiedOfficialUser="",_verifiedOfficialSchool="",_parentLogin290="",_workspaceRecovery290="";
        private bool _independentRestoreBusy574,_manualRestoreBusy406,_demoWorkspace,_pageReady=true,_schoolWorkspaceReady,_officialCache,_verifiedOfficialManager495;
        private Task? _saveTask;
        public bool Success;
        public Task Run()=>RestoreHostedFromApp577Async();
        private Task<bool> IsManagementSessionAsync()=>Task.FromResult(true);
        private string NormalizeJavaScriptString(string input)=>input;
        private Task<string> ReadUtf8JavaScriptAsync(string js)=>Task.FromResult(JsonSerializer.Serialize(new{schoolId="SCH-BACKUPAB",endpoint=Environment.GetEnvironmentVariable("TEST_URL"),username="qaadmin",restored=true}));
        internal string LastStage="";
        private Task ShowJsToastAsync(string s){LastStage=s;Console.WriteLine(s);return Task.CompletedTask;}
        private Task DisplayAlertAsync(string a,string b,string c){LastStage=LastStage+" | "+_restoreProgress689+" | "+a+" "+b;Console.WriteLine(LastStage);return Task.CompletedTask;}
        private Task<bool> DisplayAlertAsync(string a,string b,string c,string d){if(a=="تم استرداد المدرسة على الخادم"){Success=true;return Task.FromResult(false);}return Task.FromResult(true);}
        private Task FlushDatabaseAsync()=>Task.CompletedTask;
        private Task ReturnToLogin326Async()=>Task.CompletedTask;
    }
}
