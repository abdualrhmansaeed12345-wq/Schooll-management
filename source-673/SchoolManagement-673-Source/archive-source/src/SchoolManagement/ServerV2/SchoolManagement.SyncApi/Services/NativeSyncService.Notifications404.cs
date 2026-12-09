using System.Data;
using System.Globalization;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json.Nodes;
using System.Text.RegularExpressions;
using Npgsql;
using SchoolManagement.SyncApi.Infrastructure;

namespace SchoolManagement.SyncApi.Services;

internal sealed partial class NativeSyncService
{
    private sealed record NotificationProof404(string Fingerprint, string Cursor, DateTimeOffset At, DateTimeOffset Until);
    private readonly object _notificationLock404 = new();
    private readonly Dictionary<string, NotificationProof404> _notificationProofs404 = new(StringComparer.Ordinal);
    private const int NotificationProofLimit404 = 4096;
    private const int NotificationReadLimit404 = 8 * 1024 * 1024;
    private static ApiProblemException NotificationRevoked404() =>
        new(401, "NOTIFICATION_SESSION_REVOKED", "انتهت جلسة الإشعارات أو تغير تصريحها؛ يلزم تجديدها من الحساب الحالي.");
    private static string NotificationRole404(JsonObject user) =>
        Regex.Replace(Text(user,"role").Replace('أ','ا').Replace('إ','ا').Replace('آ','ا').Replace('ة','ه'), "[\\s_-]", "").ToLowerInvariant();
    private static string NotificationKind404(Actor actor) => TailorRole568(actor.User) ? "" : actor.Admin ? "admin" : IsPortal(actor.User) ? "portal" : IsOffice403(actor.User) ? "office" : "";
    private static bool NotificationActive404(Actor actor)
    {
        var status = Text(actor.User,"accountStatus").Trim().ToLowerInvariant();
        return (!actor.User.ContainsKey("active") || Yes(actor.User,"active")) && Text(actor.User,"deletedAt").Length == 0 &&
            !Yes(actor.User,"deleted") && status is not ("deleted" or "disabled") && NotificationKind404(actor).Length > 0 &&
            (!NotificationDate404(actor.User,"blockedUntil",out var until) || until <= DateTimeOffset.UtcNow);
    }
    private static string NotificationInstallation404(JsonObject request)
    {
        var value = Text(request,"installationId");
        if (value.Length == 0) value = Text(request,"deviceId");
        if (value.Length is < 12 or > 256) throw NotificationRevoked404();
        return value;
    }
    private static bool NotificationDate404(JsonObject row, string key, out DateTimeOffset date) =>
        DateTimeOffset.TryParse(Text(row,key), CultureInfo.InvariantCulture, DateTimeStyles.None, out date);

    // Only the matched binding generation enters the proof. Other devices may
    // subscribe without revoking this one; a reset/rebind must revoke it even
    // when the same installation ID is used again. Admins remain unrestricted.
    private string NotificationBinding404(Actor actor, string primary, JsonObject binding, string installation)
    {
        var kind = NotificationKind404(actor); var role = NotificationRole404(actor.User);
        if (kind == "admin") return Hashing.Sha256Hex(new JsonArray(kind,role).ToJsonString());
        if (kind.Length == 0 || Yes(binding,"resetPending360") || Yes(binding,"notificationOnly404") ||
            binding.ContainsKey("active") && !Yes(binding,"active") || !DeviceMatchesRecorded508(actor,primary,binding,installation))
            throw NotificationRevoked404();
        var hash = Hashing.Sha256Hex(installation);
        var isPrimary = primary == installation || primary == "sha256:"+hash || Text(binding,"deviceHash") == hash;
        var extra = isPrimary ? null : (binding["additionalDevices"] as JsonArray ?? []).OfType<JsonObject>()
            .FirstOrDefault(row => (!row.ContainsKey("active") || Yes(row,"active")) && Text(row,"deviceHash") == hash);
        if (!isPrimary && extra is null) throw NotificationRevoked404();
        var proof=new JsonArray(kind,role,primary,Text(binding,"boundAt"),
            isPrimary ? "primary" : "additional",hash,extra is null ? "" : Text(extra,"boundAt"));
        var generation=DeviceGeneration509(binding,hash);
        if (generation.Length>0) proof.Add(generation);
        return Hashing.Sha256Hex(proof.ToJsonString());
    }

