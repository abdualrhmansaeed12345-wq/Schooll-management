using System.Diagnostics;
using System.Reflection;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using Microsoft.Data.Sqlite;
using SchoolManagement.Mobile;

if (args.Length > 0 && args[0] == "--crash-after-commit")
{
    SchoolSqliteWorkspaceStore.Save(args[1], File.ReadAllBytes(args[2]), args[3], false, "crash-commit512");
    // Simulate termination after SQLite COMMIT and before any UI callback.
    Process.GetCurrentProcess().Kill(); return;
}
var workRoot = Path.GetFullPath(args.Length > 0 ? args[0] : Path.Combine(Path.GetTempPath(), "ServerRestore512-" + Guid.NewGuid().ToString("N")));
Directory.CreateDirectory(workRoot);
const string school = "SCH-RESTOREZZ", endpoint = "https://restore512.fixture.invalid/api/sync";
var checks = new List<object>();
void Check(bool condition, string name) { if (!condition) throw new Exception(name); checks.Add(new { name, passed = true }); Console.WriteLine("PASS " + name); }
void Reject(Action action, string name)
{
    try { action(); }
    catch (Exception e) when (e is IOException or InvalidDataException or JsonException or SqliteException or CryptographicException)
    { Check(true, name); return; }
    throw new Exception("Expected refusal: " + name);
}
byte[] Bytes(JsonNode value) => Encoding.UTF8.GetBytes(value.ToJsonString());
string Hash(byte[] bytes) => Convert.ToHexString(SHA256.HashData(bytes)).ToLowerInvariant();
SqliteConnection Open(string path) { var db = new SqliteConnection(new SqliteConnectionStringBuilder { DataSource = path, Pooling = false }.ToString()); db.Open(); return db; }
object? Scalar(string path, string sql) { using var db = Open(path); using var command = db.CreateCommand(); command.CommandText = sql; return command.ExecuteScalar(); }
void Sql(string path, string sql) { using var db = Open(path); using var command = db.CreateCommand(); command.CommandText = sql; command.ExecuteNonQuery(); }
JsonObject Document()
{
    var operations = new JsonArray(); var groups = new JsonArray();
    foreach (var state in new[] { "Pending", "Rejected" })
    {
        var id = "OP-" + state + "-512";
        var changes = new JsonArray(new JsonObject { ["path"] = new JsonArray("students", new JsonObject { ["id"] = id }, "name"),
            ["beforeExists"] = true, ["before"] = "Accepted name", ["afterExists"] = true, ["after"] = "Unaccepted " + state });
        var payload = new JsonObject { ["changes"] = changes.DeepClone() }; var text = payload.ToJsonString();
        operations.Add(new JsonObject { ["operationId"] = id, ["entityType"] = "students", ["entityId"] = id, ["action"] = "Update",
            ["payload"] = payload, ["payloadJson"] = text, ["payloadHash"] = Hash(Encoding.UTF8.GetBytes(text)), ["status"] = state,
            ["createdAt"] = "2026-11-12T00:00:00Z", ["baseRevision"] = 1, ["retryCount"] = 1,
            ["lastError"] = state == "Rejected" ? new JsonObject { ["code"] = "BUSINESS_RULE_REJECTED", ["message"] = "Synthetic only" } : null });
        groups.Add(new JsonObject { ["operationIds"] = new JsonArray(id), ["changes"] = changes, ["kind"] = "data", ["completed"] = false });
    }
    return new JsonObject {
        ["settings"] = new JsonObject { ["schoolCode"] = school, ["syncUrl"] = endpoint, ["workspaceOfficialAuthenticated"] = true, ["syncToken"] = "SYNTHETIC-PRIVATE512" },
        ["users"] = new JsonArray(new JsonObject { ["id"] = "ADMIN512", ["username"] = "manager512", ["role"] = "admin", ["active"] = true }),
        ["students"] = new JsonArray(new JsonObject { ["id"] = "LOCAL512", ["name"] = "Unaccepted local record" }),
        ["v12"] = new JsonObject { ["tenant"] = new JsonObject { ["schoolId"] = school, ["endpoint"] = endpoint, ["revision"] = 1, ["registered"] = true } },
        ["_localSyncAck317"] = new JsonObject { ["version"] = 1, ["schoolId"] = school, ["endpoint"] = endpoint, ["deviceId"] = "SYNTHETIC-INSTALL512", ["userId"] = "ADMIN512", ["operations"] = operations, ["groups"] = groups },
        ["_localDeviceCommands326"] = new JsonObject { ["old"] = new JsonObject { ["operationId"] = "DEVICE512", ["status"] = "Pending" } }
    };
}
(string Folder, string Path, JsonObject Before, ApprovedSnapshotBackup489.Receipt Receipt, byte[] Captured, string Key) Fixture(string name, string targetEndpoint = endpoint)
{
    var folder = Path.Combine(workRoot, name); Directory.CreateDirectory(folder); var work = Path.Combine(folder, "work"); Directory.CreateDirectory(work);
    var path = SchoolSqliteWorkspaceStore.DatabasePath(folder, WorkspacePolicy.OfficialFile); var before = Document();
    before["settings"]!["syncUrl"] = targetEndpoint; before["v12"]!["tenant"]!["endpoint"] = targetEndpoint; before["_localSyncAck317"]!["endpoint"] = targetEndpoint;
    SchoolSqliteWorkspaceStore.Save(path, Bytes(before), school, false, "before512");
    var raw = SchoolSqliteWorkspaceStore.ReadCommittedBackup403(path, school, 64L * 1024 * 1024);
    var captured = SchoolSqliteWorkspaceStore.CaptureRestoreOutbox512(path, school, targetEndpoint, 64L * 1024 * 1024);
    var key = Convert.ToBase64String(RandomNumberGenerator.GetBytes(48));
    var receipt = ApprovedSnapshotBackup489.Create(folder, work, key, raw.Bytes, school, "ADMIN512", targetEndpoint, 3, nativeOutbox512: captured);
    return (folder, path, before, receipt, captured, key);
}
JsonObject Candidate(JsonObject before, ApprovedSnapshotBackup489.Receipt receipt)
{
    var value = before.DeepClone().AsObject(); value["students"] = new JsonArray(new JsonObject { ["id"] = "SERVER512", ["name"] = "Last accepted server record" });
    value["v12"]!["tenant"]!["revision"] = 3;
    value["_localSyncAck317"]!["operations"] = new JsonArray(); value["_localSyncAck317"]!["groups"] = new JsonArray();
    value["_localDeviceCommands326"] = new JsonObject();
    var remote = value.DeepClone().AsObject(); remote.Remove("_localSyncAck317"); remote.Remove("_localDeviceCommands326");
    value["_localSync302"] = new JsonObject { ["schoolId"] = school, ["endpoint"] = receipt.Endpoint512, ["revision"] = 3,
        ["signature"] = "Synthetic fixture signature", ["baseDatabase"] = remote, ["changes"] = new JsonArray() };
    value["_localSyncV2"] = new JsonObject { ["authoritativeRestore512"] = new JsonObject { ["version"] = 512, ["restoreId"] = receipt.BackupId,
        ["backupId"] = receipt.BackupId, ["schoolId"] = school, ["endpoint"] = receipt.Endpoint512, ["userId"] = "ADMIN512", ["revision"] = 3,
        ["backupSha256"] = receipt.Sha256, ["workspaceSha512"] = receipt.WorkspaceSha512, ["outboxSha512"] = receipt.OutboxSha512,
        ["nativeOperations512"] = receipt.NativeOperations512, ["applied"] = true } };
    return value;
}
JsonObject Rollback(JsonObject before, ApprovedSnapshotBackup489.Receipt receipt)
{
    var value = before.DeepClone().AsObject();
    value["_localSyncV2"] = new JsonObject { ["rollbackRestore512"] = new JsonObject {
        ["version"] = 512, ["restoreId"] = receipt.BackupId, ["backupId"] = receipt.BackupId,
        ["schoolId"] = school, ["endpoint"] = receipt.Endpoint512, ["userId"] = "ADMIN512", ["revision"] = 3,
        ["workspaceSha512"] = receipt.WorkspaceSha512, ["backupSha256"] = receipt.Sha256 } };
    return value;
}
// A local-data-preserving cursor rebase must quarantine the originals
// without substituting any local student or financial record.
var rebase570=Fixture("rebase570");
var retained570=Candidate(rebase570.Before,rebase570.Receipt);
retained570["students"]=rebase570.Before["students"]!.DeepClone();
retained570["_localDeviceCommands326"]=rebase570.Before["_localDeviceCommands326"]!.DeepClone();
retained570["_localSyncV2"]!["authoritativeRestore512"]!["preserveLocal570"]=true;
retained570["_localSync302"]!["changes"]=new JsonArray(new JsonObject{
    ["path"]=new JsonArray("students",new JsonObject{["id"]="LOCAL512"}),
    ["beforeExists"]=false,["before"]=null,["afterExists"]=true,["after"]=retained570["students"]![0]!.DeepClone()});
