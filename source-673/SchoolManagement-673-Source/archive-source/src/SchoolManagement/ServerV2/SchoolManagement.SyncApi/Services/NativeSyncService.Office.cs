using System.Data;
using System.Globalization;
using System.Text;
using System.Text.Json.Nodes;
using System.Text.RegularExpressions;
using Npgsql;
using SchoolManagement.SyncApi.Infrastructure;

namespace SchoolManagement.SyncApi.Services;

internal sealed partial class NativeSyncService
{
    private static bool IsOffice403(JsonObject user)
    {
        if (IsAdmin(user) || IsPortal(user) || Text(user,"deletedAt").Length > 0 || user.ContainsKey("active") && !Yes(user,"active")) return false;
        var role = Regex.Replace(Text(user,"role"), "[\\s_-]", "").ToLowerInvariant();
        if (Text(user,"branchId").Length > 0 && !Yes(user,"isFullAdmin") && !Text(user,"username").Equals("admin",StringComparison.OrdinalIgnoreCase)
            && new[] { "manager","schoolmanager","مدير","مديرالمدرسة","مديرالمدرسه" }.Contains(role)) return true;
        return role.StartsWith("role250",StringComparison.Ordinal) || new[] {
            "registrar","controller","viceprincipal","accountant","cashier","archivist","storekeeper","supervisor","floorsupervisor","broadcastsupervisor","employee",
            "إداري","اداري","موظف","محاسب","امينالصندوق","مشرف","مشرفالدور","رئيسالكنترول","مسؤولالارشيف","امينالمخزن"
        }.Contains(role);
    }
    private static void RequireOffice403(Actor actor)
    { if (!IsOffice403(actor.User)) throw new ApiProblemException(403,"OFFICE_ACCOUNT_REQUIRED","حساب قسم فعال ومحدد الصلاحيات مطلوب."); }

    private static string OfficeCreatedAt403(string id)
    {
        // The existing immutable O-<base36 milliseconds>-<random> identity
        // already contains creation time. Retries must not invent a new time.
        try {
            var token=id.Split('-')[1];long milliseconds=0;
            if(token.Length is < 1 or > 11)throw new FormatException();
            foreach(var c in token){var digit=c is >= '0' and <= '9'?c-'0':c is >= 'a' and <= 'z'?c-'a'+10:-1;if(digit<0)throw new FormatException();milliseconds=checked(milliseconds*36+digit);}
            return DateTimeOffset.FromUnixTimeMilliseconds(milliseconds).ToString("yyyy-MM-dd'T'HH:mm:ss.fff'Z'",CultureInfo.InvariantCulture);
        } catch(Exception ex) when(ex is FormatException or OverflowException or ArgumentOutOfRangeException or IndexOutOfRangeException) {
            throw new ApiProblemException(400,"INVALID_OFFICE_REQUEST","وقت إنشاء أصل دفعة القسم غير صالح.");
        }
    }

    private async Task<JsonObject> ReadOffice403Async(NpgsqlConnection db,NpgsqlTransaction tx,Actor actor,CancellationToken ct)
    {
        var store = await SchoolDocumentStore.OpenAsync(db,tx,actor.SchoolId,ct);
        var definitions = new HashSet<string>(new[] { "branches250","roleTemplates250","registrationPeriods" },StringComparer.Ordinal);
        var context = await store.ReadAsync(path => definitions.Contains(path[^1]),ct);
        var plan = await rules.RunAsync("officePlan403",OfficeReadProjection465.PlanInput495(context,actor.User),ct);
        var selected = (plan["tables"] as JsonArray ?? []).Select(n=>n?.ToString()??"").ToHashSet(StringComparer.Ordinal);
        selected.UnionWith(new[] { "years","financialYears","classes","staff","staffYears","students","studentGuardians292","v12.roleTemplates250","v12.registrationPeriods","v12.journalEntries","invoices","branches","v12.branches250" });
        // The trusted plan may exclude photos this account can never receive.
        // All authorization witnesses and the final field/row guard remain.
        // A request cannot opt into this SQL projection or enable private data.
        var data = await store.ReadOfficeProjection454Async(
            path => selected.Contains(string.Join('.',path)), Yes(plan,"omitStudentPhotos454"),ct);
        data["users"] = new JsonArray(actor.User.DeepClone());
        data["v12"] ??= new JsonObject();
        return await OfficeReadProjection465.RunAsync(rules,new() { ["database"]=data,["actor"]=actor.User.DeepClone() },ct);
    }

