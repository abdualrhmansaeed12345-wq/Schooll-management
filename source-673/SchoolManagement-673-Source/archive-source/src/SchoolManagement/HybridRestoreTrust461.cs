using System;
using System.IO;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Threading.Tasks;

namespace SchoolManagement.Mobile;

// Preserve trust already held by this installation. Never import a certificate
// anchor, VPN approval or internet policy merely because a backup contains it.
internal static class HybridRestoreTrust461
{
    // Only the profile and VPN approval already held by this installation can pair the two origins.
    internal static string? PairedEndpoint747(string school,string expected)
    {
        var p=HybridProfileStore435.Read(school);
        if(p is null||p.SchoolId!=school||string.IsNullOrEmpty(p.PrivateEndpoint)||!SchoolApprovedAlias459.Matches(p))return null;
        if(expected==p.LocalEndpoint)return p.PrivateEndpoint;
        return expected==p.PrivateEndpoint?p.LocalEndpoint:null;
    }
    internal static async Task PrepareAsync(string original,string recovered,string school,long maximum,Func<bool> current)
    {
        VerifiedDocumentWrite461.RequireCurrent(current);
        if(!string.Equals(original,SchoolStorage.AppDataDirectory,StringComparison.Ordinal))
            throw new InvalidOperationException("تغيرت مساحة الثقة أثناء الاستعادة.");
        var profile=HybridProfileStore435.Read(school);
        if(profile is null)return;
        var alias=SchoolApprovedAlias459.Matches(profile);
        var internet=HybridInternetPolicy461.Enabled(profile);
        var bytes=SchoolSqliteWorkspaceStore.ReadTrustMetadata723(SchoolSqliteWorkspaceStore.DatabasePath(recovered,WorkspacePolicy.OfficialFile),school);
        try
        {
            using var json=JsonDocument.Parse(bytes);
            PortableRestoreIdentity461.Validate(json.RootElement,school);
            var settings=json.RootElement.GetProperty("settings");
            if(settings.TryGetProperty("hybridLink435",out var descriptor)&&descriptor.ValueKind!=JsonValueKind.Null)
            {
                var declared=HybridProfile435.Parse(descriptor.GetRawText());
                if(declared.SchoolId!=profile.SchoolId||declared.AuthorityId!=profile.AuthorityId||
                    declared.LocalEndpoint!=profile.LocalEndpoint||declared.CertificateSha256!=profile.CertificateSha256)
                    throw new InvalidDataException("هوية خادم النسخة لا تطابق سلطة المدرسة المعتمدة؛ لم تُستورد بيانات الثقة.");
            }
            void SameEndpoint(string endpoint)
            {
                if(endpoint.Length>0&&!string.Equals(endpoint,profile.LocalEndpoint,StringComparison.Ordinal)&&!(alias&&endpoint==profile.PrivateEndpoint))
                    throw new InvalidDataException("اتصال النسخة يختلف عن خادم المدرسة المعتمد؛ لم تُفعّل الاستعادة أو تُنقل العمليات إلى خادم آخر.");
            }
            SameEndpoint(WorkspacePolicy.Text(settings,"syncUrl"));
            SameEndpoint(WorkspacePolicy.Text(settings,"syncApiUrl"));
            if(settings.TryGetProperty("syncV6",out var sync))SameEndpoint(WorkspacePolicy.Text(sync,"endpoint"));
            if(json.RootElement.TryGetProperty("v12",out var v12)&&v12.TryGetProperty("tenant",out var tenant))
                SameEndpoint(WorkspacePolicy.Text(tenant,"endpoint"));
        }
        finally{CryptographicOperations.ZeroMemory(bytes);}
        var name=Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(school))).ToLowerInvariant()+".json";
        var publicBytes=JsonSerializer.SerializeToUtf8Bytes(profile);
        async Task Save(string folder)
        {
            var directory=Path.Combine(recovered,"Hybrid435",folder);
            Directory.CreateDirectory(directory);
            await VerifiedDocumentWrite461.WriteAtomicAsync(Path.Combine(directory,name),publicBytes,current).ConfigureAwait(false);
        }
        await Save("");
        if(alias)await Save("ApprovedAliases459");
        if(internet)await Save("InternetOnly461");
        VerifiedDocumentWrite461.RequireCurrent(current);
    }
}
