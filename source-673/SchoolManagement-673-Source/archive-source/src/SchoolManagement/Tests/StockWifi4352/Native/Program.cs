using System.Text;
using System.Text.Json;
using SchoolManagement.Mobile;

var root = Path.GetFullPath(Environment.GetEnvironmentVariable("SCHOOL_TEST_ROOT435") ?? throw new Exception("Explicit project root required"));
if (args.Contains("--verify-windows"))
{
    var file = Path.Combine(root, "artifacts", "Build435", "Windows-StockWifi4352", "Windows", "SchoolManagement.Mobile.dll");
    var assembly = System.Reflection.Assembly.LoadFrom(file);
    var resources = assembly.GetManifestResourceNames();
    var raw = Path.Combine(root,"Resources","Raw"); var checkedCount=0;
    foreach (var sourceFile in Directory.GetFiles(raw,"*",SearchOption.AllDirectories).Where(x => new[]{".js",".html",".css"}.Contains(Path.GetExtension(x))))
    {
        var relative=Path.GetRelativePath(raw,sourceFile);
        var candidates=new[]{"SchoolEmbedded/"+relative.Replace('\\','/'),"SchoolEmbedded/"+relative.Replace('/','\\')};
        var name=candidates.FirstOrDefault(x=>resources.Contains(x)) ?? throw new Exception("Missing embedded resource: "+relative);
        using var stream=assembly.GetManifestResourceStream(name)!;using var memory=new MemoryStream();await stream.CopyToAsync(memory);
        var actualResource = memory.ToArray();
        var expectedResource = await File.ReadAllBytesAsync(sourceFile);
        if(!actualResource.SequenceEqual(expectedResource))throw new Exception("Stale embedded resource: "+relative);
        checkedCount++;
    }
    var expectedProfile=await File.ReadAllBytesAsync(Path.Combine(root,"school-connection.public.json"));
    using var publicStream=assembly.GetManifestResourceStream("SchoolPackaged/school-connection.public.json") ?? throw new Exception("Public school profile missing");
    using var publicBytes=new MemoryStream();await publicStream.CopyToAsync(publicBytes);if(!publicBytes.ToArray().SequenceEqual(expectedProfile))throw new Exception("Public school profile differs");
    var report=new {patch="StockWifi4352",resourcesMatched=true,resourcesChecked=checkedCount,assemblySha256=Convert.ToHexString(System.Security.Cryptography.SHA256.HashData(await File.ReadAllBytesAsync(file))).ToLowerInvariant(),publicProfileMatches=true,applicationLaunched=false,schoolDataChanged=false};
    var json=JsonSerializer.Serialize(report);await File.WriteAllTextAsync(Path.Combine(root,"artifacts","StockWifi4352","WINDOWS_VERIFIED.json"),json);Console.WriteLine(json);return;
}
var home = Path.Combine(root, "artifacts", "StockWifi4352", "NativePrivateFixture-" + Guid.NewGuid().ToString("N"));
Directory.CreateDirectory(home);
SchoolStorage.AppDataDirectory = home;
var count = 0;
void Check(bool ok, string name) { if (!ok) throw new Exception(name); count++; }
const string school = "SCH-WIFITEST";
var settings = new SchoolWifiSettings435(school, "DIRECT-TestOnly", "Synthetic-Network-Key-9352");
try
{
    Check(await SchoolWifiSettingsStore435.ReadAsync(school) is null, "Fresh state must be empty");
    await SchoolWifiSettingsStore435.SaveAsync(settings);
    Check(await SchoolWifiSettingsStore435.ReadAsync(school) == settings, "Encrypted round trip");
    var file = Directory.GetFiles(Path.Combine(home, "Hybrid435"), "*.private").Single();
    var encrypted = await File.ReadAllBytesAsync(file);
    Check(!Encoding.UTF8.GetString(encrypted).Contains(settings.Password, StringComparison.Ordinal), "Password is not plaintext");
    Check(!Encoding.UTF8.GetString(encrypted).Contains(settings.Ssid, StringComparison.Ordinal), "SSID is also encrypted");
    Check(await SchoolWifiSettingsStore435.ReadAsync("SCH-OTHERSCHOOL") is null, "Different school cannot borrow credentials");
    var updated = settings with { Password = "Updated-Synthetic-Key-9362" };
    await SchoolWifiSettingsStore435.SaveAsync(updated);
    Check(await SchoolWifiSettingsStore435.ReadAsync(school) == updated, "Saved update is durable");
    Check(Directory.GetFiles(Path.Combine(home, "Hybrid435"), "*.tmp").Length == 0, "No plaintext or unfinished temporary file");
    var rejected = false;
    try { await SchoolWifiSettingsStore435.SaveAsync(updated with { SchoolId = "../../invalid" }); } catch (InvalidOperationException) { rejected = true; }
    Check(rejected, "Unsafe school identity rejected");
    rejected = false;
    try { await SchoolWifiSettingsStore435.SaveAsync(updated with { Password = "short" }); } catch (InvalidOperationException) { rejected = true; }
    Check(rejected, "Weak network key rejected");
    Check(await SchoolWifiSettingsStore435.ReadAsync(school) == updated, "Invalid save preserves previous settings");
    var damaged = (await File.ReadAllBytesAsync(file)); damaged[damaged.Length / 2] ^= 0x5a;
    await File.WriteAllBytesAsync(file, damaged); rejected = false;
    try { await SchoolWifiSettingsStore435.ReadAsync(school); } catch (InvalidOperationException) { rejected = true; }
    Check(rejected, "Tampered encrypted record rejected");
    Check(File.Exists(file), "Damaged record not silently deleted");
    Console.WriteLine(JsonSerializer.Serialize(new { checksPassed = count, actualWindowsEncryption = true, syntheticDataOnly = true, radioStarted = false, realSchoolDataChanged = false }));
}
finally
{
    // Remove only this randomly named synthetic fixture, never a real SchoolData directory.
    if (home.StartsWith(Path.Combine(root, "artifacts", "StockWifi4352") + Path.DirectorySeparatorChar, StringComparison.OrdinalIgnoreCase) && Path.GetFileName(home).StartsWith("NativePrivateFixture-", StringComparison.Ordinal)) Directory.Delete(home, true);
}
namespace SchoolManagement.Mobile { internal static class SchoolStorage { internal static string AppDataDirectory { get; set; } = ""; } }
