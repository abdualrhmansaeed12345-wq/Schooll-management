using System;
using System.Collections.Generic;
using System.IO;
using System.IO.Compression;
namespace SchoolSetup;

// Required by the installed wizard/service dispatch graph. Keep this separate from
// integrity validation: an intact older release can lack helpers and must remain repairable.
internal static class SetupRuntimeToolRequirements493
{
    internal static IReadOnlyList<string> Files { get; } = Array.AsReadOnly(new[]
    {
        "Deployment/Hybrid435/Initialize-LocalSchool435.ps1",
        "Tools/SchoolSetup/Runtime.ps1",
        "Tools/SchoolSetup/phone-test.cjs",
        "Tools/SchoolSetup/vpn-route450.cjs",
        "Tools/SchoolSetup/public-route469.cjs",
        "Tools/SchoolSetup/public-dns469.cjs",
        "Tools/SchoolSetup/funnel469.cjs",
        "Tools/SourceDelivery435/ProjectPaths435.ps1",
        "Tools/SourceDelivery435/LocalHostRuntime435.ps1",
        "Tools/SourceDelivery435/Allow-LocalSchoolPhones435.ps1",
        "Tools/SourceDelivery435/SchoolBootstrap459.ps1",
        "Tools/SourceDelivery435/Configure-SchoolVpn459.ps1",
        "Tools/SourceDelivery435/Configure-SchoolFunnel469.ps1",
        "Tools/SourceDelivery435/TailscaleClient460.ps1",
        "Tools/SourceDelivery435/verify-local-connection435.cjs",
    });

    internal static void ValidateDirectory(string root)
    {
        foreach (var relative in Files)
        {
            var file = Path.Combine(root, relative.Replace('/', Path.DirectorySeparatorChar));
            if (!File.Exists(file) || new FileInfo(file).Length == 0)
                throw new IOException("SETUP_RUNTIME_HELPER_MISSING: " + relative);
        }
    }

    internal static void ValidateArchive(ZipArchive archive)
    {
        foreach (var relative in Files)
        {
            var entry = archive.GetEntry(relative);
            if (entry == null || entry.Length == 0)
                throw new IOException("SETUP_RUNTIME_HELPER_MISSING_IN_PACKAGE: " + relative);
        }
    }
}
