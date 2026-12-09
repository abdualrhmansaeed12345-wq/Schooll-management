using System.Text;using System.Text.Json;using SchoolManagement.Mobile;
internal sealed class NativeImportFakeView453 {
 internal readonly List<string> Scripts=new();internal Action? After;
 internal Task<string> EvaluateJavaScriptAsync(string script){Scripts.Add(script);After?.Invoke();return Task.FromResult("sent");}
}
internal sealed class MainPageExtracted453 {
 private NativeImportFakeView453 _webView=new();
 private static string NormalizeJavaScriptString(string value)=>value.Trim('"');
 internal async Task<object> EmitDelivery453(string guard,string fileGuard){
 await SendWorkbookToJavaScriptAsync("students",new ExcelWorkbookReader.WorkbookPayload{FileName="تجربة.xlsx",Sheets=new(){new(){Name="طلاب",Rows=new(){new(){"طالب",4L}}}}},()=>true,guard);
 var workbook=_webView.Scripts.ToArray();_webView.Scripts.Clear();
 await SendBase64FileToJavaScriptAsync("legacy-document","fixture.pdf",string.Concat(Enumerable.Repeat("QUJD",50001)),()=>true,fileGuard);
 var file=_webView.Scripts.ToArray();_webView.Scripts.Clear();
 await ShowWorkbookStatusAsync("students","delivered","اكتمل",guard);await ShowJsToastAsync("خبر",guard);
 var status=_webView.Scripts.ToArray();_webView.Scripts.Clear();
 await SendChunksAsync("legacyChunks453","small");var legacy=_webView.Scripts.ToArray();
 return new{workbook,file,status,legacy};
 }
 internal async Task CheckNativeSwitch453(){bool current=true;_webView.After=()=>current=false;try{await SendChunksAsync("__v11FileChunks",new string('A',500000),()=>current,"true");throw new Exception("Native context switch was accepted");}catch(InvalidOperationException){if(_webView.Scripts.Count!=1)throw new Exception("Chunks sent after native context switch");}}
    private async Task SendWorkbookToJavaScriptAsync(string kind, ExcelWorkbookReader.WorkbookPayload payload, Func<bool>? current = null, string? contextGuard453 = null)
    {
        var view453 = _webView;
        var json = await Task.Run(() => JsonSerializer.Serialize(payload, new JsonSerializerOptions
        {
            PropertyNamingPolicy = JsonNamingPolicy.CamelCase
        }));
        if (view453 != _webView || current?.Invoke() == false) throw new InvalidOperationException("تغيرت مساحة ملف الاستيراد.");
        var base64 = Convert.ToBase64String(Encoding.UTF8.GetBytes(json));
        await SendChunksAsync("__v11WorkbookChunks", base64, current, contextGuard453);
        var kindLiteral = JsonSerializer.Serialize(kind ?? string.Empty);
        await view453.EvaluateJavaScriptAsync(
            "(function(){try{" +
            "if(!(" + (contextGuard453 ?? "true") + ")){window.__v11WorkbookChunks=[];return;}" +
            "var b=(window.__v11WorkbookChunks||[]).join('');" +
            "var raw=atob(b),a=new Uint8Array(raw.length);for(var i=0;i<raw.length;i++)a[i]=raw.charCodeAt(i);" +
            "var data=JSON.parse(new TextDecoder('utf-8').decode(a));" +
            "window.__v11WorkbookChunks=[];if(" + kindLiteral + "==='grades'&&window.SchoolGradeImport332)window.SchoolGradeImport332.receive(data);else if(" + kindLiteral + "==='students'&&window.SchoolStudentImport)window.SchoolStudentImport.receive(data);else if(window.v133OnNativeWorkbook)window.v133OnNativeWorkbook(" + kindLiteral + ",data);else if(window.v11OnNativeWorkbook)window.v11OnNativeWorkbook(" + kindLiteral + ",data);" +
            "}catch(e){if(window.toast)toast('تعذر استلام Excel: '+e.message);}})();");
    }

