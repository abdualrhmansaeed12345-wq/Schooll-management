using System;
using System.Globalization;
using System.IO;

namespace SchoolManagement.Mobile;

internal sealed class SchoolLicenseClockException476(string message) : InvalidOperationException(message) { }

// Stored in platform SecureStorage beside the signed grant, never in the school
// database or its sync outbox. Reading/renewing a licence cannot reset this value.
internal static class SchoolLicenseClock476
{
    internal static DateTimeOffset Effective(string? previous, DateTimeOffset now)
    {
        if (string.IsNullOrEmpty(previous)) return now;
        if (!DateTimeOffset.TryParse(previous, CultureInfo.InvariantCulture, DateTimeStyles.RoundtripKind, out var observed))
            throw new SchoolLicenseClockException476("تعذر التحقق من سجل وقت التفعيل المحمي على هذا الجهاز. احتفظ بالبيانات وراجع إدارة النظام.");
        if (now < observed.AddMinutes(-5))
            throw new SchoolLicenseClockException476("ساعة الجهاز أقدم من آخر تحقق محفوظ للتفعيل. اضبط تاريخ ووقت الجهاز الصحيحين ثم أعد المحاولة؛ لم يُمدد الترخيص ولم تتغير بيانات المدرسة.");
        return observed > now ? observed : now;
    }
}
