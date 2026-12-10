using System;
using System.Collections.Generic;
using System.ComponentModel;
using System.IO;
using System.Linq;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;
#if WINDOWS
using System.Security.AccessControl;
using System.Security.Principal;
#endif

namespace SchoolManagement.Mobile;

// A host grant authorizes one machine key for one existing school. It never
// replaces the directory owner, TLS identity, school reservation or cloud route.
internal static partial class SchoolInstallationProof476
{
    internal const string HostScope476 = "school-host-device";
    internal sealed record HostRequest476(string School, string Fingerprint, string Request, bool LocalCandidate, string Slot);
#if WINDOWS
    private sealed record HostState(string School, string Fingerprint, bool Approved, bool LocalCandidate);
    private static readonly object HostGate476 = new();
    private static string HostArea(string root) => Path.Combine(Path.GetFullPath(root), "HostAuthorization476");
    private static string Fingerprint(RSA key) => Convert.ToHexString(SHA256.HashData(key.ExportSubjectPublicKeyInfo())).ToLowerInvariant();
    internal static string HostDigest476(string school, string fingerprint) => Convert.ToHexString(SHA256.HashData(JsonSerializer.SerializeToUtf8Bytes(new { version = 1, purpose = HostScope476, schoolId = school, ownerKeyFingerprint = fingerprint }))).ToLowerInvariant();
    private static void ExactFields(JsonElement value, params string[] names)
    {
        if (value.ValueKind != JsonValueKind.Object) throw new InvalidDataException("Invalid host descriptor.");
        var fields = value.EnumerateObject().ToArray();
        if (fields.Length != names.Length || fields.Select(p => p.Name).Distinct(StringComparer.Ordinal).Count() != fields.Length || fields.Any(p => !names.Contains(p.Name, StringComparer.Ordinal))) throw new InvalidDataException("Invalid or duplicate host fields.");
    }
    private static string KnownSchool(string root, string expected = "")
    {
        RejectLinks(root); var schools = new HashSet<string>(StringComparer.Ordinal);
        foreach (var path in new[] {
            Path.Combine(root, "Provisioning449", "reservation.json"),
            Path.Combine(root, "Public", "school-provisioning449.public.json"),
            Path.Combine(root, "Public", "school-connection.public.json"),
            Path.Combine(root, "artifacts", "LocalHost435", "selected-school.json") })
            if (File.Exists(path)) { using var document = ReadJson(path); Add(Text(document.RootElement, "schoolId")); }
        var hosts = Path.Combine(root, "artifacts", "LocalHost435");
        if (Directory.Exists(hosts)) foreach (var directory in Directory.EnumerateDirectories(hosts))
            if (Path.GetFileName(directory).StartsWith("SCH-", StringComparison.Ordinal)) { RejectLinks(directory); Add(Path.GetFileName(directory)); }
        if (schools.Count == 0)
        {
            var area = HostArea(root); var active = Path.Combine(area, "active.json"); var pending = Path.Combine(area, "pending.json");
            if (File.Exists(active) || File.Exists(pending)) Add(Descriptor(Slot(root, File.Exists(active) ? active : pending)).School);
            else if (SchoolDeviceGrant476.ValidSchool(expected)) return expected; // Explicit existing-school intent, never admission without a signed permit.
        }
        if (schools.Count == 0) throw new InvalidDataException("لم تكتمل تهيئة هوية المدرسة. افتح SchoolSetup واختر المدرسة والشبكة ثم تهيئة المدرسة / متابعة الإعداد في مجلد التثبيت الحالي.");
        if (schools.Count > 1) throw new InvalidDataException("عُثر على أكثر من رمز مدرسة في مجلد التثبيت. راجع مجلد المدرسة الصحيح أو استعد هويتها الأصلية قبل الاعتماد.");
        var school = schools.Single();
        if (expected.Length > 0 && expected != school) throw new InvalidDataException("الرمز المدخل لا يطابق المدرسة المثبتة؛ لم تتغير هويتها.");
        return school;
        void Add(string school) { if (!SchoolDeviceGrant476.ValidSchool(school)) throw new InvalidDataException("رمز المدرسة المحفوظ غير صالح."); schools.Add(school); }
    }
    internal const string LocalModeFile744 = "school-local-only744.json";
    internal static bool HasNetworkProfile744(string root) =>
        File.Exists(Path.Combine(root, "Public", "school-connection.public.json")) ||
        File.Exists(Path.Combine(root, "Public", "school-provisioning449.public.json")) ||
        File.Exists(Path.Combine(root, "artifacts", "LocalHost435", "selected-school.json")) ||
        Directory.Exists(Path.Combine(root, "artifacts", "LocalHost435")) &&
            Directory.EnumerateDirectories(Path.Combine(root, "artifacts", "LocalHost435"), "SCH-*").Any();

