using System.Net;
using System.Net.Mail;
using System.Text;

namespace SchoolManagement.SyncApi.Infrastructure;

// Optional server-side Gmail transport. No public endpoint; only call after
// authorization / verified-address resolution and durable rate-limit checks.
internal static class RecoveryMail621
{
    internal static async Task SendAsync(string authorizedRecipient, string code, CancellationToken ct)
    {
        if (code is not { Length: 6 } || !code.All(c => c is >= '0' and <= '9'))
            throw new ArgumentException("Invalid recovery code.", nameof(code));
        await SendMessageAsync(authorizedRecipient,"رمز التحقق — نظام إدارة المدارس","رمز التحقق الخاص بك: " + code + "\nصالح لمدة خمس دقائق من وقت إصداره، ولا تشاركه مع أي شخص.\nإذا لم تطلب هذا الرمز فتجاهل الرسالة.",ct);
    }

    internal static Task NotifySchoolResetAsync(string email,CancellationToken ct) =>
        SendMessageAsync(email,"تم تغيير رمز أمان المدرسة","تمت إعادة تعيين رمز الأمان. إذا لم تطلب التغيير فتواصل مع إدارة المدرسة فورًا.",ct);

    private static async Task SendMessageAsync(string authorizedRecipient,string subject,string body,CancellationToken ct)
    {
        var sender = SecretConfiguration.Read("SCHOOL_RECOVERY_GMAIL_USER");
        var password = SecretConfiguration.Read("SCHOOL_RECOVERY_GMAIL_APP_PASSWORD");
        if (string.IsNullOrWhiteSpace(sender) || string.IsNullOrWhiteSpace(password))
            throw new InvalidOperationException("Recovery mail is not configured.");
        var from = Address(sender);
        var to = Address(authorizedRecipient);
        using var message = new MailMessage(from, to)
        {
            Subject = subject,
            SubjectEncoding = Encoding.UTF8,
            BodyEncoding = Encoding.UTF8,
            IsBodyHtml = false,
            Body = body
        };
        using var smtp = new SmtpClient("smtp.gmail.com", 587)
        {
            DeliveryMethod = SmtpDeliveryMethod.Network,
            EnableSsl = true,
            UseDefaultCredentials = false,
            Credentials = new NetworkCredential(from.Address, password.Replace(" ", ""))
        };
        using var timeout = CancellationTokenSource.CreateLinkedTokenSource(ct);
        timeout.CancelAfter(TimeSpan.FromSeconds(20));
        await smtp.SendMailAsync(message, timeout.Token);
    }

    private static MailAddress Address(string value)
    {
        if (string.IsNullOrWhiteSpace(value) || value.Length > 254 || value.Any(char.IsControl)
            || !MailAddress.TryCreate(value.Trim(), out var address)
            || !string.Equals(address.Address, value.Trim(), StringComparison.OrdinalIgnoreCase))
            throw new ArgumentException("Invalid email address.");
        return address;
    }
}
