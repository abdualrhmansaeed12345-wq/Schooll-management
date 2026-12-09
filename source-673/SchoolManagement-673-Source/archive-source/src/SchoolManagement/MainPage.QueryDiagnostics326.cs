#if DESKTOP_QA
using System;
using System.IO;
using System.Text.Json;
using System.Threading.Tasks;
using Microsoft.Maui.Controls;
namespace SchoolManagement.Mobile;
public sealed partial class MainPage
{
    private async Task RecordQuery326ReadDiagnosticAsync(WebView view, string expression, string snapshot, string? raw, string normalized)
    {
        if (!expression.Contains("actor:[u.id", StringComparison.Ordinal)) return;
        try
        {
            // Only scalar shape and authorization flags; never actor/session contents.
            var direct = await view.EvaluateJavaScriptAsync("(function(){try{const x=" + expression + ";return JSON.stringify({type:typeof x,length:typeof x==='string'?x.length:-1,pending:!!window.__schoolNativeSavePending,failed:!!window.__schoolNativeSaveFailed,sequence:window.__schoolNativeSaveSeq||0});}catch(e){return JSON.stringify({errorName:String(e.name||'Error')});}})()").WaitAsync(TimeSpan.FromSeconds(10));
            var frozen = await view.EvaluateJavaScriptAsync("JSON.stringify({type:typeof " + snapshot + ",length:typeof " + snapshot + "==='string'?" + snapshot + ".length:-1})").WaitAsync(TimeSpan.FromSeconds(10));
            var uiThread = Microsoft.Maui.ApplicationModel.MainThread.IsMainThread;
            var handlerType = view.Handler?.PlatformView?.GetType().FullName;
            var basic = await view.EvaluateJavaScriptAsync("String(3336)");
            var simpleIife = await view.EvaluateJavaScriptAsync("(function(){return '3336';})()");
            var jsonFramed = await view.EvaluateJavaScriptAsync("(0,eval)(" + JsonSerializer.Serialize("(function(){return '3336';})()") + ")");
            var onMainThread = await Microsoft.Maui.ApplicationModel.MainThread.InvokeOnMainThreadAsync(() => view.EvaluateJavaScriptAsync("String(3336)"));
            var multiline = await view.EvaluateJavaScriptAsync("(function(){\nreturn '3336';\n})()");
            var regex = await view.EvaluateJavaScriptAsync(@"(function(){const r='admin'.replace(/[\s_-]/g,'');return String(r.length);})()");
            var code64 = Convert.ToBase64String(System.Text.Encoding.UTF8.GetBytes(expression));
            var encoded = await view.EvaluateJavaScriptAsync("(function(){const x=eval(decodeURIComponent(escape(atob('" + code64 + "'))));return JSON.stringify({type:typeof x,length:typeof x==='string'?x.length:-1});})()");
            var numeric = int.TryParse(normalized, out var parsed);
            var item = new { at = DateTimeOffset.UtcNow, rawLength = raw?.Length ?? -1, normalizedLength = normalized.Length, numeric, parsedLength = numeric ? parsed : -1, rawFirstCode = string.IsNullOrEmpty(raw) ? -1 : (int)raw[0], rawLastCode = string.IsNullOrEmpty(raw) ? -1 : (int)raw[^1], directShape = direct, frozenShape = frozen, uiThread, handlerType, mainThreadBasic = onMainThread, basicLength = basic, simpleIifeLength = simpleIife, jsonFramedLength = jsonFramed, multilineLength = multiline, regexLength = regex, encodedShape = encoded };
            await File.AppendAllTextAsync(Path.Combine(SchoolStorage.AppDataDirectory, "native-query326-diagnostic.jsonl"), JsonSerializer.Serialize(item) + Environment.NewLine);
        }
        catch { /* QA diagnostics never alter the production authorization result. */ }
    }
}
#endif
