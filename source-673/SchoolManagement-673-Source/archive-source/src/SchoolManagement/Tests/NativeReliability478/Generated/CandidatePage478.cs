using System;
using System.IO;
using System.Linq;
using System.Text;
using System.Text.Json;
using System.Net.Http;
using System.Collections.Generic;
using System.Threading;
using System.Threading.Tasks;
namespace SchoolManagement.Mobile;
internal sealed class CandidatePage478 : PageFixture478 {
 internal CandidatePage478(Fixture478 fixture):base(fixture){}
    internal override async Task RunAsync(string requestId)
    {
        if (string.IsNullOrWhiteSpace(requestId)) return;
        // Bound preparation and the actual transport together, below the page's
        // 100-second watchdog. Cancellation must reach HTTP itself, not merely
        // abandon an awaiting task while a write is still in flight.
        var nativeClock478 = System.Diagnostics.Stopwatch.StartNew();
        using var nativeDeadline478 = new CancellationTokenSource(TimeSpan.FromSeconds(85));
        var transportStarted478 = false;
        var responseRead478 = false;
        var syncWorkspaceEpoch305 = _workspaceEpoch;
        var syncWorkspaceFile305 = WorkspaceFileName;
        var syncView403 = _webView;
        var syncGeneration403 = _documentReadiness313.Generation;
        var syncQueuePath403 = SchoolSqliteWorkspaceStore.DatabasePath(SchoolStorage.AppDataDirectory, syncWorkspaceFile305);
        bool SameWorkspace403() => syncWorkspaceEpoch305 == _workspaceEpoch && string.Equals(syncWorkspaceFile305, WorkspaceFileName, StringComparison.Ordinal);
        bool Current403() => SameWorkspace403() && ReferenceEquals(syncView403, _webView) && _documentReadiness313.IsCurrent(syncGeneration403);
        var key = JsonSerializer.Serialize(requestId);
        var inPage403 = "window.__schoolUiGeneration313===" + JsonSerializer.Serialize(syncGeneration403) + "&&!!((window.__v131SyncPending||{})[" + key + "])";
        object? loginProofRequest448 = null;
        async Task Reply403(string script)
        {
            if (!Current403() || !_loginProof.IsLatestAttempt(loginProofRequest448)) return;
            var remaining478 = TimeSpan.FromSeconds(100) - nativeClock478.Elapsed;
            if (remaining478 <= TimeSpan.Zero) throw new TimeoutException("The native reply budget expired.");
            var replyBudget478 = remaining478 < TimeSpan.FromSeconds(15) ? remaining478 : TimeSpan.FromSeconds(15);
            // This wall-clock check is an extra guard for a queued script. The
            // monotonic C# budget and the page's pending/document guards remain
            // authoritative if the operating-system clock changes.
            var replyExpires478 = DateTimeOffset.UtcNow.Add(replyBudget478).ToUnixTimeMilliseconds();
            await syncView403.EvaluateJavaScriptAsync("if(" + inPage403 + "&&Date.now()<=" + replyExpires478.ToString(System.Globalization.CultureInfo.InvariantCulture) + "){" + script + "}'';").WaitAsync(replyBudget478);
        }
        var tls = new SyncTlsDiagnostics();
        var authentication306 = false;
        object? loginProofPending448 = null;
        TraceNativeSync(requestId,"handler-enter");
        try
        {
            // v13.8 never parses a JSON object returned by EvaluateJavaScriptAsync.
            // C# Shell/MAUI can return that object double-escaped (\{...), which caused
            // "invalid start of a property name". Endpoint and request body are transferred
            // as independent strings; the body is UTF-8/Base64.
            if (!Current403()) return;
            var endpoint = NormalizeJavaScriptString(await syncView403.EvaluateJavaScriptAsync(
                "(" + inPage403 + ")?String((((window.__v131SyncPending||{})[" + key + "]||{}).endpoint)||''):''").WaitAsync(TimeSpan.FromSeconds(15), nativeDeadline478.Token));
            if (!Current403()) return;
            TraceNativeSync(requestId,"endpoint-read",endpoint.Length);
            var bodyBase64 = await ReadJavaScriptStringInChunksAsync(
                "(" + inPage403 + ")?String((((window.__v131SyncPending||{})[" + key + "]||{}).bodyB64)||''):''", currentDocument: Current403, cancellationToken: nativeDeadline478.Token);
            if (!Current403()) return;
            if (string.IsNullOrWhiteSpace(endpoint) || string.IsNullOrWhiteSpace(bodyBase64))
                throw new InvalidDataException("لم تصل بيانات المزامنة من الصفحة. أعد فتح شاشة المزامنة ثم حاول من جديد.");

            var preparedBody368 = await Task.Run(() =>
            {
                string decoded;
                try { decoded = Encoding.UTF8.GetString(Convert.FromBase64String(bodyBase64)); }
                catch (Exception ex) { throw new InvalidDataException("بيانات طلب المزامنة غير صالحة: " + ex.Message); }
                decoded = NormalizeSyncJsonObject(decoded);
                using var parsed = JsonDocument.Parse(decoded);
                var action = parsed.RootElement.TryGetProperty("action", out var node) ? node.GetString() ?? "" : "";
                return (Body: decoded, Action: action, SchoolId: WorkspacePolicy.Text(parsed.RootElement, "schoolId").Trim().ToUpperInvariant());
            }, nativeDeadline478.Token).WaitAsync(nativeDeadline478.Token);
            nativeDeadline478.Token.ThrowIfCancellationRequested();
            if (!Current403()) return;
            var body = preparedBody368.Body;
            TraceNativeSync(requestId,"body-read",body.Length);

            if(_demoWorkspace)throw new InvalidOperationException("البيانات التجريبية لا ترسل إلى خادم المدرسة.");
#if WINDOWS
            // Admission precedes all account/bootstrap/transfer traffic. No data
            // page or fresh password can manufacture a device authorization.
            if (preparedBody368.Action != "ping")
            {
                if (!SchoolDeviceGrant476.ValidSchool(preparedBody368.SchoolId)) throw new InvalidOperationException("يلزم رمز المدرسة في طلب الاتصال لهذا الكمبيوتر.");
                try { SchoolDataBinding476.RequireCurrentSchool(preparedBody368.SchoolId); }
                catch (SchoolDeviceApprovalRequired476 approval)
                {
                    await ShowDeviceApproval476Async(approval);
                    throw new InvalidOperationException("يلزم تصريح الجهاز من إدارة البرنامج قبل الاتصال بهذه المدرسة. أعد الدخول بعد اعتماد التصريح.");
                }
            }
#endif
            var uri = SyncEndpointPolicy.Parse(endpoint);
            if(preparedBody368.Action is "account_login" or "login" or "bootstrap")
            {
                _verifiedOfficialUser="";_verifiedOfficialSchool="";
            }
            loginProofRequest448 = _loginProof.BeginRequest(body,uri.AbsoluteUri,syncWorkspaceEpoch305);
            loginProofPending448 = loginProofRequest448;
            // Release abandoned login sockets before the JS login watchdog.
            // Sync writes keep their longer budget and idempotent acknowledgement.
            var action306 = preparedBody368.Action;
            authentication306 = action306 is "account_login" or "login" or "login_otp_send" or "login_otp_check" or "account_route" or "change_password";
            // A validated grade transaction can take more than 18 seconds.
            // Cutting it off early loses its reply and makes the client recover
            // receipts repeatedly. Keep data requests within the transport's
            // 85-second ceiling and below the JS 90/100-second watchdogs.
            using var requestDeadline306 = CancellationTokenSource.CreateLinkedTokenSource(nativeDeadline478.Token);
            requestDeadline306.CancelAfter(TimeSpan.FromSeconds(action306 == "account_route" ? 10 : authentication306 ? 18 : action306 == "ping" ? 8 : 85));

            async Task<(bool Ok, int Status, string Text)> PostAsync(HttpContent content)
            {
                if (!Current403()) throw new OperationCanceledException("The originating synchronization document changed.");
                requestDeadline306.Token.ThrowIfCancellationRequested();
                TraceNativeSync(requestId,"http-start");
                transportStarted478 = true;
                using var response = await SyncHttpTransport.PostAsync(uri, content, tls, requestDeadline306.Token);
                TraceNativeSync(requestId,"http-headers",(int)response.StatusCode);
                var text = await SyncResponseBody412.ReadAsync(response.Content, SyncResponseBody412.Limit(action306, MaxNativeDatabaseBytes), requestDeadline306.Token);
                return (response.IsSuccessStatusCode, (int)response.StatusCode, text ?? "");
            }

            // text/plain avoids many free-hosting WAF/CORS rules while PHP still reads php://input.
            using var plain = new StringContent(body, Encoding.UTF8, SyncEndpointPolicy.RequestMediaType(uri));
            var result = await PostAsync(plain);
            responseRead478 = true;
            if (SyncEndpointPolicy.IsBrowserOnly(result.Text))
                throw new InvalidDataException(SyncEndpointPolicy.BrowserOnlyMessage);
            var looksHtml = result.Text.TrimStart().StartsWith("<", StringComparison.OrdinalIgnoreCase);

            // Some shared hosts accept form posts but reject raw request bodies. Retry transparently.
            // Retry also when the host returns an HTML advertising/WAF page with HTTP 200.
            if (SyncEndpointPolicy.AllowFormFallback(uri) && (looksHtml || result.Status == 415))
            {
                using var form = new FormUrlEncodedContent(new Dictionary<string, string> { ["payload"] = body });
                var retry = await PostAsync(form);
                if (SyncEndpointPolicy.IsBrowserOnly(retry.Text))
                    throw new InvalidDataException(SyncEndpointPolicy.BrowserOnlyMessage);
                if (retry.Ok || retry.Status != result.Status || (!string.IsNullOrWhiteSpace(retry.Text) && !retry.Text.TrimStart().StartsWith("<", StringComparison.OrdinalIgnoreCase)))
                    result = retry;
            }

            if(!_loginProof.IsPendingResponse(loginProofRequest448)) return;
            var text = await Task.Run(() => string.IsNullOrWhiteSpace(result.Text)
                ? JsonSerializer.Serialize(new { ok = false, message = $"HTTP {result.Status}: الخادم أعاد استجابة فارغة ولم يصل تأكيد المزامنة. بيانات الجهاز محفوظة؛ تحقق من نشر خدمة المزامنة المختارة ومواردها." })
                : NormalizeServerJsonResponse(result.Text));
            var isJson = false;
            var serverMessage = "";
            var serverCode = "";
            var serverAccepted = true;
            await Task.Run(() => { try
            {
                using var parsed = JsonDocument.Parse(text);
                isJson = parsed.RootElement.ValueKind == JsonValueKind.Object;
                if(isJson && parsed.RootElement.TryGetProperty("ok",out var acceptedNode) && acceptedNode.ValueKind==JsonValueKind.False)serverAccepted=false;
                if (isJson && parsed.RootElement.TryGetProperty("message", out var messageNode)) serverMessage = messageNode.GetString() ?? "";
                if (isJson && parsed.RootElement.TryGetProperty("code", out var codeNode)) serverCode = codeNode.GetString() ?? "";
            }
            catch (JsonException) { /* A non-JSON response remains an explicit transport error. */ } });

            var ok = result.Ok && isJson && serverAccepted;
            if(ok && !_demoWorkspace && SameWorkspace403())
            {
                try
                {
                    await Task.Run(() => { if (!_demoWorkspace && SameWorkspace403()) SchoolSqliteSyncOutbox.Confirm(syncQueuePath403,uri.AbsoluteUri,body,text); });
                }
                catch { TraceNativeSync(requestId,"outbox-ack-deferred"); /* The verified snapshot journal still restores pending work. */ }
            }
            if(ok && !_demoWorkspace && Current403())
            {
                try
                {
                    var proof=_loginProof.Observe(body,text,uri.AbsoluteUri,syncWorkspaceEpoch305,loginProofRequest448);
                    loginProofPending448=_loginProof.CapturePending(body,uri.AbsoluteUri,syncWorkspaceEpoch305);
                    if(proof.Username.Length>0){_verifiedOfficialUser=proof.Username;_verifiedOfficialSchool=proof.School;}
                }
                catch { _loginProof.CancelPending(loginProofPending448); }
            }
            else if(!ok) _loginProof.CancelPending(loginProofPending448);
            var error = "";
            if (!ok)
            {
                if (SyncEndpointPolicy.MissingSupabaseFunction414(uri, result.Status, isJson, serverCode)) { serverCode = "SUPABASE_FUNCTION_NOT_FOUND"; error = "لم يُعثر على دالة المزامنة في هذا الرابط. تحقق من المسار والنشر؛ لم يُعتمد إنشاء أو إقرار مزامنة."; }
                else if (!string.IsNullOrWhiteSpace(serverCode) && isJson) error = "__SCHOOL_SERVER_ERROR__" + text;
                else if (!string.IsNullOrWhiteSpace(serverMessage)) error = serverMessage;
                else if (result.Status == 403) error = "HTTP 403: الاستضافة رفضت طلب المزامنة. تحقق من صلاحيات خدمة المزامنة ونوع الربط المختار.";
                else if (result.Status == 404) error = "HTTP 404: ملف خدمة المزامنة غير موجود في الرابط الذي أدخلته. راجع المسار واسم الملف.";
                else if (result.Status == 502 || result.Status == 503) error = $"HTTP {result.Status}: خدمة المزامنة متوقفة أو غير قادرة على إكمال الطلب حالياً.";
                else if (result.Status >= 500) error = $"HTTP {result.Status}: خطأ في خدمة المزامنة أو صلاحيات التخزين.";
                else if (!isJson) error = $"HTTP {result.Status}: الخادم أعاد صفحة HTML بدلاً من JSON. غالباً صفحة حظر/إعلان من الاستضافة.";
                else error = $"HTTP {result.Status}: فشل الاتصال بالخادم.";
            }

            TraceNativeSync(requestId,"http-body",text.Length);
            if(!ok && !error.StartsWith("__SCHOOL_SERVER_ERROR__",StringComparison.Ordinal))
                error="__SCHOOL_SERVER_ERROR__"+JsonSerializer.Serialize(new {ok=false,code=string.IsNullOrEmpty(serverCode)?"HTTP_"+result.Status:serverCode,httpStatus=result.Status,message=string.IsNullOrEmpty(error)?(string.IsNullOrEmpty(serverMessage)?"رفض الخادم العملية.":serverMessage):error});
            var b64 = await Task.Run(() => Convert.ToBase64String(Encoding.UTF8.GetBytes(text)));
            if (b64.Length > 48000)
            {
                await Reply403("window.v131NativeSyncBegin(" + key + "," + b64.Length + ");'';");
                for (var offset = 0; offset < b64.Length; offset += 24000)
                {
                    var part = b64.Substring(offset, Math.Min(24000, b64.Length - offset));
                    await Reply403("window.v131NativeSyncChunk(" + key + "," + offset + "," + JsonSerializer.Serialize(part) + ");'';");
                }
                b64 = "";
            }
            TraceNativeSync(requestId,"callback-start");
            await Reply403("if(window.v131NativeSyncComplete)window.v131NativeSyncComplete(" + JsonSerializer.Serialize(requestId) + "," + (ok ? "true" : "false") + "," + JsonSerializer.Serialize(b64) + "," + JsText(error) + ");'';");
        }
        catch (SyncResponseBody412.TooLargeException error412)
        {
            _loginProof.CancelPending(loginProofPending448);
            var failure412 = "__SCHOOL_SERVER_ERROR__" + JsonSerializer.Serialize(new { ok = false, code = "SYNC_RESPONSE_TOO_LARGE", httpStatus = 413, retryable = false, message = error412.Message });
            try { await Reply403("if(window.v131NativeSyncComplete)window.v131NativeSyncComplete(" + key + ",false,''," + JsText(failure412) + ");'';"); }
            catch (Exception callback412) { TraceNativeSync(requestId,"size-limit-callback-"+callback412.GetType().Name); }
        }
        catch (TimeoutException error478)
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
        catch (OperationCanceledException)
        {
            _loginProof.CancelPending(loginProofPending448);
            TraceNativeSync(requestId,"http-timeout");
            var timeout = "__SCHOOL_SERVER_ERROR__" + JsonSerializer.Serialize(new {
                ok = false,
                code = authentication306 ? "AUTH_TIMEOUT" : "NETWORK_TIMEOUT",
                message = authentication306 ? "لم ترد خدمة الدخول في الوقت المحدد. تحقق من الإنترنت ورمز المدرسة ثم أعد الدخول؛ لم يُعتمد الحساب." : "انتهت مهلة نقل البيانات إلى الخادم. البيانات محفوظة على الجهاز؛ سيعاد الطلب بنفس المعرف دون تكرار العملية.",
                httpStatus = 408
            });
            try { await Reply403("if(window.v131NativeSyncComplete)window.v131NativeSyncComplete(" + JsonSerializer.Serialize(requestId) + ",false,''," + JsText(timeout) + ");'';"); } catch (Exception callback478) { TraceNativeSync(requestId,"timeout-callback-"+callback478.GetType().Name); }
        }
        catch (HttpRequestException ex)
        {
            _loginProof.CancelPending(loginProofPending448);
            TraceNativeSync(requestId,"http-error-"+ex.HttpRequestError+"-"+tls.Errors);
            var syncMessage = tls.Errors != System.Net.Security.SslPolicyErrors.None || ex.Message.Contains("SSL", StringComparison.OrdinalIgnoreCase) || ex.Message.Contains("certificate", StringComparison.OrdinalIgnoreCase) ? tls.Describe() : "تعذر الوصول إلى خدمة المدرسة: " + ex.Message;
            if (tls.Errors != System.Net.Security.SslPolicyErrors.None)
                syncMessage = "__SCHOOL_SERVER_ERROR__" + JsonSerializer.Serialize(new {
                    ok = false, code = "TLS_CERTIFICATE_REJECTED", message = tls.Describe(),
                    requestedHost = tls.RequestedHost, certificateHost = tls.CertificateHost,
                    nameMismatchOnly = tls.Errors == System.Net.Security.SslPolicyErrors.RemoteCertificateNameMismatch
                });
            try { await Reply403("if(window.v131NativeSyncComplete)window.v131NativeSyncComplete(" + JsonSerializer.Serialize(requestId) + ",false,''," + JsText(syncMessage) + ");'';"); TraceNativeSync(requestId,"error-callback-complete"); } catch(Exception cb) {TraceNativeSync(requestId,"callback-error-"+cb.GetType().Name);}
        }
        catch (Exception ex)
        {
            _loginProof.CancelPending(loginProofPending448);
            TraceNativeSync(requestId,"error-"+ex.GetType().Name);
            try { await Reply403("if(window.v131NativeSyncComplete)window.v131NativeSyncComplete(" + JsonSerializer.Serialize(requestId) + ",false,''," + JsText(ex.Message) + ");'';"); } catch (Exception callback478) { TraceNativeSync(requestId,"error-callback-"+callback478.GetType().Name); }
        }
    }

