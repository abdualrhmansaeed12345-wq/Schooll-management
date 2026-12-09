namespace Microsoft.Maui.Storage
{
    internal static class SecureStorage { internal static SecureStorageTest Default { get; } = new(); }
    internal sealed class SecureStorageTest
    {
        internal Task<string?> GetAsync(string key) => throw new InvalidOperationException("Actual credentials are forbidden in this synthetic harness.");
        internal Task SetAsync(string key, string value) => throw new InvalidOperationException("Actual credentials are forbidden in this synthetic harness.");
    }
}
namespace SchoolManagement.Mobile
{
    internal static class SchoolStorage
    {
        private static string? fixture;
        internal static void ConfigureFixture481(string home) => fixture = Path.GetFullPath(home);
        internal static string BaseDataDirectory => fixture ?? throw new InvalidOperationException("Actual school data is forbidden in this synthetic harness.");
        internal static string AppDataDirectory => Path.Combine(BaseDataDirectory, "installation", "Client", "SchoolData");
    }
}
