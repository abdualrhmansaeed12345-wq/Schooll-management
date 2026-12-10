using System;
using System.Diagnostics;
using System.IO;
using System.Text.RegularExpressions;

namespace SchoolManagement.Mobile;

internal static class BackupCache
{
    // Called at Android process start, before an Activity can start a new import or export.
    private static readonly Regex StagingName = new(@"\A(?:(?:IndependentRestore574|PortableRestore406)-[0-9a-f]{32}\.smedb|RecoveryInput387-[0-9a-f]{32}\.smrec|portable-backup723-[0-9a-f]{32}\.tmp)\z", RegexOptions.CultureInvariant);

    internal static void RemoveInterruptedFiles(string directory)
    {
        try
        {
            foreach (var file in Directory.EnumerateFiles(directory))
            {
                if (!StagingName.IsMatch(Path.GetFileName(file))) continue;
                try { File.Delete(file); }
                catch (Exception error) when (error is IOException or UnauthorizedAccessException)
                { Debug.WriteLine("Backup cache cleanup: " + error.GetType().Name); }
            }
        }
        catch (Exception error) when (error is IOException or UnauthorizedAccessException)
        { Debug.WriteLine("Backup cache enumeration: " + error.GetType().Name); }
    }
}
