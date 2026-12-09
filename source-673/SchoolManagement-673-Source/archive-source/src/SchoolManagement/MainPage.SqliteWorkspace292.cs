using System;
using System.IO;
using System.Security.Cryptography;

namespace SchoolManagement.Mobile;

public sealed partial class MainPage
{
    private byte[]? ReadWorkspaceBytes292(string legacyFileName)
    {
        var appData = SchoolStorage.AppDataDirectory;
        var sqlite = SchoolSqliteWorkspaceStore.DatabasePath(appData, legacyFileName);
        try
        {
            var current = SchoolSqliteWorkspaceStore.TryRead(sqlite, MaxNativeDatabaseBytes);
            if (current is { Length: > 0 }) return current;
            var history = SchoolSqliteWorkspaceStore.TryReadLatestHistory(sqlite, MaxNativeDatabaseBytes);
            if (history is { Length: > 0 }) return history;
        }
        catch (Exception error)
        {
            RecordStartupPhase327("sqlite-read-failed", error: error);
            if (SchoolSqliteWorkspaceStore.Exists(sqlite)) throw;
        }

        var legacy = Path.Combine(appData, legacyFileName);
        foreach (var candidate in new[] { legacy, legacy + ".bak" })
        {
            if (!File.Exists(candidate)) continue;
            if (new FileInfo(candidate).Length > MaxNativeDatabaseBytes)
                throw new InvalidDataException("تجاوزت بيانات المساحة ميزانية تجهيز الواجهة؛ الأصل محفوظ وقابل للتصدير من شاشة الاسترداد.");
            try { return File.ReadAllBytes(candidate); }
            catch (IOException error) { RecordStartupPhase327("sqlite-read-failed", error: error); }
        }
        return null;
    }

    private void SaveWorkspaceBytes292(string legacyFileName, byte[] bytes, string schoolId, bool isDemo, string sequence)
#if ANDROID
        => SaveWorkspaceMemory721(legacyFileName, bytes, schoolId, isDemo, sequence);

    private void SaveWorkspaceMemory721(string legacyFileName, ReadOnlyMemory<byte> bytes, string schoolId, bool isDemo, string sequence)
#endif
    {
        var appData = SchoolStorage.AppDataDirectory;
        var legacy = Path.Combine(appData, legacyFileName);
        SchoolSqliteWorkspaceStore.BackupLegacyJson(legacy);
        SchoolSqliteWorkspaceStore.Save(
            SchoolSqliteWorkspaceStore.DatabasePath(appData, legacyFileName),
            bytes,
            schoolId,
            isDemo,
            sequence);
    }

    private static string WorkspaceHash292(byte[] bytes)
    {
        using var source = new MemoryStream(bytes, writable: false);
        return Convert.ToHexString(SHA256.HashData(source));
    }
}
