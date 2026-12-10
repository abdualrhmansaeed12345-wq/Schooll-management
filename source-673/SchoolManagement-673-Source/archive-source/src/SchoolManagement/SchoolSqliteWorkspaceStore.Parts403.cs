using System;
using System.IO;
using System.Linq;
using System.Collections.Generic;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using Microsoft.Data.Sqlite;

namespace SchoolManagement.Mobile;

internal static partial class SchoolSqliteWorkspaceStore
{
    internal sealed record LocalPartsReceipt403(string Sha, string Sequence, bool AlreadyApplied);
    private const int MaximumPartsRequest403 = 32 * 1024 * 1024;

    private const long MaximumStagedRequest751 = 512L * 1024 * 1024;

    // Applies only to the exact SQLite base acknowledged to this WebView. The
    // server's operation protocol and its durable ACKs are independent.
    internal static LocalPartsReceipt403 SaveParts403(string databasePath, ReadOnlyMemory<byte> requestBytes,
        string schoolId, bool isDemo, string sequence, Func<JsonElement, bool> contextValid, bool accountWorkspace = false)
    {
        return CommitRequest751(databasePath, requestBytes, schoolId, isDemo, sequence, contextValid, accountWorkspace, fullProjection:false);
    }

    private static LocalPartsReceipt403 CommitRequest751(string databasePath, ReadOnlyMemory<byte> requestBytes,
        string schoolId, bool isDemo, string sequence, Func<JsonElement,bool> contextValid, bool accountWorkspace, bool fullProjection)
    {
        ArgumentNullException.ThrowIfNull(contextValid);
        if (requestBytes.Length == 0 || requestBytes.Length > MaximumStagedRequest751)
            throw new InvalidDataException("Local save request exceeds its limit.");
        using var request = JsonDocument.Parse(requestBytes);
        var input = request.RootElement;
        ValidateObjectParts403(input, rejectStorageReferences:fullProjection);
        if (input.GetProperty("version").GetInt32() != 1) throw new InvalidDataException("Unsupported local save version.");
        var requestId = input.GetProperty("requestId").GetString() ?? "";
        if (requestId.Length is < 1 or > 128 || requestId.Any(c => !char.IsAsciiLetterOrDigit(c) && c is not '-' and not '_'))
            throw new InvalidDataException("Invalid local save request identity.");
        var expected = input.GetProperty("baseSha").GetString() ?? "";
        if (expected.Length != 64 || expected.Any(c => !System.Uri.IsHexDigit(c))) throw new InvalidDataException("Invalid local save base.");
        if (fullProjection && (!string.Equals(input.GetProperty("schoolId").GetString(), schoolId, StringComparison.OrdinalIgnoreCase) ||
            input.GetProperty("isDemo").GetBoolean() != isDemo)) throw new InvalidDataException("The local request identity changed.");
        var changes = fullProjection ? default : input.GetProperty("changes");
        if (!fullProjection && (changes.ValueKind != JsonValueKind.Array || changes.GetArrayLength() > 2048)) throw new InvalidDataException("Invalid local save changes.");
        if (!Exists(databasePath)) throw new InvalidDataException("The local save base does not exist.");
        SQLitePCL.Batteries_V2.Init();
        using var db = Open(databasePath); EnsureSchema(db);
        using var tx = db.BeginTransaction();
        byte[] before; string beforeSha, beforeSequence;
        using (var current = PartsCommand403(db, tx, "SELECT length(payload_json),payload_json,sha256,school_id,is_demo,sequence FROM workspace_snapshot WHERE slot=1"))
        {
            using var reader = current.ExecuteReader();
            if (!reader.Read() || reader.GetInt64(0) > MaximumPartsRequest403) throw new InvalidDataException("Missing or oversized local save base.");
            if (!string.Equals(reader.GetString(3), schoolId, StringComparison.OrdinalIgnoreCase) || (reader.GetInt32(4) != 0) != isDemo)
                throw new InvalidDataException("The local save workspace changed.");
            before = (byte[])reader[1]; beforeSha = reader.GetString(2); beforeSequence = reader.GetString(5);
        }
        if (!string.Equals(Hash(before), beforeSha, StringComparison.OrdinalIgnoreCase) || !IsStorage311(before))
            throw new InvalidDataException("The local save base is not a verified storage311 snapshot.");
        var envelope = JsonNode.Parse(before) as JsonObject ?? throw new InvalidDataException("Invalid local snapshot.");
        var database = envelope["database"] as JsonObject ?? throw new InvalidDataException("Invalid local database.");
        CheckContext();
        using (var schema = PartsCommand403(db, tx, "CREATE TABLE IF NOT EXISTS workspace_local_receipts403(request_id TEXT PRIMARY KEY,payload_sha TEXT NOT NULL,result_sha TEXT NOT NULL,sequence TEXT NOT NULL,created_utc TEXT NOT NULL)")) schema.ExecuteNonQuery();
        var requestSha = Convert.ToHexString(ComputeDigest720(requestBytes.Span)).ToLowerInvariant();
        using (var receipt = PartsCommand403(db, tx, "SELECT payload_sha,result_sha,sequence FROM workspace_local_receipts403 WHERE request_id=$id", ("$id", requestId)))
        {
            using var reader = receipt.ExecuteReader();
            if (reader.Read())
            {
                if (reader.GetString(0) != requestSha || reader.GetString(1) != beforeSha || reader.GetString(2) != beforeSequence)
                    throw new InvalidDataException("The local request identity was reused or its result was superseded.");
                reader.Close();
                // A matching receipt must not acknowledge a retained page
                // that became corrupt or disappeared after the first commit.
                PruneBlobs(db, tx, verifyRetainedParts403: true);
                // The retry can have a newer UI sequence. No business record,
                // history image or financial effect is recreated.
                using (var retry = PartsCommand403(db, tx, "UPDATE workspace_snapshot SET sequence=$seq WHERE slot=1; UPDATE workspace_local_receipts403 SET sequence=$seq WHERE request_id=$id", ("$seq", sequence), ("$id", requestId))) retry.ExecuteNonQuery();
                tx.Commit(); return new(beforeSha, sequence, true);
            }
        }
        if (!string.Equals(beforeSha, expected, StringComparison.OrdinalIgnoreCase)) throw new InvalidDataException("The local save base changed; no data was written. تغيرت النسخة المحفوظة أثناء كتابة أخرى. احتفظ بالشاشة الحالية وأغلق النسخ الأخرى من البرنامج؛ لم يُستبدل أي سجل.");
        if (fullProjection)
        {
            var next = input.GetProperty("database");
            if (next.ValueKind != JsonValueKind.Object) throw new InvalidDataException("Invalid projected school.");
            var packed = PackProjection751(db, tx, "database", next, database) as JsonObject
                ?? throw new InvalidDataException("Invalid projected school root.");
            envelope["database"] = packed;
            database = packed;
        }
        else ApplyChanges();
        void ApplyChanges()
        {
            var paths = new List<string[]>();
            foreach (var change in changes.EnumerateArray())
            {
                var path = change.GetProperty("path").EnumerateArray().Select(p => p.GetString() ?? "").ToArray();
                if (path.Length is < 1 or > 20 || path.Any(p => p.Length is < 1 or > 256 || p is "__proto__" or "prototype" or "constructor")) throw new InvalidDataException("Invalid local change path.");
                if (paths.Any(prior => prior.Take(Math.Min(prior.Length, path.Length)).SequenceEqual(path.Take(Math.Min(prior.Length, path.Length))))) throw new InvalidDataException("Overlapping local change paths.");
                paths.Add(path);
                JsonObject parent = database;
                foreach (var key in path[..^1])
                {
                    var child = parent[key] as JsonObject ?? throw new InvalidDataException("The local change parent is unavailable.");
                    if (key == "_localSyncV2" && child.Count == 1 && child["$schoolPart311"] is JsonValue oldPart)
                    {
                        child = JsonNode.Parse(ReadPart311(db, tx, oldPart.GetValue<string>())) as JsonObject
                            ?? throw new InvalidDataException("Invalid legacy device sync state.");
                        parent[key] = child;
                    }
                    parent = child;
                }
                var field = path[^1]; var kind = change.GetProperty("kind").GetString();
                if (kind == "delete") { if (!parent.Remove(field)) throw new InvalidDataException("The deleted local field is missing."); }
                else if (kind == "replace")
                {
                    var json723=change.GetProperty("json").GetString()??"";
                    if(change.TryGetProperty("reuseLazy723",out var lazy723)&&lazy723.ValueKind==JsonValueKind.True)
                    {
                        using var fragment725=JsonDocument.Parse(json723);
                        if(HasUiArray725(fragment725.RootElement))
                        {
                            parent[field]=EncodeUiFragment725(db,tx,field,json723,parent[field],path.Length==1&&field=="studentAttachments292",IsJournalMediaPath648(path));
                            continue;
                        }
                        json723=ResolveLazyFragment723(db,tx,json723,parent[field]);
                    }
                    else RejectLazyJson723(Encoding.UTF8.GetBytes(json723));
                    parent[field]=EncodeFragment403(db,tx,field,json723);
                }
                else if (kind == "array") parent[field] = PatchArray403(db, tx, parent[field], change, path.Length == 1 && field == "studentAttachments292", IsJournalMediaPath648(path));
                else throw new InvalidDataException("Unsupported local change kind.");
            }
        }
        byte[] Projection(JsonObject value)
        {
            var projection = new JsonObject { ["$schoolSnapshot303"] = 1, ["$schoolStorage311"] = 1, ["database"] = value };
            var packed = Encoding.UTF8.GetBytes(projection.ToJsonString(CompactOptions));
            var budget = new HydrationBudget387(MaximumPartsRequest403); budget.Charge(packed.Length);
            return DecodeStorage403(db, packed, budget, MaximumPartsRequest403, tx);
        }
        void CheckContext()
        {
            var settings = database["settings"] is JsonObject storedSettings
                ? new JsonObject { ["schoolCode"] = storedSettings["schoolCode"]?.DeepClone(), ["demoOffline"] = storedSettings["demoOffline"]?.DeepClone() }
                : database["settings"]?.DeepClone();
            var identity = new JsonObject { ["settings"] = settings, ["v12"] = new JsonObject { ["tenant"] = database["v12"]?["tenant"]?.DeepClone() } };
            if (accountWorkspace)
            {
                // AccountCache495 needs the same binding, user and scope on
                // partial writes as on full writes. Keep business tables and
                // administrator baselines outside this bounded projection.
                if (settings is JsonObject accountSettings && database["settings"] is JsonObject sourceSettings)
                    foreach (var key in new[] { "offlineAccount", "officeScoped" })
                        if (sourceSettings.ContainsKey(key)) accountSettings[key] = sourceSettings[key]?.DeepClone();
                identity["users"] = database["users"]?.DeepClone();
                identity["v12"]!["scopedBootstrap"] = database["v12"]?["scopedBootstrap"]?.DeepClone();
                if (database["_localSync302"] is not null) identity["_localSync302"] = true;
                if (database["_localSyncAck317"] is JsonObject ack)
                    identity["_localSyncAck317"] = new JsonObject { ["operations"] = ack["operations"]?.DeepClone(), ["groups"] = ack["groups"]?.DeepClone() };
            }
            using var context = JsonDocument.Parse(Projection(identity));
            if (!contextValid(context.RootElement)) throw new InvalidDataException("The resulting local workspace identity changed.");
        }
        CheckContext();
        var journal = new JsonObject();
        if (database.ContainsKey("_localSyncAck317")) journal["_localSyncAck317"] = database["_localSyncAck317"]?.DeepClone();
        if (database["_localSync302"] is JsonObject legacy)
        {
            var projected = new JsonObject();
            foreach (var item in legacy) if (item.Key != "baseDatabase") projected[item.Key] = item.Value?.DeepClone();
            journal["_localSync302"] = projected;
        }
        else if (database.ContainsKey("_localSync302")) journal["_localSync302"] = database["_localSync302"]?.DeepClone();
        // Modern journals duplicate originals in groups and legacy changes.
        // Validate their operation pages without hydrating those unused copies.
        // The immutable journal itself stays intact in the stored snapshot.
        var streamed408 = !isDemo && SaveModernJournalPages408(db, tx, database, schoolId, Projection);
        var rawJournal = streamed408 ? Array.Empty<byte>() : Projection(journal);
        var encoded = Encoding.UTF8.GetBytes(envelope.ToJsonString(CompactOptions));
        var afterSha = Hash(encoded);
        var reclaim = CommitSnapshot403(db, tx, encoded, rawJournal, schoolId, isDemo, sequence, verifyRetainedParts403: true, outboxSaved408: streamed408);
        using (var insert = PartsCommand403(db, tx, "INSERT INTO workspace_local_receipts403 VALUES($id,$payload,$result,$seq,$time)", ("$id", requestId), ("$payload", requestSha), ("$result", afterSha), ("$seq", sequence), ("$time", DateTimeOffset.UtcNow.ToString("O")))) insert.ExecuteNonQuery();
        // Receipts contain only hashes. A retry older than this bounded window
        // is rejected by its stale base instead of applying business effects twice.
        using (var trim = PartsCommand403(db, tx, "DELETE FROM workspace_local_receipts403 WHERE rowid NOT IN (SELECT rowid FROM workspace_local_receipts403 ORDER BY rowid DESC LIMIT 128)")) trim.ExecuteNonQuery();
        tx.Commit(); ReclaimSpace311(db, reclaim);
        return new(afterSha, sequence, false);
    }

