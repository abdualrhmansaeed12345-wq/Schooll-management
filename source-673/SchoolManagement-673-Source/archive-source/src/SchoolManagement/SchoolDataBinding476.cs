using System;
using System.Collections.Generic;
using System.ComponentModel;
using System.IO;
using System.Linq;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Threading.Tasks;
#if WINDOWS
using Microsoft.Data.Sqlite;
using Microsoft.Maui.Storage;
using System.Security.AccessControl;
using System.Security.Principal;
#endif
namespace SchoolManagement.Mobile;

internal sealed class SchoolDeviceApprovalRequired476(SchoolDataBinding476.Context context, string school, string reason) : InvalidOperationException(reason)
{
    internal SchoolDataBinding476.Context Context { get; } = context;
    internal string School { get; } = school;
}
internal sealed class SchoolDeviceBindingException476(string message, Exception inner) : System.Security.SecurityException(message, inner) { }
internal static partial class SchoolDataBinding476
{
    internal const string StampName = "school-device-binding476.dpapi";
    internal sealed record Context(string DataDirectory, string DeviceHome, string Fingerprint, string[] MigrationSchools, string HostSchool = "", string AdditionalSchool489 = "");
#if WINDOWS
    private sealed record Admission(string SchoolId, string Method, string InitialDigest, string? Authorization);
    private sealed record Binding(int Version, string StoreId, string DeviceFingerprint, Admission[] Admissions);
    private sealed record DeviceMetadata(int Version, string[] MigrationSchools);
    private static readonly object Gate = new();
#if DESKTOP_QA
    private static string DeviceHome => Path.Combine(SchoolStorage.BaseDataDirectory, "DeviceAuthorization476-QA");
#else
    private static string DeviceHome => Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "SchoolManagement", "DeviceAuthorization476");