var malicious570=retained570.DeepClone();malicious570["students"]![0]!["name"]="changed without consent";
Reject(()=>SchoolSqliteWorkspaceStore.Save(rebase570.Path,Bytes(malicious570),school,false,"rebase-tamper570"),"Rebase cannot overwrite any original business record");
SchoolSqliteWorkspaceStore.Save(rebase570.Path,Bytes(retained570),school,false,"rebase570");
Check(JsonNode.DeepEquals(JsonNode.Parse(SchoolSqliteWorkspaceStore.TryRead(rebase570.Path)!),retained570),"Actual SQLite rebase retains every local business field and installs correct cursor with pending differences");
Check(((byte[])Scalar(rebase570.Path,"SELECT outbox_json FROM workspace_restore_quarantine512")!).AsSpan().SequenceEqual(rebase570.Captured),"Rebase preserves exact original SQL outbox and statuses");
var success = Fixture("success"); var candidate = Candidate(success.Before, success.Receipt);
Check(success.Receipt.Files == 2 && success.Receipt.NativeOperations512 == 2, "Encrypted backup includes the whole workspace and exact native outbox");
var unpacked = RecoveryArchive387.RestoreSeparate(Path.Combine(success.Folder, "RecoveryBackups387", success.Receipt.BackupId + ".smrec"), Path.Combine(success.Folder, "inspection"), success.Key);
Check(File.ReadAllBytes(Path.Combine(unpacked.Path, "SyncOutbox512.json")).AsSpan().SequenceEqual(success.Captured), "Decrypted outbox bytes match their captured SHA exactly");
SchoolSqliteWorkspaceStore.Save(success.Path, Bytes(candidate), school, false, "restore512");
Check(JsonNode.DeepEquals(JsonNode.Parse(SchoolSqliteWorkspaceStore.TryRead(success.Path)!), candidate), "Reopened SQLite contains the complete accepted state and empty active queue");
Check(Convert.ToInt64(Scalar(success.Path, "SELECT count(*) FROM workspace_restore_quarantine512")) == 1, "Quarantine and new workspace commit together");
Check(((byte[])Scalar(success.Path, "SELECT outbox_json FROM workspace_restore_quarantine512")!).AsSpan().SequenceEqual(success.Captured), "Durable quarantine preserves every original SQLite receipt field and payload byte");
Check(Convert.ToInt64(Scalar(success.Path, "SELECT count(*) FROM SyncAckOutbox317 WHERE status IN ('Pending','Rejected')")) == 2, "Original SQL statuses remain Pending/Rejected without invented ACKs");
SchoolSqliteWorkspaceStore.Save(success.Path, Bytes(candidate), school, false, "same-write512");
Check(Convert.ToInt64(Scalar(success.Path, "SELECT count(*) FROM workspace_restore_quarantine512")) == 1 && Convert.ToInt64(Scalar(success.Path, "SELECT count(*) FROM SyncAckOutbox317")) == 2, "Retry creates neither duplicate quarantine nor duplicate original operation");

