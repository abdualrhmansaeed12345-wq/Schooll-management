using System.Security.AccessControl;
using System.Security.Cryptography;
using System.Security.Principal;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;
using SchoolManagement.Mobile;

namespace SchoolSetup;

// The application owns its CurrentUser data admission. This elevated helper
// handles only the existing, separately signed machine-host authorization.
internal static class ApplicationApproval481
{
    internal const string Command = "--complete-application-approval481";
    internal const string RelativeJobDirectory = "Client/SchoolData/Approval481";
    internal const string RelativeUserJobDirectory = "SchoolManagement/ApplicationApproval481";
    internal const int MaximumRequestBytes = 32768;
    private static readonly UTF8Encoding Utf8 = new(false, true);
    internal sealed record Job(string RequestId, string Operation, string SchoolId, string BundleRequest, string BundleCode, string RequestSha256, string RequestPath, string ResultPath);
    private sealed record Result(string Status, string HostRequest = "", string HostFingerprint = "", bool LocalCandidate = false, bool HostApproved = false, bool ServiceReady = false, string ErrorCode = "", string Message = "");
    private sealed class ApprovalFailure(string code, string message) : IOException(message) { internal string Code { get; } = code; }

    // A negative result stages files only. It never grants permission to run a
    // host, to read school data, or to replace an unreadable ownership key.
    internal static bool HasApprovedHost(string root, string school)
    {
        if (!SetupInput.ValidSchool(school)) return false;
        try { SchoolInstallationProof476.AssertRuntimeSchool(root, school); return true; }
        catch (SchoolHostOwnershipException476) { return false; }
    }

    internal static int Run(string root, string requestPath)
    {
        root = InstallationLocation453.ValidateTarget(root);
        var paths = JobPaths(root, requestPath);
        // Keep the request open without write/delete sharing until its result is
        // committed. No arbitrary result path or command can arrive in JSON.
        using var input = new FileStream(paths.Request, FileMode.Open, FileAccess.Read, FileShare.Read);
        var job = ReadJob(input, paths.Request, paths.Result);
        if (File.Exists(job.ResultPath)) throw new IOException("نتيجة هذا الطلب موجودة. أعد المحاولة من البرنامج بطلب متابعة جديد.");
        Result result;
        try
        {
            if (!Program.Admin) throw new ApprovalFailure("ADMIN_REQUIRED", "يلزم السماح بصلاحيات مسؤول Windows لإكمال اعتماد الجهاز.");
            RequireSameWindowsAccount(job.RequestPath);
            ClientLauncher.Check(root);
            if (job.Operation == "prepare")
            {
                var host = SchoolInstallationProof476.CreateHostRequest476(root, job.SchoolId);
                result = new("request-ready", host.Request, host.Fingerprint, host.LocalCandidate, HasApprovedHost(root, job.SchoolId),
                    Message: "طلب الجهاز جاهز. أكمل تصريح الإدارة من داخل برنامج المدرسة.");
            }
            else
            {
                // Validate both signatures and their exact bundle before any
                // machine-host permit is written. The data grant stays with the
                // non-elevated application and its own Windows user.
                var bundle = SchoolAppApproval481.ParseRequest(job.BundleRequest);
                var grants = SchoolAppApproval481.Verify(job.BundleCode, job.BundleRequest);
                if (bundle.SchoolId != job.SchoolId) throw new InvalidDataException("تصريح الإدارة لا يخص المدرسة المحددة.");
                SchoolInstallationProof476.HostRequest476? host = null;
                if (bundle.RequiresHost)
                {
                    host = SchoolInstallationProof476.ReadHostRequest476(root, bundle.HostRequest);
                    SchoolInstallationProof476.ValidateHostAuthorization476(root, host, grants.HostCode);
                    SchoolInstallationProof476.ApplyHostAuthorization476(root, host, grants.HostCode);
                }
                SchoolInstallationProof476.AssertRuntimeSchool(root, job.SchoolId);
                try
                {
                    var localOnly = SchoolInstallationProof476.LocalOnlySchool744(root) == job.SchoolId;
                    if (!localOnly) ResumeRuntime(root, job.SchoolId);
                    result = localOnly ? new("ready-local", host?.Request ?? "", host?.Fingerprint ?? "", host?.LocalCandidate ?? false, true, false,
                        Message: "اكتمل اعتماد هذا الكمبيوتر للتشغيل المحلي.") : new("ready", host?.Request ?? "", host?.Fingerprint ?? "", host?.LocalCandidate ?? false, true, true,
                        Message: "حُفظ اعتماد الجهاز، وبدأت خدمة المدرسة واجتازت فحص الاتصال.");
                }
                catch (Exception error)
                {
                    // Retain the verified authorization when network/service
                    // startup needs repair. Reusing the same bundle is safe.
                    result = new("approved-pending-runtime", host?.Request ?? "", host?.Fingerprint ?? "", host?.LocalCandidate ?? false, true,
                        ErrorCode: "RUNTIME_PENDING", Message: "حُفظ تصريح الجهاز. لم يكتمل تشغيل الخدمة؛ أعد المحاولة بالتصريح نفسه بعد معالجة السبب: " + LimitedMessage(error));
                }
            }
        }
        catch (Exception error)
        {
            result = new("failed", ErrorCode: error is ApprovalFailure failure ? failure.Code : error is UnauthorizedAccessException ? "ACCESS_DENIED" : "APPROVAL_VALIDATION_FAILED", Message: LimitedMessage(error));
        }
        WriteResult(job, result);
        return result.Status == "approved-pending-runtime" ? 2 : result.Status == "failed" ? 1 : 0;
    }

