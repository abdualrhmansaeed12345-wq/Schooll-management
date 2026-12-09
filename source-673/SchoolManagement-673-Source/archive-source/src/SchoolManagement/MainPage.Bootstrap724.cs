using System;
using System.IO;
using System.Text;
using System.Text.Json;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.Maui.ApplicationModel;
using Microsoft.Maui.Storage;

namespace SchoolManagement.Mobile;

public sealed partial class MainPage
{
#if ANDROID || WINDOWS
    private NativeBootstrapStage724? _bootstrapStage724;

    private void InitializeBootstrap724(string documentGeneration)
    {
        var previous = _bootstrapStage724;
        _bootstrapStage724 = null;
        _loginProof.PagedStage724 = null;
        _webView.BootstrapSnapshot724 = null;
        _webView.BootstrapBlob724 = null;
        _webView.BootstrapPage725 = null;
        _webView.BootstrapCanonical725 = null;
        _webView.BootstrapTextProof724 = null;
        try { previous?.Dispose(); }
        catch (Exception error) { System.Diagnostics.Trace.WriteLine("Staged-school cleanup deferred: " + error.GetType().Name); }

        var view = _webView;
        var epoch = _workspaceEpoch;
        var file = WorkspaceFileName;
        var directory = SchoolStorage.AppDataDirectory;
        NativeBootstrapStage724? controller = null;
        bool Current() => ReferenceEquals(view, _webView) && ReferenceEquals(controller, _bootstrapStage724) &&
            epoch == _workspaceEpoch && file == WorkspaceFileName && directory == SchoolStorage.AppDataDirectory &&
            _documentReadiness313.IsCurrent(documentGeneration);
        void RequireCurrent()
        {
            if (!Current()) throw new OperationCanceledException("تغيّرت صفحة تنزيل المدرسة؛ بقيت بيانات المساحة الحالية محفوظة.");
        }

        var progressGate = new object();
        var progressToken = "";
        long verifiedBytes = 0, lastProgressAt = 0;
        void PreparationProgress(string token, long delta)
        {
            RequireCurrent();
            if (delta <= 0) return;
            long total;
            lock (progressGate)
            {
                if (progressToken != token) { progressToken = token; verifiedBytes = 0; lastProgressAt = 0; }
                verifiedBytes = checked(verifiedBytes + delta);
                var now = Environment.TickCount64;
                if (now - lastProgressAt < 500) return;
                lastProgressAt = now;
                total = verifiedBytes;
            }
            // This signal is driven by verified file bytes, not a timer which
            // could keep a stalled download alive indefinitely.
            MainThread.BeginInvokeOnMainThread(async () =>
            {
                if (!Current()) return;
                try
                {
                    await view.EvaluateJavaScriptAsync("if(window.__schoolUiGeneration313===" +
                        JsonSerializer.Serialize(documentGeneration) + "){window.SchoolNativeBootstrap724?.nativeProgress?.(" +
                        JsonSerializer.Serialize(token) + "," + total.ToString(System.Globalization.CultureInfo.InvariantCulture) + ");}'';");
                }
                catch (Exception error) { System.Diagnostics.Trace.WriteLine("Staged-school progress delivery failed: " + error.GetType().Name); }
            });
        }

        controller = new NativeBootstrapStage724(directory, Math.Min(MaxNativeWorkingBytes720, 32L * 1024 * 1024), PreparationProgress, Current, projectRecords725: true);
        _bootstrapStage724 = controller;
        _loginProof.PagedStage724 = controller;
        view.BootstrapSnapshot724 = (token, generation) =>
        {
            RequireCurrent();
            var session = controller.ResolveStageSession(token, generation, epoch);
            RequireCurrent();
            controller.ValidateStageSession(token, generation, epoch);
            return session.SnapshotJson;
        };
        view.BootstrapBlob724 = (token, generation, sha) =>
        {
            RequireCurrent();
            var session = controller.ResolveStageSession(token, generation, epoch);
            var value = session.Blobs.Read(generation, sha);
            RequireCurrent();
            controller.ValidateStageSession(token, generation, epoch);
            return value;
        };
        view.BootstrapPage725 = (token, generation, sha) =>
        {
            RequireCurrent();
            var session = controller.ResolveStageSession(token, generation, epoch);
            var value = session.Blobs.ReadPage725(generation, sha);
            RequireCurrent();
            controller.ValidateStageSession(token, generation, epoch);
            return value;
        };
        view.BootstrapCanonical725 = (token, generation, request) =>
        {
            RequireCurrent();
            var session = controller.ResolveStageSession(token, generation, epoch);
            var value = session.Blobs.Canonical725(generation, request);
            RequireCurrent();
            controller.ValidateStageSession(token, generation, epoch);
            return value;
        };
        view.BootstrapTextProof724 = (token, generation, after, count) =>
        {
            RequireCurrent();
            var session = controller.ResolveStageSession(token, generation, epoch);
            var batch = session.Blobs.TextProofBatch724(generation, after, count);
            RequireCurrent();
            controller.ValidateStageSession(token, generation, epoch);
            return JsonSerializer.Serialize(batch);
        };
    }

