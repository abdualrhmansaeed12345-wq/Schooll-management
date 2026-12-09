using System.Security.Cryptography;
using System.Text.Json;
using System.Text.Json.Nodes;

namespace Microsoft.Maui.Storage
{
    internal static class SecureStorage { internal static Store Default { get; } = new(); }
    internal sealed class Store { internal Task SetAsync(string key,string value)=>Task.CompletedTask; }
    internal static class Preferences { internal static PreferenceStore Default { get; } = new(); }
    internal sealed class PreferenceStore
    {
        internal readonly Dictionary<string,string> Values=[];
        internal string Get(string key,string fallback)=>Values.GetValueOrDefault(key,fallback);
        internal void Set(string key,string value)=>Values[key]=value;
        internal void Remove(string key)=>Values.Remove(key);
    }
}
namespace SchoolManagement.Mobile
{
    internal static class SchoolStorage { internal static string AppDataDirectory { get; set; }=""; }
    internal static class SchoolDataBinding476
    {
        internal static readonly HashSet<string> Allowed=[];
        internal static void RequireWorkspaceSchool489(string school)
        { if(!Allowed.Contains(school))throw new InvalidOperationException("Synthetic school admission denied"); }
    }
    internal static class SchoolNotificationService { internal static Task ClearAsync()=>Task.CompletedTask; }
    internal sealed class Readiness723
    {
        internal string Generation="document723";
        internal bool IsCurrent(string generation)=>generation==Generation;
    }
    internal sealed class View723
    {
        internal JsonObject? Reply;internal bool Logged;internal Action? BeforePause;
        internal Task<string> EvaluateJavaScriptAsync(string js)
        {
            if(js=="String(!!window.currentUser)")return Task.FromResult(Logged?"true":"false");
            if(js.StartsWith("window.SchoolWorkspaceEntry?.receive("))Reply=JsonNode.Parse(js[(js.IndexOf(',')+1)..^2])!.AsObject();
            if(js.StartsWith("window.SchoolAutoSync?.pause();"))BeforePause?.Invoke();
            return Task.FromResult("");
        }
    }
    // This suite exercises cached selection. A stream call is always a bug;
    // the real storage, account policy and workspace handler are compiled above.
    internal sealed class UnusedStaging723 : IDisposable
    { internal ReadOnlyMemory<byte> Memory=>throw new InvalidOperationException();public void Dispose(){} }
    internal static class WorkspaceChunkReader721
    {
        internal static Task<UnusedStaging723> ReadAsync(string directory,long maximum,Func<long,Task<string>> read,Func<bool> current)
            =>throw new InvalidOperationException("A cached selection tried to download a database");
    }
    public sealed partial class MainPage
    {
        private bool _workspaceSwitchBusy,_demoWorkspace,_schoolWorkspaceReady,_pageReady,_verifiedOfficialManager495;
        private string _workspaceEpoch="epoch723",_schoolWorkspace="",_accountWorkspace495="",_parentLogin290="null",_verifiedOfficialUser="",_verifiedOfficialSchool="";
        private readonly SemaphoreSlim _loadLock=new(1,1);
        private readonly View723 _webView=new();private readonly Readiness723 _documentReadiness313=new();
        private const string NativeSessionCredentialKey="synthetic-session723";
        private const long MaxNativeDatabaseBytes=512L*1024*1024,MaxNativeMappedImportBytes723=1536L*1024*1024;
        private Task? _saveTask;private string transfer="";
        internal int Saves,Loads,FullReads;internal Action? OnFlush;
        private string WorkspaceFileName=>_accountWorkspace495.Length>0?WorkspacePolicy.AccountFile495(_schoolWorkspace,_accountWorkspace495):
            _schoolWorkspace.Length==0?WorkspacePolicy.OfficialFile:SelectedManagerFile720(_schoolWorkspace) is {Length:>0} manager?manager:WorkspacePolicy.SchoolFile(_schoolWorkspace);
        private static string GetQueryValue(string url,string key)
        { foreach(var pair in new Uri(url).Query.TrimStart('?').Split('&')){var split=pair.Split('=',2);if(Uri.UnescapeDataString(split[0])==key)return split.Length>1?Uri.UnescapeDataString(split[1]):"";}return ""; }
        private static string NormalizeJavaScriptString(string value)=>value;
        private Task<string> ReadUtf8JavaScriptAsync(string expression)=>Task.FromResult(transfer);
        // The isolated cached-selection suite must never enter the separate
        // staged-download mount, which is exercised by BootstrapStage724.
        private Task MountNativeBootstrap724Async(JsonElement value,View723 view,Func<bool> current)
            =>throw new InvalidOperationException("A cached selection tried to mount a staged download");
        private byte[]? ReadWorkspaceBytes292(string file)
        {
            var path=SchoolSqliteWorkspaceStore.DatabasePath(SchoolStorage.AppDataDirectory,file);
            if(SchoolSqliteWorkspaceStore.Exists(path))FullReads++;
            var bytes=SchoolSqliteWorkspaceStore.TryRead(path,MaxNativeDatabaseBytes);
            if(bytes is not null)return bytes;
            var legacy=Path.Combine(SchoolStorage.AppDataDirectory,file);
            return File.Exists(legacy)?File.ReadAllBytes(legacy):null;
        }
        private static string WorkspaceHash292(byte[] bytes)=>Convert.ToHexString(SHA256.HashData(bytes));
        private void SaveWorkspaceMemory721(string file,ReadOnlyMemory<byte> bytes,string school,bool demo,string sequence)
        { Saves++;SchoolSqliteWorkspaceStore.Save(SchoolSqliteWorkspaceStore.DatabasePath(SchoolStorage.AppDataDirectory,file),bytes,school,demo,sequence); }
        private Task FlushDatabaseAsync(){OnFlush?.Invoke();return Task.CompletedTask;}
        private Task LoadApplicationHtmlAsync(){Loads++;return Task.CompletedTask;}
        internal async Task<JsonObject> Read(string school,string user,bool administrative=false)
        { _webView.Reply=null;await HandleSchoolWorkspace489Async("schoolapp://workspace-school-read489?id=T723&schoolId="+school+"&username="+Uri.EscapeDataString(user)+"&administrative="+(administrative?"true":"false"));return _webView.Reply!; }
        internal Task Login(JsonObject value){transfer=value.ToJsonString();return HandleSchoolWorkspace489Async("schoolapp://workspace-school-login489?id=T723");}
        internal void Proof(string school,string user,bool manager=true){_verifiedOfficialSchool=school;_verifiedOfficialUser=user;_verifiedOfficialManager495=manager;}
        internal void InvalidateBeforeFlush()=>_webView.BeforePause=()=>_workspaceEpoch="stale";
        internal string Mounted=>WorkspaceFileName;
        internal bool Busy=>_workspaceSwitchBusy;
    }
}
