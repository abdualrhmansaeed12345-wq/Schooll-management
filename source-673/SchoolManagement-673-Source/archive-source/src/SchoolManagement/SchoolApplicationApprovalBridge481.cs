using System;
using System.ComponentModel;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Security.Cryptography;
using System.Text.Json;
using System.Threading;
using System.Threading.Tasks;
#if WINDOWS
using System.Security.AccessControl;
using System.Security.Principal;
#endif

namespace SchoolManagement.Mobile;

// No owner key or subscription secret is put in a command line. The elevated
// helper accepts a confined request file and independently verifies both grants.
internal static class SchoolApplicationApprovalBridge481
{
    internal sealed record Result(string HostRequest);
#if WINDOWS
    internal static async Task<Result> InvokeAsync(string root, string school, string operation, string request, string code)
    {
        root = Path.GetFullPath(root);
        if (operation is not ("prepare" or "apply") || !SchoolDeviceGrant476.ValidSchool(school) || SchoolInstallationProof476.ReadSchoolIdentity476(root) != school)
            throw new InvalidDataException("خطوة اعتماد جهاز المدرسة غير صالحة.");
        var executable = Path.Combine(root, "SchoolSetup.exe"); RejectLinks(executable);
        if (!File.Exists(executable)) throw new FileNotFoundException("ملف إكمال التهيئة غير موجود. حدّث ملفات البرنامج ثم أعد المحاولة.", executable);
        // Writable even when SchoolStorage uses its existing per-user fallback
        // for a protected installation. The helper derives this exact location.
        var installationKey = Convert.ToHexString(SHA256.HashData(System.Text.Encoding.UTF8.GetBytes(Path.TrimEndingDirectorySeparator(root).ToUpperInvariant()))).ToLowerInvariant();
        var area = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "SchoolManagement", "ApplicationApproval481", installationKey);
        RejectLinks(area); Directory.CreateDirectory(area);
        var id = Guid.NewGuid().ToString("N");
        var requestPath = Path.Combine(area, id + ".request.json");
        var resultPath = Path.Combine(area, id + ".result.json");
        var bytes = JsonSerializer.SerializeToUtf8Bytes(new { version = 1, requestId = id, operation, schoolId = school, bundleRequest = request, bundleCode = code });
        if (bytes.Length > 32768) throw new InvalidDataException("طلب الاعتماد أكبر من الحد المسموح.");
        var digest = Convert.ToHexString(SHA256.HashData(bytes)).ToLowerInvariant();
        var sid = WindowsIdentity.GetCurrent().User ?? throw new UnauthorizedAccessException("تعذر تحديد مستخدم Windows.");
        using (var empty = new FileStream(requestPath, FileMode.CreateNew, FileAccess.Write, FileShare.None)) { }
        var acl = new FileSecurity(); acl.SetAccessRuleProtection(true, false); acl.SetOwner(sid);
        foreach (var principal in new[] { sid.Value, "S-1-5-18", "S-1-5-32-544" }.Distinct(StringComparer.Ordinal))
            acl.AddAccessRule(new FileSystemAccessRule(new SecurityIdentifier(principal), FileSystemRights.FullControl, AccessControlType.Allow));
        new FileInfo(requestPath).SetAccessControl(acl);
        using (var output = new FileStream(requestPath, FileMode.Open, FileAccess.Write, FileShare.None)) { output.Write(bytes); output.Flush(true); }
        var info = new ProcessStartInfo(executable) { WorkingDirectory = root, UseShellExecute = true, Verb = "runas", WindowStyle = ProcessWindowStyle.Hidden };
        info.ArgumentList.Add("--complete-application-approval481"); info.ArgumentList.Add(requestPath);
        Process process;
        try { process = Process.Start(info) ?? throw new IOException("تعذر بدء خطوة تشغيل المدرسة."); }
        catch (Win32Exception error) when (error.NativeErrorCode == 1223)
        { throw new InvalidOperationException("لم تمنح صلاحيات Windows لإكمال التهيئة. التصريح المحفوظ يمكن متابعته من الزر نفسه.", error); }
        using (process)
        using (var timeout = new CancellationTokenSource(TimeSpan.FromMinutes(4)))
        {
            try { await process.WaitForExitAsync(timeout.Token).ConfigureAwait(false); }
            catch (OperationCanceledException error)
            { throw new IOException("تأخرت خطوة تشغيل الخدمة. انتظر اكتمالها ثم أعد المحاولة؛ التصريح محفوظ ولا تحتاج طلبًا جديدًا من الإدارة.", error); }
            RejectLinks(resultPath);
            if (!File.Exists(resultPath))
                throw new IOException("لم تعد نتيجة إكمال التهيئة. اسمح بصلاحيات Windows باستخدام الحساب نفسه الذي فتح البرنامج، وتأكد من تحديث البرنامج ومعالج التثبيت معًا، ثم أعد المحاولة؛ التصريح محفوظ.");
            using var stream = new FileStream(resultPath, FileMode.Open, FileAccess.Read, FileShare.Read);
            if (stream.Length is < 2 or > 32768) throw new InvalidDataException("نتيجة إكمال التهيئة غير صالحة.");
            var resultBytes = new byte[(int)stream.Length]; stream.ReadExactly(resultBytes);
            if (stream.ReadByte() != -1) throw new IOException("تغيرت نتيجة خطوة التهيئة أثناء قراءتها.");
            using var json = JsonDocument.Parse(resultBytes, new JsonDocumentOptions { MaxDepth = 4 });
            var value = json.RootElement;
            var names = new[] { "version", "requestId", "operation", "schoolId", "requestSha256", "status", "hostRequest", "hostFingerprint", "localCandidate", "hostApproved", "serviceReady", "errorCode", "message" };
            var fields = value.EnumerateObject().ToArray();
            if (fields.Length != names.Length || fields.Select(x => x.Name).Distinct(StringComparer.Ordinal).Count() != fields.Length || fields.Any(x => !names.Contains(x.Name, StringComparer.Ordinal)) ||
                !value.GetProperty("version").TryGetInt32(out var version) || version != 1 || Text(value, "requestId") != id || Text(value, "operation") != operation || Text(value, "schoolId") != school || Text(value, "requestSha256") != digest)
                throw new InvalidDataException("نتيجة إكمال التهيئة لا تطابق الطلب الحالي.");
            var status = Text(value, "status");
            if (process.ExitCode != 0 || operation == "prepare" && status != "request-ready" || operation == "apply" && status is not ("ready" or "ready-local"))
                throw new InvalidOperationException(Text(value, "message"));
            if (operation == "prepare")
            {
                var hostRequest = Text(value, "hostRequest");
                var parsed = SchoolDeviceGrant476.ParseRequest(hostRequest);
                if (parsed.Scope != "school-host-device" || parsed.SchoolId != school || parsed.DeviceFingerprint != Text(value, "hostFingerprint"))
                    throw new InvalidDataException("طلب جهاز الخادم لا يطابق المدرسة.");
                // The receipt itself is not authority: prove the actual local key.
                _ = SchoolInstallationProof476.ReadHostRequest476(root, hostRequest);
                return new(hostRequest);
            }
            var localOnly = SchoolInstallationProof476.LocalOnlySchool744(root) == school;
            if (value.GetProperty("hostApproved").ValueKind != JsonValueKind.True ||
                (localOnly ? status != "ready-local" || value.GetProperty("serviceReady").ValueKind != JsonValueKind.False
                           : status != "ready" || value.GetProperty("serviceReady").ValueKind != JsonValueKind.True))
                throw new InvalidDataException("لم تؤكد التهيئة اكتمال تشغيل المدرسة.");
            SchoolInstallationProof476.AssertRuntimeSchool(root, school);
            return new("");
        }
    }
    private static string Text(JsonElement value, string field) => value.GetProperty(field).ValueKind == JsonValueKind.String
        ? value.GetProperty(field).GetString()! : throw new InvalidDataException("حقل نتيجة التهيئة غير صالح.");
    private static void RejectLinks(string path)
    {
        for (var cursor = Path.GetFullPath(path); cursor is not null; cursor = Path.GetDirectoryName(cursor))
            if ((File.Exists(cursor) || Directory.Exists(cursor)) && File.GetAttributes(cursor).HasFlag(FileAttributes.ReparsePoint))
                throw new IOException("مسار خطوة الاعتماد لا يجوز أن يكون رابطًا.");
    }
#endif
}