#endif

    internal static async Task EnsureCurrentAsync()
    {
        try { await EnsureCurrentCoreAsync(); }
        catch (SchoolDeviceApprovalRequired476) { throw; }
        catch (SchoolHostOwnershipException476) { throw; }
        catch (SchoolDeviceBindingException476) { throw; }
        catch (Exception error) { throw new SchoolDeviceBindingException476("تعذر إثبات اعتماد بيانات المدرسة على هذا الجهاز. احتفظ بالملفات وراجع الإدارة؛ لم يبدأ فتح بيانات المدرسة أو إنشاء مساحة بديلة.", error); }
    }
    private static async Task EnsureCurrentCoreAsync()
    {
        // Credentials are sampled only when this computer first creates its device key.
        // Later passwords/logins never enlarge the migration authority.
        string? prior = null;
        if (!File.Exists(Path.Combine(DeviceHome, "device-key476.dpapi")))
        {
            try { prior = await SecureStorage.Default.GetAsync("school.native.session.credentials.v1"); }
            catch (Exception error) when (error is IOException or UnauthorizedAccessException or CryptographicException or InvalidOperationException)
            { System.Diagnostics.Trace.WriteLine("Device migration credential unavailable: " + error.GetType().Name); }
        }
        var hostSchool = SchoolInstallationProof476.ReadOwnedSchool(AppContext.BaseDirectory);
        if (SchoolInstallationProof476.FindManagedRoot(AppContext.BaseDirectory) is not null && hostSchool.Length == 0)
            throw new SchoolHostOwnershipException476("يلزم اعتماد جهاز المدرسة من إدارة البرنامج. افتح برنامج المدرسة لإكمال طلب التصريح الموحد؛ ملفات المدرسة محفوظة.");
        var directory = SchoolStorage.AppDataDirectory;
        try { await Task.Run(() => Ensure(directory, DeviceHome, prior, hostSchool)); }
        catch (SchoolDeviceApprovalRequired476) { throw; }
        catch (Exception error) when (error is IOException or InvalidDataException or UnauthorizedAccessException or CryptographicException or Win32Exception or JsonException or SqliteException or InvalidOperationException)
        { throw new SchoolDeviceBindingException476("تعذر إثبات اعتماد بيانات المدرسة على هذا الجهاز. احتفظ بالملفات وراجع الإدارة؛ لم يبدأ فتح بيانات المدرسة أو إنشاء مساحة بديلة.", error); }
    }
    internal static void RequireCurrentSchool(string school)
    {
        lock (Gate)
        {
            var context = OpenContext(SchoolStorage.AppDataDirectory, DeviceHome, null, SchoolInstallationProof476.ReadOwnedSchool(AppContext.BaseDirectory));
            AssertAdmitted(context, school);
        }
    }
    // A verified, live hosted login may create a clean client-cache admission.
    // The native HTTPS proof is checked by MainPage before calling AdmitHosted588.
    // This path never approves an imported/unknown local database or a host.
    internal static bool MayAuthenticateHosted588(string school)
    {
        lock (Gate)
        {
            var context = OpenContext(SchoolStorage.AppDataDirectory, DeviceHome, null, SchoolInstallationProof476.ReadOwnedSchool(AppContext.BaseDirectory));
            return MayAuthenticateHosted588(context, school);
        }
    }
    internal static bool MayAuthenticateHosted588(Context context, string school)
    {
        lock (Gate)
        {
            if (!SchoolDeviceGrant476.ValidSchool(school) || school == context.HostSchool) return false;
            var binding = ReadPair(context);
            if (binding is null || binding.Admissions.Length >= 100 || binding.Admissions.Any(a => a.SchoolId == school)) return false;
            var schools = ReadSchools(context.DataDirectory);
            return !schools.Contains(school, StringComparer.Ordinal) &&
                schools.All(s => binding.Admissions.Any(a => a.SchoolId == s));
        }
    }
    internal static void AdmitHosted588(string school, string endpoint)
    {
        lock (Gate)
        {
            var context = OpenContext(SchoolStorage.AppDataDirectory, DeviceHome, null, SchoolInstallationProof476.ReadOwnedSchool(AppContext.BaseDirectory));
            AdmitHosted588(context, school, endpoint);
        }
    }
    internal static void AdmitHosted588(Context context, string school, string endpoint)
    {
        lock (Gate)
        {
            if (!Uri.TryCreate(endpoint, UriKind.Absolute, out var uri) || uri.Scheme != Uri.UriSchemeHttps ||
                uri.HostNameType != UriHostNameType.Dns || !uri.Host.Contains('.') || uri.Host.EndsWith(".local", StringComparison.OrdinalIgnoreCase) ||
                uri.UserInfo.Length != 0 || uri.Query.Length != 0 || uri.Fragment.Length != 0 ||
                !uri.AbsolutePath.TrimEnd('/').EndsWith("/api/sync", StringComparison.Ordinal))
                throw new InvalidDataException("اعتماد الاستضافة يحتاج عنوان HTTPS موثقًا.");
            var binding = ReadPair(context) ?? throw new InvalidDataException("ختم الجهاز الأصلي غير متاح.");
            if (binding.Admissions.Any(a => a.SchoolId == school)) return;
            if (!MayAuthenticateHosted588(context, school)) throw Pending(context, school, "توجد بيانات محلية أو ختم غير مطابق؛ لا يمكن اعتمادها من جلسة استضافة.");
            var digest = Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(school + "\\n" + uri.AbsoluteUri))).ToLowerInvariant();
            WritePair(context, binding with { Admissions = binding.Admissions.Append(new Admission(school, "hosted-login588", digest, null)).ToArray() }, preserveOld: true);
            AssertAdmitted(context, school);
        }
    }
    // A new school needs its own signed data admission. Existing data and host
    // ownership are not extended by a remote password or by an empty cache.
    internal static void RequireWorkspaceSchool489(string school)
    {
        lock (Gate)
        {
            var context = OpenContext(SchoolStorage.AppDataDirectory, DeviceHome, null, SchoolInstallationProof476.ReadOwnedSchool(AppContext.BaseDirectory));
            RequireWorkspaceSchool489(context, school);
        }
    }
    internal static void RequireWorkspaceSchool489(Context context, string school)
    {
        lock (Gate)
        {
            if (!SchoolDeviceGrant476.ValidSchool(school)) throw new InvalidDataException("رمز المدرسة غير صالح.");
            try { AssertAdmitted(context, school); }
            catch (SchoolDeviceApprovalRequired476)
            {
                var schools = ReadSchools(context.DataDirectory);
                if (schools.Contains(school, StringComparer.Ordinal)) throw;
                var binding = ReadPair(context);
                if (binding is null || schools.Any(s => !binding.Admissions.Any(a => a.SchoolId == s))) throw;
                throw Pending(context with { AdditionalSchool489 = school }, school, "تحتاج المدرسة الإضافية إلى تصريح بيانات لهذا الجهاز. تبقى المدرسة الأصلية وخدمتها دون تغيير.");
            }
        }
    }
    private static bool AdditionalSchoolAllowed489(Context requestContext, Context current, string school)
    {
        if (requestContext.AdditionalSchool489 != school || requestContext.Fingerprint != current.Fingerprint ||
            requestContext.DataDirectory != current.DataDirectory || requestContext.DeviceHome != current.DeviceHome || requestContext.HostSchool != current.HostSchool) return false;
        var binding = ReadPair(current, replacingOriginalHost: school);
        return binding is not null && ReadSchools(current.DataDirectory).All(s => binding.Admissions.Any(a => a.SchoolId == s));
    }
    internal static void AssertAdmitted(Context context, string school)
    {
        lock (Gate)
        {
            Binding? binding;
            try { binding = ReadPair(context); }
            catch (Exception error) when (error is IOException or InvalidDataException or UnauthorizedAccessException or CryptographicException or Win32Exception or JsonException)
            { throw Pending(context, school, "تعذر التحقق من ختم الجهاز؛ يلزم تصريح الإدارة قبل قبول بيانات المدرسة."); }
            if (binding is null || !binding.Admissions.Any(x => x.SchoolId == school))
                throw Pending(context, school, "هذا الكمبيوتر غير معتمد لهذه المدرسة. يلزم تصريح الجهاز من إدارة البرنامج قبل قبول بيانات المدرسة.");
        }
    }
    internal static void AuthorizeVerifiedRecovery(string sourceDirectory, string destinationDirectory, string school)
        => AuthorizeRecovery(sourceDirectory, destinationDirectory, DeviceHome, school, SchoolInstallationProof476.ReadOwnedSchool(AppContext.BaseDirectory));
    internal static void AuthorizeRecovery(string sourceDirectory, string destinationDirectory, string deviceHome, string school, string hostSchool = "")
    {
        lock (Gate)
        {
            var source = OpenContext(sourceDirectory, deviceHome, null, hostSchool); AssertAdmitted(source, school);
            var admission = ReadPair(source)!.Admissions.Single(a => a.SchoolId == school);
            var target = OpenContext(destinationDirectory, deviceHome, null, hostSchool);
            var schools = ReadSchools(target.DataDirectory);
            if (schools.Length != 1 || schools[0] != school) throw new InvalidDataException("هوية النسخة المستعادة لا تطابق المدرسة المعتمدة على هذا الجهاز.");
            // Native restore has already verified account, backup and SQLite.
            // Only the existing school's device admission follows that recovery.
            WritePair(target, new(1, Guid.NewGuid().ToString("N"), target.Fingerprint, [admission]), preserveOld: true);
            _ = ReadPair(target);
        }
    }
    internal static Context Ensure(string dataDirectory, string deviceHome, string? priorCredential, string hostSchool = "")
    {
        lock (Gate)
        {
            var context = OpenContext(dataDirectory, deviceHome, priorCredential, hostSchool);
            var schools = ReadSchools(context.DataDirectory);
            Binding? binding;
            try { binding = ReadPair(context, recoverEmptyDirectory: true); }
            catch (Exception error) when (error is IOException or InvalidDataException or UnauthorizedAccessException or CryptographicException or Win32Exception or JsonException)
            { throw Pending(context, schools.FirstOrDefault() ?? hostSchool, "نسخة البيانات أو ختم الجهاز لا يخصان هذا الكمبيوتر، أو تعذر التحقق منهما. اطلب تصريح إدارة البرنامج؛ بياناتك محفوظة."); }
            if (binding is null)
            {
                var ledger = Ledger(context); var stamp = Path.Combine(context.DataDirectory, StampName);
                if (File.Exists(ledger) || File.Exists(stamp))
                    throw Pending(context, schools.FirstOrDefault() ?? hostSchool, "ختم مساحة البيانات غير مكتمل؛ لم يُنشأ اعتماد بديل تلقائيًا.");
                var eligible = schools.All(s => s == hostSchool || context.MigrationSchools.Contains(s, StringComparer.Ordinal));
                if (!eligible) throw Pending(context, schools.FirstOrDefault() ?? "", "هذه البيانات لم تُعتمد لهذا الكمبيوتر. أرسل طلب الجهاز إلى إدارة البرنامج.");
                var approved = schools.Concat(SchoolDeviceGrant476.ValidSchool(hostSchool) ? new[] { hostSchool } : Array.Empty<string>()).Distinct(StringComparer.Ordinal);
                binding = new(1, Guid.NewGuid().ToString("N"), context.Fingerprint, approved.Select(s => new Admission(s, s == hostSchool ? "original-host" : "pre476-native-session", "", null)).ToArray());
                WritePair(context, binding, preserveOld: false);
            }
            // The app can have created its protected empty pair before Setup
            // reserved this installation's school. Reuse the verified host
            // admission exactly as a first launch after Setup would. Never
            // extend a pair which already contains an admission or school data.
            if (schools.Length == 0 && binding.Admissions.Length == 0 && SchoolDeviceGrant476.ValidSchool(hostSchool))
            {
                binding = binding with { Admissions = [new Admission(hostSchool, "original-host", "", null)] };
                WritePair(context, binding, preserveOld: true);
                _ = ReadPair(context);
            }
            var missing = schools.FirstOrDefault(s => !binding.Admissions.Any(a => a.SchoolId == s));
            if (missing is not null) throw Pending(context, missing, "ختم هذا الكمبيوتر لا يسمح بفتح بيانات هذه المدرسة. يلزم تصريح الإدارة، حتى لو بدأ التطبيق سابقًا بمساحة فارغة.");
            return context;
        }
    }
    private static SchoolDeviceApprovalRequired476 Pending(Context context, string school, string reason) => new(context, school, reason);
    private static Context OpenContext(string dataDirectory, string deviceHome, string? priorCredential, string hostSchool = "")
    {
        dataDirectory = Path.GetFullPath(dataDirectory); deviceHome = Path.GetFullPath(deviceHome);
        RejectLinks(dataDirectory); RejectLinks(deviceHome);
        if (!Directory.Exists(dataDirectory)) Directory.CreateDirectory(dataDirectory);
        var keyPath = Path.Combine(deviceHome, "device-key476.dpapi");
        if (!File.Exists(keyPath))
        {
            if (Directory.Exists(deviceHome) && Directory.EnumerateFileSystemEntries(deviceHome).Any()) throw new CryptographicException("مفتاح الجهاز مفقود من سجله الأصلي. احتفظ بملفات الاعتماد وراجع الإدارة؛ لم يُستبدل المفتاح.");
            SecureDirectory(deviceHome);
            string[] migration = [];
            if (!string.IsNullOrEmpty(priorCredential))
            {
                try
                {
                    using var credential = JsonDocument.Parse(priorCredential); var q = credential.RootElement;
                    var school = q.TryGetProperty("schoolId", out var id) ? id.GetString() ?? "" : "";
                    if (SchoolDeviceGrant476.ValidSchool(school) && q.TryGetProperty("username", out var user) && !string.IsNullOrWhiteSpace(user.GetString()) && q.TryGetProperty("password", out var password) && !string.IsNullOrEmpty(password.GetString())) migration = [school];
                }
                catch (Exception error) when (error is JsonException or InvalidOperationException) { System.Diagnostics.Trace.WriteLine("Legacy device proof ignored: " + error.GetType().Name); }
            }
            using var key = RSA.Create(3072); var privateBytes = key.ExportPkcs8PrivateKey();
            var metadata = JsonSerializer.SerializeToUtf8Bytes(new DeviceMetadata(1, migration)); var clear = new byte[4 + privateBytes.Length + metadata.Length];
            try
            {
                BitConverter.GetBytes(privateBytes.Length).CopyTo(clear, 0); privateBytes.CopyTo(clear, 4); metadata.CopyTo(clear, 4 + privateBytes.Length);
                Atomic(keyPath, Protect(clear), overwrite: false);
            }
            finally { CryptographicOperations.ZeroMemory(privateBytes); CryptographicOperations.ZeroMemory(clear); }
        }
        var decrypted = Unprotect(ReadBounded(keyPath, 32768));
        try
        {
            if (decrypted.Length < 16) throw new CryptographicException("سجل مفتاح الجهاز غير صالح.");
            var length = BitConverter.ToInt32(decrypted, 0);
            if (length is < 100 or > 8192 || 4 + length >= decrypted.Length) throw new CryptographicException("مفتاح الجهاز غير مكتمل.");
            using var key = RSA.Create(); key.ImportPkcs8PrivateKey(decrypted.AsSpan(4, length), out var consumed);
            if (consumed != length || key.KeySize != 3072) throw new CryptographicException("مفتاح الجهاز غير صالح.");
            var challenge = RandomNumberGenerator.GetBytes(32);
            if (!key.VerifyData(challenge, key.SignData(challenge, HashAlgorithmName.SHA256, RSASignaturePadding.Pss), HashAlgorithmName.SHA256, RSASignaturePadding.Pss)) throw new CryptographicException("تعذر إثبات مفتاح الجهاز الخاص.");
            var metadata = JsonSerializer.Deserialize<DeviceMetadata>(decrypted.AsSpan(4 + length)) ?? throw new InvalidDataException("سجل ترحيل الجهاز غير مكتمل.");
            if (metadata.Version != 1 || metadata.MigrationSchools is null || metadata.MigrationSchools.Length > 16 || metadata.MigrationSchools.Any(s => !SchoolDeviceGrant476.ValidSchool(s))) throw new InvalidDataException("سجل ترحيل الجهاز غير صالح.");
            return new(dataDirectory, deviceHome, Convert.ToHexString(SHA256.HashData(key.ExportSubjectPublicKeyInfo())).ToLowerInvariant(), metadata.MigrationSchools, hostSchool);
        }
        finally { CryptographicOperations.ZeroMemory(decrypted); }
    }
    private static void SecureDirectory(string path)
    {
        Directory.CreateDirectory(path); RejectLinks(path);
        var user = WindowsIdentity.GetCurrent().User ?? throw new UnauthorizedAccessException("تعذر تحديد حساب Windows.");
        var acl = new DirectorySecurity(); acl.SetAccessRuleProtection(true, false);
        foreach (var sid in new[] { user.Value, "S-1-5-18", "S-1-5-32-544" }.Distinct())
            acl.AddAccessRule(new FileSystemAccessRule(new SecurityIdentifier(sid), FileSystemRights.FullControl, InheritanceFlags.ContainerInherit | InheritanceFlags.ObjectInherit, PropagationFlags.None, AccessControlType.Allow));
        new DirectoryInfo(path).SetAccessControl(acl);
    }
    private static string Ledger(Context context) => Path.Combine(context.DeviceHome, "bindings", Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(Path.TrimEndingDirectorySeparator(context.DataDirectory).ToUpperInvariant()))).ToLowerInvariant() + ".dpapi");
    private static Binding? ReadPair(Context context, bool recoverEmptyDirectory = false, string? replacingOriginalHost = null)
    {
        var stamp = Path.Combine(context.DataDirectory, StampName); var ledger = Ledger(context);
        if (!File.Exists(stamp) && !File.Exists(ledger)) return null;
        // Losing an empty data directory does not revoke this device's protected
        // admission. Existing data, a damaged stamp, or a different device still
        // require the ordinary verification; no new authority is inferred.
        var restoreStamp = recoverEmptyDirectory && !File.Exists(stamp) && File.Exists(ledger) &&
            !Directory.EnumerateFileSystemEntries(context.DataDirectory).Any();
        var protectedStamp = ReadBounded(restoreStamp ? ledger : stamp, 262144);
        var a = Unprotect(protectedStamp); var b = Unprotect(ReadBounded(ledger, 262144));
        try
        {
            if (!CryptographicOperations.FixedTimeEquals(SHA256.HashData(a), SHA256.HashData(b))) throw new CryptographicException("ختم المجلد لا يطابق سجل هذا الجهاز.");
            var binding = JsonSerializer.Deserialize<Binding>(a) ?? throw new InvalidDataException("ختم جهاز فارغ.");
            if (binding.Version != 1 || !Guid.TryParseExact(binding.StoreId, "N", out _) || binding.DeviceFingerprint != context.Fingerprint || binding.Admissions is null || binding.Admissions.Length > 100 || binding.Admissions.Any(x => x is null) || binding.Admissions.Select(x => x.SchoolId).Distinct().Count() != binding.Admissions.Length) throw new CryptographicException("ختم البيانات ليس لهذا الجهاز.");
            string[]? recordedSchools = null;
            foreach (var item in binding.Admissions)
            {
                if (!SchoolDeviceGrant476.ValidSchool(item.SchoolId)) throw new InvalidDataException("مدرسة الختم غير صالحة.");
                if (item.Method == "owner476") SchoolDeviceGrant476.Verify(item.Authorization ?? "", new(item.SchoolId, context.Fingerprint, item.InitialDigest));
                else if (item.Method == "pre476-native-session") { if (!context.MigrationSchools.Contains(item.SchoolId, StringComparer.Ordinal)) throw new CryptographicException("مدرسة الختم ليست ضمن إثبات الترحيل الأصلي."); }
                else if (item.Method == "original-host")
                {
                    if (context.HostSchool == item.SchoolId || replacingOriginalHost == item.SchoolId) continue;
                    if (replacingOriginalHost is null) throw new CryptographicException("لم يثبت تفويض خادم المدرسة الأصلي.");
                    recordedSchools ??= ReadSchools(context.DataDirectory);
                    if (recordedSchools.Contains(item.SchoolId, StringComparer.Ordinal))
                        throw new InvalidOperationException("توجد بيانات من تثبيت المدرسة السابقة. استخدم مجلد تثبيت مستقلًا للمدرسة الجديدة أو استعد تفويض المدرسة السابقة.");
                }
                else if (item.Method is "hosted-login588" or "verified-archive693") { if (item.Authorization is not null || item.InitialDigest.Length != 64 || !item.InitialDigest.All(Uri.IsHexDigit)) throw new CryptographicException("إثبات اعتماد الاستضافة غير صالح."); }
                else throw new InvalidDataException("مصدر اعتماد الجهاز غير صالح.");
            }
            if (restoreStamp)
            {
                if (Directory.EnumerateFileSystemEntries(context.DataDirectory).Any())
                    throw new IOException("تغير مجلد البيانات أثناء استعادة اعتماد الجهاز؛ لم يُستبدل محتواه.");
                Atomic(stamp, protectedStamp, overwrite: false);
            }
            // Replacement drops unverified host entries only after the data checks above.
            return replacingOriginalHost is null ? binding : binding with
            {
                Admissions = binding.Admissions.Where(item => item.Method != "original-host" ||
                    item.SchoolId == context.HostSchool).ToArray()
            };
        }
        finally { CryptographicOperations.ZeroMemory(a); CryptographicOperations.ZeroMemory(b); }
    }
    internal static string ApprovalDigest481(Context context)
    {
        lock (Gate) return DataDigest(context.DataDirectory, ignoreEmptyWal: true);
    }
    internal static string CreateRequest(Context context, string school)
    {
        lock (Gate)
        {
            var current = OpenContext(context.DataDirectory, context.DeviceHome, null, context.HostSchool);
            if (current.Fingerprint != context.Fingerprint) throw new CryptographicException("تغيرت هوية الجهاز؛ أعد إنشاء الطلب.");
            var schools = ReadSchools(context.DataDirectory); school = school.Trim().ToUpperInvariant();
            if (schools.Length > 0 && !schools.Contains(school, StringComparer.Ordinal) && !AdditionalSchoolAllowed489(context, current, school)) throw new InvalidDataException("توجد بيانات مدرسة أخرى لا يمكن اعتمادها بطلب هذه المدرسة. افتح التثبيت الأصلي لاعتماد تلك البيانات، أو استخدم مجلد تثبيت مستقل للمدرسة الجديدة؛ ملفاتك محفوظة.");
            return SchoolDeviceGrant476.CreateRequest(school, context.Fingerprint, DataDigest(context.DataDirectory, ignoreEmptyWal: true));
        }
    }
    internal static void Apply(Context context, string requestText, string code)
    {
        lock (Gate)
        {
            var request = SchoolDeviceGrant476.ParseRequest(requestText);
            if (request.Scope != "school-data-device") throw new InvalidDataException("تصريح الخادم لا يجيز فتح بيانات عميل على هذا الجهاز.");
            var current = OpenContext(context.DataDirectory, context.DeviceHome, null, context.HostSchool);
            if (request.DeviceFingerprint != current.Fingerprint)
                throw new InvalidDataException("طلب الاعتماد مرتبط بمفتاح جهاز آخر. استخدم حساب Windows والجهاز اللذين أُنشئ عليهما الطلب.");
            if (!MatchesApprovalDigest(context.DataDirectory, request.DataDigest))
                throw new InvalidDataException("تغيّرت نسخة ملفات المدرسة بعد إنشاء الطلب. انتظر اكتمال الحفظ والمزامنة ثم أنشئ طلبًا جديدًا لهذه النسخة.");
            var schools = ReadSchools(context.DataDirectory);
            if (schools.Length > 0 && !schools.Contains(request.SchoolId, StringComparer.Ordinal) && !AdditionalSchoolAllowed489(context, current, request.SchoolId)) throw new InvalidDataException("التصريح لا يخص المدرسة الموجودة.");
            SchoolDeviceGrant476.Verify(code, request);
            Binding? existing = null;
            try { existing = ReadPair(current, replacingOriginalHost: context.AdditionalSchool489 == request.SchoolId ? request.SchoolId : null); }
            catch (Exception error) when (error is IOException or InvalidDataException or UnauthorizedAccessException or CryptographicException or Win32Exception or JsonException)
            { System.Diagnostics.Trace.WriteLine("Owner-approved binding replacement: " + error.GetType().Name); }
            var admissions = (existing?.Admissions ?? []).Where(a => a.SchoolId != request.SchoolId).Append(new Admission(request.SchoolId, "owner476", request.DataDigest, code)).ToArray();
            WritePair(current, new(1, existing?.StoreId ?? Guid.NewGuid().ToString("N"), current.Fingerprint, admissions), preserveOld: true);
            _ = ReadPair(current);
        }
    }
    private static void WritePair(Context context, Binding binding, bool preserveOld)
    {
        var bytes = JsonSerializer.SerializeToUtf8Bytes(binding);
        try
        {
            var protectedBytes = Protect(bytes); var stamp = Path.Combine(context.DataDirectory, StampName); var ledger = Ledger(context);
            if (preserveOld)
                foreach (var path in new[] { stamp, ledger }) if (File.Exists(path)) File.Copy(path, path + ".before-" + Guid.NewGuid().ToString("N"), false);
            Directory.CreateDirectory(Path.GetDirectoryName(ledger)!);
            Atomic(ledger, protectedBytes, overwrite: true); Atomic(stamp, protectedBytes, overwrite: true);
        }
        finally { CryptographicOperations.ZeroMemory(bytes); }
    }
    // Stream-deserialize only identity properties in legacy JSON; large student,
    // finance, image and history arrays are ignored without materializing them.
    private sealed class IdentityEnvelope
    {
        [System.Text.Json.Serialization.JsonPropertyName("database")] public IdentityEnvelope? Database { get; set; }
        [System.Text.Json.Serialization.JsonPropertyName("settings")] public IdentitySettings? Settings { get; set; }
        [System.Text.Json.Serialization.JsonPropertyName("v12")] public IdentityVersion? V12 { get; set; }
    }
    private sealed class IdentitySettings
    {
        [System.Text.Json.Serialization.JsonPropertyName("schoolCode")] public string? School { get; set; }
        [System.Text.Json.Serialization.JsonPropertyName("workspaceOfficialAuthenticated")] public bool Official { get; set; }
        [System.Text.Json.Serialization.JsonPropertyName("offlineAccount")] public IdentityTenant? Account { get; set; }
    }
    private sealed class IdentityVersion { [System.Text.Json.Serialization.JsonPropertyName("tenant")] public IdentityTenant? Tenant { get; set; } }
    private sealed class IdentityTenant
    {
        [System.Text.Json.Serialization.JsonPropertyName("schoolId")] public string? School { get; set; }
        [System.Text.Json.Serialization.JsonPropertyName("registered")] public bool Registered { get; set; }
    }
    private static string[] ReadSchools(string directory)
    {
        var schools = new HashSet<string>(StringComparer.Ordinal); var officialWithoutIdentity = false;
        foreach (var file in DataFiles(directory).Where(p => p.EndsWith(".db3", StringComparison.OrdinalIgnoreCase) || p.EndsWith(".json", StringComparison.OrdinalIgnoreCase) || p.EndsWith(".json.bak", StringComparison.OrdinalIgnoreCase)))
        {
            RejectLinks(file);
            if (new FileInfo(file).Length == 0) continue;
            if (file.EndsWith(".db3", StringComparison.OrdinalIgnoreCase))
            {
                SQLitePCL.Batteries_V2.Init();
                using var db = new SqliteConnection(new SqliteConnectionStringBuilder { DataSource = file, Mode = SqliteOpenMode.ReadOnly, Cache = SqliteCacheMode.Private, Pooling = false }.ToString()); db.Open();
                using (var header = db.CreateCommand())
                {
                    header.CommandText = "SELECT school_id FROM workspace_snapshot WHERE slot=1 LIMIT 1";
                    if (header.ExecuteScalar() is string school) Add(school);
                }
                // Only identity sections are extracted. No business hydration,
                // EnsureSchema, import, journal confirmation, or migration occurs.
                var paths = new[] { "$.settings", "$.v12.tenant", "$.database.settings", "$.database.v12.tenant" };
                var columns = string.Join(",", paths.Select(path => "json_extract(CAST(payload_json AS TEXT), '" + path + "')"));
                // The normal workspace reader creates this optional history
                // table when opening older SQLite stores. Admission must stay
                // read-only, so inspect its real presence instead of running a
                // migration or treating an unrelated SQL failure as absence.
                using var historySchema = db.CreateCommand();
                historySchema.CommandText = "SELECT type FROM sqlite_schema WHERE name='workspace_snapshot_history' COLLATE NOCASE";
                var historyType = historySchema.ExecuteScalar();
                if (historyType is not null && !string.Equals(historyType as string, "table", StringComparison.Ordinal))
                    throw new InvalidDataException("بنية سجل نسخ المدرسة غير صالحة؛ لم تُغيّر الملفات.");
                var sources = historyType is null
                    ? new[] { "(SELECT payload_json FROM workspace_snapshot WHERE slot=1)" }
                    : new[] { "(SELECT payload_json FROM workspace_snapshot WHERE slot=1)", "(SELECT payload_json FROM workspace_snapshot_history ORDER BY id DESC LIMIT 5)" };
                foreach (var source in sources)
                {
                    using var query = db.CreateCommand(); query.CommandText = "SELECT " + columns + " FROM " + source;
                    var sections = new List<(string Json, bool Settings)>();
                    using (var reader = query.ExecuteReader())
                        while (reader.Read())
                            for (var i = 0; i < paths.Length; i++) if (!reader.IsDBNull(i)) sections.Add((reader.GetString(i), i % 2 == 0));
                    foreach (var section in sections)
                    {
                        if (Encoding.UTF8.GetByteCount(section.Json) > 1024 * 1024) throw new InvalidDataException("قسم هوية المدرسة يتجاوز الحد المسموح.");
                        using var metadata = JsonDocument.Parse(section.Json);
                        Identity(ResolvePart(db, metadata.RootElement), section.Settings, db);
                    }
                }
            }
            else
            {
                using var stream = new FileStream(file, FileMode.Open, FileAccess.Read, FileShare.Read);
                if (stream.Length > 256L * 1024 * 1024) throw new InvalidDataException("تعذر فحص هوية ملف البيانات الكبير؛ احتفظ به وراجع الإدارة.");
                // Some supported legacy JSON backups carry the UTF-8 BOM.
                var prefix = new byte[3]; var read = stream.Read(prefix, 0, 3); stream.Position = read == 3 && prefix[0] == 239 && prefix[1] == 187 && prefix[2] == 191 ? 3 : 0;
                var identity = JsonSerializer.Deserialize<IdentityEnvelope>(stream) ?? throw new InvalidDataException("ملف هوية المدرسة فارغ.");
                identity = identity.Database ?? identity;
                Add(identity.Settings?.School ?? ""); Add(identity.Settings?.Account?.School ?? ""); Add(identity.V12?.Tenant?.School ?? "");
                if ((identity.Settings?.Official == true || identity.V12?.Tenant?.Registered == true) && string.IsNullOrEmpty(identity.Settings?.School) && string.IsNullOrEmpty(identity.Settings?.Account?.School) && string.IsNullOrEmpty(identity.V12?.Tenant?.School)) officialWithoutIdentity = true;
            }
        }
        var lockPath = Path.Combine(directory, "school-official-workspace.lock");
        if (File.Exists(lockPath))
        {
            // Existing workspace commits may contain one UTF-8 BOM. Keep the
            // bounded read and all identity checks; do not rewrite the lock.
            var lockBytes = ReadBounded(lockPath, 16384);
            var offset = lockBytes.AsSpan().StartsWith(Encoding.UTF8.Preamble) ? Encoding.UTF8.Preamble.Length : 0;
            using var metadata = JsonDocument.Parse(lockBytes.AsMemory(offset));
            if (metadata.RootElement.TryGetProperty("schoolId", out var school)) Add(school.GetString() ?? "");
        }
        if (schools.Count == 0 && officialWithoutIdentity) throw new InvalidDataException("توجد مساحة مدرسة معتمدة دون هوية صالحة؛ لا يمكن اعتبارها بيانات فارغة.");
        return schools.OrderBy(s => s, StringComparer.Ordinal).ToArray();
        void Add(string school) { if (string.IsNullOrWhiteSpace(school)) return; school = school.ToUpperInvariant(); if (!SchoolDeviceGrant476.ValidSchool(school)) throw new InvalidDataException("هوية المدرسة المحفوظة غير صالحة؛ لم تُغيّر."); schools.Add(school); }
        void Identity(JsonElement value, bool settings, SqliteConnection? db)
        {
            if (value.ValueKind != JsonValueKind.Object) return;
            var code = value.TryGetProperty(settings ? "schoolCode" : "schoolId", out var id) && id.ValueKind == JsonValueKind.String ? id.GetString() ?? "" : "";
            Add(code);
            if (settings && value.TryGetProperty("offlineAccount", out var account))
            {
                if (db is not null) account = ResolvePart(db, account);
                if (account.ValueKind == JsonValueKind.Object && account.TryGetProperty("schoolId", out var accountSchool) && accountSchool.ValueKind == JsonValueKind.String) Add(accountSchool.GetString() ?? "");
            }
            if (code.Length == 0 && value.TryGetProperty(settings ? "workspaceOfficialAuthenticated" : "registered", out var official) && official.ValueKind == JsonValueKind.True)
                officialWithoutIdentity = true;
        }
    }
    private static JsonElement ResolvePart(SqliteConnection db, JsonElement value)
    {
        if (value.ValueKind != JsonValueKind.Object || !value.TryGetProperty("$schoolPart311", out var reference)) return value;
        var expected = reference.GetString() ?? "";
        if (!System.Text.RegularExpressions.Regex.IsMatch(expected, @"\A[a-f0-9]{64}\z")) throw new InvalidDataException("مرجع هوية المدرسة غير صالح.");
        using var query = db.CreateCommand(); query.CommandText = "SELECT bytes,data_gzip FROM workspace_parts311 WHERE sha256=$sha LIMIT 1"; query.Parameters.AddWithValue("$sha", expected);
        using var reader = query.ExecuteReader();
        if (!reader.Read() || reader.GetInt64(0) is < 2 or > 1048576) throw new InvalidDataException("جزء هوية المدرسة مفقود أو أكبر من الحد المسموح.");
        var expectedBytes = reader.GetInt64(0); var compressed = (byte[])reader[1];
        if (compressed.Length > 1048576) throw new InvalidDataException("جزء هوية المدرسة المضغوط غير صالح.");
        using var input = new MemoryStream(compressed, false); using var gzip = new System.IO.Compression.GZipStream(input, System.IO.Compression.CompressionMode.Decompress);
        using var output = new MemoryStream(); var buffer = new byte[8192]; int count;
        while ((count = gzip.Read(buffer, 0, buffer.Length)) > 0) { if (output.Length + count > expectedBytes) throw new InvalidDataException("حجم هوية المدرسة لا يطابق مرجعها."); output.Write(buffer, 0, count); }
        var bytes = output.ToArray();
        if (bytes.Length != expectedBytes || Convert.ToHexString(SHA256.HashData(bytes)).ToLowerInvariant() != expected) throw new InvalidDataException("بصمة هوية المدرسة لا تطابق الجزء المحفوظ.");
        using var document = JsonDocument.Parse(bytes); return document.RootElement.Clone();
    }
    private static string[] DataFiles(string directory)
    {
        RejectLinks(directory);
        return Directory.EnumerateFiles(directory).Where(p =>
        {
            var name = Path.GetFileName(p);
            var supported = name.StartsWith("school-management-v1393.", StringComparison.OrdinalIgnoreCase) || name.StartsWith("school-management-v1392.", StringComparison.OrdinalIgnoreCase) || name.StartsWith("school-management.", StringComparison.OrdinalIgnoreCase) || name.StartsWith("school-workspace-SCH-", StringComparison.OrdinalIgnoreCase) || name.StartsWith("school-account495-SCH-", StringComparison.OrdinalIgnoreCase) || name.StartsWith("school-manager720-SCH-", StringComparison.OrdinalIgnoreCase);
            return supported && (name.EndsWith(".json", StringComparison.OrdinalIgnoreCase) || name.EndsWith(".json.bak", StringComparison.OrdinalIgnoreCase) || name.EndsWith(".db3", StringComparison.OrdinalIgnoreCase) || name.EndsWith(".db3-wal", StringComparison.OrdinalIgnoreCase));
        }).OrderBy(Path.GetFileName, StringComparer.Ordinal).ToArray();
    }
    internal static bool MatchesApprovalDigest(string directory, string expected)
    {
        var digests = ReadApprovalDigests731(directory, ignoreEmptyWal: true, includeLegacy: true);
        return expected == digests.Current || expected == digests.Legacy;
    }

    internal static string DataDigest(string directory, bool ignoreEmptyWal = false)
        => ReadApprovalDigests731(directory, ignoreEmptyWal, includeLegacy: false).Current;

    // Existing requests accept either treatment of an empty SQLite WAL. Hash
    // both exact byte formats from one read, never from length/time metadata.
    private static (string Current, string? Legacy) ReadApprovalDigests731(string directory, bool ignoreEmptyWal, bool includeLegacy)
    {
        using var hash = IncrementalHash.CreateHash(HashAlgorithmName.SHA256);
        var files = DataFiles(directory).ToList(); var lockPath = Path.Combine(directory, "school-official-workspace.lock"); if (File.Exists(lockPath)) files.Add(lockPath);
        // Without an empty WAL the two formats are identical; do not double
        // hashing work for the ordinary case. This selects computation only;
        // every accepted digest still comes from the complete opened bytes.
        var differentFormats = includeLegacy && files.Any(file => file.EndsWith(".db3-wal", StringComparison.OrdinalIgnoreCase) && File.Exists(file[..^4]) && new FileInfo(file).Length == 0);
        using var legacy = differentFormats ? IncrementalHash.CreateHash(HashAlgorithmName.SHA256) : null;
        foreach (var file in files.OrderBy(Path.GetFileName, StringComparer.Ordinal))
        {
            RejectLinks(file); var name = Encoding.UTF8.GetBytes(Path.GetFileName(file));
            using var input = new FileStream(file, FileMode.Open, FileAccess.Read, FileShare.Read);
            // SQLite may create or remove an empty WAL without changing any database page.
            var skipEmptyWal = ignoreEmptyWal && input.Length == 0 && file.EndsWith(".db3-wal", StringComparison.OrdinalIgnoreCase) && File.Exists(file[..^4]);
            var nameLength = BitConverter.GetBytes(name.Length); var length = BitConverter.GetBytes(input.Length);
            if (!skipEmptyWal) { hash.AppendData(nameLength); hash.AppendData(name); hash.AppendData(length); }
            if (legacy is not null) { legacy.AppendData(nameLength); legacy.AppendData(name); legacy.AppendData(length); }
            var buffer = new byte[65536]; int read;
            while ((read = input.Read(buffer, 0, buffer.Length)) > 0)
            {
                hash.AppendData(buffer.AsSpan(0, read));
                legacy?.AppendData(buffer.AsSpan(0, read));
            }
        }
        return (Convert.ToHexString(hash.GetHashAndReset()).ToLowerInvariant(),
            legacy is null ? null : Convert.ToHexString(legacy.GetHashAndReset()).ToLowerInvariant());
    }
    private static void RejectLinks(string path)
    {
        for (string? cursor = Path.GetFullPath(path); cursor is not null; cursor = Path.GetDirectoryName(cursor))
            if ((File.Exists(cursor) || Directory.Exists(cursor)) && (File.GetAttributes(cursor) & FileAttributes.ReparsePoint) != 0) throw new IOException("مسار اعتماد الجهاز لا يجوز أن يكون رابطًا.");
    }
    private static byte[] ReadBounded(string path, int limit)
    {
        RejectLinks(path); using var input = new FileStream(path, FileMode.Open, FileAccess.Read, FileShare.Read);
        if (input.Length is < 2 || input.Length > limit) throw new InvalidDataException("سجل حماية الجهاز غير صالح.");
        var value = new byte[(int)input.Length]; input.ReadExactly(value); return value;
    }
    private static void Atomic(string path, byte[] bytes, bool overwrite)
    {
        RejectLinks(path); var temp = path + "." + Guid.NewGuid().ToString("N") + ".tmp";
        try { using (var output = new FileStream(temp, FileMode.CreateNew, FileAccess.Write, FileShare.None)) { output.Write(bytes); output.Flush(true); } File.Move(temp, path, overwrite); }
        finally { if (File.Exists(temp)) File.Delete(temp); }
    }
    [StructLayout(LayoutKind.Sequential)] private struct Blob { public int Length; public IntPtr Data; }
    [DllImport("crypt32.dll", SetLastError = true, CharSet = CharSet.Unicode)] [return: MarshalAs(UnmanagedType.Bool)] private static extern bool CryptProtectData(ref Blob input, string description, IntPtr entropy, IntPtr reserved, IntPtr prompt, int flags, out Blob output);
    [DllImport("crypt32.dll", SetLastError = true)] [return: MarshalAs(UnmanagedType.Bool)] private static extern bool CryptUnprotectData(ref Blob input, IntPtr description, IntPtr entropy, IntPtr reserved, IntPtr prompt, int flags, out Blob output);
    [DllImport("kernel32.dll")] private static extern IntPtr LocalFree(IntPtr memory);
    private static byte[] Protect(byte[] bytes) => Dpapi(bytes, true);
    private static byte[] Unprotect(byte[] bytes) => Dpapi(bytes, false);
    private static byte[] Dpapi(byte[] bytes, bool protect)
    {
        var input = new Blob { Length = bytes.Length, Data = Marshal.AllocHGlobal(bytes.Length) }; Blob output = default;
        try
        {
            Marshal.Copy(bytes, 0, input.Data, bytes.Length);
            var ok = protect ? CryptProtectData(ref input, "School device authorization 476", IntPtr.Zero, IntPtr.Zero, IntPtr.Zero, 1, out output) : CryptUnprotectData(ref input, IntPtr.Zero, IntPtr.Zero, IntPtr.Zero, IntPtr.Zero, 1, out output);
            if (!ok) throw new Win32Exception(Marshal.GetLastWin32Error());
            if (output.Length is < 2 or > 262144) throw new CryptographicException("سجل حماية الجهاز غير صالح.");
            var result = new byte[output.Length]; Marshal.Copy(output.Data, result, 0, result.Length); return result;
        }
        finally
        {
            for (var i = 0; i < input.Length; i++) Marshal.WriteByte(input.Data, i, 0); Marshal.FreeHGlobal(input.Data);
            if (output.Data != IntPtr.Zero) { for (var i = 0; i < output.Length; i++) Marshal.WriteByte(output.Data, i, 0); LocalFree(output.Data); }
        }
    }
#else
    internal static Task EnsureCurrentAsync() => Task.CompletedTask;
    internal static void RequireCurrentSchool(string school) { }
    internal static void RequireWorkspaceSchool489(string school) { }
    internal static void AuthorizeVerifiedRecovery(string sourceDirectory, string destinationDirectory, string school) { }
    internal static string CreateRequest(Context context, string school) => throw new PlatformNotSupportedException();
    internal static void Apply(Context context, string requestText, string code) => throw new PlatformNotSupportedException();
#endif
}
