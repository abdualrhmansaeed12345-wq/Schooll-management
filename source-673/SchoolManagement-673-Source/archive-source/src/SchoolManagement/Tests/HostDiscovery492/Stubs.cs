namespace SchoolManagement.Mobile
{
    internal static class SchoolStorage
    {
        internal static string AppDataDirectory { get; } = Path.Combine(Path.GetTempPath(), "School492-" + Guid.NewGuid().ToString("N"));
    }
    // No test can read an installation, DPAPI key or live database through this fixture.
    internal static partial class SchoolInstallationProof476
    {
        internal static void AssertRuntimeSchool(string root, string school) => throw new InvalidOperationException("Live installation access is forbidden in this isolated fixture.");
        internal static string HostRouteOwnerFingerprint492(string root, string school) => throw new InvalidOperationException("No real host key in fixture.");
        internal static string CreateHostRoute492(string root, string school, string profile, long revision) => throw new InvalidOperationException("No real host grant in fixture.");
    }
}
namespace SchoolSetup
{
    internal static class Provisioning449
    {
        internal sealed record LocalReadiness(bool Registered, bool AccountLoginReady);
        internal static Task<LocalReadiness> CheckLocalReady488(string root, string school, CancellationToken ct) =>
            throw new InvalidOperationException("No production readiness request in fixture.");
    }
}
