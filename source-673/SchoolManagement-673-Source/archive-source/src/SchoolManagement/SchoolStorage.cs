using System;
using System.IO;
using Microsoft.Maui.Storage;
namespace SchoolManagement.Mobile;
internal static class SchoolStorage
{
    private const string RecoveryKey387 = "school.recovery.directory.v387";
    private const string OriginalSchoolKey406 = RecoveryKey387 + ".original-school406";
    public static string BaseDataDirectory
    {
        get
        {
#if DESKTOP_QA && WINDOWS
            var testRoot = Environment.GetEnvironmentVariable("SCHOOL_DESKTOP_QA_DIR");
            if (string.IsNullOrWhiteSpace(testRoot)) throw new InvalidOperationException("Isolated desktop test directory is required.");
            var path = Path.GetFullPath(testRoot);
            if (!path.StartsWith(Path.GetFullPath(Path.GetTempPath()), StringComparison.OrdinalIgnoreCase) || !Path.GetFileName(path).StartsWith("SchoolDesktopQA", StringComparison.Ordinal)) throw new InvalidOperationException("Invalid desktop test directory.");
            Directory.CreateDirectory(path); return path;
#elif DESKTOP_QA && ANDROID
            if (!SchoolQaIsolation326.IsAndroidPackage(Android.App.Application.Context.PackageName ?? "")) throw new InvalidOperationException("An isolated QA Android package is required.");
            return FileSystem.Current.AppDataDirectory;
#else
            return OperatingSystem.IsWindows() ? WindowsSchoolData450.Resolve(AppContext.BaseDirectory, Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), () => SchoolInstallationProof476.FindManagedRoot(AppContext.BaseDirectory) is not null) : FileSystem.Current.AppDataDirectory;
#endif
        }
    }
    public static bool RecoveredWorkspace387 => !string.IsNullOrEmpty(Preferences.Default.Get(RecoveryKey387, ""));
    public static void UseRecoveredDirectory387(string directory)
    {
        var path = Path.GetFullPath(directory); var name = Path.GetFileName(path);
        var parent = Path.GetFullPath(Path.Combine(BaseDataDirectory, "RecoverySpaces387"));
        if (!Guid.TryParseExact(name, "N", out _) || !string.Equals(Path.GetDirectoryName(path), parent, StringComparison.OrdinalIgnoreCase) || !Directory.Exists(path))
            throw new InvalidOperationException("مساحة الاسترداد غير صالحة؛ لم يتغير مكان البيانات.");
        if (!RecoveredWorkspace387) Preferences.Default.Set(OriginalSchoolKey406, Preferences.Default.Get("school.workspace.selected-school.v289", ""));
        Preferences.Default.Set(RecoveryKey387, name);
    }
    public static void UseOriginalDirectory387()
    {
        var original = Preferences.Default.Get(OriginalSchoolKey406, "\u0000");
        if (original != "\u0000")
        {
            if (original == "") Preferences.Default.Remove("school.workspace.selected-school.v289");
            else Preferences.Default.Set("school.workspace.selected-school.v289", original);
            Preferences.Default.Remove(OriginalSchoolKey406);
        }
        Preferences.Default.Remove(RecoveryKey387);
    }
    // Diagnose only a stale recovery selection. Access/ownership failures are
    // not treated as a missing workspace; never select another location silently.
    internal static string? UnavailableRecoverySelection387()
    {
        var name = Preferences.Default.Get(RecoveryKey387, "");
        if (string.IsNullOrEmpty(name)) return null;
        if (!Guid.TryParseExact(name, "N", out _))
            return "اختيار مساحة الاسترداد السابق غير صالح.";
        var recovered = Path.Combine(BaseDataDirectory, "RecoverySpaces387", name);
        try
        {
            var attributes = File.GetAttributes(recovered);
            if ((attributes & FileAttributes.Directory) == 0 || (attributes & FileAttributes.ReparsePoint) != 0)
                throw new InvalidDataException("مسار الاسترداد ليس مجلدًا محليًا مباشرًا؛ راجع الإدارة.");
            return null;
        }
        catch (FileNotFoundException) { return "مساحة الاسترداد السابقة غير موجودة."; }
        catch (DirectoryNotFoundException) { return "مساحة الاسترداد السابقة غير موجودة."; }
    }
    public static string AppDataDirectory
    {
        get
        {
            var name = Preferences.Default.Get(RecoveryKey387, "");
            if (string.IsNullOrEmpty(name)) return BaseDataDirectory;
            if (!Guid.TryParseExact(name, "N", out _)) throw new InvalidDataException("اختيار مساحة الاسترداد غير صالح؛ البيانات الأصلية محفوظة.");
            var recovered = Path.Combine(BaseDataDirectory, "RecoverySpaces387", name);
            if (!Directory.Exists(recovered)) throw new DirectoryNotFoundException("مساحة الاسترداد غير متاحة. استخدم شاشة الاسترداد للرجوع إلى الأصل دون مسحه.");
            return recovered;
        }
    }
}
