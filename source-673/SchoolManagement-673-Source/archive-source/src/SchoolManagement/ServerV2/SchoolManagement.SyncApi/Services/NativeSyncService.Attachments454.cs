using System.Text;
using System.Text.Json.Nodes;
using Npgsql;
using SchoolManagement.SyncApi.Infrastructure;

namespace SchoolManagement.SyncApi.Services;

internal sealed partial class NativeSyncService
{
    // Status only advertises revalidation of the exact obsolete rejection.
    // The original receipt remains Failed and the immutable ID/hash/payload
    // must pass every normal guard again before any business effect or ACK.
    private static bool AttachmentUnsupportedReceipt454(JsonObject row)
    {
        if(Text(row,"status")!="Failed"||Text(row,"phase")!="Failed"||row["revision"] is not JsonValue value||!value.TryGetValue<long>(out var revision)||revision!=0||Text(row,"errorCode")!="DOMAIN_GUARD_NOT_PORTED")return false;
        const string root="حارس هذا النوع من السجلات لم يكتمل بعد؛ العملية المحلية محفوظة: studentAttachments292";
        var message=Text(row,"message");if(message==root||message==root+".")return true;
        if(!message.StartsWith(root+".",StringComparison.Ordinal))return false;
        var suffix=message[(root.Length+1)..];if(suffix.Length is < 8 or > 2048)return false;
        try
        {
            var selector=JsonNode.Parse(suffix);
            return AttachmentSelector454(selector)&&selector!.ToString().Replace("\r\n","\n",StringComparison.Ordinal)==suffix.Replace("\r\n","\n",StringComparison.Ordinal);
        }
        catch(System.Text.Json.JsonException){return false;}
    }

    // This reader is eligible only for keyed attachment mutations with their
    // own append-only audit. Every changed existing attachment is read in full.
    // Untouched peers retain metadata for ownership/version/size uniqueness;
    // their immutable data bodies can never be emitted by keyed compaction.
    private static bool StudentAttachmentOperation454(JsonArray changes)
    {
        var managed = false;
        foreach (var item in changes)
        {
            if (item is not JsonObject change || change["path"] is not JsonArray path || path.Count == 0) return false;
            var root = path[0]?.ToString();
            if (root == "studentAttachments292")
            {
                if (path.Count == 1 && EmptyInitialization(change)) continue;
                if (path.Count < 2 || !AttachmentSelector454(path[1])) return false;
                managed = true; continue;
            }
            if(root=="settings"&&path.Count>=2&&path[1]?.ToString()=="attachmentSettings292") {managed=true;continue;}
            if (root != "v12" || path.Count < 2) return false;
            var field = path[1]?.ToString();
            if (field == "operationLedger")
            {
                if (path.Count == 2 && EmptyInitialization(change)) continue;
                if (path.Count != 3 || !AttachmentSelector454(path[2]) || Yes(change,"beforeExists") || !Yes(change,"afterExists") || change["after"] is not JsonObject audit || Text(audit,"kind") != "studentAttachment292" || Text(audit,"table") != "studentAttachments292") return false;
                managed = true; continue;
            }
            if (field == "operationCount" && path.Count == 2) continue;
            if (field == "schoolLicenseUsage" && path.Count == 3 && path[2]?.ToString() is "trialUsed" or "licenseUsed") continue;
            return false;
        }
        return managed;
    }
    private static bool AttachmentSelector454(JsonNode? value)
        => value is JsonObject {Count:1} selector && selector["id"] is JsonValue id && id.ToString().Length is > 0 and <= 200
            && (id.TryGetValue<string>(out _) || id.TryGetValue<long>(out _) || id.TryGetValue<System.Text.Json.JsonElement>(out var element) && element.ValueKind is System.Text.Json.JsonValueKind.String or System.Text.Json.JsonValueKind.Number);

