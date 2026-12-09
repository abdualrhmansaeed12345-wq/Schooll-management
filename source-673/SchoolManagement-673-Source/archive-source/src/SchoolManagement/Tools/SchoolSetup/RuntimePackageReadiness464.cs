using System;
using System.IO;
using System.IO.Compression;
using System.Linq;
namespace SchoolSetup;
internal static partial class Package
{
    internal const string BackendRuntimePrefix464 = "artifacts/Build435/Runtime/Backend/";
    private const string MigrationPrefix = "ServerV2/SchoolManagement.SyncApi/Sql/";
    private static readonly string[] RequiredMigrations =
    {
        "001_init.sql",
        "002_school_accounts.sql",
        "003_record_storage.sql",
        "004_export_budget.sql",
        "005_native_ack.sql",
        "006_native_registration.sql",
        "007_online_proofs.sql",
    };
    private static readonly string[] RequiredInstallFiles464 =
    {
        "SchoolSetup.exe", "Client/SchoolManagement.Mobile.exe", "Client/resources.pri",
        "Dependencies/Node/node.exe", "Dependencies/PostgreSQL/bin/initdb.exe",
        "Dependencies/PostgreSQL/bin/postgres.exe", "Dependencies/PostgreSQL/bin/pg_ctl.exe",
        "Dependencies/PostgreSQL/bin/psql.exe", "Dependencies/PostgreSQL/bin/createdb.exe",
        "Dependencies/PostgreSQL/bin/pg_isready.exe",
        $"Dependencies/VCRuntime/vc_redist.{BackendRuntimeRequirements464.WindowsArchitecture}.exe",
        $"Dependencies/WebView2/MicrosoftEdgeWebView2RuntimeInstaller{BackendRuntimeRequirements464.WindowsArchitecture.ToUpperInvariant()}.exe",
        BackendRuntimeRequirements464.WindowsArchitecture == "x86" ? "Tools/SchoolSetup/Vpn/tailscale-setup-x86.msi" : "Tools/SchoolSetup/Vpn/tailscale-setup-amd64.msi",
        $"DistributionTools/school-bridge-windows-{BackendRuntimeRequirements464.WindowsArchitecture}.exe"
    };
    internal static void VerifyRuntimeFiles(string root, bool requireSetupTools = true)
    {
        foreach (var file in RequiredInstallFiles464)
        {
            var p = SafePath(root, file);
            if (!File.Exists(p) || new FileInfo(p).Length == 0) throw new IOException("ملف تشغيل مفقود أو فارغ: " + file);
        }
        if (requireSetupTools) SetupRuntimeToolRequirements493.ValidateDirectory(root);
        BackendRuntimeRequirements464.ValidateDirectory(SafePath(root, BackendRuntimePrefix464.TrimEnd('/')));
        BackendRuntimeRequirements464.ValidateSelfContainedDirectory(SafePath(root, "Client"),
            "SchoolManagement.Mobile", new[] { "Microsoft.NETCore.App" });
        if (RequiredMigrations.Any(name => !File.Exists(SafePath(root, MigrationPrefix + name))))
            throw new IOException("ملفات تهيئة قاعدة البيانات الأصلية ناقصة.");
    }
    internal static void VerifyCompletePackage(string root)
    {
        Verify(root); // Integrity remains independently usable for an incomplete legacy target/rollback.
        VerifyRuntimeFiles(root);
    }
    internal static void VerifyIncomingRuntimeArchive(ZipArchive archive)
    {
        foreach (var file in RequiredInstallFiles464)
        {
            var entry = archive.GetEntry(file);
            if (entry == null || entry.Length == 0) throw new IOException("ملف تشغيل مفقود أو فارغ من الحزمة الجديدة: " + file);
        }
        SetupRuntimeToolRequirements493.ValidateArchive(archive);
        BackendRuntimeRequirements464.ValidateArchive(archive, BackendRuntimePrefix464);
        BackendRuntimeRequirements464.ValidateSelfContainedArchive(archive, "Client/",
            "SchoolManagement.Mobile", new[] { "Microsoft.NETCore.App" });
        if (RequiredMigrations.Any(name => archive.GetEntry(MigrationPrefix + name) is not { Length: > 0 }))
            throw new IOException("ملفات تهيئة قاعدة البيانات الأصلية ناقصة من الحزمة الجديدة.");
    }
    internal static void VerifyExistingRuntimeForClientOnly(string root)
    {
        // Setup is always selected by the updater, including Client scope. Missing old
        // helpers are repaired from the already-validated incoming Setup component.
        try { VerifyRuntimeFiles(root, requireSetupTools: false); }
        catch (IOException error)
        { throw new IOException("خدمة المزامنة الحالية غير مكتملة. اختر تحديث البرنامج والمزامنة معًا لإصلاح ملفات التشغيل؛ لم تتغير المدرسة.", error); }
    }
    // Production entry points use this facade. UpdateApplication remains the transaction-mechanics seam
    // for isolated unit payloads; it is not package-runtime acceptance.
    internal static void UpdateReadyApplication(string root, UpdateScope scope, Action<string>? progress = null)
        => UpdateApplication(root, scope, progress, requireCompleteRuntime: true);
}