    // The full compact fallback still enters the established transactional
    // parts writer. Its explicit base SHA prevents an old page from overwriting
    // a newer snapshot while retaining only verified references at their positions.
    internal static LocalPartsReceipt403 SaveLazy723(string databasePath,ReadOnlyMemory<byte> requestBytes,string schoolId,bool isDemo,string sequence,Func<JsonElement,bool> contextValid,bool accountWorkspace=false)
    {
        // These requests could never have earned a legacy receipt. Keep the old
        // conversion for smaller requests so a previously committed retry matches.
        if(requestBytes.Length>MaximumPartsRequest403)
            return CommitRequest751(databasePath,requestBytes,schoolId,isDemo,sequence,contextValid,accountWorkspace,fullProjection:true);
        if(requestBytes.IsEmpty)throw new InvalidDataException("Empty compact request.");
        using var request=JsonDocument.Parse(requestBytes);ValidateObjectParts403(request.RootElement);
        var input=request.RootElement;
        if(input.GetProperty("version").GetInt32()!=1||input.GetProperty("database").ValueKind!=JsonValueKind.Object)
            throw new InvalidDataException("Invalid compact workspace request.");
        if(!string.Equals(input.GetProperty("schoolId").GetString(),schoolId,StringComparison.OrdinalIgnoreCase)||input.GetProperty("isDemo").GetBoolean()!=isDemo)
            throw new InvalidDataException("The compact workspace identity changed.");
        var expected=input.GetProperty("baseSha").GetString()??"";
        var oldNames=new HashSet<string>(StringComparer.Ordinal);
        using(var db=OpenReadOnly723(databasePath))
        using(var tx=db.BeginTransaction(deferred:true))
        {
            using var q=PartsCommand403(db,tx,"SELECT length(payload_json),payload_json,sha256,school_id,is_demo FROM workspace_snapshot WHERE slot=1");
            using var r=q.ExecuteReader();
            if(!r.Read()||r.GetInt64(0)>MaximumPartsRequest403||!string.Equals(r.GetString(3),schoolId,StringComparison.OrdinalIgnoreCase)||(r.GetInt32(4)!=0)!=isDemo)
                throw new InvalidDataException("The compact local save workspace changed.");
            var prior=(byte[])r[1];var currentSha=r.GetString(2);r.Close();
            if(Hash(prior)!=currentSha||!IsStorage311(prior))throw new InvalidDataException("The compact save base is not verified.");
            if(currentSha!=expected)
            {
                // Lost-ACK retries need the identical conversion, including
                // deleted top-level names from the original base. History is
                // read-only here; only SaveParts403 may recognize its durable
                // receipt, and only while that exact result remains current.
                using var history=PartsCommand403(db,tx,"SELECT length(payload_json),payload_json FROM workspace_snapshot_history WHERE sha256=$sha ORDER BY id DESC LIMIT 1",("$sha",expected));
                using var oldReader=history.ExecuteReader();
                if(!oldReader.Read()||oldReader.GetInt64(0)>MaximumPartsRequest403)throw new InvalidDataException("The compact local save base changed.");
                prior=(byte[])oldReader[1];
                if(Hash(prior)!=expected||!IsStorage311(prior))throw new InvalidDataException("The compact retry base is not verified.");
            }
            using var document=JsonDocument.Parse(prior);
            foreach(var field in document.RootElement.GetProperty("database").EnumerateObject())oldNames.Add(field.Name);
        }
        var changes=new JsonArray();
        foreach(var property in input.GetProperty("database").EnumerateObject())
        {
            oldNames.Remove(property.Name);
            changes.Add(new JsonObject { ["path"]=new JsonArray(property.Name),["kind"]="replace",["json"]=property.Value.GetRawText(),["reuseLazy723"]=true });
        }
        foreach(var name in oldNames.OrderBy(name=>name,StringComparer.Ordinal))changes.Add(new JsonObject { ["path"]=new JsonArray(name),["kind"]="delete" });
        var parts=new JsonObject { ["version"]=1,["requestId"]=input.GetProperty("requestId").GetString(),["baseSha"]=expected,["schoolId"]=schoolId,["isDemo"]=isDemo,["changes"]=changes };
        return SaveParts403(databasePath,Encoding.UTF8.GetBytes(parts.ToJsonString(CompactOptions)),schoolId,isDemo,sequence,contextValid,accountWorkspace);
    }
    private static void RejectLazyJson723(ReadOnlySpan<byte> json)
    {
        var reader=new Utf8JsonReader(json);
        while(reader.Read())
            if(reader.TokenType==JsonTokenType.PropertyName&&(reader.ValueTextEquals("$schoolLazyBlob723")||reader.ValueTextEquals("$schoolLazyArray725")))
                throw new InvalidDataException("مرجع مرفق لم يُحل إلى أصله؛ لم تُستبدل بيانات المدرسة.");
    }
    private static JsonNode? ExpandLazyMetadata723(SqliteConnection db,SqliteTransaction tx,JsonNode? before)
    {
        var envelope=new JsonObject { ["$schoolSnapshot303"]=1,["$schoolStorage311"]=1,["database"]=before?.DeepClone() };
        return JsonNode.Parse(ExpandSnapshot311(db,tx,Encoding.UTF8.GetBytes(envelope.ToJsonString(CompactOptions)),new HydrationBudget387(MaximumPartsRequest403)))?["database"];
    }
    private static string ResolveLazyFragment723(SqliteConnection db,SqliteTransaction tx,string json,JsonNode? before,bool expanded723=false,int offset723=0)
    {
        using var check=JsonDocument.Parse(json);ValidateObjectParts403(check.RootElement);
        var next=JsonNode.Parse(json);
        var verified=new Dictionary<string,long>(StringComparer.Ordinal);
        bool HasLazy(JsonNode? value)
            => value is JsonObject obj ? obj.ContainsKey("$schoolLazyBlob723")||obj.Any(item=>HasLazy(item.Value)) : value is JsonArray arr&&arr.Any(HasLazy);
        if (!HasLazy(next)) { RejectLazyJson723(Encoding.UTF8.GetBytes(json)); return json; }
        // Only a fragment which actually reuses a media reference needs its
        // original metadata. Record-array markers use the bounded725 resolver.
        var old=expanded723?before:ExpandLazyMetadata723(db,tx,before);
        string Identity(JsonNode? value)
        {
            if(value is not JsonObject obj)return "";
            foreach(var key in new[]{"id","Id","operationId","OperationId"})
                if(obj[key] is JsonValue id&&(id.TryGetValue<string>(out var text)&&!string.IsNullOrEmpty(text)||id.TryGetValue<long>(out _)))return key+":"+id.ToJsonString();
            return "";
        }
        JsonNode? Resolve(JsonNode? value,JsonNode? prior,int arrayOffset=0)
        {
            if(value is JsonObject marker&&marker.ContainsKey("$schoolLazyBlob723"))
            {
                if(marker.Count!=2||marker["$schoolLazyBlob723"] is not JsonValue hash||!hash.TryGetValue<string>(out var sha)||marker["bytes"] is not JsonValue size||!size.TryGetValue<long>(out var length)||
                    prior is not JsonObject previous||previous.Count!=1||previous["$schoolBlob303"] is not JsonValue oldHash||!oldHash.TryGetValue<string>(out var saved)||saved!=sha)
                    throw new InvalidDataException("مرجع المرفق لا يطابق السجل المحفوظ؛ لم يُستبدل أي سجل.");
                if(!verified.TryGetValue(sha,out var actual)){actual=VerifyLazyBlob723(db,tx,sha);verified.Add(sha,actual);}
                if(length!=actual)throw new InvalidDataException("حجم مرجع المرفق لا يطابق الأصل المحفوظ.");
                return new JsonObject { ["$schoolBlob303"]=sha };
            }
            if(value is JsonObject obj)
            {
                if(HasLazy(obj)&&prior is JsonObject oldObject)
                    foreach(var identity in new[]{"id","Id","operationId","OperationId"})
                        if(oldObject.ContainsKey(identity)&&!JsonNode.DeepEquals(obj[identity],oldObject[identity]))
                            throw new InvalidDataException("لا يمكن نقل مرجع المرفق إلى هوية سجل مختلفة.");
                foreach(var property in obj.ToArray())
                {
                    var previous=prior is JsonObject oldObject2?oldObject2[property.Key]:null;
                    var replacement=Resolve(property.Value,previous);
                    if(!ReferenceEquals(replacement,property.Value))obj[property.Key]=replacement;
                }
            }
            else if(value is JsonArray arr)
            {
                Dictionary<string,JsonNode?>? identities=null;
                if(prior is JsonArray oldRows&&HasLazy(arr))
                {
                    identities=new Dictionary<string,JsonNode?>(StringComparer.Ordinal);
                    foreach(var row in oldRows)
                    {
                        var id=Identity(row);if(id.Length>0&&!identities.TryAdd(id,row))throw new InvalidDataException("هوية سجل محفوظ مكررة في مجموعة المرفقات.");
                    }
                }
                var used=new HashSet<string>(StringComparer.Ordinal);
                for(int i=0;i<arr.Count;i++)
                {
                    var id=Identity(arr[i]);
                    var previous=prior is JsonArray oldArray&&i+arrayOffset<oldArray.Count?oldArray[i+arrayOffset]:null;
                    if(identities is not null&&id.Length>0)
                    {
                        if(!used.Add(id))throw new InvalidDataException("لا يمكن تكرار هوية سجل عند إعادة استخدام مرفقه.");
                        identities.TryGetValue(id,out previous);
                    }
                    var replacement=Resolve(arr[i],previous);
                    if(!ReferenceEquals(replacement,arr[i]))arr[i]=replacement;
                }
            }
            return value;
        }
        var result=Resolve(next,old,offset723)?.ToJsonString(CompactOptions)??"null";
        RejectLazyJson723(Encoding.UTF8.GetBytes(result));return result;
    }

