using System;
using System.IO;
using System.Text.Json;
using System.Threading;
using System.Threading.Tasks;

namespace SchoolManagement.Mobile;

public sealed partial class MainPage
{
    private readonly SemaphoreSlim _hybridGate435 = new(1, 1);
    private async Task HandleHybrid435Async(string url)
    {
        var id = GetQueryValue(url, "id"); var epoch = _workspaceEpoch;
        var view = _webView; var file = WorkspaceFileName; var generation = _documentReadiness313.Generation;
        bool Current() => view == _webView && epoch == _workspaceEpoch && file == WorkspaceFileName && _documentReadiness313.IsCurrent(generation);
        if (id.Length is < 1 or > 100 || GetQueryValue(url, "epoch") != epoch || _demoWorkspace) return;
        await _hybridGate435.WaitAsync();
        var gateHeld497 = true;
        try
        {
            if (!Current()) return;
            var raw = await ReadUtf8JavaScriptAsync("(function(){const id=" + JsonSerializer.Serialize(id) + ",r=window.__schoolHybridRequests435?.[id];if(window.__schoolHybridRequests435)delete window.__schoolHybridRequests435[id];return JSON.stringify(r||null);})()");
            if (raw.Length is < 2 or > 16384) throw new InvalidDataException("طلب ربط محلي غير صالح.");
            using var request = JsonDocument.Parse(raw); var q = request.RootElement;
            var action = WorkspacePolicy.Text(q, "action");
            if (action is not ("pair" or "login-card" or "parent-login-card488" or "school-login-card489" or "pair-card" or "login-profile" or "parent-login-profile487" or "school-login-profile489" or "login-check" or "setup-profile449" or "read" or "probe" or "internet-only" or "wifi-start" or "wifi-save" or "wifi-stop" or "wifi-status" or "wifi-credentials" or "wifi-settings"))
                throw new InvalidDataException("طلب شبكة غير معروف.");
            var stateCode = "(function(){const d=window.db||{},s=d.settings||{},t=d.v12?.tenant||{},u=window.currentUser;return JSON.stringify({school:String(s.schoolCode||t.schoolId||''),endpoint:String(window.SchoolSyncProfileCore?.config(d)?.endpoint||s.syncUrl||s.syncApiUrl||s.syncV6?.endpoint||t.endpoint||''),logged:!!u,pending:!!s.setupRegistration323||!!s.setupRegistrationReceipt||!!d._localSyncAck317?.operations?.some(o=>!['Acknowledged','Skipped'].includes(o.status))||!!d._localSyncAck317?.groups?.some(g=>!g.completed),actorKey:JSON.stringify([u?.id,u?.username,u?.role,u?.active,u?.branchId,u?.passwordVersion,u?.sessionVersion]),manager:!!window.SchoolHybridCore435?.manager(u),locked:!!window.SchoolEntryIsolation?.locked?.(),demo:!!window.SchoolEntryIsolation?.demo||s.demoOffline===true,linked:t.registered===true||s.workspaceOfficialAuthenticated===true||!!s.offlineAccount?.username,records:['students','staff','invoices','financialVouchers','payments','grades','monthlyAssessments'].some(k=>(d[k]||[]).some(x=>x&&!x.demo&&!x.sample&&!x.seed))});})()";
            if (action.StartsWith("wifi-", StringComparison.Ordinal)) stateCode = "(function(){const d=window.db||{},s=d.settings||{},t=d.v12?.tenant||{},u=window.currentUser;return JSON.stringify({school:String(s.schoolCode||t.schoolId||''),endpoint:String(window.SchoolSyncProfileCore?.config(d)?.endpoint||s.syncUrl||s.syncApiUrl||s.syncV6?.endpoint||t.endpoint||''),logged:!!u,actorKey:JSON.stringify([u?.id,u?.username,u?.role,u?.active,u?.deletedAt,u?.branchId,u?.passwordVersion,u?.sessionVersion,u?.isFullAdmin]),manager:!!window.SchoolHybridCore435?.manager(u),demo:!!window.SchoolEntryIsolation?.demo||s.demoOffline===true});})()";
            var stateJson = await ReadUtf8JavaScriptAsync(stateCode);
            using var state = JsonDocument.Parse(stateJson); var s = state.RootElement;
            bool Flag(string key) => s.TryGetProperty(key, out var x) && x.ValueKind == JsonValueKind.True;
            if (!Current() || Flag("demo")) throw new InvalidOperationException("شبكة المدرسة غير متاحة للبيانات التجريبية.");
            var school = WorkspacePolicy.Text(s, "school");
            object result;
            using var deadline = new CancellationTokenSource();
            if (action is "login-profile" or "parent-login-profile487" or "school-login-profile489" or "login-check")
            {
                // This lookup receives only a school code, never login credentials.
                foreach (var property in q.EnumerateObject())
                    if (property.Name is not ("action" or "schoolId")) throw new InvalidDataException("طلب اتصال المدرسة يحتوي حقولاً غير مسموحة.");
                var requested = HybridProfile435.NormalizeSchoolCode(WorkspacePolicy.Text(q, "schoolId"));
                if (!System.Text.RegularExpressions.Regex.IsMatch(requested, "^SCH-[A-Z2-9]{6,24}$")) throw new InvalidDataException("أدخل رمز المدرسة الصحيح.");
                var isolatedSchool489 = action == "school-login-profile489";
                var isolatedParent487 = action == "parent-login-profile487" || isolatedSchool489;
                if (isolatedParent487 && (!isolatedSchool489 && OperatingSystem.IsWindows() || Flag("logged") || Flag("demo")))
                    throw new InvalidOperationException("تبديل المدارس متاح لولي الأمر بعد الخروج في تطبيق الجوال فقط.");
                var saved = HybridProfileStore435.Read(requested);
                var profile = saved is null ? PackagedSchoolConnection435.ForSchool(requested) : PackagedSchoolConnection435.RefreshRoutes(saved);
                if (Flag("logged")) throw new InvalidOperationException("سجّل الخروج قبل تغيير اتصال الدخول.");
                if (!isolatedParent487 && (Flag("locked") || Flag("records") || Flag("linked") || Flag("pending")) && requested != school)
                    throw new InvalidOperationException("الجهاز يحتوي مدرسة أخرى؛ لم تتغير بياناته أو وجهته.");
                SchoolDirectory449.Lookup? lookup449 = null;
                if (profile is null)
                {
                    // Only the compiled publisher root or its school-specific host
                    // delegation may authorize discovery. No password is involved.
                    deadline.CancelAfter(TimeSpan.FromSeconds(12));
                    lookup449 = await SchoolDirectory449.ResolveAsync(requested, deadline.Token);
                    if (!Current() || await ReadUtf8JavaScriptAsync(stateCode) != stateJson)
                        throw new InvalidOperationException("تغيّرت جلسة المدرسة أثناء البحث عن اتصالها؛ أعد الدخول.");
                    profile = lookup449.Profile;
                }
                if (profile is null)
                    result = new { ok = true, ready = false, schoolId = requested, profile = (object?)null, directoryLookup = true,
                        directoryStatus = lookup449?.Status ?? "SCHOOL_ROUTE_NOT_FOUND",
                        message = lookup449?.Status == "SCHOOL_DIRECTORY_UNAVAILABLE"
                            ? "تعذر التحقق من اتصال المدرسة الآن. راجع الشبكة المحلية أو VPN ثم أعد المحاولة؛ لم تُرسل كلمة المرور."
                            : "لم يُعثر على اتصال معتمد لهذه المدرسة. تأكد من الإنترنت أو شبكة المدرسة، واطلب من الإدارة التأكد من تفعيل الدخول عن بُعد. لم تُرسل بيانات الدخول." };
                else
                {
                    var preparedRoute = "remembered";
                    if (Flag("logged")) throw new InvalidOperationException("سجّل الخروج قبل تغيير اتصال الدخول.");
                    if (!isolatedParent487 && (Flag("locked") || Flag("records") || Flag("linked") || Flag("pending")) && requested != school)
                        throw new InvalidOperationException("الجهاز يحتوي مدرسة أخرى؛ لم تتغير بياناته أو وجهته.");
                    // A second-school lookup validates only its public route. Account
                    // proof and an isolated file remain mandatory before mounting it.
                    var currentEndpoint = isolatedParent487 ? saved?.LocalEndpoint ?? "" : WorkspacePolicy.Text(s, "endpoint");
                    if (saved?.IsPrivateEndpoint(currentEndpoint) == true) currentEndpoint = saved.LocalEndpoint;
                    SchoolLoginCard462.AssertBinding(profile, saved, isolatedParent487 ? requested : school, currentEndpoint,
                        isolatedParent487 ? saved is not null : Flag("locked") || Flag("records") || Flag("linked") || Flag("pending"),
                        isolatedParent487 ? saved is not null : Flag("linked") || Flag("pending"));
                    if (!isolatedParent487 && (Flag("linked") || Flag("pending")) && currentEndpoint != profile.LocalEndpoint)
                        throw new InvalidOperationException("هذه المدرسة مرتبطة بخادم مختلف؛ لم يُحوّل اتصالها تلقائيًا.");
                    if (saved is null)
                    {
                        // Installed metadata and the verified publisher signature both
                        // authorize the exact LAN/VPN/relay routes. A signed directory
                        // profile must not be treated as an unsigned manual login card:
                        // that would block the first Store login outside the school LAN.
                        // Every selected route must still prove the school's identity.
                        deadline.CancelAfter(TimeSpan.FromSeconds(20));
                        var delegatedHost492 = SchoolHostRoute492.IsHostProof(lookup449?.Attestation);
                        if (delegatedHost492)
                        {
                            if (lookup449?.DiscoveryEndpoint is null)
                                throw new InvalidDataException("إثبات خادم المدرسة يحتاج مسار اكتشاف مباشر موثق؛ لم تُرسل كلمة المرور.");
                            await HybridHttpTransport435.VerifyFirstCandidate459Async(profile, lookup449.DiscoveryEndpoint,
                                lookup449.DiscoveryVpn, deadline.Token, requireCompleteProfile: true);
                            preparedRoute = lookup449.DiscoveryVpn ? "private" : "local";
                        }
                        else preparedRoute = lookup449?.Profile is not null
                            ? await HybridHttpTransport435.VerifyPublishedPrimary468Async(profile, deadline.Token)
                            : await HybridHttpTransport435.VerifyPackagedPrimaryAsync(profile, deadline.Token);
                        if (!Current() || await ReadUtf8JavaScriptAsync(stateCode) != stateJson)
                            throw new InvalidOperationException("تغيّرت جلسة المدرسة أثناء تجهيز الاتصال؛ أعد الدخول.");
                        if (lookup449?.Attestation is not null) _ = SchoolHostRoute492.VerifyAny(lookup449.Attestation, requested);
                        HybridProfileStore435.Save(profile);
                        if (delegatedHost492)
                            HybridHttpTransport435.RememberFirstRoute459(profile, lookup449!.DiscoveryEndpoint!, lookup449.DiscoveryVpn);
                        if (lookup449?.Profile is not null && !string.IsNullOrEmpty(profile.PrivateEndpoint)) SchoolApprovedAlias459.Confirm(profile);
                    }
                    else if (profile != saved)
                    {
                        if (!Current() || await ReadUtf8JavaScriptAsync(stateCode) != stateJson)
                            throw new InvalidOperationException("تغيّرت جلسة المدرسة أثناء تحديث مساراتها؛ أعد الدخول.");
                        // Add only installed-package routes with the same saved trust.
                        // No probe is needed to reopen an already authenticated offline school.
                        HybridProfileStore435.Save(profile);
                    }
                    // A remembered connection needs no internet probe to reopen cached data.
                    if (action == "login-check")
                    {
                        deadline.CancelAfter(TimeSpan.FromSeconds(25));
                        var refreshed450 = await SchoolRouteRefresh450.PrepareAsync(profile, deadline.Token);
                        if (!Current() || await ReadUtf8JavaScriptAsync(stateCode) != stateJson)
                            throw new InvalidOperationException("تغيّرت جلسة المدرسة أثناء تحديث مسارها؛ لم تتغير البيانات.");
                        if (refreshed450 != profile)
                        {
                            SchoolLoginCard462.AssertBinding(refreshed450, saved, school, currentEndpoint,
                                Flag("locked") || Flag("records") || Flag("linked") || Flag("pending"), Flag("linked") || Flag("pending"));
                            SchoolRouteRefresh450.AssertFreshForSave(profile, refreshed450);
                            HybridProfileStore435.Save(refreshed450);
                            profile = refreshed450;
                        }
                        var checkedRoute = await HybridHttpTransport435.CheckSchoolAsync(profile, deadline.Token);
                        result = new { ok = true, ready = true, profile, schoolId = requested, route = checkedRoute, remoteConfigured = profile.CloudEndpoint.Length > 0 || !string.IsNullOrEmpty(profile.PrivateEndpoint), cloudReplicaReady = false };
                    }
                    else result = new { ok = true, profile, schoolId = requested, route = preparedRoute, cloudReplicaReady = false };
                }
            }

            else if (action == "setup-profile449")
            {
                foreach (var property in q.EnumerateObject())
                    if (property.Name is not ("action" or "schoolId")) throw new InvalidDataException("طلب تجهيز المدرسة يحتوي حقولًا غير مسموحة.");
                if (!Flag("logged") || !Flag("manager"))
                    throw new InvalidOperationException("تجهيز اتصال المدرسة متاح للمدير الحالي فقط.");
                var requested = HybridProfile435.NormalizeSchoolCode(WorkspacePolicy.Text(q, "schoolId"));
                if (requested != school) throw new InvalidOperationException("طلب التجهيز يخص مدرسة أخرى؛ لم تتغير البيانات.");
                // Only installation metadata validated by native code is a trust
                // source here. The JS marker/profile never authorizes an endpoint.
                var profile = PackagedSchoolConnection435.ForSchool(requested)
                    ?? throw new InvalidOperationException("لم يوجد إعداد موثوق لهذه المدرسة في التثبيت الحالي.");
                var previous = HybridProfileStore435.Read(requested);
                var setupEndpoint = WorkspacePolicy.Text(s, "endpoint");
                // Only the alias from the installed, validated school profile can resume its original receipt.
                if (profile.IsPrivateEndpoint(setupEndpoint)) setupEndpoint = profile.LocalEndpoint;
                SchoolLoginCard462.AssertBinding(profile, previous, school, setupEndpoint, true, true);
                deadline.CancelAfter(TimeSpan.FromSeconds(20));
                var route = await HybridHttpTransport435.VerifyLoginCard462Async(profile, deadline.Token);
                if (!Current() || await ReadUtf8JavaScriptAsync(stateCode) != stateJson)
                    throw new InvalidOperationException("تغيّر حساب المدير أو مساحة المدرسة أثناء تجهيز الاتصال.");
                HybridProfileStore435.Save(profile);
                if (!string.IsNullOrEmpty(profile.PrivateEndpoint)) SchoolApprovedAlias459.Confirm(profile);
                result = new { ok = true, profile, schoolId = requested, route, cloudReplicaReady = false };
            }
            else if (action is "login-card" or "parent-login-card488" or "school-login-card489" or "pair-card")
            {
                var isolatedSchool489 = action == "school-login-card489";
                var isolatedParent488 = action == "parent-login-card488" || isolatedSchool489;
                if (isolatedParent488 && (!isolatedSchool489 && OperatingSystem.IsWindows() || Flag("logged") || Flag("demo")))
                    throw new InvalidOperationException("بطاقة مدرسة أخرى متاحة بعد الخروج في تطبيق الجوال فقط.");
                if (action == "login-card" && Flag("logged")) throw new InvalidOperationException("سجّل الخروج قبل استخدام رمز دخول المدرسة.");
                if (action == "pair-card" && (!Flag("logged") || !Flag("manager")))
                    throw new InvalidOperationException("تهيئة رمز اتصال المدرسة متاحة للمدير الحالي فقط.");
                foreach (var property in q.EnumerateObject())
                    if (property.Name is not ("action" or "card")) throw new InvalidDataException("طلب رمز المدرسة يحتوي حقولًا غير مسموحة.");
                // Reparse the exact public code in native code, not a JS approval flag or discovered pin.
                var profile = SchoolLoginCard462.Parse(WorkspacePolicy.Text(q, "card"));
                var previous = HybridProfileStore435.Read(profile.SchoolId);
                // A second school's public card never changes the mounted database or its Outbox endpoint.
                SchoolLoginCard462.AssertBinding(profile, previous, isolatedParent488 ? profile.SchoolId : school,
                    isolatedParent488 ? previous?.LocalEndpoint ?? "" : WorkspacePolicy.Text(s, "endpoint"),
                    isolatedParent488 ? previous is not null : Flag("logged") || Flag("locked") || Flag("records") || Flag("linked") || Flag("pending"),
                    isolatedParent488 ? previous is not null : Flag("linked") || Flag("pending"));
                deadline.CancelAfter(TimeSpan.FromSeconds(20));
                var route = await HybridHttpTransport435.VerifyLoginCard462Async(profile, deadline.Token);
                if (!Current() || await ReadUtf8JavaScriptAsync(stateCode) != stateJson)
                    throw new InvalidOperationException("تغيّرت جلسة المدرسة أثناء فحص الرمز؛ لم يُحفظ اتصال جديد.");
                HybridProfileStore435.Save(profile);
                if (!string.IsNullOrEmpty(profile.PrivateEndpoint)) SchoolApprovedAlias459.Confirm(profile);
                result = new { ok = true, profile, schoolId = profile.SchoolId, route, cloudReplicaReady = false };
            }
            else if (action == "pair")
            {
                if (!q.TryGetProperty("profile", out var encoded)) throw new InvalidDataException("ملف الاتصال العام مفقود.");
                var profile = HybridProfile435.Parse(encoded.GetRawText());
                var existing = HybridProfileStore435.Read(profile.SchoolId);
                if (Flag("logged") && !Flag("manager")) throw new InvalidOperationException("تغيير اتصال جهاز مسجل متاح للمدير فقط.");
                if ((Flag("locked") || Flag("records") || Flag("linked") || Flag("logged")) && profile.SchoolId != school)
                    throw new InvalidOperationException("الجهاز يحتوي مساحة مدرسة أخرى؛ لم يتغير الربط.");
                if (Flag("linked") && (existing is null || existing.AuthorityId != profile.AuthorityId || WorkspacePolicy.Text(s, "endpoint") != profile.LocalEndpoint))
                    throw new InvalidOperationException("مدرسة مرتبطة بخادم آخر. تغيير سلطة البيانات يحتاج نقلًا متحققًا، وليس بطاقة اتصال.");
                if (existing != null && (existing.AuthorityId != profile.AuthorityId || existing.LocalEndpoint != profile.LocalEndpoint))
                    throw new InvalidOperationException("سلطة المدرسة الحالية لا تطابق بطاقة الاتصال الجديدة.");
                // This is a trust-on-first-use pairing decision. Confirm the fingerprint
                // through the manager's own public connection file, never a discovered SSID.
                var approved = await LocalizedAlert742("اعتماد خادم المدرسة المحلي", "المدرسة: " + profile.SchoolId + "\nالعنوان: " + profile.LocalEndpoint + "\nالشبكة الخاصة: " + (profile.PrivateEndpoint ?? "غير مضافة") + "\nرابط الوسيط المفوض: " + (profile.CloudEndpoint.Length == 0 ? "غير مضاف" : profile.CloudEndpoint) + "\nبصمة الشهادة:\n" + profile.CertificateSha256 + "\nاعتمد الملف فقط إذا استلمته مباشرة من مدير مدرستك. لا تُرسل كلمة المرور في هذه الخطوة.", "اعتماد وفحص", "إلغاء");
                if (!approved || !Current()) throw new InvalidOperationException("أُلغي ربط الشبكة؛ لم تتغير بيانات المدرسة.");
                // First pairing and route changes require proof from the pinned LOCAL primary.
                // A public-HTTPS relay alone cannot vouch for the primary's identity.
                deadline.CancelAfter(TimeSpan.FromSeconds(20));
                await HybridHttpTransport435.VerifyLocalAsync(profile, deadline.Token);
                var route = "local";
                if (profile.CloudEndpoint.Length > 0 && existing?.CloudEndpoint != profile.CloudEndpoint)
                    await HybridHttpTransport435.VerifyCloudAsync(profile, deadline.Token);
                if (!Current() || await ReadUtf8JavaScriptAsync(stateCode) != stateJson)
                    throw new InvalidOperationException("تغيرت جلسة المدرسة أثناء فحص الاتصال؛ أعد الربط.");
                HybridProfileStore435.Save(profile);
                result = new { ok = true, profile, route, schoolId = profile.SchoolId, cloudReplicaReady = false };
            }
            else if (action == "internet-only")
            {
                if (!Flag("logged") || !Flag("manager")) throw new InvalidOperationException("تغيير وضع المزامنة متاح لمدير المدرسة فقط.");
                var profile = HybridProfileStore435.Read(school)
                    ?? throw new HybridConnectionProblem436("INTERNET_ROUTE_REQUIRED","جهّز قناة الإنترنت الموثقة للمدرسة أولًا؛ لم يتغير اتصالها الحالي.");
                if (WorkspacePolicy.Text(s,"endpoint") != profile.LocalEndpoint)
                    throw new InvalidOperationException("وجهة المساحة لا تطابق خادم المدرسة المعتمد.");
                deadline.CancelAfter(TimeSpan.FromSeconds(20));
                var route = await HybridHttpTransport435.VerifyInternet461Async(profile,deadline.Token);
                if (!Current() || await ReadUtf8JavaScriptAsync(stateCode) != stateJson)
                    throw new InvalidOperationException("تغير حساب أو مساحة المدرسة أثناء فحص قناة الإنترنت.");
                HybridInternetPolicy461.SaveVerified(profile,Current);
                HybridHttpTransport435.InvalidateRoutes436();
                result = new { ok=true,profile,route,schoolId=school,internetOnly=true,cloudReplicaReady=false };
            }
            else if (action is "read" or "probe")
            {
                deadline.CancelAfter(TimeSpan.FromSeconds(20));
                var profile = HybridProfileStore435.Read(school);
                var route = action == "probe" && profile != null ? await HybridHttpTransport435.VerifyAsync(profile, deadline.Token) : "";
                result = new { ok = true, profile, route, schoolId = school, cloudReplicaReady = false };
            }
            else
            {
                if (!Flag("manager")) throw new InvalidOperationException("تشغيل شبكة الكمبيوتر متاح لمدير المدرسة فقط.");
                async Task<bool> CurrentManager497() => Current() && await ReadUtf8JavaScriptAsync(stateCode) == stateJson && Current();
                if (!await CurrentManager497()) throw new InvalidOperationException("تغيرت جلسة مدير المدرسة؛ لم يتغير إعداد الشبكة.");
#if WINDOWS
                if (action == "wifi-start") {
                    var approved = await LocalizedAlert742("تشغيل شبكة المدرسة", "سيبث الكمبيوتر شبكة لخدمات المدرسة. أبقِ الكمبيوتر والبرنامج يعملان وأوقف Mobile Hotspot إن كان مفعلاً. لا يبدأ هذا الإجراء قاعدة البيانات أو خدمة المزامنة تلقائيًا.", "تشغيل", "إلغاء");
                    if (!approved || !Current() || await ReadUtf8JavaScriptAsync(stateCode) != stateJson) throw new InvalidOperationException("أُلغي تشغيل الشبكة أو تغير حساب المدير.");
                    result = new { ok = true, wifi = await SchoolLanNetwork435.StartAsync(school, WorkspacePolicy.Text(q, "ssid"), WorkspacePolicy.Text(q, "password")) };
                } else if (action == "wifi-save") {
                    if (!Current() || await ReadUtf8JavaScriptAsync(stateCode) != stateJson) throw new InvalidOperationException("تغير حساب المدير؛ لم تُحفظ إعدادات الشبكة.");
                    result = new { ok = true, wifi = await SchoolLanNetwork435.SaveSettingsAsync(school, WorkspacePolicy.Text(q, "ssid"), WorkspacePolicy.Text(q, "password")) };
                } else if (action == "wifi-credentials") {
                    var network = await SchoolLanNetwork435.StatusAsync(school);
                    using var state497 = JsonDocument.Parse(JsonSerializer.Serialize(network));
                    if (state497.RootElement.TryGetProperty("running", out var running497) && running497.ValueKind == JsonValueKind.True &&
                        WorkspacePolicy.Text(state497.RootElement, "runningSchoolId") != school)
                        throw new InvalidOperationException("الشبكة الجارية تخص مساحة مدرسة أخرى؛ لم تُعرض بيانات اتصالها.");
                    var saved = await SchoolWifiSettingsStore435.ReadAsync(school) ?? throw new InvalidOperationException("لا توجد إعدادات شبكة محفوظة لهذه المدرسة.");
                    if (!await CurrentManager497()) throw new InvalidOperationException("تغير حساب المدير؛ لم تُعرض معلومات الاتصال.");
                    await DisplayAlertAsync(SchoolUiLanguage742.Text("معلومات الشبكة المحلية"), SchoolUiLanguage742.Text("اسم الشبكة: ") + saved.Ssid + SchoolUiLanguage742.Text("\nكلمة الشبكة: ") + saved.Password + SchoolUiLanguage742.Text("\n\nهذه كلمة شبكة الجهاز، وليست كلمة حساب المدرسة."), SchoolUiLanguage742.Text("إغلاق"));
                    result = new { ok = true, wifi = await SchoolLanNetwork435.StatusAsync(school) };
                } else if (action == "wifi-settings") {
                    if (!await CurrentManager497()) throw new InvalidOperationException("تغير حساب المدير؛ لم تفتح الإعدادات.");
                    if (!await Microsoft.Maui.ApplicationModel.Launcher.Default.OpenAsync(new Uri("ms-settings:network-wifi")))
                        throw new InvalidOperationException("تعذر فتح إعدادات شبكة Windows؛ افتحها من قائمة ابدأ.");
                    result = new { ok = true, wifi = await SchoolLanNetwork435.StatusAsync(school) };
                } else result = new { ok = true, wifi = action == "wifi-stop" ? await SchoolLanNetwork435.StopAsync(school) : await SchoolLanNetwork435.StatusAsync(school) };
#elif ANDROID
                if (action == "wifi-start") {
                    if (WorkspacePolicy.Text(q, "ssid").Length > 0 || WorkspacePolicy.Text(q, "password").Length > 0)
                        throw new SchoolHotspotException497("HOTSPOT_CUSTOM_UNSUPPORTED497", "يولّد Android اسم الشبكة وكلمتها؛ لا يدعم هذا المسار حفظ إعدادات بث مخصصة.", await SchoolLocalHotspot497.StatusAsync(school));
                    var approved = await LocalizedAlert742("إنشاء شبكة محلية", "سيطلب التطبيق من Android شبكة محلية بلا مشاركة إنترنت، ويولّد النظام اسمها وكلمتها. خادم البيانات يبقى على الكمبيوتر الذي ينضم إليها. إنشاء الشبكة لا يشغّل خادمًا على الهاتف؛ ولم يُتحقق من مسار هذا الهاتف المضيف إلى الكمبيوتر. افحص اتصال خدمة المدرسة بعد ربط الأجهزة؛ المزامنة لا تصبح جاهزة بمجرد إنشاء الشبكة.", "إنشاء", "إلغاء");
                    if (!approved || !await CurrentManager497()) throw new InvalidOperationException("أُلغي طلب الشبكة أو تغير حساب المدير؛ لم يبدأ الإنشاء.");
                    // The controller owns serialization of this asynchronous OS
                    // request. Status/stop must remain available while it is pending.
                    var starting497 = SchoolLocalHotspot497.StartAsync(school, CurrentManager497);
                    _hybridGate435.Release(); gateHeld497 = false;
                    result = new { ok = true, wifi = await starting497 };
                } else if (action == "wifi-stop") result = new { ok = true, wifi = await SchoolLocalHotspot497.StopAsync(school, CurrentManager497) };
                else if (action == "wifi-save") throw new SchoolHotspotException497("HOTSPOT_CUSTOM_UNSUPPORTED497", "يولّد Android معلومات الشبكة عند تشغيلها؛ لا تُحفظ كلمة شبكة في بيانات المدرسة.", await SchoolLocalHotspot497.StatusAsync(school));
                else if (action == "wifi-credentials") {
                    if (!await CurrentManager497()) throw new InvalidOperationException("تغير حساب المدير؛ لم تُعرض معلومات الاتصال.");
                    var credentials = SchoolLocalHotspot497.Credentials(school);
                    await DisplayAlertAsync(SchoolUiLanguage742.Text("معلومات الشبكة المحلية"), SchoolUiLanguage742.Text("اسم الشبكة: ") + credentials.Ssid + SchoolUiLanguage742.Text("\nكلمة الشبكة: ") + credentials.Password + SchoolUiLanguage742.Text("\n\nانضم بالأجهزة من إعدادات Wi-Fi ثم افحص خدمة الكمبيوتر. هذه شبكة محلية بلا إنترنت؛ خادم المدرسة يبقى على الكمبيوتر، ومسار الهاتف الذي يبث الشبكة إليه غير متحقق."), SchoolUiLanguage742.Text("إغلاق"));
                    result = new { ok = true, wifi = await SchoolLocalHotspot497.StatusAsync(school) };
                } else if (action == "wifi-settings") {
                    await SchoolLocalHotspot497.OpenSettingsAsync(school, CurrentManager497);
                    result = new { ok = true, wifi = await SchoolLocalHotspot497.StatusAsync(school) };
                } else result = new { ok = true, wifi = await SchoolLocalHotspot497.StatusAsync(school) };
#else
                throw new InvalidOperationException("إنشاء الشبكة يحتاج تطبيق Windows أو Android؛ المتصفح لا يملك صلاحية تشغيلها.");
#endif
            }
            if (Current()) await view.EvaluateJavaScriptAsync("window.SchoolHybrid435?.receive(" + JsonSerializer.Serialize(id) + "," + JsonSerializer.Serialize(result) + ");'';");
        }
        catch (Exception e)
        {
#if ANDROID
            if (e is SchoolHotspotException497 hotspot497) {
                if (Current()) await view.EvaluateJavaScriptAsync("window.SchoolHybrid435?.receive(" + JsonSerializer.Serialize(id) + "," + JsonSerializer.Serialize(new { ok = false, code = hotspot497.Code, message = hotspot497.Message, wifi = hotspot497.State }) + ");'';");
                return;
            }
#endif
            var failure = HybridConnectionProblem436.Describe(e);
            var message = e is InvalidOperationException or InvalidDataException ? e.Message : failure.Message;
            if (Current()) await view.EvaluateJavaScriptAsync("window.SchoolHybrid435?.receive(" + JsonSerializer.Serialize(id) + "," + JsonSerializer.Serialize(new { ok = false, code = failure.Code, message }) + ");'';");
        }
        finally { if (gateHeld497) _hybridGate435.Release(); }
    }
}
