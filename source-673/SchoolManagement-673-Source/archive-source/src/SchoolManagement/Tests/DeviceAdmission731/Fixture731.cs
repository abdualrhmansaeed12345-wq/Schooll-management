using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Microsoft.Data.Sqlite;
using SchoolManagement.Mobile;

// The data binding, DPAPI stores, app envelope and approval coordinator are
// production sources. Only the external publisher and elevated host boundary
// are synthetic: one ephemeral in-memory RSA key, no owner key or real service.
internal sealed class Fixture731
{
    internal const string A = "SCH-QAADMISSIONA", B = "SCH-QAADMISSIONB";
    internal string Home { get; }
    internal string Root => Path.Combine(Home, "installation");
    internal string Data => Path.Combine(Root, "Client", "SchoolData");
    internal string Device => Path.Combine(Home, "device");
    internal string Business => Path.Combine(Data, WorkspacePolicy.OfficialFile);
    internal string Database => Path.ChangeExtension(Business, ".db3");
    internal Fixture731(string home)
    {
        Home = Path.GetFullPath(home);
        if (Directory.Exists(Home)) throw new IOException("A fresh synthetic fixture is required.");
        Directory.CreateDirectory(Data);
        File.WriteAllText(Path.Combine(Root, "fixture-school.txt"), A);
    }
    internal static byte[] Payload(string school = A) => JsonSerializer.SerializeToUtf8Bytes(new
    {
        settings = new { schoolCode = school }, v12 = new { tenant = new { schoolId = school, registered = true } },
        students = new[] { new { id = "KEEP-STUDENT-731", name = "Synthetic admission fixture" } },
        _localSyncAck317 = new { userId = "KEEP-ACTOR-731", baseRevision = 7, groups = new[] { new { id = "KEEP-OUTBOX-731", completed = false, operations = new[] { new { operationId = "KEEP-OP-731", payloadHash = "KEEP-HASH-731" } } } } },
        audit = new[] { new { id = "KEEP-AUDIT-731", actor = "KEEP-ACTOR-731" } }
    });
    internal void Json(string? file = null, string school = A) => File.WriteAllBytes(file ?? Business, Payload(school));
    internal SqliteConnection Open(bool readOnly = false)
    {
        SQLitePCL.Batteries_V2.Init();
        var db = new SqliteConnection(new SqliteConnectionStringBuilder { DataSource = Database, Mode = readOnly ? SqliteOpenMode.ReadOnly : SqliteOpenMode.ReadWriteCreate, Pooling = false }.ToString());
        db.Open(); return db;
    }
    internal void Sqlite(string? history = null, string school = A, bool badCurrent = false)
    {
        using var db = Open();
        using (var schema = db.CreateCommand())
        {
            schema.CommandText = "CREATE TABLE workspace_snapshot(slot INTEGER PRIMARY KEY CHECK(slot=1),school_id TEXT NOT NULL,is_demo INTEGER NOT NULL DEFAULT 0,sequence TEXT NOT NULL DEFAULT '0',saved_utc TEXT NOT NULL,sha256 TEXT NOT NULL,payload_json BLOB NOT NULL)";
            schema.ExecuteNonQuery();
        }
        var payload = badCurrent ? Encoding.UTF8.GetBytes("{broken") : Payload(school);
        using (var insert = db.CreateCommand())
        {
            insert.CommandText = "INSERT INTO workspace_snapshot VALUES(1,$school,0,'7','2026-12-01T00:00:00Z',$hash,$payload)";
            insert.Parameters.AddWithValue("$school", school); insert.Parameters.AddWithValue("$hash", Hash(payload));
            insert.Parameters.Add("$payload", SqliteType.Blob).Value = payload; insert.ExecuteNonQuery();
        }
        if (history is not null)
        {
            using var command = db.CreateCommand(); command.CommandText = history; command.ExecuteNonQuery();
        }
    }
    internal static string History(string name = "workspace_snapshot_history") => "CREATE TABLE " + name + "(id INTEGER PRIMARY KEY,saved_utc TEXT,sequence TEXT,sha256 TEXT,payload_json BLOB)";
    internal void AddHistory(string school, string table = "workspace_snapshot_history")
    {
        var bytes = Payload(school); using var db = Open(); using var command = db.CreateCommand();
        command.CommandText = "INSERT INTO " + table + " VALUES(1,'2026-12-01T00:00:00Z','6',$hash,$payload)";
        command.Parameters.AddWithValue("$hash", Hash(bytes)); command.Parameters.Add("$payload", SqliteType.Blob).Value = bytes; command.ExecuteNonQuery();
    }
    internal SchoolDataBinding476.Context Ensure() => SchoolDataBinding476.Ensure(Data, Device, null, A);
    internal SchoolApplicationAuthorization481.Context Approval()
    {
        var host = SchoolInstallationProof476.CreateHostRequest476(Root, A);
        return SchoolApplicationAuthorization481.Create(Root, Data, Device, A, host.Request);
    }
    internal static string Code(SchoolApplicationAuthorization481.Context context) => SchoolAppApproval481.Issue(context.Request, SchoolDeviceGrant476.FixtureIssuer);
    internal Task StartHost(string request, string code)
    {
        var parsed = SchoolAppApproval481.ParseRequest(request); var grants = SchoolAppApproval481.Verify(code, request);
        if (parsed.RequiresHost) SchoolInstallationProof476.ValidateHostAuthorization476(Root, SchoolInstallationProof476.ReadHostRequest476(Root, parsed.HostRequest), grants.HostCode);
        File.WriteAllText(Path.Combine(Root, "fixture-runtime.txt"), A); return Task.CompletedTask;
    }
    internal static string Hash(string file) { using var input = File.OpenRead(file); return Convert.ToHexString(SHA256.HashData(input)).ToLowerInvariant(); }
    internal static string Hash(byte[] bytes) => Convert.ToHexString(SHA256.HashData(bytes)).ToLowerInvariant();
    internal static string ReferenceDigest(IEnumerable<string> files, bool ignoreEmptyWal)
    {
        using var hash = IncrementalHash.CreateHash(HashAlgorithmName.SHA256);
        foreach (var file in files.OrderBy(Path.GetFileName, StringComparer.Ordinal))
        {
            var bytes = File.ReadAllBytes(file);
            if (ignoreEmptyWal && bytes.Length == 0 && file.EndsWith(".db3-wal", StringComparison.OrdinalIgnoreCase) && File.Exists(file[..^4])) continue;
            var name = Encoding.UTF8.GetBytes(Path.GetFileName(file));
            hash.AppendData(BitConverter.GetBytes(name.Length)); hash.AppendData(name);
            hash.AppendData(BitConverter.GetBytes((long)bytes.Length)); hash.AppendData(bytes);
        }
        return Convert.ToHexString(hash.GetHashAndReset()).ToLowerInvariant();
    }
}

