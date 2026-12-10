// Native UI/provider boundary only. The production RestoreIndependent574Async,
// credential verifier and authenticated archive codec are linked unchanged.
// Handoff records verified identity; it never represents a server receipt.
namespace Microsoft.Maui
{
    public record Thickness(int Value);
    public enum FlowDirection{RightToLeft}
    public enum Keyboard{Email}
}
namespace Microsoft.Maui.Controls
{
    public class Entry{public string? Placeholder,Text;public bool IsPassword;public Microsoft.Maui.Keyboard Keyboard;}
    public class Label{public string? Text;}
    public class Button{public string? Text;public event EventHandler? Clicked;public void Click()=>Clicked?.Invoke(this,EventArgs.Empty);}
    public class ScrollView{public object? Content;}
    public class VerticalStackLayout{public Microsoft.Maui.Thickness? Padding;public int Spacing;public List<object> Children=new();}
    public class ContentPage
    {
        public object? Content;public string? Title;public Microsoft.Maui.FlowDirection FlowDirection;
        protected virtual void OnDisappearing(){}public Nav Navigation=new();
    }
    public class Nav
    {
        public List<ContentPage> ModalStack=new();
        public Task PushModalAsync(ContentPage page)
        {
            ModalStack.Add(page);var layout=(VerticalStackLayout)((ScrollView)page.Content!).Content!;
            var fields=layout.Children.OfType<Entry>().ToArray();
            fields[0].Text=Fixture731.Credentials.Username;fields[1].Text=Fixture731.Credentials.Password;fields[2].Text=Fixture731.Credentials.SecurityCode;
            layout.Children.OfType<Button>().First().Click();return Task.CompletedTask;
        }
        public Task PopModalAsync(){ModalStack.Clear();return Task.CompletedTask;}
    }
}
namespace Microsoft.Maui.Storage
{
    public record FileResult(string Path,Func<Stream> Open){public Task<Stream> OpenReadAsync()=>Task.FromResult(Open());}
    public class PickOptions{public string? PickerTitle;}
    public class FilePicker
    {
        public static FilePicker Default=new();public static FileResult? Selected;
        public Task<FileResult?> PickAsync(PickOptions options)=>Task.FromResult(Selected);
    }
    public class FileSystem{public static FileSystem Current=new();public string CacheDirectory=>System.IO.Path.GetTempPath();}
    public class Preferences{public static Preferences Default=new();public void Remove(string key){}}
    public class SecureStorage{public static SecureStorage Default=new();public void Remove(string key){}}
}
namespace SchoolManagement.Mobile
{
    internal static class SchoolStorage
    {
        internal static string AppDataDirectory="synthetic-original-directory",BaseDataDirectory="synthetic-base-directory";
        internal static bool RecoveredWorkspace387=>false;
        internal static void UseOriginalDirectory387()=>throw new Exception("Unexpected workspace switch.");
        internal static void UseRecoveredDirectory387(string path)=>throw new Exception("Unexpected workspace switch.");
    }
    internal static class AutomaticBackupService{internal static void Stop()=>throw new Exception("Unexpected backup-service mutation.");}
    internal static class RecoveryArchive387 { internal sealed record Result(string Path); }
    internal static class LegacyRecovery387
    {
        internal static RecoveryArchive387.Result RestoreFromStream747(Stream file,string spaces,long maximum,bool allowDemo,RecoveryCredentials576.Input credentials576,Action<string,long,long> progress)=>throw new Exception("Unexpected local restore.");
        internal static string PrepareForReconnect574(string path,long maximum)=>throw new Exception("Unexpected local restore.");
    }
    internal static class SchoolDataBinding476{internal static void BindVerifiedArchive693(string path,string school)=>throw new Exception("Unexpected device binding.");}
    internal sealed class Ready731{internal int Generation=>1;internal bool IsCurrent(int value)=>value==1;}
    internal sealed class Web731{internal Task<string> EvaluateJavaScriptAsync(string expression)=>Task.FromResult("true");}
    public sealed partial class MainPage:Microsoft.Maui.Controls.ContentPage
    {
        private readonly Ready731 _documentReadiness313=new();private readonly Web731 _webView=new();
        private string _workspaceEpoch="initial",_schoolWorkspace="",_accountWorkspace495="",_demoRole="",_verifiedOfficialUser="",_verifiedOfficialSchool="",_parentLogin290="",_workspaceRecovery290="";
        private bool _manualRestoreBusy406,_demoWorkspace,_pageReady=true,_schoolWorkspaceReady,_officialCache,_verifiedOfficialManager495;
        private Task? _saveTask;
        private const string WorkspaceFileName="synthetic-workspace",NativeSessionCredentialKey="synthetic-key";
        private const long MaxNativeMappedImportBytes723=512L*1024*1024;
        internal int Handoffs731,LocalWorkspaceWrites731;internal string LastError731="";
        internal RecoveryCredentials576.Verified? Identity731;
        internal async Task RunHosted731(Microsoft.Maui.Storage.FileResult file)
        {
            Microsoft.Maui.Storage.FilePicker.Selected=file;await RestoreIndependent574Async(false);
        }
        internal void ChangeSession731()=>_workspaceEpoch="changed";
        private Task<bool> IsManagementSessionAsync()=>Task.FromResult(false);
        private string NormalizeJavaScriptString(string text)=>text;
        private Task<string> DisplayActionSheetAsync(string title,string cancel,string? destruction,params string[] choices)=>Task.FromResult("على استضافتي عبر الإنترنت");
        private Task<bool> DisplayAlertAsync(string title,string message,string accept,string cancel)=>Task.FromResult(false);
        private sealed class RestoreProgress747:IDisposable{internal void Report(string phase,long done=0,long total=0){}public void Dispose(){}}
        private RestoreProgress747 BeginRestoreProgress747(Func<bool> current)=>new();
        private Task<string> LocalizedActions742(string title,string cancel,string? destructive,params string[] actions)=>DisplayActionSheetAsync(title,cancel,destructive,actions);
        private Task<bool> LocalizedAlert742(string title,string message,string accept,string cancel)=>DisplayAlertAsync(title,message,accept,cancel);
        private Task LocalizedAlert742(string title,string message,string cancel){LastError731=message;return Task.CompletedTask;}
        private void ShowNativeRecovery387(string message){LastError731=message;}
        private Task ShowJsToastAsync(string message){LastError731=message;return Task.CompletedTask;}
        private Task ExportPasswordFreeBackupAsync(string name)=>throw new Exception("Unexpected export.");
        private Task RestorePasswordFreeBackupAsync()=>throw new Exception("Unexpected local restore.");
        private Task FlushDatabaseAsync(){LocalWorkspaceWrites731++;throw new Exception("Unexpected workspace save.");}
        private Task ReturnToLogin326Async()=>throw new Exception("Unexpected workspace remount.");
        private Task RestoreHostedFromApp577Async(BackupSource file,RecoveryCredentials576.Verified identity,RecoveryCredentials576.Input credentials)
        {
            Handoffs731++;Identity731=identity;
            if(credentials!=Fixture731.Credentials)throw new Exception("Original recovery credentials changed.");
            return Task.CompletedTask;
        }
    }
}
