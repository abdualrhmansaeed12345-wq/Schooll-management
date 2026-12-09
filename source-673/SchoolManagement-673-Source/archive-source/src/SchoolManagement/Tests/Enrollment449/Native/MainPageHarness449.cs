using System.Text.Json;
namespace SchoolManagement.Mobile;
internal static class SchoolStorage { internal static string AppDataDirectory { get; } = Path.Combine(AppContext.BaseDirectory,"SyntheticSchoolState449-"+Guid.NewGuid().ToString("N")); }
internal static class HybridLanDiscovery437 {
 internal static int Calls; internal static IReadOnlyList<Uri> Candidates=Array.Empty<Uri>();
 internal static Task<IReadOnlyList<Uri>> FindAsync(HybridProfile435 p,CancellationToken ct){ct.ThrowIfCancellationRequested();Calls++;return Task.FromResult(Candidates);}
}
internal static class PackagedSchoolConnection435 {
 internal static readonly Dictionary<string,HybridProfile435> Profiles=new();
 internal static HybridProfile435? ForSchool(string id)=>Profiles.GetValueOrDefault(id);
 internal static HybridProfile435 RefreshRoutes(HybridProfile435 p)=>p;
}
internal static class WorkspacePolicy { internal static string Text(JsonElement d,string key)=>d.TryGetProperty(key,out var v)&&v.ValueKind==JsonValueKind.String?v.GetString()??"":""; }
internal sealed class FakeReadiness449 { internal int Generation=1; internal bool IsCurrent(int n)=>n==Generation; }
internal sealed class FakeView449 { internal string Script=""; internal Task<string> EvaluateJavaScriptAsync(string s){Script=s;return Task.FromResult("");} }
public sealed partial class MainPage {
 string _workspaceEpoch="synthetic-epoch"; readonly FakeView449 _webView=new(); readonly FakeReadiness449 _documentReadiness313=new(); readonly bool _demoWorkspace=false;
 string WorkspaceFileName=>"synthetic-school.json"; string Incoming="",State=""; int reads; internal string? ChangedState; internal int Dialogs;
 private static string GetQueryValue(string url,string key){foreach(var part in new Uri(url).Query.TrimStart('?').Split('&')){var pair=part.Split('=',2);if(pair[0]==key)return Uri.UnescapeDataString(pair.Length==2?pair[1]:"");}return "";}
 private Task<string> ReadUtf8JavaScriptAsync(string code){if(code.Contains("__schoolHybridRequests435"))return Task.FromResult(Incoming);reads++;return Task.FromResult(reads>1&&ChangedState!=null?ChangedState:State);}
 private Task<bool> DisplayAlertAsync(string title,string message,string accept,string cancel){Dialogs++;return Task.FromResult(true);}
 internal void ChangeEpoch()=>_workspaceEpoch="changed-epoch";
 internal async Task<JsonElement> Invoke(object request,object state){Incoming=JsonSerializer.Serialize(request);State=JsonSerializer.Serialize(state);reads=0;_webView.Script="";await HandleHybrid435Async("schoolapp://school-hybrid435?id=synthetic-request&epoch=synthetic-epoch");var script=_webView.Script;if(script.Length==0)return JsonSerializer.SerializeToElement(new{noCallback=true});var start=script.IndexOf(',')+1;var end=script.LastIndexOf(");'';",StringComparison.Ordinal);using var result=JsonDocument.Parse(script[start..end]);return result.RootElement.Clone();}
}
