using System.Text.Json;
using SchoolSetup;

var home = Path.Combine(Path.GetTempPath(), "school-startup508-" + Guid.NewGuid().ToString("N"));
Directory.CreateDirectory(Path.Combine(home, "bridge"));
var marker = Path.Combine(home, "bridge", "migration-retired508.json");
var checks = 0;
void Check(bool value) { checks++; if (!value) throw new InvalidOperationException("Synthetic startup policy check failed"); }
HostStartupPolicy508.AssertCanStart(home); checks++;
foreach (var text in new[] { "", "{invalid", "{\"format\":508,\"kind\":\"retirement-committed508\"}" })
{
    File.WriteAllText(marker, text);
    try { HostStartupPolicy508.AssertCanStart(home); throw new InvalidOperationException("Retired host was allowed to start"); }
    catch (IOException error) { Check(error.Message == HostStartupPolicy508.RetirementMessage); }
    Check(File.ReadAllText(marker) == text);
}
File.Delete(marker); Directory.CreateDirectory(marker);
try { HostStartupPolicy508.AssertCanStart(home); throw new InvalidOperationException("Ambiguous marker was allowed"); }
catch (IOException error) { Check(error.Message == HostStartupPolicy508.RetirementMessage); }
Directory.Delete(marker);
foreach (var text in new[] { "{}", "{\"credentialFirstLogin508Enabled\":true}", "{\"credentialFirstLogin508Enabled\":false}" })
{
    using var doc = JsonDocument.Parse(text); var actual = HostStartupPolicy508.CredentialFirstLogin(doc.RootElement);
    Check(text == "{}" ? actual is null : text.Contains("true") ? actual == true : actual == false);
}
foreach (var value in new[] { "null", "1", "\"true\"", "{}" })
{
    using var doc = JsonDocument.Parse("{\"credentialFirstLogin508Enabled\":" + value + "}");
    try { HostStartupPolicy508.CredentialFirstLogin(doc.RootElement); throw new InvalidOperationException("Ambiguous policy accepted"); }
    catch (IOException) { checks++; }
}
Directory.Delete(home, true);
Console.WriteLine(JsonSerializer.Serialize(new { ok = true, checks, realServiceManipulated = false, existingSchoolAccessed = false }));
