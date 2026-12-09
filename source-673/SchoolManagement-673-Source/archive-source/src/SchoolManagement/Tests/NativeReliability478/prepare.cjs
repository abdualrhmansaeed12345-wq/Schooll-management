'use strict';
const fs=require('fs'),path=require('path'),crypto=require('crypto');
const root=path.resolve(__dirname,'../..'),area=path.join(root,'artifacts','Upgrade478');
const source=path.join(root,'MainPage.cs'),backup=path.join(area,'BeforeNative','MainPage.cs');
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const original=fs.readFileSync(backup),old=original.toString('utf8');
const originalHash='a6b2c067191fba851d76c09efda238c10f672673bbe7fc4d0d34aaa4b9487e8b';
if(sha(original)!==originalHash)throw Error('Original477 backup differs; preserve and investigate');
let candidate=old;
function once(from,to){if(candidate.split(from).length!==2)throw Error('Patch anchor is not unique: '+from.slice(0,100));candidate=candidate.replace(from,to);}
const nl=old.includes('\r\n')?'\r\n':'\n';
function lines(s){return s.replace(/\n/g,nl);}
once(lines('        if (string.IsNullOrWhiteSpace(requestId)) return;\n        var syncWorkspaceEpoch305 = _workspaceEpoch;'),lines(`        if (string.IsNullOrWhiteSpace(requestId)) return;
        // Bound preparation and the actual transport together, below the page's
        // 100-second watchdog. Cancellation must reach HTTP itself, not merely
        // abandon an awaiting task while a write is still in flight.
        var nativeClock478 = System.Diagnostics.Stopwatch.StartNew();
        using var nativeDeadline478 = new CancellationTokenSource(TimeSpan.FromSeconds(85));
        var transportStarted478 = false;
        var responseRead478 = false;
        var syncWorkspaceEpoch305 = _workspaceEpoch;`));
once(lines('            await syncView403.EvaluateJavaScriptAsync("if(" + inPage403 + "){" + script + "}\'\';");'),lines(`            var remaining478 = TimeSpan.FromSeconds(100) - nativeClock478.Elapsed;
            if (remaining478 <= TimeSpan.Zero) throw new TimeoutException("The native reply budget expired.");
            var replyBudget478 = remaining478 < TimeSpan.FromSeconds(15) ? remaining478 : TimeSpan.FromSeconds(15);
            // This wall-clock check is an extra guard for a queued script. The
            // monotonic C# budget and the page's pending/document guards remain
            // authoritative if the operating-system clock changes.
            var replyExpires478 = DateTimeOffset.UtcNow.Add(replyBudget478).ToUnixTimeMilliseconds();
            await syncView403.EvaluateJavaScriptAsync("if(" + inPage403 + "&&Date.now()<=" + replyExpires478.ToString(System.Globalization.CultureInfo.InvariantCulture) + "){" + script + "}'';").WaitAsync(replyBudget478);`));
once('                "(" + inPage403 + ")?String((((window.__v131SyncPending||{})[" + key + "]||{}).endpoint)||\'\'):\'\'"));','                "(" + inPage403 + ")?String((((window.__v131SyncPending||{})[" + key + "]||{}).endpoint)||\'\'):\'\'").WaitAsync(TimeSpan.FromSeconds(15), nativeDeadline478.Token));');
once('                "(" + inPage403 + ")?String((((window.__v131SyncPending||{})[" + key + "]||{}).bodyB64)||\'\'):\'\'", currentDocument: Current403);','                "(" + inPage403 + ")?String((((window.__v131SyncPending||{})[" + key + "]||{}).bodyB64)||\'\'):\'\'", currentDocument: Current403, cancellationToken: nativeDeadline478.Token);');
once(lines('                return (Body: decoded, Action: action, SchoolId: WorkspacePolicy.Text(parsed.RootElement, "schoolId").Trim().ToUpperInvariant());\n            });\n            if (!Current403()) return;'),lines(`                return (Body: decoded, Action: action, SchoolId: WorkspacePolicy.Text(parsed.RootElement, "schoolId").Trim().ToUpperInvariant());
            }, nativeDeadline478.Token).WaitAsync(nativeDeadline478.Token);
            nativeDeadline478.Token.ThrowIfCancellationRequested();
            if (!Current403()) return;`));
