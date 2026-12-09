using System;
using System.IO;
using System.Text;
using System.Text.Json;
using System.Threading.Tasks;
using Microsoft.Maui.Storage;

namespace SchoolManagement.Mobile;

public sealed partial class MainPage
{
    private const string ManagerSelection720 = "school.workspace.manager-file.v720";
    private static string SelectedManagerFile720(string school)
    {
        if (!WorkspacePolicy.ValidSchool(school)) return "";
        var file = Preferences.Default.Get(ManagerSelection720, "");
        if (!System.Text.RegularExpressions.Regex.IsMatch(file, "^school-manager720-" + school.ToUpperInvariant() + "-[0-9a-f]{64}\\.json$")) return "";
        var path = Path.Combine(SchoolStorage.AppDataDirectory, file);
        return File.Exists(Path.ChangeExtension(path, ".db3")) || File.Exists(path) ? file : "";
    }
    private static string ManagerAliasKey720(string school,string username) =>
        "school.workspace.manager-alias.v720."+WorkspacePolicy.AccountFile495(school,username);
    private static void RememberManagerFile720(string file,string school,string username,string id)
    {
        if(id.Length>0 && WorkspacePolicy.ValidSchool(school) && file==WorkspacePolicy.ManagerFile720(school,id))
            Preferences.Default.Set(ManagerAliasKey720(school,username),id);
    }
    private static string SelectedSchool720()
    {
        var school = Preferences.Default.Get("school.workspace.selected-school.v289", "");
        return SelectedManagerFile720(school).Length > 0 ? school.ToUpperInvariant() :
            WorkspacePolicy.SelectedSchool495(SchoolStorage.AppDataDirectory, school, Preferences.Default.Get("school.workspace.selected-account.v495", ""), OperatingSystem.IsWindows());
    }
    // Selection metadata has a distinct type and token. It is never handed to
    // a save method as a complete school snapshot.
    private sealed record WorkspaceSelection723(string File, JsonElement? Metadata = null,
        string CacheHash = "", string CacheToken723 = "", bool UnclaimedSetup = false)
    {
        internal bool Exists => Metadata is not null;
        internal bool Projected => CacheToken723.Length > 0;
    }
    private WorkspaceSelection723 ReadWorkspaceSelection723(string file, bool project = true)
    {
#if ANDROID
        if (project)
        {
            var path = SchoolSqliteWorkspaceStore.DatabasePath(SchoolStorage.AppDataDirectory, file);
            var selected = SchoolSqliteWorkspaceStore.ReadSelectionMetadata723(path);
            if (selected is not null)
            {
                var root = selected.Metadata;
                if (root.ValueKind != JsonValueKind.Object ||
                    !string.Equals(WorkspacePolicy.School(root), selected.SchoolId, StringComparison.OrdinalIgnoreCase) ||
                    WorkspacePolicy.Demo(root) != selected.IsDemo)
                    throw new InvalidDataException("هوية وصف المدرسة لا تطابق ملفها المحفوظ.");
                var unclaimed = false;
                if (file == WorkspacePolicy.OfficialFile && !WorkspacePolicy.Official(root) && !WorkspacePolicy.Demo(root))
                {
                    // The pristine setup fingerprint requires the exact small
                    // database. A large/claimed school can never be a setup shell.
                    try
                    {
                        var small = SchoolSqliteWorkspaceStore.TryRead(path, 512 * 1024);
                        if (small is { Length: > 0 })
                        { using var setup = JsonDocument.Parse(small); unclaimed = WorkspacePolicy.UnclaimedSetup495(setup.RootElement); }
                    }
                    catch (SchoolSqliteWorkspaceStore.HydrationLimit387Exception) { unclaimed = false; }
                }
                var witness = JsonSerializer.SerializeToUtf8Bytes(new { kind = "selection723", file,
                    school = selected.SchoolId, demo = selected.IsDemo, snapshot = selected.SnapshotSha });
                var token = Convert.ToHexString(System.Security.Cryptography.SHA256.HashData(witness)).ToLowerInvariant();
                return new(file, root, CacheToken723: token, UnclaimedSetup: unclaimed);
            }
        }
#endif
        var bytes = ReadWorkspaceBytes292(file);
        if (bytes is not { Length: > 0 }) return new(file);
        using var data = JsonDocument.Parse(bytes);
        return new(file, data.RootElement.Clone(), WorkspaceHash292(bytes),
            UnclaimedSetup: file == WorkspacePolicy.OfficialFile && WorkspacePolicy.UnclaimedSetup495(data.RootElement));
    }
    // Scoped account caches retain their established full-data response and
    // credential/scope checks. Only manager caches use the new metadata handoff.
    private WorkspaceSelection723 FullSelection723(WorkspaceSelection723 selected)
        => selected.Projected ? ReadWorkspaceSelection723(selected.File, project: false) : selected;

