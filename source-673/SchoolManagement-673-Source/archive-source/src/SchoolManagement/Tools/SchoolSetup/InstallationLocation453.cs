using Microsoft.Win32;
using System.Text.Json;
using System.Text.RegularExpressions;

namespace SchoolSetup;

internal static class InstallationLocation453
{
    internal const string RegistryPath = @"SOFTWARE\AlHumairi\IntegratedSchool";
    internal static string DefaultRoot => Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles), "IntegratedSchool");

    // A drive-qualified local folder survives UAC unchanged and is suitable for the Windows service.
    internal static string Normalize(string value)
    {
        var text = value.Trim();
        if (text.Length >= 2 && text[0] == '"' && text[^1] == '"') text = text[1..^1];
        if (!Regex.IsMatch(text, @"\A[A-Za-z]:[\\/]")) throw new IOException("اختر مسارًا كاملًا على قرص محلي، مثل D:\\IntegratedSchool.");
        if (text.Any(char.IsControl) || text.IndexOfAny(['"', '<', '>', '|', '*', '?']) >= 0 || text[2..].Contains(':'))
            throw new IOException("مسار التثبيت يحتوي رموزًا غير مسموحة.");
        var segments = text[3..].Split(['\\', '/'], StringSplitOptions.RemoveEmptyEntries);
        if (segments.Any(s => s is "." or ".." || s.EndsWith(' ') || s.EndsWith('.') || Regex.IsMatch(s, @"\A(CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9])(?:\.|\z)", RegexOptions.IgnoreCase)))
            throw new IOException("اختر اسم مجلد واضحًا دون نقاط تنقل أو أسماء Windows المحجوزة.");
        var full = Path.GetFullPath(text).TrimEnd(Path.DirectorySeparatorChar, Path.AltDirectorySeparatorChar);
        var drive = Path.GetPathRoot(full)!;
        if (string.Equals(full.TrimEnd('\\'), drive.TrimEnd('\\'), StringComparison.OrdinalIgnoreCase))
            throw new IOException("اختر مجلدًا داخل القرص، مثل D:\\IntegratedSchool، ولا تختَر جذر القرص نفسه.");
        var windows = Environment.GetFolderPath(Environment.SpecialFolder.Windows).TrimEnd('\\');
        if (windows.Length > 0 && (full.Equals(windows, StringComparison.OrdinalIgnoreCase) || full.StartsWith(windows + "\\", StringComparison.OrdinalIgnoreCase)))
            throw new IOException("لا يمكن وضع ملفات المدرسة داخل مجلد Windows.");
        return full;
    }

    internal static bool LooksInstalled(string root)
    {
        try
        {
            // Runtime files may be absent during an interrupted update; the exact journal and hashes are verified by recovery/update.
            if (!File.Exists(Path.Combine(root, "SchoolSetup.exe"))) return false;
            var file = Path.Combine(root, "payload-manifest.json");
            if (!File.Exists(file) || new FileInfo(file).Length > 4 * 1024 * 1024) return false;
            var manifest = JsonSerializer.Deserialize<Dictionary<string, string>>(File.ReadAllText(file));
            return manifest is { Count: >= 100 } && manifest.ContainsKey("Tools/SchoolSetup/Runtime.ps1") && manifest.ContainsKey("Client/SchoolManagement.Mobile.dll");
        }
        catch (Exception error) when (error is IOException or UnauthorizedAccessException or JsonException or ArgumentException) { return false; }
    }

    internal static string ValidateTarget(string value)
    {
        var full = Normalize(value);
        var drive = new DriveInfo(Path.GetPathRoot(full)!);
        if (!drive.IsReady || drive.DriveType != DriveType.Fixed) throw new IOException("اختر قرصًا محليًا ثابتًا ومتاحًا؛ خدمة المدرسة تحتاج المسار بعد إعادة تشغيل Windows.");
        for (string? cursor = full; cursor != null; cursor = Path.GetDirectoryName(cursor))
        {
            if ((File.Exists(cursor) || Directory.Exists(cursor)) && (File.GetAttributes(cursor) & FileAttributes.ReparsePoint) != 0)
                throw new IOException("اختر مسارًا مباشرًا؛ لا يُسمح بمجلدات الروابط أو نقاط التحويل.");
            if (!cursor.Equals(full, StringComparison.OrdinalIgnoreCase) && LooksInstalled(cursor))
                throw new IOException("هذا المسار داخل تثبيت قائم. اختر مجلد التثبيت الأصلي لتحديثه.");
        }
        if (File.Exists(full)) throw new IOException("المسار المختار ملف، وليس مجلد تثبيت.");
        if (Directory.Exists(full) && !LooksInstalled(full))
            throw new IOException("المجلد موجود ولا يحمل تثبيتًا معروفًا. اختر مجلدًا جديدًا باسم IntegratedSchool؛ لن تُستبدل الملفات الموجودة.");
        return full;
    }

    internal static string FromFolderSelection(string selected)
    {
        if (LooksInstalled(selected)) return ValidateTarget(selected);
        return ValidateTarget(Path.Combine(Path.GetFullPath(selected), "IntegratedSchool"));
    }

    internal static string? RootFromServiceCommand(string command)
    {
        var match = Regex.Match(command, "\\A\"(?<exe>[A-Za-z]:[\\\\/][^\"]+[\\\\/]SchoolSetup\\.exe)\"\\s+--service\\s+SCH-[A-Z2-9]{6,24}\\z", RegexOptions.IgnoreCase);
        return match.Success ? Path.GetDirectoryName(match.Groups["exe"].Value) : null;
    }

    internal static IReadOnlyList<string> ExistingCandidates(IEnumerable<string> candidates)
    {
        var roots = new SortedSet<string>(StringComparer.OrdinalIgnoreCase);
        foreach (var candidate in candidates)
        {
            try { var root = ValidateTarget(candidate); if (LooksInstalled(root)) roots.Add(root); }
            catch (Exception error) when (error is IOException or UnauthorizedAccessException or ArgumentException or NotSupportedException) { /* Invalid metadata is never executed or selected. */ }
        }
        return roots.ToArray();
    }

    internal static IReadOnlyList<string> VerifyDiscoveredRoots(IEnumerable<string> registeredRoots, string defaultRoot)
    {
        var known = registeredRoots.ToArray();
        var verified = ExistingCandidates(known);
        foreach (var candidate in known)
        {
            var root = Normalize(candidate);
            if (!verified.Contains(root, StringComparer.OrdinalIgnoreCase))
                throw new IOException("تعذر التحقق من تثبيت مسجل في " + root + ". تأكد من اتصال القرص وصحة ملفات المدرسة، ثم اختر المسار المقصود. لم يُحدد تثبيت بديل تلقائيًا.");
        }
        return ExistingCandidates(verified.Append(defaultRoot));
    }

    internal static IReadOnlyList<string> DiscoverExisting()
    {
        var candidates = new List<string>();
        if (OperatingSystem.IsWindows())
        {
            foreach (var view in new[] { RegistryView.Registry64, RegistryView.Registry32 })
            {
                using var machine = RegistryKey.OpenBaseKey(RegistryHive.LocalMachine, view);
                using var registration = machine.OpenSubKey(RegistryPath);
                if (registration?.GetValue("InstallRoots") is string[] roots) candidates.AddRange(roots);
                if (registration?.GetValue("InstallRoot") is string single) candidates.Add(single);
            }
            using var services = Registry.LocalMachine.OpenSubKey(@"SYSTEM\CurrentControlSet\Services");
            if (services != null)
                foreach (var name in services.GetSubKeyNames().Where(n => n.StartsWith("IntegratedSchool-", StringComparison.OrdinalIgnoreCase)))
                {
                    using var service = services.OpenSubKey(name);
                    if (service?.GetValue("ImagePath") is not string command || RootFromServiceCommand(command) is not { } root)
                        throw new IOException("تعذر التحقق من مسار خدمة مدرسة قائمة. اختر مجلد التثبيت الأصلي للمراجعة؛ لم تُنشأ خدمة بديلة.");
                    candidates.Add(root);
                }
        }
        return VerifyDiscoveredRoots(candidates, DefaultRoot);
    }

    internal static string InitialRoot(string applicationRoot, bool embedded, string requestedRoot, IReadOnlyList<string> existing)
    {
        if (!embedded)
        {
            var current = Normalize(applicationRoot);
            if (requestedRoot.Length > 0 && !Normalize(requestedRoot).Equals(current, StringComparison.OrdinalIgnoreCase))
                throw new IOException("شغّل معالج المدرسة من مسارها الأصلي. لا ينقل هذا المعالج تثبيتًا قائمًا إلى مجلد آخر.");
            return current;
        }
        if (requestedRoot.Length > 0) return ValidateTarget(requestedRoot);
        return existing.Count switch { 0 => DefaultRoot, 1 => existing[0], _ => "" };
    }
}
