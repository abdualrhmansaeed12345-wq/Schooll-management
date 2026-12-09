using System;
using System.IO;
using System.Net.Http;
using System.Text;
using System.Text.Json;
using System.Threading;
using System.Threading.Tasks;

namespace SchoolManagement.Mobile;

public sealed partial class MainPage
{
    private readonly SemaphoreSlim _hostedGate489 = new(1, 1);

#if WINDOWS
    private void RequireDraftSubmission693(string body, Uri uri, string school)
    {
        using var packet = JsonDocument.Parse(body);
        var request = packet.RootElement;
        var endpoint = HostedSchoolProfile489.Https(uri.AbsoluteUri);
        var username = WorkspacePolicy.Text(request, "username").Trim().ToLowerInvariant();
        if (WorkspacePolicy.Text(request, "hostedEndpoint489") != endpoint ||
            !request.TryGetProperty("database", out var candidate) || WorkspacePolicy.School(candidate) != school)
            throw new InvalidDataException("طلب إنشاء المدرسة لا يطابق عنوان المسودة أو هويتها.");
        SchoolDataBinding476.RequireHostedDraft693(school);
        AssertHostedTarget489(HostedSchoolProfile489.From(school, endpoint));
        var saved = ReadWorkspaceBytes292(HostedSchoolProfile489.DraftFile(endpoint, username));
        if (saved is not { Length: > 0 }) throw new InvalidDataException("مسودة المدرسة غير متاحة.");
        using var draft = JsonDocument.Parse(saved);
        HostedSchoolProfile489.AssertDraft(draft.RootElement, endpoint, username);
        var owner = draft.RootElement.GetProperty("users")[0];
        var settings = draft.RootElement.GetProperty("settings");
        if (!JsonElement.DeepEquals(candidate, draft.RootElement) ||
            WorkspacePolicy.Text(request, "token") != WorkspacePolicy.Text(settings, "syncToken") ||
            !RecoveryCredentials576.Password(WorkspacePolicy.Text(owner, "passwordSalt"), WorkspacePolicy.Text(owner, "passwordHash"), WorkspacePolicy.Text(request, "password")))
            throw new InvalidDataException("بيانات إنشاء المدرسة لا تطابق المسودة المحفوظة وحساب مديرها.");
    }
#endif
    private static async Task<JsonElement> HostedPublic489Async(string endpoint, object request, CancellationToken cancellation)
    {
        var address = new Uri(HostedSchoolProfile489.Https(endpoint));
        using var content = new StringContent(JsonSerializer.Serialize(request), Encoding.UTF8, "application/json");
        using var response = await SyncHttpTransport.HealthAsync(address, content, new SyncTlsDiagnostics(), cancellation);
        await using var stream = await response.Content.ReadAsStreamAsync(cancellation);
        using var memory = new MemoryStream(); var buffer = new byte[4096];
        for (;;) { var n = await stream.ReadAsync(buffer, cancellation); if (n == 0) break; if (memory.Length + n > 32768) throw new InvalidDataException("رد فحص الاستضافة أكبر من الحد الآمن."); memory.Write(buffer, 0, n); }
        using var document = JsonDocument.Parse(memory.ToArray()); var value = document.RootElement;
        if (!response.IsSuccessStatusCode || !value.TryGetProperty("ok", out var ok) || ok.ValueKind != JsonValueKind.True)
            throw new InvalidOperationException("لم يؤكد خادم HTTPS جاهزيته أو وجود المدرسة المطلوبة.");
        return value.Clone();
    }

    private void AssertHostedTarget489(HostedSchoolProfile489 profile)
    {
        profile.Validate();
        if (HybridProfileStore435.Read(profile.SchoolId) is not null)
            throw new InvalidOperationException("هذه المدرسة مقترنة بكمبيوتر محلي؛ لا تُحوّل سلطة بياناتها ببطاقة استضافة.");
        var prior = HostedSchoolProfileStore489.Read(profile.SchoolId);
        if (prior is not null && prior != profile)
            throw new InvalidOperationException("المدرسة مرتبطة باستضافة أخرى؛ لم تتغير الوجهة.");
        var target = ReadSchoolShared489(profile.SchoolId);
        if (target.Metadata is { } root)
        {
            if (root.TryGetProperty("settings", out var settings))
            {
                var endpoint = WorkspacePolicy.Text(settings, "syncUrl");
                if (endpoint.Length == 0) endpoint = WorkspacePolicy.Text(settings, "syncApiUrl");
                if (endpoint.Length == 0 && root.TryGetProperty("v12", out var extension) && extension.TryGetProperty("tenant", out var tenant))
                    endpoint = WorkspacePolicy.Text(tenant, "endpoint");
                if (endpoint.Length > 0 && endpoint != profile.Endpoint)
                    throw new InvalidOperationException("قاعدة المدرسة الحالية مرتبطة بخادم مختلف؛ يلزم نقل متحقق.");
                if (settings.TryGetProperty("hybridLink435", out _) || settings.TryGetProperty("localWorkspace435", out _))
                    throw new InvalidOperationException("مساحة الكمبيوتر المحلية لا تصبح استضافة مستقلة ببطاقة اتصال.");
            }
        }
    }