    internal static string InstallationJobKey(string root)
        => Convert.ToHexString(SHA256.HashData(Utf8.GetBytes(Path.TrimEndingDirectorySeparator(Path.GetFullPath(root)).ToUpperInvariant()))).ToLowerInvariant();

    internal static (string Request, string Result) JobPaths(string root, string requestPath)
    {
        if (!Path.IsPathFullyQualified(requestPath)) throw new IOException("مسار طلب الاعتماد غير صالح.");
        var name = Path.GetFileName(requestPath);
        if (!Regex.IsMatch(name, @"\A[a-f0-9]{32}\.request\.json\z")) throw new IOException("اسم طلب الاعتماد غير صالح.");
        var actual = Path.GetFullPath(requestPath);
        var fixedRequest = Package.SafePath(root, RelativeJobDirectory + "/" + name);
        if (string.Equals(actual, fixedRequest, StringComparison.OrdinalIgnoreCase))
            return (fixedRequest, Package.SafePath(root, RelativeJobDirectory + "/" + name[..32] + ".result.json"));
        // A protected installation may keep its application data in the user's
        // established cache. This is a separate, exact per-installation jobs
        // folder; the request never chooses another user's home or result path.
        var local = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
        if (string.IsNullOrWhiteSpace(local)) throw new IOException("تعذر تحديد مجلد حساب Windows لطلب الاعتماد.");
        var relative = RelativeUserJobDirectory + "/" + InstallationJobKey(root) + "/";
        var userRequest = Package.SafePath(local, relative + name);
        if (!string.Equals(actual, userRequest, StringComparison.OrdinalIgnoreCase)) throw new IOException("طلب الاعتماد خارج مجلد البرنامج أو حساب Windows المحدد. استخدم حساب Windows نفسه عند منح صلاحيات المسؤول.");
        return (userRequest, Package.SafePath(local, relative + name[..32] + ".result.json"));
    }

