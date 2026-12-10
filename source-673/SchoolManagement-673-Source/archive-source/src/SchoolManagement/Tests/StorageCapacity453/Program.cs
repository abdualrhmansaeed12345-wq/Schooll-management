using System.Diagnostics;
using System.Buffers.Binary;
using System.IO.Compression;
using System.Security.Cryptography;
using System.Text;
using System.Text.Encodings.Web;
using System.Text.Json;
using System.Text.Json.Nodes;
using Microsoft.Data.Sqlite;
using SchoolManagement.Mobile;

internal static class Program
{
    private const string School = "SCH-SYNTHETIC-CAPACITY453";
    private const long Android = 96L * 1024 * 1024, Windows = 512L * 1024 * 1024;
    private static readonly JsonSerializerOptions Options = new() { Encoder = JavaScriptEncoder.UnsafeRelaxedJsonEscaping };
    private static readonly List<string> Checks = new();
    private static string Area = "";
    private static void Check(bool value, string name) { if (!value) throw new Exception(name); Checks.Add(name); }
    private static string Hash(byte[] bytes) => Convert.ToHexString(SHA256.HashData(bytes)).ToLowerInvariant();
    private static byte[] Bytes(JsonNode node) => Encoding.UTF8.GetBytes(node.ToJsonString(Options));
    private static JsonNode Copy(JsonNode value) => value.DeepClone();
    private static SqliteConnection Open(string path) { var c = new SqliteConnection(new SqliteConnectionStringBuilder { DataSource = path, Mode = SqliteOpenMode.ReadOnly, Pooling = false }.ToString()); c.Open(); return c; }
    private static long Scalar(SqliteConnection c, string sql) { using var q = c.CreateCommand(); q.CommandText = sql; return Convert.ToInt64(q.ExecuteScalar()); }
    private static string SnapshotHash(string path) { using var c = Open(path); using var q = c.CreateCommand(); q.CommandText = "SELECT sha256 FROM workspace_snapshot WHERE slot=1"; return (string)q.ExecuteScalar()!; }
    private static long DirectoryBytes(string path) => Directory.Exists(path) ? Directory.EnumerateFiles(path, "*", SearchOption.AllDirectories).Sum(f => new FileInfo(f).Length) : 0;
    private static object Metrics(string path)
    {
        using var c = Open(path); var folder = SchoolSqliteWorkspaceStore.DocumentsDirectory(path);
        return new { sqliteBytes = new FileInfo(path).Length,
            externalFiles = Directory.Exists(folder) ? Directory.EnumerateFiles(folder).Count() : 0,
            externalCompressedBytes = DirectoryBytes(folder),
            uniqueBlobRows = Scalar(c, "SELECT COUNT(*) FROM workspace_blobs303"),
            uniqueDataUrlUtf8Bytes = Scalar(c, "SELECT COALESCE(SUM(bytes),0) FROM workspace_blobs303"),
            inlineBlobCompressedBytes = Scalar(c, "SELECT COALESCE(SUM(length(data_gzip)),0) FROM workspace_blobs303"),
            parts = Scalar(c, "SELECT COUNT(*) FROM workspace_parts311"),
            partsCompressedBytes = Scalar(c, "SELECT COALESCE(SUM(length(data_gzip)),0) FROM workspace_parts311"),
            partsExpandedBytes = Scalar(c, "SELECT COALESCE(SUM(bytes),0) FROM workspace_parts311"),
            historyRoots = Scalar(c, "SELECT COUNT(*) FROM workspace_snapshot_history"),
            currentManifestBytes = Scalar(c, "SELECT length(payload_json) FROM workspace_snapshot WHERE slot=1"),
            outboxRows = Scalar(c, "SELECT COUNT(*) FROM SyncOutbox") + Scalar(c, "SELECT COUNT(*) FROM SyncAckOutbox317") };
    }
    private static JsonArray List(int count, Func<int, JsonObject> create) => new(Enumerable.Range(0, count).Select(i => (JsonNode)create(i)).ToArray());
    private static void GenerateImages(string path)
    {
        var list = new JsonArray(); var random = new Random(453);
        for (int sample = 0; sample < 32; sample++)
        {
            using var png = new MemoryStream(); png.Write(new byte[] { 137, 80, 78, 71, 13, 10, 26, 10 });
            void Chunk(string name, byte[] bytes)
            {
                var type = Encoding.ASCII.GetBytes(name); var number = new byte[4]; BinaryPrimitives.WriteInt32BigEndian(number, bytes.Length); png.Write(number); png.Write(type); png.Write(bytes);
                uint crc = 0xffffffff;
                void Crc(byte b) { crc ^= b; for (int bit = 0; bit < 8; bit++) crc = (crc & 1) != 0 ? (crc >> 1) ^ 0xedb88320 : crc >> 1; }
                foreach (var b in type) Crc(b); foreach (var b in bytes) Crc(b); BinaryPrimitives.WriteUInt32BigEndian(number, crc ^ 0xffffffff); png.Write(number);
            }
            var header = new byte[13]; BinaryPrimitives.WriteInt32BigEndian(header, 320); BinaryPrimitives.WriteInt32BigEndian(header.AsSpan(4), 400); header[8] = 2; header[9] = 3;
            Chunk("IHDR", header); Chunk("PLTE", new byte[] { 0, 0, 0, 80, 80, 80, 170, 170, 170, 255, 255, 255 });
            var pixels = new byte[81 * 400]; random.NextBytes(pixels); for (int row = 0; row < 400; row++) pixels[row * 81] = 0;
            using var compressed = new MemoryStream(); using (var zlib = new ZLibStream(compressed, CompressionLevel.Fastest, true)) zlib.Write(pixels);
            Chunk("IDAT", compressed.ToArray()); Chunk("IEND", Array.Empty<byte>()); var result = png.ToArray();
            list.Add(new JsonObject { ["sample"] = sample, ["width"] = 320, ["height"] = 400, ["bytes"] = result.Length, ["data"] = "data:image/png;base64," + Convert.ToBase64String(result) });
        }
        File.WriteAllBytes(path, Bytes(list));
    }
    private static JsonObject Model(IReadOnlyList<JsonNode> data, bool photos)
    {
        var students = List(2000, i => new JsonObject { ["id"] = "S" + i, ["name"] = "Synthetic student " + i, ["classId"] = "Y1-C" + i % 80,
            [photos ? "photo" : "documents"] = photos ? Copy(data[i % data.Count]) : new JsonArray(new JsonObject { ["name"] = "synthetic.pdf", ["mime"] = "application/pdf", ["data"] = Copy(data[i % data.Count]) }) });
        var attachments = List(2000, i => new JsonObject { ["id"] = "A" + i, ["studentId"] = "S" + i, ["yearId"] = "Y1", ["typeId"] = photos ? "studentPhoto" : "other", ["mime"] = photos ? "image/png" : "application/pdf", ["data"] = Copy(data[i % data.Count]), ["current"] = true, ["status"] = "approved", ["version"] = 1 });
        return new JsonObject {
            ["settings"] = new JsonObject { ["schoolCode"] = School, ["academicYearId"] = "Y1" },
            ["students"] = students, ["studentAttachments292"] = attachments,
            ["staff"] = List(100, i => new JsonObject { ["id"] = "T" + i, ["name"] = "Synthetic staff " + i }),
            ["years"] = new JsonArray(), ["classes"] = new JsonArray(), ["classSubjects"] = new JsonArray(), ["timetable"] = new JsonArray(),
            ["v12"] = new JsonObject { ["operationCount"] = 0, ["yearSnapshots"] = new JsonArray(), ["studentYears"] = new JsonArray(), ["yearArchives"] = new JsonArray() },
            ["_localSync302"] = new JsonObject { ["schoolId"] = School, ["endpoint"] = "https://127.0.0.1:7463/api/sync", ["revision"] = 0, ["changes"] = new JsonArray(), ["baseDatabase"] = new JsonObject { ["settings"] = new JsonObject { ["schoolCode"] = School }, ["students"] = Copy(students), ["studentAttachments292"] = Copy(attachments) } },
            ["_localSyncAck317"] = new JsonObject { ["version"] = 1, ["schoolId"] = School, ["endpoint"] = "https://127.0.0.1:7463/api/sync", ["operations"] = new JsonArray(), ["groups"] = new JsonArray(), ["history"] = new JsonArray() }
        };
    }
    private static void Year(JsonObject d, int year)
    {
        string id = "Y" + year;
        d["settings"]!["academicYearId"] = id; d["v12"]!["operationCount"] = year;
        d["years"]!.AsArray().Add(new JsonObject { ["id"] = id, ["closed"] = true, ["name"] = "Synthetic year " + year });
        var classes = List(80, i => new JsonObject { ["id"] = id + "-C" + i, ["yearId"] = id, ["name"] = "Class " + i });
        var subjects = List(960, i => new JsonObject { ["id"] = id + "-CS" + i, ["yearId"] = id, ["classId"] = id + "-C" + i % 80, ["subjectId"] = "SUB" + i % 12 });
        var timetable = List(2400, i => new JsonObject { ["id"] = id + "-TT" + i, ["yearId"] = id, ["classId"] = id + "-C" + i % 80, ["subjectId"] = "SUB" + i % 12, ["day"] = i % 5, ["period"] = i % 6 });
        foreach (var row in classes) d["classes"]!.AsArray().Add(Copy(row!));
        foreach (var row in subjects) d["classSubjects"]!.AsArray().Add(Copy(row!));
        foreach (var row in timetable) d["timetable"]!.AsArray().Add(Copy(row!));
        d["v12"]!["yearSnapshots"]!.AsArray().Add(new JsonObject { ["id"] = "SNP-" + id, ["yearId"] = id, ["storageScope453"] = "source-year", ["classes"] = classes, ["classSubjects"] = subjects, ["timetable"] = timetable, ["staff"] = Copy(d["staff"]!), ["studentRoster"] = List(2000, i => new JsonObject { ["id"] = "S" + i, ["classId"] = id + "-C" + i % 80 }) });
        foreach (var row in List(2000, i => new JsonObject { ["id"] = id + "-S" + i, ["studentId"] = "S" + i, ["yearId"] = id, ["classId"] = id + "-C" + i % 80 })) d["v12"]!["studentYears"]!.AsArray().Add(row!.DeepClone());
        d["v12"]!["yearArchives"]!.AsArray().Add(new JsonObject { ["id"] = "ARCH-" + id, ["yearId"] = id, ["monthlyAssessments"] = List(2000, i => new JsonObject { ["id"] = id + "-G" + i, ["yearId"] = id, ["studentId"] = "S" + i, ["mark"] = i % 101 }) });
    }
    private static (long Budget, int References) Budget(string path)
    {
        using var c = Open(path); using var q = c.CreateCommand(); q.CommandText = "SELECT payload_json FROM workspace_snapshot WHERE slot=1"; var rootBytes = (byte[])q.ExecuteScalar()!;
        var blobs = new Dictionary<string,long>(); using (var b = c.CreateCommand()) { b.CommandText = "SELECT sha256,bytes FROM workspace_blobs303"; using var r = b.ExecuteReader(); while (r.Read()) blobs[r.GetString(0)] = r.GetInt64(1); }
        long total = rootBytes.LongLength; int references = 0;
        void Visit(JsonElement value, bool parts)
        {
            if (value.ValueKind == JsonValueKind.Object)
            {
                int count = value.GetPropertyCount();
                if (parts && count == 1 && value.TryGetProperty("$schoolPart311", out var one)) { Part(one.GetString()!); return; }
                if (parts && count == 2 && value.TryGetProperty("$schoolArray311", out var ids)) { foreach (var id in ids.EnumerateArray()) Part(id.GetString()!); return; }
                if (count == 1 && value.TryGetProperty("$schoolBlob303", out var blob)) { total += blobs[blob.GetString()!]; references++; return; }
                foreach (var property in value.EnumerateObject()) Visit(property.Value, parts);
            }
            else if (value.ValueKind == JsonValueKind.Array) foreach (var row in value.EnumerateArray()) Visit(row, parts);
        }
        void Part(string hash)
        {
            using var p = c.CreateCommand(); p.CommandText = "SELECT bytes,data_gzip FROM workspace_parts311 WHERE sha256=$sha"; p.Parameters.AddWithValue("$sha", hash); using var r = p.ExecuteReader(); if (!r.Read()) throw new Exception("Missing synthetic page");
            total += r.GetInt64(0); var compressed = (byte[])r[1]; r.Close(); using var input = new MemoryStream(compressed); using var gzip = new GZipStream(input, CompressionMode.Decompress); using var output = new MemoryStream(); gzip.CopyTo(output); using var content = JsonDocument.Parse(output.ToArray()); Visit(content.RootElement, false);
        }
        using var root = JsonDocument.Parse(rootBytes); Visit(root.RootElement.GetProperty("database"), true); return (total, references);
    }
    private static int DataReferences(byte[] json)
    {
        var reader = new Utf8JsonReader(json); int count = 0;
        while (reader.Read()) if (reader.TokenType == JsonTokenType.String && reader.ValueSpan.StartsWith("data:"u8)) count++;
        return count;
    }
    private static void FailsBudget(string path, long maximum, string name)
    {
        var hash = SnapshotHash(path); var size = DirectoryBytes(Path.GetDirectoryName(path)!); bool failed = false;
        try { _ = SchoolSqliteWorkspaceStore.TryReadForUi447(path, maximum); }
        catch (IOException e) { failed = e.GetType().Name == "HydrationLimit387Exception"; }
        Check(failed, name + " raises bounded hydration IOException"); Check(SnapshotHash(path) == hash && DirectoryBytes(Path.GetDirectoryName(path)!) == size, name + " leaves current data and files intact");
    }
    public static int Main(string[] args)
    {
        Area = Path.GetFullPath(args[0]); var imagesFile = Path.GetFullPath(args[1]); Directory.CreateDirectory(Area);
        if (Directory.EnumerateFiles(Area, "*.db3").Any()) throw new Exception("Refusing to reuse a fixture database");
        if (!File.Exists(imagesFile)) GenerateImages(imagesFile);
        if (args.Length == 3 && args[2] == "--legacy-blobs")
        {
            var dbPath = Path.Combine(Area, "legacy.db3");
            var legacyDocs = new JsonArray();
            for (int i = 0; i < 130; i++)
                legacyDocs.Add("data:application/pdf;base64," + Convert.ToBase64String(Encoding.UTF8.GetBytes("%PDF-" + i)));
            var snapshot = Bytes(new JsonObject { ["docs"] = legacyDocs });
            SchoolSqliteWorkspaceStore.Save(dbPath, snapshot, School, false, "1");
            using var db = new SqliteConnection("Data Source=" + dbPath);
            db.Open();
            var files = Directory.GetFiles(SchoolSqliteWorkspaceStore.DocumentsDirectory(dbPath));
            Check(files.Length == 130, "legacy fixture count");
            foreach (var path in files)
            {
                using var q = db.CreateCommand();
                q.CommandText = "UPDATE workspace_blobs303 SET data_gzip=$data WHERE sha256=$sha";
                q.Parameters.AddWithValue("$data", File.ReadAllBytes(path));
                q.Parameters.AddWithValue("$sha", Path.GetFileNameWithoutExtension(path));
                Check(q.ExecuteNonQuery() == 1, "fixture matched metadata");
                File.Delete(path);
            }
            // Stop the transaction on the first row of its second page, after its file was published.
            var beforeMigration = SnapshotHash(dbPath);
            using (var fault = db.CreateCommand())
            {
                fault.CommandText = """
                    CREATE TRIGGER synthetic_stop_migration BEFORE UPDATE OF data_gzip ON workspace_blobs303
                    WHEN length(NEW.data_gzip)=0 AND
                      (SELECT count(*) FROM workspace_blobs303 WHERE length(data_gzip)=0)=64
                    BEGIN SELECT RAISE(ABORT,'synthetic migration interruption'); END;
                    """;
                fault.ExecuteNonQuery();
            }
            try
            {
                SchoolSqliteWorkspaceStore.Save(dbPath, Bytes(new JsonObject { ["docs"] = new JsonArray() }), School, false, "2");
                throw new Exception("Expected injected migration interruption");
            }
            catch (SqliteException ex) when (ex.SqliteErrorCode == 19 && ex.Message.Contains("synthetic migration interruption")) { }
            Check(SnapshotHash(dbPath) == beforeMigration, "interruption kept the original snapshot");
            Check(Scalar(db,"SELECT COUNT(*) FROM workspace_blobs303 WHERE length(data_gzip)>0")==130, "interruption kept every inline original");
            Check(files.Count(File.Exists)==65, "verified external copies survived the SQLite rollback");
            using (var clear = db.CreateCommand())
            {
                clear.CommandText = "DROP TRIGGER synthetic_stop_migration";
                clear.ExecuteNonQuery();
            }
            // Exercise legacy blobs via an unrelated new snapshot, without rewriting these files first.
            SchoolSqliteWorkspaceStore.Save(dbPath, Bytes(new JsonObject { ["docs"] = new JsonArray() }), School, false, "2");
            Check(Scalar(db,"SELECT COUNT(*) FROM workspace_blobs303 WHERE length(data_gzip)>0") == 0, "inline blobs migrated");
            foreach (var path in files)
            {
                using var source = File.OpenRead(path);
                using var gz = new GZipStream(source,CompressionMode.Decompress);
                Check(Convert.ToHexString(SHA256.HashData(gz)).Equals(Path.GetFileNameWithoutExtension(path), StringComparison.OrdinalIgnoreCase), "external blob digest");
            }
            Console.WriteLine("Verified migration of 130 inline documents across three pages.");
            return 0;
        }
        bool fiveYearDocuments = args.Length == 3 && args[2] == "--five-year-documents";
        int documentYears = fiveYearDocuments ? 5 : 3;
        var documentData = new List<JsonNode>(); var random = new Random(453);
        for (int i = 0; i < 2000; i++) { var bytes = new byte[1024]; random.NextBytes(bytes); "%PDF-1.4\n"u8.CopyTo(bytes); documentData.Add(JsonValue.Create("data:application/pdf;base64," + Convert.ToBase64String(bytes))!); }
        var data = Model(documentData, false); var database = Path.Combine(Area, "synthetic-2000-documents.db3"); var states = new List<object>();
        for (int year = 1; year <= documentYears; year++)
        {
            Year(data, year); var input = Bytes(data); var timer = Stopwatch.StartNew(); SchoolSqliteWorkspaceStore.Save(database, input, School, false, year.ToString()); timer.Stop();
            var read = SchoolSqliteWorkspaceStore.TryReadForUi447(database, Android)!;
            Check(read.Seed is not null && JsonNode.DeepEquals(JsonNode.Parse(read.JsonBytes), data), "document year " + year + " exact round trip with startup manifest");
            Check(Directory.EnumerateFiles(SchoolSqliteWorkspaceStore.DocumentsDirectory(database)).Count() == 2000, "document year " + year + " keeps exactly 2000 unique files");
            states.Add(new { year, inputJsonBytes = input.LongLength, startupJsonBytes = read.JsonBytes.LongLength, saveMilliseconds = timer.ElapsedMilliseconds, metrics = Metrics(database) });
        }
        Check(SchoolSqliteWorkspaceStore.QuickCheck(database) == "ok", "synthetic database quick_check ok");
        var budget = Budget(database); Check(budget.References == 8000, "2000 unique documents have four retained references each");
        FailsBudget(database, budget.Budget - 1, "exact reference budget minus one");
        Check(SchoolSqliteWorkspaceStore.TryReadForUi447(database, Math.Max(budget.Budget, Bytes(data).LongLength)) is not null, "exact calculated budget reads without raising default limits");
        var currentHash = SnapshotHash(database); var backup = SchoolSqliteWorkspaceStore.ReadCommittedBackup403(database, School, Android);
        Check(backup.Count == documentYears && SchoolSqliteWorkspaceStore.ReadBackupCount403(database, School, Android) == documentYears, "backup count belongs to committed year state");
        var encoded = BackupCodec.Encode(backup.Bytes); var decoded = BackupCodec.DecodeStream411(new MemoryStream(encoded), Android);
        Check(decoded.AsSpan().SequenceEqual(backup.Bytes), "portable encrypted document backup round trip");
        var restore = Path.Combine(Area, "restored-2000-documents.db3"); SchoolSqliteWorkspaceStore.Save(restore, decoded, School, false, "restored");
        Check(JsonNode.DeepEquals(JsonNode.Parse(SchoolSqliteWorkspaceStore.TryRead(restore, Android)!), data), "restored 2000 document records and data match exactly");
        Check(Directory.EnumerateFiles(SchoolSqliteWorkspaceStore.DocumentsDirectory(restore)).Count() == 2000, "restored unique document folder is complete");
        Check(SnapshotHash(database) == currentHash, "backup restore does not change original database");
        var documentResult = new { students = 2000, uniqueSyntheticDocumentBytes = 2000 * 1024, years = states, logicalDocumentReferences = budget.References, hydrationChargeBytes = budget.Budget, encodedBackupBytes = encoded.LongLength, restored = Metrics(restore) };
        if (fiveYearDocuments)
        {
            Console.WriteLine(JsonSerializer.Serialize(new { documentResult, checks = Checks.Count }));
            return 0;
        }
        data = null!; backup = default; encoded = null!; decoded = null!; documentData.Clear(); GC.Collect(); GC.WaitForPendingFinalizers();

        var images = JsonNode.Parse(File.ReadAllBytes(imagesFile))!.AsArray();
        var imageBytes = images.Sum(x => Convert.FromBase64String(x!["data"]!.GetValue<string>().Split(',')[1]).LongLength);
        Check(imageBytes <= 2L * 1024 * 1024, "realistic PNG sample bytes within two MiB unique budget");
        var imageStrings = images.Select(x => x!["data"]!.GetValue<string>()).ToArray();
        Check(imageStrings.All(s => { var b = Convert.FromBase64String(s.Split(',')[1]); return b.AsSpan(0, 8).SequenceEqual(new byte[] { 137, 80, 78, 71, 13, 10, 26, 10 }) && BinaryPrimitives.ReadInt32BigEndian(b.AsSpan(16, 4)) == 320 && BinaryPrimitives.ReadInt32BigEndian(b.AsSpan(20, 4)) == 400; }), "realistic samples are PNG-encoded 320 by 400 fixture images");
        var photoDatabase = Path.Combine(Area, "synthetic-2000-photos.db3");
        var seed = new JsonObject { ["settings"] = new JsonObject { ["schoolCode"] = School }, ["seedImages"] = new JsonArray(imageStrings.Select(x => (JsonNode)JsonValue.Create(x)!).ToArray()) };
        SchoolSqliteWorkspaceStore.Save(photoDatabase, Bytes(seed), School, false, "images");
        var references = imageStrings.Select(s => (JsonNode)new JsonObject { ["$schoolBlob303"] = Hash(Encoding.UTF8.GetBytes(s)) }).ToArray();
        var photoData = Model(references, true); var photoStates = new List<object>();
        for (int year = 1; year <= 3; year++) { Year(photoData, year); SchoolSqliteWorkspaceStore.Save(photoDatabase, Bytes(photoData), School, false, "photos-" + year); photoStates.Add(new { year, compactInputBytes = Bytes(photoData).LongLength, metrics = Metrics(photoDatabase) }); }
        var photoBudget = Budget(photoDatabase); Check(photoBudget.References == 8000, "2000 realistic photos retain four logical references each");
        Check(photoBudget.Budget < Windows, "realistic 2000-photo profile fits existing Windows hydration budget");
        if (photoBudget.Budget > Android) FailsBudget(photoDatabase, Android, "2000-photo profile on Android limit");
        var photoBefore = SnapshotHash(photoDatabase); var photoTimer = Stopwatch.StartNew(); var photoRead = SchoolSqliteWorkspaceStore.TryReadForUi447(photoDatabase, Windows)!; photoTimer.Stop();
        Check(photoRead.Seed is not null && DataReferences(photoRead.JsonBytes) == 8000, "actual Windows startup decodes all 8000 image references for 2000 students");
        var photoHash = Hash(photoRead.JsonBytes); var photoDecodedBytes = photoRead.JsonBytes.LongLength; photoRead = null!; GC.Collect(); GC.WaitForPendingFinalizers();
        var photoBackup = SchoolSqliteWorkspaceStore.ReadCommittedBackup403(photoDatabase, School, Windows);
        Check(photoBackup.Count == 3 && Hash(photoBackup.Bytes) == photoHash, "realistic photo backup matches the exact committed UI data");
        var photoBackupBytes = photoBackup.Bytes.LongLength; photoBackup = default; GC.Collect(); GC.WaitForPendingFinalizers();
        Check(SnapshotHash(photoDatabase) == photoBefore, "photo startup and backup leave source snapshot unchanged");
        var photoResult = new { students = 2000, validPngSamples = images.Count, width = 320, height = 400, uniqueImageBytes = imageBytes, meanImageBytes = imageBytes / (double)images.Count, logicalImageReferences = photoBudget.References, sharedSamplesDeliberate = true, years = photoStates, hydrationChargeBytes = photoBudget.Budget, startupJsonBytes = photoDecodedBytes, startupReadMilliseconds = photoTimer.ElapsedMilliseconds, backupJsonBytes = photoBackupBytes, androidBudgetBytes = Android, windowsBudgetBytes = Windows, androidFits = photoBudget.Budget <= Android, windowsFits = photoBudget.Budget <= Windows };
        var fixtureBytes = DirectoryBytes(Area); Check(fixtureBytes <= 30L * 1024 * 1024, "all synthetic databases and external folders remain within 30 MiB disk budget");
        var result = new { ok = true, syntheticOnly = true, productionDataRead = false, productionDataChanged = false, checkCount = Checks.Count, checks = Checks, uniqueDocuments = documentResult, realisticImages = photoResult, fixtureBytes, fixture = Area, scope = "Native storage, hydration and backup; business year-close replay is covered separately by YearSnapshot453 and existing wizard/native witness tests. PNG samples are repeated to bound disk usage; the distinct-document profile separately exercises 2000 files." };
        var output = Path.Combine(Path.GetDirectoryName(Area)!, "STORAGE_CAPACITY453.json"); File.WriteAllText(output, JsonSerializer.Serialize(result, new JsonSerializerOptions(Options) { WriteIndented = true }));
        Console.WriteLine(JsonSerializer.Serialize(new { ok = true, checkCount = Checks.Count, fixtureBytes, docBudget = budget.Budget, photoBudget = photoBudget.Budget, photoStartupBytes = photoDecodedBytes, photoReadMs = photoTimer.ElapsedMilliseconds, output })); return 0;
    }
}