var hybrid = new HybridProfile435 { Version = 1, Mode = "local-relay", SchoolId = school,
    AuthorityId = "LAN435-" + new string('a', 32), CertificateSha256 = new string('c', 64),
    LocalEndpoint = "https://192.168.50.12:7443/api/sync", PrivateEndpoint = "https://100.100.50.12:7443/api/sync" }.Validate();
foreach (var address in new[] { hybrid.LocalEndpoint, hybrid.PrivateEndpoint! })
{
    Check(SyncEndpointPolicy.Parse(address).Scheme == "https", "Existing endpoint policy accepts the exact approved local/VPN address " + address);
    var f = Fixture("local-" + new Uri(address).Host, address); var next = Candidate(f.Before, f.Receipt);
    SchoolSqliteWorkspaceStore.Save(f.Path, Bytes(next), school, false, "local-restore512");
    Check(JsonNode.DeepEquals(JsonNode.Parse(SchoolSqliteWorkspaceStore.TryRead(f.Path)!), next), "Authoritative restore works for the approved local/VPN endpoint without changing it " + address);
}
Reject(() => SyncEndpointPolicy.Parse("http://public512.fixture.invalid/api/sync"), "Restore tests preserve the existing refusal of public HTTP endpoints");

var partial = Fixture("partial"); var partialCandidate = Candidate(partial.Before, partial.Receipt);
var parts = new JsonArray(); foreach (var row in partialCandidate) parts.Add(new JsonObject { ["path"] = new JsonArray(row.Key), ["kind"] = "replace", ["json"] = row.Value!.ToJsonString() });
var packet = new JsonObject { ["version"] = 1, ["requestId"] = "RESTORE-PARTS512", ["baseSha"] = (string)Scalar(partial.Path, "SELECT sha256 FROM workspace_snapshot")!, ["changes"] = parts };
var partReceipt = SchoolSqliteWorkspaceStore.SaveParts403(partial.Path, Bytes(packet), school, false, "parts512", value => WorkspacePolicy.School(value) == school);
Check(JsonNode.DeepEquals(JsonNode.Parse(SchoolSqliteWorkspaceStore.TryRead(partial.Path)!), partialCandidate), "Actual partial-save path commits the accepted state and native quarantine atomically");
Check(((byte[])Scalar(partial.Path, "SELECT outbox_json FROM workspace_restore_quarantine512")!).AsSpan().SequenceEqual(partial.Captured)
    && Convert.ToInt64(Scalar(partial.Path, "SELECT count(*) FROM SyncAckOutbox317 WHERE status IN ('Pending','Rejected')")) == 2,
    "SaveParts403 streamed version-1 journal with an empty active queue preserves the exact pre-stream SQL outbox");
