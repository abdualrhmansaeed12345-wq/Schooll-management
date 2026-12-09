using System.Text.Json;
using SchoolSetup;

var checks = new List<string>();
void Check(bool ok, string name) { if (!ok) throw new Exception(name); checks.Add(name); Console.WriteLine("PASS " + name); }
void Reject(Action action, string name) { try { action(); } catch (Exception e) when (e is IOException or ArgumentException or NotSupportedException) { Check(true, name); return; } throw new Exception("Not rejected: " + name); }
var output = Path.GetFullPath(args.Single());
Directory.CreateDirectory(output);
var fixture = Path.Combine(output, "Paths-" + Guid.NewGuid().ToString("N")); Directory.CreateDirectory(fixture);
var unicode = Path.Combine(fixture, "Customer folder مدرسة", "IntegratedSchool");
Check(InstallationLocation453.ValidateTarget(unicode) == unicode, "Fresh local path with spaces and Arabic is accepted without creating it");
Check(!Directory.Exists(unicode), "Path selection has no filesystem installation side effects");
Check(InstallationLocation453.Normalize(@"D:\School Data\مدرسة الاختبار\") == @"D:\School Data\مدرسة الاختبار", "D drive survives normalization");
Check(InstallationLocation453.Normalize("\"D:\\School Data\\مدرسة الاختبار\"") == @"D:\School Data\مدرسة الاختبار", "Copied path enclosing quotes are accepted");
foreach (var invalid in new[] { @"D:relative", @"..\School", @"\\server\share\School", @"\\?\D:\School", @"D:\", @"D:\School\..\Other", @"D:\School\CON", @"D:\School\a:b", "D:\\School\r\nOther", @"D:\School\Folder." })
    Reject(() => InstallationLocation453.Normalize(invalid), "Unsafe or ambiguous path rejected: " + JsonSerializer.Serialize(invalid));
Reject(() => InstallationLocation453.Normalize(Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Windows), "School")), "Windows directory is protected");
var occupied = Path.Combine(fixture, "Already exists"); Directory.CreateDirectory(occupied); File.WriteAllText(Path.Combine(occupied, "keep.txt"), "retain");
Reject(() => InstallationLocation453.ValidateTarget(occupied), "Unrelated existing folder cannot be overwritten");
Check(File.ReadAllText(Path.Combine(occupied, "keep.txt")) == "retain", "Existing file is unchanged after rejection");
Reject(() => InstallationLocation453.ValidateTarget(Path.Combine(occupied, "keep.txt")), "A file cannot be selected as an installation directory");
string Installation(string folder)
{
    var root = Path.Combine(fixture, folder); Directory.CreateDirectory(Path.Combine(root, "Client")); Directory.CreateDirectory(Path.Combine(root, "Tools", "SchoolSetup"));
    File.WriteAllText(Path.Combine(root, "SchoolSetup.exe"), "synthetic marker - never executed"); File.WriteAllText(Path.Combine(root, "Client", "SchoolManagement.Mobile.dll"), "synthetic marker");
    File.WriteAllText(Path.Combine(root, "Tools", "SchoolSetup", "Runtime.ps1"), "throw 'do not execute QA marker'");
    var manifest = Enumerable.Range(0, 100).ToDictionary(i => "file" + i, _ => new string('a', 64)); manifest["Tools/SchoolSetup/Runtime.ps1"] = new string('b', 64); manifest["Client/SchoolManagement.Mobile.dll"] = new string('c', 64);
    File.WriteAllText(Path.Combine(root, "payload-manifest.json"), JsonSerializer.Serialize(manifest)); return root;
}
var existing = Installation("Existing school عربية"); var second = Installation("Another school");
Check(InstallationLocation453.LooksInstalled(existing), "Complete marker set identifies an existing candidate (payload verification remains separate)");
Check(InstallationLocation453.ValidateTarget(existing) == existing, "Existing installation root remains selectable for update");
File.Delete(Path.Combine(existing, "Client", "SchoolManagement.Mobile.dll"));
Check(InstallationLocation453.ValidateTarget(existing) == existing, "Interrupted update with a missing runtime file keeps its root available for guarded recovery");
Check(InstallationLocation453.VerifyDiscoveredRoots([], existing).Single() == existing, "Default existing installation is discovered without a registration marker");
Check(InstallationLocation453.VerifyDiscoveredRoots([existing], unicode).Single() == existing, "A registered existing installation retains its root");
Reject(() => InstallationLocation453.VerifyDiscoveredRoots([unicode], existing), "Unavailable registered installation cannot silently fall back to another root");
Check(InstallationLocation453.FromFolderSelection(existing) == existing, "Browse existing installation does not append a second installation folder");
Check(InstallationLocation453.FromFolderSelection(fixture) == Path.Combine(fixture, "IntegratedSchool"), "Browse parent folder creates an explicit new target path only");
Reject(() => InstallationLocation453.ValidateTarget(Path.Combine(existing, "Nested")), "A new installation cannot be nested inside an existing school");
var roots = InstallationLocation453.ExistingCandidates([existing, existing.ToUpperInvariant(), occupied, @"\\server\share\School", second]);
Check(roots.Count == 2, "Discovery removes duplicate and invalid candidates");
Check(InstallationLocation453.InitialRoot(existing, true, "", roots) == "", "Several schools require an explicit user choice");
Check(InstallationLocation453.InitialRoot(existing, true, "", [existing]) == existing, "Later delivery chooses the sole verified existing installation");
Check(InstallationLocation453.InitialRoot(existing, true, unicode, roots) == unicode, "Explicit fresh target from UAC is retained");
Check(InstallationLocation453.InitialRoot(existing, false, existing, roots) == existing, "Installed wizard keeps its own root");
Reject(() => InstallationLocation453.InitialRoot(existing, false, second, roots), "Installed wizard cannot redirect another school's update");
var serviceCommand = "\"" + Path.Combine(existing, "SchoolSetup.exe") + "\" --service SCH-QASETUP";
Check(InstallationLocation453.RootFromServiceCommand(serviceCommand) == existing, "Quoted existing service path with Unicode and spaces is read correctly");
Check(InstallationLocation453.RootFromServiceCommand(serviceCommand + " & whoami") == null, "Service discovery never accepts command suffixes");
Check(InstallationLocation453.RootFromServiceCommand("\"C:\\other.exe\" --service SCH-QASETUP") == null, "Unrelated executable is not a school installation");
File.WriteAllText(Path.Combine(second, "payload-manifest.json"), "{broken");
Check(!InstallationLocation453.LooksInstalled(second), "Damaged installation metadata is not selected automatically");
Reject(() => InstallationLocation453.VerifyDiscoveredRoots([second], existing), "Damaged registered manifest requires explicit recovery review instead of a fresh default");
var input = new SetupInput("SCH-QASETUP", "192.168.50.2", "Sync", "Existing", existing);
Check(SetupInput.Parse(input.Elevation("SchoolSetup.exe", fixture).ArgumentList.ToArray()) == input, "Full selection round-trips as arguments, without provisioning");
var result = new { ok = true, checks = checks.Count, names = checks, fixture, productionTouched = false, registryWritten = false, actualInstall = false };
File.WriteAllText(Path.Combine(output, "INSTALLATION_LOCATION453.json"), JsonSerializer.Serialize(result, new JsonSerializerOptions { WriteIndented = true }));
Console.WriteLine(JsonSerializer.Serialize(result));