    private static JsonArray OfficeFieldChanges403(JsonArray originals)
    {
        var before = new JsonObject { ["v12"]=new JsonObject() };
        var after = new JsonObject { ["v12"]=new JsonObject() };
        var ids = new HashSet<string>(StringComparer.Ordinal);
        foreach (var change in originals.OfType<JsonObject>())
        {
            var table = Text(change,"table"); var id = Text(change,"id");
            if (!Regex.IsMatch(table,"^(?:v12\\.)?[A-Za-z][A-Za-z0-9]*$") || id.Length is < 1 or > 256 || !ids.Add(table+"|"+id) || !change.ContainsKey("before") || !change.ContainsKey("after"))
                throw new ApiProblemException(400,"INVALID_OFFICE_CHANGE","مجموعة أو هوية عملية القسم غير صالحة.");
            foreach (var side in new[] { "before","after" })
            {
                var value = change[side];
                if (value is not null && (value is not JsonObject row || Text(row,"id") != id))
                    throw new ApiProblemException(400,"INVALID_OFFICE_CHANGE","هوية سجل القسم لا تطابق أصل العملية.");
                var target = side=="before"?before:after; var parts=table.Split('.');
                var parent=parts.Length==1?target:target["v12"]!.AsObject();
                parent[parts[^1]] ??= new JsonArray();
                if (value is not null) parent[parts[^1]]!.AsArray().Add(value.DeepClone());
            }
        }
        // The caller sent projected rows. Diffing their fields preserves hidden
        // fields in the authoritative record when JsonDelta applies this list.
        return Diff(before,after);
    }

    private static JsonArray? OfficeGradeValidationChanges495(JsonObject before,JsonObject after,JsonArray changes)
    {
        // A school's first audit can include the already-applied, exact
        // absent-to-empty initializer. It has no business row to validate in
        // the private grade cohort, and must not disable that bounded path.
        var records=new JsonArray(changes.OfType<JsonObject>().Where(change=>!(
            Yes(change,"ensureCollection") && change["path"] is JsonArray {Count:2} path &&
            path[0]?.ToString()=="v12" && path[1]?.ToString()=="operationLedger" &&
            !Yes(change,"beforeExists") && Yes(change,"afterExists") && change["after"] is JsonArray {Count:0}
        )).Select(change=>(JsonNode?)change.DeepClone()).ToArray());
        return GradeDecision374(records)?CompactStorageChanges(before,after,records):null;
    }

