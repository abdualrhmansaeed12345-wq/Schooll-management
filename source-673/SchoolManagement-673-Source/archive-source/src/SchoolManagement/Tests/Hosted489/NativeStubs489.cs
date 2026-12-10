using System.Net;
using System.Security.Cryptography;
using System.Text.Json;
using System.Text.Json.Nodes;
namespace Microsoft.Maui.Storage {
 internal static class SecureStorage {internal static Store Default {get;}=new();}
 internal sealed class Store {internal Task SetAsync(string key,string value)=>Task.CompletedTask;}
 internal static class Preferences {internal static PreferenceStore Default {get;}=new();}
 internal sealed class PreferenceStore {internal void Set(string key,string value){} internal void Remove(string key){}}
}
namespace SchoolManagement.Mobile {
 internal static class SchoolStorage {internal static string AppDataDirectory {get;set;}="";}
 internal sealed class SchoolDeviceApprovalRequired476:Exception {}
 internal static class SchoolDataBinding476 {internal static readonly HashSet<string> Allowed=[];internal static Action? BeforeApproved;internal static void RequireWorkspaceSchool489(string school){if(!Allowed.Contains(school))throw new SchoolDeviceApprovalRequired476();BeforeApproved?.Invoke();}}
 internal static class SchoolNotificationService {internal static Task ClearAsync()=>Task.CompletedTask;}
 internal static class HybridProfileStore435 {internal static readonly HashSet<string> Paired=[];internal static object? Read(string school)=>Paired.Contains(school)?new object():null;}
 internal sealed class SyncTlsDiagnostics {}
 internal static class SyncHttpTransport {
  internal static int Calls; internal static Func<Uri,JsonElement,Task<HttpResponseMessage>>? Responder;
  internal static async Task<HttpResponseMessage> HealthAsync(Uri endpoint,HttpContent content,SyncTlsDiagnostics diagnostics,CancellationToken cancellation){Calls++;using var json=JsonDocument.Parse(await content.ReadAsStringAsync(cancellation));var request=json.RootElement.Clone();if(Responder is not null)return await Responder(endpoint,request);var action=WorkspacePolicy.Text(request,"action");return Json(action=="health"?new {ok=true,hostedPrimary489Version=1,hostedEndpoint489=endpoint.AbsoluteUri,storageWritable=true,syncAckVersion=317}:new {ok=true,schoolId=WorkspacePolicy.Text(request,"schoolId")});}
  internal static HttpResponseMessage Json(object body)=>new(HttpStatusCode.OK){Content=new StringContent(JsonSerializer.Serialize(body))};
 }
 internal sealed class Readiness489 {internal string Generation="D489";internal bool IsCurrent(string generation)=>generation==Generation;}
 internal sealed class View489 {internal bool Logged;internal JsonObject? Reply;internal Task<string> EvaluateJavaScriptAsync(string js){if(js=="String(!!window.currentUser)")return Task.FromResult(Logged?"true":"false");if(js.StartsWith("window.SchoolHosted489?.receive(")||js.StartsWith("window.SchoolWorkspaceEntry?.receive(")){var comma=js.IndexOf(',');Reply=JsonNode.Parse(js[(comma+1)..^2])!.AsObject();}return Task.FromResult("");}}
 public sealed partial class MainPage {
  private bool _workspaceSwitchBusy,_demoWorkspace,_schoolWorkspaceReady,_pageReady;private readonly SemaphoreSlim _loadLock=new(1,1);
  private string _workspaceEpoch="E489",_schoolWorkspace="",_parentLogin290="null",_verifiedOfficialUser="",_verifiedOfficialSchool="";
  private readonly View489 _webView=new();private readonly Readiness489 _documentReadiness313=new();private const string NativeSessionCredentialKey="test489";private const long MaxNativeDatabaseBytes=16*1024*1024;private Task? _saveTask;
  private string _accountWorkspace495="";
  private bool _verifiedOfficialManager495;
  private string WorkspaceFileName=>_accountWorkspace495.Length>0?WorkspacePolicy.AccountFile495(_schoolWorkspace,_accountWorkspace495):_schoolWorkspace.Length==0?WorkspacePolicy.OfficialFile:WorkspacePolicy.SchoolFile(_schoolWorkspace);
  private string Transfer="";internal int Saves,Approvals,Loads;
  private string GetQueryValue(string url,string key){foreach(var pair in new Uri(url).Query.TrimStart('?').Split('&')){var x=pair.Split('=',2);if(Uri.UnescapeDataString(x[0])==key)return x.Length>1?Uri.UnescapeDataString(x[1]):"";}return "";}
  private static string NormalizeJavaScriptString(string value)=>value;
  private Task<string> ReadUtf8JavaScriptAsync(string expression)=>Task.FromResult(Transfer);
  // Staged downloads are exercised by BootstrapStage724; this hosted fixture must not mount one.
  private Task MountNativeBootstrap724Async(JsonElement value,View489 view,Func<bool> current)
    =>throw new InvalidOperationException("Unexpected staged download in hosted configuration fixture");
  internal Action<string>? AfterWorkspaceRead;
  private byte[]? ReadWorkspaceBytes292(string file){var path=Path.Combine(SchoolStorage.AppDataDirectory,file);var bytes=File.Exists(path)?File.ReadAllBytes(path):null;AfterWorkspaceRead?.Invoke(file);return bytes;}
  private static string WorkspaceHash292(byte[] bytes)=>Convert.ToHexString(SHA256.HashData(bytes));
  private void SaveWorkspaceBytes292(string file,byte[] bytes,string school,bool demo,string sequence){File.WriteAllBytes(Path.Combine(SchoolStorage.AppDataDirectory,file),bytes);Saves++;}
  private Task FlushDatabaseAsync()=>Task.CompletedTask;private Task LoadApplicationHtmlAsync(){Loads++;return Task.CompletedTask;}
  private Task ShowDeviceApproval476Async(SchoolDeviceApprovalRequired476 approval){Approvals++;return Task.CompletedTask;}
  internal async Task<JsonObject?> Hosted(JsonObject request){Transfer=request.ToJsonString();_webView.Reply=null;await HandleHosted489Async("schoolapp://hosted-school489?id=TEST489&epoch="+_workspaceEpoch);return _webView.Reply;}
  internal void ChangeEpoch()=>_workspaceEpoch="CHANGED";
  internal void LogIn()=>_webView.Logged=true;
  internal void Demo()=>_demoWorkspace=true;
 }
}

namespace SchoolManagement.Mobile {
 internal static class VerifiedDocumentWrite461 {internal static void RequireCurrent(Func<bool> current){if(!current())throw new InvalidOperationException("STALE");}internal static async Task WriteAtomicAsync(string path,byte[] bytes,Func<bool> current){RequireCurrent(current);await File.WriteAllBytesAsync(path,bytes);RequireCurrent(current);}}
 internal static class SchoolSqliteWorkspaceStore {internal static string DatabasePath(string directory,string file)=>Path.Combine(directory,file);internal static byte[]? TryRead(string file,long maximum)=>File.Exists(file)?File.ReadAllBytes(file):null;}
 internal static class PortableRestoreIdentity461 {internal static void Validate(JsonElement data,string school){if(WorkspacePolicy.School(data)!=school)throw new InvalidDataException("SCHOOL_IDENTITY");}}
}
