using System;
using System.IO;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using System.Text.RegularExpressions;
using Microsoft.Data.Sqlite;

namespace SchoolManagement.Mobile;

internal static partial class SchoolSqliteWorkspaceStore
{
    // Captured from the committed SQLite view, including receipts not currently
    // projected into the browser journal. No status or original payload changes.
    internal static byte[] CaptureRestoreOutbox512(string databasePath, string school, string endpoint, long maximum)
    {
        using var db = OpenBackup403(databasePath);
        using var tx = db.BeginTransaction(deferred: true);
        var bytes = CaptureRestoreOutbox512(db, tx, school, endpoint, maximum);
        tx.Commit();
        return bytes;
    }

    private static byte[] CaptureRestoreOutbox512(SqliteConnection db, SqliteTransaction tx, string school, string endpoint, long maximum)
    {
        string snapshotHash;
        using (var command = PartsCommand403(db, tx, "SELECT sha256,school_id,is_demo,payload_json FROM workspace_snapshot WHERE slot=1"))
        using (var row = command.ExecuteReader())
        {
            if (!row.Read() || row.GetString(1) != school || row.GetInt32(2) != 0 || Hash((byte[])row[3]) != row.GetString(0))
                throw new InvalidDataException("لم تثبت لقطة المدرسة الحالية لحفظ طابورها؛ لم تُستبدل البيانات.");
            snapshotHash = row.GetString(0);
        }
        using var output = new MemoryStream();
        using var writer = new Utf8JsonWriter(output);
        writer.WriteStartObject(); writer.WriteNumber("format", 512); writer.WriteString("schoolId", school);
        writer.WriteString("endpoint", endpoint); writer.WriteString("workspaceSha512", snapshotHash);
        foreach (var table in new[] { "SyncAckOutbox317", "SyncOutbox", "SyncState" })
        {
            writer.WritePropertyName(table); writer.WriteStartArray();
            using var command = PartsCommand403(db, tx, "SELECT * FROM " + table + " WHERE school_id=$school ORDER BY endpoint" +
                (table == "SyncState" ? "" : ",operation_id"), ("$school", school));
            using var reader = command.ExecuteReader();
            while (reader.Read())
            {
                writer.WriteStartObject();
                for (int field = 0; field < reader.FieldCount; field++)
                {
                    writer.WritePropertyName(reader.GetName(field));
                    var value = reader.GetValue(field);
                    if (value is DBNull) writer.WriteNullValue();
                    else if (value is byte[] binary) writer.WriteBase64StringValue(binary);
                    else if (value is long number) writer.WriteNumberValue(number);
                    else if (value is double real) writer.WriteNumberValue(real);
                    else writer.WriteStringValue(Convert.ToString(value, System.Globalization.CultureInfo.InvariantCulture));
                }
                writer.WriteEndObject(); writer.Flush();
                if (output.Length > maximum) throw new InvalidDataException("حجم طابور النسخة يتجاوز حد النسخ المتاح؛ بقيت البيانات الأصلية محفوظة.");
            }
            writer.WriteEndArray();
        }
        // Legacy payloads can refer to content-addressed SQLite pages/blobs.
        // Keep both their exact stored bytes above and a portable expansion.
        writer.WritePropertyName("portableLegacyChanges512"); writer.WriteStartArray();
        var legacy = new System.Collections.Generic.List<(string Id, byte[] Payload)>();
        using (var query = PartsCommand403(db, tx, "SELECT operation_id,payload_json FROM SyncOutbox WHERE school_id=$school ORDER BY endpoint,operation_id", ("$school", school)))
        using (var reader = query.ExecuteReader()) while (reader.Read()) legacy.Add((reader.GetString(0), (byte[])reader[1]));
        var budget = new HydrationBudget387(maximum);
        foreach (var row in legacy)
        {
            var envelope = new JsonObject { ["$schoolSnapshot303"] = 1, ["$schoolStorage311"] = 1,
                ["database"] = new JsonObject { ["change"] = JsonNode.Parse(row.Payload) } };
            var decoded = DecodeStorage403(db, Encoding.UTF8.GetBytes(envelope.ToJsonString()), budget, maximum, tx);
            try
            {
                using var json = JsonDocument.Parse(decoded);
                writer.WriteStartObject(); writer.WriteString("operationId", row.Id); writer.WritePropertyName("change");
                json.RootElement.GetProperty("change").WriteTo(writer); writer.WriteEndObject(); writer.Flush();
                if (output.Length > maximum) throw new InvalidDataException("حجم نسخة الطابور بعد استكمال المرفقات يتجاوز حد الجهاز.");
            }
            finally { CryptographicOperations.ZeroMemory(decoded); }
        }
        writer.WriteEndArray(); writer.WriteEndObject(); writer.Flush();
        return output.ToArray();
    }

