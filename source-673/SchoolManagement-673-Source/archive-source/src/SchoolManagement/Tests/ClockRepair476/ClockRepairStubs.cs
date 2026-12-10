using System.Text.Json;

namespace Microsoft.Maui.Storage
{
    internal static class SecureStorage { internal static MemorySecureStorage Default { get; } = new(); }
    internal sealed class MemorySecureStorage
    {
        internal readonly Dictionary<string,string> Values = new(StringComparer.Ordinal);
        internal readonly List<string> Writes = [];
        internal string? ThrowOnSet, DropOnSet;
        internal Action<string>? AfterGet, AfterSet;
        internal Task<string?> GetAsync(string key) { Values.TryGetValue(key,out var value); AfterGet?.Invoke(key); return Task.FromResult(value); }
        internal Task SetAsync(string key,string value)
        {
            if(ThrowOnSet==key)throw new IOException("Synthetic secure storage failure.");
            Writes.Add(key); if(DropOnSet!=key)Values[key]=value; AfterSet?.Invoke(key); return Task.CompletedTask;
        }
        internal void Reset() { Values.Clear();Writes.Clear();ThrowOnSet=DropOnSet=null;AfterGet=AfterSet=null; }
    }
}
namespace SchoolManagement.Mobile
{
    internal static class WorkspacePolicy
    {
        internal static string Text(JsonElement value,string field) => value.TryGetProperty(field,out var item)&&item.ValueKind==JsonValueKind.String?item.GetString()??"":"";
    }
    internal sealed class FakeWebView476
    {
        internal readonly List<JsonElement> Replies=[];
        internal Task<string> EvaluateJavaScriptAsync(string script)
        {
            const string prefix="window.SchoolLocalGrant417?.receive(",suffix=");'';";
            if(!script.StartsWith(prefix,StringComparison.Ordinal)||!script.EndsWith(suffix,StringComparison.Ordinal))throw new InvalidOperationException("Unexpected native reply.");
            using var value=JsonDocument.Parse("["+script.Substring(prefix.Length,script.Length-prefix.Length-suffix.Length)+"]");
            Replies.Add(value.RootElement[1].Clone());return Task.FromResult("");
        }
    }
    internal sealed class FakeReadiness476
    {
        internal int Generation {get;set;}=1;
        internal bool IsCurrent(int value)=>Generation==value;
    }
    public sealed partial class MainPage
    {
        private string _workspaceEpoch="QA-CLOCK-476";
        private FakeWebView476 _webView=new();
        private string WorkspaceFileName {get;set;}="qa-school.json";
        private readonly FakeReadiness476 _documentReadiness313=new();
        private bool _demoWorkspace;
        internal bool Manager=true, DemoState;
        internal string CurrentSchool="SCH-QALICENSE222";
        internal string RequestText="";
        internal int ScriptReads;
        internal Action<int>? OnScriptRead;
        internal void ChangeEpoch()=>_workspaceEpoch+="changed";
        internal void ChangeDocument()=>_documentReadiness313.Generation++;
        internal void NativeDemo(bool value)=>_demoWorkspace=value;
        internal IReadOnlyList<JsonElement> Replies=>_webView.Replies;
        private static string GetQueryValue(string url,string key)
        {
            foreach(var item in new Uri(url).Query.TrimStart('?').Split('&'))
            {var parts=item.Split('=',2);if(parts[0]==key)return Uri.UnescapeDataString(parts.Length==2?parts[1]:"");}
            return "";
        }
        private Task<string> ReadUtf8JavaScriptAsync(string script)
        {
            var value=script.Contains("__schoolLicenseRequests417",StringComparison.Ordinal)?RequestText:JsonSerializer.Serialize(new{school=CurrentSchool,canInstall=Manager,demo=DemoState});
            OnScriptRead?.Invoke(++ScriptReads);return Task.FromResult(value);
        }
        internal async Task<JsonElement?> Run(object request,string? epoch=null,string id="QA476")
        {
            RequestText=JsonSerializer.Serialize(request);ScriptReads=0;_webView.Replies.Clear();
            await HandleSchoolLicense417Async("schoolapp://school-license417?id="+Uri.EscapeDataString(id)+"&epoch="+Uri.EscapeDataString(epoch??_workspaceEpoch));
            return _webView.Replies.Count==0?null:_webView.Replies[^1];
        }
    }
}
