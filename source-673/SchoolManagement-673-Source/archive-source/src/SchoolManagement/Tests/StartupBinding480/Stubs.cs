namespace Microsoft.Maui.Storage
{
    internal static class SecureStorage { internal static SecureStorageTest Default { get; } = new(); }
    internal sealed class SecureStorageTest { internal Task<string?> GetAsync(string key) => throw new InvalidOperationException("Actual credentials are forbidden in this synthetic harness."); }
}
namespace SchoolManagement.Mobile
{
    internal static class SchoolStorage { internal static string AppDataDirectory => throw new InvalidOperationException("Actual school data is forbidden in this synthetic harness."); }
    internal sealed class SchoolHostOwnershipException476(string message) : Exception(message) { }
    internal static class SchoolInstallationProof476
    {
        internal static string ReadOwnedSchool(string path) => throw new InvalidOperationException("Actual host identity is forbidden in this synthetic harness.");
        internal static string? FindManagedRoot(string path) => throw new InvalidOperationException("Actual host identity is forbidden in this synthetic harness.");
    }
}