    private static readonly string[] NotificationSettings404 = [
        "academicYearId","financialYearId","fiscalYearId","closedYearIds","academicBoundariesVersion",
        "notificationCycle312","notificationClearedBefore312","attendancePolicy","attendanceSupervisorsByYear326",
        "monitoringMax","homeworkMax","monthlyTestMax","attendanceMax","termExamMax","timeZone","timezone"
    ];
    private static readonly string[] NotificationReference404 = [
        "id","yearId","academicYearId","financialYearId","fiscalYearId","branchId","classId","classroomId",
        "studentId","pupilId","guardianId","staffId","teacherId","employeeId","userId","accountUserId",
        "classHeadClassId","classIds","subjectId","studyTypeId","stageId","academicStageId","gradeLevelId","gradeId",
        "active","deleted","deletedAt","cancelledAt","status","start","end","date","createdAt","updatedAt",
        "closed","locked","archived","gradePolicy","gradePolicySource","assessmentPolicy","policy","scope",
        "fromYearId","toYearId","term1Start","term1End","term2Start","term2End","attendancePolicy",
        "floorId","mode","term","month","recipientUserId","ownerUserId","createdBy","assignedUserId"
    ];
    private static readonly string[] NotificationNotice404 = [
        "id","title","body","message","type","priority","sourceType","sourceId","targetRoute","createdAt","updatedAt",
        "scheduledAt","date","yearId","academicYearId","financialYearId","fiscalYearId","classId","studentId","staffId",
        "teacherId","branchId","term","mode","month","workflowAction326","gradePublication427","gradeBatchId336","publicationKey404",
        "active","deletedAt","cancelledAt","sound","invoiceId","sourceFinancialId","recipients","public","userId",
        "recipientUserId","createdBy","targetRole","target","audience","ownerUserId","assignedUserId"
    ];
    private static readonly string[] NotificationGrade404 = [
        "id","yearId","academicYearId","classId","subjectId","studentId","term","mode","month","workflowVersion326",
        "workflowRevision326","active","deletedAt","cancelledAt","updatedAt","createdAt","status","approved","published",
        "approvedAt","returnedAt","submittedAt","publishedAt","publishedBatchId336","locked","closed","finalized"
    ];
    // Fixed server-owned paths/fields only. Keyed data uses indexed record
    // predicates; the fallback preserves legacy non-keyed definition arrays.
    // No grade values, attachments, account lists or financial amounts are read.
    private static async Task<JsonArray> ReadNotificationRows404Async(NpgsqlConnection db, NpgsqlTransaction tx,
        Actor actor, string[] path, string filter, string[] fields, CancellationToken ct, params (string Name,object Value)[] args)
    {
        const string source = """
            WITH source AS (
              SELECT payload,position,entity_id,student_id,class_id,year_id,branch_id FROM school_records
              WHERE school_id=@school AND collection_path=@path
              UNION ALL
              SELECT item.value,item.ordinality,item.value->>'id',COALESCE(item.value->>'studentId',''),
                COALESCE(item.value->>'classId',''),COALESCE(item.value->>'yearId',item.value->>'academicYearId',''),
                COALESCE(item.value->>'branchId','')
              FROM school_documents document
              CROSS JOIN LATERAL jsonb_array_elements(CASE WHEN jsonb_typeof(document.metadata #> @segments)='array'
                THEN document.metadata #> @segments ELSE '[]'::jsonb END) WITH ORDINALITY item(value,ordinality)
              WHERE document.school_id=@school AND NOT EXISTS (SELECT 1 FROM school_collections collection
                WHERE collection.school_id=@school AND collection.collection_path=@path)
            )
            SELECT COALESCE((SELECT jsonb_object_agg(field,payload->field) FROM unnest(@fields) field WHERE payload ? field),'{}'::jsonb)::text
            FROM source WHERE (
            """;
        await using var cmd = Command(db,tx,source+filter+") ORDER BY position",
            [("school",actor.SchoolId),("path",SchoolDocumentStore.Key(path)),("segments",path),("fields",fields),..args]);
        var result = new JsonArray(); long bytes = 0;
        await using var reader = await cmd.ExecuteReaderAsync(ct);
        while (await reader.ReadAsync(ct))
        {
            var text = reader.GetString(0); bytes += Encoding.UTF8.GetByteCount(text);
            if (bytes > NotificationReadLimit404) throw new ApiProblemException(413,"NOTIFICATION_SCOPE_TOO_LARGE","نطاق مراجع الإشعارات يتجاوز ميزانية القراءة الآمنة.");
            result.Add(JsonNode.Parse(text));
        }
        return result;
    }
    private static async Task<JsonObject> ReadNotificationAccess404Async(NpgsqlConnection db,NpgsqlTransaction tx,Actor actor,CancellationToken ct)
    {
        await using var cmd = Command(db,tx,"SELECT COALESCE((SELECT jsonb_object_agg(field,metadata->'settings'->field) FROM unnest(@fields) field WHERE metadata->'settings' ? field),'{}'::jsonb)::text FROM school_documents WHERE school_id=@school",
            ("school",actor.SchoolId),("fields",NotificationSettings404));
        var text = await cmd.ExecuteScalarAsync(ct) as string ?? throw NotificationRevoked404();
        var settings = JsonNode.Parse(text) as JsonObject ?? throw NotificationRevoked404();
        var templates = await ReadNotificationRows404Async(db,tx,actor,["v12","roleTemplates250"],"entity_id=@role",
            ["id","permissions","scope","active","deletedAt","accountStatus","updatedAt"],ct,("role",Text(actor.User,"role")));
        return new JsonObject { ["settings"] = settings,["users"] = new JsonArray(actor.User.DeepClone()),
            ["v12"] = new JsonObject { ["roleTemplates250"] = templates } };
    }

