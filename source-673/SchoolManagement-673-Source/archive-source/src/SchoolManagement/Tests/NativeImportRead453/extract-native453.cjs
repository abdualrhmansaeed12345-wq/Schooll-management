'use strict';
const fs=require('node:fs'),path=require('node:path');
const [source,out]=process.argv.slice(2);if(!source||!out)throw Error('source and output required');
const s=fs.readFileSync(source,'utf8');
function section(begin,end){const a=s.indexOf(begin),b=s.indexOf(end,a+begin.length);if(a<0||b<=a)throw Error('Missing method '+begin);return s.slice(a,b);}
const methods=section('    private async Task SendWorkbookToJavaScriptAsync(', '    private bool _workbookSaveBusy')+
 section('    private async Task ShowJsToastAsync(', '    private static string GetQueryValue(')+
 section('    private async Task ShowWorkbookStatusAsync(', '    private async Task SaveBundledAssetAsync(');
const host=`using System.Text;using System.Text.Json;using SchoolManagement.Mobile;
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
${methods}
}
`;
fs.writeFileSync(out,host);console.log(JSON.stringify({extracted:7,bytes:Buffer.byteLength(host),sourceSha:require('node:crypto').createHash('sha256').update(s).digest('hex')}));