    private static bool SaveModernJournalPages408(SqliteConnection db, SqliteTransaction tx, JsonObject database, string school,
        Func<JsonObject, byte[]> projection)
    {
        if (database["_localSyncAck317"] is not JsonObject journal
            || journal["version"] is not JsonValue version || !version.TryGetValue<int>(out var number) || number != 1
            || journal["schoolId"] is not JsonValue identity || !identity.TryGetValue<string>(out var foundSchool) || foundSchool != school
            || journal["endpoint"] is not JsonValue endpointNode || !endpointNode.TryGetValue<string>(out var endpoint) || string.IsNullOrEmpty(endpoint)) return false;
        // Preserve the legacy writer whenever it represents a different scope.
        if (database["_localSync302"] is JsonObject legacy
            && (legacy["schoolId"]?.ToString() != school || legacy["endpoint"]?.ToString() != endpoint)) return false;
        var operations = journal["operations"];
        if (operations is not JsonArray && !(operations is JsonObject marker && marker.Count == 2 && marker["$schoolArray311"] is JsonArray && marker["$count311"] is JsonValue)) return false;
        var inspection500 = new JsonPartInspection403();
        (byte[] Bytes, bool Direct) ReadPage649(JsonObject piece, string sha)
        {
            // Most Outbox pages contain plain JSON, without attachment markers.
            // Verify the same bytes, budget and duplicate fields, then enumerate
            // them directly instead of serializing and parsing the entire page again.
            var packed = "{\"$schoolSnapshot303\":1,\"$schoolStorage311\":1,\"database\":" + piece.ToJsonString(CompactOptions) + "}";
            var budget = new HydrationBudget387(MaximumPartsRequest403);
            budget.Charge(Encoding.UTF8.GetByteCount(packed));
            var stored = ReadStoredPart403(db, tx, sha); budget.Charge(stored.Length);
            var bytes = DecodeStoredPart403(stored.Compressed, stored.Length, sha);
            try { return (bytes, inspection500.CanWriteDirect(bytes)); }
            catch (JsonException error) { throw new InvalidDataException("محتوى جزء البيانات غير صالح.", error); }
        }
        IEnumerable<JsonElement> Rows()
        {
            if (operations is JsonArray inline)
            {
                using var content = JsonDocument.Parse(projection(new JsonObject { ["operations"] = inline.DeepClone() }));
                foreach (var row in content.RootElement.GetProperty("operations").EnumerateArray()) yield return row;
                yield break;
            }
            var stored = operations!.AsObject(); var pages = stored["$schoolArray311"]!.AsArray();
            if (!stored["$count311"]!.AsValue().TryGetValue<int>(out var count) || count < 0 || pages.Count != (count + 127L) / 128)
                throw new InvalidDataException("Invalid stored Outbox page count.");
            var seen = 0;
            foreach (var page in pages)
            {
                var piece = new JsonObject { ["operations"] = new JsonObject { ["$schoolPart311"] = page?.DeepClone() } };
                // Keep the packed page bound and validate its hash/shape first.
                // Hydrate only one operation at a time when a page has media.
                var packed649 = ReadPage649(piece, page!.GetValue<string>());
                using var content = JsonDocument.Parse(packed649.Bytes);
                var rows = content.RootElement;
                if (rows.ValueKind != JsonValueKind.Array || rows.GetArrayLength() != Math.Min(128, count - seen))
                    throw new InvalidDataException("Invalid stored Outbox page length.");
                foreach (var row in rows.EnumerateArray())
                {
                    if (packed649.Direct) { yield return row; continue; }
                    // The previous whole-page decoder expanded blobs but not nested
                    // storage-part markers inside a row. Preserve those semantics.
                    var packedRow = Encoding.UTF8.GetBytes("{\"$schoolSnapshot303\":1,\"$schoolStorage311\":1,\"database\":" + row.GetRawText() + "}");
                    var budget = new HydrationBudget387(MaximumPartsRequest403); budget.Charge(packedRow.Length);
                    using var operation = JsonDocument.Parse(DecodeStorage403(db, packedRow, budget, MaximumPartsRequest403, tx, expandRootParts: false));
                    yield return operation.RootElement;
                }
                seen += rows.GetArrayLength();
            }
            if (seen != count) throw new InvalidDataException("Incomplete stored Outbox.");
        }
        SchoolSqliteSyncOutbox.SaveAckRows408(db, tx, school, endpoint, Rows());
        return true;
    }

