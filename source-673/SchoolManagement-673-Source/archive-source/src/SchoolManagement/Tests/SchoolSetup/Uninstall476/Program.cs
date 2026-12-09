using System.Text.Json;
using SchoolSetup;

var workspace = Path.Combine(Path.GetTempPath(), "SchoolRemoval476-QA-" + Guid.NewGuid().ToString("N"));
Directory.CreateDirectory(workspace);
var checks = new List<string>();
void Check(bool condition, string name) { if (!condition) throw new Exception(name); checks.Add(name); }
void Throws(Action action, string name) { try { action(); } catch (IOException) { checks.Add(name); return; } throw new Exception("Expected guarded refusal: " + name); }
string Fixture(string name)
{
    var root = Path.Combine(workspace, name); Directory.CreateDirectory(root);
    File.WriteAllText(Path.Combine(root, "SchoolSetup.exe"), "synthetic fixture, not executable");
    Directory.CreateDirectory(Path.Combine(root, "Client", "SchoolData"));
    File.WriteAllText(Path.Combine(root, "Client", "SchoolData", "synthetic.db"), "synthetic student data");
    var manifest = Enumerable.Range(1, 100).ToDictionary(i => "Client/test-" + i, _ => new string('a', 64));
    manifest["Tools/SchoolSetup/Runtime.ps1"] = new string('a', 64); manifest["Client/SchoolManagement.Mobile.dll"] = new string('b', 64);
    File.WriteAllText(Path.Combine(root, "payload-manifest.json"), JsonSerializer.Serialize(manifest));
    return root;
}
RemovalService476 Service(string root, string id = "SCH-ABC234") => new("IntegratedSchool-" + id, '"' + Path.Combine(root, "SchoolSetup.exe") + "\" --service " + id);
try
{
    var root = Fixture("Complete");
    var foreign = Fixture("OtherSchool");
    var readOnly = Path.Combine(root, "Client", "SchoolData", "attachment.txt"); File.WriteAllText(readOnly, "synthetic"); File.SetAttributes(readOnly, FileAttributes.ReadOnly);
    var host = new FakeHost([Service(root), Service(foreign), new("Tailscale", "C:\\Program Files\\Tailscale\\tailscaled.exe")]);
    var plan = InstallationRemoval476.Inspect(root, host);
    Check(plan.Services.Count == 1 && plan.Services[0] == Service(root), "only exact installation service selected");
    Check(plan.FileCount == 4 && plan.Bytes > 0, "preview counts actual files including school data");
    Check(host.Events.Count == 0 && File.Exists(readOnly), "inspection is read-only");
    InstallationRemoval476.Execute(plan, host);
    Check(!Directory.Exists(root), "complete removal including read-only nested attachment");
    Check(Directory.Exists(foreign), "other school preserved");
    Check(host.Events.SequenceEqual(new[] { "stop", "process-check", "cleanup" }), "owned services stop before removal; integration cleanup after removal");
    Check(host.RemovedServices.Single() == Service(root), "shared VPN and foreign school services untouched");

    root = Fixture("ManifestChanged"); host = new FakeHost([Service(root)]); plan = InstallationRemoval476.Inspect(root, host);
    File.AppendAllText(Path.Combine(root, "payload-manifest.json"), " ");
    Throws(() => InstallationRemoval476.Execute(plan, host), "changed manifest rejected after confirmation");
    Check(host.Events.Count == 0 && Directory.Exists(root), "manifest mismatch stops before any mutation");

    root = Fixture("ServiceChanged"); host = new FakeHost([Service(root)]); plan = InstallationRemoval476.Inspect(root, host);
    host.Services = [Service(root, "SCH-XYZ234")];
    Throws(() => InstallationRemoval476.Execute(plan, host), "changed service ownership rejected after confirmation");
    Check(host.Events.Count == 0, "changed service cannot be stopped");
    Throws(() => InstallationRemoval476.OwnedServices(root, [new("OtherService", Service(root).Command)]), "mismatched service name refused");
    Throws(() => InstallationRemoval476.OwnedServices(root, [new(Service(root).Name, Service(root).Command + " --extra")]), "ambiguous service command refused");
    Check(InstallationRemoval476.OwnedServices(root, [Service(root + "-other")]).Count == 0, "path-prefix collision is not ownership");

    root = Fixture("ManifestTraversal"); var mf = Path.Combine(root, "payload-manifest.json"); var data = JsonSerializer.Deserialize<Dictionary<string, string>>(File.ReadAllText(mf))!; data["../Outside.txt"] = "bad"; File.WriteAllText(mf, JsonSerializer.Serialize(data));
    Throws(() => InstallationRemoval476.Inspect(root, new FakeHost([])), "manifest traversal refused");
    root = Fixture("Source"); File.WriteAllText(Path.Combine(root, "AGENTS.md"), "synthetic source marker");
    Throws(() => InstallationRemoval476.Inspect(root, new FakeHost([])), "source folder refused");
    var unknown = Path.Combine(workspace, "Unknown"); Directory.CreateDirectory(unknown); File.WriteAllText(Path.Combine(unknown, "keep.txt"), "keep");
    Throws(() => InstallationRemoval476.Inspect(unknown, new FakeHost([])), "unknown folder refused");
    Throws(() => InstallationRemoval476.ValidateRoot(Path.GetPathRoot(workspace)!), "drive root refused");
    Throws(() => InstallationRemoval476.ValidateRoot(Environment.GetFolderPath(Environment.SpecialFolder.Windows)), "Windows root refused");
    Throws(() => InstallationRemoval476.ValidateRoot(Path.GetTempPath()), "temporary parent root refused");
    root = Fixture("NestedParent");
    Throws(() => InstallationRemoval476.ValidateRoot(Path.Combine(root, "Client")), "subfolder of an installation refused");

    root = Fixture("ClientOpen"); host = new FakeHost([]) { ClientOpen = true };
    Throws(() => InstallationRemoval476.Inspect(root, host), "unsaved running client blocks removal");
    Check(Directory.Exists(root) && host.Events.Count == 0, "running client preserved without forced close");
    root = Fixture("StopFailure"); host = new FakeHost([Service(root)]) { StopFails = true }; plan = InstallationRemoval476.Inspect(root, host);
    Throws(() => InstallationRemoval476.Execute(plan, host), "service stop failure aborts file deletion");
    Check(File.Exists(Path.Combine(root, "Client", "SchoolData", "synthetic.db")), "data intact after service failure");
    root = Fixture("ProcessOpen"); host = new FakeHost([]) { OwnedProcessOpen = true }; plan = InstallationRemoval476.Inspect(root, host);
    Throws(() => InstallationRemoval476.Execute(plan, host), "remaining owned process blocks deletion");
    Check(Directory.Exists(root), "running owned process is not killed or deleted");

    // A real NTFS junction exercises the filesystem boundary, not a mocked attribute.
    root = Fixture("Junction"); var outside = Path.Combine(workspace, "Outside"); Directory.CreateDirectory(outside); File.WriteAllText(Path.Combine(outside, "keep.txt"), "external-sentinel");
    var link = Path.Combine(root, "external-link");
    var cmd = new System.Diagnostics.ProcessStartInfo("cmd.exe") { UseShellExecute = false, CreateNoWindow = true, RedirectStandardOutput = true, RedirectStandardError = true };
    cmd.ArgumentList.Add("/d"); cmd.ArgumentList.Add("/c"); cmd.ArgumentList.Add("mklink"); cmd.ArgumentList.Add("/J"); cmd.ArgumentList.Add(link); cmd.ArgumentList.Add(outside);
    using (var process = System.Diagnostics.Process.Start(cmd)!) { var output = process.StandardOutput.ReadToEnd(); var error = process.StandardError.ReadToEnd(); process.WaitForExit(); if (process.ExitCode != 0) throw new Exception("Junction QA unavailable: " + output + error); }
    host = new FakeHost([Service(root)]);
    Throws(() => InstallationRemoval476.Inspect(root, host), "real junction blocks removal before service mutation");
    Check(host.Events.Count == 0 && File.ReadAllText(Path.Combine(outside, "keep.txt")) == "external-sentinel", "external junction destination and services preserved");
    Directory.Delete(link, false);

    File.WriteAllText(Path.Combine(workspace, "result.json"), JsonSerializer.Serialize(new { ok = true, assertions = checks.Count, checks, workspace, realServiceChanges = false, realSchoolChanges = false }, new JsonSerializerOptions { WriteIndented = true }));
    Console.WriteLine(JsonSerializer.Serialize(new { ok = true, assertions = checks.Count, workspace }));
}
catch (Exception error)
{
    File.WriteAllText(Path.Combine(workspace, "result.json"), JsonSerializer.Serialize(new { ok = false, checks, error = error.ToString(), workspace }, new JsonSerializerOptions { WriteIndented = true }));
    Console.Error.WriteLine(error); Environment.ExitCode = 1;
}

internal sealed class FakeHost(IReadOnlyList<RemovalService476> services) : IRemovalHost476
{
    internal IReadOnlyList<RemovalService476> Services = services;
    internal bool ClientOpen, StopFails, OwnedProcessOpen;
    internal List<string> Events = [];
    internal IReadOnlyList<RemovalService476> RemovedServices = [];
    public IReadOnlyList<RemovalService476> ReadServices() => Services;
    public void EnsureClientClosed(string root) { if (ClientOpen) throw new IOException("client open"); }
    public void StopAndRemoveServices(IReadOnlyList<RemovalService476> selected, Action<string>? progress) { Events.Add("stop"); if (StopFails) throw new IOException("stop failed"); RemovedServices = selected; }
    public void EnsureNoOwnedProcesses(string root) { Events.Add("process-check"); if (OwnedProcessOpen) throw new IOException("process open"); }
    public void RemoveIntegration(string root) { if (Directory.Exists(root)) throw new Exception("Registry cleanup happened before deletion"); Events.Add("cleanup"); }
}