    private static void AssertHostedDirectoryProof507(HostedSchoolProfile489 profile, SchoolDirectory449.Lookup lookup)
    {
        // Only the existing compiled publisher may introduce an unknown hosted
        // endpoint. A LAN proof or a caller-provided URL is not a hosted lookup.
        if (lookup.Source != "directory" || lookup.Profile is not null || lookup.DiscoveryEndpoint is not null ||
            lookup.DiscoveryVpn || lookup.HostedEndpoint != profile.Endpoint || lookup.Attestation is null)
            throw new InvalidDataException("لم يثبت دليل المدارس اتصال الاستضافة المطلوبة؛ لم تُرسل بيانات الدخول.");
        var proof = SchoolRouteAttestation449.Verify(lookup.Attestation, profile.SchoolId);
        var expected = SchoolRouteAttestation449.ParseDirectoryProfile(JsonSerializer.SerializeToElement(profile), profile.SchoolId);
        if (proof.ProfileHash != expected.ProfileHash)
            throw new InvalidDataException("اتصال الاستضافة لا يطابق إثبات المدرسة الموقّع؛ لم تُرسل بيانات الدخول.");
    }

    private void AssertDiscoveredHostedTarget507(HostedSchoolProfile489 profile)
    {
        // Windows provisioning metadata may appear while discovery is awaiting
        // HTTPS. Recheck it as well as the saved/workspace authority before Save.
        if (PackagedSchoolConnection435.ForSchool(profile.SchoolId) is not null)
            throw new InvalidOperationException("تجهّز اتصال محلي لهذه المدرسة أثناء البحث؛ لم تُحوّل إلى استضافة مستقلة.");
        AssertHostedTarget489(profile);
    }

    private static async Task VerifyHostedEndpoint489Async(HostedSchoolProfile489 profile, Func<Task> guard, CancellationToken cancellation)
    {
        var health = await HostedPublic489Async(profile.Endpoint, new { action = "health" }, cancellation); await guard();
        if (WorkspacePolicy.Text(health, "hostedPrimary489Version") != "1" ||
            WorkspacePolicy.Text(health, "hostedEndpoint489") != profile.Endpoint ||
            !health.TryGetProperty("storageWritable", out var writable) || writable.ValueKind != JsonValueKind.True ||
            WorkspacePolicy.Text(health, "syncAckVersion") != "317")
            throw new InvalidDataException("هذا العنوان لم يثبت خدمة استضافة مستقلة متوافقة.");
        var route = await HostedPublic489Async(profile.Endpoint, new { action = "account_route", schoolId = profile.SchoolId }, cancellation);
        await guard();
        if (WorkspacePolicy.Text(route, "schoolId") != profile.SchoolId)
            throw new InvalidDataException("خادم الاستضافة لم يؤكد رمز المدرسة المطلوبة.");
    }

