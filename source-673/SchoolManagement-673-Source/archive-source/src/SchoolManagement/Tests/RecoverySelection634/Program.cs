using System;
using System.Collections.Generic;
using System.IO;
using Microsoft.Maui.Storage;
using SchoolManagement.Mobile;

internal static class Program
{
    static void Require(bool ok, string label)
    {
        if (!ok) throw new Exception("FAILED: " + label);
        Console.WriteLine("PASS: " + label);
    }
    static void Main()
    {
        var root = Path.Combine(Path.GetTempPath(), "SchoolDesktopQA-Recovery634-" + Guid.NewGuid().ToString("N"));
        Environment.SetEnvironmentVariable("SCHOOL_DESKTOP_QA_DIR", root);
        const string recovery = "school.recovery.directory.v387";
        const string selected = "school.workspace.selected-school.v289";
        try
        {
            Require(SchoolStorage.UnavailableRecoverySelection387() is null, "clean install has no stale selection");
            Directory.CreateDirectory(root);
            var sentinel = Path.Combine(root, "preserve.txt");
            File.WriteAllText(sentinel, "original");
            Preferences.Default.Set(selected, "SCH-ORIGINAL");
            var restored = Path.Combine(root, "RecoverySpaces387", Guid.NewGuid().ToString("N"));
            Directory.CreateDirectory(restored);
            SchoolStorage.UseRecoveredDirectory387(restored);
            Require(SchoolStorage.UnavailableRecoverySelection387() is null, "valid recovered workspace unchanged");
            Require(SchoolStorage.AppDataDirectory == restored, "existing recovery remains active");
            Preferences.Default.Set(selected, "SCH-RECOVERED");
            Directory.Delete(restored);
            Require(SchoolStorage.UnavailableRecoverySelection387() is not null, "deleted recovery is diagnosed");
            Require(SchoolStorage.RecoveredWorkspace387, "diagnosis never silently resets selection");
            SchoolStorage.UseOriginalDirectory387();
            Require(SchoolStorage.AppDataDirectory == root, "explicit return uses original");
            Require(Preferences.Default.Get(selected, "") == "SCH-ORIGINAL", "original school selection restored");
            Require(File.ReadAllText(sentinel) == "original", "original file preserved");
            Require(SchoolStorage.UnavailableRecoverySelection387() is null, "retry no longer reports missing recovery");
            Preferences.Default.Set(recovery, "../invalid");
            Require(SchoolStorage.UnavailableRecoverySelection387() is not null, "invalid recovery selection diagnosed");
            Require(SchoolStorage.RecoveredWorkspace387, "invalid selection is not automatically changed");
            var collision = Guid.NewGuid().ToString("N");
            File.WriteAllText(Path.Combine(root, "RecoverySpaces387", collision), "preserve");
            Preferences.Default.Set(recovery, collision);
            bool rejected = false;
            try { _ = SchoolStorage.UnavailableRecoverySelection387(); }
            catch (InvalidDataException) { rejected = true; }
            Require(rejected, "non-directory path fails closed");
            Require(File.Exists(Path.Combine(root, "RecoverySpaces387", collision)), "unexpected file preserved");
        }
        finally { if (Directory.Exists(root)) Directory.Delete(root, true); }
    }
}

namespace Microsoft.Maui.Storage
{
    internal static class Preferences
    {
        internal static MemoryPreferences Default { get; } = new();
    }
    internal sealed class MemoryPreferences
    {
        private readonly Dictionary<string, string> values = new();
        internal string Get(string key, string fallback) => values.TryGetValue(key, out var value) ? value : fallback;
        internal void Set(string key, string value) => values[key] = value;
        internal void Remove(string key) => values.Remove(key);
    }
}
