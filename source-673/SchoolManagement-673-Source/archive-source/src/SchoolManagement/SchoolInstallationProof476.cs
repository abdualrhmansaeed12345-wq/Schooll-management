using System;
using System.ComponentModel;
using System.IO;
using System.Linq;
using System.Runtime.InteropServices;
using System.Security;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;
#if WINDOWS
using System.Security.AccessControl;
using System.Security.Principal;
#endif

namespace SchoolManagement.Mobile;

internal sealed class SchoolHostOwnershipException476(string message, Exception? inner = null) : SecurityException(message, inner) { }

internal static partial class SchoolInstallationProof476
{
    internal const string RefusalMessage = "تعذر إثبات اعتماد تثبيت المدرسة على هذا الكمبيوتر. افتح برنامج المدرسة وأكمل طلب اعتماد الجهاز من إدارة البرنامج. التصريح يحافظ على رمز المدرسة وبياناتها، ولا ينقل ملكية الدليل السحابي تلقائيًا.";
    internal static void AssertClientOwnership(string clientDirectory)
    {
#if WINDOWS
        var root = FindManagedRoot(clientDirectory);
        if (root is not null) AssertManagedRoot(root);
#endif
    }
    internal static string? FindManagedRoot(string clientDirectory)
    {
        for (string? cursor = Path.TrimEndingDirectorySeparator(Path.GetFullPath(clientDirectory)); cursor is not null; cursor = Path.GetDirectoryName(cursor))
            if (HasManagedMarkers(cursor)) return cursor;
        return null;
    }
    internal static bool HasManagedMarkers(string root) =>
        Directory.Exists(Path.Combine(root, "Provisioning449")) ||
        Directory.Exists(Path.Combine(root, "HostAuthorization476")) ||
        File.Exists(Path.Combine(root, "Public", "school-provisioning449.public.json")) ||
        File.Exists(Path.Combine(root, "payload-manifest.json")) ||
        File.Exists(Path.Combine(root, "artifacts", "LocalHost435", "selected-school.json")) ||
        File.Exists(Path.Combine(root, "Public", "school-connection.public.json")) ||
        File.Exists(Path.Combine(root, "installation.incomplete")) ||
        File.Exists(Path.Combine(root, "SchoolSetup.exe")) && File.Exists(Path.Combine(root, "Tools", "SchoolSetup", "Runtime.ps1"));
    internal static void AssertManagedRoot(string root)
    {
#if WINDOWS
        if (!HasManagedMarkers(root)) return;
        Guard(() => { var state = ReadHostState(root); if (!state.Approved) throw new InvalidDataException("يلزم تصريح الإدارة لجهاز الخادم قبل تشغيل المدرسة."); return state; });
#endif
    }
    internal static void AssertRuntimeSchool(string root, string school)
    {
#if WINDOWS
        Guard(() => {
            var state = ReadHostState(root);
            if (!state.Approved || state.School != school) throw new InvalidDataException("Host is not owner-approved for this school.");
            return state;
        });
#endif
    }
    internal static string ReadOwnedSchool(string clientDirectory)
    {
#if WINDOWS
        var root = FindManagedRoot(clientDirectory);
        if (root is null) return "";
        var state = Guard(() => ReadHostState(root));
        return state.Approved ? state.School : "";
#else
        return "";
#endif
    }
    internal static string ReadSchoolIdentity476(string root)
    {
#if WINDOWS
        return KnownSchool(root);
#else
        return "";
#endif
    }
    internal static bool RequiresCloudOwnerTransfer(string root)
    {
#if WINDOWS
        return Guard(() => ReadHostState(root)).LocalCandidate;
#else
        return false;
#endif
    }
#if WINDOWS
    private static T Guard<T>(Func<T> operation)
    {
        try { return operation(); }
        catch (SchoolHostOwnershipException476) { throw; }
        catch (Exception error) when (error is IOException or InvalidDataException or UnauthorizedAccessException or JsonException or InvalidOperationException or
            CryptographicException or Win32Exception or ArgumentException or SecurityException or System.Collections.Generic.KeyNotFoundException or FormatException or OverflowException)
        { throw new SchoolHostOwnershipException476(RefusalMessage, error); }
    }
#endif

#if WINDOWS
    private static string Text(JsonElement value, string name) =>
        value.GetProperty(name).ValueKind == JsonValueKind.String ? value.GetProperty(name).GetString()! : throw new InvalidDataException("Invalid ownership field.");
    private static int Number(JsonElement value, string name) =>
        value.GetProperty(name).TryGetInt32(out var number) ? number : throw new InvalidDataException("Invalid ownership version.");
    private static JsonDocument ReadJson(string path)
    {
        var document = JsonDocument.Parse(new UTF8Encoding(false, true).GetString(ReadBytes(path)), new JsonDocumentOptions { MaxDepth = 12 });
        try
        {
            void Unique(JsonElement value)
            {
                if (value.ValueKind == JsonValueKind.Object)
                {
                    var fields = value.EnumerateObject().ToArray();
                    if (fields.Select(x => x.Name).Distinct(StringComparer.Ordinal).Count() != fields.Length) throw new InvalidDataException("Duplicate ownership field.");
                    foreach (var field in fields) Unique(field.Value);
                }
                else if (value.ValueKind == JsonValueKind.Array) foreach (var item in value.EnumerateArray()) Unique(item);
            }
            Unique(document.RootElement); return document;
        }
        catch { document.Dispose(); throw; }
    }
    private static byte[] ReadBytes(string path)
    {
        RejectLinks(path);
        using var file = new FileStream(path, FileMode.Open, FileAccess.Read, FileShare.Read);
        if (file.Length is < 2 or > 32768) throw new InvalidDataException("Invalid ownership file size.");
        var bytes = new byte[(int)file.Length]; file.ReadExactly(bytes);
        if (file.ReadByte() != -1) throw new IOException("Ownership file changed while reading.");
        return bytes;
    }
    private static void RejectLinks(string path)
    {
        for (var cursor = Path.GetFullPath(path); cursor is not null; cursor = Path.GetDirectoryName(cursor))
            if ((File.Exists(cursor) || Directory.Exists(cursor)) && File.GetAttributes(cursor).HasFlag(FileAttributes.ReparsePoint))
                throw new IOException("Ownership paths must not be reparse points.");
    }
    private static void VerifyAcl(string state, string file)
    {
        using var metadata = ReadJson(Path.Combine(state, "owner-acl.json"));
        var value = metadata.RootElement;
        if (Number(value, "protocol") != 1 || Text(value, "protection") != "DPAPI-LocalMachine" ||
            value.GetProperty("inheritanceProtected").ValueKind != JsonValueKind.True)
            throw new InvalidDataException("Invalid ownership protection receipt.");
        var creator = new SecurityIdentifier(Text(value, "creatorSid"));
        var expected = new[] { "S-1-5-18", "S-1-5-32-544", "S-1-5-19", creator.Value }.Distinct().OrderBy(x => x, StringComparer.Ordinal).ToArray();
        var recorded = value.GetProperty("principals").EnumerateArray().Select(p => Text(p, "sid")).OrderBy(x => x, StringComparer.Ordinal).ToArray();
        if (!recorded.SequenceEqual(expected, StringComparer.Ordinal)) throw new InvalidDataException("Ownership principals changed.");
        Check(new DirectoryInfo(state).GetAccessControl(AccessControlSections.Access), true);
        Check(new FileInfo(file).GetAccessControl(AccessControlSections.Access), false);
        void Check(FileSystemSecurity security, bool directory)
        {
            var rules = security.GetAccessRules(true, true, typeof(SecurityIdentifier)).Cast<FileSystemAccessRule>().ToArray();
            if (directory && !security.AreAccessRulesProtected || rules.Length != expected.Length ||
                !rules.Select(x => x.IdentityReference.Value).OrderBy(x => x, StringComparer.Ordinal).SequenceEqual(expected, StringComparer.Ordinal) ||
                rules.Any(x => x.AccessControlType != AccessControlType.Allow || x.FileSystemRights != FileSystemRights.FullControl ||
                    directory && (x.IsInherited || x.InheritanceFlags != (InheritanceFlags.ContainerInherit | InheritanceFlags.ObjectInherit) || x.PropagationFlags != PropagationFlags.None)))
                throw new UnauthorizedAccessException("Ownership ACL is not the original protected policy.");
        }
    }
    [StructLayout(LayoutKind.Sequential)] private struct Blob { public int Length; public IntPtr Data; }
    [DllImport("crypt32.dll", SetLastError = true)] [return: MarshalAs(UnmanagedType.Bool)]
    private static extern bool CryptUnprotectData(ref Blob input, IntPtr description, IntPtr entropy, IntPtr reserved, IntPtr prompt, int flags, out Blob output);
    [DllImport("kernel32.dll")] private static extern IntPtr LocalFree(IntPtr memory);
    private static byte[] Unprotect(byte[] encrypted)
    {
        var input = new Blob { Length = encrypted.Length, Data = Marshal.AllocHGlobal(encrypted.Length) }; Blob output = default;
        try
        {
            Marshal.Copy(encrypted, 0, input.Data, encrypted.Length);
            if (!CryptUnprotectData(ref input, IntPtr.Zero, IntPtr.Zero, IntPtr.Zero, IntPtr.Zero, 1, out output))
                throw new Win32Exception(Marshal.GetLastWin32Error());
            if (output.Length is < 2 or > 32768) throw new CryptographicException("Invalid unprotected ownership length.");
            var result = new byte[output.Length]; Marshal.Copy(output.Data, result, 0, result.Length); return result;
        }
        finally
        {
            for (var i = 0; i < input.Length; i++) Marshal.WriteByte(input.Data, i, 0);
            Marshal.FreeHGlobal(input.Data);
            if (output.Data != IntPtr.Zero) { for (var i = 0; i < output.Length; i++) Marshal.WriteByte(output.Data, i, 0); LocalFree(output.Data); }
        }
    }
#endif
}