Check(SchoolSqliteWorkspaceStore.SaveParts403(partial.Path, Bytes(packet), school, false, "parts-retry512", value => WorkspacePolicy.School(value) == school).AlreadyApplied, "Lost partial-save callback can retry the original local request without repeated effects");

var invalidStream = Fixture("invalid-streamed-queue"); var invalidCandidate = Candidate(invalidStream.Before, invalidStream.Receipt);
invalidCandidate["_localSyncAck317"]!["operations"] = invalidStream.Before["_localSyncAck317"]!["operations"]!.DeepClone();
foreach (var op in invalidCandidate["_localSyncAck317"]!["operations"]!.AsArray()) op!["status"] = "Acknowledged";
var invalidChanges = new JsonArray(); foreach (var row in invalidCandidate) invalidChanges.Add(new JsonObject { ["path"] = new JsonArray(row.Key), ["kind"] = "replace", ["json"] = row.Value!.ToJsonString() });
var invalidPacket = new JsonObject { ["version"] = 1, ["requestId"] = "INVALID-STREAM512", ["baseSha"] = (string)Scalar(invalidStream.Path, "SELECT sha256 FROM workspace_snapshot")!, ["changes"] = invalidChanges };
var invalidBefore = SchoolSqliteWorkspaceStore.TryRead(invalidStream.Path)!;
Reject(() => SchoolSqliteWorkspaceStore.SaveParts403(invalidStream.Path, Bytes(invalidPacket), school, false, "invalid-stream512", value => WorkspacePolicy.School(value) == school),
    "A nonempty replacement journal is refused even after SaveParts403 begins streaming its receipt updates");
