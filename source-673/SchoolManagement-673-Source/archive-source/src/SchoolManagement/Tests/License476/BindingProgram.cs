using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using Microsoft.Data.Sqlite;
using SchoolManagement.Mobile;
internal static class BindingProgram476
{
    private static readonly List<string> Passed = [];
    private const string School = "SCH-QALICENSE222", Other = "SCH-QAOTHER222";
    private static void Check(bool value, string message) { if (!value) throw new Exception(message); Passed.Add(message); }
    private static SchoolDeviceApprovalRequired476 Needs(Action action, string message)
    {
        try { action(); } catch (SchoolDeviceApprovalRequired476 expected) { Passed.Add(message); return expected; }
        throw new Exception(message + " was accepted.");
    }
    private static void Reject(Action action, string message)
    {
        try { action(); } catch (Exception error) when (error is InvalidDataException or CryptographicException or SchoolDeviceApprovalRequired476 or JsonException) { Passed.Add(message); return; }
        throw new Exception(message + " was accepted.");
    }
    private static string Hash(string file) => Convert.ToHexString(SHA256.HashData(File.ReadAllBytes(file)));
    private static string? OptionalHash(string file) => File.Exists(file) ? Hash(file) : null;
    private static byte[] Data(string school = School, bool demoFlag = false) => JsonSerializer.SerializeToUtf8Bytes(new { settings = new { schoolCode = school, demoOffline = demoFlag }, v12 = new { tenant = new { schoolId = school, registered = true } }, students = new[] { new { id = "QA-SYNTHETIC-ONLY", name = "Synthetic fixture" } } });
    private static string WriteData(string directory, string name = "school-management-v1393.json", string school = School, bool demoFlag = false) { Directory.CreateDirectory(directory); var file = Path.Combine(directory, name); File.WriteAllBytes(file, Data(school, demoFlag)); return file; }
    public static int Main(string[] args)
    {
        Console.OutputEncoding = Encoding.UTF8;
        if (!OperatingSystem.IsWindows() || args.Length != 1 || Directory.Exists(args[0]) || !Path.GetFileName(args[0]).StartsWith("License476-", StringComparison.Ordinal)) throw new ArgumentException("A fresh isolated binding test fixture is required.");
        var root = Path.GetFullPath(args[0]); Directory.CreateDirectory(root);
        var ownerDirectory = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Alhumairi", "SchoolActivationOwner413");
        var ownerKey = Path.Combine(ownerDirectory, "issuer413.key.dpapi"); var registry = Path.Combine(ownerDirectory, "issued-grants420.json");
        var originalKey = Hash(ownerKey); var originalRegistry = OptionalHash(registry);
        try
        {
            using var owner = ReadOnlyOwnerKey476.Open();
            Check(owner.KeySize == 3072, "Actual owner helper loader opens the unchanged pinned RSA3072 key.");
            var original = Path.Combine(root, "original"); var originalData = WriteData(original); var initialDataHash = Hash(originalData);
            var originalHome = Path.Combine(root, "device-original");
            var originalContext = SchoolDataBinding476.Ensure(original, originalHome, null, School);
            SchoolDataBinding476.AssertAdmitted(originalContext, School);
            Check(Hash(originalData) == initialDataHash, "Verified original-host migration adds only protected metadata, leaving business bytes unchanged.");
            var originalPrivateHash = Hash(Path.Combine(originalHome, "device-key476.dpapi"));
            var copy = Path.Combine(root, "copied-schooldata"); Directory.CreateDirectory(copy);
            foreach (var file in Directory.EnumerateFiles(original)) File.Copy(file, Path.Combine(copy, Path.GetFileName(file)));
            var copiedHome = Path.Combine(root, "device-copy");
            var pending = Needs(() => SchoolDataBinding476.Ensure(copy, copiedHome, null), "Copied SchoolData with its original protected stamp cannot open on another device identity.");
            Check(Hash(Path.Combine(copy, "school-management-v1393.json")) == initialDataHash, "Rejected copied data remains byte-identical.");
            var blank = Path.Combine(root, "blank"); var blankHome = Path.Combine(root, "device-blank");
            var empty = SchoolDataBinding476.Ensure(blank, blankHome, null);
            Needs(() => SchoolDataBinding476.AssertAdmitted(empty, School), "Starting an empty client does not authorize a later school login.");
            var emptyStampHash = Hash(Path.Combine(blank, SchoolDataBinding476.StampName));
            File.Copy(originalData, Path.Combine(blank, "school-management-v1393.json"));
            Needs(() => SchoolDataBinding476.Ensure(blank, blankHome, null), "Blank-client stamp cannot authorize a copied activated school's data.");
            var lateCredential = JsonSerializer.Serialize(new { schoolId = School, username = "QA", password = "QA-NOT-A-CUSTOMER-SECRET" });
            Needs(() => SchoolDataBinding476.Ensure(blank, blankHome, lateCredential), "A fresh login credential cannot become pre-upgrade migration authority after restart.");
            Check(Hash(Path.Combine(blank, SchoolDataBinding476.StampName)) == emptyStampHash, "Failed admission does not promote or reset the empty stamp.");
            var old = Path.Combine(root, "preupgrade"); var oldFile = WriteData(old); var oldHash = Hash(oldFile);
            var oldContext = SchoolDataBinding476.Ensure(old, Path.Combine(root, "device-preupgrade"), lateCredential);
            SchoolDataBinding476.AssertAdmitted(oldContext, School);
            Check(Hash(oldFile) == oldHash, "Original pre-upgrade native proof migrates exactly its own school without rewriting data.");
            var wrong = Path.Combine(root, "wrong-preupgrade"); WriteData(wrong);
            var wrongCredential = JsonSerializer.Serialize(new { schoolId = Other, username = "QA", password = "QA-NOT-A-CUSTOMER-SECRET" });
            Needs(() => SchoolDataBinding476.Ensure(wrong, Path.Combine(root, "device-wrong-preupgrade"), wrongCredential), "Pre-upgrade proof for another school cannot authorize copied data.");

            var requestText = SchoolDataBinding476.CreateRequest(pending.Context, School); var request = SchoolDeviceGrant476.ParseRequest(requestText);
            var grant = SchoolDeviceGrant476.Issue(requestText, owner);
            SchoolDeviceGrant476.Verify(grant, request);
            Reject(() => SchoolDeviceGrant476.Verify(grant, request with { SchoolId = Other }), "Owner device grant is bound to its school.");
            Reject(() => SchoolDeviceGrant476.Verify(grant, request with { DeviceFingerprint = new string('f', 64) }), "Owner device grant is bound to the private device fingerprint.");
            Reject(() => SchoolDeviceGrant476.Verify(grant, request with { DataDigest = new string('e', 64) }), "Owner device grant is bound to the reviewed dataset digest.");
            var hostRequest = SchoolDeviceGrant476.CreateRequest(School, request.DeviceFingerprint, request.DataDigest, "school-host-device");
            var hostGrant = SchoolDeviceGrant476.Issue(hostRequest, owner);
            Reject(() => SchoolDataBinding476.Apply(pending.Context, hostRequest, hostGrant), "A host-only grant cannot admit a client data directory.");
            Reject(() => SchoolDeviceGrant476.Verify(grant, request with { Scope = "school-host-device" }), "A data-only grant cannot authorize a host identity.");
            Reject(() => SchoolDataBinding476.Apply(pending.Context, requestText, "SCHL1.public-school-subscription"), "A school-wide subscription is never a device permit.");
            var copiedData = Path.Combine(copy, "school-management-v1393.json"); var unchanged = File.ReadAllBytes(copiedData);
            File.AppendAllText(copiedData, " ");
            Reject(() => SchoolDataBinding476.Apply(pending.Context, requestText, grant), "Changing the dataset after owner review invalidates that pending request.");
            File.WriteAllBytes(copiedData, unchanged);
            SchoolDataBinding476.Apply(pending.Context, requestText, grant);
            var admitted = SchoolDataBinding476.Ensure(copy, copiedHome, null);
            SchoolDataBinding476.AssertAdmitted(admitted, School);
            Check(Hash(copiedData) == initialDataHash, "Explicit owner authorization opens the copied school without changing business/outbox bytes.");
            var changed = JsonNode.Parse(File.ReadAllBytes(copiedData))!.AsObject(); changed["qaLegitimateLocalChange"] = true; File.WriteAllText(copiedData, changed.ToJsonString());
            SchoolDataBinding476.Ensure(copy, copiedHome, null);
            Check(true, "Authorized normal data changes do not require re-signing the entire database.");

            var recovery = Path.Combine(root, "same-school-recovery"); WriteData(recovery);
            SchoolDataBinding476.AuthorizeRecovery(copy, recovery, copiedHome, School);
            SchoolDataBinding476.Ensure(recovery, copiedHome, null);
            Check(true, "Verified recovery of the same school keeps existing device admission.");
            var otherRecovery = Path.Combine(root, "other-school-recovery"); WriteData(otherRecovery, school: Other);
            Reject(() => SchoolDataBinding476.AuthorizeRecovery(copy, otherRecovery, copiedHome, School), "Recovery cannot transfer admission to another school.");

            foreach (var name in new[] { "school-management-v1393.json.bak", "school-management-v1392.json", "school-management.json" })
            {
                var dir = Path.Combine(root, "fallback-" + Passed.Count); WriteData(dir, name);
                Needs(() => SchoolDataBinding476.Ensure(dir, Path.Combine(root, "device-fallback-" + Passed.Count), null), "Legacy loader candidate " + name + " cannot bypass device admission.");
            }
            var flagged = Path.Combine(root, "false-demo-json"); WriteData(flagged, demoFlag: true);
            Needs(() => SchoolDataBinding476.Ensure(flagged, Path.Combine(root, "device-false-demo"), null), "An editable demoOffline flag in an official JSON file cannot bypass admission.");
            var sql = Path.Combine(root, "sqlite"); Directory.CreateDirectory(sql);
            var sqlFile = Path.Combine(sql, "school-management-v1393.db3");
            SQLitePCL.Batteries_V2.Init();
            using (var db = new SqliteConnection("Data Source=" + sqlFile + ";Pooling=False"))
            {
                db.Open(); using var create = db.CreateCommand();
                create.CommandText = "CREATE TABLE workspace_snapshot(slot INTEGER,school_id TEXT,is_demo INTEGER,payload_json BLOB); CREATE TABLE workspace_snapshot_history(id INTEGER,payload_json BLOB); CREATE TABLE workspace_parts311(sha256 TEXT,bytes INTEGER,data_gzip BLOB);";
                create.ExecuteNonQuery(); using var insert = db.CreateCommand();
                insert.CommandText = "INSERT INTO workspace_snapshot VALUES(1,'',1,$payload); INSERT INTO workspace_snapshot_history VALUES(1,$payload)";
                insert.Parameters.AddWithValue("$payload", Data()); insert.ExecuteNonQuery();
            }
            var sqlHash = Hash(sqlFile);
            Needs(() => SchoolDataBinding476.Ensure(sql, Path.Combine(root, "device-sqlite"), null), "Read-only payload identity prevents blank school_id/is_demo metadata laundering.");
            Check(Hash(sqlFile) == sqlHash, "SQLite admission inspection never runs schema upgrades or changes database bytes.");

            var metadataOnly = Path.Combine(root, "sqlite-parts-history"); Directory.CreateDirectory(metadataOnly);
            var partDb = Path.Combine(metadataOnly, "school-management-v1393.db3");
            var tenant = JsonSerializer.SerializeToUtf8Bytes(new { schoolId = School, registered = true });
            var tenantSha = Convert.ToHexString(SHA256.HashData(tenant)).ToLowerInvariant(); byte[] tenantGzip;
            using (var zipped = new MemoryStream()) { using (var gzip = new System.IO.Compression.GZipStream(zipped, System.IO.Compression.CompressionLevel.Optimal, true)) gzip.Write(tenant); tenantGzip = zipped.ToArray(); }
            using (var db = new SqliteConnection("Data Source=" + partDb + ";Pooling=False"))
            {
                db.Open(); using var create = db.CreateCommand();
                create.CommandText = "CREATE TABLE workspace_snapshot(slot INTEGER,school_id TEXT,is_demo INTEGER,payload_json BLOB); CREATE TABLE workspace_snapshot_history(id INTEGER,payload_json BLOB); CREATE TABLE workspace_parts311(sha256 TEXT,bytes INTEGER,data_gzip BLOB);";
                create.ExecuteNonQuery();
                var envelope = Encoding.UTF8.GetBytes("{\"$schoolSnapshot303\":1,\"database\":{\"settings\":{\"schoolCode\":\"\"},\"v12\":{\"tenant\":{\"$schoolPart311\":\"" + tenantSha + "\"}}}}");
                using var insert = db.CreateCommand();
                insert.CommandText = "INSERT INTO workspace_snapshot VALUES(1,'',0,$empty); INSERT INTO workspace_snapshot_history VALUES(1,$payload); INSERT INTO workspace_parts311 VALUES($sha,$bytes,$gzip)";
                insert.Parameters.AddWithValue("$empty", Encoding.UTF8.GetBytes("{\"settings\":{\"schoolCode\":\"\"}}"));
                insert.Parameters.AddWithValue("$payload", envelope); insert.Parameters.AddWithValue("$sha", tenantSha); insert.Parameters.AddWithValue("$bytes", tenant.Length); insert.Parameters.AddWithValue("$gzip", tenantGzip); insert.ExecuteNonQuery();
            }
            var partDbHash = Hash(partDb);
            Needs(() => SchoolDataBinding476.Ensure(metadataOnly, Path.Combine(root, "device-parts-history"), null), "History-only compressed tenant identity cannot appear as a generic empty client.");
            Check(Hash(partDb) == partDbHash, "Bounded compressed identity inspection leaves history and SQLite bytes unchanged.");

            var stampPath = Path.Combine(copy, SchoolDataBinding476.StampName);
            var ledgerName = Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(Path.TrimEndingDirectorySeparator(Path.GetFullPath(copy)).ToUpperInvariant()))).ToLowerInvariant() + ".dpapi";
            var ledgerPath = Path.Combine(copiedHome, "bindings", ledgerName); var goodStamp = File.ReadAllBytes(stampPath); var goodLedger = File.ReadAllBytes(ledgerPath);
            var protect = typeof(SchoolDataBinding476).GetMethod("Protect", System.Reflection.BindingFlags.Static | System.Reflection.BindingFlags.NonPublic)!;
            foreach (var admissions in new object?[][] { new object?[] { null }, new object?[] { new { SchoolId = School, Method = "pre476-native-session", InitialDigest = "", Authorization = (string?)null } }, new object?[] { new { SchoolId = School, Method = "original-host", InitialDigest = "", Authorization = (string?)null } } })
            {
                var invalid = JsonSerializer.SerializeToUtf8Bytes(new { Version = 1, StoreId = Guid.NewGuid().ToString("N"), DeviceFingerprint = admitted.Fingerprint, Admissions = admissions });
                var encrypted = (byte[])protect.Invoke(null, new object[] { invalid })!; File.WriteAllBytes(stampPath, encrypted); File.WriteAllBytes(ledgerPath, encrypted);
                Needs(() => SchoolDataBinding476.Ensure(copy, copiedHome, null), "Malformed or unsupported local authority claim cannot fall through to recovery or create approval.");
            }
            File.WriteAllBytes(stampPath, goodStamp); File.WriteAllBytes(ledgerPath, goodLedger);
            SchoolDataBinding476.Ensure(copy, copiedHome, null);

            var hostKeyHash = Hash(Path.Combine(originalHome, "device-key476.dpapi"));
            Check(hostKeyHash == originalPrivateHash, "Local device private key is not rotated during admission tests.");
            Check(Hash(ownerKey) == originalKey && OptionalHash(registry) == originalRegistry, "Existing production owner key and customer registry remain byte-identical.");
            var result = new { ok = true, checks = Passed.Count, passed = Passed, realSchoolDataAccessed = false, actualOwnerLoaderExercised = true, actualSecondPhysicalComputerTested = false };
            File.WriteAllText(Path.Combine(root, "binding-result.json"), JsonSerializer.Serialize(result, new JsonSerializerOptions { WriteIndented = true }));
            Console.WriteLine(JsonSerializer.Serialize(result)); return 0;
        }
        catch (Exception error)
        {
            File.WriteAllText(Path.Combine(root, "binding-result.json"), JsonSerializer.Serialize(new { ok = false, passed = Passed, error = error.ToString() }));
            Console.Error.WriteLine(error); return 1;
        }
    }
}