    private static SqliteCommand PartsCommand403(SqliteConnection db, SqliteTransaction tx, string sql, params (string, object)[] parameters)
    {
        var command = db.CreateCommand(); command.Transaction = tx; command.CommandText = sql;
        foreach (var (key, value) in parameters) command.Parameters.AddWithValue(key, value);
        return command;
    }

    private static void ValidateObjectParts403(JsonElement value, bool rejectStorageReferences = false)
    {
        if (value.ValueKind == JsonValueKind.Object)
        {
            var seen = new HashSet<string>(StringComparer.Ordinal);
            foreach (var property in value.EnumerateObject())
            {
                if (!seen.Add(property.Name)) throw new InvalidDataException("Duplicate local save field.");
                if (rejectStorageReferences && property.Name is "$schoolBlob303" or "$schoolPart311" or "$schoolArray311" or "$schoolStorage311" or "$schoolSnapshot303" or "$count311" or "$schoolReuseBlob617" or "$schoolReuseJournalBlob648")
                    throw new InvalidDataException("Unexpected internal reference in a projected save.");
                ValidateObjectParts403(property.Value, rejectStorageReferences);
            }
        }
        else if (value.ValueKind == JsonValueKind.Array)
            foreach (var row in value.EnumerateArray()) ValidateObjectParts403(row, rejectStorageReferences);
    }