    private async Task<object> OfficeSync403Async(JsonObject request,CancellationToken ct)
    {
        if (request["changes"] is not JsonArray originals || originals.Count > 1000 || originals.Any(n=>n is not JsonObject))
            throw new ApiProblemException(400,"INVALID_OFFICE_BATCH","دفعة القسم تتطلب قائمة سجلات صحيحة لا تتجاوز ألف سجل.");
        var id=Text(request,"requestId");
        if (originals.Count>0 && !Regex.IsMatch(id,"^O-[A-Za-z0-9][A-Za-z0-9_-]{7,180}$") || originals.Count==0 && id.Length>0)
            throw new ApiProblemException(400,"INVALID_OFFICE_REQUEST","معرف دفعة القسم لا يطابق تغييراتها.");
        if (Encoding.UTF8.GetByteCount(originals.ToJsonString())>8*1024*1024)
            throw new ApiProblemException(413,"OFFICE_BATCH_TOO_LARGE","دفعة القسم تجاوزت حد النقل الآمن؛ أصولها المحلية لم تُعتمد.");

        var acknowledged=new List<string>();
        if(originals.Count>0)
        {
            await using var db=await database.OpenAsync(ct);
            await using var tx=await db.BeginTransactionAsync(IsolationLevel.ReadCommitted,ct);
            var actor=await AuthenticateAsync(db,tx,request,true,ct); RequireOffice403(actor);
            await BindDeviceAsync(db,tx,actor,request,ct,false);
            var hash=Hashing.Sha256Hex(CanonicalJson(new JsonObject {
                ["action"]="office_sync",["schoolId"]=actor.SchoolId,["userId"]=actor.UserId,["requestId"]=id,["changes"]=originals.DeepClone()
            }));
            var receipt=await ReceiptAsync(db,tx,actor,id,ct);
            if(receipt is not null)
            {
                if(Text(receipt,"userId")!=actor.UserId||!Hashing.FixedEqualsHex(Text(receipt,"payloadHash"),hash))
                    throw new ApiProblemException(409,"OPERATION_ID_REUSED_WITH_DIFFERENT_PAYLOAD","معرف العملية مستخدم بمحتوى أو حساب آخر.");
                if(Text(receipt,"status")!="Applied")throw new ApiProblemException(409,"OFFICE_RECEIPT_NOT_APPLIED","لم يكتمل اعتماد أصل العملية بعد.");
            }
            else
            {
                var revision=Number(request,"revision",-1);
                if(revision<0||revision>actor.Revision)throw new ApiProblemException(409,"SYNC_CURSOR_AHEAD","أساس عملية القسم غير صالح.");
                await CheckResetBarrierAsync(db,tx,actor,revision,OfficeCreatedAt403(id),ct);
                var changes=OfficeFieldChanges403(originals);
                var admission = originals.Count==1 && originals[0] is JsonObject single && Text(single,"table")=="v12.registrationRequests"
                    && single["before"] is null && single["after"] is JsonObject intent && Text(intent,"source")=="registrar718"
                    && Text(single,"id")==Text(intent,"id") && id.EndsWith("-"+Text(intent,"id"),StringComparison.Ordinal) ? intent : null;
                if(admission is null && originals.OfType<JsonObject>().Any(c=>Text(c["after"],"source")=="registrar718"))
                    throw new ApiProblemException(409,"REGISTRAR_ADMISSION_INVALID","أرسل طلب تسجيل واحدًا مستقلاً.");
                var store=await SchoolDocumentStore.OpenAsync(db,tx,actor.SchoolId,ct);
                var before=await ReadValidationScopeAsync(db,tx,actor,store,changes,ct);
                // Credentials/ACL can be refreshed in school_accounts before
                // the mirrored user record. The authenticated account wins in
                // both private images; this overlay itself is never a write.
                var actors=before["users"] as JsonArray??new JsonArray();
                for(var i=actors.Count-1;i>=0;i--)if(Text(actors[i],"id")==actor.UserId)actors.RemoveAt(i);
                actors.Add(actor.User.DeepClone());before["users"]=actors;
                // A first row still needs the established absent-collection
                // precondition; projection-created empty lists are not storage.
                var initializations=new JsonArray();
                foreach(var table in originals.OfType<JsonObject>().Where(c=>c["before"] is null&&c["after"] is not null).Select(c=>Text(c,"table")).Distinct())
                {
                    var parts=table.Split('.');if(store.HasStoredPath361(parts))continue;
                    var parent=parts.Length==1?before:before["v12"]!.AsObject();
                    if(parent[parts[^1]] is JsonArray {Count:0})parent.Remove(parts[^1]);
                    initializations.Add(new JsonObject { ["path"]=new JsonArray(parts.Select(p=>(JsonNode?)JsonValue.Create(p)).ToArray()),["beforeExists"]=false,["before"]=null,["afterExists"]=true,["after"]=new JsonArray(),["ensureCollection"]=true });
                }
                foreach(var change in changes)initializations.Add(change!.DeepClone());changes=initializations;
                if(admission is not null){
                    var produced=await rules.RunAsync("registrarAdmission718",new(){["before"]=before.DeepClone(),["actor"]=actor.User.DeepClone(),["command"]=admission.DeepClone(),["schoolId"]=actor.SchoolId},ct);
                    changes=produced["changes"]?.AsArray()??throw new InvalidOperationException("Missing registration changes.");
                }
                var after=before.DeepClone().AsObject();foreach(var change in changes)JsonDelta.Apply(after,Element(change!));
                // Account, template, field rights and both row scopes are always
                // checked against server records, never a request's user object.
                if(admission is null)await rules.RunAsync("officeValidate403",new() { ["before"]=before.DeepClone(),["after"]=after.DeepClone(),["actor"]=actor.User.DeepClone(),["officeChanges"]=originals.DeepClone() },ct);
                // Original field preconditions and office permissions already
                // passed above. Reuse the same private grade validation shape
                // and current family ACL as the administrative ACK path; never
                // rewrite the submitted request, receipt hash or operation ID.
                var validationChanges495=OfficeGradeValidationChanges495(before,after,changes)??changes;
                var ruleInput495=new JsonObject { ["before"]=before.DeepClone(),["after"]=after,["actor"]=actor.User.DeepClone(),["changes"]=validationChanges495.DeepClone(),["operationId"]=id,["compactValidation350"]=true };
                if(admission is not null)ruleInput495["generatedAdmission718"]=Text(admission,"id");
                if(originals.OfType<JsonObject>().Any(change=>Text(change,"table")=="v12.gradeSubmissions"))
                    ruleInput495["livePublicationAccounts404"]=await ReadPublicationAccounts404Async(db,tx,actor.SchoolId,ct);
                var validated=await rules.RunAsync("validate",ruleInput495,ct);
                ApplyCanonical350(after,validated);
                var committed=Diff(before,after);var next=actor.Revision+1;
                await ValidateAndSaveAsync(db,tx,actor,store,before,after,committed,id,ct,Yes(validated,"lifecycle349"),Yes(validated,"gradeMigration349"),validated["archivedClasses350"] as JsonArray,Text(request,"installationId"));
                await SaveChangesAsync(db,tx,actor.SchoolId,next,committed,ct);
                await SaveReceiptAsync(db,tx,actor,id,Text(request,"installationId"),hash,"Applied",next,"",ct);
            }
            await tx.CommitAsync(ct);acknowledged.Add(id);
        }

        await using var readDb=await database.OpenAsync(ct);
        await using var readTx=await readDb.BeginTransactionAsync(IsolationLevel.ReadCommitted,ct);
        var current=await AuthenticateAsync(readDb,readTx,request,true,ct);RequireOffice403(current);
        await BindDeviceAsync(readDb,readTx,current,request,ct,false);
        var unchanged=UnchangedView403(current,request,"officeConditional403Version");
        if(unchanged is not null)
        {
            await readTx.CommitAsync(ct);
            return new { ok=true,schoolId=current.SchoolId,revision=current.Revision,requestId=id,acknowledged,
                database=(object?)null,changes349=(object?)null,viewHash349=unchanged.Hash,viewFrom349=unchanged.Hash,viewMode349="unchanged",scopedDelta349=1,user=unchanged.User403,
                officeOperations403Version=1,officeConditional403Version=1 };
        }
        var projected=await ReadOffice403Async(readDb,readTx,current,ct);
        await readTx.CommitAsync(ct);
        // Office filtering depends on stored permissions/year assignments; it
        // contains no wall-clock visibility rule. Use the bounded cache lease.
        var view=ProjectView349(current,request,projected["database"]!.AsObject(),projected["user"],DateTimeOffset.UtcNow.AddMinutes(5));
        return new { ok=true,schoolId=current.SchoolId,revision=current.Revision,requestId=id,acknowledged,
            database=view.Database,changes349=view.Changes,viewHash349=view.Hash,viewFrom349=view.From,viewMode349=view.Mode,scopedDelta349=1,user=projected["user"],
            officeOperations403Version=1,officeConditional403Version=1 };
    }
}
