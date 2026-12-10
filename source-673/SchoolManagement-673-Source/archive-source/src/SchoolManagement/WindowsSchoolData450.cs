using System;
using System.IO;
using System.Security.Cryptography;
using System.Text;

namespace SchoolManagement.Mobile;

// Keep an existing portable workspace in place. A protected installation whose
// SchoolData was removed needs a writable cache without granting write access to
// Program Files or treating an unreadable/corrupt database as an empty school.
internal static class WindowsSchoolData450
{
    private static readonly object Gate = new();
    private const string SelectorName = "user-data450.selector";
    private const string Header = "SchoolData450\n";

    internal static string InstallationKey(string installationDirectory)
    {
        var canonical = Path.TrimEndingDirectorySeparator(Path.GetFullPath(installationDirectory)).ToUpperInvariant();
        return Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(canonical))).ToLowerInvariant();
    }

    internal static string UserContainer(string installationDirectory, string localApplicationData)
        => Path.Combine(Path.GetFullPath(localApplicationData), "SchoolManagement", "Installations450", InstallationKey(installationDirectory));

    internal static string Resolve(string installationDirectory, string localApplicationData, Func<bool>? managedInstallation = null)
    {
        lock (Gate)
        {
            var installation = Path.TrimEndingDirectorySeparator(Path.GetFullPath(installationDirectory));
            RequireDirectory(installation);
            var legacy = Path.Combine(installation, "SchoolData");
            var container = UserContainer(installation, localApplicationData);
            var selector = Path.Combine(container, SelectorName);
            var expected = Header + InstallationKey(installation) + "\n";

            // The selector lives outside SchoolData. An elevated launch or an
            // updater recreating an empty adjacent directory must not change the
            // already selected workspace. It carries no identity or credential.
            if (ExistsStrict(selector))
            {
                ValidateUserAncestors(localApplicationData, container, create: false);
                ValidateSelector(selector, expected);
                return EnsureUserData(container);
            }

            // File.GetAttributes distinguishes a missing path from access denial.
            // Directory.Exists alone would incorrectly hide an inaccessible DB.
            if (ExistsStrict(legacy))
            {
                RequireDirectory(legacy);
                return legacy;
            }
            try
            {
                Directory.CreateDirectory(legacy);
                RequireDirectory(legacy);
                return legacy;
            }
            catch (UnauthorizedAccessException error)
            {
                if (managedInstallation?.Invoke() == true)
                    throw new UnauthorizedAccessException("تعذر إنشاء مجلد بيانات المدرسة في المسار المحدد: " + legacy +
                        ". افتح معالج التثبيت واختر تثبيت ملفات النظام لإصلاح صلاحية الحفظ في هذا المسار.", error);
                if (ExistsStrict(legacy))
                {
                    RequireDirectory(legacy);
                    throw new UnauthorizedAccessException("مجلد بيانات المدرسة موجود لكن صلاحية فتحه غير متاحة؛ لم تُفتح مساحة بديلة.");
                }
            }

            ValidateUserAncestors(localApplicationData, container, create: true);
            // The desktop installation lease prevents a second client writer.
            // Recheck before the one-time selector commit as well.
            if (ExistsStrict(legacy))
            {
                RequireDirectory(legacy);
                return legacy;
            }
            if (ExistsStrict(selector))
            {
                ValidateSelector(selector, expected);
                return EnsureUserData(container);
            }
            var userData = Path.Combine(container, "SchoolData");
            if (ExistsStrict(userData))
            {
                RequireDirectory(userData);
                using var entries = Directory.EnumerateFileSystemEntries(userData).GetEnumerator();
                if (entries.MoveNext())
                    throw new InvalidDataException("توجد بيانات محلية دون سجل اختيار المساحة؛ لم تُستبدل أو تُعتمد تلقائيًا.");
            }

            CommitSelector(selector, expected);
            ValidateSelector(selector, expected);
            return EnsureUserData(container);
        }
    }

    private static bool ExistsStrict(string path)
    {
        try { _ = File.GetAttributes(path); return true; }
        catch (FileNotFoundException) { return false; }
        catch (DirectoryNotFoundException) { return false; }
    }

    private static void RequireDirectory(string path)
    {
        var attributes = File.GetAttributes(path);
        if ((attributes & FileAttributes.Directory) == 0 || (attributes & FileAttributes.ReparsePoint) != 0)
            throw new InvalidDataException("مسار بيانات المدرسة يجب أن يكون مجلدًا محليًا مباشرًا؛ لم تُغيّر المساحة.");
    }

    private static void ValidateUserAncestors(string localApplicationData, string container, bool create)
    {
        var local = Path.TrimEndingDirectorySeparator(Path.GetFullPath(localApplicationData));
        RequireDirectory(local);
        var current = local;
        foreach (var name in Path.GetRelativePath(local, container).Split(Path.DirectorySeparatorChar))
        {
            current = Path.Combine(current, name);
            if (!ExistsStrict(current))
            {
                if (!create) throw new InvalidDataException("سجل المساحة المحلية موجود دون مساره الأصلي؛ لم تُغيّر البيانات.");
                Directory.CreateDirectory(current);
            }
            RequireDirectory(current);
        }
    }

    private static string EnsureUserData(string container)
    {
        var data = Path.Combine(container, "SchoolData");
        if (!ExistsStrict(data)) Directory.CreateDirectory(data);
        RequireDirectory(data);
        return data;
    }

    private static void ValidateSelector(string path, string expected)
    {
        var attributes = File.GetAttributes(path);
        if ((attributes & (FileAttributes.Directory | FileAttributes.ReparsePoint)) != 0)
            throw new InvalidDataException("سجل اختيار مساحة البيانات غير صالح؛ احتُفظ بالملفات دون تغيير.");
        using var input = new FileStream(path, FileMode.Open, FileAccess.Read, FileShare.Read);
        var bytes = Encoding.UTF8.GetBytes(expected);
        if (input.Length != bytes.Length) throw new InvalidDataException("سجل اختيار مساحة البيانات غير مكتمل؛ لم تُفتح مساحة بديلة.");
        var actual = new byte[bytes.Length];
        input.ReadExactly(actual);
        if (!actual.AsSpan().SequenceEqual(bytes) || input.ReadByte() != -1)
            throw new InvalidDataException("سجل اختيار مساحة البيانات غير مطابق لهذا التثبيت؛ لم تُغيّر المساحة.");
    }

    private static void CommitSelector(string path, string expected)
    {
        var temporary = path + "." + Guid.NewGuid().ToString("N") + ".tmp";
        try
        {
            using (var output = new FileStream(temporary, FileMode.CreateNew, FileAccess.Write, FileShare.None))
            {
                output.Write(Encoding.UTF8.GetBytes(expected));
                output.Flush(flushToDisk: true);
            }
            try { File.Move(temporary, path, overwrite: false); }
            catch (IOException) when (ExistsStrict(path)) { ValidateSelector(path, expected); }
        }
        finally
        {
            // Only this call's uncommitted metadata file, never a data file.
            if (File.Exists(temporary)) File.Delete(temporary);
        }
    }
}
