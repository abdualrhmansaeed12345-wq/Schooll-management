using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Microsoft.Data.Sqlite;

namespace SchoolManagement.Mobile;

// Migration foundation: stored with the exact workspace snapshot, not WebView storage.
// PHP field patches remain the active protocol until a verified V2 service is deployed.
internal static class SchoolSqliteSyncOutbox
{
    internal static void EnsureSchema(SqliteConnection db)
    {
        using var q = db.CreateCommand();
        q.CommandText = """
            CREATE TABLE IF NOT EXISTS SyncOutbox(
                operation_id TEXT PRIMARY KEY, school_id TEXT NOT NULL, endpoint TEXT NOT NULL,
                base_revision INTEGER NOT NULL, change_hash TEXT NOT NULL, payload_json BLOB NOT NULL,
                payload_sha256 TEXT NOT NULL, status TEXT NOT NULL CHECK(status IN ('pending','confirmed','superseded')),
                save_sequence TEXT NOT NULL, created_utc TEXT NOT NULL, client_request_id TEXT,
                confirmed_revision INTEGER, confirmed_utc TEXT,
                UNIQUE(school_id,endpoint,base_revision,change_hash));
            CREATE INDEX IF NOT EXISTS ix_outbox_pending ON SyncOutbox(school_id,endpoint,status,created_utc);
            CREATE INDEX IF NOT EXISTS ix_outbox_receipt627 ON SyncOutbox(school_id,endpoint,change_hash,base_revision) WHERE status IN ('pending','superseded');
            CREATE TABLE IF NOT EXISTS SyncState(
                school_id TEXT NOT NULL, endpoint TEXT NOT NULL, confirmed_revision INTEGER NOT NULL,
                updated_utc TEXT NOT NULL, PRIMARY KEY(school_id,endpoint));
            CREATE TABLE IF NOT EXISTS SyncAckOutbox317(
                operation_id TEXT NOT NULL, school_id TEXT NOT NULL, endpoint TEXT NOT NULL,
                entity_type TEXT NOT NULL, entity_id TEXT NOT NULL, action TEXT NOT NULL,
                payload_json BLOB NOT NULL, payload_hash TEXT NOT NULL, created_at TEXT NOT NULL,
                retry_count INTEGER NOT NULL, last_attempt_at TEXT, status TEXT NOT NULL,
                last_error TEXT, server_revision INTEGER, server_phase TEXT,
                transaction_id TEXT, PRIMARY KEY(school_id,endpoint,operation_id));
            CREATE INDEX IF NOT EXISTS ix_ack317_pending ON SyncAckOutbox317(school_id,endpoint,status,created_at);
            """;
        q.ExecuteNonQuery();
    }

    // Scan the JSON without allocating a second DOM for all students and grade history.
    // Only fields consumed by the existing immutable Outbox validators are retained.
    // Nested baseline databases never participate in validating an outgoing receipt.
    private static ReadOnlyMemory<byte> ProjectJournals411(ReadOnlyMemory<byte> raw)
    {
        var reader = new Utf8JsonReader(raw.Span);
        if (!reader.Read() || reader.TokenType != JsonTokenType.StartObject) throw new JsonException("Workspace root must be an object.");
        using var output = new MemoryStream();
        using var writer = new Utf8JsonWriter(output);
        writer.WriteStartObject();
        while (reader.Read() && reader.TokenType != JsonTokenType.EndObject)
        {
            if (reader.TokenType != JsonTokenType.PropertyName) throw new JsonException();
            var name = reader.GetString()!;
            if (!reader.Read()) throw new JsonException();
            if (name is not ("_localSync302" or "_localSyncAck317")) { reader.Skip(); continue; }
            writer.WritePropertyName(name);
            if (reader.TokenType != JsonTokenType.StartObject)
            {
                long at = reader.TokenStartIndex; reader.Skip();
                writer.WriteRawValue(raw.Span.Slice(checked((int)at), checked((int)(reader.BytesConsumed - at)))); continue;
            }
            writer.WriteStartObject();
            while (reader.Read() && reader.TokenType != JsonTokenType.EndObject)
            {
                if (reader.TokenType != JsonTokenType.PropertyName) throw new JsonException();
                var field = reader.GetString()!;
                if (!reader.Read()) throw new JsonException();
                bool retain = field is "schoolId" or "endpoint" || name == "_localSync302" && field is "revision" or "changes" || name == "_localSyncAck317" && field is "version" or "operations";
                long start = reader.TokenStartIndex; reader.Skip();
                if (retain) { writer.WritePropertyName(field); writer.WriteRawValue(raw.Span.Slice(checked((int)start), checked((int)(reader.BytesConsumed - start)))); }
            }
            if (reader.TokenType != JsonTokenType.EndObject) throw new JsonException();
            writer.WriteEndObject();
        }
        if (reader.TokenType != JsonTokenType.EndObject || reader.Read()) throw new JsonException();
        writer.WriteEndObject();
        writer.Flush();
        return output.GetBuffer().AsMemory(0, checked((int)output.Length));
    }

