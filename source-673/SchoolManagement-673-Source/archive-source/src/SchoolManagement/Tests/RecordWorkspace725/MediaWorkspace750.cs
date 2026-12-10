using System.Diagnostics;
using System.IO.Compression;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;

namespace SchoolManagement.Mobile;

internal static partial class SchoolSqliteWorkspaceStore
{
    // Creates the same on-disk workspace for repeated measurements across revisions.
    // One document at a time keeps fixture construction independent of total size.
    internal static void CreateMediaFixture750(string path, int kib, bool embedded)
    {
        if (kib is < 1 or > 2048) throw new ArgumentOutOfRangeException(nameof(kib));
        if (Directory.Exists(DocumentsDirectory(path))) throw new IOException("Fixture directory already exists.");
        using (new FileStream(path,FileMode.CreateNew)) { }
        using var db = Open(path);
        EnsureSchema(db);
        using var tx = db.BeginTransaction();
        var rows = new JsonArray();
        var random = new Random(750);
        var binary = new byte[kib * 1024];
        const string school = "SCH-MEDIA750";
        for (int i = 0; i < 512; i++)
        {
            random.NextBytes(binary);
            var data = kib == 1 && i == 0
                ? Encoding.UTF8.GetBytes(new string('a', 65535) + "🏫مدرسة\n\"\\")
                : Encoding.ASCII.GetBytes("data:image/jpeg;base64," + Convert.ToBase64String(binary));
            var sha = Hash(data);
            StoreDocument(db, sha, data);
            using var insert = PartsCommand403(db, tx,
                "INSERT INTO workspace_blobs303(sha256,bytes,data_gzip) VALUES($sha,$bytes,$empty)",
                ("$sha",sha), ("$bytes",data.Length), ("$empty",Array.Empty<byte>()));
            insert.ExecuteNonQuery();
            rows.Add(new JsonObject { ["id"] = i + 1, ["data"] = new JsonObject { ["$schoolBlob303"] = sha } });
        }
        var source = new JsonObject { ["settings"] = new JsonObject { ["schoolCode"] = school },
            ["studentAttachments292"] = rows };
        var manifest = new JsonObject { ["$schoolSnapshot303"] = 1, ["$schoolStorage311"] = 1,
            ["database"] = PackSections311(db, tx, source) };
        CommitSnapshot403(db, tx, Encoding.UTF8.GetBytes(manifest.ToJsonString(CompactOptions)),
            "{}"u8.ToArray(), school, false, "media-fixture");
        tx.Commit();
        if (embedded)
        {
            // CommitSnapshot externalizes legacy blobs. Re-create their historical
            // layout afterwards, so the read test really uses SQLite blob streams.
            var files = Directory.GetFiles(DocumentsDirectory(path), "*.gz");
            using var legacy = db.BeginTransaction();
            foreach (var file in files)
            {
                using var update = PartsCommand403(db, legacy,
                    "UPDATE workspace_blobs303 SET data_gzip=$data WHERE sha256=$sha",
                    ("$data",File.ReadAllBytes(file)), ("$sha",Path.GetFileNameWithoutExtension(file)));
                if (update.ExecuteNonQuery() != 1) throw new InvalidDataException("Unknown fixture document.");
            }
            legacy.Commit();
            foreach (var file in files) File.Delete(file);
        }
    }

    internal static void CheckPagedMedia750(string root, Action<bool,string> check, Action<Action,string> rejects)
    {
        var path = Path.Combine(root, "paged-media.db3");
        CreateMediaFixture750(path, 1, false);
        var expanded = TryReadForUi447(path, 8 * 1024 * 1024, true)!;
        long work = 0;
        var paged = TryReadForUi447(path, 8 * 1024 * 1024, true, n => work += n, projectArrays725:true)!;
        var expectedSeed = JsonSerializer.SerializeToNode(expanded.Seed)!;
        var projectedSeed = JsonSerializer.SerializeToNode(paged.Seed)!;
        foreach (var entry in projectedSeed["manifest"]!["entries"]!.AsArray())
            entry!.AsObject().Remove("storedParts725"); // Only the paged UI needs physical addresses.
        check(JsonNode.DeepEquals(expectedSeed, projectedSeed),
            "paged media preserves the original save receipt and logical page hashes including escaped Unicode");
        check(paged.LazyTextProofs724!.Count == 512 && paged.LazyTextProofs724.All(
            item => expanded.LazyTextProofs724![item.Key] == item.Value),
            "paged verification produces the same text proofs as independent media verification");
        check(work == paged.LazyBlobs723!.Values.Sum() + paged.LazyArrays725!.Values.Sum(page => page.Bytes),
            "first open reads each unique fixture body once, including its logical hash and text proof");

        var sha = paged.LazyBlobs723.Keys.First();
        var changed = new byte[checked((int)paged.LazyBlobs723[sha])];
        var filename = Path.Combine(DocumentsDirectory(path), sha + ".gz");
        using (var file = File.Create(filename))
        using (var gzip = new GZipStream(file, CompressionLevel.Fastest)) gzip.Write(changed);
        rejects(() => TryReadForUi447(path, 8 * 1024 * 1024, true, projectArrays725:true),
            "a valid gzip file with the correct byte length but different content cannot open a school");
    }