Check(SchoolSqliteWorkspaceStore.TryRead(invalidStream.Path)!.AsSpan().SequenceEqual(invalidBefore), "A refused streamed restore cannot replace the current workspace");
Check(Convert.ToInt64(Scalar(invalidStream.Path, "SELECT count(*) FROM SyncAckOutbox317 WHERE status IN ('Pending','Rejected')")) == 2,
    "Refusal rolls back preceding streamed SQL changes; no original acquires a fabricated ACK");

var failed = Fixture("transaction-failure"); var oldFailed = SchoolSqliteWorkspaceStore.TryRead(failed.Path)!;
Sql(failed.Path, "CREATE TRIGGER stop_restore512 BEFORE UPDATE ON workspace_snapshot BEGIN SELECT RAISE(ABORT,'synthetic replacement failure'); END;");
Reject(() => SchoolSqliteWorkspaceStore.Save(failed.Path, Bytes(Candidate(failed.Before, failed.Receipt)), school, false, "failure512"), "Failure during actual SQLite replacement refuses success");
Check(SchoolSqliteWorkspaceStore.TryRead(failed.Path)!.AsSpan().SequenceEqual(oldFailed), "Failed transaction preserves every byte of the prior portable workspace");
Check(Convert.ToInt64(Scalar(failed.Path, "SELECT count(*) FROM sqlite_master WHERE name='workspace_restore_quarantine512'")) == 0, "Failed transaction rolls back even the new quarantine table");
Check(File.Exists(Path.Combine(failed.Folder, "RecoveryBackups387", failed.Receipt.BackupId + ".smrec")), "Independently committed encrypted backup survives transaction failure");

foreach (var scenario in new[] { "wrong-school", "wrong-endpoint", "missing-backup", "corrupt-backup", "changed-data", "changed-outbox" })
{
    var f = Fixture(scenario); var next = Candidate(f.Before, f.Receipt); var marker = next["_localSyncV2"]!["authoritativeRestore512"]!;
    if (scenario == "wrong-school") marker["schoolId"] = "SCH-OTHER512";
    if (scenario == "wrong-endpoint") marker["endpoint"] = "https://other512.fixture.invalid/api/sync";
    var archive = Path.Combine(f.Folder, "RecoveryBackups387", f.Receipt.BackupId + ".smrec");
    if (scenario == "missing-backup") File.Move(archive, archive + ".held");
    if (scenario == "corrupt-backup") { var bytes = File.ReadAllBytes(archive); bytes[^1] ^= 1; File.WriteAllBytes(archive, bytes); }
    if (scenario == "changed-data") { var newer = f.Before.DeepClone(); newer["students"]![0]!["name"] = "Saved after review"; SchoolSqliteWorkspaceStore.Save(f.Path, Bytes(newer), school, false, "newer512"); }
    if (scenario == "changed-outbox") Sql(f.Path, "UPDATE SyncAckOutbox317 SET retry_count=retry_count+1");
    var beforeAttempt = SchoolSqliteWorkspaceStore.TryRead(f.Path)!;
    Reject(() => SchoolSqliteWorkspaceStore.Save(f.Path, Bytes(next), school, false, "refused512"), scenario + " cannot replace local work");
    Check(SchoolSqliteWorkspaceStore.TryRead(f.Path)!.AsSpan().SequenceEqual(beforeAttempt), scenario + " leaves the latest committed workspace unchanged");
}