    internal static void Save(SqliteConnection db, SqliteTransaction tx, ReadOnlyMemory<byte> raw, byte[] packed, string school, bool demo, string sequence)
    {
        if (demo) return;
        using var source = JsonDocument.Parse(ProjectJournals411(raw));
        SaveAck317(db,tx,source.RootElement,school);
        if (!source.RootElement.TryGetProperty("_localSync302", out var journal)
            || !journal.TryGetProperty("changes", out var changes) || changes.ValueKind != JsonValueKind.Array
            || !journal.TryGetProperty("schoolId", out var identity) || identity.GetString() != school
            || !journal.TryGetProperty("endpoint", out var ep) || string.IsNullOrEmpty(ep.GetString())
            || !journal.TryGetProperty("revision", out var rv) || !rv.TryGetInt64(out var revision) || revision < 0) return;
        var endpoint = ep.GetString()!;
        // ACK317 is the active immutable wire Outbox. _localSync302 remains a
        // durable baseline/diff for unsent local edits, not a second sender.
        // Do not create thousands of legacy GUID drafts on every ACK/status
        // save. Existing legacy rows, including unknown/pending ones, are left
        // byte-for-byte and status-for-status intact; nothing is inferred ACKed.
        if (source.RootElement.TryGetProperty("_localSyncAck317", out var modern)
            && modern.TryGetProperty("version", out var version) && version.ValueKind==JsonValueKind.Number && version.TryGetInt32(out var ackVersion) && ackVersion==1
            && StringValue(modern,"schoolId")==school && StringValue(modern,"endpoint")==endpoint
            && modern.TryGetProperty("operations",out var modernOperations) && modernOperations.ValueKind==JsonValueKind.Array) return;
        using var encoded = JsonDocument.Parse(packed);
        var root = encoded.RootElement.TryGetProperty("database", out var database) ? database : encoded.RootElement;
        var packedChanges = root.GetProperty("_localSync302").GetProperty("changes");
        // A fresh save marker, not a UI sequence, distinguishes superseded drafts.
        var marker = Guid.NewGuid().ToString("N"); var now = DateTimeOffset.UtcNow.ToString("O"); var index = 0;
        foreach (var change in changes.EnumerateArray())
        {
            var hash = ChangeHash(change);
            var payload = Encoding.UTF8.GetBytes(packedChanges[index++].GetRawText());
            using var q = db.CreateCommand(); q.Transaction = tx;
            q.CommandText = """
                INSERT INTO SyncOutbox(operation_id,school_id,endpoint,base_revision,change_hash,payload_json,payload_sha256,status,save_sequence,created_utc)
                VALUES($id,$school,$endpoint,$revision,$hash,$payload,$sha,'pending',$marker,$now)
                ON CONFLICT(school_id,endpoint,base_revision,change_hash) DO UPDATE SET
                    save_sequence=$marker,status=CASE WHEN status='confirmed' THEN 'confirmed' ELSE 'pending' END;
                """;
            q.Parameters.AddWithValue("$id", Guid.NewGuid().ToString()); q.Parameters.AddWithValue("$school", school);
            q.Parameters.AddWithValue("$endpoint", endpoint); q.Parameters.AddWithValue("$revision", revision);
            q.Parameters.AddWithValue("$hash", hash); q.Parameters.Add("$payload", SqliteType.Blob).Value = payload;
            q.Parameters.AddWithValue("$sha", Hash(payload)); q.Parameters.AddWithValue("$marker", marker); q.Parameters.AddWithValue("$now", now); q.ExecuteNonQuery();
        }
        using var retired = db.CreateCommand(); retired.Transaction = tx;
        retired.CommandText = "UPDATE SyncOutbox SET status='superseded' WHERE school_id=$school AND endpoint=$endpoint AND status='pending' AND save_sequence<>$marker";
        retired.Parameters.AddWithValue("$school", school); retired.Parameters.AddWithValue("$endpoint", endpoint); retired.Parameters.AddWithValue("$marker", marker); retired.ExecuteNonQuery();
    }