once('            using var requestDeadline306 = new CancellationTokenSource(TimeSpan.FromSeconds(action306 == "account_route" ? 10 : authentication306 ? 18 : action306 == "ping" ? 8 : 85));',lines(`            using var requestDeadline306 = CancellationTokenSource.CreateLinkedTokenSource(nativeDeadline478.Token);
            requestDeadline306.CancelAfter(TimeSpan.FromSeconds(action306 == "account_route" ? 10 : authentication306 ? 18 : action306 == "ping" ? 8 : 85));`));
once(lines('                if (!Current403()) throw new OperationCanceledException("The originating synchronization document changed.");\n                TraceNativeSync(requestId,"http-start");'),lines(`                if (!Current403()) throw new OperationCanceledException("The originating synchronization document changed.");
                requestDeadline306.Token.ThrowIfCancellationRequested();
                TraceNativeSync(requestId,"http-start");
                transportStarted478 = true;`));
once('            var result = await PostAsync(plain);',lines(`            var result = await PostAsync(plain);
            responseRead478 = true;`));
once('        catch (TaskCanceledException)',lines(`        catch (TimeoutException error478)
        {
            _loginProof.CancelPending(loginProofPending448);
            TraceNativeSync(requestId, responseRead478 ? "reply-timeout" : "request-read-timeout");
            var failure478 = "__SCHOOL_SERVER_ERROR__" + JsonSerializer.Serialize(new {
                ok = false,
                code = responseRead478 ? "NATIVE_RESPONSE_DELIVERY_TIMEOUT" : transportStarted478 ? (authentication306 ? "AUTH_TIMEOUT" : "NETWORK_TIMEOUT") : "NATIVE_REQUEST_READ_TIMEOUT",
                requestStarted = transportStarted478,
                responseReceived = responseRead478,
                message = responseRead478
                    ? "اكتمل الاتصال بالخادم، لكن تعذر إيصال الرد إلى الصفحة. ستراجع المزامنة إقرار العملية الأصلية دون إنشاء عملية بديلة."
                    : transportStarted478
                    ? "انتهت مهلة الاتصال دون نتيجة مؤكدة. ستراجع المزامنة إقرار العملية الأصلية دون إنشاء عملية بديلة."
                    : "تأخرت قراءة طلب المزامنة من الصفحة؛ لم يبدأ إرسال هذا الطلب. أعد المحاولة من مساحة المدرسة الحالية.",
                httpStatus = 408
            });
            try { await Reply403("if(window.v131NativeSyncComplete)window.v131NativeSyncComplete(" + key + ",false,''," + JsText(failure478) + ");'';"); }
            catch (Exception callback478) { TraceNativeSync(requestId,"reply-timeout-callback-"+callback478.GetType().Name); }
            System.Diagnostics.Debug.WriteLine("Native synchronization bridge timeout: " + error478.GetType().Name);
        }
        catch (OperationCanceledException)`));
once('            try { await Reply403("if(window.v131NativeSyncComplete)window.v131NativeSyncComplete(" + JsonSerializer.Serialize(requestId) + ",false,\'\'," + JsText(timeout) + ");\'\';"); } catch { }','            try { await Reply403("if(window.v131NativeSyncComplete)window.v131NativeSyncComplete(" + JsonSerializer.Serialize(requestId) + ",false,\'\'," + JsText(timeout) + ");\'\';"); } catch (Exception callback478) { TraceNativeSync(requestId,"timeout-callback-"+callback478.GetType().Name); }');
once('            try { await Reply403("if(window.v131NativeSyncComplete)window.v131NativeSyncComplete(" + JsonSerializer.Serialize(requestId) + ",false,\'\'," + JsText(ex.Message) + ");\'\';"); } catch { }','            try { await Reply403("if(window.v131NativeSyncComplete)window.v131NativeSyncComplete(" + JsonSerializer.Serialize(requestId) + ",false,\'\'," + JsText(ex.Message) + ");\'\';"); } catch (Exception callback478) { TraceNativeSync(requestId,"error-callback-"+callback478.GetType().Name); }');
once('    private async Task<string> ReadJavaScriptStringInChunksAsync(string expression, string? saveProgress = null, Func<bool>? currentDocument = null)','    private async Task<string> ReadJavaScriptStringInChunksAsync(string expression, string? saveProgress = null, Func<bool>? currentDocument = null, CancellationToken cancellationToken = default)');
once('        var lengthRaw = await view.EvaluateJavaScriptAsync("String((" + snapshot + "=String(" + expression + ")).length)").WaitAsync(TimeSpan.FromSeconds(15));',lines(`        cancellationToken.ThrowIfCancellationRequested();
        var lengthRaw = await view.EvaluateJavaScriptAsync("String((" + snapshot + "=String(" + expression + ")).length)").WaitAsync(TimeSpan.FromSeconds(15), cancellationToken);
        cancellationToken.ThrowIfCancellationRequested();`));