    private sealed class AttachmentReadBudget454
    {
        private long _bytes;
        internal void Add(string json) => Reserve(Encoding.UTF8.GetByteCount(json));
        internal void Reserve(long bytes)
        {
            if (bytes < 0 || bytes > 64L * 1024 * 1024 - _bytes) throw new ApiProblemException(413,"VALIDATION_SCOPE_TOO_LARGE","نطاق المرفقات المحدد يتجاوز ميزانية التحقق؛ بقيت العملية محفوظة دون اعتماد جزئي.");
            _bytes += bytes;
        }
    }
    private static async Task<JsonArray> AttachmentRows454Async(NpgsqlConnection db,NpgsqlTransaction tx,Actor actor,AttachmentReadBudget454 budget,string key,string predicate,CancellationToken ct,(string,object)[] parameters,string projection="payload")
    {
        // SQL fragments are internal constants, never wire values. All school,
        // entity, student and related-record identities are bound parameters.
        var bindings=new[]{("school",(object)actor.SchoolId),("collection",(object)key)}.Concat(parameters).ToArray();
        var selected=" FROM school_records WHERE school_id=@school AND collection_path=@collection AND ("+predicate+")";
        // Measure the actual selected projection in SQL before transferring any
        // JSON bodies. Unknown/stale cached budgets cannot admit oversized data.
        long reserved;
        await using(var measure=Command(db,tx,"SELECT COALESCE(sum(octet_length(("+projection+")::text)),0)::bigint"+selected,bindings))
            reserved=(long)(await measure.ExecuteScalarAsync(ct))!;
        budget.Reserve(reserved);
        await using var command=Command(db,tx,"SELECT ("+projection+")::text"+selected+" ORDER BY position",bindings);
        var rows=new JsonArray();long actual=0;await using var reader=await command.ExecuteReaderAsync(ct);
        while(await reader.ReadAsync(ct)) {var text=reader.GetString(0);actual+=Encoding.UTF8.GetByteCount(text);if(actual>reserved)throw new InvalidDataException("Attachment projection changed during bounded read.");rows.Add(JsonNode.Parse(text));}
        if(actual!=reserved)throw new InvalidDataException("Attachment projection changed during bounded read.");
        return rows;
    }
    private static async Task<JsonObject> ReadStudentAttachmentScope454Async(NpgsqlConnection db,NpgsqlTransaction tx,Actor actor,SchoolDocumentStore store,JsonArray changes,CancellationToken ct)
    {
        if(!StudentAttachmentOperation454(changes))throw new InvalidOperationException("Attachment reader requires an eligible operation.");
        var attachments=new HashSet<string>(StringComparer.Ordinal);var audits=new HashSet<string>(StringComparer.Ordinal);var students=new HashSet<string>(StringComparer.Ordinal);var links=new Dictionary<string,HashSet<string>>(StringComparer.Ordinal);
        void Related(JsonObject? row)
        {
            if(row is null)return;
            if(Text(row,"studentId") is {Length:>0} student)students.Add(student);
            var type=Text(row,"relatedType");var id=Text(row,"relatedId");
            if(type.Length==0||id.Length==0)return;
            if(!links.TryGetValue(type,out var values))links[type]=values=new(StringComparer.Ordinal);values.Add(id);
        }
        foreach(var change in changes.OfType<JsonObject>())
        {
            var path=change["path"]!.AsArray();
            if(path[0]?.ToString()=="studentAttachments292"&&path.Count>1){attachments.Add(Text(path[1],"id"));Related(change["after"] as JsonObject);Related(change["before"] as JsonObject);}
            if(path.Count==3&&path[0]?.ToString()=="v12"&&path[1]?.ToString()=="operationLedger")
            {
                audits.Add(Text(path[2],"id"));Related(change["after"]?["before"] as JsonObject);Related(change["after"]?["after"] as JsonObject);
            }
        }
        var budget=new AttachmentReadBudget454();
        var definitions=new HashSet<string>(new[]{"years","financialYears","classes","branches","branches250","roleTemplates250","roleTemplates","yearClosings"},StringComparer.Ordinal);
        var data=await store.ReadAsync(path=>definitions.Contains(path[^1])||path.Length>=2&&path[0]=="settings"&&path[1] is "attachmentSettings292" or "academicYearId" or "closedYearIds",ct);
        budget.Add(data.ToJsonString());data["v12"]??=new JsonObject();
        data["users"]=await AttachmentRows454Async(db,tx,actor,budget,"[\"users\"]","entity_id=@actor",ct,[("actor",actor.UserId)]);
        if(!Rows(data,"users").Any(u=>Text(u,"id")==actor.UserId))throw new ApiProblemException(403,"ACCOUNT_NOT_FOUND","حساب منفذ المرفق غير موجود في المدرسة.");
        // First read only relationship metadata from authoritative old rows.
        // A forged after.studentId cannot hide another pupil's actual record.
        var oldLinks=await AttachmentRows454Async(db,tx,actor,budget,"[\"studentAttachments292\"]","entity_id=ANY(@ids)",ct,[("ids",attachments.ToArray())],"payload - ARRAY['data','dataUrl']");
        foreach(var row in oldLinks.OfType<JsonObject>())Related(row);
        var peers=await AttachmentRows454Async(db,tx,actor,budget,"[\"studentAttachments292\"]","entity_id=ANY(@ids) OR payload->>'studentId'=ANY(@students)",ct,[("ids",attachments.ToArray()),("students",students.ToArray())],"CASE WHEN entity_id=ANY(@ids) THEN payload ELSE payload - ARRAY['data','dataUrl'] END");
        if(store.HasStoredPath361(["studentAttachments292"]))data["studentAttachments292"]=peers;else if(peers.Count>0)throw new InvalidDataException("Attachment rows lack their collection.");
        data["students"]=await AttachmentRows454Async(db,tx,actor,budget,"[\"students\"]","entity_id=ANY(@students)",ct,[("students",students.ToArray())]);
        var guardians=Rows(data,"students").SelectMany(s=>new[]{Text(s,"guardianId"),Text(s,"parentId")}).Where(s=>s.Length>0).Distinct(StringComparer.Ordinal).ToArray();
        data["guardians"]=await AttachmentRows454Async(db,tx,actor,budget,"[\"guardians\"]","entity_id=ANY(@ids)",ct,[("ids",guardians)]);
        foreach(var (type,path) in new[]{("registration",new[]{"v12","registrationRequests"}),("dataRequest",new[]{"v12","dataChangeRequests"}),("payment",new[]{"v12","onlinePaymentRequests"}),("invoice",new[]{"invoices"})})
        {
            var ids=links.GetValueOrDefault(type)?.ToArray()??[];
            var rows=await AttachmentRows454Async(db,tx,actor,budget,SchoolDocumentStore.Key(path),"entity_id=ANY(@ids)",ct,[("ids",ids)]);
            if(path.Length==1)data[path[0]]=rows;else data["v12"]![path[1]]=rows;
        }
        var ledger=await AttachmentRows454Async(db,tx,actor,budget,"[\"v12\",\"operationLedger\"]","entity_id=ANY(@ids)",ct,[("ids",audits.ToArray())]);
        if(store.HasStoredPath361(["v12","operationLedger"]))data["v12"]!["operationLedger"]=ledger;else if(ledger.Count>0)throw new InvalidDataException("Attachment audit rows lack their collection.");
        return data;
    }