    internal static void CheckMediaSave750(string path)
    {
        const string school = "SCH-MEDIA750";
        var before = TryReadForUi447(path, 8 * 1024 * 1024, true, projectArrays725:true)!;
        if (before.Seed?.receipt.schoolId != school || before.Seed.receipt.sequence != "media-fixture")
            throw new InvalidDataException("This check requires an unused synthetic media fixture.");
        var settings = JsonNode.Parse(before.JsonBytes)!["settings"]!.DeepClone();
        settings["schoolName"] = "Edited synthetic school";
        var request = new JsonObject { ["version"] = 1, ["requestId"] = "MEDIA750-SAVE",
            ["baseSha"] = before.Seed.receipt.sha, ["schoolId"] = school, ["isDemo"] = false,
            ["changes"] = new JsonArray(new JsonObject { ["kind"] = "replace", ["path"] = new JsonArray("settings"),
                ["json"] = settings.ToJsonString() }) };
        var bytes = JsonSerializer.SerializeToUtf8Bytes(request);
        bool Context(JsonElement root) => root.GetProperty("settings").GetProperty("schoolCode").GetString() == school;
        var watch = Stopwatch.StartNew();
        var receipt = SaveParts403(path, bytes, school, false, "media-edit", Context);
        watch.Stop();
        var retry = SaveParts403(path, bytes, school, false, "media-edit", Context);
        var after = TryReadForUi447(path, 8 * 1024 * 1024, true, projectArrays725:true)!;
        if (!retry.AlreadyApplied || after.Seed?.receipt.sha != receipt.Sha || receipt.Sha != retry.Sha ||
            !JsonNode.DeepEquals(settings, JsonNode.Parse(after.JsonBytes)!["settings"]) ||
            !after.LazyArrays725!.SequenceEqual(before.LazyArrays725!) ||
            !after.LazyTextProofs724!.SequenceEqual(before.LazyTextProofs724!))
            throw new InvalidDataException("Save, retry, reopen or attachment parity failed.");
        Console.WriteLine(JsonSerializer.Serialize(new { ok = true, mediaBytes = after.LazyBlobs723!.Values.Sum(),
            saveMs = Math.Round(watch.Elapsed.TotalMilliseconds,1), requestBytes = bytes.Length, retry.AlreadyApplied }));
    }

    internal static void MeasureMediaOpen750(string path)
    {
        long progress = 0;
        var watch = Stopwatch.StartNew();
        var result = TryReadForUi447(path, 8 * 1024 * 1024, true, n => progress += n, projectArrays725:true)
            ?? throw new InvalidDataException("Missing fixture.");
        watch.Stop();
        if (result.Seed is null || result.LazyArrays725?.Count != 4 || result.LazyTextProofs724?.Count != 512)
            throw new InvalidDataException("Incomplete UI projection or verification.");
        var pages = result.LazyArrays725.OrderBy(p => p.Key, StringComparer.Ordinal);
        var text = result.LazyTextProofs724.OrderBy(p => p.Key, StringComparer.Ordinal);
        Console.WriteLine(JsonSerializer.Serialize(new {
            databaseBytes = new FileInfo(path).Length,
            documentFilesBytes = Directory.Exists(DocumentsDirectory(path))
                ? Directory.GetFiles(DocumentsDirectory(path)).Sum(file => new FileInfo(file).Length) : 0,
            mediaBytes = result.LazyBlobs723!.Values.Sum(), processedBytes = progress,
            elapsedMs = Math.Round(watch.Elapsed.TotalMilliseconds, 1), uiBytes = result.JsonBytes.Length,
            receipt = result.Seed.receipt.sha, pages = Hash(JsonSerializer.SerializeToUtf8Bytes(pages)),
            proofs = Hash(JsonSerializer.SerializeToUtf8Bytes(text)), projected = Hash(result.JsonBytes)
        }));
    }
}