    private async Task HandleHosted489Async(string url)
    {
        var id = GetQueryValue(url, "id"); var epoch = _workspaceEpoch; var file = WorkspaceFileName;
        var view = _webView; var generation = _documentReadiness313.Generation;
        bool Current() => epoch == _workspaceEpoch && file == WorkspaceFileName &&
            ReferenceEquals(view, _webView) && _documentReadiness313.IsCurrent(generation);
        async Task Guard()
        {
            if (!Current() || _demoWorkspace || _workspaceSwitchBusy || _loadLock.CurrentCount == 0 ||
                NormalizeJavaScriptString(await view.EvaluateJavaScriptAsync("String(!!window.currentUser)")) == "true" || !Current())
                throw new InvalidOperationException("تهيئة الاستضافة متاحة بعد الخروج في شاشة الدخول الرسمية.");
        }
        async Task Reply(object result)
        {
            if (Current()) await view.EvaluateJavaScriptAsync("window.SchoolHosted489?.receive(" + JsonSerializer.Serialize(id) + "," + JsonSerializer.Serialize(result) + ");");
        }
        if (id.Length is < 1 or > 100 || GetQueryValue(url, "epoch") != epoch || _demoWorkspace) return;
        await _hostedGate489.WaitAsync();
        try
        {
            await Guard();
            var json = await ReadUtf8JavaScriptAsync("(function(){const id=" + JsonSerializer.Serialize(id) + ",r=window.__schoolHostedRequests489?.[id];if(window.__schoolHostedRequests489)delete window.__schoolHostedRequests489[id];return JSON.stringify(r||null);})()");
            await Guard();
            if (json.Length is < 2 or > 8 * 1024 * 1024) throw new InvalidDataException("طلب تهيئة الاستضافة خارج الحد الآمن.");
            using var document = JsonDocument.Parse(json); var request = document.RootElement;
            var action = WorkspacePolicy.Text(request, "action");
            object result;
            if (action == "profile")
            {
                // Keep the existing bridge's tolerance for unrelated fields,
                // but only the school code enters discovery. An endpoint or
                // credential supplied by JavaScript cannot choose its route.
                var school = WorkspacePolicy.Text(request, "schoolId").Trim().ToUpperInvariant();
                if (!WorkspacePolicy.ValidSchool(school)) throw new InvalidDataException("أدخل رمز المدرسة الصحيح.");
                var expectedEndpoint = WorkspacePolicy.Text(request, "expectedEndpoint507");
                if (expectedEndpoint.Length > 1024) throw new InvalidDataException("عنوان الدخول المحدد يتجاوز الحد الآمن.");
                void MatchSelection(HostedSchoolProfile489 candidate)
                {
                    // A caller's explicit selection is only a restrictive
                    // comparison, never a URL to resolve, probe or trust.
                    if (expectedEndpoint.Length > 0 && expectedEndpoint != candidate.Endpoint)
                        throw new InvalidDataException("عنوان الدخول لا يطابق الاستضافة المعتمدة لهذه المدرسة؛ لم يُحفظ اتصال جديد.");
                }
                var profile = HostedSchoolProfileStore489.Read(school);
                if (profile is not null) { MatchSelection(profile); AssertHostedTarget489(profile); }
                else if (HybridProfileStore435.Read(school) is null && PackagedSchoolConnection435.ForSchool(school) is null)
                {
                    // Saved hosted and local connections reopen without consulting
                    // the directory. Only a genuinely unknown school needs discovery.
                    // A legacy connection card may have authenticated this school
                    // before its separate public profile was written. Reuse only
                    // that exact native workspace; never a JS-supplied endpoint.
                    var savedWorkspace532=await Task.Run(()=>ReadSchoolShared489(school));
                    await Guard();
                    if(savedWorkspace532.Metadata is { } saved532)
                        profile=HostedSchoolProfile489.FromWorkspace532(saved532,school);
                    if(profile is not null)
                    {
                        MatchSelection(profile);AssertHostedTarget489(profile);
                        using var recovery532=new CancellationTokenSource(TimeSpan.FromSeconds(30));
                        await VerifyHostedEndpoint489Async(profile,Guard,recovery532.Token);
                        await Guard();AssertHostedTarget489(profile);HostedSchoolProfileStore489.Save(profile);
                    }
                    else
                    {
                    using var deadline = new CancellationTokenSource(TimeSpan.FromSeconds(12));
                    var lookup = await SchoolDirectory449.ResolveAsync(school, deadline.Token);
                    await Guard();
                    if (lookup.HostedEndpoint.Length > 0)
                    {
                        profile = HostedSchoolProfile489.From(school, lookup.HostedEndpoint);
                        AssertHostedDirectoryProof507(profile, lookup);
                        MatchSelection(profile);
                        AssertDiscoveredHostedTarget507(profile);
                        deadline.CancelAfter(TimeSpan.FromSeconds(30));
                        await VerifyHostedEndpoint489Async(profile, Guard, deadline.Token);
                        // The proof must still be current after HTTPS checks. No
                        // account password, invite, token or database was sent.
                        AssertHostedDirectoryProof507(profile, lookup);
                        await Guard();
                        AssertDiscoveredHostedTarget507(profile);
                        HostedSchoolProfileStore489.Save(profile);
                    }
                    }
                }
                result = new { ok = true, profile };
            }
            else if (action is "draft-read" or "draft-save")
            {
                var endpoint = HostedSchoolProfile489.Https(WorkspacePolicy.Text(request, "endpoint"));
                var username = WorkspacePolicy.Text(request, "username").Trim().ToLowerInvariant();
                var draftFile = HostedSchoolProfile489.DraftFile(endpoint, username);
                var bytes = ReadWorkspaceBytes292(draftFile);
                if (action == "draft-save")
                {
                    var incoming = request.GetProperty("database");
                    HostedSchoolProfile489.AssertDraft(incoming, endpoint, username);
                    var school = WorkspacePolicy.School(incoming);
                    // Stage only the validated, isolated creation draft. Admission
                    // remains mandatory below before returning it to the caller,
                    // so approval and restarts retain this same school identity.
                    await Guard();
                    // Another Windows process may have committed this account's
                    // draft before this lock was acquired. Reread; never
                    // replace the first durable identity with a competing one.
                    using var creationGate = new FileStream(Path.Combine(SchoolStorage.AppDataDirectory, draftFile + ".creation489.lock"), FileMode.OpenOrCreate, FileAccess.ReadWrite, FileShare.None);
                    bytes = ReadWorkspaceBytes292(draftFile);
                    AssertHostedTarget489(HostedSchoolProfile489.From(school, endpoint));
                    var target = ReadSchoolShared489(school);
                    if (target.Exists)
                        throw new InvalidOperationException("مساحة المدرسة موجودة بالفعل؛ ادخل بحسابها دون إنشاء نسخة جديدة.");
                    var proposed = Encoding.UTF8.GetBytes(incoming.GetRawText());
                    if (bytes is { Length: > 0 } && WorkspaceHash292(bytes) != WorkspaceHash292(proposed))
                        throw new InvalidOperationException("المسودة محفوظة بإعداد آخر؛ أعد قراءتها دون إنشاء هوية ثانية.");
                    if (bytes is not { Length: > 0 })
                    {
                        if (Directory.GetFiles(SchoolStorage.AppDataDirectory, "school-hosted-draft489-*.db3").Length >= 32)
                            throw new InvalidOperationException("بلغت مسودات الإعداد المحفوظة الحد الآمن.");
                        // SaveWorkspaceBytes292 performs the same durable SQLite
                        // commit/readback used by isolated school downloads.
                        SaveWorkspaceBytes292(draftFile, proposed, school, false, "hosted-draft489");
                        bytes = ReadWorkspaceBytes292(draftFile);
                    }
                }
                if (bytes is { Length: > 0 })
                {
                    using var saved = JsonDocument.Parse(bytes);
                    HostedSchoolProfile489.AssertDraft(saved.RootElement, endpoint, username);
                    // A staged draft is not an admitted workspace. Both save and
                    // read must prove this school's admission before exposing it.
#if WINDOWS
                    var owner = saved.RootElement.GetProperty("users")[0];
                    var password = WorkspacePolicy.Text(request, "password");
                    if (!await Task.Run(() => RecoveryCredentials576.Password(WorkspacePolicy.Text(owner, "passwordSalt"), WorkspacePolicy.Text(owner, "passwordHash"), password)))
                        throw new InvalidDataException("كلمة المرور لا تطابق مدير مسودة المدرسة.");
                    await Task.Run(() => SchoolDataBinding476.RequireHostedDraft693(WorkspacePolicy.School(saved.RootElement)));
#endif
                    await Guard();
                    result = new { ok = true, database = saved.RootElement.Clone(), draftHash = WorkspaceHash292(bytes) };
                }
                else result = new { ok = true, database = (object?)null };
            }
            else if (action == "trust")
            {
                var profile = HostedSchoolProfile489.From(WorkspacePolicy.Text(request, "schoolId"), WorkspacePolicy.Text(request, "endpoint"));
                AssertDiscoveredHostedTarget507(profile);
                using var deadline = new CancellationTokenSource(TimeSpan.FromSeconds(30));
                await VerifyHostedEndpoint489Async(profile, Guard, deadline.Token);
                await Guard();
                AssertDiscoveredHostedTarget507(profile);
                HostedSchoolProfileStore489.Save(profile);
                result = new { ok = true, profile };
            }
            else throw new InvalidDataException("إجراء الاستضافة غير معروف.");
            await Guard(); await Reply(result);
        }
        catch (SchoolDeviceApprovalRequired476 approval)
        {
            if (Current()) { await ShowDeviceApproval476Async(approval); await Reply(new { ok = false, code = "DEVICE_APPROVAL_REQUIRED", message = "يلزم اعتماد الجهاز لهذه المدرسة؛ أعد المحاولة بعد التصريح." }); }
        }
        catch (Exception error) { await Reply(new { ok = false, code = "HOSTED489_UNCONFIRMED", message = error.Message }); }
        finally { _hostedGate489.Release(); }
    }
}