    private static JsonNode? EncodeFragment403(SqliteConnection db, SqliteTransaction tx, string field, string json)
    {
        if (Encoding.UTF8.GetByteCount(json) > 16 * 1024 * 1024) throw new InvalidDataException("Local value exceeds its limit.");
        using var parsed = JsonDocument.Parse(json); ValidateObjectParts403(parsed.RootElement);
        var fragment = new JsonObject { [field] = JsonNode.Parse(json) };
        var encoded = EncodePayload(db, tx, Encoding.UTF8.GetBytes(fragment.ToJsonString(CompactOptions)));
        return JsonNode.Parse(encoded)!["database"]![field]?.DeepClone();
    }

    private static bool IsJournalMediaPath648(string[] path) => path.Length == 2 && ((path[0] == "_localSyncAck317" && (path[1] == "operations" || path[1] == "groups")) || (path[0] == "_localSync302" && path[1] == "changes"));

    private static JsonNode PatchArray403(SqliteConnection db, SqliteTransaction tx, JsonNode? current, JsonElement change, bool allowMedia617, bool allowJournalMedia648)
    {
        return PatchArrayPages751(db, tx, current, change.GetProperty("beforeCount").GetInt32(), change.GetProperty("count").GetInt32(),
            change.GetProperty("pages").EnumerateArray(), allowMedia617, allowJournalMedia648);
    }
    private static JsonNode PatchArrayPages751(SqliteConnection db, SqliteTransaction tx, JsonNode? current, int beforeCount,
        int count, IEnumerable<JsonElement> pages, bool allowMedia617, bool allowJournalMedia648)
    {
        if (beforeCount < 0 || count < 0 || count > 8_000_000) throw new InvalidDataException("Invalid local array count.");
        JsonArray previous;
        if (current is JsonArray empty && empty.Count == 0 && beforeCount == 0) previous = new JsonArray();
        else if (current is JsonObject marker && marker.Count == 2 && marker["$schoolArray311"] is JsonArray parts && marker["$count311"]?.GetValue<int>() == beforeCount && parts.Count == (beforeCount + 127L) / 128) previous = parts;
        else throw new InvalidDataException("The local array base changed.");
        var total = (count + 127) / 128; var output = new JsonArray();
        for (var i = 0; i < total; i++) output.Add(i < previous.Count ? previous[i]?.DeepClone() : null);
        var changed = new HashSet<int>();
        bool previousRowsRead723=false;
        foreach (var page in pages)
        {
            var index = page.GetProperty("index").GetInt32();
            if (index < 0 || index >= total || !changed.Add(index)) throw new InvalidDataException("Invalid or duplicated local page index.");
            var json = page.GetProperty("json").GetString() ?? "";
            using var parsed = JsonDocument.Parse(json);
            if (parsed.RootElement.ValueKind != JsonValueKind.Array || parsed.RootElement.GetArrayLength() != Math.Min(128, count - index * 128)) throw new InvalidDataException("Local page row count mismatch.");
            if (page.TryGetProperty("reuseMedia617", out var reuse) && reuse.ValueKind == JsonValueKind.True)
            {
                if (!allowMedia617 || index >= previous.Count || previous[index] is null) throw new InvalidDataException("Invalid attachment reference scope.");
                using var oldPage = JsonDocument.Parse(ReadPart311(db, tx, previous[index]!.GetValue<string>()));
                var oldRows = new Dictionary<string, JsonElement>(StringComparer.Ordinal);
                foreach (var row in oldPage.RootElement.EnumerateArray())
                    if (row.ValueKind == JsonValueKind.Object && row.TryGetProperty("id", out var id) && id.ValueKind == JsonValueKind.String)
                        if (!oldRows.TryAdd(id.GetString()!, row)) throw new InvalidDataException("Duplicate retained attachment identity.");
                ValidateObjectParts403(parsed.RootElement);
                var nextRows = JsonNode.Parse(json)!.AsArray();
                var checkedRefs = new HashSet<string>(StringComparer.Ordinal);
                foreach (var item in nextRows)
                {
                    if (item is not JsonObject row) continue;
                    foreach (var field in new[] { "data", "dataUrl" })
                    {
                        if (row[field] is not JsonObject reference || !reference.ContainsKey("$schoolReuseBlob617")) continue;
                        var identity = row["id"]?.GetValue<string>() ?? "";
                        var sha = reference["$schoolReuseBlob617"]?.GetValue<string>() ?? "";
                        if (reference.Count != 1 || sha.Length != 64 || !sha.All(System.Uri.IsHexDigit) ||
                            !oldRows.TryGetValue(identity, out var oldRow) || !oldRow.TryGetProperty(field, out var oldBody) ||
                            oldBody.ValueKind != JsonValueKind.Object || oldBody.GetPropertyCount() != 1 ||
                            !oldBody.TryGetProperty("$schoolBlob303", out var oldRef) || oldRef.GetString() != sha)
                            throw new InvalidDataException("Attachment reference does not match its saved record.");
                        if (checkedRefs.Add(sha))
                        {
                            using var q = PartsCommand403(db, tx, "SELECT bytes,data_gzip FROM workspace_blobs303 WHERE sha256=$sha", ("$sha", sha));
                            using var r = q.ExecuteReader();
                            if (!r.Read()) throw new InvalidDataException("Missing retained attachment.");
                            var length = r.GetInt64(0); var legacy = (byte[])r[1]; r.Close();
                            var file = DocumentPath(db, sha);
                            if (File.Exists(file)) { using var source = File.OpenRead(file); VerifyDocument649(source, length, sha); }
                            else if (legacy.Length > 0) { using var source = new MemoryStream(legacy); VerifyDocument649(source, length, sha); }
                            else throw new InvalidDataException("Missing retained attachment file.");
                        }
                        row[field] = new JsonObject { ["$schoolBlob303"] = sha };
                    }
                }
                // Do not let a wire placeholder escape into other stored fields.
                json = nextRows.ToJsonString(CompactOptions);
                if (json.Contains("\"$schoolReuseBlob617\"", StringComparison.Ordinal)) throw new InvalidDataException("Unresolved attachment reference.");
            }
            if (page.TryGetProperty("reuseJournalMedia648", out var journalReuse) && journalReuse.ValueKind == JsonValueKind.True)
            {
                if (!allowJournalMedia648 || index >= previous.Count || previous[index] is null || (page.TryGetProperty("reuseMedia617", out var attachmentReuse) && attachmentReuse.ValueKind == JsonValueKind.True)) throw new InvalidDataException("Invalid journal reference scope.");
                using var oldPage = JsonDocument.Parse(ReadPart311(db, tx, previous[index]!.GetValue<string>()));
                ValidateObjectParts403(parsed.RootElement);
                var next = JsonNode.Parse(json)!.AsArray(); var verified = new HashSet<string>(StringComparer.Ordinal);
                RestoreJournalMedia648(db, tx, next, oldPage.RootElement, verified);
                json = next.ToJsonString(CompactOptions);
                if (json.Contains("\"$schoolReuseJournalBlob648\"", StringComparison.Ordinal)) throw new InvalidDataException("Unresolved journal reference.");
            }
            if(page.TryGetProperty("reuseLazy723",out var reuseLazy723)&&reuseLazy723.ValueKind==JsonValueKind.True)
            {
                previousRowsRead723=true;
                json=ResolveLazyArrayPage725(db,tx,json,current,index);
            }
            else RejectLazyJson723(Encoding.UTF8.GetBytes(json));
            var packed = EncodeFragment403(db, tx, "rows", json) as JsonObject ?? throw new InvalidDataException("Invalid encoded local page.");
            if (packed["$schoolArray311"] is not JsonArray ids || ids.Count != 1) throw new InvalidDataException("Invalid encoded local page count.");
            output[index] = ids[0]!.DeepClone();
        }
        for (var i = 0; i < total; i++)
            if (output[i] == null || !changed.Contains(i) && Math.Min(128, beforeCount - i * 128) != Math.Min(128, count - i * 128)) throw new InvalidDataException("A resized or new local page is missing.");
        if(previousRowsRead723) ValidateArrayIdentities725(db,tx,output);
        return total == 0 ? new JsonArray() : new JsonObject { ["$schoolArray311"] = output, ["$count311"] = count };
    }

