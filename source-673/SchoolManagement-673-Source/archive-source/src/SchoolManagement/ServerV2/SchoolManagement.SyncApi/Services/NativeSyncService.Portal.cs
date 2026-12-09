using System.Text;
using System.Text.Json.Nodes;
using Npgsql;
using SchoolManagement.SyncApi.Infrastructure;

namespace SchoolManagement.SyncApi.Services;

internal sealed partial class NativeSyncService
{
    private static readonly HashSet<string> PortalDefinitions = new(StringComparer.Ordinal) {
        "years","financialYears","classes","subjects","classSubjects","teacherClassAssignments","staff","teachers","guardians","studentGuardians292","guardianLinks","floorAssignments","terms","termStates","gradePolicyScopes326","assessmentPolicyScopes326","roleTemplates250","financialAccounts","countries","governorates","directorates","uzlas","branches","branches250","academicStages292","gradeLevels292"
    };
    private static readonly HashSet<string> GradeSubmitDefinitions371 = new(StringComparer.Ordinal) {
        "years","classes","subjects","classSubjects","teacherClassAssignments","staff","teachers","floorAssignments","gradeLevels292","gradePolicyScopes326","assessmentPolicyScopes326","roleTemplates250","yearClosings","terms"
    };
    private static async Task<JsonArray> ReadGradeActors371Async(NpgsqlConnection db,NpgsqlTransaction tx,Actor actor,CancellationToken ct,bool includeFamilies407=true)
    {
        // Reference accounts need only the two view flags used by private grade notices.
        // Keep absent/null permission aliases distinct: the portal's existing alias
        // precedence must not turn an explicit denial into its role default.
        // The acting account retains its complete authoritative permissions.
        const string sql = """
            SELECT (CASE WHEN entity_id=@actor THEN payload ELSE
              (payload - ARRAY['permissions','v12Permissions','permissionsV1393T'])
              || CASE WHEN payload ? 'v12Permissions' THEN jsonb_build_object('v12Permissions',
                   CASE WHEN jsonb_typeof(payload->'v12Permissions')='object' THEN jsonb_build_object(
                     'grades',jsonb_build_object('view',payload #> '{v12Permissions,grades,view}'),
                     'notifications',jsonb_build_object('view',payload #> '{v12Permissions,notifications,view}'))
                   ELSE payload->'v12Permissions' END) ELSE '{}'::jsonb END
              || CASE WHEN payload ? 'permissionsV1393T' THEN jsonb_build_object('permissionsV1393T',
                   CASE WHEN jsonb_typeof(payload->'permissionsV1393T')='object' THEN jsonb_build_object(
                     'grades',jsonb_build_object('view',payload #> '{permissionsV1393T,grades,view}'),
                     'notifications',jsonb_build_object('view',payload #> '{permissionsV1393T,notifications,view}'))
                   ELSE payload->'permissionsV1393T' END) ELSE '{}'::jsonb END
              END)::text FROM school_records
            WHERE school_id=@school AND collection_path='["users"]'
              AND (@families OR entity_id=@actor OR payload ?| ARRAY['staffId','teacherId','employeeId'])
            ORDER BY position
            """;
        await using var cmd=Command(db,tx,sql,("school",actor.SchoolId),("actor",actor.UserId),("families",includeFamilies407));
        var result=new JsonArray();long bytes=0;await using var reader=await cmd.ExecuteReaderAsync(ct);
        while(await reader.ReadAsync(ct)){var text=reader.GetString(0);bytes+=Encoding.UTF8.GetByteCount(text);if(bytes>16*1024*1024)throw new ApiProblemException(413,"GRADE_ACTOR_SCOPE_TOO_LARGE","مراجع حسابات التدقيق تتجاوز ميزانية القراءة الآمنة.");result.Add(JsonNode.Parse(text));}
        return result;
    }
    private static async Task<JsonObject> ReadGradeSubmit371Async(NpgsqlConnection db,NpgsqlTransaction tx,Actor actor,JsonObject operation,CancellationToken ct)
    {
        var payload=operation["payload"] as JsonObject??new JsonObject();
        var entries=Text(operation,"type")=="grade_submit_batch336"?payload["entries"] as JsonArray:new JsonArray(payload.DeepClone());
        if(entries is null||entries.Count is <1 or >1000||entries.Any(n=>n is not JsonObject))
            throw new ApiProblemException(400,"INVALID_GRADE_BATCH","دفعة الدرجات غير صالحة.");
        var ids=entries.OfType<JsonObject>().Select(e=>Text(e,"studentId")).Where(s=>s.Length>0).Distinct().ToArray();
        var store=await SchoolDocumentStore.OpenAsync(db,tx,actor.SchoolId,ct);
        var data=await store.ReadAsync(path=>GradeSubmitDefinitions371.Contains(path[^1]),ct);
        data["users"]=new JsonArray(actor.User.DeepClone());data["v12"]??=new JsonObject();
        data["students"]=await ReadRowsAsync(db,tx,actor.SchoolId,SchoolDocumentStore.Key(["students"]),"entity_id=ANY(@ids)",ct,("ids",ids));
        var year=Text(data["settings"],"academicYearId");
        foreach(var key in new[]{"enrollments","grades","monthlyAssessments","termStates"})
            data[key]=await ReadRowsAsync(db,tx,actor.SchoolId,SchoolDocumentStore.Key([key]),"(student_id=ANY(@ids) OR student_id='') AND (year_id='' OR year_id=@year)",ct,("ids",ids),("year",year));
        foreach(var key in new[]{"gradeSubmissions","gradeReopenGrants","unlockRequests"})
            data["v12"]![key]=await ReadRowsAsync(db,tx,actor.SchoolId,SchoolDocumentStore.Key(["v12",key]),"(student_id=ANY(@ids) OR student_id='') AND (year_id='' OR year_id=@year)",ct,("ids",ids),("year",year));
        // Selection bounds I/O only. The unchanged teacher, enrollment, policy,
        // wildcard-lock and final storage guards decide whether every row is allowed.
        return data;
    }
    private static async Task<JsonArray> ReadRowsAsync(NpgsqlConnection db, NpgsqlTransaction tx, string school, string path, string filter, CancellationToken ct, params (string Name, object Value)[] args)
    {
        using var scopeSqlTiming425=SyncPerformance425.Measure("scoped_sql");
        await using var cmd = Command(db, tx, "SELECT payload::text FROM school_records WHERE school_id=@school AND collection_path=@path AND (" + filter + ") ORDER BY position", [("school", school), ("path", path), ..args]);
        var result = new JsonArray(); long bytes = 0;
        await using var reader = await cmd.ExecuteReaderAsync(ct);
        while (await reader.ReadAsync(ct))
        {
            var text = reader.GetString(0); bytes += Encoding.UTF8.GetByteCount(text);
            if (bytes > 48 * 1024 * 1024) throw new ApiProblemException(413, "PORTAL_SCOPE_TOO_LARGE", "نطاق البوابة يتجاوز ميزانية القراءة؛ يلزم تقسيم سجلات هذا الحساب.");
            result.Add(JsonNode.Parse(text));
        }
        SyncPerformance425.Count("scoped_rows_read",result.Count);return result;
    }
    private static bool PortalClassCurrent431(JsonObject data,JsonObject row,string year)
    {
        var selected=Text(row,"yearId");if(selected.Length==0)selected=Text(row,"academicYearId");
        if(selected.Length==0){var definition=Rows(data,"classes").FirstOrDefault(c=>Text(c,"id")==Text(row,"classId"));selected=Text(definition,"yearId");if(selected.Length==0)selected=Text(definition,"academicYearId");}
        return selected.Length==0||selected==year;
    }
    // Derive the allowed children from the already authenticated family projection.
    // Documents stay outside the JS rules engine. Large families sync the index and fetch a file when opened.
    private static async Task<JsonArray> FamilyFiles701Async(NpgsqlConnection db,NpgsqlTransaction tx,Actor actor,JsonObject projected,string fileId,CancellationToken ct)
    {
        var role=Text(projected,"role");
        if(role is not ("parent" or "student"))return new JsonArray();
        var children=Rows(projected["database"]!.AsObject(),"students").Select(s=>Text(s,"id"))
            .Where(id=>id.Length>0&&(role=="parent"||id==Text(actor.User,"studentId"))).Distinct().ToArray();
        if(children.Length==0)return new JsonArray();
        const string filter="student_id=ANY(@children) AND (@file='' OR entity_id=@file) AND payload->'familyShared701'='true'::jsonb AND COALESCE(payload->>'administrationOnly700','false')='false' AND payload->>'status'='approved' AND payload->>'current'='true' AND COALESCE(payload->>'active','true')='true' AND COALESCE(payload->>'deletedAt','')=''";
        const string meta="jsonb_build_object('id',entity_id,'studentId',student_id,'typeId',payload->'typeId','typeLabel',payload->'typeLabel','fileName',payload->'fileName','originalName',payload->'originalName','mime',payload->'mime','size',payload->'size','status','approved','current',true,'familyShared701',true,'uploadedAt',payload->'uploadedAt','expirationDate',payload->'expirationDate','expires',payload->'expires')";
        var key=SchoolDocumentStore.Key(["studentAttachments292"]);
        var budget=new AttachmentReadBudget454();
        (string,object)[] args=[("children",children),("file",fileId)];
        var rows=await AttachmentRows454Async(db,tx,actor,budget,key,filter,ct,args,meta);
        if(rows.Count==0)return rows;
        // The stored size is validated on import. Recheck the actual data URI length in SQL.
        long bytes;
        await using(var measure=Command(db,tx,"SELECT COALESCE(sum(octet_length(payload->>'data')),0)::bigint FROM school_records WHERE school_id=@school AND collection_path=@collection AND "+filter,("school",actor.SchoolId),("collection",key),("children",children),("file",fileId)))
            bytes=(long)(await measure.ExecuteScalarAsync(ct))!;
        if(fileId.Length==0 && bytes>2*1024*1024)return rows;
        return await AttachmentRows454Async(db,tx,actor,budget,key,filter,ct,args,meta+" || jsonb_build_object('data',payload->'data')");
    }