    internal static Job ReadJob(Stream input, string requestPath, string resultPath)
    {
        if (input.Length is < 2 or > MaximumRequestBytes) throw new InvalidDataException("حجم طلب الاعتماد غير صالح.");
        var bytes = new byte[(int)input.Length]; input.ReadExactly(bytes);
        if (input.ReadByte() != -1) throw new IOException("تغير طلب الاعتماد أثناء قراءته.");
        var text = Utf8.GetString(bytes);
        if (text.StartsWith('\uFEFF')) text = text[1..];
        using var document = JsonDocument.Parse(text, new JsonDocumentOptions { MaxDepth = 4 });
        var p = document.RootElement;
        string[] names = ["version", "requestId", "operation", "schoolId", "bundleRequest", "bundleCode"];
        if (p.ValueKind != JsonValueKind.Object) throw new InvalidDataException("تنسيق طلب الاعتماد غير صالح.");
        var fields = p.EnumerateObject().ToArray();
        if (fields.Length != names.Length || fields.Select(x => x.Name).Distinct(StringComparer.Ordinal).Count() != fields.Length || fields.Any(x => !names.Contains(x.Name, StringComparer.Ordinal))) throw new InvalidDataException("حقول طلب الاعتماد غير صالحة أو مكررة.");
        string Text(string key) => p.GetProperty(key).ValueKind == JsonValueKind.String ? p.GetProperty(key).GetString()! : throw new InvalidDataException("نوع حقل طلب الاعتماد غير صالح.");
        if (!p.GetProperty("version").TryGetInt32(out var version) || version != 1) throw new InvalidDataException("إصدار طلب الاعتماد غير مدعوم.");
        var id = Text("requestId"); var operation = Text("operation"); var school = Text("schoolId");
        var bundleRequest = Text("bundleRequest"); var bundleCode = Text("bundleCode");
        if (!Regex.IsMatch(id, @"\A[a-f0-9]{32}\z") || Path.GetFileName(requestPath) != id + ".request.json" ||
            operation is not ("prepare" or "apply") || !SetupInput.ValidSchool(school) ||
            (operation == "prepare" ? bundleRequest.Length != 0 || bundleCode.Length != 0 : bundleRequest.Length == 0 || bundleCode.Length == 0)) throw new InvalidDataException("بيانات طلب الاعتماد غير متطابقة.");
        return new(id, operation, school, bundleRequest, bundleCode, Convert.ToHexString(SHA256.HashData(bytes)).ToLowerInvariant(), requestPath, resultPath);
    }

    private static void RequireSameWindowsAccount(string path)
    {
        var owner = new FileInfo(path).GetAccessControl(AccessControlSections.Owner).GetOwner(typeof(SecurityIdentifier)) as SecurityIdentifier;
        var current = WindowsIdentity.GetCurrent().User?.Value;
        if (current is null || owner?.Value != current) throw new ApprovalFailure("WINDOWS_ACCOUNT_MISMATCH", "افتح البرنامج وامنح صلاحيات المسؤول بحساب Windows نفسه الذي أنشأ طلب الاعتماد. لم يُحفظ تصريح تحت حساب آخر.");
    }

    private static void ResumeRuntime(string root, string school)
    {
        var shell = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.System), "WindowsPowerShell", "v1.0", "powershell.exe");
        Program.Run(shell, ["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-File", Path.Combine(root, "Tools", "SchoolSetup", "Runtime.ps1"), "-Action", "ResumeApproved481", "-SchoolId", school], root).GetAwaiter().GetResult();
    }

    private static string LimitedMessage(Exception error) => error.Message.Length <= 3000 ? error.Message : error.Message[..3000];
    private static void WriteResult(Job job, Result result)
    {
        var bytes = JsonSerializer.SerializeToUtf8Bytes(new {
            version = 1, requestId = job.RequestId, operation = job.Operation, schoolId = job.SchoolId, requestSha256 = job.RequestSha256,
            status = result.Status, hostRequest = result.HostRequest, hostFingerprint = result.HostFingerprint, localCandidate = result.LocalCandidate,
            hostApproved = result.HostApproved, serviceReady = result.ServiceReady, errorCode = result.ErrorCode, message = result.Message
        });
        var temporary = job.ResultPath + "." + Guid.NewGuid().ToString("N") + ".tmp";
        try
        {
            using (var output = new FileStream(temporary, FileMode.CreateNew, FileAccess.Write, FileShare.None)) { output.Write(bytes); output.Flush(true); }
            // Elevated Windows tokens may default new-file ownership to the
            // Administrators group. Keep the receipt owned by the exact user
            // who owns the request, without broadening its inherited ACL.
            var receipt = new FileInfo(temporary);
            var security = receipt.GetAccessControl(AccessControlSections.Owner);
            security.SetOwner(WindowsIdentity.GetCurrent().User ?? throw new UnauthorizedAccessException("تعذر تثبيت مالك نتيجة الاعتماد."));
            receipt.SetAccessControl(security);
            File.Move(temporary, job.ResultPath, false);
        }
        finally { if (File.Exists(temporary)) File.Delete(temporary); }
    }
}
