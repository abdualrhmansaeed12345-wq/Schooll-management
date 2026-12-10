using System.Security.Cryptography;
using System.Text.Json;
using System.Diagnostics;
using SchoolManagement.Mobile;

if (args.Length==2 && args[0]=="--prepare-android-720") { LargeWorkspace720.Run(args[1]); return; }
if (args.Length==1 && args[0]=="--large-720") { LargeWorkspace720.Run(); return; }
const long limit = 512L * 1024 * 1024;
const string school = "SCH-QASIXYRS";
if (args.Length == 3 && args[0] == "--ui-commit")
{
    string workspace = UiSaveSession.Workspace(args[1], school);
    Console.WriteLine(await UiSaveSession.Commit(workspace, school, args[2], limit));
    return;
}
if (args.Length == 3 && args[0] == "--ui-reopen")
{
    string workspace = UiSaveSession.Workspace(args[1], school);
    if (Directory.Exists(args[2])) throw new IOException("Choose a new readback directory.");
    Directory.CreateDirectory(args[2]);
    await UiSaveSession.WriteStartup(workspace, school, args[2], limit);
    return;
}
bool keepUiStore = args.Length == 4 && args[3] == "--keep-ui-store";
if (args.Length != 3 && !keepUiStore) throw new ArgumentException("Usage: Native synthetic-database.json|School-Six-Year.smedb private-credentials.json new-output-directory");
var admin = JsonSerializer.Deserialize<RecoveryCredentials576.Input>(await File.ReadAllTextAsync(args[1]))
    ?? throw new InvalidDataException("Missing test credentials.");
string output = Path.GetFullPath(args[2]);
if (Directory.Exists(output)) throw new IOException("Choose a new output directory.");
Directory.CreateDirectory(output);
string work = keepUiStore
    ? Directory.CreateDirectory(Path.Combine(output, "working-" + Guid.NewGuid().ToString("N"))).FullName
    : Directory.CreateTempSubdirectory("School-Six-Year-").FullName;
void Stage(string label) => Console.Error.WriteLine(label + " | peak MiB " + Process.GetCurrentProcess().PeakWorkingSet64/(1024*1024));
void Export(string file)
{
    var bytes = File.ReadAllBytes(args[0]);
    using (var doc = JsonDocument.Parse(bytes))
        if (RecoveryCredentials576.Assert(doc.RootElement, admin).SchoolId != school) throw new InvalidDataException("Synthetic school only.");
    var original = Directory.CreateDirectory(Path.Combine(work, "original"));
    var database = SchoolSqliteWorkspaceStore.DatabasePath(original.FullName, WorkspacePolicy.OfficialFile);
    SchoolSqliteWorkspaceStore.Save(database, bytes, school, false, "six-year-export");
    Stage("original committed");
    var snapshot = SchoolSqliteWorkspaceStore.ReadCommittedBackup403(database, school, limit);
    var portable = PortableProofBackup406.PrepareAsync(snapshot.Bytes,limit,
        key => throw new InvalidDataException("Missing external proof.")).GetAwaiter().GetResult();
    VerifiedDocumentWrite461.WriteAtomicAsync(file, BackupCodec.Encode(portable)).GetAwaiter().GetResult();
    Stage("native export");
}
try
{
    var backup = Path.Combine(output, "School-Six-Year.smedb");
    bool suppliedArchive = string.Equals(Path.GetExtension(args[0]), ".smedb", StringComparison.OrdinalIgnoreCase);
    if (suppliedArchive) File.Copy(args[0], backup);
    else Export(backup);
    GC.Collect();
    using (var input = File.OpenRead(backup))
        if ((await RecoveryCredentials576.AssertArchive676Async(input, limit, admin)).SchoolId != school) throw new InvalidDataException();
    Stage("archive credentials");
    var space = LegacyRecovery387.RestoreSeparate(backup, Path.Combine(work, "clean"), limit, false, credentials576: admin);
    Stage("restored and compared to archive");
    string original = SchoolSqliteWorkspaceStore.DatabasePath(Path.Combine(work,"original"),WorkspacePolicy.OfficialFile);
    string restored = SchoolSqliteWorkspaceStore.DatabasePath(space.Path,WorkspacePolicy.OfficialFile);
    byte[] CanonicalHash(string path) => SHA256.HashData(SchoolSqliteWorkspaceStore.TryRead(path,limit) ?? throw new InvalidDataException());
    byte[] OriginalHash()
    {
        if (!suppliedArchive) return CanonicalHash(original);
        using var archiveInput = File.OpenRead(backup);
        var bytes = BackupCodec.DecodeStream411(archiveInput, limit);
        try { return SHA256.HashData(bytes); }
        finally { CryptographicOperations.ZeroMemory(bytes); }
    }
    if (!OriginalHash().SequenceEqual(CanonicalHash(restored))) throw new InvalidDataException("Different restored school.");
    if (LegacyRecovery387.PrepareForReconnect574(space.Path, limit) != school) throw new InvalidDataException("Invalid recovery receipt.");
    var receipt = LegacyRecovery387.ReconnectSchool574(space.Path);
    if (receipt != school) throw new InvalidDataException("The reopened recovery receipt is invalid.");

    Stage("prepared for sign-in");
    await UiSaveSession.WriteStartup(space.Path, school, output, limit);
    if (keepUiStore)
    {
        var scope = Directory.CreateDirectory(Path.Combine(output,"qa-native-store"));
        Directory.Move(space.Path, Path.Combine(scope.FullName, Path.GetFileName(space.Path)));
    }
    using var archive = File.OpenRead(backup);
    Console.WriteLine(JsonSerializer.Serialize(new { school, bytes=archive.Length,sha256=Convert.ToHexStringLower(SHA256.HashData(archive)),
        sqliteCommitted=true,credentialCheck=true,cleanRestoreMatchesSource=true,startupRead=true }));
}
finally { Directory.Delete(work,true); }
