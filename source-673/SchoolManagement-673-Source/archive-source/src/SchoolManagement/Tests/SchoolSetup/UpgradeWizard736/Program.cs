using System.Diagnostics;
using System.IO;
using System.Security.Cryptography;
using System.Security.Principal;
using System.Text.Json;
using System.Windows.Automation;

// This test drives the actual button in the final full executable. A CLI-only
// update test cannot detect a wizard accidentally dispatching a full package to
// the installer-only repair path. No production assemblies are patched/mocked.
internal static class Program
{
    private static readonly List<string> Checks = [];

    [STAThread]
    private static int Main(string[] args)
    {
        if (args.Length != 5)
            throw new ArgumentException("Usage: <source-root> <new-full-installer.exe> <synthetic-installed-fixture> <reports> <expected-release>");
        if (!OperatingSystem.IsWindows() ||
            !new WindowsPrincipal(WindowsIdentity.GetCurrent()).IsInRole(WindowsBuiltInRole.Administrator))
            throw new IOException("Run on an interactive disposable Windows administrator session; do not elevate or change a real school.");
        var source = Path.GetFullPath(args[0]);
        var installer = Path.GetFullPath(args[1]);
        var fixture = Path.GetFullPath(args[2]).TrimEnd(Path.DirectorySeparatorChar);
        var reports = Path.GetFullPath(args[3]);
        var expected = long.Parse(args[4], System.Globalization.CultureInfo.InvariantCulture);
        var allowed = Path.Combine(source, "artifacts", "SchoolSetup") + Path.DirectorySeparatorChar;
        if (!fixture.StartsWith(allowed, StringComparison.OrdinalIgnoreCase) || !Directory.Exists(fixture) ||
            !File.Exists(Path.Combine(source, "Tools", "SchoolSetup", "Wizard.cs")) || expected < 736 ||
            installer.StartsWith(fixture + Path.DirectorySeparatorChar, StringComparison.OrdinalIgnoreCase))
            throw new IOException("Use an existing disposable SchoolSetup artifact fixture and an external new installer.");
        for (var cursor = fixture; cursor != null; cursor = Path.GetDirectoryName(cursor))
            if ((File.GetAttributes(cursor) & FileAttributes.ReparsePoint) != 0)
                throw new IOException("The test fixture must not contain a linked parent directory.");
        // The author must mark a synthetic fixture explicitly; this is not a
        // general-purpose updater for an installed user's school.
        var fixtureMarker = Path.Combine(fixture, "upgrade-wizard736.synthetic.json");
        using var marker = JsonDocument.Parse(File.ReadAllText(fixtureMarker));
        if (marker.RootElement.GetProperty("synthetic").GetBoolean() != true ||
            marker.RootElement.GetProperty("purpose").GetString() != "upgrade-wizard736")
            throw new IOException("Synthetic test-fixture marker missing or invalid.");
        Directory.CreateDirectory(reports);
        var manifest = JsonSerializer.Deserialize<Dictionary<string, string>>(File.ReadAllText(Path.Combine(fixture, "payload-manifest.json")))
            ?? throw new IOException("The baseline fixture has no package manifest.");
        if (manifest.Count < 100 || !manifest.ContainsKey("Client/SchoolManagement.Mobile.dll"))
            throw new IOException("Use an extracted full baseline package, not a mock runtime.");
        var beforeRelease = ReadRelease(fixture);
        Check(beforeRelease.Values.All(v => v < expected), "The fixture starts with older application, sync and installer components");
        var unmanaged = SnapshotUnmanaged(fixture, manifest);
        Check(unmanaged.Keys.Any(k => k.StartsWith("Client/SchoolData/", StringComparison.Ordinal)),
            "The isolated fixture includes synthetic local school/outbox files to preserve");
        var backupCount = BackupCount(fixture);
        Process? process = null;
        try
        {
            var start = new ProcessStartInfo(installer) { UseShellExecute = false };
            start.ArgumentList.Add("--install-root"); start.ArgumentList.Add(fixture);
            start.ArgumentList.Add("--update-scope"); start.ArgumentList.Add("All");
            process = Process.Start(start) ?? throw new IOException("The new installer did not start.");
            Wait(() => { process.Refresh(); if (process.HasExited) throw new IOException("The installer exited before displaying its wizard."); return process.MainWindowHandle != IntPtr.Zero; }, 40, "Native wizard window");
            var window = AutomationElement.FromHandle(process.MainWindowHandle);
            Wait(() => window.FindFirst(TreeScope.Descendants, new PropertyCondition(AutomationElement.AutomationIdProperty, "installApplication")) != null,
                20, "Native installation controls");
            var path = Find(window, "installationPath");
            var selectedPath = ((ValuePattern)path.GetCurrentPattern(ValuePattern.Pattern)).Current.Value;
            Check(Path.GetFullPath(selectedPath).TrimEnd(Path.DirectorySeparatorChar).Equals(fixture, StringComparison.OrdinalIgnoreCase),
                "The wizard retains the existing installation folder");
            var update = Find(window, "installApplication");
            Check(update.Current.Name == "تحديث النظام المثبت", "A full package offers application update, not installer-only repair");
            var scope = Find(window, "applicationUpdateScope");
            Check(scope.Current.IsEnabled && !scope.Current.IsOffscreen, "The full-update scope is visible and enabled");
            var selected = ((SelectionPattern)scope.GetCurrentPattern(SelectionPattern.Pattern)).Current.GetSelection();
            Check(selected.Length == 1 && selected[0].Current.Name == "تحديث البرنامج والمزامنة", "All components remain the selected update scope");
            InvokeUpdate(window, update);
            var afterRelease = ReadRelease(fixture);
            Check(afterRelease.Values.All(v => v == expected), "Clicking the native button upgrades every selected component");
            Check(Same(unmanaged, SnapshotUnmanaged(fixture, ReadManifest(fixture))), "The update preserves every unmanaged synthetic school and identity byte");
            Check(BackupCount(fixture) == backupCount + 1, "The real update keeps one rollback transaction");
            Check(!File.Exists(Path.Combine(fixture, "application-update.pending")), "A completed update leaves no pending transaction");
            var updatedCount = BackupCount(fixture);
            InvokeUpdate(window, Find(window, "installApplication"));
            Check(BackupCount(fixture) == updatedCount, "Repeating the same full package does not create another replacement transaction");
            Check(Same(unmanaged, SnapshotUnmanaged(fixture, ReadManifest(fixture))), "Repeating update preserves all unmanaged data");
            using var verify = Process.Start(new ProcessStartInfo(installer)
            {
                UseShellExecute = false,
                ArgumentList = { "--verify-package", fixture }
            }) ?? throw new IOException("Package verifier did not start.");
            if (!verify.WaitForExit(180000) || verify.ExitCode != 0) throw new IOException("The updated installation failed its actual package integrity gate.");
            Check(true, "The exact updated files pass the final executable's package verification");
            File.WriteAllText(Path.Combine(reports, "UPGRADE_WIZARD736.json"), JsonSerializer.Serialize(new
            {
                ok = true, expectedRelease = expected, installerSha256 = Hash(installer),
                actualWindowsGui = true, actualFileTransactions = true,
                actualApprovedRunningSchool = false, actualSchoolData = false,
                beforeRelease, afterRelease, preservedUnmanagedFiles = unmanaged.Count,
                checks = Checks
            }, new JsonSerializerOptions { WriteIndented = true }));
            return 0;
        }
        finally
        {
            if (process != null)
            {
                process.Refresh();
                if (!process.HasExited)
                {
                    process.CloseMainWindow();
                    if (!process.WaitForExit(10000)) { process.Kill(); process.WaitForExit(); }
                }
                process.Dispose();
            }
        }
    }