    private static async Task<JsonObject> ReadPortalAsync(NpgsqlConnection db, NpgsqlTransaction tx, Actor actor, CancellationToken ct, bool registrationContext = true, bool profilePhotos598 = false)
    {
        if(TailorRole568(actor.User))return await ReadTailorPortal568Async(db,tx,actor,ct);
        if(DriverRole509(actor.User))return await ReadDriverPortal509Async(db,tx,actor,ct);
        var store = await SchoolDocumentStore.OpenAsync(db, tx, actor.SchoolId, ct);
        var data = await store.ReadAsync(path => PortalDefinitions.Contains(path[^1]), ct);
        data["users"] = new JsonArray(actor.User.DeepClone()); data["v12"] ??= new JsonObject();
        var role = System.Text.RegularExpressions.Regex.Replace(Text(actor.User, "role").Replace('أ','ا').Replace('إ','ا').Replace('آ','ا').Replace('ة','ه'),"[\\s_-]","").ToLowerInvariant();
        var student = Text(actor.User, "studentId"); var guardian = Text(actor.User, "guardianId");
        var staff = Text(actor.User, "staffId"); if (staff.Length == 0) staff = Text(actor.User, "teacherId");
        if (staff.Length == 0) staff = Text(actor.User,"employeeId");
        if (staff.Length == 0)
        {
            var linkedStaff=(data["staff"] as JsonArray ?? []).Concat(data["teachers"] as JsonArray ?? []).OfType<JsonObject>()
                .Where(s=>Text(s,"userId")==actor.UserId || Text(s,"accountUserId")==actor.UserId).ToArray();
            if (linkedStaff.Length==1) staff=Text(linkedStaff[0],"id");
        }
        var classId = Text(actor.User, "classId"); var year = Text(data["settings"], "academicYearId");
        var studentHead465 = student.Length > 0 && role is "classhead" or "رئيسالفصل" or "ريسالفصل" or "رئيسفصل" or "ريسفصل";
        if (studentHead465)
        {
            var membership = await ReadRowsAsync(db,tx,actor.SchoolId,SchoolDocumentStore.Key(["enrollments"]),"student_id=@student AND year_id=@year",ct,("student",student),("year",year));
            var ownClasses = membership.OfType<JsonObject>().Where(r=>!r.ContainsKey("active")||Yes(r,"active"))
                .Where(r=>Text(r,"deletedAt")==""&&Text(r,"cancelledAt")==""&&!Yes(r,"cancelled")&&Text(r,"status") is not ("cancelled" or "canceled" or "deleted" or "withdrawn" or "ملغى" or "منسحب"))
                .Select(r=>Text(r,"classId")).Where(id=>id.Length>0).Distinct().ToArray();
            classId = ownClasses.Length == 1 ? ownClasses[0] : ownClasses.Length == 0 && Number(data["settings"],"academicBoundariesVersion")==0 ? classId : "";
        }
        var classes = (data["classSubjects"] as JsonArray ?? []).OfType<JsonObject>().Where(r => (Text(r, "staffId") == staff || Text(r, "teacherId") == staff || Text(r, "userId") == actor.UserId)&&PortalClassCurrent431(data,r,year))
            .Select(r => Text(r, "classId")).Where(s => s.Length > 0).Append(classId).Where(s => s.Length > 0).Distinct().ToArray();
        var links = (data["studentGuardians292"] as JsonArray ?? []).Concat(data["guardianLinks"] as JsonArray ?? []).OfType<JsonObject>()
            .Where(r => Text(r,"guardianId")==guardian && !Yes(r,"deleted") && Text(r,"deletedAt")=="" && !Text(r,"active").Equals("false",StringComparison.OrdinalIgnoreCase))
            .Select(r=>Text(r,"studentId")).Where(id=>id.Length>0).Distinct().ToArray();
        if(studentHead465)classes=classId.Length>0?[classId]:[];
        var family = role is "parent" or "guardian" or "student" or "طالب" or "وليالامر" or "وليامر" || student.Length > 0 && !studentHead465;
        if (!family && !studentHead465)
        {
            var heads=(data["staff"] as JsonArray??[]).OfType<JsonObject>().Where(r=>Text(r,"id")==staff).Select(r=>Text(r,"classHeadClassId")).Where(s=>s.Length>0);
            var supervised=(data["settings"]?["attendancePolicy"]?["supervisors"] as JsonArray??[]).OfType<JsonObject>().Where(r=>Text(r,"userId")==actor.UserId).SelectMany(r=>(r["classIds"] as JsonArray??[]).Select(n=>n?.ToString()??""));
            var floors=(data["floorAssignments"] as JsonArray??[]).OfType<JsonObject>().Where(r=>Text(r,"staffId")==staff&&!Yes(r,"deleted")&&(Text(r,"yearId")==""||Text(r,"yearId")==year)).SelectMany(r=>(r["classIds"] as JsonArray??[]).Select(n=>n?.ToString()??""));
            classes=classes.Concat(heads).Concat(supervised).Concat(floors).Where(s=>s.Length>0).Distinct().ToArray();
            // The portal core rejects old-year class memberships before exposing
            // pupils. Apply that same bound before SQL reads all their marks and
            // workflow histories; keep legacy unscoped definitions available.
            classes=classes.Where(id=>PortalClassCurrent431(data,new JsonObject{["classId"]=id},year)).ToArray();
        }
        var args = new (string, object)[] { ("student", student), ("guardian", guardian), ("linked", links), ("classes", classes), ("year", year) };
        data["students"] = await ReadRowsAsync(db, tx, actor.SchoolId, "[\"students\"]", family
            ? "entity_id=@student AND @student<>'' OR @guardian<>'' AND (payload->>'guardianId'=@guardian OR entity_id=ANY(@linked))"
            : "class_id=ANY(@classes) OR entity_id IN (SELECT student_id FROM school_records WHERE school_id=@school AND collection_path='[\"enrollments\"]' AND year_id=@year AND class_id=ANY(@classes))", ct, args);
        var ids = data["students"]!.AsArray().OfType<JsonObject>().Select(s => Text(s, "id")).ToArray();
        // Read profile pictures only for a login or a read-only family projection.
        // Never add a derived field to the authoritative mutation preimage.
        if(profilePhotos598 && (family || studentHead465))
        {
            var photoIds=studentHead465?ids.Where(id=>id==student).ToArray():ids;
            // Historical, rejected and oversized pictures contribute metadata only.
            // Bound the transferred bytes before reading; other document types
            // (birth certificates, guardian IDs etc.) are never selected.
            const string photoProjection598="""
                jsonb_build_object('studentId',payload->'studentId','ownerId',payload->'ownerId',
                    'ownerType',payload->'ownerType','typeId',payload->'typeId',
                    'current',payload->'current','active',payload->'active','deletedAt',payload->'deletedAt',
                    'status',payload->'status','mime',payload->'mime',
                    'administrationOnly700',payload->'administrationOnly700',
                    'data',CASE WHEN COALESCE(payload->>'administrationOnly700','false')<>'true' AND payload->>'current'='true' AND payload->>'status'='approved'
                        AND COALESCE(payload->>'deletedAt','')='' AND COALESCE(payload->>'active','true')<>'false'
                        AND payload->>'mime' IN ('image/jpeg','image/png','image/webp')
                        AND length(payload->>'data')<=2000023 THEN payload->'data' ELSE NULL END)
                """;
            data["profilePhotoRows598"]=await AttachmentRows454Async(db,tx,actor,new AttachmentReadBudget454(),
                SchoolDocumentStore.Key(["studentAttachments292"]),"student_id=ANY(@ids) AND payload->>'typeId'='studentPhoto'",
                ct,[("ids",photoIds)],photoProjection598);
        }
        if(!family&&data["settings"]?["classResponsibilityReviewers"] is JsonObject reviewerMap)
        {
            // Existing teacher forms need to resolve their assigned reviewer.
            // Projection returns identity metadata only, never login credentials.
            var tokens=reviewerMap.Where(p=>classes.Contains(p.Key)).SelectMany(p=>(p.Value as JsonObject??new JsonObject()).Select(v=>v.Value?.ToString()??""))
                .Where(v=>v.Length>0).Distinct().ToArray();
            var userRefs=tokens.Where(t=>!t.Contains(':')||t.StartsWith("user:",StringComparison.Ordinal)).Select(t=>t.Split(':')[^1]).ToArray();
            var staffRefs=tokens.Where(t=>!t.Contains(':')||t.StartsWith("staff:",StringComparison.Ordinal)).Select(t=>t.Split(':')[^1]).ToArray();
            var studentRefs=tokens.Where(t=>!t.Contains(':')||t.StartsWith("student:",StringComparison.Ordinal)).Select(t=>t.Split(':')[^1]).ToArray();
            if(tokens.Length>0){var directory=await ReadRowsAsync(db,tx,actor.SchoolId,"[\"users\"]","entity_id=ANY(@users) OR payload->>'staffId'=ANY(@staff) OR payload->>'teacherId'=ANY(@staff) OR payload->>'studentId'=ANY(@students)",ct,("users",userRefs),("staff",staffRefs),("students",studentRefs));
                foreach(var row in directory.OfType<JsonObject>())if(Text(row,"id")!=actor.UserId)data["users"]!.AsArray().Add(row.DeepClone());}
        }
        foreach (var key in new[] { "openingBalances","enrollments","grades","monthlyAssessments","academicHistory","certificates","attendance","invoices","payments","financialVouchers","homeworkSubmissions","transportAssignments","transportRequests292" })
        {
            // Teacher projections never expose the pupils' finance collections;
            // employee salary rows are read separately below with their own scope.
            if(!family && key is "openingBalances" or "invoices" or "payments" or "financialVouchers") { data[key]=new JsonArray();continue; }
            data[key] = await ReadRowsAsync(db, tx, actor.SchoolId, SchoolDocumentStore.Key([key]),
                "(student_id=ANY(@ids) OR payload->>'partyType'='student' AND payload->>'partyId'=ANY(@ids))"+(key is "grades" or "monthlyAssessments"?" AND (year_id='' OR year_id=@year)":""), ct, ("ids", ids),("year",year));
        }
        // Enrollment determines a family's current class, including linked guardians.
        if(family)classes=classes.Concat(data["students"]!.AsArray().OfType<JsonObject>().Select(s=>Text(s,"classId")))
            .Concat((data["enrollments"] as JsonArray??[]).OfType<JsonObject>().Where(r=>Text(r,"yearId")==year).Select(r=>Text(r,"classId"))).Where(s=>s.Length>0).Distinct().ToArray();
        foreach (var key in new[] { "homeworks", "timetable", "lessonPlans", "schoolActivities", "studentBehaviors", "attendanceLocks", "attendancePeriodLocks" }) data[key] = await ReadRowsAsync(db, tx, actor.SchoolId, SchoolDocumentStore.Key([key]), "class_id=ANY(@classes) OR payload->>'createdBy'=@user OR payload->>'reviewerToken'=ANY(@reviewers)", ct, ("classes", classes),("user",actor.UserId),("reviewers",new[]{actor.UserId,"user:"+actor.UserId,staff,"staff:"+staff,student,"student:"+student}.Where(s=>s.Length>0&&!s.EndsWith(':')).ToArray()));
        data["attendancePeriods"]=await ReadRowsAsync(db,tx,actor.SchoolId,SchoolDocumentStore.Key(["attendancePeriods"]),"student_id=ANY(@ids)",ct,("ids",ids));
        data["homeworkAudit"]=await ReadRowsAsync(db,tx,actor.SchoolId,SchoolDocumentStore.Key(["homeworkAudit"]),"payload->>'by'=@user",ct,("user",actor.UserId));
        if (!family)
        {
            // Read employee references separately; class/student scoping cannot find salary vouchers.
            var staffIds=(data["staff"] as JsonArray??[]).Concat(data["teachers"] as JsonArray??[]).OfType<JsonObject>()
                .Where(r=>Text(r,"id")==staff||Text(r,"userId")==actor.UserId||Text(r,"accountUserId")==actor.UserId)
                .SelectMany(r=>new[]{Text(r,"id"),Text(r,"staffId"),Text(r,"teacherId"),Text(r,"employeeId")}).Append(staff).Where(s=>s.Length>0).Distinct().ToArray();
            const string own="EXISTS (SELECT 1 FROM unnest(ARRAY[payload->>'staffId',payload->>'teacherId',payload->>'employeeId',payload->>'userStaffId',payload->>'payeeStaffId',payload->>'beneficiaryStaffId',payload->>'recipientStaffId']) x WHERE x=ANY(@staff)) OR payload->>'partyId'=ANY(@staff) AND COALESCE(payload->>'partyType',payload->>'partyKind','') ~ '(staff|teacher|employee|معلم|موظف)' OR payload->>'userId'=@user OR payload->>'accountUserId'=@user";
            foreach(var key in new[]{"financialVouchers","salaryTransactions","salaryPayments","staffPayments","employeePayments","teacherPayments","payroll","payrolls","salaryDeductions","staffDeductions","payrollDeductions","employeeDeductions","expenses","staffAttendance","openingBalances"})
            {
                var ownRows=await ReadRowsAsync(db,tx,actor.SchoolId,SchoolDocumentStore.Key([key]),"("+own+") AND (year_id='' OR year_id=@year)",ct,("staff",staffIds),("user",actor.UserId),("year",year));
                var existing=data[key] as JsonArray??new JsonArray();var known=existing.OfType<JsonObject>().Select(r=>Text(r,"id")).ToHashSet();
                foreach(var row in ownRows.OfType<JsonObject>())if(known.Add(Text(row,"id")))existing.Add(row.DeepClone());data[key]=existing;
            }
        }
        if(!family && staff.Length>0)await ReadStaffTransport509Async(db,tx,actor,data,new[]{staff},ct);
        foreach(var key in new[]{"onlinePaymentRequests","registrationRequests"})
            data["v12"]![key]=await ReadRowsAsync(db,tx,actor.SchoolId,SchoolDocumentStore.Key(["v12",key]),"student_id=ANY(@ids) AND payload->>'userId'=@user",ct,("ids",ids),("user",actor.UserId));
        foreach (var key in new[] { "gradeSubmissions", "gradeReopenGrants", "unlockRequests", "readReceipts" })
            data["v12"]![key] = await ReadRowsAsync(db, tx, actor.SchoolId, SchoolDocumentStore.Key(["v12",key]), "student_id=ANY(@ids) OR payload->>'userId'=@user", ct, ("ids", ids), ("user", actor.UserId));
        foreach(var key in new[]{"dataChangeRequests","leaveRequests","portalFeedback"})
        {
            var requestScope461="payload->>'userId'=@user OR @staffScope AND student_id=ANY(@ids)";
            // Read same-employee requests under the school write lock for overlap
            // validation; the portal projection still exposes only the owner's requests.
            if(key=="leaveRequests")requestScope461+=" OR (@staffScope AND @staff<>'' AND (year_id='' OR year_id=@year) AND (payload->>'staffId'=@staff OR payload->>'teacherId'=@staff OR payload->>'employeeId'=@staff OR payload->>'targetType'='staff' AND payload->>'targetId'=@staff))";
            data["v12"]![key]=await ReadRowsAsync(db,tx,actor.SchoolId,SchoolDocumentStore.Key(["v12",key]),requestScope461,ct,("user",actor.UserId),("staffScope",!family),("ids",ids),("staff",staff),("year",year));
        }
        // Installment schedules remain scoped to the family's own student IDs.
        // The rules projection still enforces finance permission and active year.
        data["v12"]!["installmentPlans"] = await ReadRowsAsync(db, tx, actor.SchoolId, SchoolDocumentStore.Key(["v12","installmentPlans"]),
            "student_id=ANY(@ids)", ct, ("ids", ids));
        // Use the same candidate audience as the notification feed. Candidate
        // selection grants no rights: portal-core rechecks every recipient,
        // school year, class, permission and schedule before a receipt is saved.
        // Read complete records here so the delta retains exact stored preimages.
        var normalizedNoticeRole504 = role switch { "guardian" or "وليالامر" or "وليامر" => "parent", "طالب" => "student", "معلم" or "مدرس" => "teacher", _ => role };
        foreach(var path in new[]{new[]{"v12","notifications"},new[]{"announcements"}})
            (path.Length==1?data:data["v12"]!.AsObject())[path[^1]]=await ReadRowsAsync(db,tx,actor.SchoolId,SchoolDocumentStore.Key(path),
                "payload->>'public'='true' OR payload->'recipients' @> @recipients::jsonb OR payload->'recipients' @> @recipientText::jsonb OR payload->>'userId'=@user OR payload->>'recipientUserId'=@user OR student_id=ANY(@ids) OR class_id=ANY(@classes) OR payload->>'targetRole'=ANY(@roles) OR payload->>'target'=ANY(@public) OR payload->>'audience'=ANY(@public) OR payload->>'type'=ANY(@public)",ct,
                ("recipients",new JsonArray(actor.User["id"]!.DeepClone()).ToJsonString()),("recipientText",new JsonArray(actor.UserId).ToJsonString()),("user",actor.UserId),("ids",ids),("classes",classes),
                ("roles",new[]{Text(actor.User,"role"),normalizedNoticeRole504,"all","عام","الجميع","public"}),("public",new[]{"all","عام","الجميع","public"}));
        if(family&&registrationContext)await ReadRegistrationContext399Async(db,tx,actor,store,data,ids,ct);
        return data;
    }
    private async Task<JsonObject> BindDeviceAsync(NpgsqlConnection db, NpgsqlTransaction tx, Actor actor, JsonObject request, CancellationToken ct, bool allowResetLogin = true)
    {
        var installation = Text(request, "installationId");
        if (installation.Length == 0) installation = Text(request, "deviceId");
        if (installation.Length is < 12 or > 256) throw new ApiProblemException(400, "INSTALLATION_ID_REQUIRED", "معرف تثبيت الجهاز مطلوب لتسجيل حساب البوابة.");
        var deviceHash = Hashing.Sha256Hex(installation);
        var first = false;
        await using (var cmd = Command(db, tx, "INSERT INTO native_devices(school_id,user_id,installation_id,binding_payload) VALUES(@school,@user,@device,@payload::jsonb) ON CONFLICT DO NOTHING", ("school", actor.SchoolId), ("user", actor.UserId), ("device", "sha256:"+deviceHash), ("payload",new JsonObject { ["deviceHash"]=deviceHash,["active"]=true,["boundAt"]=DateTimeOffset.UtcNow.ToString("O"),["maxDevices"]=1,["additionalDevices"]=new JsonArray() }.ToJsonString()))) first = await cmd.ExecuteNonQueryAsync(ct) == 1;
        string primary; JsonObject binding;
        await using (var read = Command(db, tx, "SELECT installation_id,binding_payload::text FROM native_devices WHERE school_id=@school AND user_id=@user FOR UPDATE", ("school", actor.SchoolId), ("user", actor.UserId)))
        { await using var reader = await read.ExecuteReaderAsync(ct); await reader.ReadAsync(ct); primary=reader.GetString(0); binding=JsonNode.Parse(reader.GetString(1))!.AsObject(); }
        if (first && !allowResetLogin) throw new ApiProblemException(403,"DEVICE_REBIND_LOGIN_REQUIRED","سجّل الدخول أولاً لربط حسابك بهذا الجهاز.");
        StampFamilyApprovals471(binding);
        // An unrestricted administrator's notification storage is not a device
        // binding. If the account later becomes scoped, only this credential-
        // authenticated path may bind its first device. Poll never enters here.
        if (Yes(binding,"notificationOnly404") && primary.Length == 0 &&
            !binding.ContainsKey("deviceHash") && !binding.ContainsKey("active") &&
            !binding.ContainsKey("boundAt") && !Yes(binding,"resetPending360") &&
            (!binding.ContainsKey("additionalDevices") || binding["additionalDevices"] is JsonArray { Count: 0 }))
        {
            if (!allowResetLogin) throw new ApiProblemException(403,"DEVICE_REBIND_LOGIN_REQUIRED","سجّل الدخول أولاً لاعتماد الجهاز.");
            binding["deviceHash"] = deviceHash; binding["active"] = true;
            binding["boundAt"] = DateTimeOffset.UtcNow.ToString("O"); binding["maxDevices"] = 1;
            binding["additionalDevices"] = new JsonArray(); binding.Remove("notificationOnly404");
            await using var firstBinding404 = Command(db,tx,"UPDATE native_devices SET installation_id=@device,binding_payload=@payload::jsonb WHERE school_id=@school AND user_id=@user",
                ("device","sha256:"+deviceHash),("payload",binding.ToJsonString()),("school",actor.SchoolId),("user",actor.UserId));
            if (await firstBinding404.ExecuteNonQueryAsync(ct) != 1)
                throw new ApiProblemException(409,"DEVICE_CHANGED","تغير ارتباط الجهاز أثناء حفظ الطلب؛ أعد المحاولة.");
            return await FinishDeviceBinding509Async(db,tx,actor,request,binding,deviceHash,LoginDeviceSummary461(binding,true),ct);
        }
        if (Yes(binding,"resetPending360"))
        {
            if (!allowResetLogin) throw new ApiProblemException(403,"DEVICE_REBIND_LOGIN_REQUIRED","فُك ارتباط الجهاز؛ سجل الدخول من جديد لاعتماد الجهاز الأول.");
            binding["resetPending360"] = false; binding["deviceHash"] = deviceHash; binding["active"] = true;
            ArchiveRevocation509(binding,deviceHash,"explicit-account-reset360");
            binding["boundAt"] = DateTimeOffset.UtcNow.ToString("O"); binding["maxDevices"] = 1;
            binding["additionalDevices"] = new JsonArray(); binding["requests357"] = new JsonArray();
            await using var rebind = Command(db,tx,"UPDATE native_devices SET installation_id=@device,binding_payload=@payload::jsonb WHERE school_id=@school AND user_id=@user",
                ("device","sha256:"+deviceHash),("payload",binding.ToJsonString()),("school",actor.SchoolId),("user",actor.UserId));
            await rebind.ExecuteNonQueryAsync(ct); return await FinishDeviceBinding509Async(db,tx,actor,request,binding,deviceHash,LoginDeviceSummary461(binding,true),ct);
        }
        if (binding.ContainsKey("active") && !Yes(binding,"active")) throw new ApiProblemException(403,"ACCOUNT_DEVICE_REVOKED","ارتباط الجهاز موقوف؛ راجع إدارة المدرسة.");
        if (DeviceRevoked509(binding,deviceHash)) throw new ApiProblemException(403,"ACCOUNT_DEVICE_REVOKED","أُلغي اعتماد هذا الجهاز؛ أرسل طلب اعتماد جديداً إلى إدارة المدرسة.");
        if (DeviceMatchesRecorded508(actor,primary,binding,installation))
        {
            await SaveDevice357Async(db,tx,actor.SchoolId,actor.UserId,binding,ct);
            return await FinishDeviceBinding509Async(db,tx,actor,request,binding,deviceHash,LoginDeviceSummary461(binding,first),ct);
        }
        if ((binding["additionalDevices"] as JsonArray ?? []).OfType<JsonObject>()
            .Any(d => Text(d,"deviceHash") == deviceHash && d.ContainsKey("active") && !Yes(d,"active")))
            throw new ApiProblemException(403,"ACCOUNT_DEVICE_REVOKED","ارتباط هذا الجهاز موقوف؛ راجع إدارة المدرسة.");
        if (!allowResetLogin || !ClaimFamilyDevice471(binding,deviceHash))
            throw new ApiProblemException(403,"ACCOUNT_DEVICE_ALREADY_BOUND","الحساب مرتبط بجهازه الأول؛ أرسل طلب اعتماد هذا الجهاز إلى الإدارة.");
        if (System.Text.Encoding.UTF8.GetByteCount(binding.ToJsonString()) > 1024 * 1024)
            throw new ApiProblemException(409,"DEVICE_SESSION_LIMIT","سجل جلسات الحساب بلغ الحد الآمن؛ لم تُحذف الأجهزة أو إقراراتها.");
        await using var update=Command(db,tx,"UPDATE native_devices SET binding_payload=@payload::jsonb WHERE school_id=@school AND user_id=@user",("school",actor.SchoolId),("user",actor.UserId),("payload",binding.ToJsonString())); await update.ExecuteNonQueryAsync(ct);
        return await FinishDeviceBinding509Async(db,tx,actor,request,binding,deviceHash,LoginDeviceSummary461(binding,false),ct);
    }
    private async Task<object> PortalSyncAsync(JsonObject request, CancellationToken ct)
    {
        var ops = request["operations"] as JsonArray ?? new JsonArray();
        var familyFileId=Text(request,"familyFile701");
        if(familyFileId.Length>200 || familyFileId.Length>0 && ops.Count!=0)throw new ApiProblemException(400,"INVALID_FILE_REQUEST","طلب فتح المرفق غير صالح.");
        if (ops.Count > 100) throw new ApiProblemException(400, "PORTAL_BATCH_LIMIT", "دفعة البوابة محدودة بمائة عملية.");
        var acknowledged = new List<string>(); var rejected = new List<object>();
        if (Yes(request, "capabilityOnly326"))
        {
            if (ops.Count != 0) throw new ApiProblemException(400, "CAPABILITY_WRITES_FORBIDDEN", "فحص التوافق لا يقبل عمليات.");
        }
        // Each immutable portal operation commits independently. A batch of grades
        // is one operation, so a single invalid entry rolls back the whole request.
        foreach (var op in ops.OfType<JsonObject>())
        {
            var id = Text(op, "id");
            await using var db = await database.OpenAsync(ct); await using var tx = await db.BeginTransactionAsync(ct);
            var actor = await AuthenticateAsync(db, tx, request, true, ct);
            if (!IsPortal(actor.User)) throw new ApiProblemException(403, "PORTAL_ACCOUNT_REQUIRED", "حساب البوابة مطلوب.");
            if(TailorRole568(actor.User)&&Text(op,"type")!="tailor_progress591")throw new ApiProblemException(403,"TAILOR_READ_ONLY568","حساب الخياط لا يعدل الفواتير أو المخزون أو الحسابات؛ يسمح فقط بحالة التفصيل.");
            await BindDeviceAsync(db, tx, actor, request, ct, false);
            try
            {
                if (!System.Text.RegularExpressions.Regex.IsMatch(id, "^[A-Za-z0-9][A-Za-z0-9_-]{7,180}$")) throw new ApiProblemException(400, "INVALID_PORTAL_OPERATION", "معرف العملية غير صالح.");
                if (Text(op, "userId") != actor.UserId) throw new ApiProblemException(403, "ACTOR_MISMATCH", "العملية محفوظة لحساب آخر.");
                await CheckResetBarrierAsync(db,tx,actor,Number(request,"revision"),Text(op,"createdAt"),ct);
                var hash = Hashing.Sha256Hex(CanonicalJson(op));
                await using (var legacy=Command(db,tx,"SELECT 1 FROM native_legacy_portal_receipts WHERE school_id=@school AND user_id=@user AND operation_id=@id",("school",actor.SchoolId),("user",actor.UserId),("id",id)))
                { if (await legacy.ExecuteScalarAsync(ct) is not null) { acknowledged.Add(id); await tx.CommitAsync(ct); continue; } }
                var prior = await ReceiptAsync(db, tx, actor, id, ct);
                if (prior is not null)
                {
                    if (Text(prior, "userId") != actor.UserId || Text(prior, "payloadHash") != hash) throw new ApiProblemException(409, "OPERATION_ID_REUSED_WITH_DIFFERENT_PAYLOAD", "معرف العملية مستخدم بمحتوى آخر.");
                    acknowledged.Add(id); await tx.CommitAsync(ct); continue;
                }
                var store = await SchoolDocumentStore.OpenAsync(db, tx, actor.SchoolId, ct);
                var before = Text(op,"type") is "grade_submit_batch336" or "grade_submit" or "grade_unlock"
                    ? await ReadGradeSubmit371Async(db,tx,actor,op,ct)
                    : await ReadPortalAsync(db, tx, actor, ct, false);
                if(Text(op,"type") is "notice_read" or "notice_dismiss")
                {
                    // Older clients changed a: announcement keys to n: in the
                    // live feed. Before accepting that alias, prove that no real
                    // notification uses the requested ID, including private ones.
                    // These witnesses stay inside validation; they grant no view.
                    var payload=op["payload"] as JsonObject;
                    var keys=payload?["keys"] as JsonArray??new JsonArray(payload?["key"]?.DeepClone()??payload?["id"]?.DeepClone());
                    var ids504=keys.Take(201).Select(k=>k?.ToString()??"").Where(k=>k.StartsWith("n:",StringComparison.Ordinal)&&k.Length is >2 and <=258).Select(k=>k[2..]).Distinct().ToArray();
                    if(ids504.Length>0)
                    {
                        var witnesses=await ReadRowsAsync(db,tx,actor.SchoolId,SchoolDocumentStore.Key(["v12","notifications"]),"entity_id=ANY(@ids)",ct,("ids",ids504));
                        var notices=before["v12"]!["notifications"]!.AsArray();var known=notices.OfType<JsonObject>().Select(n=>Text(n,"id")).ToHashSet(StringComparer.Ordinal);
                        foreach(var witness in witnesses.OfType<JsonObject>())if(known.Add(Text(witness,"id")))notices.Add(witness.DeepClone());
                    }
                }
                // Addressed administrative notifications need only the account identities.
                // Portal commands authorize only their authenticated actor. Other
                // accounts supply recipient identities and grade/notice visibility,
                // exactly as in grade submission. Never load every family's legacy
                // permission trees into a homework/lesson/attendance evaluator.
                before["users"] = await ReadGradeActors371Async(db,tx,actor,ct);
                if(Text(op,"type")=="tailor_progress591")
                {
                    if(!TailorRole568(actor.User))throw new ApiProblemException(403,"TAILOR_ACCOUNT_REQUIRED591","حالة التفصيل متاحة لحساب الخياط المرتبط فقط.");
                    var invoiceId=Text(op["payload"],"invoiceId");
                    var invoice=Rows(before,"invoices").FirstOrDefault(i=>Text(i,"id")==invoiceId);
                    var studentId=Text(invoice,"studentId");
                    if(studentId.Length>0)
                    {
                        foreach(var key in new[]{"guardianLinks","studentGuardians292","enrollments"})
                            before[key]=await ReadRowsAsync(db,tx,actor.SchoolId,SchoolDocumentStore.Key([key]),"student_id=@student",ct,("student",studentId));
                    }
                    var eventIds=NestedRows(before,"tailorProgress591").Select(e=>Text(e,"id")).ToArray();
                    before["v12"]!["notifications"]=await ReadRowsAsync(db,tx,actor.SchoolId,SchoolDocumentStore.Key(["v12","notifications"]),"payload->>'sourceType'='tailorProgress591' AND payload->>'sourceId'=ANY(@ids)",ct,("ids",eventIds));
                }
                if(Text(op,"type")=="classResponsibilityReview")
                {
                    var recordId=Text(op["payload"],"recordId");if(recordId.Length==0)recordId=Text(op["payload"],"id");
                    var record=Rows(before,"schoolActivities").Concat(Rows(before,"studentBehaviors")).FirstOrDefault(r=>Text(r,"id")==recordId||Text(r,"clientId")==recordId);
                    if(record is not null)
                    {
                        var reviewClass=Text(record,"classId");var reviewYear=Text(record,"yearId");
                        foreach(var key in new[]{"students","enrollments"})
                        {
                            var context=await ReadRowsAsync(db,tx,actor.SchoolId,SchoolDocumentStore.Key([key]),"class_id=@class AND (year_id='' OR year_id=@year) OR @students AND entity_id IN (SELECT student_id FROM school_records WHERE school_id=@school AND collection_path='[\"enrollments\"]' AND class_id=@class AND year_id=@year)",ct,("class",reviewClass),("year",reviewYear),("students",key=="students"));
                            var target=before[key] as JsonArray??new JsonArray();var known=target.OfType<JsonObject>().Select(r=>Text(r,"id")).ToHashSet();foreach(var row in context.OfType<JsonObject>())if(known.Add(Text(row,"id")))target.Add(row.DeepClone());before[key]=target;
                        }
                    }
                }
                var portalOperation=op.DeepClone().AsObject();var verifiedProof="";
                var verifiedAttachments=new JsonArray();
                if(Text(op,"type")=="request")verifiedAttachments=await StoreRequestProofs362Async(db,tx,actor,portalOperation,ct);
                if(Text(op,"type") is "registration_request" or "registration_edit" or "registration_cancel")
                {
                    await ReadRegistrationContext399Async(db,tx,actor,store,before,Rows(before,"students").Select(s=>Text(s,"id")).ToArray(),ct,Text(op,"type")=="registration_edit"?Text(op["payload"],"requestId"):"");
                    // Uniqueness is checked school-wide inside the same school lock.
                    foreach(var key in new[]{"onlinePaymentRequests","registrationRequests"})
                        before["v12"]![key]=await ReadRowsAsync(db,tx,actor.SchoolId,SchoolDocumentStore.Key(["v12",key]),"true",ct);
                    verifiedProof=await RegistrationProof399Async(db,tx,actor,portalOperation,before,ct);
                }
                if(Text(op,"type")=="online_payment_request")
                {
                    // Duplicate transfer detection is school-wide, not confined to this family's view.
                    foreach(var key in new[]{"onlinePaymentRequests","registrationRequests","registrationPeriods"})
                        before["v12"]![key]=await ReadRowsAsync(db,tx,actor.SchoolId,SchoolDocumentStore.Key(["v12",key]),"true",ct);
                    verifiedProof=await StorePaymentProof361Async(db,tx,actor,portalOperation,ct);
                }
                // Read-only views synthesize empty lists. An absent stored list
                // must be created as a collection before its first keyed row.
                // Keep the actual storage existence in the delta's precondition.
                foreach(var path in new[]{new[]{"transportRequests292"},new[]{"transportAssignments"},new[]{"salaryDeductions"},new[]{"grades"},new[]{"monthlyAssessments"},new[]{"homeworks"},new[]{"homeworkSubmissions"},new[]{"homeworkAudit"},new[]{"lessonPlans"},new[]{"schoolActivities"},new[]{"studentBehaviors"},new[]{"attendance"},new[]{"attendancePeriods"},new[]{"attendanceLocks"},new[]{"attendancePeriodLocks"},new[]{"v12","dataChangeRequests"},new[]{"v12","leaveRequests"},new[]{"v12","portalFeedback"},new[]{"v12","readReceipts"},new[]{"v12","gradeSubmissions"},new[]{"v12","gradeReopenGrants"},new[]{"v12","unlockRequests"},new[]{"v12","notifications"},new[]{"v12","operationLedger"},new[]{"v12","onlinePaymentRequests"},new[]{"v12","registrationRequests"},new[]{"v12","tailorProgress591"}})
                {
                    var parent=path.Length==1?before:before["v12"]!.AsObject();
                    if(parent[path[^1]] is JsonArray{Count:0}&&!store.HasStoredPath361(path))parent.Remove(path[^1]);
                }
                var next = await rules.RunAsync("portal", new() { ["database"] = before.DeepClone(), ["actor"] = actor.User.DeepClone(), ["operation"] = portalOperation, ["proofVerified361"] = verifiedProof, ["proofVerified362"]=verifiedAttachments,
                    ["attendanceLeaseVerified362"]=AttendanceLeaseValid362(actor,request,portalOperation,before),["serverDate362"]=SchoolToday362(before) }, ct);
                var after = next["database"]!.AsObject(); var changes = Diff(before, after);
                // Only the authenticated, server-evaluated tailor command may append progress.
                await ValidateAndSaveAsync(db, tx, actor, store, before, after, changes, id, ct, tailorProgress593: Text(op,"type")=="tailor_progress591" && TailorRole568(actor.User));
                var revision = actor.Revision + 1;
                await SaveChangesAsync(db, tx, actor.SchoolId, revision, changes, ct);
                await SaveReceiptAsync(db, tx, actor, id, Text(request,"installationId"), hash, "Applied", revision, "", ct);
                await tx.CommitAsync(ct); acknowledged.Add(id);
            }
            catch (ApiProblemException ex)
            {
                await tx.RollbackAsync(ct);
                // Contention/time budgets are transient. Keep the original in
                // the client's durable queue; a prior committed receipt still
                // makes replay of earlier operations in this request harmless.
                if(ex.Code=="RULE_TIME_BUDGET_EXCEEDED")throw;
                rejected.Add(new { id, message = ex.Message, code = ex.Code });
            }
        }
        await using var readDb = await database.OpenAsync(ct); await using var readTx = await readDb.BeginTransactionAsync(System.Data.IsolationLevel.RepeatableRead, ct);
        var current = await AuthenticateAsync(readDb, readTx, request, ops.Count == 0, ct);
        if (!IsPortal(current.User)) throw new ApiProblemException(403, "PORTAL_ACCOUNT_REQUIRED", "حساب البوابة مطلوب.");
        await BindDeviceAsync(readDb, readTx, current, request, ct, false);
        if (Yes(request, "capabilityOnly326") || Yes(request,"acknowledgmentOnly371"))
        {
            // Authentication, school and device checks still run. A compatibility
            // probe must not rebuild or download the account's grade projection.
            await readTx.CommitAsync(ct);
            return new { ok = true, schoolId = current.SchoolId, revision = current.Revision,
                acknowledged, rejected, gradeWorkflow326 = 1, gradeBatch336 = 1,
                gradeBatchScopes360Version = 1, gradeBatchMemory364Version = 1,
                gradeSubmitMemory371Version = 1, portalAckOnly371Version = 1,
                acknowledgmentOnly371 = Yes(request,"acknowledgmentOnly371"),
                portalActorScope429Version = 1, portalFamilyScope431Version = 1, portalPayment361Version = 1, portalPayroll361Version = 1,
                portalOperations362Version = 1, portalCapability367Version = 1, portalConditional403Version = 1,
                apiVersion = "ASP-337" };
        }
        if (familyFileId.Length==0 && ops.Count == 0 && UnchangedView403(current, request) is { } unchanged)
        {
            await readTx.CommitAsync(ct);
            return new { ok = true, schoolId = current.SchoolId, revision = current.Revision, acknowledged, rejected,
                database = (JsonNode?)null, changes349 = (JsonArray?)null, viewHash349 = unchanged.Hash,
                viewFrom349 = unchanged.Hash, viewMode349 = "unchanged", scopedDelta349 = 1,
                user = unchanged.User403?.DeepClone(), portalConditional403Version = 1, projectionUnchanged403 = true,
                gradeWorkflow326 = 1, gradeBatch336 = 1, gradeBatchScopes360Version = 1, gradeBatchMemory364Version = 1,
                gradeSubmitMemory371Version = 1, portalAckOnly371Version = 1, portalPayment361Version = 1,
                portalPayroll361Version = 1, portalOperations362Version = 1, apiVersion = "ASP-337" };
        }
        var data = await ReadPortalAsync(readDb, readTx, current, ct, profilePhotos598: true);
        var validUntil403 = ViewDeadline403(data, DateTimeOffset.UtcNow);
        var projected = await rules.RunAsync("project", new() { ["database"] = data, ["actor"] = current.User.DeepClone() }, ct);
        var sharedFiles=await FamilyFiles701Async(readDb,readTx,current,projected,familyFileId,ct);
        if(familyFileId.Length>0){
            if(sharedFiles.Count!=1)throw new ApiProblemException(404,"FAMILY_FILE_UNAVAILABLE","المرفق غير متاح لهذا الحساب.");
            await readTx.CommitAsync(ct);return new {ok=true,schoolId=current.SchoolId,file701=sharedFiles[0]};
        }
        if(sharedFiles.Count>0)projected["database"]!["studentAttachments292"]=sharedFiles;
        projected["database"]!["v12"]!["offlineAttendanceLease"]=AttendanceLease362(current,request);
        await readTx.CommitAsync(ct);
        var view = ProjectView349(current, request, projected["database"]!.AsObject(), projected["user"], validUntil403);
        return new { ok = true, schoolId = current.SchoolId, revision = current.Revision, acknowledged, rejected,
            database = view.Database, changes349 = view.Changes, viewHash349 = view.Hash, viewFrom349 = view.From, viewMode349 = view.Mode, scopedDelta349 = 1, portalConditional403Version = 1, user = projected["user"], gradeWorkflow326 = 1, gradeBatch336 = 1, gradeBatchScopes360Version = 1, gradeBatchMemory364Version = 1, gradeSubmitMemory371Version = 1, portalAckOnly371Version = 1, portalPayment361Version = 1, portalPayroll361Version = 1, portalOperations362Version = 1, apiVersion = "ASP-337" };
    }
}