    internal static void Confirm(string databasePath, string endpoint, string requestJson, string responseJson)
    {
        using var request = JsonDocument.Parse(requestJson); using var response = JsonDocument.Parse(responseJson);
        var a = request.RootElement; var b = response.RootElement;
        if (a.TryGetProperty("action",out var modernAction) && modernAction.GetString() is "sync_push" or "sync_status")
        { ConfirmAck317(databasePath,endpoint,a,b);return; }
        if (!a.TryGetProperty("action", out var action) || action.GetString() != "admin_patch"
            || !a.TryGetProperty("schoolId", out var s) || !b.TryGetProperty("schoolId", out var returned) || s.GetString() != returned.GetString()
            || !b.TryGetProperty("ok", out var ok) || ok.ValueKind != JsonValueKind.True
            || b.TryGetProperty("conflict", out var conflict) && conflict.ValueKind == JsonValueKind.True
            || b.TryGetProperty("transfer", out _)
            || !a.TryGetProperty("changes", out var changes) || changes.ValueKind != JsonValueKind.Array
            || !a.TryGetProperty("revision", out var baseNode) || !baseNode.TryGetInt64(out var baseRevision)
            || !b.TryGetProperty("revision", out var rev) || !rev.TryGetInt64(out var revision) || revision < baseRevision
            || !a.TryGetProperty("clientRequestId", out var rid)) return;
        if (!File.Exists(databasePath)) return;
        using var db = new SqliteConnection(new SqliteConnectionStringBuilder { DataSource=databasePath, Mode=SqliteOpenMode.ReadWrite, Pooling=false, DefaultTimeout=10 }.ToString());
        db.Open(); EnsureSchema(db); using var tx = db.BeginTransaction(); var now = DateTimeOffset.UtcNow.ToString("O");
        foreach (var change in changes.EnumerateArray())
        {
            using var q = db.CreateCommand(); q.Transaction=tx;
            q.CommandText="UPDATE SyncOutbox SET status='confirmed',client_request_id=$request,confirmed_revision=$revision,confirmed_utc=$now WHERE school_id=$school AND endpoint=$endpoint AND base_revision<=$base AND change_hash=$hash AND status IN ('pending','superseded')";
            q.Parameters.AddWithValue("$request",rid.GetString()??""); q.Parameters.AddWithValue("$revision",revision); q.Parameters.AddWithValue("$now",now); q.Parameters.AddWithValue("$school",s.GetString()??""); q.Parameters.AddWithValue("$endpoint",endpoint); q.Parameters.AddWithValue("$base",baseRevision); q.Parameters.AddWithValue("$hash",ChangeHash(change)); q.ExecuteNonQuery();
        }
        using var state = db.CreateCommand(); state.Transaction=tx;
        state.CommandText="INSERT INTO SyncState(school_id,endpoint,confirmed_revision,updated_utc) VALUES($school,$endpoint,$revision,$now) ON CONFLICT(school_id,endpoint) DO UPDATE SET confirmed_revision=MAX(confirmed_revision,$revision),updated_utc=$now";
        state.Parameters.AddWithValue("$school",s.GetString()??""); state.Parameters.AddWithValue("$endpoint",endpoint); state.Parameters.AddWithValue("$revision",revision); state.Parameters.AddWithValue("$now",now); state.ExecuteNonQuery(); tx.Commit();
    }

    private static string StringValue(JsonElement row,string field,string fallback="")
        => row.TryGetProperty(field,out var value) && value.ValueKind==JsonValueKind.String ? value.GetString()??fallback : fallback;

    private static void SaveAck317(SqliteConnection db,SqliteTransaction tx,JsonElement root,string school)
    {
        if (!root.TryGetProperty("_localSyncAck317",out var journal)
            || StringValue(journal,"schoolId")!=school || !journal.TryGetProperty("operations",out var operations)
            || operations.ValueKind!=JsonValueKind.Array) return;
        var endpoint=StringValue(journal,"endpoint");if(endpoint.Length==0)return;
        SaveAckRows408(db,tx,school,endpoint,operations.EnumerateArray());
    }