    // The reference is valid only at the same exact structural position in
    // the SHA-verified old page, and the stored body is checked before reuse.
    private static void RestoreJournalMedia648(SqliteConnection db, SqliteTransaction tx, JsonNode node, JsonElement old, HashSet<string> verified)
    {
        JsonNode? Resolve(JsonNode? value, JsonElement before)
        {
            if (value is JsonObject marker && marker.ContainsKey("$schoolReuseJournalBlob648"))
            {
                var sha = marker["$schoolReuseJournalBlob648"]?.GetValue<string>() ?? "";
                if (marker.Count != 1 || sha.Length != 64 || !sha.All(System.Uri.IsHexDigit) || before.ValueKind != JsonValueKind.Object || before.GetPropertyCount() != 1 || !before.TryGetProperty("$schoolBlob303", out var oldSha) || oldSha.ValueKind != JsonValueKind.String || oldSha.GetString() != sha)
                    throw new InvalidDataException("Journal reference does not match its saved body.");
                if (verified.Add(sha))
                {
                    using var q = PartsCommand403(db, tx, "SELECT bytes,data_gzip FROM workspace_blobs303 WHERE sha256=$sha", ("$sha", sha));
                    using var r = q.ExecuteReader();
                    if (!r.Read()) throw new InvalidDataException("Missing retained journal body.");
                    var length = r.GetInt64(0); var legacy = (byte[])r[1]; r.Close();
                    var file = DocumentPath(db, sha);
                    if (File.Exists(file)) { using var source = File.OpenRead(file); VerifyDocument649(source, length, sha); }
                    else if (legacy.Length > 0) { using var source = new MemoryStream(legacy); VerifyDocument649(source, length, sha); }
                    else throw new InvalidDataException("Missing retained journal file.");
                }
                return new JsonObject { ["$schoolBlob303"] = sha };
            }
            if (value is JsonObject obj)
            {
                foreach (var entry in obj.ToArray())
                {
                    var previous = before.ValueKind == JsonValueKind.Object && before.TryGetProperty(entry.Key, out var field) ? field : default;
                    var replacement = Resolve(entry.Value, previous);
                    if (!ReferenceEquals(entry.Value, replacement)) obj[entry.Key] = replacement;
                }
            }
            else if (value is JsonArray arr)
            {
                for (int i = 0; i < arr.Count; i++)
                {
                    var prior = before.ValueKind == JsonValueKind.Array && i < before.GetArrayLength() ? before[i] : default;
                    var replacement = Resolve(arr[i], prior);
                    if (!ReferenceEquals(arr[i], replacement)) arr[i] = replacement;
                }
            }
            return value;
        }
        if (!ReferenceEquals(Resolve(node, old), node)) throw new InvalidDataException("Invalid journal root reference.");
    }
}