var rollbackBefore = Fixture("rollback-before-commit");
SchoolSqliteWorkspaceStore.Save(rollbackBefore.Path, Bytes(Rollback(rollbackBefore.Before, rollbackBefore.Receipt)), school, false, "rollback-old512");
Check(JsonNode.DeepEquals(JsonNode.Parse(SchoolSqliteWorkspaceStore.TryRead(rollbackBefore.Path)!)!["_localSyncAck317"], rollbackBefore.Before["_localSyncAck317"]), "Guarded compensation before any replacement preserves the exact original operations");
var rollbackApplied = Fixture("rollback-after-commit");
SchoolSqliteWorkspaceStore.Save(rollbackApplied.Path, Bytes(Candidate(rollbackApplied.Before, rollbackApplied.Receipt)), school, false, "committed512");
SchoolSqliteWorkspaceStore.Save(rollbackApplied.Path, Bytes(Rollback(rollbackApplied.Before, rollbackApplied.Receipt)), school, false, "rollback-applied512");
Check(JsonNode.DeepEquals(JsonNode.Parse(SchoolSqliteWorkspaceStore.TryRead(rollbackApplied.Path)!)!["students"], rollbackApplied.Before["students"])
    && Convert.ToInt64(Scalar(rollbackApplied.Path, "SELECT count(*) FROM SyncAckOutbox317 WHERE status IN ('Pending','Rejected')")) == 2,
    "Lost-callback compensation is allowed only over this exact committed restore snapshot");
foreach (var committed in new[] { false, true })
{
    var f = Fixture("rollback-newer-" + committed); var newer = committed ? Candidate(f.Before, f.Receipt) : f.Before.DeepClone().AsObject();
    if (committed) SchoolSqliteWorkspaceStore.Save(f.Path, Bytes(newer), school, false, "restore-before-concurrent512");
    newer["students"]![0]!["name"] = "Newer independent SQLite commit";
    SchoolSqliteWorkspaceStore.Save(f.Path, Bytes(newer), school, false, "newer-independent512");
    var latest = SchoolSqliteWorkspaceStore.TryRead(f.Path)!;
    Reject(() => SchoolSqliteWorkspaceStore.Save(f.Path, Bytes(Rollback(f.Before, f.Receipt)), school, false, "stale-rollback512"), "Stale compensation refuses a newer independent commit, applied=" + committed);
    Check(SchoolSqliteWorkspaceStore.TryRead(f.Path)!.AsSpan().SequenceEqual(latest), "Newer independent data survives rejected compensation, applied=" + committed);
}

var crash = Fixture("crash"); var crashCandidate = Candidate(crash.Before, crash.Receipt); var candidateFile = Path.Combine(crash.Folder, "candidate-synthetic.json"); File.WriteAllBytes(candidateFile, Bytes(crashCandidate));
var start = new ProcessStartInfo(Environment.ProcessPath!) { UseShellExecute = false, RedirectStandardOutput = true, RedirectStandardError = true };
if (Path.GetFileNameWithoutExtension(Environment.ProcessPath!).Equals("dotnet", StringComparison.OrdinalIgnoreCase)) start.ArgumentList.Add(Assembly.GetExecutingAssembly().Location);
foreach (var argument in new[] { "--crash-after-commit", crash.Path, candidateFile, school }) start.ArgumentList.Add(argument);
using (var child = Process.Start(start)!) { child.WaitForExit(30000); Check(child.HasExited && child.ExitCode != 0, "Native child terminates after COMMIT without delivering a UI success callback"); }
Check(JsonNode.DeepEquals(JsonNode.Parse(SchoolSqliteWorkspaceStore.TryRead(crash.Path)!), crashCandidate), "Crash reopen recovers the complete new snapshot, baseline and empty active queue together");
Check(Convert.ToInt64(Scalar(crash.Path, "SELECT count(*) FROM workspace_restore_quarantine512")) == 1, "Crash reopen retains the original durable outbox quarantine");

