using System.Text.Json;
using SchoolManagement.Mobile;

var root = Path.GetFullPath(Environment.GetEnvironmentVariable("SCHOOL_LOCAL_LOGIN_TEST435_ROOT") ?? throw new Exception("Project root required"));
if (args.Length == 1 && args[0] == "--inspect-package") { PackageInspection.Verify(root); return; }
var stateRoot = Path.Combine(root, "artifacts", "LocalLogin435", "NativeState-" + Guid.NewGuid().ToString("N"));
SchoolStorage.AppDataDirectory = stateRoot;
var expected = HybridProfile435.Parse(File.ReadAllText(Path.Combine(root, "school-connection.public.json")));
var checks = 0;
void Check(bool value, string why) { if (!value) throw new Exception(why); checks++; }
void Reject(Action action, string why) { try { action(); } catch (InvalidDataException) { checks++; return; } catch (InvalidOperationException) { checks++; return; } throw new Exception(why); }
Check(PackagedSchoolConnection435.ForSchool(expected.SchoolId) == expected, "Packaged public profile must match source");
Check(PackagedSchoolConnection435.ForSchool("SCH-NOTTHIS") is null, "Another school must not inherit the connection");
Check(PackagedSchoolConnection435.ForSchool(expected.SchoolId.ToLowerInvariant()) is null, "Native identity is exact after caller normalization");
var json = JsonSerializer.Serialize(expected);
Reject(() => HybridProfile435.Parse(json.TrimEnd('}') + ",\"password\":\"MUST-NOT-BUNDLE\"}"), "Secret fields must be rejected");
Reject(() => (expected with { LocalEndpoint = "http://192.168.137.1:7443/api/sync" }).Validate(), "No cleartext login");
Reject(() => (expected with { LocalEndpoint = "https://example.com:7443/api/sync" }).Validate(), "No public host as LAN");
Reject(() => (expected with { CertificateSha256 = "not-a-pin" }).Validate(), "Invalid pin must be rejected");
HybridProfileStore435.Save(expected);
Check(HybridProfileStore435.Read(expected.SchoolId) == expected, "Native public trust persisted in isolated test directory");
HybridProfileStore435.Save(expected);
Check(HybridProfileStore435.Find(new Uri(expected.LocalEndpoint)) == expected, "Routing uses the same paired endpoint");
Reject(() => HybridProfileStore435.Save(expected with { AuthorityId = "LAN435-" + new string('f',32) }), "Do not change an established authority");
Check(HybridProfileStore435.Read(expected.SchoolId) == expected, "Refused update leaves saved identity unchanged");
using var deadline = new CancellationTokenSource(TimeSpan.FromSeconds(15));
await HybridHttpTransport435.VerifyLocalAsync(expected, deadline.Token);
checks++;
var wrongPinRejected = false;
try { using var d = new CancellationTokenSource(TimeSpan.FromSeconds(6)); await HybridHttpTransport435.VerifyLocalAsync(expected with { CertificateSha256 = new string('0',64) }, d.Token); }
catch (Exception e) when (e is System.Net.Http.HttpRequestException or System.Security.Authentication.AuthenticationException) { wrongPinRejected = true; }
Check(wrongPinRejected, "A different certificate pin must not authenticate the server");
Console.WriteLine(JsonSerializer.Serialize(new { checksPassed=checks, schoolId=expected.SchoolId, publicResourceMatches=true, actualNativeHttpsProbe=true, badCertificatePinRejected=true, accountPasswordsSent=false, schoolDatabaseModified=false, physicalPhoneTested=false }));
// Keep a small public-only fixture in the project; never touch the live Hybrid435 registry.
namespace SchoolManagement.Mobile { internal static class SchoolStorage { internal static string AppDataDirectory { get; set; } = ""; } }