    // The partial-save reader supplies one verified stored page at a time.
    // Keep the same immutable payload and status checks in the same transaction.
    internal static void SaveAckRows408(SqliteConnection db,SqliteTransaction tx,string school,string endpoint,IEnumerable<JsonElement> operations)
    {
        // One transaction still verifies every immutable payload. Reuse the
        // same prepared statements rather than compiling two per journal row,
        // and leave an unchanged stored row untouched on status checkpoints.
        using var existing=db.CreateCommand();existing.Transaction=tx;
        existing.CommandText="SELECT payload_hash FROM SyncAckOutbox317 WHERE school_id=$school AND endpoint=$endpoint AND operation_id=$id";
        existing.Parameters.AddWithValue("$school",school);existing.Parameters.AddWithValue("$endpoint",endpoint);
        var existingId=existing.Parameters.Add("$id",SqliteType.Text);existingId.Value="";existing.Prepare();
        using var q=db.CreateCommand();q.Transaction=tx;
        q.CommandText="""
            INSERT INTO SyncAckOutbox317(operation_id,school_id,endpoint,entity_type,entity_id,action,payload_json,payload_hash,created_at,retry_count,last_attempt_at,status,last_error,server_revision,transaction_id)
            VALUES($id,$school,$endpoint,$type,$entity,$action,$payload,$hash,$created,$retries,$attempt,$status,$error,$revision,$transaction)
            ON CONFLICT(school_id,endpoint,operation_id) DO UPDATE SET
             retry_count=MAX(retry_count,$retries),last_attempt_at=COALESCE($attempt,last_attempt_at),
             status=CASE WHEN status='Acknowledged' THEN status ELSE $status END,
             last_error=CASE WHEN status='Acknowledged' THEN NULL ELSE $error END,
             server_revision=COALESCE(server_revision,$revision)
            WHERE retry_count<$retries OR ($attempt IS NOT NULL AND last_attempt_at IS NOT $attempt)
             OR (status<>'Acknowledged' AND (status IS NOT $status OR last_error IS NOT $error))
             OR (status='Acknowledged' AND last_error IS NOT NULL)
             OR (server_revision IS NULL AND $revision IS NOT NULL);
            """;
        q.Parameters.AddWithValue("$school",school);q.Parameters.AddWithValue("$endpoint",endpoint);
        var idParameter=q.Parameters.Add("$id",SqliteType.Text);var typeParameter=q.Parameters.Add("$type",SqliteType.Text);
        var entityParameter=q.Parameters.Add("$entity",SqliteType.Text);var actionParameter=q.Parameters.Add("$action",SqliteType.Text);
        var payloadParameter=q.Parameters.Add("$payload",SqliteType.Blob);var hashParameter=q.Parameters.Add("$hash",SqliteType.Text);
        var createdParameter=q.Parameters.Add("$created",SqliteType.Text);var retriesParameter=q.Parameters.Add("$retries",SqliteType.Integer);
        var attemptParameter=q.Parameters.Add("$attempt",SqliteType.Text);var statusParameter=q.Parameters.Add("$status",SqliteType.Text);
        var errorParameter=q.Parameters.Add("$error",SqliteType.Text);var revisionParameter=q.Parameters.Add("$revision",SqliteType.Integer);
        var transactionParameter=q.Parameters.Add("$transaction",SqliteType.Text);
        foreach(SqliteParameter parameter in q.Parameters)if(parameter.Value is null)parameter.Value=DBNull.Value;
        q.Prepare();
        // Existing immutable payloads already live in SQLite. Update their
        // mutable receipt fields without binding/copying the payload into an
        // INSERT that would immediately hit its existing primary key.
        using var update500 = db.CreateCommand(); update500.Transaction = tx;
        update500.CommandText = """
            UPDATE SyncAckOutbox317 SET
             retry_count=MAX(retry_count,$retries),last_attempt_at=COALESCE($attempt,last_attempt_at),
             status=CASE WHEN status='Acknowledged' THEN status ELSE $status END,
             last_error=CASE WHEN status='Acknowledged' THEN NULL ELSE $error END,
             server_revision=COALESCE(server_revision,$revision)
            WHERE school_id=$school AND endpoint=$endpoint AND operation_id=$id AND payload_hash=$hash
             AND (retry_count<$retries OR ($attempt IS NOT NULL AND last_attempt_at IS NOT $attempt)
             OR (status<>'Acknowledged' AND (status IS NOT $status OR last_error IS NOT $error))
             OR (status='Acknowledged' AND last_error IS NOT NULL)
             OR (server_revision IS NULL AND $revision IS NOT NULL));
            """;
        foreach (var name in new[] { "$school", "$endpoint", "$id", "$hash", "$retries", "$attempt", "$status", "$error", "$revision" })
            update500.Parameters.Add(name, q.Parameters[name].SqliteType).Value = DBNull.Value;
        update500.Prepare();
        foreach(var op in operations)
        {
            var id=StringValue(op,"operationId");var payload=StringValue(op,"payloadJson");var hash=StringValue(op,"payloadHash");
            var payloadBytes=Encoding.UTF8.GetBytes(payload);
            if(id.Length==0 || Hash(payloadBytes)!=hash)throw new InvalidDataException("تغير محتوى عملية Outbox؛ لم تحفظ نسخة غير سليمة.");
            existingId.Value=id;
            var prior = existing.ExecuteScalar() as string;
            if(prior is not null && prior!=hash)throw new InvalidDataException("لا يجوز استخدام OperationId بمحتوى مختلف.");
            idParameter.Value=id;typeParameter.Value=StringValue(op,"entityType");entityParameter.Value=StringValue(op,"entityId");actionParameter.Value=StringValue(op,"action");
            payloadParameter.Value=payloadBytes;hashParameter.Value=hash;createdParameter.Value=StringValue(op,"createdAt");
            retriesParameter.Value=op.TryGetProperty("retryCount",out var retries)?retries.GetInt32():0;
            attemptParameter.Value=StringValue(op,"lastAttemptAt") is {Length:>0} attempt?attempt:DBNull.Value;
            statusParameter.Value=StringValue(op,"status","Pending");errorParameter.Value=op.TryGetProperty("lastError",out var error)&&error.ValueKind!=JsonValueKind.Null?error.GetRawText():DBNull.Value;
            // A newly queued operation has no server revision. TryGetInt64
            // throws for JSON null (it does not return false), so check its type
            // first. Do not invent a revision or acknowledge an unsent operation.
            revisionParameter.Value=op.TryGetProperty("serverRevision",out var revision)&&revision.ValueKind==JsonValueKind.Number&&revision.TryGetInt64(out var rv)?rv:DBNull.Value;
            transactionParameter.Value=op.GetProperty("payload").TryGetProperty("transactionId",out var transaction)?transaction.GetString()??"":"";
            if (prior is null) q.ExecuteNonQuery();
            else
            {
                foreach (SqliteParameter parameter in update500.Parameters) parameter.Value = q.Parameters[parameter.ParameterName].Value;
                update500.ExecuteNonQuery();
            }
        }
    }
    private static void ConfirmAck317(string path,string endpoint,JsonElement request,JsonElement response)
    {
        var school=StringValue(request,"schoolId");
        if(school.Length==0||StringValue(response,"schoolId")!=school
           || !response.TryGetProperty("ok",out var ok)||ok.ValueKind!=JsonValueKind.True||!File.Exists(path))return;
        using var db=new SqliteConnection(new SqliteConnectionStringBuilder{DataSource=path,Mode=SqliteOpenMode.ReadWrite,Pooling=false,DefaultTimeout=10}.ToString());db.Open();EnsureSchema(db);using var tx=db.BeginTransaction();
        var isStatus=StringValue(request,"action")=="sync_status";
        var requested=new System.Collections.Generic.HashSet<string>();
        if(!request.TryGetProperty(isStatus?"operationIds":"operations",out var source)||source.ValueKind!=JsonValueKind.Array)return;
        foreach(var item in source.EnumerateArray())requested.Add(isStatus?item.GetString()??"":StringValue(item,"operationId"));
        if(!response.TryGetProperty("operations",out var results)||results.ValueKind!=JsonValueKind.Array)return;
        // Validate the complete recovery page before any durable ACK. A duplicate,
        // missing or unverified receipt must not partially acknowledge its peers.
        if(isStatus&&!StatusPage477(db,tx,school,endpoint,source,results,requested))return;
        foreach(var result in results.EnumerateArray())
        {
            var id=StringValue(result,"operationId");if(!requested.Contains(id))continue;
            // Prepared multipart receipts are not ACKs; mirror the JS status guard.
            if(isStatus&&(StringValue(result,"status")!="Applied"||StringValue(result,"phase")!="Applied"))continue;
            if(!isStatus&&(!response.TryGetProperty("acknowledgedOperationIds",out var acknowledged)||!acknowledged.EnumerateArray().Any(x=>x.GetString()==id)))continue;
            var revField=isStatus?"revision":"serverRevision";if(!result.TryGetProperty(revField,out var revision)||revision.ValueKind!=JsonValueKind.Number||!revision.TryGetInt64(out var rv)||rv<0||rv>9007199254740991||(isStatus&&rv==0))continue;
            using var q=db.CreateCommand();q.Transaction=tx;
            q.CommandText="UPDATE SyncAckOutbox317 SET status='Acknowledged',server_revision=$revision,server_phase=$phase,last_error=NULL WHERE school_id=$school AND endpoint=$endpoint AND operation_id=$id AND payload_hash=$hash";
            q.Parameters.AddWithValue("$school",school);q.Parameters.AddWithValue("$endpoint",endpoint);q.Parameters.AddWithValue("$id",id);q.Parameters.AddWithValue("$revision",rv);q.Parameters.AddWithValue("$phase",StringValue(result,isStatus?"phase":"status"));
            var expectedHash=isStatus?StringValue(result,"payloadHash"):source.EnumerateArray().Where(x=>StringValue(x,"operationId")==id).Select(x=>StringValue(x,"payloadHash")).FirstOrDefault()??"";
            q.Parameters.AddWithValue("$hash",expectedHash);q.ExecuteNonQuery();
        }
        tx.Commit();
    }

