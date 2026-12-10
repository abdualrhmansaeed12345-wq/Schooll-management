using System.Runtime.InteropServices;
using System.Security.Cryptography;
using SchoolManagement.Mobile;

internal static class ReadOnlyOwnerKey476
{
    // The existing issuer's current-user DPAPI file is only read. This tool has
    // no key creation, replacement, import, export, or registry-write operation.
    internal static bool OwnerIoDisabledForQa497;
    private static string KeyFile => OwnerIoDisabledForQa497
        ? throw new InvalidOperationException("فحص الواجهة لا يفتح ملفات المالك.")
        : Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Alhumairi", "SchoolActivationOwner413", "issuer413.key.dpapi");
    internal static bool Exists => File.Exists(KeyFile);
    internal static RSA Open()
    {
        if (!Exists) throw new InvalidOperationException("مفتاح المالك غير موجود لحساب Windows الحالي. افتح الأداة بحساب المالك المعتمد.");
        var file = new FileInfo(KeyFile);
        if (file.Length is < 1 or > 65536) throw new InvalidDataException("ملف مفتاح المالك غير صالح؛ لم يُستبدل.");
        var protectedBytes = File.ReadAllBytes(KeyFile); byte[]? clear = null;
        try
        {
            clear = Unprotect(protectedBytes);
            var key = RSA.Create();
            try
            {
                key.ImportPkcs8PrivateKey(clear, out var read);
                var fingerprint = Convert.ToHexString(SHA256.HashData(key.ExportSubjectPublicKeyInfo())).ToLowerInvariant();
                if (read != clear.Length || key.KeySize != 3072 || fingerprint != SchoolDeviceGrant476.OwnerFingerprint)
                    throw new CryptographicException("المفتاح لا يطابق مفتاح إدارة النظام المعتمد؛ لم يُنشأ مفتاح بديل.");
                return key;
            }
            catch { key.Dispose(); throw; }
        }
        finally
        {
            CryptographicOperations.ZeroMemory(protectedBytes);
            if (clear is not null) CryptographicOperations.ZeroMemory(clear);
        }
    }
    [StructLayout(LayoutKind.Sequential)] private struct Blob { internal int Length; internal IntPtr Data; }
    [DllImport("crypt32.dll", SetLastError = true)] [return: MarshalAs(UnmanagedType.Bool)]
    private static extern bool CryptUnprotectData(ref Blob input, IntPtr description, IntPtr entropy, IntPtr reserved, IntPtr prompt, uint flags, out Blob output);
    [DllImport("kernel32.dll")] private static extern IntPtr LocalFree(IntPtr memory);
    private static byte[] Unprotect(byte[] value)
    {
        var input = new Blob { Length = value.Length, Data = Marshal.AllocHGlobal(value.Length) }; Blob output = default;
        try
        {
            Marshal.Copy(value, 0, input.Data, value.Length);
            if (!CryptUnprotectData(ref input, IntPtr.Zero, IntPtr.Zero, IntPtr.Zero, IntPtr.Zero, 1, out output))
                throw new CryptographicException("تعذر فتح مفتاح المالك لحساب Windows الحالي. استخدم حساب المالك الذي يفتح أداة التفعيل الأصلية.");
            if (output.Length is < 1 or > 65536) throw new InvalidDataException("تعذر قراءة مفتاح المالك المحمي.");
            var result = new byte[output.Length]; Marshal.Copy(output.Data, result, 0, result.Length); return result;
        }
        finally
        {
            Marshal.Copy(new byte[value.Length], 0, input.Data, value.Length); Marshal.FreeHGlobal(input.Data);
            if (output.Data != IntPtr.Zero)
            {
                if (output.Length is > 0 and <= 65536) Marshal.Copy(new byte[output.Length], 0, output.Data, output.Length);
                LocalFree(output.Data);
            }
        }
    }
}
