using System.IO.Compression;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using SchoolSetup;
namespace InstallerQa494;
internal static class RollbackProgram
{
    private const string Injected = "QA494_INTENTIONAL_HEALTH_FAILURE_AFTER_ALL_FILES_WRITTEN";
    private static readonly string[] RequiredHelpers = ["Tools/SchoolSetup/vpn-route450.cjs", "Tools/SchoolSetup/public-route469.cjs", "Tools/SchoolSetup/public-dns469.cjs", "Tools/SchoolSetup/funnel469.cjs", "Tools/SourceDelivery435/Configure-SchoolFunnel469.ps1"];
    internal static string Hash(string file) { using var stream = File.OpenRead(file); return Convert.ToHexString(SHA256.HashData(stream)).ToLowerInvariant(); }
    private static void Require(bool ok, string message) { if (!ok) throw new IOException("QA494: " + message); }
    private static string Text(JsonElement value, string name) => value.GetProperty(name).GetString()!;
    public static int Main(string[] args)
    {
        if (args.Length != 2) return 2;
        string? output = null;
        var result = new JsonObject { ["ok"] = false, ["actualScm"] = false, ["actualScmActions"] = false, ["requireCompleteRuntime"] = true, ["actualUpdaterSource"] = true, ["actualPayload50"] = false, ["syntheticLifecycle"] = true };
        try
        {
            var specPath = Path.GetFullPath(args[0]); var requestedOutput = Path.GetFullPath(args[1]);
            var evidenceRoot = @"D:\SchoolManagement_475_Full_Source_20261102\artifacts\Update494\InstallerQA494";
            var relativeSpec = Path.GetRelativePath(evidenceRoot, specPath);
            Require(System.Text.RegularExpressions.Regex.IsMatch(relativeSpec, @"\ARun-R[1-9][0-9]*(?:_Q[1-9][0-9]*)?\\From49-Rollback\\rollback-spec494\.json\z") &&
                requestedOutput.Equals(Path.Combine(Path.GetDirectoryName(specPath)!, "rollback-result494.json"), StringComparison.OrdinalIgnoreCase), "QA evidence location");
            output = requestedOutput;
            Require(!File.Exists(output), "do not replace existing evidence");
            using var specDocument = JsonDocument.Parse(File.ReadAllBytes(specPath)); var spec = specDocument.RootElement;
            var fixture = Path.GetFullPath(Text(spec, "fixture")); var scratch = Path.GetFullPath(Text(spec, "scratch"));
            Require(Path.GetDirectoryName(scratch)!.Equals(evidenceRoot, StringComparison.OrdinalIgnoreCase) &&
                System.Text.RegularExpressions.Regex.IsMatch(Path.GetFileName(scratch), @"\AScratch_[a-f0-9-]{36}\z") &&
                fixture.Equals(Path.Combine(scratch, "From49-Rollback"), StringComparison.OrdinalIgnoreCase), "nonce-owned isolated fixture");
            var ownershipFile = Package.SafePath(fixture, "FixtureOwnership494.json");
            Require(Hash(ownershipFile) == Text(spec, "ownershipSha256"), "fixture ownership hash");
            using var ownership = JsonDocument.Parse(File.ReadAllBytes(ownershipFile));
            Require(ownership.RootElement.GetProperty("syntheticOnly").GetBoolean() &&
                Text(ownership.RootElement, "nonce") == Text(spec, "nonce") && Text(ownership.RootElement, "fixture") == fixture, "fixture ownership fields");
            var installer = Text(spec, "installer");
            Require(Hash(installer) == Text(spec, "installerSha256"), "accepted candidate package");
            var manifestPath = Package.SafePath(fixture, "payload-manifest.json");
            Require(Hash(manifestPath) == Text(spec, "baselineManifestSha256"), "original manifest");
            var protectedFiles = spec.GetProperty("protectedBefore").EnumerateArray().Select(row => (Path: Text(row, "path"), Hash: Text(row, "sha256"))).ToArray();
            Require(protectedFiles.Length == 28, "all28 protected fixtures");
            void Protected() { foreach (var item in protectedFiles) Require(Hash(Package.SafePath(fixture, item.Path)) == item.Hash, "protected file " + item.Path); }
            Protected();
            var original = JsonSerializer.Deserialize<Dictionary<string, string>>(File.ReadAllBytes(manifestPath))!; var originalHash = Hash(manifestPath);
            var beforeTransactions = Directory.Exists(Package.SafePath(fixture, "UpdateBackups")) ? Directory.GetDirectories(Package.SafePath(fixture, "UpdateBackups")).Length : 0;
            using var payload = OpenPayload(installer); Dictionary<string,string> incoming;
            using (var archive = new ZipArchive(payload, ZipArchiveMode.Read, leaveOpen:true))
            using (var stream = archive.GetEntry("payload-manifest.json")!.Open()) incoming = JsonSerializer.Deserialize<Dictionary<string,string>>(stream)!;
            payload.Position = 0;
            Require(RequiredHelpers.All(key => original.ContainsKey(key) && incoming.ContainsKey(key)), "both release49 and release50 have the five required helper dependencies");
            Package.VerifyCompletePackage(fixture);
            foreach (var key in RequiredHelpers) Require(Hash(Package.SafePath(fixture, key)) == original[key].ToLowerInvariant(), "baseline helper bytes " + key);
            var lifecycle = new FailureLifecycle(fixture, original, incoming, Protected); var observed = false;
            try { Package.UpdateApplication(fixture, UpdateScope.All, testLifecycle: lifecycle, testPayload: payload, requireCompleteRuntime:true); }
            catch (IOException error) when (error.ToString().Contains(Injected, StringComparison.Ordinal)) { observed = true; }
            Require(observed, "intentional health failure propagated");
            Require(lifecycle.Checks == 1 && lifecycle.Stops == 2 && lifecycle.Starts == 1 && lifecycle.Restores == 1, "exact lifecycle and completed rollback");
            Require(lifecycle.SawRelease50 && lifecycle.ChangedAtFailure > 0 && lifecycle.VerifiedRollback, "real files changed before injected failure");
            Require(lifecycle.AddedAtFailure == incoming.Keys.Except(original.Keys).Count(), "all newly managed paths existed before the forced failure; zero is valid");
            Require(lifecycle.RequiredHelpersAtFailure == RequiredHelpers.Length && lifecycle.RequiredHelpersRestored == RequiredHelpers.Length, "helper closure verified before failure and after rollback");
            Package.VerifyCompletePackage(fixture); Require(Hash(manifestPath) == originalHash, "exact original manifest restored"); Protected();
            foreach (var key in incoming.Keys.Except(original.Keys)) Require(!File.Exists(Package.SafePath(fixture, key)), "new package file removed on rollback: " + key);
            Require(!File.Exists(Package.SafePath(fixture, Package.UpdateMarker)), "pending marker removed after recovery");
            var transactions = Directory.GetDirectories(Package.SafePath(fixture, "UpdateBackups"));
            Require(transactions.Length == beforeTransactions + 1, "one actual update transaction recorded");
            var transaction = transactions.OrderByDescending(Directory.GetCreationTimeUtc).First();
            Require(File.ReadAllText(Path.Combine(transaction,"result.txt")).StartsWith("ROLLED BACK:",StringComparison.Ordinal), "rollback receipt");
            result["ok"] = true; result["actualPayload50"] = true; result["fixture"] = fixture; result["installerSha256"] = Text(spec,"installerSha256");
            result["sawRelease50BeforeFailure"] = true; result["changedManagedFilesBeforeFailure"] = lifecycle.ChangedAtFailure;
            result["newManagedFilesPresentBeforeFailure"] = lifecycle.AddedAtFailure; result["newManagedFilesRemovedAfterRollback"] = incoming.Keys.Except(original.Keys).Count();
            result["requiredHelpersPresentBeforeFailure"] = lifecycle.RequiredHelpersAtFailure; result["requiredHelpersRestoredAfterRollback"] = lifecycle.RequiredHelpersRestored;
            result["protectedFilesUnchanged"] = protectedFiles.Length; result["exactManifestRestored"] = true; result["transaction"] = transaction;
            result["sourceSha256"] = new JsonObject {
                ["ApplicationUpdate.cs"] = Hash(Path.Combine(Text(spec,"root"),"Tools","SchoolSetup","ApplicationUpdate.cs")),
                ["Program.cs"] = Hash(Path.Combine(Text(spec,"root"),"Tools","SchoolSetup","Program.cs")),
                ["RuntimePackageReadiness464.cs"] = Hash(Path.Combine(Text(spec,"root"),"Tools","SchoolSetup","RuntimePackageReadiness464.cs"))
            };
            File.WriteAllText(output,result.ToJsonString(new JsonSerializerOptions{WriteIndented=true}),new UTF8Encoding(false));
            Console.WriteLine(result.ToJsonString()); return 0;
        }
        catch (Exception error)
        {
            result["error"] = error.ToString();
            if (output is not null && !File.Exists(output)) File.WriteAllText(output,result.ToJsonString(new JsonSerializerOptions{WriteIndented=true}),new UTF8Encoding(false));
            Console.Error.WriteLine(error); return 1;
        }
    }
    private static Stream OpenPayload(string installer)
    {
        var file = File.OpenRead(installer); var marker = Encoding.ASCII.GetBytes("SCHOOLSETUP_PAYLOAD_V1");
        try
        {
            file.Seek(-marker.Length, SeekOrigin.End); var read = new byte[marker.Length]; file.ReadExactly(read); Require(read.SequenceEqual(marker), "actual appended footer");
            file.Seek(-marker.Length-8,SeekOrigin.End);var lengthBytes=new byte[8];file.ReadExactly(lengthBytes);var length=BitConverter.ToInt64(lengthBytes);
            var start=file.Length-marker.Length-8-length;Require(length>0&&start>0,"bounded payload");return new PayloadStream(file,start,length);
        }
        catch { file.Dispose(); throw; }
    }
    private sealed class FailureLifecycle(string fixture, Dictionary<string,string> original, Dictionary<string,string> incoming, Action protectedCheck) : IUpdateLifecycle
    {
        public bool WasRunning => true; public string? OriginalServiceStartMode => "demand";
        internal int Checks, Stops, Starts, Restores, ChangedAtFailure, AddedAtFailure, RequiredHelpersAtFailure, RequiredHelpersRestored; internal bool SawRelease50, VerifiedRollback;
        public void Check() { Checks++; protectedCheck(); }
        public void Stop() { Stops++; }
        public void StartAndCheck()
        {
            Starts++; Package.VerifyCompletePackage(fixture); protectedCheck();
            using var release=File.OpenRead(Package.SafePath(fixture,Package.ReleaseFile));var value=Package.ReadRelease(release);
            SawRelease50=new[]{"Client","Sync","Setup"}.All(x=>value.Components[x].Number==50);
            ChangedAtFailure=original.Count(pair=>File.Exists(Package.SafePath(fixture,pair.Key))&&Hash(Package.SafePath(fixture,pair.Key))!=pair.Value.ToLowerInvariant());
            AddedAtFailure=incoming.Count(pair=>!original.ContainsKey(pair.Key)&&File.Exists(Package.SafePath(fixture,pair.Key))&&Hash(Package.SafePath(fixture,pair.Key))==pair.Value.ToLowerInvariant());
            Require(AddedAtFailure==incoming.Keys.Except(original.Keys).Count(),"all incoming-only paths really installed before failure; zero is valid");
            RequiredHelpersAtFailure=RequiredHelpers.Count(key=>File.Exists(Package.SafePath(fixture,key))&&Hash(Package.SafePath(fixture,key))==incoming[key].ToLowerInvariant());
            Require(RequiredHelpersAtFailure==RequiredHelpers.Length,"all five helper dependencies match candidate50 before failure");
            Require(SawRelease50&&ChangedAtFailure>0,"candidate actually installed before failure"); throw new IOException(Injected);
        }
        public void RestoreAndCheck()
        {
            Restores++; Package.VerifyCompletePackage(fixture); protectedCheck();
            RequiredHelpersRestored=RequiredHelpers.Count(key=>File.Exists(Package.SafePath(fixture,key))&&Hash(Package.SafePath(fixture,key))==original[key].ToLowerInvariant());
            Require(RequiredHelpersRestored==RequiredHelpers.Length,"all five helper dependencies retain original49 bytes after rollback");
            using var release=File.OpenRead(Package.SafePath(fixture,Package.ReleaseFile));var value=Package.ReadRelease(release);
            VerifiedRollback=new[]{"Client","Sync","Setup"}.All(x=>value.Components[x].Number==49); Require(VerifiedRollback,"previous version restored");
        }
    }
}
