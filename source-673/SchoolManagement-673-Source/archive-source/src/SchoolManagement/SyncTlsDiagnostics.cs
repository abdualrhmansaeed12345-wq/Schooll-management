using System;
using System.Net.Http;
using System.Net.Security;
using System.Security.Cryptography.X509Certificates;
namespace SchoolManagement.Mobile;
// Diagnostic callback retains the platform trust decision. It never accepts a TLS error.
internal sealed class SyncTlsDiagnostics
{
    public SslPolicyErrors Errors { get; private set; } = SslPolicyErrors.None;
    public string RequestedHost { get; private set; } = "";
    public string CertificateHost { get; private set; } = "";
    public bool Validate(HttpRequestMessage request, X509Certificate2? certificate, X509Chain? chain, SslPolicyErrors errors)
    {
        Errors = errors; RequestedHost = request.RequestUri?.IdnHost ?? "";
        if (certificate != null) CertificateHost = certificate.GetNameInfo(X509NameType.DnsName, false);
        return errors == SslPolicyErrors.None;
    }
    public string Describe()
    {
        if ((Errors & SslPolicyErrors.RemoteCertificateNameMismatch) != 0)
            return "اسم شهادة HTTPS لا يطابق رابط المدرسة (" + RequestedHost + "). الشهادة المقدمة باسم: " + CertificateHost + ". اطلب من الاستضافة تثبيت شهادة للاسم الصحيح وربطها بهذا الموقع. لم تُرسل بيانات الدخول أو المدرسة.";
        if ((Errors & SslPolicyErrors.RemoteCertificateChainErrors) != 0)
            return "سلسلة شهادة HTTPS غير موثوقة أو منتهية. راجع تاريخ الجهاز، وصلاحية الشهادة وشهاداتها الوسيطة لدى الاستضافة. لم تُرسل بيانات الدخول أو المدرسة.";
        return "تعذر التحقق من شهادة HTTPS لخدمة المدرسة. صحح شهادة الاستضافة أو استخدم رابط HTTPS صالحاً. لا يكفي تغيير اسم الملف أو إضافة https إلى الرابط.";
    }
}