once('            if (currentDocument != null && !currentDocument()) throw new InvalidDataException("تغيّرت شاشة أو مساحة العمل أثناء الحفظ؛ لم يعتمد الطلب القديم.");',lines(`            cancellationToken.ThrowIfCancellationRequested();
            if (currentDocument != null && !currentDocument()) throw new InvalidDataException("تغيّرت شاشة أو مساحة العمل أثناء الحفظ؛ لم يعتمد الطلب القديم.");`));
once('            var raw = await view.EvaluateJavaScriptAsync("(()=>{" + reading + "return " + snapshot + ".slice(" + offset + "," + (offset + count) + ");})()").WaitAsync(TimeSpan.FromSeconds(15));',lines(`            var raw = await view.EvaluateJavaScriptAsync("(()=>{" + reading + "return " + snapshot + ".slice(" + offset + "," + (offset + count) + ");})()").WaitAsync(TimeSpan.FromSeconds(15), cancellationToken);
            cancellationToken.ThrowIfCancellationRequested();`));

const current=fs.readFileSync(source),candidateBytes=Buffer.from(candidate,'utf8');
fs.mkdirSync(path.join(__dirname,'Generated'),{recursive:true});
function extract(text,from,to){const at=text.indexOf(from),end=text.indexOf(to,at);if(at<0||end<at)throw Error('Extraction boundary missing');return text.slice(at,end);}
function generate(text,name){
 const method=extract(text,'    private async Task HandleNativeSyncAsync(string requestId)','    private bool _manualBackupBusy406;').replace('private async Task HandleNativeSyncAsync','internal override async Task RunAsync');
 const reader=extract(text,'    private async Task<string> ReadJavaScriptStringInChunksAsync(','    private static string NormalizeJavaScriptString(');
 const header='using System;\nusing System.IO;\nusing System.Linq;\nusing System.Text;\nusing System.Text.Json;\nusing System.Net.Http;\nusing System.Collections.Generic;\nusing System.Threading;\nusing System.Threading.Tasks;\nnamespace SchoolManagement.Mobile;\n';
 fs.writeFileSync(path.join(__dirname,'Generated',name+'.cs'),header+'internal sealed class '+name+' : PageFixture478 {\n internal '+name+'(Fixture478 fixture):base(fixture){}\n'+method+reader+'}\n');
 return {sourceSha256:sha(Buffer.from(text,'utf8')),methodSha256:sha(Buffer.from(method+reader,'utf8'))};
}
const mode=process.argv[2]||'--prepare';
if(mode==='--apply'){
 if(sha(current)!==sha(original))throw Error('Runtime changed after original snapshot; no source write');
 fs.writeFileSync(source,candidateBytes);
 if(sha(fs.readFileSync(source))!==sha(candidateBytes))throw Error('Source write verification failed');
} else if(mode==='--active') {
 if(sha(current)!==sha(candidateBytes))throw Error('Active runtime differs from reviewed candidate');
} else if(mode!=='--prepare')throw Error('Unknown mode');
fs.writeFileSync(path.join(area,'Native478-Candidate-MainPage.cs'),candidateBytes);
const baseline=generate(old,'BaselinePage478'),revised=generate(mode==='--active'?fs.readFileSync(source,'utf8'):candidate,'CandidatePage478');
const manifest={kind:'Native reliability478 exact-method extraction',generatedAt:new Date().toISOString(),mode,baseline,candidate:revised,backup,productionSource:source,unchangedSources:['SchoolSqliteSyncOutbox.cs','SyncResponseBody412.cs'].map(file=>({file,sha256:sha(fs.readFileSync(path.join(root,file)))})),notes:['Original byte backup retained.','Generated methods use exact production logic; test stubs replace only MAUI page/platform and the network boundary.','Actual SQLite outbox and bounded HTTP response reader are linked unchanged.','Production 15/85/100-second constants are exercised without test scaling.']};
fs.writeFileSync(path.join(area,'NATIVE478_SOURCE_MANIFEST.json'),JSON.stringify(manifest,null,2));
console.log(JSON.stringify(manifest,null,2));