    private async Task SendBase64FileToJavaScriptAsync(string kind, string fileName, string base64, Func<bool>? current = null, string? contextGuard453 = null)
    {
        var view453 = _webView;
        await SendChunksAsync("__v11FileChunks", base64, current, contextGuard453);
        var kindLiteral = JsonSerializer.Serialize(kind ?? string.Empty);
        var fileLiteral = JsonSerializer.Serialize(fileName ?? string.Empty);
        await view453.EvaluateJavaScriptAsync(
            "(function(){try{if(!(" + (contextGuard453 ?? "true") + ")){window.__v11FileChunks=[];return;}var b=(window.__v11FileChunks||[]).join('');window.__v11FileChunks=[];" +
            "if(window.v11OnNativeFile)window.v11OnNativeFile(" + kindLiteral + ",{fileName:" + fileLiteral + ",base64:b});" +
            "}catch(e){if(window.toast)toast('تعذر استلام الملف: '+e.message);}})();");
    }

    private async Task SendChunksAsync(string arrayName, string value, Func<bool>? current = null, string? contextGuard453 = null)
    {
        var view=_webView;
        void CheckContext(){if(view!=_webView||current?.Invoke()==false)throw new InvalidOperationException("تغيرت مساحة العمل قبل اكتمال نقل الملف.");}
        async Task Send453(string script)
        {
            CheckContext();
            if (contextGuard453 is null) await view.EvaluateJavaScriptAsync(script);
            else
            {
                var result = await view.EvaluateJavaScriptAsync("(function(){if(!(" + contextGuard453 + "))return 'changed';" + script + "return 'sent';})()");
                if (NormalizeJavaScriptString(result) != "sent") throw new InvalidOperationException("تغير حساب أو سنة الاستيراد؛ لم يُسلّم الملف إلى الحساب الآخر.");
            }
            CheckContext();
        }
        await Send453("window." + arrayName + "=[];");
        var chunkSize = OperatingSystem.IsWindows() ? 192000 : 64000;
        for (var i = 0; i < value.Length; i += chunkSize)
        {
            var part = value.Substring(i, Math.Min(chunkSize, value.Length - i));
            await Send453("window." + arrayName + ".push(" + JsonSerializer.Serialize(part) + ");");
        }
        CheckContext();
    }

    private async Task ShowJsToastAsync(string message, string? contextGuard453 = null)
    {
        try
        {
            await _webView.EvaluateJavaScriptAsync("(function(){if(" + (contextGuard453 ?? "true") + "){if(window.toast)toast(" + JsonSerializer.Serialize(message ?? string.Empty) + ");}})();");
        }
        catch { }
    }

    private async Task ShowWorkbookStatusAsync(string kind, string status, string message, string? contextGuard453 = null)
    {
        try
        {
            await _webView.EvaluateJavaScriptAsync(
                "(function(){if(!(" + (contextGuard453 ?? "true") + "))return;if(" + JsonSerializer.Serialize(kind) + "==='grades'&&window.SchoolGradeImport332)window.SchoolGradeImport332.nativeStatus(" + JsonSerializer.Serialize(status) + "," + JsonSerializer.Serialize(message) + ");else if(" + JsonSerializer.Serialize(kind) + "==='students'&&window.SchoolStudentImport)window.SchoolStudentImport.nativeStatus(" + JsonSerializer.Serialize(status) + "," + JsonSerializer.Serialize(message) + ");else if(window.v134NativeWorkbookStatus)window.v134NativeWorkbookStatus(" +
                JsonSerializer.Serialize(kind ?? string.Empty) + "," +
                JsonSerializer.Serialize(status ?? string.Empty) + "," +
                JsonSerializer.Serialize(message ?? string.Empty) + ");})();");
        }
        catch { }
    }


}
