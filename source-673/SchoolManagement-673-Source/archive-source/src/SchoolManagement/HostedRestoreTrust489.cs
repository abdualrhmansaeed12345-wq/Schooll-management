using System;
using System.IO;
using System.Security.Cryptography;
using System.Text.Json;
using System.Threading.Tasks;
namespace SchoolManagement.Mobile;

// Reuse only a profile already verified on this installation. A restored JSON
// snapshot is never allowed to introduce or change an HTTPS authority.
internal static class HostedRestoreTrust489
{
    internal static async Task PrepareAsync(string original, string recovered, string school, long maximum, Func<bool> current)
    {
        VerifiedDocumentWrite461.RequireCurrent(current);
        if (!string.Equals(original, SchoolStorage.AppDataDirectory, StringComparison.Ordinal))
            throw new InvalidOperationException("تغيّرت مساحة الاستضافة أثناء الاستعادة.");
        var profile = HostedSchoolProfileStore489.Read(school);
        if (profile is null) return;
        var bytes = SchoolSqliteWorkspaceStore.ReadTrustMetadata723(SchoolSqliteWorkspaceStore.DatabasePath(recovered, WorkspacePolicy.OfficialFile), school);
        try
        {
            using var document = JsonDocument.Parse(bytes); var data = document.RootElement;
            PortableRestoreIdentity461.Validate(data, school);
            var settings = data.GetProperty("settings");
            if (settings.TryGetProperty("hybridLink435", out var hybrid) && hybrid.ValueKind != JsonValueKind.Null)
                throw new InvalidDataException("النسخة مرتبطة بكمبيوتر محلي؛ لم تتحول إلى استضافة مستقلة.");
            if (settings.TryGetProperty("hostedPrimary489", out var descriptor) && descriptor.ValueKind != JsonValueKind.Null)
            {
                var declared = JsonSerializer.Deserialize<HostedSchoolProfile489>(descriptor.GetRawText())?.Validate();
                if (declared != profile) throw new InvalidDataException("استضافة النسخة لا تطابق اتصال المدرسة المعتمد.");
            }
            var found = false;
            void Same(string endpoint)
            {
                if (endpoint.Length == 0) return;
                found = true;
                if (endpoint != profile.Endpoint) throw new InvalidDataException("عنوان النسخة مختلف عن استضافة المدرسة؛ لم تُنقل العمليات إلى خادم آخر.");
            }
            Same(WorkspacePolicy.Text(settings, "syncUrl")); Same(WorkspacePolicy.Text(settings, "syncApiUrl"));
            if (settings.TryGetProperty("syncV6", out var sync)) Same(WorkspacePolicy.Text(sync, "endpoint"));
            if (data.TryGetProperty("v12", out var extension) && extension.TryGetProperty("tenant", out var tenant)) Same(WorkspacePolicy.Text(tenant, "endpoint"));
            if (!found) throw new InvalidDataException("النسخة المستعادة لا تحمل اتصال المدرسة المعتمد.");
        }
        finally { CryptographicOperations.ZeroMemory(bytes); }
        VerifiedDocumentWrite461.RequireCurrent(current);
        var directory = Path.Combine(recovered, "HostedSchoolProfiles489"); Directory.CreateDirectory(directory);
        await VerifiedDocumentWrite461.WriteAtomicAsync(Path.Combine(directory, profile.SchoolId + ".json"), JsonSerializer.SerializeToUtf8Bytes(profile), current).ConfigureAwait(false);
        VerifiedDocumentWrite461.RequireCurrent(current);
    }
}