    // The trusted replay may restore only a save clock omitted by the legacy
    // client delta. Keep the host output allowlist bounded to an authenticated
    // attachment audit; it cannot replace a body, owner, version or collection.
    private static bool AttachmentTimestampCorrection454(JsonObject after,JsonObject validated,JsonObject correction)
    {
        if(!Yes(validated,"attachmentCorrection454")||correction["path"] is not JsonArray {Count:3} path||path[0]?.ToString()!="studentAttachments292"||path[2]?.ToString()!="updatedAt"||!AttachmentSelector454(path[1])||!Yes(correction,"afterExists")||correction["after"] is not JsonValue value||!value.TryGetValue<string>(out var stamp))return false;
        if(!DateTimeOffset.TryParseExact(stamp,"yyyy-MM-dd'T'HH:mm:ss.fff'Z'",System.Globalization.CultureInfo.InvariantCulture,System.Globalization.DateTimeStyles.AssumeUniversal,out _))return false;
        var row=Rows(after,"studentAttachments292").SingleOrDefault(r=>Text(r,"id")==Text(path[1],"id"));
        if(row is null||row.ContainsKey("updatedAt")!=Yes(correction,"beforeExists")||!JsonNode.DeepEquals(row["updatedAt"],correction["before"]))return false;
        foreach(var audit in NestedRows(after,"operationLedger"))
        {
            if(Text(audit,"kind")!="studentAttachment292"||Text(audit,"table")!="studentAttachments292"||Text(audit,"at")!=stamp||audit["after"] is not JsonObject state)continue;
            var action=Text(audit,"action");
            if(action=="migrateReplace"&&Text(state,"uploadedAt")==stamp&&Text(state,"replacesId")==Text(row,"id")&&Text(row,"supersededById")==Text(state,"id")&&row["current"]?.ToString()=="false")return true;
            if(Text(state,"updatedAt")!=stamp)continue;
            if(action=="replace"&&Text(state,"replacesId")==Text(row,"id")&&Text(row,"supersededById")==Text(state,"id")&&row["current"]?.ToString()=="false")return true;
            if(Text(audit,"recordId")!=Text(row,"id")||Text(state,"id")!=Text(row,"id"))continue;
            if(action is "approve" or "reject"&&Text(row,"reviewedAt")==stamp&&Text(row,"status")==Text(state,"status"))return true;
            if(action=="delete"&&Text(row,"deletedAt")==stamp&&row["current"]?.ToString()=="false")return true;
        }
        return false;
    }
}