    private async Task<string> ReadJavaScriptStringInChunksAsync(string expression, string? saveProgress = null, Func<bool>? currentDocument = null, CancellationToken cancellationToken = default)
    {
        var view = _webView;
        var snapshot = "window.__nativeRead_" + Guid.NewGuid().ToString("N");
        // Freeze the value before chunking: another save may replace it mid-read.
        try
        {
        cancellationToken.ThrowIfCancellationRequested();
        var lengthRaw = await view.EvaluateJavaScriptAsync("String((" + snapshot + "=String(" + expression + ")).length)").WaitAsync(TimeSpan.FromSeconds(15), cancellationToken);
        cancellationToken.ThrowIfCancellationRequested();
        var lengthText = NormalizeJavaScriptString(lengthRaw);
#if DESKTOP_QA
        await RecordQuery326ReadDiagnosticAsync(view, expression, snapshot, lengthRaw, lengthText);
#endif
        if (!int.TryParse(lengthText, out var length) || length <= 0) return string.Empty;
        // Saves carry frozen ASCII base64. A bounded 192k result replaces three
        // smaller WebView round trips without reserializing the whole database.
        var chunkSize = saveProgress != null || OperatingSystem.IsWindows() ? NativeSaveReadChunkChars326 : 64000;
        var builder = new StringBuilder(length);
        for (var offset = 0; offset < length; offset += chunkSize)
        {
            cancellationToken.ThrowIfCancellationRequested();
            if (currentDocument != null && !currentDocument()) throw new InvalidDataException("تغيّرت شاشة أو مساحة العمل أثناء الحفظ؛ لم يعتمد الطلب القديم.");
            var count = Math.Min(chunkSize, length - offset);
            var reading = saveProgress == null ? "" : saveProgress + "'reading'," + (offset + count) + "," + length + ");";
            var raw = await view.EvaluateJavaScriptAsync("(()=>{" + reading + "return " + snapshot + ".slice(" + offset + "," + (offset + count) + ");})()").WaitAsync(TimeSpan.FromSeconds(15), cancellationToken);
            cancellationToken.ThrowIfCancellationRequested();
            var part = NormalizeJavaScriptString(raw);
            if (saveProgress != null && part.Length != count) throw new InvalidDataException("لم يكتمل جزء الحفظ المحلي؛ احتُفظ بالعملية لإعادة المحاولة دون اعتماد بيانات ناقصة.");
            builder.Append(part);
        }
        return builder.ToString();
        }
        finally { try { await view.EvaluateJavaScriptAsync("delete " + snapshot).WaitAsync(TimeSpan.FromSeconds(3)); } catch { } }
    }

}