namespace Microsoft.Maui.Storage
{
    internal static class SecureStorage { internal static Store Default { get; } = new(); }
    internal sealed class Store { internal Task<string?> GetAsync(string key) => throw new InvalidOperationException("Real credentials are forbidden in this synthetic harness."); }
}
namespace SchoolManagement.Mobile
{
    internal static class SchoolStorage
    {
        internal static string BaseDataDirectory => throw new InvalidOperationException("Real school directories are forbidden in this synthetic harness.");
        internal static string AppDataDirectory => throw new InvalidOperationException("Real school directories are forbidden in this synthetic harness.");
    }
    internal sealed class SchoolHostOwnershipException476(string message) : Exception(message) { }
    internal static class SchoolInstallationProof476
    {
        internal sealed record HostRequest476(string Request);
        private static string Fingerprint => new('a', 64);
        internal static string ReadSchoolIdentity476(string root) => File.ReadAllText(Path.Combine(root, "fixture-school.txt"));
        internal static string ReadOwnedSchool(string client)
        {
            var root = Directory.GetParent(client)!.FullName;
            if (!File.Exists(Path.Combine(root, "fixture-runtime.txt"))) throw new SchoolHostOwnershipException476("Synthetic host is not running.");
            var school = ReadSchoolIdentity476(root); AssertRuntimeSchool(root, school); return school;
        }
        internal static string? FindManagedRoot(string path) => null;
        internal static HostRequest476 CreateHostRequest476(string root, string school)
        {
            if (ReadSchoolIdentity476(root) != school) throw new InvalidDataException("Synthetic installation school changed.");
            return new(SchoolDeviceGrant476.CreateRequest(school, Fingerprint, SchoolAppApproval481.HostDigest(school, Fingerprint), "school-host-device"));
        }
        internal static HostRequest476 ReadHostRequest476(string root, string text)
        {
            var parsed = SchoolDeviceGrant476.ParseRequest(text);
            if (CreateHostRequest476(root, ReadSchoolIdentity476(root)).Request != text || parsed.Scope != "school-host-device") throw new InvalidDataException("Synthetic host proof changed.");
            return new(text);
        }
        internal static void ValidateHostAuthorization476(string root, HostRequest476 host, string code)
        {
            _ = ReadHostRequest476(root, host.Request); SchoolDeviceGrant476.Verify(code, SchoolDeviceGrant476.ParseRequest(host.Request));
        }
        internal static void AssertRuntimeSchool(string root, string school)
        {
            if (ReadSchoolIdentity476(root) != school || !File.Exists(Path.Combine(root, "fixture-runtime.txt")) || File.ReadAllText(Path.Combine(root, "fixture-runtime.txt")) != school)
                throw new SchoolHostOwnershipException476("Synthetic service has not passed its completion boundary.");
        }
    }
    internal static class SchoolApplicationApprovalBridge481
    {
        internal sealed record Result(string HostRequest);
        internal static Task<Result> InvokeAsync(string root, string school, string mode, string request, string code) => throw new InvalidOperationException("Elevated processes are forbidden in this synthetic harness.");
    }
    internal static class SchoolDeviceGrant476
    {
        internal sealed record Request(string SchoolId, string DeviceFingerprint, string DataDigest, string Scope = "school-data-device");
        internal static RSA FixtureIssuer { get; } = RSA.Create(3072);
        internal static bool ValidSchool(string? text) => text is not null && System.Text.RegularExpressions.Regex.IsMatch(text, @"\ASCH-[A-Z2-9]{6,24}\z");
        internal static string CreateRequest(string school, string fingerprint, string digest, string targetScope = "school-data-device") => JsonSerializer.Serialize(new Request(school, fingerprint, digest, targetScope));
        internal static Request ParseRequest(string text)
        {
            var request = JsonSerializer.Deserialize<Request>(text) ?? throw new InvalidDataException("Missing synthetic grant request.");
            if (!ValidSchool(request.SchoolId) || request.DeviceFingerprint.Length != 64 || request.DataDigest.Length != 64 || request.Scope is not ("school-data-device" or "school-host-device")) throw new InvalidDataException("Invalid synthetic grant request.");
            return request;
        }
        internal static string Issue(string text, RSA issuer, DateTimeOffset? clock = null)
        {
            if (!ReferenceEquals(issuer, FixtureIssuer)) throw new CryptographicException("Only the ephemeral fixture issuer is allowed.");
            _ = ParseRequest(text); var bytes = Encoding.UTF8.GetBytes(text);
            return "TEST731." + Convert.ToBase64String(bytes) + "." + Convert.ToBase64String(issuer.SignData(bytes, HashAlgorithmName.SHA256, RSASignaturePadding.Pss));
        }
        internal static void Verify(string code, Request expected, DateTimeOffset? clock = null)
        {
            var pieces = code.Split('.'); if (pieces.Length != 3 || pieces[0] != "TEST731") throw new CryptographicException("Synthetic grant prefix refused.");
            var bytes = Convert.FromBase64String(pieces[1]);
            if (!FixtureIssuer.VerifyData(bytes, Convert.FromBase64String(pieces[2]), HashAlgorithmName.SHA256, RSASignaturePadding.Pss) || ParseRequest(Encoding.UTF8.GetString(bytes)) != expected) throw new CryptographicException("Synthetic grant signature or exact request refused.");
        }
    }
}
