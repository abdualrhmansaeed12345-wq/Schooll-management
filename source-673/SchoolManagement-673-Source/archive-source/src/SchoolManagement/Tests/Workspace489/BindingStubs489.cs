using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
namespace Microsoft.Maui.Storage {internal static class SecureStorage {internal static Store Default{get;}=new();} internal sealed class Store {internal Task<string?> GetAsync(string key)=>throw new Exception("Production credentials forbidden");}}
namespace SchoolManagement.Mobile {
 internal static class SchoolStorage {internal static string AppDataDirectory=>throw new Exception("Production school data forbidden");}
 internal sealed class SchoolHostOwnershipException476(string text):Exception(text){}
 internal static class SchoolInstallationProof476 {internal static string ReadOwnedSchool(string path)=>throw new Exception("Production installation forbidden");internal static string? FindManagedRoot(string path)=>null;}
 // Test-only issuer: ephemeral RSA, synthetic prefix and synthetic directories.
 // The production binding logic is compiled unchanged; production issuer keys
 // and the production signing helper are not linked or read by this test.
 internal static class SchoolDeviceGrant476 {
  internal sealed record Request(string SchoolId,string DeviceFingerprint,string DataDigest,string Scope="school-data-device");
  private static readonly RSA FixtureKey=RSA.Create(3072);
  internal static bool ValidSchool(string s)=>System.Text.RegularExpressions.Regex.IsMatch(s,"^SCH-[A-Z2-9]{6,24}$");
  internal static string CreateRequest(string school,string fingerprint,string digest,string scope="school-data-device")=>JsonSerializer.Serialize(new Request(school,fingerprint,digest,scope));
  internal static Request ParseRequest(string text)=>JsonSerializer.Deserialize<Request>(text)!;
  internal static string IssueTest(string text){var bytes=Encoding.UTF8.GetBytes(text);return "TEST489."+Convert.ToBase64String(bytes)+"."+Convert.ToBase64String(FixtureKey.SignData(bytes,HashAlgorithmName.SHA256,RSASignaturePadding.Pss));}
  internal static void Verify(string code,Request expected){var s=code.Split('.');if(s.Length!=3||s[0]!="TEST489")throw new CryptographicException("Synthetic grant rejected");var bytes=Convert.FromBase64String(s[1]);if(!FixtureKey.VerifyData(bytes,Convert.FromBase64String(s[2]),HashAlgorithmName.SHA256,RSASignaturePadding.Pss)||ParseRequest(Encoding.UTF8.GetString(bytes))!=expected)throw new CryptographicException("Synthetic signature/scope mismatch");}
 }
}