    private async Task<object> SubscribeNotifications404Async(JsonObject request,CancellationToken ct)
    {
        var installation = NotificationInstallation404(request);
        await using var db = await database.OpenAsync(ct);
        await using var tx = await db.BeginTransactionAsync(IsolationLevel.ReadCommitted,ct);
        var actor = await AuthenticateAsync(db,tx,request,true,ct);
        if (!NotificationActive404(actor)) throw new ApiProblemException(403,"NOTIFICATIONS_NOT_ALLOWED","الإشعارات غير متاحة لهذا الحساب.");
        if (!actor.Admin) await BindDeviceAsync(db,tx,actor,request,ct,allowResetLogin:false);
        else
        {
            // This row stores notification hashes only. It does not bind an
            // administrator or change an existing account/device declaration.
            await using var ensure = Command(db,tx,"INSERT INTO native_devices(school_id,user_id,installation_id,binding_payload) VALUES(@school,@user,'',@payload::jsonb) ON CONFLICT DO NOTHING",
                ("school",actor.SchoolId),("user",actor.UserId),("payload",new JsonObject { ["notificationOnly404"]=true }.ToJsonString()));
            await ensure.ExecuteNonQueryAsync(ct);
        }
        var (primary,binding) = await ReadDevice357Async(db,tx,actor.SchoolId,actor.UserId,ct);
        var bindingVersion = NotificationBinding404(actor,primary,binding,installation);
        var access = await ReadNotificationAccess404Async(db,tx,actor,ct);
        var result = await rules.RunAsync("notificationAccess404",new JsonObject { ["database"]=access,["actor"]=actor.User.DeepClone() },ct);
        if (!Yes(result,"allowed")) throw new ApiProblemException(403,"NOTIFICATIONS_NOT_ALLOWED","صلاحية عرض الإشعارات غير متاحة لهذا الحساب.");
        if (binding["notificationSessions404"] is not null and not JsonArray) throw new InvalidDataException("Notification session storage is invalid.");
        var now = DateTimeOffset.UtcNow; var expires = now.AddDays(30); var installationHash = Hashing.Sha256Hex(installation);
        var token = Convert.ToHexString(RandomNumberGenerator.GetBytes(32)).ToLowerInvariant();
        var sessions = new JsonArray();
        foreach (var old in (binding["notificationSessions404"] as JsonArray ?? []).OfType<JsonObject>())
            if (Text(old,"installationHash") != installationHash && NotificationDate404(old,"expiresAt",out var until) && until > now)
                sessions.Add(old.DeepClone());
        sessions.Add(new JsonObject {
            ["version"]=1,["tokenHash"]=Hashing.Sha256Hex(token),["schoolId"]=actor.SchoolId,["userId"]=actor.UserId,
            ["installationHash"]=installationHash,["credentialVersion375"]=actor.CredentialVersion375,["schoolTokenHash"]=actor.TokenHash,
            ["kind"]=NotificationKind404(actor),["role"]=NotificationRole404(actor.User),["bindingVersion404"]=bindingVersion,
            ["createdAt"]=now.ToString("O"),["expiresAt"]=expires.ToString("O")
        });
        binding["notificationSessions404"] = sessions;
        if (Encoding.UTF8.GetByteCount(binding.ToJsonString()) > 1024 * 1024)
            throw new ApiProblemException(409,"NOTIFICATION_SESSION_LIMIT","حجم سجل جلسات الإشعارات تجاوز الحد الآمن؛ لم يتغير ربط الأجهزة.");
        await SaveDevice357Async(db,tx,actor.SchoolId,actor.UserId,binding,ct);
        await tx.CommitAsync(ct);
        return new { ok=true,notificationsConditional404Version=1,notificationSession=new {
            token,userId=actor.UserId,schoolId=actor.SchoolId,installationId=installation,expiresAt=expires.ToString("O") } };
    }