var recovered = ApprovedSnapshotBackup489.RestoreSeparate(success.Folder, Path.Combine(success.Folder, "work"), Path.Combine(success.Folder, "review-spaces"), success.Key, success.Receipt.BackupId, school, endpoint, 64L * 1024 * 1024);
var reviewed = JsonNode.Parse(SchoolSqliteWorkspaceStore.TryRead(SchoolSqliteWorkspaceStore.DatabasePath(recovered.Path, WorkspacePolicy.OfficialFile))!)!;
Check(JsonNode.DeepEquals(reviewed["_localSyncAck317"], success.Before["_localSyncAck317"]), "Opening the pre-restore archive keeps original operation identifiers, payloads and statuses unchanged");
Check(reviewed["_localSyncV2"]!["quarantineReviewOnly512"]!.GetValue<bool>() && !reviewed["settings"]!["autoSync"]!.GetValue<bool>(), "Separate quarantine inspection is durably blocked from automatic synchronization");
Check(File.ReadAllBytes(Path.Combine(recovered.Path, "QuarantinedOutbox512.json")).AsSpan().SequenceEqual(success.Captured), "Separate inspection retains the native outbox export for later review");
Check(JsonNode.DeepEquals(JsonNode.Parse(SchoolSqliteWorkspaceStore.TryRead(success.Path)!), candidate), "Opening old quarantined work never changes the current accepted workspace");

var compatible = Fixture("ordinary-489-backup");
var ordinarySnapshot = SchoolSqliteWorkspaceStore.ReadCommittedBackup403(compatible.Path, school, 64L * 1024 * 1024);
var ordinaryReceipt = ApprovedSnapshotBackup489.Create(compatible.Folder, Path.Combine(compatible.Folder, "work"), compatible.Key,
    ordinarySnapshot.Bytes, school, "ADMIN512", endpoint, 3);
var ordinaryRecovery = ApprovedSnapshotBackup489.RestoreSeparate(compatible.Folder, Path.Combine(compatible.Folder, "work"), Path.Combine(compatible.Folder, "ordinary-spaces"),
    compatible.Key, ordinaryReceipt.BackupId, school, endpoint, 64L * 1024 * 1024);
var ordinaryReopened = JsonNode.Parse(SchoolSqliteWorkspaceStore.TryRead(SchoolSqliteWorkspaceStore.DatabasePath(ordinaryRecovery.Path, WorkspacePolicy.OfficialFile))!)!;
Check(ordinaryReceipt.OutboxSha512 is null && JsonNode.DeepEquals(ordinaryReopened, compatible.Before), "Existing ordinary489 backups still reopen with their exact original behavior and bytes");

var acceptedSnapshot = SchoolSqliteWorkspaceStore.ReadCommittedBackup403(success.Path, school, 64L * 1024 * 1024);
var acceptedOutbox = SchoolSqliteWorkspaceStore.CaptureRestoreOutbox512(success.Path, school, endpoint, 64L * 1024 * 1024);
var nextReceipt = ApprovedSnapshotBackup489.Create(success.Folder, Path.Combine(success.Folder, "work"), success.Key,
    acceptedSnapshot.Bytes, school, "ADMIN512", endpoint, 3, nativeOutbox512: acceptedOutbox);
var nextRecovery = ApprovedSnapshotBackup489.RestoreSeparate(success.Folder, Path.Combine(success.Folder, "work"), Path.Combine(success.Folder, "second-review"), success.Key,
    nextReceipt.BackupId, school, endpoint, 64L * 1024 * 1024);
var nextReopened = JsonNode.Parse(SchoolSqliteWorkspaceStore.TryRead(SchoolSqliteWorkspaceStore.DatabasePath(nextRecovery.Path, WorkspacePolicy.OfficialFile))!)!;
Check(JsonNode.DeepEquals(nextReopened["students"], candidate["students"]) && nextReopened["_localSyncV2"]!["quarantineReviewOnly512"]!.GetValue<bool>(),
    "A subsequent backup containing an older restore marker reopens safely as a separate read-only review");

var report = new { format = 512, ok = true, passed = checks.Count, checks, syntheticOnly = true, realSqlite = true, realEncryptedBackup = true,
    crashAfterCommitTested = true, partialSaveTested = true, productionSchoolAccessed = false };
File.WriteAllText(Path.Combine(workRoot, "RESTORE512_NATIVE.json"), JsonSerializer.Serialize(report, new JsonSerializerOptions { WriteIndented = true }));
Console.WriteLine("PASS TOTAL " + checks.Count);
