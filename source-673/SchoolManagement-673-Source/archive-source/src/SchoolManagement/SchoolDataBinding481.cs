using System;
using System.IO;
using System.Linq;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;

namespace SchoolManagement.Mobile;

// The unified app prompt uses the existing data admission and CurrentUser key.
// Opening this context never grants admission or creates/replaces a workspace.
internal static partial class SchoolDataBinding476
{
#if WINDOWS
    private static readonly object PendingValidationIssuer731 = new();
    // This one-use receipt permits storing an already verified pending intent
    // only. Applying any admission still repeats the full current-data check.
    internal sealed class PendingValidation731(object issuer, Context context, string root, string request, string code)
    {
        private bool consumed;
        internal void Consume(Context current, string currentRoot, string currentRequest, string currentCode)
        {
            if (consumed || !ReferenceEquals(issuer, PendingValidationIssuer731) || !ReferenceEquals(context, current) || root != Path.GetFullPath(currentRoot) || request != currentRequest || code != currentCode)
                throw new InvalidDataException("لا يطابق إثبات التحقق طلب اعتماد الجهاز الحالي.");
            consumed = true;
        }
    }
    internal static PendingValidation731 ValidatePendingApproval731(Context context, string root, string request, string code)
    {
        lock (Gate)
        {
            var grant = SchoolAppApproval481.Verify(code, request);
            var parsed = SchoolAppApproval481.ParseRequest(request);
            ValidateApproval481(context, parsed.DataRequest, grant.DataCode);
            return new(PendingValidationIssuer731, context, Path.GetFullPath(root), request, code);
        }
    }
    internal sealed record PendingApplication481(int Version, string Root, string DataDirectory, string DeviceFingerprint, string Request, string Code, bool RuntimePending);
    internal static string CurrentDeviceHome481 => DeviceHome;
    internal static Context OpenApprovalContext481(string dataDirectory, string deviceHome, string hostSchool = "")
    {
        lock (Gate) return OpenContext(dataDirectory, deviceHome, null, hostSchool);
    }
    internal static void ValidateApproval481(Context context, string requestText, string code)
    {
        lock (Gate)
        {
            var request = SchoolDeviceGrant476.ParseRequest(requestText);
            if (request.Scope != "school-data-device") throw new InvalidDataException("يلزم تصريح بيانات الجهاز لهذه الخطوة.");
            var current = OpenContext(context.DataDirectory, context.DeviceHome, null, context.HostSchool);
            if (current.Fingerprint != context.Fingerprint || request.DeviceFingerprint != current.Fingerprint || !MatchesApprovalDigest(context.DataDirectory, request.DataDigest))
                throw new InvalidDataException("تغير الجهاز أو تغيرت الملفات منذ إنشاء الطلب. أنشئ طلبًا جديدًا؛ بيانات المدرسة محفوظة.");
            var schools = ReadSchools(context.DataDirectory);
            if (schools.Length > 0 && !schools.Contains(request.SchoolId, StringComparer.Ordinal) && !AdditionalSchoolAllowed489(context, current, request.SchoolId)) throw new InvalidDataException("التصريح لا يخص المدرسة الموجودة.");
            SchoolDeviceGrant476.Verify(code, request);
        }
    }
    private static string PendingApplicationPath481(Context data, string root)
    {
        var identity = Path.TrimEndingDirectorySeparator(Path.GetFullPath(root)).ToUpperInvariant() + "\n" + Path.TrimEndingDirectorySeparator(data.DataDirectory).ToUpperInvariant();
        return Path.Combine(data.DeviceHome, "application-approvals481", Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(identity))).ToLowerInvariant() + ".dpapi");
    }
    internal static void SavePendingApplication481(Context data, string root, string request, string code, PendingValidation731? validation = null)
    {
        lock (Gate)
        {
            var grant = SchoolAppApproval481.Verify(code, request);
            var parsed = SchoolAppApproval481.ParseRequest(request);
            if (validation is null) ValidateApproval481(data, parsed.DataRequest, grant.DataCode);
            else validation.Consume(data, root, request, code);
            // A replacement data-only request cannot discard an unfinished
            // service start after a previously committed host authorization.
            var runtimePending = parsed.RequiresHost || ReadPendingApplication481(data, root)?.RuntimePending == true;
            var path = PendingApplicationPath481(data, root); RejectLinks(path);
            Directory.CreateDirectory(Path.GetDirectoryName(path)!);
            var bytes = JsonSerializer.SerializeToUtf8Bytes(new PendingApplication481(1, Path.GetFullPath(root), data.DataDirectory, data.Fingerprint, request, code, runtimePending));
            try { Atomic(path, Protect(bytes), overwrite: true); }
            finally { CryptographicOperations.ZeroMemory(bytes); }
        }
    }
    internal static PendingApplication481? ReadPendingApplication481(Context data, string root)
    {
        lock (Gate)
        {
            var path = PendingApplicationPath481(data, root);
            return ReadApplicationProof481(data, root, path);
        }
    }
    private static PendingApplication481? ReadApplicationProof481(Context data, string root, string path)
    {
        lock (Gate)
        {
            if (!File.Exists(path)) return null;
            RejectLinks(path);
            var bytes = Unprotect(ReadBounded(path, 65536));
            try
            {
                var pending = JsonSerializer.Deserialize<PendingApplication481>(bytes, new JsonSerializerOptions { UnmappedMemberHandling = System.Text.Json.Serialization.JsonUnmappedMemberHandling.Disallow })
                    ?? throw new InvalidDataException("خطوة اعتماد الجهاز المحفوظة غير مكتملة.");
                if (pending.Version != 1 || pending.DeviceFingerprint != data.Fingerprint || !string.Equals(pending.Root, Path.GetFullPath(root), StringComparison.OrdinalIgnoreCase) ||
                    !string.Equals(pending.DataDirectory, data.DataDirectory, StringComparison.OrdinalIgnoreCase)) throw new CryptographicException("خطوة الاعتماد المحفوظة تخص جهازًا أو تثبيتًا آخر.");
                var request = SchoolAppApproval481.ParseRequest(pending.Request);
                if (request.Data.DeviceFingerprint != data.Fingerprint) throw new CryptographicException("بصمة طلب الاعتماد المحفوظ غير مطابقة.");
                _ = SchoolAppApproval481.Verify(pending.Code, pending.Request);
                return pending;
            }
            finally { CryptographicOperations.ZeroMemory(bytes); }
        }
    }
    private static bool HasCompletedApplication693(Context source, string? root)
    {
        if (root is null || !SchoolDeviceGrant476.ValidSchool(source.HostSchool)) return false;
        var prefix = PendingApplicationPath481(source, root);
        var directory = Path.GetDirectoryName(prefix)!;
        if (!Directory.Exists(directory)) return false;
        var binding = ReadPair(source);
        if (binding is null || !binding.Admissions.Any(a => a.SchoolId == source.HostSchool)) return false;
        foreach (var file in Directory.EnumerateFiles(directory, Path.GetFileName(prefix) + ".completed-*"))
        {
            var proof = ReadApplicationProof481(source, root, file);
            if (proof is not null && SchoolAppApproval481.ParseRequest(proof.Request).SchoolId == source.HostSchool)
                return true;
        }
        return false;
    }
    internal static void RequireHostedDraft693(string school)
    {
        lock (Gate)
        {
            var context = OpenContext(SchoolStorage.AppDataDirectory, DeviceHome, null, SchoolInstallationProof476.ReadOwnedSchool(AppContext.BaseDirectory));
            RequireHostedDraft693(context, SchoolInstallationProof476.FindManagedRoot(AppContext.BaseDirectory), school);
        }
    }
    internal static void RequireHostedDraft693(Context context, string? root, string school)
    {
        lock (Gate)
        {
            if (MayAuthenticateHosted588(context, school) && HasCompletedApplication693(context, root)) return;
            RequireWorkspaceSchool489(context, school);
        }
    }
    internal static void BindVerifiedArchive693(string destination, string school)
    {
        lock (Gate)
        {
            var host = SchoolInstallationProof476.ReadOwnedSchool(AppContext.BaseDirectory);
            var source = OpenContext(SchoolStorage.BaseDataDirectory, DeviceHome, null, host);
            BindVerifiedArchive693(source, SchoolInstallationProof476.FindManagedRoot(AppContext.BaseDirectory), destination, school);
        }
    }
    internal static void BindVerifiedArchive693(Context source, string? root, string destination, string school)
    {
        lock (Gate)
        {
            var binding = ReadPair(source);
            var existing = binding?.Admissions.SingleOrDefault(a => a.SchoolId == school);
            if (!HasCompletedApplication693(source, root))
            {
                if (existing is not null) AuthorizeRecovery(source.DataDirectory, destination, source.DeviceHome, school, source.HostSchool);
                return;
            }
            if (existing is null && !MayAuthenticateHosted588(source, school)) return;
            var target = OpenContext(destination, source.DeviceHome, null, source.HostSchool);
            if (!ReadSchools(destination).SequenceEqual(new[] { school }) || ReadPair(target) is not null)
                throw new InvalidDataException("هوية مساحة الاستعادة لا تطابق النسخة التي تم التحقق منها.");
            var admission = existing ?? new Admission(school, "verified-archive693", DataDigest(destination), null);
            var installation = binding!.Admissions.Single(a => a.SchoolId == source.HostSchool);
            Admission[] admissions = school == source.HostSchool ? [installation] : [installation, admission];
            WritePair(target, new(1, Guid.NewGuid().ToString("N"), target.Fingerprint, admissions), preserveOld: false);
            AssertAdmitted(target, school);
        }
    }
    internal static void BindHostedRestore693(string destination, string school, string confirmedHash)
    {
        lock (Gate)
        {
            if (!SchoolDeviceGrant476.ValidSchool(school) || confirmedHash.Length != 64 || !confirmedHash.All(Uri.IsHexDigit))
                throw new InvalidDataException("إيصال الاستعادة غير صالح.");
            var host = SchoolInstallationProof476.ReadOwnedSchool(AppContext.BaseDirectory);
            var root = SchoolInstallationProof476.FindManagedRoot(AppContext.BaseDirectory);
            var source = OpenContext(SchoolStorage.BaseDataDirectory, DeviceHome, null, host);
            if (!HasCompletedApplication693(source, root)) return;
            var binding = ReadPair(source)!;
            if (ReadSchools(source.DataDirectory).Any(id => !binding.Admissions.Any(a => a.SchoolId == id)))
                throw new InvalidDataException("توجد هوية بيانات محلية تحتاج مراجعة قبل ربط المدرسة.");
            var target = OpenContext(destination, DeviceHome, null, host);
            if (Directory.EnumerateFileSystemEntries(destination).Any() || ReadPair(target) is not null)
                throw new InvalidDataException("مساحة تنزيل المدرسة غير فارغة.");
            var installation = binding.Admissions.Single(a => a.SchoolId == host);
            var admission = binding.Admissions.SingleOrDefault(a => a.SchoolId == school) ??
                new Admission(school, "verified-archive693", confirmedHash, null);
            WritePair(target, new(1, Guid.NewGuid().ToString("N"), target.Fingerprint,
                school == host ? [installation] : [installation, admission]), preserveOld: false);
            AssertAdmitted(target, school);
        }
    }
    internal static void CompletePendingApplication481(Context data, string root)
    {
        lock (Gate)
        {
            var path = PendingApplicationPath481(data, root); RejectLinks(path);
            if (File.Exists(path)) File.Move(path, path + ".completed-" + Guid.NewGuid().ToString("N"), false);
        }
    }
#endif
}