    private async Task<object> PollNotifications404Async(JsonObject request,CancellationToken ct)
    {
        var school = Text(request,"schoolId").Trim().ToUpperInvariant(); var user = Text(request,"userId");
        var token = Text(request,"notificationToken"); var installation = NotificationInstallation404(request);
        if (school.Length is < 1 or > 180 || user.Length > 180 || !Regex.IsMatch(token,"^[0-9a-fA-F]{64}$")) throw NotificationRevoked404();
        var tokenHash = Hashing.Sha256Hex(token); var installationHash = Hashing.Sha256Hex(installation);
        await using var db = await database.OpenAsync(ct);
        await using var tx = await db.BeginTransactionAsync(IsolationLevel.RepeatableRead,ct);
        Actor actor; JsonObject binding; string primary;
        await using (var cmd = Command(db,tx,"""
            SELECT device.user_id,device.installation_id,device.binding_payload::text,school.name,school.current_revision,
              school.token_hash,school.document_storage_version,account.password_salt,account.password_hash,account.payload::text
            FROM native_devices device JOIN schools school ON school.id=device.school_id
            JOIN school_accounts account ON account.school_id=device.school_id AND account.user_id=device.user_id
            WHERE device.school_id=@school AND (@user='' OR device.user_id=@user) AND account.active=true
              AND device.binding_payload->'notificationSessions404' @> @session::jsonb
            LIMIT 2
            """,("school",school),("user",user),("session",new JsonArray(new JsonObject {
                ["tokenHash"]=tokenHash,["installationHash"]=installationHash }).ToJsonString())))
        {
            await using var reader = await cmd.ExecuteReaderAsync(ct);
            if (!await reader.ReadAsync(ct) || reader.GetInt32(6) != 1) throw NotificationRevoked404();
            var id = reader.GetString(0); primary = reader.GetString(1); binding = JsonNode.Parse(reader.GetString(2))!.AsObject();
            var account = JsonNode.Parse(reader.GetString(9))!.AsObject();
            if (Text(account,"id") != id) throw NotificationRevoked404();
            actor = new Actor(school,reader.GetString(3),reader.GetInt64(4),account,IsAdmin(account),reader.GetString(5)) {
                CredentialVersion375=Hashing.Sha256Hex(reader.GetString(7)+"|"+reader.GetString(8)+"|"+Text(account,"sessionVersion")) };
            // A legacy client without userId is accepted only for one exact
            // tenant/token/installation match; neither username nor ID is guessed.
            if (await reader.ReadAsync(ct)) throw NotificationRevoked404();
        }
        if (!NotificationActive404(actor)) throw NotificationRevoked404();
        var matching = (binding["notificationSessions404"] as JsonArray ?? []).OfType<JsonObject>()
            .Where(row => Text(row,"tokenHash") == tokenHash && Text(row,"installationHash") == installationHash).ToArray();
        if (matching.Length != 1) throw NotificationRevoked404();
        var session = matching[0]; var now = DateTimeOffset.UtcNow;
        var bindingVersion = NotificationBinding404(actor,primary,binding,installation);
        if (Number(session,"version") != 1 || Text(session,"schoolId") != actor.SchoolId || Text(session,"userId") != actor.UserId ||
            Text(session,"kind") != NotificationKind404(actor) || Text(session,"role") != NotificationRole404(actor.User) ||
            !Hashing.FixedEqualsText(Text(session,"credentialVersion375"),actor.CredentialVersion375) ||
            !Hashing.FixedEqualsText(Text(session,"schoolTokenHash"),actor.TokenHash) ||
            !Hashing.FixedEqualsText(Text(session,"bindingVersion404"),bindingVersion) ||
            !NotificationDate404(session,"createdAt",out var created) || created > now ||
            !NotificationDate404(session,"expiresAt",out var expires) || expires <= now) throw NotificationRevoked404();

        // Even a conditional poll reads current credentials, role template and
        // device generation above. This cache proves the same live access check;
        // revision alone cannot hide a permission change in school_accounts.
        var data = await ReadNotificationAccess404Async(db,tx,actor,ct);
        var bucket = now.ToUnixTimeSeconds()/30;
        var fingerprint = Hashing.Sha256Hex(new JsonArray(actor.SchoolId,actor.UserId,actor.Revision,bucket,
            actor.CredentialVersion375,actor.TokenHash,bindingVersion,tokenHash,CanonicalJson(data)).ToJsonString());
        var key = actor.SchoolId+"|"+actor.UserId+"|"+tokenHash+"|"+installationHash;
        NotificationProof404? known;
        lock (_notificationLock404) _notificationProofs404.TryGetValue(key,out known);
        if (known is not null && now >= known.At && now < known.Until &&
            Hashing.FixedEqualsText(known.Fingerprint,fingerprint) && Hashing.FixedEqualsText(known.Cursor,Text(request,"notificationCursor404")))
        {
            await tx.CommitAsync(ct);
            return new { ok=true,schoolId=actor.SchoolId,userId=actor.UserId,revision=actor.Revision,
                notificationsConditional404Version=1,notificationCursor404=known.Cursor,unchanged404=true,notifications=(JsonArray?)null };
        }
        var access = await rules.RunAsync("notificationAccess404",new JsonObject { ["database"]=data.DeepClone(),["actor"]=actor.User.DeepClone() },ct);
        if (!Yes(access,"allowed")) throw NotificationRevoked404();
        await ReadNotificationContext404Async(db,tx,actor,data,ct);
        var projected = await rules.RunAsync("notificationProject404",new JsonObject { ["database"]=data,["actor"]=actor.User.DeepClone() },ct);
        if (!Yes(projected,"allowed") || projected["notifications"] is not JsonArray notices) throw NotificationRevoked404();
        var cursor = Hashing.Sha256Hex(new JsonArray("notifications404",fingerprint,CanonicalJson(notices)).ToJsonString());
        var until = DateTimeOffset.FromUnixTimeSeconds((bucket+1)*30);
        if (expires < until) until = expires;
        if (NotificationDate404(projected,"nextChangeAt404",out var next) && next > now && next < until) until = next;
        await tx.CommitAsync(ct);
        lock (_notificationLock404)
        {
            foreach (var stale in _notificationProofs404.Where(item => item.Value.Until <= now).Select(item=>item.Key).ToArray()) _notificationProofs404.Remove(stale);
            if (!_notificationProofs404.ContainsKey(key) && _notificationProofs404.Count >= NotificationProofLimit404)
                _notificationProofs404.Remove(_notificationProofs404.MinBy(item=>item.Value.At).Key);
            _notificationProofs404[key] = new NotificationProof404(fingerprint,cursor,now,until);
        }
        return new { ok=true,schoolId=actor.SchoolId,userId=actor.UserId,revision=actor.Revision,
            notificationsConditional404Version=1,notificationCursor404=cursor,unchanged404=false,notifications=notices };
    }