    private static bool StatusPage477(SqliteConnection db,SqliteTransaction tx,string school,string endpoint,JsonElement source,JsonElement results,HashSet<string> requested)
    {
        if(requested.Contains("")||requested.Count!=source.GetArrayLength()||results.GetArrayLength()!=requested.Count)return false;
        var seen=new HashSet<string>(StringComparer.Ordinal);
        using var expected=db.CreateCommand();expected.Transaction=tx;
        expected.CommandText="SELECT payload_hash FROM SyncAckOutbox317 WHERE school_id=$school AND endpoint=$endpoint AND operation_id=$id";
        expected.Parameters.AddWithValue("$school",school);expected.Parameters.AddWithValue("$endpoint",endpoint);
        var idParameter=expected.Parameters.Add("$id",SqliteType.Text);idParameter.Value="";expected.Prepare();
        foreach(var row in results.EnumerateArray())
        {
            if(row.ValueKind!=JsonValueKind.Object)return false;
            var id=StringValue(row,"operationId");if(!requested.Contains(id)||!seen.Add(id))return false;
            var status=StringValue(row,"status");if(status=="NotFound")continue;
            var phase=StringValue(row,"phase");var hash=StringValue(row,"payloadHash");
            if(hash.Length!=64||!row.TryGetProperty("revision",out var number)||number.ValueKind!=JsonValueKind.Number||!number.TryGetInt64(out var revision)||revision<0||revision>9007199254740991)return false;
            if(status=="Applied") { if(phase is not ("Applied" or "Prepared")||phase=="Applied"&&revision==0)return false; }
            else if(status!="Failed"||phase!="Failed"||revision!=0)return false;
            idParameter.Value=id;
            if(expected.ExecuteScalar() is string storedHash&&storedHash!=hash)return false;
        }
        return true;
    }

    private static string ChangeHash(JsonElement change)
    {
        using var stream = new MemoryStream(); using (var writer = new Utf8JsonWriter(stream)) WriteCanonical(writer,change);
        return Hash(stream.ToArray());
    }
    private static void WriteCanonical(Utf8JsonWriter writer, JsonElement value)
    {
        if (value.ValueKind == JsonValueKind.Object) { writer.WriteStartObject(); foreach (var property in value.EnumerateObject().OrderBy(p=>p.Name,StringComparer.Ordinal)) { writer.WritePropertyName(property.Name); WriteCanonical(writer,property.Value); } writer.WriteEndObject(); }
        else if (value.ValueKind == JsonValueKind.Array) { writer.WriteStartArray(); foreach(var item in value.EnumerateArray()) WriteCanonical(writer,item); writer.WriteEndArray(); }
        else value.WriteTo(writer);
    }
    private static string Hash(byte[] bytes)
    {
        if (bytes.Length <= 64 * 1024) return Convert.ToHexString(SHA256.HashData(bytes)).ToLowerInvariant();
        using var source = new MemoryStream(bytes, writable: false);
        return Convert.ToHexString(SHA256.HashData(source)).ToLowerInvariant();
    }
}
