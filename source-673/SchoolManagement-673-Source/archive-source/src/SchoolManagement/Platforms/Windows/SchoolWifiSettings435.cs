#if WINDOWS
using System;
using System.IO;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;
using System.Threading.Tasks;
using Windows.Security.Cryptography;
using Windows.Security.Cryptography.DataProtection;

namespace SchoolManagement.Mobile;

// Device-local Wi-Fi credentials. Never stored in the school DB, public profile,
// JavaScript storage, synchronization packets, or logs. Protected for this Windows user.
internal sealed record SchoolWifiSettings435(string SchoolId, string Ssid, string Password);
internal static class SchoolWifiSettingsStore435
{
    private static string FileName(string school)
    {
        if (!Regex.IsMatch(school, "^SCH-[A-Z2-9]{6,24}$"))
            throw new InvalidOperationException("رمز المدرسة غير صالح لحفظ إعدادات الشبكة.");
        var name = Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(school))).ToLowerInvariant();
        return Path.Combine(SchoolStorage.AppDataDirectory, "Hybrid435", "wifi-" + name + ".private");
    }
    internal static void Validate(SchoolWifiSettings435 value)
    {
        _ = FileName(value.SchoolId);
        if (string.IsNullOrWhiteSpace(value.Ssid) || Encoding.UTF8.GetByteCount(value.Ssid) > 32 ||
            System.Linq.Enumerable.Any(value.Ssid, char.IsControl))
            throw new InvalidOperationException("اسم الشبكة مطلوب، بحد أقصى 32 بايت UTF-8.");
        if (value.Password.Length is < 8 or > 63 || System.Linq.Enumerable.Any(value.Password, c => c < 33 || c > 126))
            throw new InvalidOperationException("كلمة شبكة Wi-Fi من 8 إلى 63 محرفًا إنجليزيًا دون فراغات؛ Windows لا يقبل 6 خانات لشبكة WPA2.");
    }
    internal static async Task<SchoolWifiSettings435?> ReadAsync(string school)
    {
        var file = FileName(school);
        if (!File.Exists(file)) return null;
        if (new FileInfo(file).Length is < 1 or > 65536)
            throw new InvalidOperationException("ملف إعداد الشبكة غير صالح؛ لم تُحذف الإعدادات المحفوظة.");
        try
        {
            var encrypted = await File.ReadAllBytesAsync(file);
            var clear = await new DataProtectionProvider().UnprotectAsync(CryptographicBuffer.CreateFromByteArray(encrypted));
            var value = JsonSerializer.Deserialize<SchoolWifiSettings435>(CryptographicBuffer.ConvertBinaryToString(BinaryStringEncoding.Utf8, clear));
            if (value is null || value.SchoolId != school) throw new InvalidDataException();
            Validate(value);
            return value;
        }
        catch (Exception e) when (e is not OutOfMemoryException)
        {
            throw new InvalidOperationException("تعذر قراءة كلمة الشبكة المحفوظة لهذا مستخدم Windows. احتفظ بالملف وراجع إعدادات الشبكة؛ لم تتغير بيانات المدرسة.");
        }
    }
    internal static async Task SaveAsync(SchoolWifiSettings435 value)
    {
        Validate(value);
        var file = FileName(value.SchoolId);
        Directory.CreateDirectory(Path.GetDirectoryName(file)!);
        var provider = new DataProtectionProvider("LOCAL=user");
        var input = CryptographicBuffer.ConvertStringToBinary(JsonSerializer.Serialize(value), BinaryStringEncoding.Utf8);
        var protectedBuffer = await provider.ProtectAsync(input);
        CryptographicBuffer.CopyToByteArray(protectedBuffer, out var encrypted);
        var temporary = file + "." + Guid.NewGuid().ToString("N") + ".tmp";
        try
        {
            using (var stream = new FileStream(temporary, FileMode.CreateNew, FileAccess.Write, FileShare.None, 4096, FileOptions.WriteThrough))
            { stream.Write(encrypted); stream.Flush(true); }
            var roundtrip = await new DataProtectionProvider().UnprotectAsync(CryptographicBuffer.CreateFromByteArray(await File.ReadAllBytesAsync(temporary)));
            var actual = JsonSerializer.Deserialize<SchoolWifiSettings435>(CryptographicBuffer.ConvertBinaryToString(BinaryStringEncoding.Utf8, roundtrip));
            if (actual != value) throw new IOException("لم يتأكد حفظ إعدادات الشبكة المشفرة.");
            File.Move(temporary, file, true);
        }
        finally { if (File.Exists(temporary)) File.Delete(temporary); }
    }
}
#endif