    private static async Task ReadNotificationContext404Async(NpgsqlConnection db,NpgsqlTransaction tx,Actor actor,JsonObject data,CancellationToken ct)
    {
        // Only public definition/reference fields are materialized here. The
        // final trusted projection decides recipients, year, branch and policy.
        foreach (var name in new[] { "years","financialYears","classes","subjects","gradeLevels292","academicStages292","gradePolicyScopes326","assessmentPolicyScopes326" })
            data[name] = await ReadNotificationRows404Async(db,tx,actor,[name],"true",NotificationReference404,ct);
        data["v12"]!["yearClosings"] = await ReadNotificationRows404Async(db,tx,actor,["v12","yearClosings"],"true",NotificationReference404,ct);
        var role = NotificationRole404(actor.User); var portal = IsPortal(actor.User);
        var student = Text(actor.User,"studentId"); var guardian = Text(actor.User,"guardianId");
        var staff = Text(actor.User,"staffId"); if (staff.Length == 0) staff = Text(actor.User,"teacherId");
        if (staff.Length == 0) staff = Text(actor.User,"employeeId");
        var family = portal && (role is "parent" or "guardian" or "student" or "طالب" or "وليالامر" or "وليامر" || student.Length > 0);
        foreach (var table in new[] { "staff","teachers" })
            data[table] = await ReadNotificationRows404Async(db,tx,actor,[table],"entity_id=@staff AND @staff<>'' OR payload->>'userId'=@user OR payload->>'accountUserId'=@user",NotificationReference404,ct,("staff",staff),("user",actor.UserId));
        if (staff.Length == 0)
        {
            var linked = ((JsonArray)data["staff"]!).Concat((JsonArray)data["teachers"]!).OfType<JsonObject>().ToArray();
            if (linked.Length == 1) staff = Text(linked[0],"id");
        }
        foreach (var table in new[] { "classSubjects","teacherClassAssignments","floorAssignments" })
            data[table] = await ReadNotificationRows404Async(db,tx,actor,[table],"(@staff<>'' AND (payload->>'staffId'=@staff OR payload->>'teacherId'=@staff OR payload->>'employeeId'=@staff)) OR payload->>'userId'=@user",NotificationReference404,ct,("staff",staff),("user",actor.UserId));
        foreach (var table in new[] { "guardianLinks","studentGuardians292" })
            data[table] = await ReadNotificationRows404Async(db,tx,actor,[table],"@guardian<>'' AND payload->>'guardianId'=@guardian",NotificationReference404,ct,("guardian",guardian));
        var year = Text(data["settings"],"academicYearId");
        var classes = new HashSet<string>(StringComparer.Ordinal);
        if (Text(actor.User,"classId").Length > 0) classes.Add(Text(actor.User,"classId"));
        foreach (var table in new[] { "classSubjects","teacherClassAssignments","floorAssignments","staff","teachers" })
            foreach (var row in (data[table] as JsonArray ?? []).OfType<JsonObject>())
            {
                foreach (var name in new[] { "classId","classHeadClassId" }) if (Text(row,name).Length > 0) classes.Add(Text(row,name));
                foreach (var id in (row["classIds"] as JsonArray ?? [])) if (id is not null && id.ToString().Length > 0) classes.Add(id.ToString());
            }
        foreach (var row in (data["settings"]?["attendancePolicy"]?["supervisors"] as JsonArray ?? []).OfType<JsonObject>().Where(row=>Text(row,"userId")==actor.UserId))
            foreach (var id in row["classIds"] as JsonArray ?? []) if (id is not null && id.ToString().Length > 0) classes.Add(id.ToString());
        var links = new[] { "guardianLinks","studentGuardians292" }.SelectMany(table=>(data[table] as JsonArray ?? []).OfType<JsonObject>())
            .Where(row=>!Yes(row,"deleted") && Text(row,"deletedAt").Length==0 && (!row.ContainsKey("active") || Yes(row,"active")))
            .Select(row=>Text(row,"studentId")).Where(id=>id.Length>0).Distinct().ToArray();
        var studentFilter = !portal ? "false" : family ?
            "entity_id=@student AND @student<>'' OR @guardian<>'' AND (payload->>'guardianId'=@guardian OR entity_id=ANY(@linked))" :
            "class_id=ANY(@classes) OR entity_id IN (SELECT student_id FROM school_records WHERE school_id=@school AND collection_path='[\"enrollments\"]' AND year_id=@year AND class_id=ANY(@classes))";
        data["students"] = await ReadNotificationRows404Async(db,tx,actor,["students"],studentFilter,NotificationReference404,ct,
            ("student",student),("guardian",guardian),("linked",links),("classes",classes.ToArray()),("year",year));
        var ids = data["students"]!.AsArray().OfType<JsonObject>().Select(row=>Text(row,"id")).ToArray();
        data["enrollments"] = await ReadNotificationRows404Async(db,tx,actor,["enrollments"],"student_id=ANY(@ids)",NotificationReference404,ct,("ids",ids));
        foreach (var row in data["students"]!.AsArray().OfType<JsonObject>().Concat(data["enrollments"]!.AsArray().OfType<JsonObject>().Where(row=>Text(row,"yearId")==year)))
            if (Text(row,"classId").Length > 0) classes.Add(Text(row,"classId"));
        // Candidate selection grants nothing. Every supplied audience field is
        // rechecked by the unchanged portal predicate or the office ACL helper.
        const string audience = "payload->>'public'='true' OR payload->'recipients' @> @recipient::jsonb OR payload->'recipients' @> @recipientText::jsonb OR payload->>'userId'=@user OR payload->>'recipientUserId'=@user OR payload->>'targetRole'=ANY(@roles) OR payload->>'target'=ANY(@public) OR payload->>'audience'=ANY(@public) OR payload->>'type'=ANY(@public)";
        var normalizedRole = role switch { "guardian" or "وليالامر" or "وليامر" => "parent", "طالب" => "student", "معلم" or "مدرس" => "teacher", _ => role };
        var roles = new[] { Text(actor.User,"role"),normalizedRole,"all","عام","الجميع","public" };
        var filter = "("+audience+(portal ? " OR student_id=ANY(@ids) OR class_id=ANY(@classes)" : "")+") AND (year_id='' OR year_id=@year OR payload->>'sourceType'='systemUpdate250' OR payload->>'type'='appUpdate')";
        foreach (var path in new[] { new[] { "v12","notifications" },new[] { "announcements" } })
        {
            var result = await ReadNotificationRows404Async(db,tx,actor,path,filter,NotificationNotice404,ct,
                ("recipient",new JsonArray(actor.User["id"]!.DeepClone()).ToJsonString()),("recipientText",new JsonArray(actor.UserId).ToJsonString()),
                ("user",actor.UserId),("roles",roles),("public",new[]{"all","عام","الجميع","public"}),("ids",ids),("classes",classes.ToArray()),("year",year));
            (path.Length == 1 ? data : data["v12"]!.AsObject())[path[^1]] = result;
        }
        data["v12"]!["readReceipts"] = await ReadNotificationRows404Async(db,tx,actor,["v12","readReceipts"],"payload->>'userId'=@user",["id","userId","noticeKey","dismissedAt","readAt"],ct,("user",actor.UserId));
        var notices = data["v12"]!["notifications"]!.AsArray().Concat(data["announcements"]!.AsArray()).OfType<JsonObject>().ToArray();
        if (!portal)
        {
            var refs = notices.Select(row=>Text(row,"studentId")).Where(id=>id.Length>0).Distinct().ToArray();
            data["students"] = await ReadNotificationRows404Async(db,tx,actor,["students"],"entity_id=ANY(@ids)",NotificationReference404,ct,("ids",refs));
            var staffRefs = notices.SelectMany(row=>new[]{Text(row,"staffId"),Text(row,"teacherId")}).Where(id=>id.Length>0).Append(staff).Distinct().ToArray();
            data["staff"] = await ReadNotificationRows404Async(db,tx,actor,["staff"],"entity_id=ANY(@ids)",NotificationReference404,ct,("ids",staffRefs));
        }
        // Legacy finance notices need identity/date witnesses only, never a
        // statement, amount, balance, receipt image or chart of accounts.
        foreach (var (table,aliases) in new (string Table,string[] Aliases)[] {
            ("invoices",["invoice","invoices","invoice250"]),("payments",["payments"]),
            ("financialVouchers",["financialVouchers"]),("installmentPlans",["installmentPlan250","installment250","installmentPlans"])
        })
        {
            var refs = notices.Where(row=>aliases.Contains(Text(row,"sourceType"))).Select(row=>Text(row,"sourceId"));
            if (table == "invoices") refs = refs.Concat(notices.Select(row=>Text(row,"invoiceId")));
            var sourceIds = refs.Where(id=>id.Length>0).Distinct().ToArray(); var path = table == "installmentPlans" ? new[]{"v12",table} : new[]{table};
            (path.Length==1 ? data : data["v12"]!.AsObject())[table] = await ReadNotificationRows404Async(db,tx,actor,path,"entity_id=ANY(@ids)",NotificationReference404,ct,("ids",sourceIds));
        }
        var gradeStudents = family ? notices.Where(row=>Text(row,"type")=="grade_publication404" && ids.Contains(Text(row,"studentId")))
            .Select(row=>Text(row,"studentId")).Distinct().ToArray() : Array.Empty<string>();
        if (gradeStudents.Length > 0)
        {
            foreach (var table in new[] { "grades","monthlyAssessments" }) data[table] = await ReadNotificationRows404Async(db,tx,actor,[table],
                "student_id=ANY(@ids) AND (year_id='' OR year_id=@year)",NotificationGrade404,ct,("ids",gradeStudents),("year",year));
            foreach (var table in new[] { "gradeSubmissions","gradeReopenGrants" }) data["v12"]![table] = await ReadNotificationRows404Async(db,tx,actor,["v12",table],
                "(student_id=ANY(@ids) OR student_id='') AND (year_id='' OR year_id=@year)",NotificationGrade404,ct,("ids",gradeStudents),("year",year));
        }
        if (Encoding.UTF8.GetByteCount(data.ToJsonString()) > 16 * 1024 * 1024)
            throw new ApiProblemException(413,"NOTIFICATION_SCOPE_TOO_LARGE","نطاق مراجع الإشعارات يتجاوز ميزانية المعالجة الآمنة.");
    }
}
