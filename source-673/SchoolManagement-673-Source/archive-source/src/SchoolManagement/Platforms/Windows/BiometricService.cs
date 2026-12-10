using System.Threading.Tasks;
namespace SchoolManagement.Mobile;
internal static class BiometricService
{
    internal readonly record struct Result(bool Success, string Message);
    public static bool IsAvailable() => false;
    public static Task<Result> AuthenticateAsync() => Task.FromResult(new Result(false, "استخدم كلمة المرور على الكمبيوتر."));
}