    private static bool IsNativeBootstrapRequest724(string body)
    {
        if (!body.Contains("\"nativeBootstrap724", StringComparison.Ordinal)) return false;
        using var document = JsonDocument.Parse(body);
        return document.RootElement.TryGetProperty("nativeBootstrap724Version", out _) ||
            document.RootElement.TryGetProperty("nativeBootstrap724Token", out _);
    }

    // Capabilities are local transport instructions. They are kept in the
    // native proof's exact request scope, and never sent to either backend.
    private static string NativeBootstrapWireBody724(string body)
    {
        if (!IsNativeBootstrapRequest724(body)) return body;
        using var document = JsonDocument.Parse(body);
        if (document.RootElement.ValueKind != JsonValueKind.Object)
            throw new InvalidDataException("بيانات طلب تنزيل المدرسة غير صالحة.");
        using var buffer = new MemoryStream();
        using (var writer = new Utf8JsonWriter(buffer))
        {
            writer.WriteStartObject();
            foreach (var property in document.RootElement.EnumerateObject())
                if (property.Name is not ("nativeBootstrap724Version" or "nativeBootstrap724Token")) property.WriteTo(writer);
            writer.WriteEndObject();
        }
        return Encoding.UTF8.GetString(buffer.ToArray());
    }

    private void CancelNativeBootstrap724(string url)
    {
        var token = GetQueryValue(url, "token");
        var generation = GetQueryValue(url, "generation");
        _bootstrapStage724?.Cancel(token, generation, _workspaceEpoch);
    }