    // Called inside the same transaction that publishes the new workspace,
    // baseline and empty active browser queue. A crash commits all or none.
    private static void CommitRestoreQuarantine512(SqliteConnection db, SqliteTransaction tx, byte[] encoded, string school, bool demo)
    {
        var envelope = JsonNode.Parse(encoded)!.AsObject();
        var root = envelope["$schoolSnapshot303"] is null ? envelope : envelope["database"]!.AsObject();
        if (root["_localSyncV2"] is not JsonObject local) return;
        var projection = new JsonObject { ["$schoolSnapshot303"] = 1, ["$schoolStorage311"] = 1,
            ["database"] = new JsonObject { ["_localSyncV2"] = local.DeepClone() } };
        using var document = JsonDocument.Parse(ExpandSnapshot311(db, tx, Encoding.UTF8.GetBytes(projection.ToJsonString())));
        var data = document.RootElement.GetProperty("database"); var state = data.GetProperty("_localSyncV2");
        var rollback = state.TryGetProperty("rollbackRestore512", out var rollbackMarker);
        if (!rollback && !state.TryGetProperty("authoritativeRestore512", out _)) return;
        if (demo) throw new InvalidDataException("لا يمكن اعتماد استعادة خادم داخل مساحة تجريبية.");
        var marker = rollback ? rollbackMarker : state.GetProperty("authoritativeRestore512");
        string Text(string name) => marker.TryGetProperty(name, out var item) && item.ValueKind == JsonValueKind.String ? item.GetString()! : "";
        var id = Text("restoreId"); var backup = Text("backupId"); var endpoint = Text("endpoint");
        if (!Regex.IsMatch(id, "^Approved489-[0-9]{8}-[0-9]{6}-[a-f0-9]{32}$", RegexOptions.CultureInvariant)
            || id != backup || Text("schoolId") != school || Text("userId").Length == 0
            || !Uri.TryCreate(endpoint, UriKind.Absolute, out var uri) || uri.Scheme != Uri.UriSchemeHttps
            || !marker.TryGetProperty("revision", out var revisionNode) || !revisionNode.TryGetInt64(out var revision) || revision < 0)
            throw new InvalidDataException("قرار الاستعادة لا يطابق المدرسة أو نسخة الرجوع.");
        byte[]? previousSnapshot;
        using (var current = PartsCommand403(db, tx, "SELECT payload_json FROM workspace_snapshot WHERE slot=1"))
            previousSnapshot = current.ExecuteScalar() as byte[];
        // Importing a complete backup into a new separate database cannot
        // replace older local work. Its historical restore marker is not a new
        // restore command and does not require files in the original directory.
        if (previousSnapshot is null) return;
        var previousEnvelope = JsonNode.Parse(previousSnapshot)!;
        var previousRoot = previousEnvelope["$schoolSnapshot303"] is null ? previousEnvelope : previousEnvelope["database"]!;
        var previousProjection = new JsonObject { ["$schoolSnapshot303"] = 1, ["$schoolStorage311"] = 1,
            ["database"] = new JsonObject { ["_localSyncV2"] = previousRoot["_localSyncV2"]?.DeepClone() } };
        var previousData = JsonNode.Parse(ExpandSnapshot311(db, tx, Encoding.UTF8.GetBytes(previousProjection.ToJsonString())))!["database"]!;
        var markerName = rollback ? "rollbackRestore512" : "authoritativeRestore512";
        if (JsonNode.DeepEquals(previousData["_localSyncV2"]?[markerName], JsonNode.Parse(marker.GetRawText())))
            return; // An unchanged historical marker is not a new restore command.
        if (rollback)
        {
            // A save refusal must not turn the compensating write into an
            // unconditional overwrite of work committed by another window.
            var beforeHash = Text("workspaceSha512"); var currentHash = Hash(previousSnapshot); string? appliedHash = null;
            using (var exists = PartsCommand403(db, tx, "SELECT count(*) FROM sqlite_master WHERE type='table' AND name='workspace_restore_quarantine512'"))
            {
                if (Convert.ToInt64(exists.ExecuteScalar()) != 0)
                {
                    using var prior = PartsCommand403(db, tx, "SELECT after_snapshot_sha256 FROM workspace_restore_quarantine512 WHERE restore_id=$id AND school_id=$school AND endpoint=$endpoint AND before_snapshot_sha256=$before AND backup_sha256=$backup", ("$id", id), ("$school", school), ("$endpoint", endpoint), ("$before", beforeHash), ("$backup", Text("backupSha256")));
                    appliedHash = prior.ExecuteScalar() as string;
                }
            }
            if (!Regex.IsMatch(beforeHash, "^[a-f0-9]{64}$", RegexOptions.CultureInvariant)
                || currentHash != beforeHash && currentHash != appliedHash)
                throw new InvalidDataException("تغيرت قاعدة الجهاز بعد المعاينة؛ لم يُكتب رجوع قديم فوق البيانات الأحدث. أعد فتح مساحة المدرسة لتحميل آخر حفظ محلي.");
            return;
        }
        using (var schema = PartsCommand403(db, tx, """
            CREATE TABLE IF NOT EXISTS workspace_restore_quarantine512(
                restore_id TEXT PRIMARY KEY,school_id TEXT NOT NULL,endpoint TEXT NOT NULL,
                server_revision INTEGER NOT NULL,backup_sha256 TEXT NOT NULL,outbox_sha256 TEXT NOT NULL,
                before_snapshot_sha256 TEXT NOT NULL,after_snapshot_sha256 TEXT NOT NULL,outbox_json BLOB NOT NULL,committed_utc TEXT NOT NULL);
            """)) schema.ExecuteNonQuery();
        using (var prior = PartsCommand403(db, tx, "SELECT school_id,endpoint,server_revision,backup_sha256,outbox_sha256,before_snapshot_sha256 FROM workspace_restore_quarantine512 WHERE restore_id=$id", ("$id", id)))
        using (var row = prior.ExecuteReader())
        {
            if (row.Read())
            {
                if (row.GetString(0) != school || row.GetString(1) != endpoint || row.GetInt64(2) != revision
                    || row.GetString(3) != Text("backupSha256") || row.GetString(4) != Text("outboxSha512") || row.GetString(5) != Text("workspaceSha512"))
                    throw new InvalidDataException("لا يجوز تغيير قرار حجر عمليات محفوظ سابقًا.");
                return; // Future ordinary saves keep the immutable quarantine.
            }
        }
        // Ordinary and streamed saves do not hydrate their whole ACK journal
        // merely to check for a restore marker. A new command requires the
        // empty journal, so this projection is small at the apply boundary.
        var journalProjection = new JsonObject { ["$schoolSnapshot303"] = 1, ["$schoolStorage311"] = 1,
            ["database"] = new JsonObject { ["_localSyncAck317"] = root["_localSyncAck317"]?.DeepClone() } };
        using var journalDocument = JsonDocument.Parse(ExpandSnapshot311(db, tx, Encoding.UTF8.GetBytes(journalProjection.ToJsonString())));
        var journal = journalDocument.RootElement.GetProperty("database").GetProperty("_localSyncAck317");
        if (journal.GetProperty("schoolId").GetString() != school || journal.GetProperty("endpoint").GetString() != endpoint
            || journal.GetProperty("operations").GetArrayLength() != 0 || journal.GetProperty("groups").GetArrayLength() != 0)
            throw new InvalidDataException("لم يُفصل الطابور القديم عن حالة الخادم؛ لم تُعتمد الاستعادة.");
        var preserveLocal570 = marker.TryGetProperty("preserveLocal570", out var preserveNode570) && preserveNode570.ValueKind == JsonValueKind.True;
        // A rebase never substitutes a school snapshot: verify every business
        // field and every attachment reference against the committed original.
        // Compare packed, content-addressed business roots; only the explicit
        // local journal and the server cursor may differ.
        if (preserveLocal570)
        {
            JsonObject Business570(JsonNode document570)
            {
                var value = (document570["$schoolSnapshot303"] is null ? document570 : document570["database"]!).DeepClone().AsObject();
                foreach (var field in new[] { "_localSync302", "_localSyncAck317", "_localSyncV2", "_localDeviceCommands326" }) value.Remove(field);
                // v12 and tenant can themselves be stored as a content part;
                // expand just this business projection before comparing.
                var projection570 = new JsonObject { ["$schoolSnapshot303"] = 1, ["$schoolStorage311"] = 1, ["database"] = value };
                var expanded570 = JsonNode.Parse(ExpandSnapshot311(db, tx, Encoding.UTF8.GetBytes(projection570.ToJsonString()), new HydrationBudget387(512L * 1024 * 1024)))!["database"]!.AsObject();
                if (expanded570["v12"]?["tenant"] is JsonObject tenant570) tenant570.Remove("revision");
                return expanded570;
            }
            if (!JsonNode.DeepEquals(Business570(previousEnvelope), Business570(envelope)))
                throw new InvalidDataException("إصلاح أساس النسخة لا يسمح بتغيير بيانات المدرسة المحلية؛ بقي الأصل محفوظًا.");
        }
        var baseNode = root["_localSync302"] as JsonObject;
        var changes570 = baseNode?["changes"] as JsonArray;
        if (preserveLocal570 && changes570 is null && baseNode?["changes"] is JsonObject packedChanges570)
        {
            var deltaProjection570 = new JsonObject { ["$schoolSnapshot303"] = 1, ["$schoolStorage311"] = 1,
                ["database"] = new JsonObject { ["changes"] = packedChanges570.DeepClone() } };
            changes570 = JsonNode.Parse(ExpandSnapshot311(db, tx, Encoding.UTF8.GetBytes(deltaProjection570.ToJsonString()),
                new HydrationBudget387(512L * 1024 * 1024)))?["database"]?["changes"] as JsonArray;
        }
        if (baseNode?["schoolId"]?.GetValue<string>() != school || baseNode?["endpoint"]?.GetValue<string>() != endpoint
            || baseNode?["revision"]?.GetValue<long>() != revision || changes570 is null || (!preserveLocal570 && changes570.Count != 0))
            throw new InvalidDataException("أساس الاستعادة لا يطابق نسخة الخادم الكاملة أو يحمل عمليات جديدة.");
        var directory = Path.Combine(Path.GetDirectoryName(Path.GetFullPath(db.DataSource))!, "RecoveryBackups387");
        var receiptPath = Path.Combine(directory, backup + ".json"); var archivePath = Path.Combine(directory, backup + ".smrec");
        foreach (var path in new[] { directory, receiptPath, archivePath })
            if (!Path.Exists(path) || (File.GetAttributes(path) & FileAttributes.ReparsePoint) != 0) throw new IOException("نسخة الرجوع المكتملة غير متاحة؛ لم تُستبدل البيانات.");
        if (new FileInfo(receiptPath).Length > 32768) throw new InvalidDataException("فهرس نسخة الرجوع خارج الحد المسموح.");
        using var receiptDocument = JsonDocument.Parse(File.ReadAllBytes(receiptPath)); var receipt = receiptDocument.RootElement;
        if (receipt.GetProperty("BackupId").GetString() != backup || receipt.GetProperty("SchoolId").GetString() != school
            || receipt.GetProperty("Endpoint512").GetString() != endpoint || receipt.GetProperty("UserId").GetString() != Text("userId")
            || receipt.GetProperty("ReviewedRevision").GetInt64() != revision || receipt.GetProperty("Sha256").GetString() != Text("backupSha256")
            || receipt.GetProperty("WorkspaceSha512").GetString() != Text("workspaceSha512") || receipt.GetProperty("OutboxSha512").GetString() != Text("outboxSha512"))
            throw new InvalidDataException("فهرس نسخة الرجوع لا يثبت بيانات المدرسة والطابور المطلوبين.");
        using (var archive = File.OpenRead(archivePath))
            if (archive.Length != receipt.GetProperty("ArchiveBytes").GetInt64()
                || Convert.ToHexString(SHA256.HashData(archive)).ToLowerInvariant() != Text("backupSha256"))
                throw new InvalidDataException("فشلت بصمة نسخة الرجوع؛ بقيت البيانات الحالية كما هي.");
        var outbox = CaptureRestoreOutbox512(db, tx, school, endpoint, 512L * 1024 * 1024);
        try
        {
            if (Hash(outbox) != Text("outboxSha512")) throw new InvalidDataException("تغيرت البيانات أو الطابور منذ نسخة الرجوع؛ أعد معاينة الاستعادة.");
            using var insert = PartsCommand403(db, tx, """
                INSERT INTO workspace_restore_quarantine512(restore_id,school_id,endpoint,server_revision,backup_sha256,outbox_sha256,before_snapshot_sha256,after_snapshot_sha256,outbox_json,committed_utc)
                VALUES($id,$school,$endpoint,$revision,$backup,$outboxSha,$before,$after,$outbox,$now)
                """, ("$id", id), ("$school", school), ("$endpoint", endpoint), ("$revision", revision),
                ("$backup", Text("backupSha256")), ("$outboxSha", Text("outboxSha512")), ("$before", Text("workspaceSha512")),
                ("$after", Hash(encoded)), ("$outbox", outbox), ("$now", DateTimeOffset.UtcNow.ToString("O")));
            insert.ExecuteNonQuery();
        }
        finally { CryptographicOperations.ZeroMemory(outbox); }
    }
}
