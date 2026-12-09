using System.Security.Cryptography;
using System.Text.Json;
using System.Text.Json.Nodes;
namespace Microsoft.Maui.Storage {
 internal static class SecureStorage { internal static Store Default {get;}=new(); }
 internal sealed class Store {internal readonly Dictionary<string,string> Values=[];internal Task SetAsync(string key,string value){Values[key]=value;return Task.CompletedTask;}}
 internal static class Preferences {internal static PreferenceStore Default {get;}=new();}
 internal sealed class PreferenceStore {internal readonly Dictionary<string,string> Values=[];internal string Get(string k,string fallback)=>Values.GetValueOrDefault(k,fallback);internal void Set(string k,string v)=>Values[k]=v;internal void Remove(string k)=>Values.Remove(k);}
}
namespace SchoolManagement.Mobile {
 internal static class SchoolStorage {internal static bool RecoveredWorkspace387 => false;internal static string AppDataDirectory {get;set;}="";}
 internal sealed class SchoolDeviceApprovalRequired476(string reason) : InvalidOperationException(reason) { }
 internal static class SchoolDataBinding476 {internal static bool MayAuthenticateHosted588(string school) => false;internal static readonly HashSet<string> Allowed=[];internal static int Calls;internal static void RequireWorkspaceSchool489(string s){Calls++;if(!Allowed.Contains(s))throw new SchoolDeviceApprovalRequired476("SIGNED_ADMISSION_REQUIRED");}}
 internal static class SchoolNotificationService {internal static Task ClearAsync()=>Task.CompletedTask;}
 internal sealed class Readiness489 {internal string Generation="D489";internal bool IsCurrent(string g)=>g==Generation;}
 internal sealed class View489 {
  internal bool Logged;internal JsonObject? Reply;internal Action? BeforePause;
  internal Task<string> EvaluateJavaScriptAsync(string js){
   if(js=="String(!!window.currentUser)")return Task.FromResult(Logged?"true":"false");
   if(js.StartsWith("window.SchoolWorkspaceEntry?.receive(")){var at=js.IndexOf(',');Reply=JsonNode.Parse(js[(at+1)..^2])!.AsObject();}
   if(js.StartsWith("window.SchoolAutoSync?.pause();"))BeforePause?.Invoke();
   return Task.FromResult("");
  }
 }
 public sealed partial class MainPage {
  private bool _workspaceSwitchBusy,_demoWorkspace,_schoolWorkspaceReady,_pageReady;
  private readonly SemaphoreSlim _loadLock=new(1,1);
  private string _workspaceEpoch="E489",_schoolWorkspace="",_parentLogin290="null";
  private string _verifiedOfficialUser="",_verifiedOfficialSchool="";
  private readonly View489 _webView=new();
  private readonly Readiness489 _documentReadiness313=new();
  private const string NativeSessionCredentialKey="synthetic-session";
  private const long MaxNativeDatabaseBytes=16*1024*1024;
  private Task? _saveTask;
  private string _accountWorkspace495="";
  private bool _verifiedOfficialManager495;
  private string WorkspaceFileName=>_accountWorkspace495.Length>0?WorkspacePolicy.AccountFile495(_schoolWorkspace,_accountWorkspace495):_schoolWorkspace.Length==0?WorkspacePolicy.OfficialFile:WorkspacePolicy.SchoolFile(_schoolWorkspace);
  internal string Transfer="";internal int Saves,Loads,Flushes;internal Action? OnFlush;
  private string GetQueryValue(string u,string key){foreach(var pair in new Uri(u).Query.TrimStart('?').Split('&')){var a=pair.Split('=',2);if(Uri.UnescapeDataString(a[0])==key)return a.Length>1?Uri.UnescapeDataString(a[1]):"";}return "";}
  private static string NormalizeJavaScriptString(string s)=>s;
  private Task<string> ReadUtf8JavaScriptAsync(string s)=>Task.FromResult(Transfer);
  // This fixture covers ordinary/cached mounts. BootstrapStage724 owns the real staged download.
  private Task MountNativeBootstrap724Async(JsonElement value,View489 view,Func<bool> current)
    =>throw new InvalidOperationException("Unexpected staged download in ordinary workspace fixture");
  private byte[]? ReadWorkspaceBytes292(string f){var p=Path.Combine(SchoolStorage.AppDataDirectory,f);return File.Exists(p)?File.ReadAllBytes(p):null;}
  private static string WorkspaceHash292(byte[] b)=>Convert.ToHexString(SHA256.HashData(b));
  private void SaveWorkspaceBytes292(string f,byte[] bytes,string school,bool demo,string sequence){File.WriteAllBytes(Path.Combine(SchoolStorage.AppDataDirectory,f),bytes);Saves++;}
  private Task FlushDatabaseAsync(){Flushes++;OnFlush?.Invoke();return Task.CompletedTask;}
  private Task LoadApplicationHtmlAsync(){Loads++;return Task.CompletedTask;}
  internal Task Read(string school,string user="person",bool administrative=false)=>HandleSchoolWorkspace489Async("schoolapp://workspace-school-read489?id=T489&schoolId="+school+"&username="+user+"&administrative="+(administrative?"true":"false"));
  internal Task Login(JsonObject transfer){Transfer=transfer.ToJsonString();return HandleSchoolWorkspace489Async("schoolapp://workspace-school-login489?id=T489");}
  internal JsonObject? Reply=>_webView.Reply;
  internal string Selected=>_schoolWorkspace;
  internal string SelectedAccount=>_accountWorkspace495;
  internal string Mounted=>WorkspaceFileName;
  internal void Proof(string school,string user="person",bool administrative=true){_verifiedOfficialUser=user;_verifiedOfficialSchool=school;_verifiedOfficialManager495=administrative;}
  internal void SetSelected(string school)=>_schoolWorkspace=school;
  internal void LogIn()=>_webView.Logged=true;
  internal void InvalidateBeforeFlush()=>_webView.BeforePause=()=>_workspaceEpoch="STALE";
  internal bool Busy=>_workspaceSwitchBusy;
 }
}