    // This setting controls service startup only. Ownership and both signed
    // grants are independently verified for local and network installations.
    internal static string LocalOnlySchool744(string root)
    {
        var file = Path.Combine(root, "Public", LocalModeFile744);
        if (!File.Exists(file) || HasNetworkProfile744(root)) return "";
        using var json = ReadJson(file);
        var value = json.RootElement;
        ExactFields(value, "version", "mode", "schoolId");
        if (Number(value, "version") != 1 || Text(value, "mode") != "local-only")
            throw new InvalidDataException("تعذر قراءة وضع التشغيل المحلي المحفوظ.");
        var school = KnownSchool(root);
        if (Text(value, "schoolId") != school) throw new InvalidDataException("وضع التشغيل المحلي المحفوظ يخص مدرسة مختلفة.");
        return school;
    }
    private static RSA LoadMachineOwner(string area)
    {
        var path = Path.Combine(area, "owner.dpapi"); VerifyAcl(area, path);
        var clear = Unprotect(ReadBytes(path)); RSA? key = null;
        try
        {
            key = RSA.Create(); key.ImportPkcs8PrivateKey(clear, out var consumed);
            if (consumed != clear.Length || key.KeySize != 3072) throw new CryptographicException("Invalid host private key.");
            var challenge = RandomNumberGenerator.GetBytes(32);
            if (!key.VerifyData(challenge, key.SignData(challenge, HashAlgorithmName.SHA256, RSASignaturePadding.Pss), HashAlgorithmName.SHA256, RSASignaturePadding.Pss)) throw new CryptographicException("Private host proof failed.");
            var result = key; key = null; return result;
        }
        finally { key?.Dispose(); CryptographicOperations.ZeroMemory(clear); }
    }
    private static RSA OriginalOwner(string root, string school)
    {
        var area = Path.Combine(root, "Provisioning449");
        using var reservation = ReadJson(Path.Combine(area, "reservation.json")); var r = reservation.RootElement;
        ExactFields(r, "ok", "protocol", "schoolId", "revision", "state", "ownerKeyFingerprint");
        var revision = LongNumber(r, "revision"); var state = Text(r, "state");
        if (r.GetProperty("ok").ValueKind != JsonValueKind.True || Number(r, "protocol") != 1 || Text(r, "schoolId") != school || !(state == "Reserved" && revision == 0 || state == "Active" && revision > 0)) throw new InvalidDataException("Original reservation mismatch.");
        var key = LoadMachineOwner(area);
        try
        {
            var fingerprint = Fingerprint(key);
            if (Text(r, "ownerKeyFingerprint") != fingerprint) throw new CryptographicException("Reservation private owner mismatch.");
            var seedPath = Path.Combine(root, "Public", "school-provisioning449.public.json");
            if (File.Exists(seedPath))
            {
                using var seed = ReadJson(seedPath); var s = seed.RootElement;
                if (Number(s, "protocol") != 1 || s.GetProperty("reserved").ValueKind != JsonValueKind.True || Text(s, "schoolId") != school || Text(s, "ownerKeyFingerprint") != fingerprint) throw new InvalidDataException("Public seed owner mismatch.");
            }
            return key;
        }
        catch { key.Dispose(); throw; }
    }
    private static HostState ReadHostState(string root)
    {
        lock (HostGate476)
        {
            root = Path.GetFullPath(root); var school = KnownSchool(root);
            var active = Path.Combine(HostArea(root), "active.json");
            if (File.Exists(active)) return ReadPermit(root, school, Slot(root, active));
            using var owner = OriginalOwner(root, school);
            // SCHR1 authenticates a route, not the directory owner fingerprint.
            // Even a locally re-signed publish request cannot turn that public
            // statement into host authority. Existing hosts require one SCHD476 permit.
            return new(school, Fingerprint(owner), false, false);
        }
    }
    private static string Slot(string root, string pointer)
    {
        using var json = ReadJson(pointer); var p = json.RootElement; ExactFields(p, "version", "slot");
        var slot = Text(p, "slot");
        if (Number(p, "version") != 1 || !Guid.TryParseExact(slot, "N", out _)) throw new InvalidDataException("Invalid host approval slot.");
        var area = Path.Combine(HostArea(root), slot); RejectLinks(area); return area;
    }
    private static (string School, string Fingerprint, bool Local) Descriptor(string area)
    {
        using var json = ReadJson(Path.Combine(area, "request.json")); var p = json.RootElement;
        ExactFields(p, "version", "scope", "schoolId", "ownerKeyFingerprint", "keySource");
        var school = Text(p, "schoolId"); var fingerprint = Text(p, "ownerKeyFingerprint"); var source = Text(p, "keySource");
        if (Number(p, "version") != 1 || Text(p, "scope") != HostScope476 || !SchoolDeviceGrant476.ValidSchool(school) || !Regex.IsMatch(fingerprint, @"\A[a-f0-9]{64}\z") || source is not ("original449" or "local476")) throw new InvalidDataException("Invalid host request descriptor.");
        return (school, fingerprint, source == "local476");
    }
    private static HostState ReadPermit(string root, string school, string area)
    {
        var descriptor = Descriptor(area);
        if (descriptor.School != school) throw new InvalidDataException("Host permit belongs to another school.");
        using var key = descriptor.Local ? LoadMachineOwner(area) : OriginalOwner(root, school);
        if (Fingerprint(key) != descriptor.Fingerprint) throw new CryptographicException("Host permit private key mismatch.");
        var permitPath = Path.Combine(area, "authorization.dpapi"); VerifyAcl(area, permitPath);
        var clear = Unprotect(ReadBytes(permitPath));
        try
        {
            using var document = JsonDocument.Parse(new UTF8Encoding(false, true).GetString(clear)); var p = document.RootElement;
            ExactFields(p, "version", "scope", "schoolId", "ownerKeyFingerprint", "code");
            if (Number(p, "version") != 1 || Text(p, "scope") != HostScope476 || Text(p, "schoolId") != school || Text(p, "ownerKeyFingerprint") != descriptor.Fingerprint) throw new InvalidDataException("Host approval scope mismatch.");
            SchoolDeviceGrant476.Verify(Text(p, "code"), new(school, descriptor.Fingerprint, HostDigest476(school, descriptor.Fingerprint), HostScope476));
            return new(school, descriptor.Fingerprint, true, descriptor.Local);
        }
        finally { CryptographicOperations.ZeroMemory(clear); }
    }
    private static long LongNumber(JsonElement p, string name) => p.GetProperty(name).TryGetInt64(out var value) && value is >= 0 and <= 9007199254740991 ? value : throw new InvalidDataException("Invalid ownership number.");
    internal static HostRequest476 CreateHostRequest476(string root, string school)
    {
        lock (HostGate476)
        {
            root = Path.GetFullPath(root); school = KnownSchool(root, school);
            var area = HostArea(root); RejectLinks(area);
            var pending = Path.Combine(area, "pending.json");
            if (File.Exists(pending))
            {
                try
                {
                    var prior = Slot(root, pending); var d = Descriptor(prior);
                    using var key = d.Local ? LoadMachineOwner(prior) : OriginalOwner(root, school);
                    if (d.School != school || d.Fingerprint != Fingerprint(key)) throw new InvalidDataException("الطلب المحفوظ لا يطابق المدرسة ومفتاحها.");
                    return MakeRequest(d, prior);
                }
                catch (UnauthorizedAccessException) { throw; } // The original slot can be retried through the elevated helper.
                catch (Exception error) when (error is IOException or InvalidDataException or CryptographicException or Win32Exception or JsonException or InvalidOperationException or ArgumentException or KeyNotFoundException)
                { throw new InvalidDataException("تعذر قراءة مفتاح طلب الاعتماد المحفوظ. افتح التثبيت نفسه بحساب Windows الأصلي ثم أعد المحاولة. احتُفظ بالطلب.", error); }
            }
            RSA? original = null;
            try { original = OriginalOwner(root, school); }
            catch (Exception error) when (error is IOException or InvalidDataException or UnauthorizedAccessException or CryptographicException or Win32Exception or JsonException or InvalidOperationException or ArgumentException or KeyNotFoundException)
            { System.Diagnostics.Trace.WriteLine("A separate owner-approved local host key is required: " + error.GetType().Name); }
            using var owner = original ?? RSA.Create(3072);
            Directory.CreateDirectory(area); var slot = Path.Combine(area, Guid.NewGuid().ToString("N")); SecureHostDirectory(slot);
            var local = original is null; var fingerprint = Fingerprint(owner);
            if (local)
            {
                var privateBytes = owner.ExportPkcs8PrivateKey();
                try { WriteHostAtomic(Path.Combine(slot, "owner.dpapi"), ProtectHost(privateBytes), false); }
                finally { CryptographicOperations.ZeroMemory(privateBytes); }
            }
            WriteHostAtomic(Path.Combine(slot, "request.json"), JsonSerializer.SerializeToUtf8Bytes(new { version = 1, scope = HostScope476, schoolId = school, ownerKeyFingerprint = fingerprint, keySource = local ? "local476" : "original449" }), false);
            try { WriteHostAtomic(pending, JsonSerializer.SerializeToUtf8Bytes(new { version = 1, slot = Path.GetFileName(slot) }), false); }
            catch (IOException) when (File.Exists(pending))
            {
                // Another process published its protected slot first. Discard only our unused files.
                foreach (var name in new[] { "owner.dpapi", "request.json", "owner-acl.json" })
                    File.Delete(Path.Combine(slot, name));
                Directory.Delete(slot);
                return CreateHostRequest476(root, school);
            }
            return MakeRequest((school, fingerprint, local), slot);
        }
        static HostRequest476 MakeRequest((string School, string Fingerprint, bool Local) d, string slot) => new(d.School, d.Fingerprint, SchoolDeviceGrant476.CreateRequest(d.School, d.Fingerprint, HostDigest476(d.School, d.Fingerprint), HostScope476), d.Local, slot);
    }
    // Resume the exact request already prepared on this computer. This lookup
    // never creates a key, changes a pointer, or replaces an unreadable request.
    internal static HostRequest476 ReadHostRequest476(string root, string requestText)
    {
        lock (HostGate476)
        {
            root = Path.GetFullPath(root);
            var parsed = SchoolDeviceGrant476.ParseRequest(requestText);
            if (parsed.Scope != HostScope476 || parsed.DataDigest != HostDigest476(parsed.SchoolId, parsed.DeviceFingerprint))
                throw new InvalidDataException("طلب جهاز الخادم غير صالح أو يخص نطاقًا آخر.");
            var school = KnownSchool(root, parsed.SchoolId);
            Exception? lastError = null;
            foreach (var name in new[] { "pending.json", "active.json" })
            {
                var pointer = Path.Combine(HostArea(root), name);
                if (!File.Exists(pointer)) continue;
                try
                {
                    var slot = Slot(root, pointer); var descriptor = Descriptor(slot);
                    if (descriptor.School != school || descriptor.Fingerprint != parsed.DeviceFingerprint)
                        throw new InvalidDataException("طلب الخادم المحفوظ لا يطابق الطلب المعروض.");
                    using var key = descriptor.Local ? LoadMachineOwner(slot) : OriginalOwner(root, school);
                    if (Fingerprint(key) != parsed.DeviceFingerprint) throw new CryptographicException("تغير مفتاح طلب الخادم المحفوظ.");
                    return new(school, parsed.DeviceFingerprint, requestText.Trim(), descriptor.Local, slot);
                }
                catch (Exception error) when (error is IOException or InvalidDataException or UnauthorizedAccessException or CryptographicException or Win32Exception or JsonException or InvalidOperationException or ArgumentException or KeyNotFoundException)
                { lastError = error; }
            }
            throw new InvalidDataException("تعذر استعادة طلب الخادم نفسه. احتفظ بالتصريح والملفات ثم أعد المحاولة؛ لم يُنشأ مفتاح بديل.", lastError);
        }
    }
    internal static void ValidateHostAuthorization476(string root, HostRequest476 context, string code)
    {
        lock (HostGate476) { _ = ValidateHostAuthorizationCore476(Path.GetFullPath(root), context, code); }
    }
    private static (string School, string Slot) ValidateHostAuthorizationCore476(string root, HostRequest476 context, string code)
    {
        var school = KnownSchool(root, context.School);
        var parsed = SchoolDeviceGrant476.ParseRequest(context.Request);
        if (context.School != school || parsed.Scope != HostScope476 || parsed.SchoolId != school || parsed.DeviceFingerprint != context.Fingerprint || parsed.DataDigest != HostDigest476(school, context.Fingerprint)) throw new InvalidDataException("تصريح بيانات العميل لا يعتمد جهاز الخادم، أو تغير طلب الاعتماد.");
        var slot = Path.GetFullPath(context.Slot);
        if (!string.Equals(Path.GetDirectoryName(slot), HostArea(root), StringComparison.OrdinalIgnoreCase) || !Guid.TryParseExact(Path.GetFileName(slot), "N", out _)) throw new InvalidDataException("Invalid host request location.");
        var d = Descriptor(slot);
        using var key = d.Local ? LoadMachineOwner(slot) : OriginalOwner(root, school);
        if (d.School != school || d.Fingerprint != context.Fingerprint || Fingerprint(key) != context.Fingerprint || d.Local != context.LocalCandidate) throw new CryptographicException("تغير مفتاح طلب الخادم؛ لم يعتمد التصريح.");
        SchoolDeviceGrant476.Verify(code, parsed);
        return (school, slot);
    }
    internal static void ApplyHostAuthorization476(string root, HostRequest476 context, string code)
    {
        lock (HostGate476)
        {
            root = Path.GetFullPath(root);
            var (school, slot) = ValidateHostAuthorizationCore476(root, context, code);
            var bytes = JsonSerializer.SerializeToUtf8Bytes(new { version = 1, scope = HostScope476, schoolId = school, ownerKeyFingerprint = context.Fingerprint, code });
            try
            {
                var target = Path.Combine(slot, "authorization.dpapi");
                if (File.Exists(target)) { RejectLinks(target); File.Copy(target, target + ".before-" + Guid.NewGuid().ToString("N")); }
                WriteHostAtomic(target, ProtectHost(bytes), true);
                _ = ReadPermit(root, school, slot);
                WriteHostAtomic(Path.Combine(HostArea(root), "active.json"), JsonSerializer.SerializeToUtf8Bytes(new { version = 1, slot = Path.GetFileName(slot) }), true);
            }
            finally { CryptographicOperations.ZeroMemory(bytes); }
        }
    }
    private static void SecureHostDirectory(string path)
    {
        RejectLinks(path); if (Directory.Exists(path)) throw new IOException("Existing host request is preserved.");
        var creator = WindowsIdentity.GetCurrent().User?.Value ?? throw new UnauthorizedAccessException("Windows account unavailable.");
        var acl = new DirectorySecurity(); acl.SetAccessRuleProtection(true, false);
        foreach (var sid in new[] { "S-1-5-18", "S-1-5-32-544", "S-1-5-19", creator }.Distinct(StringComparer.Ordinal)) acl.AddAccessRule(new FileSystemAccessRule(new SecurityIdentifier(sid), FileSystemRights.FullControl, InheritanceFlags.ContainerInherit | InheritanceFlags.ObjectInherit, PropagationFlags.None, AccessControlType.Allow));
        var directory = new DirectoryInfo(path); directory.Create(acl); var actual = directory.GetAccessControl(AccessControlSections.Access);
        WriteHostAtomic(Path.Combine(path, "owner-acl.json"), JsonSerializer.SerializeToUtf8Bytes(new { protocol = 1, protection = "DPAPI-LocalMachine", creatorSid = creator, inheritanceProtected = actual.AreAccessRulesProtected, principals = actual.GetAccessRules(true, true, typeof(SecurityIdentifier)).Cast<FileSystemAccessRule>().Select(rule => new { sid = rule.IdentityReference.Value, rights = rule.FileSystemRights.ToString(), inherited = rule.IsInherited }).ToArray(), checkedAtUtc = DateTimeOffset.UtcNow.ToString("O") }), false);
    }
    private static void WriteHostAtomic(string path, byte[] bytes, bool overwrite)
    {
        RejectLinks(path); var temporary = path + "." + Guid.NewGuid().ToString("N") + ".tmp";
        try { using (var file = new FileStream(temporary, FileMode.CreateNew, FileAccess.Write, FileShare.None)) { file.Write(bytes); file.Flush(true); } File.Move(temporary, path, overwrite); }
        finally { if (File.Exists(temporary)) File.Delete(temporary); }
    }
    [DllImport("crypt32.dll", SetLastError = true, CharSet = CharSet.Unicode)] [return: MarshalAs(UnmanagedType.Bool)]
    private static extern bool CryptProtectData(ref Blob input, string description, IntPtr entropy, IntPtr reserved, IntPtr prompt, int flags, out Blob output);
    private static byte[] ProtectHost(byte[] clear)
    {
        var input = new Blob { Length = clear.Length, Data = Marshal.AllocHGlobal(clear.Length) }; Blob output = default;
        try
        {
            Marshal.Copy(clear, 0, input.Data, clear.Length);
            if (!CryptProtectData(ref input, "School approved host 476", IntPtr.Zero, IntPtr.Zero, IntPtr.Zero, 5, out output)) throw new Win32Exception(Marshal.GetLastWin32Error());
            if (output.Length is < 2 or > 32768) throw new CryptographicException("Invalid protected host proof size.");
            var result = new byte[output.Length]; Marshal.Copy(output.Data, result, 0, result.Length); return result;
        }
        finally
        {
            for (var i = 0; i < input.Length; i++) Marshal.WriteByte(input.Data, i, 0); Marshal.FreeHGlobal(input.Data);
            if (output.Data != IntPtr.Zero) { for (var i = 0; i < output.Length; i++) Marshal.WriteByte(output.Data, i, 0); LocalFree(output.Data); }
        }
    }
#else
    internal static HostRequest476 CreateHostRequest476(string root, string school) => throw new PlatformNotSupportedException();
    internal static HostRequest476 ReadHostRequest476(string root, string requestText) => throw new PlatformNotSupportedException();
    internal static void ValidateHostAuthorization476(string root, HostRequest476 context, string code) => throw new PlatformNotSupportedException();
    internal static void ApplyHostAuthorization476(string root, HostRequest476 context, string code) => throw new PlatformNotSupportedException();
#endif
}
