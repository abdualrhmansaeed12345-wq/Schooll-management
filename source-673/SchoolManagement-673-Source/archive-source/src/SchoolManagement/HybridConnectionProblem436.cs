using System;
using System.IO;
using System.Net.Http;
using System.Net.Sockets;
using System.Security.Authentication;

namespace SchoolManagement.Mobile;

// Public diagnostic codes only. Do not include passwords, tokens, or request bodies.
internal sealed class HybridConnectionProblem436 : InvalidOperationException
{
    internal string Code { get; }
    internal HybridConnectionProblem436(string code, string message, Exception? inner = null) : base(message, inner) { Code = code; }
    private static bool IsTrustFailure(Exception error) => error is AuthenticationException ||
        error.InnerException != null && IsTrustFailure(error.InnerException);
    internal static HybridConnectionProblem436 Describe(Exception error)
    {
        if (error is HybridConnectionProblem436 known) return known;
        if (IsTrustFailure(error)) return new("HYBRID_TRUST_REJECTED", "شهادة الخادم أو هويته لا تطابق المدرسة المقترنة. لم تُرسل كلمة المرور؛ راجع ملف الاتصال مع الإدارة ولا تعطّل التحقق من الشهادة.");
        if (error is HttpRequestException or SocketException or OperationCanceledException || error is IOException && error is not InvalidDataException)
            return new("HYBRID_LOCAL_UNAVAILABLE", "تعذر الوصول إلى خدمة المدرسة المقترنة. داخل المدرسة اتصل بشبكة الكمبيوتر وأبق الشبكة والخادم يعملان؛ لا يلزم إنترنت. خارجها يلزم اتصال بعيد مجهز وقابل للوصول.");
        if (error is InvalidDataException) return new("HYBRID_PROFILE_INVALID", error.Message);
        return new("HYBRID_SETUP_REQUIRED", error is InvalidOperationException ? error.Message : "لم يكتمل فحص خدمة المدرسة. احتُفظ بالبيانات وإعدادات الربط دون تغيير.");
    }
}