    private static void InvokeUpdate(AutomationElement window, AutomationElement button)
    {
        var oldLog = Log(window);
        ((InvokePattern)button.GetCurrentPattern(InvokePattern.Pattern)).Invoke();
        Wait(() =>
        {
            var log = Log(window);
            var next = log.Length >= oldLog.Length ? log[oldLog.Length..] : log;
            if (next.Contains("لم تكتمل الخطوة:", StringComparison.Ordinal)) throw new IOException("Native update button failed: " + next);
            return button.Current.IsEnabled && next.Contains("اكتمل فحص وتحديث المكونات المختارة", StringComparison.Ordinal);
        }, 240, "Native update button completion");
    }

    private static string Log(AutomationElement window) =>
        ((ValuePattern)Find(window, "setupLog").GetCurrentPattern(ValuePattern.Pattern)).Current.Value;

    private static AutomationElement Find(AutomationElement window, string id) =>
        window.FindFirst(TreeScope.Descendants, new PropertyCondition(AutomationElement.AutomationIdProperty, id))
        ?? throw new IOException("Native wizard control missing: " + id);

    private static void Wait(Func<bool> ready, int seconds, string name)
    {
        var timer = Stopwatch.StartNew();
        while (timer.Elapsed < TimeSpan.FromSeconds(seconds)) { if (ready()) return; Thread.Sleep(200); }
        throw new TimeoutException(name);
    }

    private static void Check(bool ok, string name)
    {
        if (!ok) throw new IOException(name);
        Checks.Add(name); Console.WriteLine("PASS " + name);
    }

    private static Dictionary<string, long> ReadRelease(string fixture)
    {
        using var json = JsonDocument.Parse(File.ReadAllText(Path.Combine(fixture, "school-release.json")));
        return new[] { "Client", "Sync", "Setup" }.ToDictionary(k => k, k => json.RootElement.GetProperty("Components").GetProperty(k).GetProperty("Number").GetInt64());
    }

    private static Dictionary<string, string> ReadManifest(string fixture) =>
        JsonSerializer.Deserialize<Dictionary<string, string>>(File.ReadAllText(Path.Combine(fixture, "payload-manifest.json")))!;

    private static Dictionary<string, string> SnapshotUnmanaged(string fixture, Dictionary<string, string> manifest) =>
        Directory.EnumerateFiles(fixture, "*", SearchOption.AllDirectories)
            .Select(path => (Path: path, Relative: Path.GetRelativePath(fixture, path).Replace('\\', '/')))
            .Where(f => f.Relative != "payload-manifest.json" && !manifest.ContainsKey(f.Relative) &&
                !f.Relative.StartsWith("UpdateBackups/", StringComparison.Ordinal) && !f.Relative.StartsWith("SetupBackups/", StringComparison.Ordinal))
            .ToDictionary(f => f.Relative, f => Hash(f.Path), StringComparer.Ordinal);

    private static string Hash(string file) { using var input = File.OpenRead(file); return Convert.ToHexString(SHA256.HashData(input)).ToLowerInvariant(); }
    private static int BackupCount(string root) => Directory.Exists(Path.Combine(root, "UpdateBackups")) ? Directory.GetDirectories(Path.Combine(root, "UpdateBackups")).Length : 0;
    private static bool Same(Dictionary<string, string> a, Dictionary<string, string> b) =>
        a.Count == b.Count && a.All(p => b.TryGetValue(p.Key, out var hash) && hash == p.Value);
}