    // Existing workspaces are mounted in place: never copy a newer secondary
    // school over the original installation, or replace a target's local outbox.
    private WorkspaceSelection723 ReadSchoolWorkspace489(string school, string username, bool administrative = false)
    {
        var shared = ReadSchoolShared489(school);
        var verifiedAccount = _verifiedOfficialSchool == school &&
            string.Equals(_verifiedOfficialUser, username, StringComparison.OrdinalIgnoreCase);
        var verifiedManager = verifiedAccount && _verifiedOfficialManager495;
        if (!verifiedAccount || verifiedManager)
        {
            var remembered=Preferences.Default.Get(ManagerAliasKey720(school,username),"");
            if(remembered.Length>0)
            {
                var rememberedFile=WorkspacePolicy.ManagerFile720(school,remembered);
                var cached=ReadWorkspaceSelection723(rememberedFile);
                if(cached.Metadata is { } cachedData723)
                {
                    if(WorkspacePolicy.School(cachedData723)==school && WorkspacePolicy.ManagerId720(cachedData723,username)==remembered)
                        return cached;
                }
            }
        }
        var legacyScoped = false;
        if (shared.Metadata is { } existing)
        {
            if (!verifiedAccount || verifiedManager)
            {
                var id = WorkspacePolicy.ManagerId720(existing, username);
                if (id.Length > 0)
                {
                    var managerFile = WorkspacePolicy.ManagerFile720(school, id);
                    var own = ReadWorkspaceSelection723(managerFile);
                    if (own.Metadata is { } ownData723)
                    {
                        if (WorkspacePolicy.School(ownData723) != school || WorkspacePolicy.ManagerId720(ownData723,username) != id)
                            throw new InvalidDataException("هوية مساحة المدير المحفوظة لا تطابق الحساب.");
                        return own;
                    }
                    var owner = WorkspacePolicy.ManagerOwner720(existing);
                    if (owner.Length > 0 && owner != id) return new(managerFile);
                }
            }
            // After SchoolData is removed, startup can regenerate an unclaimed
            // setup shell for the installer's school. Preserve that file and
            // mount the authenticated school in its standard named workspace.
            var unclaimedSetup = shared.File == WorkspacePolicy.OfficialFile && shared.UnclaimedSetup;
            if (verifiedManager && (unclaimedSetup ||
                shared.File == WorkspacePolicy.OfficialFile && administrative &&
                !WorkspacePolicy.ManagementAccount495(existing, username)))
                return new(WorkspacePolicy.SchoolFile(school));
            // A freshly authenticated manager may open an independent named
            // school cache if the primary cache belongs to a different account.
            // The old primary is NEVER written or merged; a named conflict is
            // still refused. The caller must explicitly confirm this case.
            // Fresh server authority takes precedence over an older cached role.
            // An offline manager may still reopen its intact cache when there
            // is no newer proof for this exact account and school.
            if (!unclaimedSetup && (!verifiedAccount || verifiedManager) && WorkspacePolicy.ManagementAccount495(existing, username)) return shared;
            if (!administrative) legacyScoped = WorkspacePolicy.AccountCache495(existing, school, username);
            if (administrative)
            {
                if (!verifiedManager) throw new InvalidDataException("لم يؤكد خادم المدرسة صلاحية الإدارة لهذا الحساب.");
                return shared;
            }
        }
        else if (administrative)
        {
            if (!verifiedManager) throw new InvalidDataException("لم يؤكد خادم المدرسة صلاحية الإدارة لهذا الحساب.");
            return shared;
        }
        var file = WorkspacePolicy.AccountFile495(school, username);
        var account = ReadWorkspaceSelection723(file, project: false);
        if (account.Metadata is { } accountData723)
        {
            if (!WorkspacePolicy.AccountCache495(accountData723, school, username))
                throw new InvalidDataException("نسخة الحساب غير مطابقة لاعتماده؛ احتُفظ بها وبعملياتها دون استبدال.");
            return account;
        }
        // An intact older scoped cache can still be reopened in place. A full
        // manager snapshot is never returned as a scoped role's writable cache.
        if (legacyScoped) return FullSelection723(shared);
        return new(file);
    }
    private WorkspaceSelection723 ReadSchoolShared489(string school)
    {
        var named = WorkspacePolicy.SchoolFile(school);
        var selected = ReadWorkspaceSelection723(named);
        if (selected.Metadata is { } data)
        {
            if (WorkspacePolicy.School(data) != school)
                throw new InvalidDataException("ملف المدرسة المحفوظ لا يطابق هويتها؛ لم تُستبدل البيانات.");
            return selected;
        }
        var primary = ReadWorkspaceSelection723(WorkspacePolicy.OfficialFile);
        if (primary.Metadata is { } root && WorkspacePolicy.School(root) == school && !WorkspacePolicy.Demo(root))
            return primary;
        return new(named);
    }

