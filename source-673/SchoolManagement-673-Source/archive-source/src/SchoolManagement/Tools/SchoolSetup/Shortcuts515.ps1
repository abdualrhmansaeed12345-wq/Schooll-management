# Unicode shell links for Windows PowerShell5. No external packages or school data.
if(-not ('SchoolSetupUnicodeShortcut515' -as [type])){
 Add-Type -Language CSharp -TypeDefinition @'
using System;
using System.IO;
using System.Runtime.InteropServices;
using System.Runtime.InteropServices.ComTypes;
using System.Text;

[ComImport, Guid("000214F9-0000-0000-C000-000000000046"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
internal interface ISchoolShellLinkW515
{
    void GetPath([Out, MarshalAs(UnmanagedType.LPWStr)] StringBuilder path, int capacity, IntPtr findData, uint flags);
    void GetIDList(out IntPtr list);
    void SetIDList(IntPtr list);
    void GetDescription([Out, MarshalAs(UnmanagedType.LPWStr)] StringBuilder text, int capacity);
    void SetDescription([MarshalAs(UnmanagedType.LPWStr)] string text);
    void GetWorkingDirectory([Out, MarshalAs(UnmanagedType.LPWStr)] StringBuilder path, int capacity);
    void SetWorkingDirectory([MarshalAs(UnmanagedType.LPWStr)] string path);
    void GetArguments([Out, MarshalAs(UnmanagedType.LPWStr)] StringBuilder text, int capacity);
    void SetArguments([MarshalAs(UnmanagedType.LPWStr)] string text);
    void GetHotkey(out short hotkey);
    void SetHotkey(short hotkey);
    void GetShowCmd(out int command);
    void SetShowCmd(int command);
    void GetIconLocation([Out, MarshalAs(UnmanagedType.LPWStr)] StringBuilder path, int capacity, out int index);
    void SetIconLocation([MarshalAs(UnmanagedType.LPWStr)] string path, int index);
    void SetRelativePath([MarshalAs(UnmanagedType.LPWStr)] string path, uint reserved);
    void Resolve(IntPtr window, uint flags);
    void SetPath([MarshalAs(UnmanagedType.LPWStr)] string path);
}

public static class SchoolSetupUnicodeShortcut515
{
    private static object Create()
    {
        return Activator.CreateInstance(Type.GetTypeFromCLSID(new Guid("00021401-0000-0000-C000-000000000046"), true));
    }
    public static void Save(string shortcut, string target, string arguments, string workingDirectory, string icon)
    {
        shortcut = Path.GetFullPath(shortcut);
        target = Path.GetFullPath(target);
        workingDirectory = Path.GetFullPath(workingDirectory);
        arguments = arguments ?? String.Empty;
        if (!shortcut.EndsWith(".lnk", StringComparison.OrdinalIgnoreCase) || !File.Exists(target) || !Directory.Exists(workingDirectory))
            throw new IOException("Shortcut target or working directory is invalid.");
        Directory.CreateDirectory(Path.GetDirectoryName(shortcut));
        object native = Create();
        try
        {
            var link = (ISchoolShellLinkW515)native;
            link.SetPath(target);
            link.SetArguments(arguments);
            link.SetWorkingDirectory(workingDirectory);
            link.SetShowCmd(1);
            if (!String.IsNullOrWhiteSpace(icon)) link.SetIconLocation(Path.GetFullPath(icon), 0);
            ((IPersistFile)native).Save(shortcut, true);
        }
        finally { Marshal.FinalReleaseComObject(native); }
        if (!File.Exists(shortcut)) throw new IOException("Windows did not save the shortcut.");
        native = Create();
        try
        {
            ((IPersistFile)native).Load(shortcut, 0);
            var link = (ISchoolShellLinkW515)native;
            var path = new StringBuilder(32768);
            var args = new StringBuilder(32768);
            var work = new StringBuilder(32768);
            link.GetPath(path, path.Capacity, IntPtr.Zero, 4);
            link.GetArguments(args, args.Capacity);
            link.GetWorkingDirectory(work, work.Capacity);
            if (!String.Equals(path.ToString(), target, StringComparison.OrdinalIgnoreCase) ||
                !String.Equals(args.ToString(), arguments, StringComparison.Ordinal) ||
                !String.Equals(work.ToString().TrimEnd('\\'), workingDirectory.TrimEnd('\\'), StringComparison.OrdinalIgnoreCase))
                throw new IOException("Saved shortcut does not match the installation path and arguments.");
        }
        finally { Marshal.FinalReleaseComObject(native); }
    }
}
'@
}