    private async Task MountNativeBootstrap724Async(JsonElement value, SchoolWebView view, Func<bool> current)
    {
        var controller = _bootstrapStage724 ?? throw new InvalidDataException("مرحلة تنزيل المدرسة غير متاحة.");
        var epoch = _workspaceEpoch;
        var school = WorkspacePolicy.Text(value, "schoolId").Trim().ToUpperInvariant();
        var username = WorkspacePolicy.Text(value, "username").Trim();
        var password = WorkspacePolicy.Text(value, "password");
        var token = WorkspacePolicy.Text(value, "stagedToken724");
        var signature = WorkspacePolicy.Text(value, "bootstrapSignature724");
        var expectedFile = WorkspacePolicy.Text(value, "workspaceFile");
        var installation = GetOrCreateNativeInstallationId();
        if (!WorkspacePolicy.ValidSchool(school) || username.Length is < 1 or > 160 || password.Length is < 1 or > 128 ||
            token.Length != 64 || expectedFile.Length == 0 ||
            value.TryGetProperty("database", out _) ||
            value.TryGetProperty("streamDatabase721", out var stream) && stream.ValueKind == JsonValueKind.True ||
            WorkspacePolicy.Text(value, "cacheHash").Length != 0 || WorkspacePolicy.Text(value, "expectedCacheHash").Length != 0 ||
            WorkspacePolicy.Text(value, "cacheToken723").Length != 0 ||
            !value.TryGetProperty("metadataOverlay724", out var overlay) || overlay.ValueKind != JsonValueKind.Object ||
            Encoding.UTF8.GetByteCount(overlay.GetRawText()) > 1024 * 1024)
            throw new InvalidDataException("بيانات اعتماد المدرسة المنزلة غير مكتملة أو تتضمن نسخة بديلة غير مسموحة.");

        void RequireCurrent()
        {
            if (!current() || !ReferenceEquals(view, _webView) || !ReferenceEquals(controller, _bootstrapStage724) ||
                epoch != _workspaceEpoch || _demoWorkspace || !_verifiedOfficialManager495 ||
                school != _verifiedOfficialSchool || !string.Equals(username, _verifiedOfficialUser, StringComparison.OrdinalIgnoreCase))
                throw new InvalidOperationException("تغيّر اعتماد الحساب أو صفحة الدخول؛ بقيت بيانات المدرسة المحفوظة سليمة.");
        }
        RequireCurrent();
        await Task.Run(() => SchoolDataBinding476.RequireWorkspaceSchool489(school));
        RequireCurrent();
        var prepared = await Task.Run(() => controller.PrepareMount(token, signature, overlay,
            school, username, installation, epoch));
        RequireCurrent();
        WorkspacePolicy.AssertSchoolAccount489(prepared.Metadata, school, username);
        if (prepared.SchoolId != school || !string.Equals(prepared.Username, username, StringComparison.OrdinalIgnoreCase) ||
            !WorkspacePolicy.ManagementAccount495(prepared.Metadata, username) ||
            WorkspacePolicy.ManagerId720(prepared.Metadata, username) != prepared.UserId)
            throw new InvalidDataException("هوية المدرسة المنزلة وحساب إدارتها لا تطابق اعتماد الخادم.");

        // Resolve the destination through the established account/ownership
        // policy. No path supplied by JavaScript can choose the published file.
        var target = await Task.Run(() => ReadSchoolWorkspace489(school, username, administrative: true));
        RequireCurrent();
        if (target.File != expectedFile)
            throw new InvalidOperationException("تغيّر ملف المدرسة أثناء التنزيل؛ أعد المحاولة.");
        if (target.Exists || target.CacheHash.Length != 0 || target.CacheToken723.Length != 0)
            throw new InvalidOperationException("نسخة المدرسة موجودة؛ احتُفظ بها وبعملياتها دون استبدال أثناء الدخول.");
        if (target.File == WorkspacePolicy.AccountFile495(school, username))
            throw new InvalidDataException("لا تُفتح نسخة الإدارة الكاملة داخل مساحة حساب محدودة.");
        if (target.File == WorkspacePolicy.SchoolFile(school))
        {
            var preserved = await Task.Run(() => ReadSchoolShared489(school));
            RequireCurrent();
            if (preserved.File == WorkspacePolicy.OfficialFile && preserved.Metadata is { } original &&
                !preserved.UnclaimedSetup && !WorkspacePolicy.ManagementAccount495(original, username) &&
                (!value.TryGetProperty("preserveAdministration575", out var consent) || consent.ValueKind != JsonValueKind.True))
                throw new InvalidOperationException("أكّد فتح نسخة الخادم في مساحة مستقلة مع الاحتفاظ بنسخة الإدارة القديمة وعملياتها.");
        }

        await view.EvaluateJavaScriptAsync("window.SchoolAutoSync?.pause();document.activeElement?.blur();");
        await FlushDatabaseAsync();
        if (_saveTask is not null) await _saveTask;
        RequireCurrent();
        var fresh = await Task.Run(() => ReadSchoolWorkspace489(school, username, administrative: true));
        RequireCurrent();
        if (fresh.File != target.File || fresh.Exists || fresh.CacheHash != target.CacheHash || fresh.CacheToken723 != target.CacheToken723)
            throw new InvalidOperationException("تغيّرت نسخة المدرسة أثناء حفظ المساحة السابقة؛ بقيت النسخة المحلية سليمة.");

        var targetPath = SchoolSqliteWorkspaceStore.DatabasePath(SchoolStorage.AppDataDirectory, target.File);
        var published = await Task.Run(() => controller.Publish(token, targetPath, school, username, installation, epoch));
        RequireCurrent();
        if (published.SnapshotSha != prepared.SnapshotSha || published.UserId != prepared.UserId || published.SchoolId != school)
            throw new InvalidDataException("لا يطابق الملف المنشور مرحلة تنزيل المدرسة المتحققة.");

        // This is the same post-commit session handoff as an ordinary first
        // login. The previous workspace and its outbox have not been replaced.
        await SecureStorage.Default.SetAsync(NativeSessionCredentialKey, JsonSerializer.Serialize(new { username, password, schoolId = school }));
        RequireCurrent();
        await SchoolNotificationService.ClearAsync();
        RequireCurrent();
        _parentLogin290 = JsonSerializer.Serialize(new { username, password, schoolId = school });
        _schoolWorkspace = target.File == WorkspacePolicy.OfficialFile ? "" : school;
        if (target.File.StartsWith("school-manager720-", StringComparison.Ordinal))
        {
            Preferences.Default.Set(ManagerSelection720, target.File);
            RememberManagerFile720(target.File, school, username, published.UserId);
        }
        else Preferences.Default.Remove(ManagerSelection720);
        _accountWorkspace495 = "";
        _schoolWorkspaceReady = true;
        Preferences.Default.Remove("school.workspace.selected-account.v495");
        if (_schoolWorkspace.Length == 0) Preferences.Default.Remove("school.workspace.selected-school.v289");
        else Preferences.Default.Set("school.workspace.selected-school.v289", school);
        _pageReady = false;
        _workspaceEpoch = Guid.NewGuid().ToString("N");
        _verifiedOfficialUser = ""; _verifiedOfficialSchool = ""; _verifiedOfficialManager495 = false;
        await LoadApplicationHtmlAsync();
    }
#endif
}