    private async Task HandleSchoolWorkspace489Async(string url)
    {
        var id = GetQueryValue(url, "id");
        var epoch = _workspaceEpoch; var file = WorkspaceFileName;
        var view = _webView; var generation = _documentReadiness313.Generation;
        bool Current() => epoch == _workspaceEpoch && file == WorkspaceFileName &&
            ReferenceEquals(view, _webView) && _documentReadiness313.IsCurrent(generation);
        if (_workspaceSwitchBusy || _loadLock.CurrentCount == 0 || _demoWorkspace)
            throw new InvalidOperationException("انتظر اكتمال الشاشة قبل اختيار مدرسة أخرى.");
        if (NormalizeJavaScriptString(await view.EvaluateJavaScriptAsync("String(!!window.currentUser)")) == "true" || !Current())
            throw new InvalidOperationException("سجّل الخروج قبل الدخول إلى مدرسة أخرى.");

        if (url.StartsWith("schoolapp://workspace-school-read489?", StringComparison.OrdinalIgnoreCase))
        {
            var school = GetQueryValue(url, "schoolId").Trim().ToUpperInvariant();
            var username = GetQueryValue(url, "username").Trim();
            if (!WorkspacePolicy.ValidSchool(school) || username.Length is < 1 or > 160)
                throw new InvalidDataException("رمز المدرسة أو اسم المستخدم غير صالح.");
            // First hosted login starts with an empty-cache probe, not a data
            // admission. Never expose or mount an unadmitted local snapshot.
#if WINDOWS
            try { await Task.Run(() => SchoolDataBinding476.RequireWorkspaceSchool489(school)); }
            catch (SchoolDeviceApprovalRequired476) when (GetQueryValue(url, "administrative") != "true" &&
                !SchoolStorage.RecoveredWorkspace387 &&
                SchoolDataBinding476.MayAuthenticateHosted588(school))
            {
                if (!Current()) throw new InvalidOperationException("تغيّرت جلسة الجهاز؛ أعد اختيار المدرسة.");
                // No data read, no file created, and no grant written here.
                // The native verified HTTPS login must admit the school before
                // the subsequent administrative read or workspace commit.
                var empty = new { ok = true, workspaceFile = WorkspacePolicy.AccountFile495(school, username), remoteAuthenticationRequired636 = true };
                await view.EvaluateJavaScriptAsync("window.SchoolWorkspaceEntry?.receive(" + JsonSerializer.Serialize(id) + "," + JsonSerializer.Serialize(empty) + ");");
                return;
            }
#else
            await Task.Run(() => SchoolDataBinding476.RequireWorkspaceSchool489(school));
#endif
            if (!Current()) throw new InvalidOperationException("تغيّرت جلسة الجهاز؛ أعد اختيار المدرسة.");
            var target = await Task.Run(() => ReadSchoolWorkspace489(school, username, GetQueryValue(url, "administrative") == "true"));
            if (!Current()) throw new InvalidOperationException("تغيّرت جلسة الجهاز أثناء قراءة المدرسة.");
            bool preservedAdministration575 = false;
            if (!target.Exists && target.File == WorkspacePolicy.SchoolFile(school) && GetQueryValue(url, "administrative") == "true")
            {
                var preserved = await Task.Run(() => ReadSchoolShared489(school));
                if (preserved.File == WorkspacePolicy.OfficialFile && preserved.Metadata is { } original)
                {
                    preservedAdministration575 = !preserved.UnclaimedSetup &&
                        !WorkspacePolicy.ManagementAccount495(original, username);
                }
            }
            if (!Current()) throw new InvalidOperationException("تغيّرت جلسة الجهاز أثناء قراءة المدرسة.");
            // Parse, hash and encode the exact cache away from the window's input thread.
            var response715 = await Task.Run(() =>
            {
                if (target.Metadata is not { } data)
                    return JsonSerializer.Serialize(new { ok = true, workspaceFile = target.File, preservedAdministration575 });
                if (!WorkspacePolicy.Account489(data, username))
                    return target.Projected
                        ? JsonSerializer.Serialize(new { ok = true, workspaceFile = target.File, cacheToken723 = target.CacheToken723 })
                        : JsonSerializer.Serialize(new { ok = true, workspaceFile = target.File, cacheHash = target.CacheHash });
                WorkspacePolicy.AssertSchoolAccount489(data, school, username);
                if (target.Projected)
                {
                    if (!WorkspacePolicy.ManagementAccount495(data, username))
                        throw new InvalidDataException("نوع حساب الإدارة المحفوظ تغيّر؛ احتُفظ بمساحته وعملياته دون استبدال.");
                    return JsonSerializer.Serialize(new { ok = true, workspaceFile = target.File,
                        cacheToken723 = target.CacheToken723, selectionMetadata723 = data });
                }
                return JsonSerializer.Serialize(new { ok = true, workspaceFile = target.File, cacheHash = target.CacheHash, database = data });
            });
            if (!Current()) throw new InvalidOperationException("تغيّرت جلسة الجهاز أثناء قراءة المدرسة.");
            await view.EvaluateJavaScriptAsync("window.SchoolWorkspaceEntry?.receive(" + JsonSerializer.Serialize(id) + "," + response715 + ");");
            return;
        }

        if (!url.StartsWith("schoolapp://workspace-school-login489?", StringComparison.OrdinalIgnoreCase))
            throw new InvalidOperationException("طلب مساحة مدرسة غير معروف.");
        _workspaceSwitchBusy = true;
        try
        {
#if ANDROID
            // Read only the envelope for a new large manager workspace. Its verified
            // data is staged under this command and epoch, never in one JS string.
            var text = await ReadUtf8JavaScriptAsync("(()=>{const v=window.__workspaceSchoolLogin489;if(!v?.streamDatabase721)return JSON.stringify(v);const {database,...header}=v;return JSON.stringify(header);})()");
#else
            var text = await ReadUtf8JavaScriptAsync("JSON.stringify(window.__workspaceSchoolLogin489)");
#endif
            if (!Current()) throw new InvalidOperationException("تغيّرت جلسة الدخول؛ أعد المحاولة.");
            using var transfer = JsonDocument.Parse(text); var value = transfer.RootElement;
#if ANDROID || WINDOWS
            if (value.TryGetProperty("stagedToken724", out _))
            {
                await MountNativeBootstrap724Async(value, view, Current);
                return;
            }
#endif
            var school = WorkspacePolicy.Text(value, "schoolId").Trim().ToUpperInvariant();
            var username = WorkspacePolicy.Text(value, "username").Trim();
            var password = WorkspacePolicy.Text(value, "password");
            var hasDatabase = value.TryGetProperty("database", out var incoming);
            if (password.Length is < 1 or > 128 || username.Length is < 1 or > 160)
                throw new InvalidDataException("بيانات الدخول غير مكتملة.");
#if ANDROID
            var streaming = value.TryGetProperty("streamDatabase721",out var flag) && flag.ValueKind==JsonValueKind.True;
            if(streaming && (hasDatabase || !_verifiedOfficialManager495 || !Current() ||
                !string.Equals(username,_verifiedOfficialUser,StringComparison.OrdinalIgnoreCase) || school!=_verifiedOfficialSchool ||
                WorkspacePolicy.Text(value,"cacheHash").Length!=0 || WorkspacePolicy.Text(value,"expectedCacheHash").Length!=0 ||
                WorkspacePolicy.Text(value,"cacheToken723").Length!=0))
                throw new InvalidDataException("اعتماد الحساب أو المدرسة تغيّر أثناء تنزيل البيانات.");
            var quotedId=JsonSerializer.Serialize(id);
            async Task<string> ReadPart(long offset) => NormalizeJavaScriptString(await view.EvaluateJavaScriptAsync(
                "window.SchoolWorkspaceTransfer721.take("+quotedId+","+offset.ToString(System.Globalization.CultureInfo.InvariantCulture)+")").WaitAsync(TimeSpan.FromSeconds(45)));
            using var staged = streaming ? await WorkspaceChunkReader721.ReadAsync(SchoolStorage.AppDataDirectory,MaxNativeMappedImportBytes723,ReadPart,Current) : null;
            using var stagedDocument = staged is null ? null : await Task.Run(()=>JsonDocument.Parse(staged.Memory));
            if(stagedDocument!=null){incoming=stagedDocument.RootElement;hasDatabase=true;}
#endif
            if (hasDatabase) WorkspacePolicy.AssertSchoolAccount489(incoming, school, username);
            await Task.Run(() => SchoolDataBinding476.RequireWorkspaceSchool489(school));
            if (!Current()) throw new InvalidOperationException("تغيّرت جلسة الجهاز أثناء اعتماد المدرسة.");

            var hash = WorkspacePolicy.Text(value, "cacheHash");
            var expected = WorkspacePolicy.Text(value, "expectedCacheHash");
            var expectedFile = WorkspacePolicy.Text(value, "workspaceFile");
            var selectionToken723 = WorkspacePolicy.Text(value, "cacheToken723");
            var selectedCache723 = selectionToken723.Length > 0;
            // A missing body is valid only for the exact, existing file. Derive
            // the target exclusively through the school's normal file resolver.
            var hasHint = value.TryGetProperty("cachedManager", out var cachedManager);
            if (selectedCache723)
            {
                if (!System.Text.RegularExpressions.Regex.IsMatch(selectionToken723, "\\A[a-f0-9]{64}\\z") ||
                    hasDatabase || hash.Length != 0 || expected.Length != 0 || expectedFile.Length == 0 ||
                    !hasHint || cachedManager.ValueKind != JsonValueKind.True ||
                    value.TryGetProperty("streamDatabase721", out var selectedStream723) && selectedStream723.ValueKind == JsonValueKind.True)
                    throw new InvalidDataException("وصف اختيار المدرسة للقراءة فقط؛ يجب فتح ملفها الأصلي المتحقق.");
            }
            else if (!hasDatabase && (hash.Length == 0 || hash != expected || expectedFile.Length == 0 ||
                !hasHint || cachedManager.ValueKind is not (JsonValueKind.True or JsonValueKind.False)))
                throw new InvalidDataException("يلزم التحقق من نسخة الحساب المحفوظة قبل فتحها.");
            var administrative = selectedCache723 || (hasDatabase ? WorkspacePolicy.ManagementAccount495(incoming, username)
                : cachedManager.GetBoolean());
            var target = await Task.Run(() => ReadSchoolWorkspace489(school, username, administrative));
            var accountFile = target.File == WorkspacePolicy.AccountFile495(school, username);
            if (hasDatabase && accountFile && !WorkspacePolicy.AccountCache495(incoming, school, username))
                throw new InvalidDataException("بيانات الحساب لا تصلح لمساحته المستقلة؛ لم تُستبدل بيانات المدرسة.");
            if (!Current() || target.File != expectedFile) throw new InvalidOperationException("تغيّر ملف المدرسة أثناء الدخول؛ أعد المحاولة.");
            if (administrative && !target.Exists && target.File == WorkspacePolicy.SchoolFile(school))
            {
                var preserved = await Task.Run(() => ReadSchoolShared489(school));
                if (preserved.File == WorkspacePolicy.OfficialFile && preserved.Metadata is { } original)
                {
                    if (!preserved.UnclaimedSetup &&
                        !WorkspacePolicy.ManagementAccount495(original, username) &&
                        (!value.TryGetProperty("preserveAdministration575", out var consent) || consent.ValueKind != JsonValueKind.True))
                        throw new InvalidOperationException("أكّد فتح نسخة الخادم في مساحة مستقلة مع الاحتفاظ بنسخة الإدارة القديمة وعملياتها.");
                }
            }
            var actual = target.CacheHash;
            var actualToken723 = target.CacheToken723;
            if (selectedCache723 ? !target.Projected || actualToken723 != selectionToken723
                : target.Projected || actual != expected || hash.Length > 0 && hash != actual)
                throw new InvalidOperationException("تغيّرت نسخة المدرسة المحلية؛ احتُفظ بها، أعد المحاولة.");
#if ANDROID
            ReadOnlyMemory<byte> bytes = ReadOnlyMemory<byte>.Empty;
#else
            byte[] bytes = Array.Empty<byte>();
#endif
            if (selectedCache723 || hash.Length > 0)
            {
                await Task.Run(() =>
                {
                    var existing = target.Metadata ?? throw new InvalidDataException("ملف المدرسة المحفوظ غير متاح.");
                    WorkspacePolicy.AssertSchoolAccount489(existing, school, username);
                    if (WorkspacePolicy.ManagementAccount495(existing, username) != administrative ||
                        accountFile && !WorkspacePolicy.AccountCache495(existing, school, username))
                        throw new InvalidDataException("نوع الحساب أو نطاقه لا يطابق ملف المدرسة المحفوظ.");
                });
                if (!Current()) throw new InvalidOperationException("تغيّرت الجلسة أثناء فحص الحساب.");
                // Cached files and every operation/status/hash are reused exactly.
                // The normal login runs again after mounting, before showing data.
            }
            else
            {
                if (target.Exists)
                    throw new InvalidOperationException("نسخة المدرسة موجودة؛ لا تُستبدل أثناء الدخول.");
                if (!string.Equals(username, _verifiedOfficialUser, StringComparison.OrdinalIgnoreCase) || school != _verifiedOfficialSchool)
                    throw new InvalidOperationException("لم يؤكد خادم المدرسة الحساب المطلوب.");
                if (administrative != _verifiedOfficialManager495)
                    throw new InvalidOperationException("نوع مساحة الحساب لا يطابق اعتماد الخادم؛ بقيت البيانات محفوظة.");
#if ANDROID
                if (staged!=null) bytes=staged.Memory;
                else
#endif
                    bytes = Encoding.UTF8.GetBytes(incoming.GetRawText());
                var importLimit723 = MaxNativeDatabaseBytes;
#if ANDROID
                if (staged is not null) importLimit723 = MaxNativeMappedImportBytes723;
#endif
                if (bytes.Length > importLimit723) throw new InvalidDataException("بيانات المدرسة تتجاوز حد الفتح الآمن.");
            }
            await view.EvaluateJavaScriptAsync("window.SchoolAutoSync?.pause();document.activeElement?.blur();");
            await FlushDatabaseAsync(); if (_saveTask is not null) await _saveTask;
            if (!Current()) throw new InvalidOperationException("تغيّرت مساحة المدرسة أثناء الحفظ؛ أعد المحاولة.");
            // Re-read after the source flush. Another process can never have its
            // target cache overwritten after the initial hash comparison.
            var fresh = await Task.Run(() =>
            {
                var currentTarget = ReadSchoolWorkspace489(school, username, administrative);
                return (currentTarget.File, Hash: currentTarget.CacheHash, Token: currentTarget.CacheToken723);
            });
            if (!Current() || fresh.File != target.File || fresh.Hash != actual || fresh.Token != actualToken723)
                throw new InvalidOperationException("تغيّرت نسخة المدرسة أثناء حفظ المساحة السابقة؛ أعد المحاولة.");
            if (!selectedCache723 && hash.Length == 0)
            {
#if ANDROID
                if (streaming && NormalizeJavaScriptString(await view.EvaluateJavaScriptAsync("String(!!window.SchoolWorkspaceTransfer721.lastProgress("+quotedId+"))"))!="true")
                    throw new InvalidOperationException("انتهت جلسة تنزيل المدرسة قبل الحفظ المحلي.");
                if (!Current()) throw new InvalidOperationException("تغيّرت جلسة تنزيل المدرسة قبل الحفظ المحلي.");
                await Task.Run(()=>SaveWorkspaceMemory721(target.File, bytes, school, false, "school-login489"));
#else
                SaveWorkspaceBytes292(target.File, bytes, school, false, "school-login489");
#endif
            }
            await SecureStorage.Default.SetAsync(NativeSessionCredentialKey, JsonSerializer.Serialize(new { username, password, schoolId = school }));
#if ANDROID || WINDOWS
            await SchoolNotificationService.ClearAsync();
#endif
            _parentLogin290 = JsonSerializer.Serialize(new { username, password, schoolId = school });
            _schoolWorkspace = target.File == WorkspacePolicy.OfficialFile ? "" : school;
            if (target.File.StartsWith("school-manager720-", StringComparison.Ordinal))
            {
                Preferences.Default.Set(ManagerSelection720, target.File);
                if (hasDatabase) RememberManagerFile720(target.File,school,username,WorkspacePolicy.ManagerId720(incoming,username));
                else if (target.Metadata is { } savedManager723)
                    RememberManagerFile720(target.File,school,username,WorkspacePolicy.ManagerId720(savedManager723,username));
            }
            else Preferences.Default.Remove(ManagerSelection720);
            _accountWorkspace495 = accountFile ? WorkspacePolicy.AccountName495(username) : "";
            _schoolWorkspaceReady = true;
            if (_accountWorkspace495.Length == 0) Preferences.Default.Remove("school.workspace.selected-account.v495");
            else Preferences.Default.Set("school.workspace.selected-account.v495", _accountWorkspace495);
            if (_schoolWorkspace.Length == 0) Preferences.Default.Remove("school.workspace.selected-school.v289");
            else Preferences.Default.Set("school.workspace.selected-school.v289", school);
            _pageReady = false; _workspaceEpoch = Guid.NewGuid().ToString("N");
            _verifiedOfficialUser = ""; _verifiedOfficialSchool = ""; _verifiedOfficialManager495 = false;
            await LoadApplicationHtmlAsync();
        }
        finally { _workspaceSwitchBusy = false; }
    }
}

