using System;
using System.IO;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;

namespace SchoolManagement.Mobile;

// Runs only inside the approved Windows host. The public result contains its
// certificate and public key; the machine-protected private key never leaves here.
internal static partial class SchoolInstallationProof476
{
#if WINDOWS
    internal static string HostRouteOwnerFingerprint492(string root, string school)
    {
        lock (HostGate476)
        {
            root = Path.GetFullPath(root);
            if (KnownSchool(root, school) != school) throw new InvalidDataException("هوية خادم المدرسة غير مطابقة.");
            var state = ReadHostState(root);
            if (!state.Approved || state.School != school) throw new InvalidDataException("يلزم تصريح جهاز الخادم قبل نشر اتصال المدرسة.");
            if (RequiresCloudOwnerTransfer(root)) throw new InvalidDataException("يلزم استكمال نقل ملكية الخادم قبل نشر مساراته.");
            return state.Fingerprint;
        }
    }

    internal static string CreateHostRoute492(string root, string school, string profileJson, long revision)
    {
        lock (HostGate476)
        {
            root = Path.GetFullPath(root);
            AssertRuntimeSchool(root, school);
            _ = HostRouteOwnerFingerprint492(root, school);
            var area = Slot(root, Path.Combine(HostArea(root), "active.json"));
            var descriptor = Descriptor(area);
            var approved = ReadPermit(root, school, area);
            if (!approved.Approved || approved.School != school || descriptor.School != school)
                throw new InvalidDataException("تصريح خادم المدرسة لا يطابق مسارات الاتصال.");
            using var key = descriptor.Local ? LoadMachineOwner(area) : OriginalOwner(root, school);
            if (Fingerprint(key) != descriptor.Fingerprint || descriptor.Fingerprint != approved.Fingerprint)
                throw new CryptographicException("مفتاح خادم المدرسة تغيّر أثناء إنشاء إثبات الاتصال.");
            var permitPath = Path.Combine(area, "authorization.dpapi");
            VerifyAcl(area, permitPath);
            var clear = Unprotect(ReadBytes(permitPath));
            try
            {
                using var document = JsonDocument.Parse(new UTF8Encoding(false, true).GetString(clear));
                var permit = document.RootElement;
                ExactFields(permit, "version", "scope", "schoolId", "ownerKeyFingerprint", "code");
                if (Number(permit, "version") != 1 || Text(permit, "scope") != HostScope476 ||
                    Text(permit, "schoolId") != school || Text(permit, "ownerKeyFingerprint") != descriptor.Fingerprint)
                    throw new InvalidDataException("تفويض خادم المدرسة لا يطابق المفتاح الحالي.");
                // Create verifies the fixed publisher's host grant again, including
                // its exact school, scope and digest, before signing public metadata.
                return SchoolHostRoute492.Create(profileJson, revision, key, Text(permit, "code"));
            }
            finally { CryptographicOperations.ZeroMemory(clear); }
        }
    }
#endif
}
