using System.Globalization;
using System.Text.Json.Nodes;
using Npgsql;
using SchoolManagement.SyncApi.Infrastructure;

namespace SchoolManagement.SyncApi.Services;

internal sealed partial class NativeSyncService
{
    private static readonly HashSet<string> YearInitializationRoots349 = new(new[]{"openingBalances","gradeLevels292","inventoryPolicies292","inventoryCategories292","inventoryUnits292","warehousePermissions292","supplierItemPrices292","purchaseRequests292","purchaseOrders292","goodsReceipts292","inventoryMovements292","inventoryReservations292","inventoryCounts292","inventoryRequests292","studentItemDeliveries292","announcements","yearSnapshots","yearTransitions","classFees","academicStages292","teacherAssignments","staffAttendance","officialResultImports","examSchedules","termExamSchedules","examResults","homework","homeworkAssignments","promotions"},StringComparer.Ordinal);
    private static readonly HashSet<string> TransportCollections = new(StringComparer.Ordinal) {
        "transportPolicies292","routeStops292","transportRequests292","transportWaitlist292","transportHistory292","transportTrips292","transportTripEvents292","vehicleMaintenance292","fuelTransactions292","vehicleDocuments292","vehicleIncidents292","transportGps292","buses","routes","transportAssignments","salaryDeductions"
    };
    private static readonly HashSet<string> SupportedNativeRoots = new(StringComparer.Ordinal) {
        "examSeats","examSchedules","recurringObligations534","recurringDues534","recurringPayments534","recurringAllocations534","localities534",
        "financialPolicies292","financialCostCenters292","financialApprovals292","cashSessions292","bankReconciliations292","financialTransfers292","financialAttachments292",
        "invoices","financialVouchers","payments","expenses","salaryTransactions","bookPurchases","bookDistributions","purchaseReturns","studentInvoiceReturns","stockTransfers","bookPriceRules","suppliers","schoolBooks","schoolWarehouses","feePlans","feeRangePlans",
        "currencies","schoolAssets","lessonPeriods","periodTimes","bellSchedule","lessonTimes","students","guardians","studentGuardians292","studentAttachments292","studentDocuments","studentHealth292","enrollments","users","classes","schoolRooms","schoolFloors","floorAssignments","subjects","classSubjects","classCurricula","staffYears","timetable","teacherClassAssignments","staff","teachers","years","deletedYears","financialYears","grades","academicHistory","historicalResultImports","monthlyAssessments","terms","termStates","settings","v12","auditLog","v6AuditLog","v6StudentClassSnapshot","financialAccounts",
        "homeworks","homeworkSubmissions","homeworkAudit","lessonPlans","radioPrograms","radioSegments","schoolActivities","studentBehaviors","attendance","attendancePeriods","attendanceLocks","attendancePeriodLocks","earlyLeave","leaves","evaluations","meetings","announcements","countries","governorates","directorates","uzlas","staffAttendance","staffAttendanceDays","staffDeductions",
        "transportPolicies292","routeStops292","transportRequests292","transportWaitlist292","transportHistory292","transportTrips292","transportTripEvents292","vehicleMaintenance292","fuelTransactions292","vehicleDocuments292","vehicleIncidents292","transportGps292","buses","routes","transportAssignments","salaryDeductions"
    };
    private static readonly HashSet<string> SupportedNativeExtensions = new(StringComparer.Ordinal) {
        "branches250","yearClosings","yearClosingReports","yearReopenings","inventoryCarryForwards","journalEntries","journalLines","feePolicies250","feeSettingsAudit292","installmentPlans","schoolProfile","schoolCalendar","academicStructureAudit292",
        "examSchedules","onlinePaymentRequests","gradeSubmissions","gradeReopenGrants","unlockRequests","operationLedger","notifications","readReceipts","roleTemplates","roleTemplates250","roleAudit","roleAudit250","roleAudit292","accountAudit292","auditLog","rolePermissionAudit292","operationCount","schoolLicenseUsage","schoolLicense","accounts","ledger250","accountConsolidationLog","auditChain","gradeConfig",
        "morningAssembly","dataChangeRequests","leaveRequests","portalFeedback","appointments","registrationPeriods","registrationRequests","studentStatusHistory",
        "qualifications","schoolStages","sections","studentCreditApplications326"
    };
    private static readonly HashSet<string> FinancialCollections = new(StringComparer.Ordinal) {
        "invoices","financialVouchers","payments","expenses","salaryTransactions","bookPurchases","purchaseReturns","studentInvoiceReturns","openingBalances","journalEntries","journalLines","accounts","studentCreditApplications326","studentCreditAdjustments326","currencies","financialAccounts","suppliers"
    };
    private static async Task CheckResetBarrierAsync(NpgsqlConnection db,NpgsqlTransaction tx,Actor actor,long baseRevision,string createdAt,CancellationToken ct)
    {
        await using var cmd=Command(db,tx,"SELECT COALESCE((SELECT (metadata->>'yearResetRevision')::bigint FROM native_legacy_state WHERE school_id=@school),0),COALESCE((SELECT metadata->>'yearResetAt' FROM native_legacy_state WHERE school_id=@school),''),COALESCE((SELECT max((payload->>'revision')::bigint) FROM school_records WHERE school_id=@school AND collection_path='[\"v12\",\"yearResets\"]'),0)",("school",actor.SchoolId));
        await using var reader=await cmd.ExecuteReaderAsync(ct);await reader.ReadAsync(ct);
        if(baseRevision<Math.Max(reader.GetInt64(0),reader.GetInt64(2)) || reader.GetString(1).Length>0 && string.CompareOrdinal(createdAt,reader.GetString(1))<0)
            throw new ApiProblemException(409,"YEAR_RESET_RELOAD_REQUIRED","العملية تسبق تصفير سنة؛ بقيت محفوظة للمراجعة ولم تُطبّق.");
    }
    private static bool RegistrationAccountRead431(JsonArray changes) {
        static bool Registration431(JsonObject c)=>c["path"] is JsonArray {Count:3} p&&p[0]?.ToString()=="v12"&&p[1]?.ToString()=="registrationRequests"&&c["beforeExists"]?.ToString()=="false"&&c["afterExists"]?.ToString()=="true"&&c["after"]?["source"]?.ToString()=="management"&&c["after"]?["status"]?.ToString()=="approved";
        return changes.Count>0&&changes.OfType<JsonObject>().Count()==changes.Count&&changes.OfType<JsonObject>().Any(Registration431)&&changes.OfType<JsonObject>().All(c=>RegistrationEmptyInitializer445(c)||c["path"] is JsonArray {Count:>0} p&&(p[0]?.ToString() is "students" or "enrollments" or "invoices" or "v6AuditLog"||p.Count>1&&p[0]?.ToString()=="v12"&&p[1]?.ToString() is "registrationRequests" or "studentStatusHistory" or "journalEntries" or "journalLines" or "notifications" or "operationLedger" or "installmentPlans" or "auditChain" or "operationCount" or "schoolLicenseUsage"));
    }
    private static async Task<JsonArray> ReadRegistrationAccounts431Async(NpgsqlConnection db,NpgsqlTransaction tx,Actor actor,CancellationToken ct) {
        using var timing431=SyncPerformance425.Measure("scoped_sql");
        // The selector excludes EVERY account edit. SQL therefore proves these
        // legacy trees are unchanged without materializing them twice per pupil;
        // the actor and all office/template permissions retain their full bodies.
        await using var cmd=Command(db,tx,"SELECT (CASE WHEN entity_id=@actor THEN payload ELSE payload - ARRAY['permissions','v12Permissions','permissionsV1393T'] END)::text FROM school_records WHERE school_id=@school AND collection_path='[\"users\"]' ORDER BY position",("school",actor.SchoolId),("actor",actor.UserId));
        var rows=new JsonArray();long bytes=0;await using var reader=await cmd.ExecuteReaderAsync(ct);while(await reader.ReadAsync(ct)){var text=reader.GetString(0);bytes+=System.Text.Encoding.UTF8.GetByteCount(text);if(bytes>16L*1024*1024)throw new ApiProblemException(413,"VALIDATION_SCOPE_TOO_LARGE","حسابات اعتماد التسجيل تتجاوز ميزانية التحقق؛ لم يُعتمد تسجيل ناقص.");rows.Add(JsonNode.Parse(text));}SyncPerformance425.Count("scoped_rows_read",rows.Count);return rows;
    }
    private static bool DefinitionOnly452(JsonArray changes)
    {
        var definition=false;var archiveAudit=false;
        static bool Selector452(JsonNode? node)=>node is JsonObject {Count:1} id&&id["id"] is JsonValue value&&value.ToString().Length is >0 and <=200
            &&(value.TryGetValue<string>(out _)||value.TryGetValue<System.Text.Json.JsonElement>(out var element)&&element.ValueKind is System.Text.Json.JsonValueKind.String or System.Text.Json.JsonValueKind.Number||value.TryGetValue<long>(out _));
        foreach(var item in changes)
        {
            if(item is not JsonObject change||change["path"] is not JsonArray path||path.Count<2)return false;
            var root=path[0]?.ToString();
            if(root is "classes" or "gradeLevels292") {if(!Selector452(path[1]))return false;definition=true;continue;}
            if(change["beforeExists"]?.ToString()!="false"||change["afterExists"]?.ToString()!="true"||change["after"] is not JsonObject row)return false;
            if(root=="v6AuditLog"&&path.Count==2&&Selector452(path[1]))continue;
            if(root!="v12"||path.Count!=3||!Selector452(path[2]))return false;
            var extension=path[1]?.ToString();
            if(extension=="auditChain")continue;
            if(extension=="operationLedger"&&Text(row,"kind")=="academicStructure292"&&Text(row,"table") is "classes" or "gradeLevels292")continue;
            if(extension=="academicStructureAudit292"&&Text(row,"entity") is "classes" or "gradeLevels292")
            {if(Text(row,"action") is "archiveClass" or "archiveGrade" or "deleteDefinition")archiveAudit=true;continue;}
            return false;
        }
        return definition&&archiveAudit;
    }
    // Notification deltas include collection initializers and scalar leaf edits.
    // Only object images expose sourceType/type. Leaf edits need the activity
    // witnesses conservatively because their original notice is not in the delta.
    // This chooses read scope only; all original authorization/rules still run.
    private static bool ActivityNotificationScope485(JsonArray changes)
    {
        static bool RadioNotice(JsonNode? image) => image is JsonObject row &&
            (Text(row,"sourceType")=="radioProgram475" || Text(row,"type")=="الإذاعة المدرسية");
        static bool RadioImage(JsonNode? image) => RadioNotice(image) ||
            image is JsonArray rows && rows.Any(RadioNotice);
        foreach (var change in changes.OfType<JsonObject>())
        {
            if (change["path"] is not JsonArray {Count:>1} p ||
                p[0]?.ToString()!="v12" || p[1]?.ToString()!="notifications") continue;
            if (p.Count>3 || RadioImage(change["before"]) || RadioImage(change["after"])) return true;
        }
        return false;
    }
    private static JsonArray AttendanceScopes491(JsonObject data,IEnumerable<JsonObject> related)
    {
        var result=new JsonArray();var seen=new HashSet<string>(StringComparer.Ordinal);
        static bool Day491(string value,out DateOnly day)=>DateOnly.TryParseExact(value,"yyyy-MM-dd",CultureInfo.InvariantCulture,DateTimeStyles.None,out day);
        foreach(var row in related) {
            var classId=Text(row,"classId");var yearId=Text(row,"yearId");if(yearId.Length==0)yearId=Text(data["settings"],"academicYearId");
            if(classId.Length==0||!Day491(Text(row,"date"),out var day))continue;
            var month=day.ToString("yyyy-MM",CultureInfo.InvariantCulture);if(!seen.Add(yearId+"|"+classId+"|"+day.ToString("yyyy-MM-dd",CultureInfo.InvariantCulture)))continue;
            var first=new DateOnly(day.Year,day.Month,1);var last=first.AddDays(DateTime.DaysInMonth(day.Year,day.Month)-1);
            var scope=new JsonObject{["classId"]=classId,["yearId"]=yearId,["month"]=month,["start"]=first.ToString("yyyy-MM-dd",CultureInfo.InvariantCulture),["end"]=last.ToString("yyyy-MM-dd",CultureInfo.InvariantCulture)};
            var year=Rows(data,"years").FirstOrDefault(y=>Text(y,"id")==yearId);var settings=yearId==Text(data["settings"],"academicYearId")?data["settings"]:null;
            for(var term=1;term<=2;term++){var start=Text(year,"term"+term+"Start");if(start.Length==0)start=Text(settings,"term"+term+"Start");var end=Text(year,"term"+term+"End");if(end.Length==0)end=Text(settings,"term"+term+"End");if(Day491(start,out var from)&&Day491(end,out var to)&&day>=from&&day<=to){scope["term"]=term==1?"الفصل الأول":"الفصل الثاني";scope["termStart"]=start;scope["termEnd"]=end;break;}}
            // AttendanceCore.term floors the UTC midpoint to its ISO date.
            // DayNumber division produces that same date for leap years too.
            if(scope["term"] is null&&Day491(Text(year,"start"),out var yearStart)&&Day491(Text(year,"end"),out var yearEnd)&&day>=yearStart&&day<=yearEnd){var middle=yearStart.AddDays((yearEnd.DayNumber-yearStart.DayNumber)/2);scope["term"]=day<=middle?"الفصل الأول":"الفصل الثاني";scope["termStart"]=(day<=middle?yearStart:middle.AddDays(1)).ToString("yyyy-MM-dd",CultureInfo.InvariantCulture);scope["termEnd"]=(day<=middle?middle:yearEnd).ToString("yyyy-MM-dd",CultureInfo.InvariantCulture);}
            result.Add(scope);
        }
        return result;
    }
    private static async Task<JsonObject> ReadCancellation718Async(NpgsqlConnection db,NpgsqlTransaction tx,Actor actor,SchoolDocumentStore store,string enrollmentId,CancellationToken ct)
    {
        RequireAdmin(actor);
        var scope=await store.ReadAsync(p=>p[^1] is "years" or "classes" or "yearClosings",ct);
        var entries=await ReadRowsAsync(db,tx,actor.SchoolId,SchoolDocumentStore.Key(["enrollments"]),"entity_id=@id",ct,("id",enrollmentId));
        if(entries.Count!=1)throw new ApiProblemException(409,"REGISTRATION_NOT_FOUND","القيد غير موجود.");
        var student=Text(entries[0],"studentId");var year=Text(entries[0],"yearId");var requestId=Text(entries[0],"sourceRequestId");
        scope["users"]=new JsonArray(actor.User.DeepClone());
        scope["students"]=await ReadRowsAsync(db,tx,actor.SchoolId,SchoolDocumentStore.Key(["students"]),"entity_id=@id",ct,("id",student));
        scope["enrollments"]=await ReadRowsAsync(db,tx,actor.SchoolId,SchoolDocumentStore.Key(["enrollments"]),"student_id=@id",ct,("id",student));
        var requests=await ReadRowsAsync(db,tx,actor.SchoolId,SchoolDocumentStore.Key(["v12","registrationRequests"]),"entity_id=@id",ct,("id",requestId));
        scope["v12"]??=new JsonObject();
        scope["v12"]!["registrationRequests"]=requests;
        scope["invoices"]=requests.Count==1&&Text(requests[0],"invoiceId") is {Length:>0} invoiceId
          ?await ReadRowsAsync(db,tx,actor.SchoolId,SchoolDocumentStore.Key(["invoices"]),"entity_id=@id",ct,("id",invoiceId)):new JsonArray();
        string[] tables=["grades","monthlyAssessments","attendance","examResults","annualResults","academicHistory","certificates","examSeats","transportAssignments","bookDistributions","studentItemDeliveries292","supplyMovements","financialVouchers","payments","invoices"];
        var paymentPath=SchoolDocumentStore.Key(["v12","onlinePaymentRequests"]);
        var paths=tables.Select(t=>SchoolDocumentStore.Key([t])).Append(paymentPath).ToArray();
        const string query="""
            SELECT EXISTS(SELECT 1 FROM school_records
              WHERE school_id=@school AND collection_path=ANY(@paths) AND student_id=@student AND (year_id=@year OR year_id='')
                AND (payload->'active') IS DISTINCT FROM 'false'::jsonb AND (payload->'cancelled') IS DISTINCT FROM 'true'::jsonb
                AND COALESCE(payload->>'deletedAt','')='' AND COALESCE(payload->>'cancelledAt','')=''
                AND COALESCE(payload->>'status','') NOT IN ('cancelled','canceled','ملغى')
                AND (collection_path<>@payments OR COALESCE(payload->>'status','') NOT IN ('rejected','مرفوض')))
            """;
        await using var probe=Command(db,tx,query,("school",actor.SchoolId),("paths",paths),("student",student),("year",year),("payments",paymentPath));
        scope["registrationCancellationWitness718"]=await probe.ExecuteScalarAsync(ct) is true;
        return scope;
    }
    private static bool IsDecisionAppend688(JsonObject c) => c["path"] is JsonArray {Count:2} p && p[0]?.ToString()=="yearTransitions" && p[1] is JsonObject selector && Text(selector,"id").StartsWith("ADM688:",StringComparison.Ordinal) && c["beforeExists"]?.GetValue<bool>() == false && c["after"] is JsonObject row && Text(row,"id")==Text(selector,"id");
    // The account editor writes normalized empty contact and session fields
    // alongside a manager's own display name. Staff and suppliers remain
    // reference data in this narrow operation. No document or money can change.
    private static bool SelfDisplayNameOnly739(JsonArray changes, Actor actor)
    {
        if (!actor.Admin || changes.Count is < 2 or > 20) return false;
        var fields = new HashSet<string>(StringComparer.Ordinal);
        var audit = false;
        foreach (var change in changes)
        {
            if (change is not JsonObject c || c["path"] is not JsonArray { Count: 3 } p)
                return false;
            if (p[0]?.ToString() == "v12" && p[1]?.ToString() == "accountAudit292")
            {
                if (audit || p[2] is not JsonObject { Count: 1 } key ||
                    c["beforeExists"]?.ToString() != "false" || !Yes(c,"afterExists") ||
                    c["after"] is not JsonObject entry || Text(key, "id").Length == 0 ||
                    Text(entry,"id") != Text(key,"id") || Text(entry,"actorId") != actor.UserId ||
                    Text(entry,"targetUserId") != actor.UserId) return false;
                audit = true;
                continue;
            }
            if (p[0]?.ToString() != "users" || p[1] is not JsonObject { Count: 1 } selector ||
                Text(selector,"id") != actor.UserId || p[2] is not JsonValue leaf ||
                !leaf.TryGetValue<string>(out var field) || !fields.Add(field) ||
                !Yes(c,"afterExists") || c["after"] is JsonObject or JsonArray) return false;
            switch (field)
            {
                case "name":
                    if (c["after"] is not JsonValue label || !label.TryGetValue<string>(out _)) return false;
                    break;
                case "updatedBy": case "sessionsEndedBy":
                    if (c["after"]?.ToString() != actor.UserId) return false;
                    break;
                case "sessionsEndedAt": case "sessionVersion":
                    break;
                case "email": case "phone": case "branchId": case "blockedUntil": case "blockReason":
                    if (c["beforeExists"]?.ToString() != "false" || !string.IsNullOrEmpty(c["after"]?.ToString())) return false;
                    break;
                case "phoneVerified": case "emailVerified":
                    if (c["beforeExists"]?.ToString() != "false" || c["after"]?.ToString() != "false") return false;
                    break;
                case "dataScope": case "accountStatus":
                    if (c["beforeExists"]?.ToString() != "false" ||
                        c["after"]?.ToString() != (field == "dataScope" ? "school" : "active")) return false;
                    break;
                default: return false;
            }
        }
        return audit && fields.Contains("name");
    }

    private static async Task<JsonObject> ReadValidationScopeAsync(NpgsqlConnection db,NpgsqlTransaction tx,Actor actor,SchoolDocumentStore store,JsonArray changes,CancellationToken ct,string? operationId=null)
    {
        store.ResetYearMedia453();
        ValidateBootstrapChangeShapes504(changes, actor);
        using var validationReadTiming425=SyncPerformance425.Measure("scope_read");
        if (actor.Admin && await ReadNewFund741Async(db, tx, actor, store, changes, ct) is { } fund)
            return fund;
        // A later paper decision is an append. The JS replay verifies its actor,
        // original enrollment, open year, target section, capacity and exact fields.
        if(actor.Admin && operationId is not null && StudentDocumentDecision717(changes) is { } requestId &&
           await ReadStudentDocumentDecision717Async(db,tx,actor,store,changes,requestId,operationId,ct) is { } decisionScope)
            return decisionScope;
        var cancel718=changes.OfType<JsonObject>().FirstOrDefault(c=>c["path"] is JsonArray {Count:3} p&&p[0]?.ToString()=="enrollments"&&p[1] is JsonObject&&p[2]?.ToString()=="cancelReason718");
        if(cancel718 is not null){
            if(changes.Count>20)throw new ApiProblemException(409,"REGISTRATION_CORRECTION_INVALID","صحح قيد طالب واحد في عملية مستقلة.");
            return await ReadCancellation718Async(db,tx,actor,store,Text(cancel718["path"]![1],"id"),ct);
        }
        var decisions688=changes.OfType<JsonObject>().Where(IsDecisionAppend688).ToArray();
        if(decisions688.Length>0){
            if(changes.Count>51||changes.OfType<JsonObject>().Any(c=>!decisions688.Contains(c)&&!(EmptyInitialization(c)&&c["path"] is JsonArray {Count:1} p&&p[0]?.ToString()=="yearTransitions")))
                throw new ApiProblemException(409,"DECISION_BATCH_INVALID","اعتمد القرارات في مجموعة مستقلة.");
            var pupilIds=decisions688.Select(c=>Text(c["after"],"studentId")).Distinct().ToArray();
            var sectionIds=decisions688.Select(c=>Text(c["after"],"toClassId")).Where(id=>id.Length>0).Distinct().ToArray();
            var scope=await store.ReadAsync(p=>p[^1] is "years" or "classes" or "gradeLevels292" or "academicStages292" or "yearClosings" or "registrationPeriods" or "schoolProfile" or "branches250",ct);
            scope["users"]=new JsonArray(actor.User.DeepClone());
            scope["students"]=await ReadRowsAsync(db,tx,actor.SchoolId,SchoolDocumentStore.Key(["students"]),"entity_id=ANY(@ids)",ct,("ids",pupilIds));
            scope["yearTransitions"]=await ReadRowsAsync(db,tx,actor.SchoolId,SchoolDocumentStore.Key(["yearTransitions"]),"student_id=ANY(@ids)",ct,("ids",pupilIds));
            var filter="student_id=ANY(@ids) OR (year_id=@year AND class_id=ANY(@sections))";
            var year=Text(scope["settings"],"academicYearId");
            scope["enrollments"]=await ReadRowsAsync(db,tx,actor.SchoolId,SchoolDocumentStore.Key(["enrollments"]),filter,ct,("ids",pupilIds),("year",year),("sections",sectionIds));
            scope["v12"]??=new JsonObject();
            scope["v12"]!["registrationRequests"]=await ReadRowsAsync(db,tx,actor.SchoolId,SchoolDocumentStore.Key(["v12","registrationRequests"]),filter,ct,("ids",pupilIds),("year",year),("sections",sectionIds));
            return scope;
        }
        var names = changes.OfType<JsonObject>().Select(c => c["path"]!.AsArray().Where(n => n is JsonValue).LastOrDefault()?.ToString() ?? "").ToHashSet(StringComparer.Ordinal);
        foreach (var c in changes.OfType<JsonObject>()) {
            var path = c["path"]!.AsArray(); if (path.Count > 0) names.Add(path[0]!.ToString()); if (path.Count > 1 && path[0]!.ToString() == "v12") names.Add(path[1]!.ToString());
        }
        // Inventory and procurement replay add year locks/carry-forwards as
        // read-only witnesses below. Only the original operation may select
        // the special year reader, whose append-only audit contract must not
        // be imposed on an unrelated receipt or uniform delivery.
        var mutationNames734=new HashSet<string>(names,StringComparer.Ordinal);
        if(names.Contains("studentHealth292")) RequireHealthActor610(actor,changes);
        var firstRunSeedScope504 = FirstRunSeedOperation504(changes) && !FirstRunSeedCompactRoute504(changes);
        // Programme assignments can arrive separately from their private notice.
        // Read only their operational graph, never media or financial archives.
        var activityScope475=names.Overlaps(new[]{"radioPrograms","radioSegments","morningAssembly"})||ActivityNotificationScope485(changes);
        var studentAttendance491=changes.OfType<JsonObject>().Any(c=>c["path"]?[0]?.ToString() is "attendance" or "attendancePeriods" or "attendanceLocks" or "attendancePeriodLocks" && !EmptyInitialization(c)) && !names.Contains("leaveRequests");
        var historical452=HistoricalCommands452(changes);
        var inventorySettings463=InventorySettingsOperation463(changes);
        if(inventorySettings463&&changes.OfType<JsonObject>().Any(c=>c["after"] is JsonObject audit&&Text(audit,"table")=="inventoryPolicies292"&&Text(audit["before"],"costingMethod")!=Text(audit["after"],"costingMethod"))){
            // Existence is sufficient. Keep historical movements and purchase lines out of the JS validation image.
            const string historySql="SELECT EXISTS(SELECT 1 FROM school_records WHERE school_id=@school AND ((collection_path=@moves AND payload->>'status'='posted') OR (collection_path=@custody AND jsonb_typeof(payload->'costSnapshot670')='object') OR (collection_path=@purchases AND payload @? '$.lines[*].bookId ? (@ != null)')))";
            await using var history=Command(db,tx,historySql,("school",actor.SchoolId),("moves",SchoolDocumentStore.Key(["inventoryMovements292"])),("custody",SchoolDocumentStore.Key(["supplyMovements"])),("purchases",SchoolDocumentStore.Key(["bookPurchases"])));
            if(await history.ExecuteScalarAsync(ct) is true)throw new ApiProblemException(409,"BUSINESS_RULE_REJECTED","تثبتت طريقة التكلفة بوجود حركات مخزنية سابقة.");
        }
        if(inventorySettings463||InventorySettingsRead506(changes))names.UnionWith(InventorySettingsRoots463);
        if(PhonePoliciesRead506(changes))names.Add("phonePolicies250");
        var inventoryBookReceipt495=InventoryBookReceiptOperation495(changes);
        var inventoryStockReceipt708=InventoryStockReceiptShape708.Matches(changes);
        var inventorySale694=InventorySaleShape694.Matches(changes);
        var procurement583=ProcurementShape583.Matches(changes);
        if(changes.OfType<JsonObject>().Any(c=>c["path"]?[0]?.ToString()=="bookPurchases"&&c["after"] is JsonObject purchase&&purchase["uniformProduction708"] is JsonObject))names.UnionWith(new[]{"supplyMovements","inventoryMovements292","schoolSupplies","schoolWarehouses","suppliers","years"});
        if(changes.OfType<JsonObject>().Any(c=>c["path"]?[0]?.ToString()=="invoices"&&c["after"] is JsonObject invoice&&invoice["items"] is JsonArray lines&&lines.OfType<JsonObject>().Any(l=>l["catalogUniform710"]?.ToString()=="true")))names.UnionWith(new[]{"schoolSupplies","schoolWarehouses","classes"});
        if(inventorySale694)names.UnionWith(new[]{"supplyMovements","inventoryMovements292","inventoryReservations292","schoolSupplies","schoolWarehouses","warehousePermissions292","inventoryPolicies292","stockTransfers","inventoryCounts292"});
        if(inventorySale694&&changes.OfType<JsonObject>().Any(c=>c["path"]?[0]?.ToString()=="invoices"&&c["after"]?["accountingVersion737"]?.ToString()=="737"))
            names.UnionWith(new[]{"schoolBooks","bookPurchases","purchaseReturns","bookDistributions","inventoryOpeningBalances","inventoryCarryForwards"});
        if(inventoryBookReceipt495)names.UnionWith(InventoryBookReceiptShape495.Roots);
        if(inventoryStockReceipt708){names.UnionWith(InventoryStockReceiptShape708.Roots);names.UnionWith(new[]{"supplyMovements","journalEntries","journalLines","financialYears","schoolSupplies","schoolWarehouses","warehousePermissions292","inventoryPolicies292","inventoryCounts292","invoices","students","enrollments","classes","gradeLevels292","stockTransfers","years","yearClosings","operationLedger","notifications","roleTemplates","roleTemplates250"});}
        if(procurement583){names.UnionWith(ProcurementShape583.Roots);names.UnionWith(new[]{"journalEntries","journalLines","financialYears","studentItemDeliveries292","staff","schoolBooks","schoolSupplies","schoolWarehouses","warehousePermissions292","suppliers","inventoryPolicies292","inventoryCounts292","inventoryReservations292","bookPurchases","purchaseReturns","bookDistributions","invoices","studentInvoiceReturns","stockTransfers","stockAdjustments","inventoryOpeningBalances","inventoryCarryForwards","branches","branches250","years","yearClosings","operationLedger","roleTemplates","roleTemplates250"});}
        var notificationClearAnnouncements461=NotificationClearAnnouncementGroup461(changes);
        var yearGraph349=mutationNames734.Overlaps(new[]{"yearClosings","yearReopenings"}) || mutationNames734.Contains("years")&&mutationNames734.Overlaps(new[]{"yearSnapshots","yearTransitions"});
        foreach(var change in changes.OfType<JsonObject>()) {
            var path=change["path"]!.AsArray();var root=path[0]?.ToString()??"";var extension=path.Count>1?path[1]?.ToString()??"":"";
            if(!yearGraph349&&!EmptyInitialization(change)&&(root is "yearSnapshots" or "yearTransitions" or "classFees"))
                throw new ApiProblemException(409,"YEAR_CREATION_GUARD_REQUIRED","أرشيف السنة وانتقالاتها ونسخ الرسوم يحتاجان معاملة إنشاء السنة المتحققة كاملة؛ لم يُعدّل التاريخ.");
            if(root=="gradeChangeLog"&&!EmptyInitialization(change))
                throw new ApiProblemException(409,"GRADE_CHANGE_LOG_GUARD_REQUIRED","سجل تغيير الدرجة غير الفارغ يحتاج حارس تغيير درجته؛ بقي محفوظًا ولم يُعتمد كتدقيق.");
            if(!EmptyInitialization(change)&&!FirstRunMetadata504(change)&&!FirstRunRootVersion504(change)&&!LegacyFeeSeedRemovalShape504(change)&&(!SupportedNativeRoots.Contains(root)&&root!="gradeLevels292"&&root!="academicStages292"&&!(inventorySettings463&&InventorySettingsRoots463.Contains(root))&&!(inventorySale694&&root=="inventoryReservations292")&&!(inventoryBookReceipt495&&InventoryBookReceiptShape495.Roots.Contains(root))&&!(inventoryStockReceipt708&&InventoryStockReceiptShape708.Roots.Contains(root))&&!(procurement583&&ProcurementShape583.Roots.Contains(root))&&!(yearGraph349&&YearInitializationRoots349.Contains(root))&&!(notificationClearAnnouncements461&&root=="announcements")||root=="v12"&&!SupportedNativeExtensions.Contains(extension)))
                throw new ApiProblemException(409,"DOMAIN_GUARD_NOT_PORTED","حارس هذا النوع من السجلات لم يكتمل بعد؛ العملية المحلية محفوظة: "+root+"."+extension);
            if(root is "payments" or "expenses" or "salaryTransactions" && change["after"] is JsonObject mirror && Text(mirror,"voucherId").Length==0)
                throw new ApiProblemException(409,"DOMAIN_GUARD_NOT_PORTED","الحركة المالية المنفصلة تحتاج حارس مصدرها؛ المرايا المتحققة ترتبط بالسند الأصلي.");
        }
        // A physical branch deletion must see EVERY stored school reference,
        // not the usual projected validation scope. Refuse an oversized
        // full-image check rather than approve from incomplete witnesses.
        var branchDelete580=changes.OfType<JsonObject>().Any(c=>
            c["path"] is JsonArray p && p.Count>=2 && p[0]?.ToString()=="v12" &&
            (p[1]?.ToString()=="branches250" && (p.Count==2 || c["afterExists"]?.ToString()=="false") ||
             p[1]?.ToString()=="operationLedger" && c["after"] is JsonObject proof && Text(proof,"kind")=="branchDeletion580"));
        if(branchDelete580)
        {
            RequireAdmin(actor);
            try{await store.EnsureExportBudgetAsync(16L*1024*1024,ct);}
            catch(ApiProblemException e) when(e.Code=="PAGED_BOOTSTRAP_REQUIRED")
            {throw new ApiProblemException(413,"BRANCH_DELETE_REVIEW_LIMIT580","المدرسة أكبر من حد فحص حذف الفرع الكامل. لم يُحذف الفرع؛ أوقفه بدلاً من حذفه.");}
            return await store.ReadAsync(null,ct);
        }
        // Physical year deletion requires the complete stored reference graph,
        // including tombstones; the shared business rules verify the pair.
        var yearDelete674=changes.OfType<JsonObject>().Any(c=>
            !EmptyInitialization(c) && c["path"] is JsonArray p && p.Count>0 &&
            (p[0]?.ToString()=="deletedYears" ||
             p[0]?.ToString()=="years" && (p.Count==1 || p.Count==2 && c["afterExists"]?.ToString()=="false")));
        if(yearDelete674)
        {
            RequireAdmin(actor);
            try{await store.EnsureExportBudgetAsync(16L*1024*1024,ct);}
            catch(ApiProblemException e) when(e.Code=="PAGED_BOOTSTRAP_REQUIRED")
            {throw new ApiProblemException(413,"YEAR_DELETE_REVIEW_LIMIT674","تعذر فحص ارتباطات السنة كاملة ضمن ميزانية التحقق؛ لم تُحذف السنة.");}
            return await store.ReadAsync(null,ct);
        }
        var legacyFeeSeed504 = names.Contains("feeCategories");
        // The fee-seed exception requires full financial witnesses. Never
        // route it through a compact historical/year/attachment projection.
        if(legacyFeeSeed504 && (historical452 is not null || StudentAttachmentOperation454(changes) ||
            changes.OfType<JsonObject>().Any(c=>!EmptyInitialization(c) &&
                (c["path"]?[0]?.ToString() is "years" or "financialYears" or "classes" or "gradeLevels292" or "academicStages292" or "yearSnapshots" or "yearTransitions" ||
                 c["path"]?[0]?.ToString()=="v12" && c["path"]?[1]?.ToString() is "yearClosings" or "yearReopenings"))))
            throw new ApiProblemException(409,"LEGACY_FEE_SEED_CLEANUP_ONLY","تهيئة رسوم التجربة لا تختلط بتعديل السنوات أو السجلات التاريخية.");
        if(historical452 is not null)return await ReadHistoricalScope452Async(db,tx,actor,store,changes,historical452,ct);
        if(StudentAttachmentOperation454(changes))return await ReadStudentAttachmentScope454Async(db,tx,actor,store,changes,ct);
        static bool ArchivedDefinition431(JsonObject row) => row["active"]?.ToString()=="false" || row["archived"]?.ToString()=="true" || Text(row,"archivedAt").Length>0 || Text(row,"deletedAt").Length>0;
        var definitionGraph349=changes.OfType<JsonObject>().Any(c =>
            (c["path"]?[0]?.ToString() is "classes" or "gradeLevels292") &&
            ((c["path"]!.AsArray().LastOrDefault()?.ToString() is "archivedAt" or "deletedAt" or "active" or "archived") || c["after"] is JsonObject definition && ArchivedDefinition431(definition)) ||
            c["path"]?[0]?.ToString()=="v12" && c["path"]?[1]?.ToString()=="academicStructureAudit292" && c["after"] is JsonObject audit && (Text(audit,"entity") is "classes" or "gradeLevels292") &&
            (Text(audit,"action") is "archive" or "delete" || audit["after"] is JsonObject auditedDefinition && ArchivedDefinition431(auditedDefinition)));
        if(YearCreationGraph389(changes))
            return await store.ReadYearCreationScope389Async(changes,ct,academicIndex431:true,mediaProjection453:true);
        if(definitionGraph349&&DefinitionOnly452(changes))
            return await store.ReadYearCreationScope389Async(changes,ct,omitAcademicBodies452:true);
        if(yearGraph349||definitionGraph349||mutationNames734.Overlaps(new[]{"yearClosings","yearReopenings","yearClosingReports","inventoryCarryForwards","openingBalances"})||mutationNames734.Contains("closedYearIds")) {
            // Internal, bounded transaction image for the trusted full-graph
            // replay. It is never returned as a scoped account's download.
            // Lifecycle verification is an internal guarded read, not a full
            // account download. Historical audit bodies are immutable and cannot
            // impose the bootstrap export limit on a new financial close/reopen.
            return await store.ReadYearLifecycleScope391Async(changes,ct,academicIndex431:yearGraph349,mediaProjection453:yearGraph349);
        }
        // Read-only witnesses must not select the special year-lifecycle
        // route above. Add them only after the original operation chooses
        // its route; the final witness reload prevents later row projections
        // from weakening the first-run proof.
        if(firstRunSeedScope504)names.UnionWith(FirstRunSeedWitnesses504);
        if(legacyFeeSeed504)names.UnionWith(LegacyFeeSeedWitnesses504);
        // Read-only year-lock witnesses must not select the year-lifecycle replay.
        if(activityScope475)names.UnionWith(new[]{"radioPrograms","radioSegments","morningAssembly","staff","guardianLinks","yearClosings"});
        if(studentAttendance491)names.UnionWith(new[]{"attendance","attendancePeriods","attendanceLocks","attendancePeriodLocks","timetable","staff","guardianLinks","yearClosings","branches","branches250","gradeConfig","gradePolicyScopes326","assessmentPolicyScopes326"});
        // Period close/reopen must see every pending operational source. Loading
        // only invoices would incorrectly approve a close over an unfinished trip.
        var periodScope401=changes.OfType<JsonObject>().Any(c=>c["path"] is JsonArray p && p.Count>=2 && p[0]?.ToString()=="v12" && p[1]?.ToString()=="ledger250" && (p.Count==2 || p[2]?.ToString()=="periods"));
        if(periodScope401)names.UnionWith(new[]{"schoolAssets","bookDistributions","inventoryCounts","purchaseRequests292","purchaseOrders292","goodsReceipts292","inventoryReservations292","inventoryCounts292","inventoryRequests292","studentItemDeliveries292","transportRequests292","transportWaitlist292","transportTrips292","vehicleMaintenance292","vehicleIncidents292","onlinePaymentRequests","registrationRequests"});
        var gradePolicyScope=names.Contains("years")||names.Contains("gradeConfig");
        var gradeScope=gradePolicyScope||names.Overlaps(new[] { "grades","monthlyAssessments","gradeSubmissions","gradeReopenGrants","termStates" });
        var staffTransportScope509=names.Contains("salaryDeductions")||changes.OfType<JsonObject>().Any(c=>c["after"] is JsonObject r&&(Text(r,"passengerKind")=="staff"&&c["path"]?[0]?.ToString() is "transportRequests292" or "transportAssignments"||Text(r,"action") is "requestStaffTransport509" or "approveStaffTransport509" or "cancelStaffTransport509"));
        var transportScope=names.Overlaps(TransportCollections);
        if(names.Contains("accountAudit292"))names.Add("users");
        if(names.Contains("auditLog"))names.UnionWith(new[]{"users","accountAudit292"});
        if(names.Contains("users"))names.UnionWith(new[]{"staff","suppliers"});
        var academicScope=names.Overlaps(new[]{"staffYears","classCurricula","classSubjects","timetable","staff","classes","subjects"});
        var metadataScope=names.Overlaps(new[]{"schoolProfile","schoolCalendar","academicStructureAudit292","terms"});
        var transferDocuments = names.Contains("studentDocuments");
        // Full lookup definitions, their referential witnesses and schedule
        // settings must be in the SQL-derived image, not supplied by a client.
        if(names.Contains("qualifications"))names.UnionWith(new[]{"qualifications","staff","teachers","employees"});
        if(names.Overlaps(new[]{"schoolStages","sections"}))names.UnionWith(new[]{"schoolStages","sections","classes"});
        if(names.Overlaps(LegacyScheduleRoots504))names.UnionWith(new[]{"bellSchedule","lessonTimes","periodTimes","lessonPeriods","schoolCalendar"});
        if(names.Overlaps(new[]{"schoolRooms","schoolFloors"})||academicScope||names.Contains("academicStructureAudit292"))names.UnionWith(new[]{"schoolRooms","schoolFloors"});
        // Initial license-usage metadata must see any already stored signed
        // grant and operation counter. A scope that omits them cannot prove
        // that this is a fresh epoch, even when the requested delta is zero.
        if(names.Contains("schoolLicenseUsage"))names.UnionWith(new[]{"schoolLicense","schoolLicenseUsage","operationCount"});
        names.UnionWith(new[] { "users","years","financialYears","classes","subjects","classSubjects","guardians","studentGuardians292","roleTemplates250" });
        var managementRegistration392=names.Contains("registrationRequests");
        if(managementRegistration392 && changes.OfType<JsonObject>().Any(c=>c["after"] is JsonObject registrarRequest718 && Text(registrarRequest718,"source")=="registrar718"))
            names.UnionWith(new[]{"students","enrollments","invoices","journalEntries","journalLines","accounts","ledger250","installmentPlans","financialYears","operationLedger","notifications","gradeSubmissions","gradePublicationEvents","monthlyAssessments","grades","termStates","annualResults","academicStages292","buses","routes","financialAccounts"});
        if(managementRegistration392)names.UnionWith(new[]{"yearTransitions","gradeLevels292","registrationPeriods","registrationRequests","studentStatusHistory","yearClosings","feePlans","feeRangePlans","feePolicies250","schoolBooks","bookPriceRules","classCurricula","branches","branches250","transportAssignments","guardianLinks"});
        if(names.Overlaps(new[]{"appointments","meetings","evaluations","leaves"}))names.UnionWith(new[]{"staff","leaveRequests","leaves","yearClosings"});
        if(names.Contains("registrationPeriods"))names.UnionWith(new[]{"registrationPeriods","branches","branches250","registrationRequests","enrollments"});
        if(names.Overlaps(new[]{"countries","governorates","directorates","uzlas","localities534"})||changes.OfType<JsonObject>().Any(c=>c["after"] is JsonObject e&&Text(e,"kind")=="geography534"))
            names.UnionWith(new[]{"countries","governorates","directorates","uzlas","localities534","students","staff","teachers","employees","guardians","branches","branches250"});
        if(names.Overlaps(new[]{"dataChangeRequests","leaveRequests","portalFeedback","attendance","schoolActivities","studentBehaviors","countries","governorates","directorates","uzlas"}))
            names.UnionWith(new[]{"dataChangeRequests","leaveRequests","portalFeedback","staff","teachers","earlyLeave","leaves","countries","governorates","directorates","uzlas","schoolActivities","studentBehaviors"});
        var staffAudit532=changes.OfType<JsonObject>().Any(c=>c["path"] is JsonArray p&&p.Count>1&&p[0]?.ToString()=="v12"&&p[1]?.ToString()=="operationLedger"&&new[]{c["before"],c["after"]}.OfType<JsonObject>().Any(a=>new[]{"saveStaffAttendanceDay","postStaffAttendanceDay","resetStaffAttendanceDay","unpostStaffAttendance","importStaffDevice406"}.Contains(Text(a,"action"))));
        var staffScope406=staffAudit532||names.Overlaps(new[]{"staffAttendance","staffAttendanceDays","staffDeductions","leaveRequests","staffTimeDevices406","staffAttendancePolicy"})||changes.OfType<JsonObject>().Any(c=>c["path"] is JsonArray p&&p.Count==1&&p[0]?.ToString()=="settings");
        if(staffScope406)
            names.UnionWith(new[]{"staff","staffYears","staffAttendance","staffAttendanceDays","staffDeductions","leaveRequests","leaves","yearClosings","operationLedger"});
        if(names.Contains("onlinePaymentRequests"))names.UnionWith(new[]{"onlinePaymentRequests","registrationRequests","registrationPeriods","invoices","payments","openingBalances","studentCreditApplications326","financialAccounts","financialVouchers","salaryTransactions","expenses","currencies","accounts","journalEntries","journalLines","ledger250"});
        if(gradeScope)names.UnionWith(new[]{"staff","teacherClassAssignments","guardianLinks","terms"});
        if(names.Overlaps(new[]{"bookDistributions","appointments","meetings","notifications","announcements"}))names.Add("guardianLinks");
        if(gradePolicyScope||names.Overlaps(new[]{"gradeLevels292","academicStages292"}))names.UnionWith(new[]{"academicStages292","gradeLevels292"});
        if(metadataScope)names.UnionWith(new[]{"terms","staff","teachers","employees","timetable","staffYears","classCurricula","yearClosings"});
        if(metadataScope||names.Overlaps(new[]{"students","enrollments","classes"}))
            names.UnionWith(new[]{"academicStages292","gradeLevels292","branches","branches250","yearClosings"});
        // The assignment, membership, curriculum and timetable form one graph.
        // Scalar edits/deletions need the existing neighbours, not only new rows.
        if(academicScope)
            names.UnionWith(new[]{"staff","staffYears","classCurricula","classSubjects","timetable"});
        if(names.Contains("examSeats"))names.UnionWith(new[]{"students","enrollments","classes","years","yearClosings","roleTemplates","roleTemplates250","branches","branches250"});
        if(names.Contains("examSchedules"))names.UnionWith(new[]{"staff","classSubjects","classCurricula","schoolRooms","schoolFloors","yearClosings","termStates"});
        if(transportScope){names.UnionWith(TransportCollections);names.UnionWith(new[]{"staff","yearClosings"});}
        if(staffTransportScope509)names.UnionWith(new[]{"staff","teachers","staffYears","financialVouchers","salaryTransactions","salaryPayments","staffPayments","employeePayments","teacherPayments","payroll","payrolls","salaryDeductions","staffDeductions","payrollDeductions","employeeDeductions","expenses","staffAttendance","ledger250","yearClosings"});
        if(names.Overlaps(new[]{"teachers","staff"}))names.UnionWith(new[]{"staff","teachers"});
        if(names.Overlaps(new[]{"accounts","ledger250","accountConsolidationLog","financialAccounts"}))names.UnionWith(new[]{"accounts","ledger250","accountConsolidationLog","financialAccounts","journalEntries","journalLines"});
        if(names.Overlaps(new[]{"branches","branches250"}))names.UnionWith(new[]{"staff","staffYears","teachers","employees"});
        if(names.Contains("floorAssignments"))names.UnionWith(new[]{"staff","yearClosings","branches","branches250","schoolFloors","schoolRooms"});
        if(names.Contains("financialAccounts"))names.UnionWith(new[]{"branches","branches250"});
        // Recurring535 derives approval policy inside its private transaction.
        // Read its saved policy and nested paymentMethods even when this exact
        // cancellation has no approval-row delta. Otherwise replay initializes
        // a missing read-only array and loses the exact compound proof.
        if(changes.OfType<JsonObject>().Any(c=>c["after"] is JsonObject a&&Text(a,"kind")=="recurringExpenses534"&&Text(a["command"],"action")=="approveHire695"))
            names.UnionWith(new[]{"buses","routes","staff","transportAssignments","transportHistory292","financialVouchers"});
        if(changes.OfType<JsonObject>().Any(c=>c["after"] is JsonObject v&&Text(v,"expenseKind")=="driverMonthly"))names.Add("recurringDues534");
        var recurringPolicy535=changes.OfType<JsonObject>().Any(c=>
            c["beforeExists"]?.ToString()=="false" && c["after"] is JsonObject audit &&
            Text(audit,"kind")=="recurringExpenses534" && audit["command"] is JsonObject command &&
            command["effectsVersion535"]?.ToString()=="1" &&
            Text(command,"action") is "approveHire695" or "pay" or "recognize" or "allocateAdvance" or "cancelPayment");
        var financialManagementScope445=recurringPolicy535||names.Overlaps(new[]{"financialPolicies292","financialCostCenters292","financialApprovals292","cashSessions292","bankReconciliations292","financialTransfers292","financialAttachments292","financeManagement292"})
            ||changes.OfType<JsonObject>().Any(c=>c["path"] is JsonArray{Count:>1} p&&p[0]?.ToString()=="settings"&&p[1]?.ToString()=="financeManagement292")
            ||changes.OfType<JsonObject>().Any(c=>c["path"] is JsonArray{Count:1} p&&p[0]?.ToString()=="settings"&&(c["before"]?["financeManagement292"] is JsonObject||c["after"]?["financeManagement292"] is JsonObject));
        if(financialManagementScope445)names.UnionWith(new[]{"financialPolicies292","financialCostCenters292","financialApprovals292","cashSessions292","bankReconciliations292","financialTransfers292","financialAttachments292"});
        var financialScope=names.Overlaps(new[]{"purchaseReturns","studentInvoiceReturns","studentCreditApplications326","stockTransfers","invoices","financialVouchers","payments","expenses","salaryTransactions","bookPurchases","schoolBooks","schoolWarehouses","feePlans","feeRangePlans","feePolicies250","feeSettingsAudit292","installmentPlans","journalEntries","journalLines","ledger250","currencies"})||financialManagementScope445
            || (names.Contains("suppliers") && !SelfDisplayNameOnly739(changes,actor));
        // Existing transport cost centers are SQL-owned witnesses of a new linked
        // expense even when the center itself is absent from this exact delta.
        if(transportScope&&financialScope)names.Add("financialCostCenters292");
        if(financialScope)
            names.UnionWith(new[]{"invoices","financialVouchers","payments","expenses","salaryTransactions","bookPurchases","suppliers","schoolBooks","schoolWarehouses","financialAccounts","currencies","feePlans","feeRangePlans","feePolicies250","feeSettingsAudit292","installmentPlans","accounts","ledger250","classCurricula","staff","teachers","termStates","stockTransfers","stockAdjustments","bookPriceRules","purchaseReturns","studentInvoiceReturns","openingBalances","studentCreditApplications326","staffAttendance","salaryPayments","salaryDeductions","yearClosings","branches","branches250"});
        if(names.Overlaps(new[]{"recurringObligations534","recurringDues534","recurringPayments534","recurringAllocations534"})||changes.OfType<JsonObject>().Any(c=>c["after"] is JsonObject e&&Text(e,"kind")=="recurringExpenses534"))
            names.UnionWith(new[]{"recurringObligations534","recurringDues534","recurringPayments534","recurringAllocations534","financialVouchers","payments","expenses","salaryTransactions","financialAccounts","currencies","suppliers","financialCostCenters292","costCenters","accounts","journalEntries","journalLines","ledger250","periods","branches","branches250"});
        if(names.Contains("schoolAssets"))names.UnionWith(new[]{"schoolAssets","staff","currencies","accounts","journalEntries","journalLines"});
        if(financialScope)names.UnionWith(new[]{"schoolSupplies","gradeLevels292","terms"});
        if(financialScope)names.UnionWith(new[]{"journalEntries","journalLines","periods","partners","analytics","contributions","distributions","adminSupplies"});
        if(names.Overlaps(new[]{"purchaseReturns","studentInvoiceReturns","stockTransfers"}))names.UnionWith(new[]{"bookDistributions","inventoryCounts292","warehousePermissions292","inventoryReservations292","inventoryMovements292","goodsReceipts292","inventoryOpeningBalances"});
        if(names.Contains("bookPriceRules"))names.UnionWith(new[]{"schoolBooks","classes","subjects","years","yearClosings","branches","branches250"});
        if(names.Contains("bookDistributions"))names.UnionWith(new[]{"bookDistributions","classCurricula","schoolBooks","schoolWarehouses","bookPurchases","purchaseReturns","invoices","studentInvoiceReturns","stockTransfers","stockAdjustments","inventoryCounts292","warehousePermissions292","inventoryReservations292","inventoryMovements292","goodsReceipts292","inventoryCarryForwards","inventoryOpeningBalances","branches","branches250","currencies","yearClosings"});
        // Catalog replay needs barcode and warehouse-right witnesses. These are
        // read-only definitions, not a request to load every financial document.
        // Include the authoritative school supplier witness for a uniform assignment; no broader financial replay.
        if((inventorySettings463||InventorySettingsRead506(changes))&&names.Contains("schoolSupplies"))names.UnionWith(new[]{"schoolBooks","schoolWarehouses","warehousePermissions292","suppliers"});
        if(changes.OfType<JsonObject>().Any(c=>c["after"] is JsonObject audit&&Text(audit,"table")=="schoolSupplies"&&audit["after"] is JsonObject value&&Text(value,"id").StartsWith("UNIFORM555-",StringComparison.Ordinal)&&Text(value,"active")=="false"))
            names.UnionWith(new[]{"feePlans","feeRangePlans","inventoryRequests292"});
        var largeNames=new HashSet<string>(new[]{"students","enrollments","grades","monthlyAssessments","attendance","termStates","gradeSubmissions","gradeReopenGrants","unlockRequests","notifications","operationLedger"},StringComparer.Ordinal);
        if(transferDocuments)largeNames.UnionWith(new[]{"studentDocuments","academicHistory","certificates"});
        if(managementRegistration392)largeNames.Add("academicHistory");
        if(staffScope406&&!financialScope)largeNames.UnionWith(new[]{"staffAttendance","staffAttendanceDays","staffDeductions"});
        if(studentAttendance491)largeNames.UnionWith(new[]{"attendancePeriods","attendanceLocks","attendancePeriodLocks","timetable"});
        // A legacy audit-only bank save still needs the existing definition to
        // prove it changed nothing. It does not need all school invoices/journals.
        if(changes.OfType<JsonObject>().Any(c=>c["path"]?[0]?.ToString()=="v12"&&c["path"]?[1]?.ToString()=="operationLedger"&&c["after"] is JsonObject audit&&Text(audit,"kind")=="bankSettings"))
            names.UnionWith(new[]{"financialAccounts","branches","branches250"});
        var gradeOnly371=changes.Count>0&&changes.OfType<JsonObject>().Count()==changes.Count
            &&changes.OfType<JsonObject>().Any(c=>c["path"] is JsonArray p&&p.Count>0&&(p[0]?.ToString() is "grades" or "monthlyAssessments"||p.Count>1&&p[0]?.ToString()=="v12"&&p[1]?.ToString()=="gradeSubmissions"))
            &&changes.OfType<JsonObject>().All(c=>c["path"] is JsonArray p&&p.Count>0&&(p[0]?.ToString() is "grades" or "monthlyAssessments" or "termStates"||p.Count>1&&p[0]?.ToString()=="v12"&&p[1]?.ToString() is "gradeSubmissions" or "gradeReopenGrants" or "unlockRequests" or "operationLedger" or "notifications"));
        // New fee-only invoices do not need every other student's historical
        // payments, journals and invoices. Keep all changed rows under the
        // original school transaction, and fetch same-pupil/global-number peers.
        var feeOnly404=FeeInvoiceCreate404(changes,out var feeStudents404,out var feeInvoiceIds404,out var feeNumbers404);
        // No paid receipt, book, transport or historical finance edit qualifies.
        // A strict no-backorder school retains its complete stock validation.
        var feeRegistrationScope431=!feeOnly404&&Yes(store.IdentityMetadata424()["settings"],"offlineSalesBackorder")&&FeeRegistration431(changes,out feeStudents404,out feeInvoiceIds404,out feeNumbers404);
        if(feeRegistrationScope431)feeOnly404=true;
        var omitFeeHistory404=new HashSet<string>(new[]{"invoices","financialVouchers","payments","expenses",
            "salaryTransactions","bookPurchases","purchaseReturns","studentInvoiceReturns","stockTransfers",
            "stockAdjustments","staffAttendance","salaryPayments","salaryDeductions","journalEntries",
            "journalLines","feeSettingsAudit292","installmentPlans"},StringComparer.Ordinal);
        var registrationAccounts431=RegistrationAccountRead431(changes);
        var requestAdds700=changes.OfType<JsonObject>().Where(c=>c["path"]?[0]?.ToString()=="v12" && c["path"]?[1]?.ToString()=="registrationRequests" && !RegistrationEmptyInitializer445(c)).ToArray();
        var newManagementRequests700=registrationAccounts431 && requestAdds700.Length>0 && requestAdds700.All(c=>
            c["path"] is JsonArray {Count:3} p && p[2] is JsonObject id && c["beforeExists"]?.GetValue<bool>()==false &&
            c["afterExists"]?.GetValue<bool>()==true && c["after"] is JsonObject r && Text(r,"id")==Text(id,"id") &&
            Text(r,"studentId").Length>0 && Text(r,"yearId").Length>0 && Text(r,"source")=="management" && Text(r,"status")=="approved" && Text(r,"paidAmount")=="0");
        var staffAccounts445=await StaffAccountRead445Async(db,tx,actor,changes,ct);
        var administrativeAccounts445=NativeAdministrativeActorRead445(changes);
        // Pure financial paths cannot alter accounts. Read exactly the account
        // view already proven by FinancialAccounts423, retaining the complete
        // actor and every other identity/template field in this transaction.
        var financialAccounts431=FinancialAccountRead431(changes)||InventoryAccountRead432(changes);
        // A transfer cannot write money or its journals. Stock still reads every
        // purchase, return, invoice, reservation and physical movement; period
        // locks and the full actor remain part of the guarded transaction.
        var transferOnly432=StockTransferOnly432(changes);
        var transferUnused432=new HashSet<string>(new[]{"financialVouchers","payments","expenses","salaryTransactions","salaryPayments","salaryDeductions","staffAttendance","openingBalances","journalEntries","journalLines","installmentPlans","feeSettingsAudit292"},StringComparer.Ordinal);
        var receiptScope445=await ReadOrdinaryReceiptScope445Async(db,tx,actor,store,changes,ct);
        var cashScope445=receiptScope445 is null?await ReadCashSessionScope445Async(db,tx,actor,store,changes,ct):null;
        var data=await store.ReadAsync(path=>(names.Contains(path[^1])||financialManagementScope445&&path.SequenceEqual(new[]{"settings","financeManagement292","paymentMethods"}))&&!largeNames.Contains(path[^1])&&(!(gradeOnly371||registrationAccounts431||financialAccounts431||staffAccounts445||administrativeAccounts445)||path[^1]!="users")&&(!feeOnly404||!omitFeeHistory404.Contains(path[^1]))&&(!(feeRegistrationScope431||newManagementRequests700)||path[^1]!="registrationRequests")&&(!transferOnly432||!transferUnused432.Contains(path[^1]))&&(receiptScope445 is null||!ReceiptOmitted445.Contains(path[^1]))&&(cashScope445 is null||!CashProjectedRoots445.Contains(path[^1])),ct);
        // A grade-record write cannot publish a workflow or address a family.
        // Keep every staff-linked account (including inactive/duplicate rows)
        // and the full actor; all decisions, grants and notifications retain
        // the existing complete account scope for authorization/recipients.
        var gradeRecordsOnly407=changes.Count>0&&changes.OfType<JsonObject>().Count()==changes.Count
            &&changes.OfType<JsonObject>().All(c=>c["path"] is JsonArray { Count: > 1 } p
                &&(p[0]?.ToString() is "grades" or "monthlyAssessments")&&p[1] is JsonObject);
        if(gradeOnly371)data["users"]=await ReadGradeActors371Async(db,tx,actor,ct,includeFamilies407:!gradeRecordsOnly407);
        if(registrationAccounts431||financialAccounts431||staffAccounts445||administrativeAccounts445)data["users"]=await ReadRegistrationAccounts431Async(db,tx,actor,ct);
        data["v12"]??=new JsonObject();
        if(feeRegistrationScope431||newManagementRequests700) {
            // New requests cannot edit archived approvals. Keep exact ID
            // collision witnesses and every current pending seat reservation;
            // old approved request bodies add no admission dependency.
            var requests431=changes.OfType<JsonObject>().Where(c=>c["path"]?[0]?.ToString()=="v12"&&c["path"]?[1]?.ToString()=="registrationRequests"&&!RegistrationEmptyInitializer445(c)).ToArray();
            var ids431=requests431.Select(c=>Text(c["path"]?[2],"id")).Distinct(StringComparer.Ordinal).ToArray();
            var years431=requests431.Select(c=>Text(c["after"],"yearId")).Append(Text(data["settings"],"academicYearId")).Where(y=>y.Length>0).Distinct(StringComparer.Ordinal).ToArray();
            data["v12"]!["registrationRequests"]=await ReadRowsAsync(db,tx,actor.SchoolId,"[\"v12\",\"registrationRequests\"]","entity_id=ANY(@ids) OR student_id=ANY(@pupils) OR payload->>'status'='pending' AND (year_id=ANY(@years) OR year_id='')",ct,("ids",ids431),("pupils",requests431.Select(c=>Text(c["after"],"studentId")).Distinct().ToArray()),("years",years431));
        }
        if(feeOnly404)await LoadFeeInvoiceHistory404(db,tx,actor,data,feeStudents404,feeInvoiceIds404,feeNumbers404,ct);
        if(receiptScope445 is not null)ApplyOrdinaryReceiptScope445(data,receiptScope445);
        if(cashScope445 is not null)ApplyCashSessionScope445(data,cashScope445);
        // Referential checks need all permanent IDs, not every student's photos.
        // Registration's fee replay counts siblings, including historical parentId
        // links and cancellation flags absent from the permanent identity index.
        // Read only these authoritative fields for this validation; no migration,
        // photos/contact payloads, persisted projection change or client witness.
        var studentProjection505=managementRegistration392 ? """
            SELECT (i.projection || jsonb_strip_nulls(jsonb_build_object(
                'parentId',r.payload->'parentId','cancelled',r.payload->'cancelled','cancelledAt',r.payload->'cancelledAt')))::text
            FROM native_student_index i LEFT JOIN school_records r
                ON r.school_id=i.school_id AND r.collection_path='["students"]' AND r.entity_id=i.student_id
            WHERE i.school_id=@school ORDER BY i.student_id
            """ : "SELECT projection::text FROM native_student_index WHERE school_id=@school ORDER BY student_id";
        await using(var cmd=Command(db,tx,studentProjection505,("school",actor.SchoolId))) {
            var students=new JsonArray();long bytes=0;await using var reader=await cmd.ExecuteReaderAsync(ct);while(await reader.ReadAsync(ct)){var text=reader.GetString(0);bytes+=System.Text.Encoding.UTF8.GetByteCount(text);if(bytes>16*1024*1024)throw new ApiProblemException(413,"STUDENT_INDEX_TOO_LARGE","فهرس معرفات الطلاب يحتاج تحققًا مجزأً لهذا الحجم.");students.Add(JsonNode.Parse(text));}data["students"]=students;
        }
        var touched=new Dictionary<string,HashSet<string>>(StringComparer.Ordinal);var related=new List<JsonObject>();
        foreach(var change in changes.OfType<JsonObject>()) {
            var p=change["path"]!.AsArray();var index=p.ToList().FindIndex(n=>n is JsonObject o&&o.ContainsKey("id"));
            if(index>0){var key=SchoolDocumentStore.Key(p.Take(index).Select(n=>n!.ToString()));if(!touched.TryGetValue(key,out var ids))touched[key]=ids=new(StringComparer.Ordinal);ids.Add(Text(p[index],"id"));}
            if(change["after"] is JsonObject a)related.Add(a);if(change["before"] is JsonObject b)related.Add(b);
            if(p.Count==1&&p[0]?.ToString()=="bookDistributions") {
                // Whole-book collections need the same pupil/class/year witnesses
                // as keyed rows, including the unchanged historical before rows.
                if(change["after"] is JsonArray afterBooks443)related.AddRange(afterBooks443.OfType<JsonObject>());
                if(change["before"] is JsonArray beforeBooks443)related.AddRange(beforeBooks443.OfType<JsonObject>());
            }
        }
        if(financialManagementScope445)
            await AddMutationAuditWitnesses470Async(db,tx,actor,data,changes,touched,ct);
        // One persisted audit is enough to prove an unchanged registration
        // counter echo. Its identity comes from the stored period, never from
        // a client-supplied audit body; keep the historical ledger read bounded.
        if(changes.Count==1&&changes[0] is JsonObject echo398&&echo398["path"] is JsonArray ep398&&ep398.Count==4
            &&ep398[0]?.ToString()=="v12"&&ep398[1]?.ToString()=="registrationPeriods"&&ep398[3]?.ToString()=="operationRevision")
        {
            var period=NestedRows(data,"registrationPeriods").SingleOrDefault(r=>Text(r,"id")==Text(ep398[2],"id"));
            if(period is not null&&Text(period,"deviceOperationId").Length>0)
            {
                const string ledgerKey="[\"v12\",\"operationLedger\"]";
                if(!touched.TryGetValue(ledgerKey,out var witnesses))touched[ledgerKey]=witnesses=new(StringComparer.Ordinal);
                witnesses.Add(Text(period,"deviceOperationId")+":"+Text(period,"operationRevision"));
            }
        }
        // Mixed book delivery already loaded invoices for pupil/book entitlement
        // and stock reservations; transport's ID subset cannot replace them.
        if(transportScope&&!financialScope&&!names.Contains("bookDistributions")) {
            // Capacity needs every assignment, but reference validation needs only
            // its invoice IDs, not the complete school's financial history.
            var changedInvoiceIds=changes.OfType<JsonObject>().Where(c=>c["path"]!.AsArray().LastOrDefault()?.ToString()=="invoiceId").Select(c=>Text(c,"after"));
            var invoiceIds=Rows(data,"transportAssignments").Concat(related).Select(r=>Text(r,"invoiceId")).Concat(changedInvoiceIds).Where(s=>s.Length>0).Distinct().ToArray();
            data["invoices"]=await ReadRowsAsync(db,tx,actor.SchoolId,"[\"invoices\"]","entity_id=ANY(@ids)",ct,("ids",invoiceIds));
        }
        var affected=new Dictionary<string,JsonArray>(StringComparer.Ordinal);
        foreach(var (key,ids) in touched){var rows=await ReadRowsAsync(db,tx,actor.SchoolId,key,"entity_id=ANY(@ids)",ct,("ids",ids.ToArray()));affected[key]=rows;related.AddRange(rows.OfType<JsonObject>());}
        // A later enrollment edit can arrive without changing its approved
        // request. The registration guard still needs that authoritative
        // binding; an omitted request is not evidence that no approval exists.
        // Read only the requests referenced by the stored affected enrollments,
        // preserving every request already required by the operation's scope.
        if(affected.TryGetValue("[\"enrollments\"]",out var enrollmentBindings529)) {
            var requestIds529=enrollmentBindings529.OfType<JsonObject>().Select(r=>Text(r,"sourceRequestId")).Where(id=>id.Length>0).Distinct().ToArray();
            if(requestIds529.Length>0) {
                var witnesses529=await ReadRowsAsync(db,tx,actor.SchoolId,"[\"v12\",\"registrationRequests\"]","entity_id=ANY(@ids)",ct,("ids",requestIds529));
                if(data["v12"] is not JsonObject extension529)data["v12"]=extension529=new JsonObject();
                if(extension529["registrationRequests"] is not JsonArray requests529)extension529["registrationRequests"]=requests529=new JsonArray();
                var known529=requests529.OfType<JsonObject>().Select(r=>Text(r,"id")).ToHashSet(StringComparer.Ordinal);
                foreach(var witness529 in witnesses529.OfType<JsonObject>())if(known529.Add(Text(witness529,"id")))requests529.Add(witness529.DeepClone());
            }
        }
        if(staffScope406&&!financialScope) {
            // A day needs its complete roster and deductions, not ten years of
            // employee attendance. Include other-year witnesses on these dates
            // so malformed overlapping years cannot hide a protected record.
            var dates406=new HashSet<string>(StringComparer.Ordinal);
            foreach(var row in related) {
                if(DateOnly.TryParseExact(Text(row,"date"),"yyyy-MM-dd",CultureInfo.InvariantCulture,DateTimeStyles.None,out var day))dates406.Add(day.ToString("yyyy-MM-dd",CultureInfo.InvariantCulture));
                if(DateOnly.TryParseExact(Text(row,"from"),"yyyy-MM-dd",CultureInfo.InvariantCulture,DateTimeStyles.None,out var start)&&DateOnly.TryParseExact(Text(row,"to"),"yyyy-MM-dd",CultureInfo.InvariantCulture,DateTimeStyles.None,out var end)&&end>=start&&end.DayNumber-start.DayNumber<=31)
                    for(var date=start;date<=end;date=date.AddDays(1))dates406.Add(date.ToString("yyyy-MM-dd",CultureInfo.InvariantCulture));
            }
            foreach(var table in new[]{"staffAttendance","staffAttendanceDays","staffDeductions"}) {
                var key=SchoolDocumentStore.Key(new[]{table});var own=touched.GetValueOrDefault(key)??[];
                var attendanceIds=Rows(data,"staffAttendance").Select(r=>Text(r,"id")).ToArray();var sourceKeys=Rows(data,"staffAttendance").Select(r=>"STAFF-ATT-"+Text(r,"date")+"-"+Text(r,"staffId")).ToArray();
                data[table]=await ReadRowsAsync(db,tx,actor.SchoolId,key,"entity_id=ANY(@own) OR payload->>'date'=ANY(@dates)"+(table=="staffDeductions"?" OR payload->>'attendanceId'=ANY(@attendance) OR payload->>'sourceKey'=ANY(@sources)":""),ct,("own",own.ToArray()),("dates",dates406.ToArray()),("attendance",attendanceIds),("sources",sourceKeys));
            }
            if(names.Contains("staffTimeDevices406")||changes.OfType<JsonObject>().Any(c=>c["path"] is JsonArray p&&p.Count==1&&p[0]?.ToString()=="settings")) {
                const string sql="SELECT DISTINCT p->>'deviceId',p->>'employee',r.payload->>'staffId' FROM school_records r CROSS JOIN LATERAL jsonb_array_elements(CASE WHEN jsonb_typeof(r.payload->'biometricPunches406')='array' THEN r.payload->'biometricPunches406' ELSE '[]'::jsonb END) p WHERE r.school_id=@school AND r.collection_path='[\"staffAttendance\"]' LIMIT 50001";
                await using var cmd=Command(db,tx,sql,("school",actor.SchoolId));await using var reader=await cmd.ExecuteReaderAsync(ct);var history=new JsonArray();
                while(await reader.ReadAsync(ct)){if(history.Count>=50000)throw new ApiProblemException(413,"STAFF_DEVICE_HISTORY_LIMIT","تجاوز فهرس روابط البصمة الحد الآمن؛ لم يتغير الربط.");history.Add(new JsonObject{["deviceId"]=reader.IsDBNull(0)?"":reader.GetString(0),["employee"]=reader.IsDBNull(1)?"":reader.GetString(1),["staffId"]=reader.IsDBNull(2)?"":reader.GetString(2)});}
                data["_nativeStaffDeviceHistory406"]=history;
            }
        }
        if((inventorySettings463||InventorySettingsRead506(changes))&&touched.TryGetValue("[\"schoolSupplies\"]",out var uniformItemIds734)) {
            // A SKU may be linked before any student document uses it. Once an
            // invoice or delivery refers to the SKU, including cancelled/returned
            // history, its policy identity is fixed. Read compact SQL witnesses
            // rather than loading the school's entire financial history.
            const string sql734 = "SELECT item.id FROM unnest(@ids::text[]) AS item(id) WHERE EXISTS (SELECT 1 FROM school_records r WHERE r.school_id=@school AND ((r.collection_path='[\"invoices\"]' AND EXISTS (SELECT 1 FROM jsonb_array_elements(CASE WHEN jsonb_typeof(r.payload->'items')='array' THEN r.payload->'items' ELSE '[]'::jsonb END) line WHERE line->>'itemId'=item.id OR line->'uniform571'->>'policyId'=item.id)) OR (r.collection_path='[\"studentItemDeliveries292\"]' AND r.payload->>'itemId'=item.id)))";
            await using var history734=Command(db,tx,sql734,("school",actor.SchoolId),("ids",uniformItemIds734.ToArray()));
            var used734=new JsonArray();await using var historyRows734=await history734.ExecuteReaderAsync(ct);
            while(await historyRows734.ReadAsync(ct))used734.Add(historyRows734.GetString(0));
            data["_nativeUniformMappingHistory734"]=used734;
        }
        if(touched.TryGetValue("[\"financialAccounts\"]",out var fundIds)) {
            // A global fund definition must not change the meaning of an old
            // movement or an assigned user's account. Read compact witnesses,
            // including references outside this operation's validation scope.
            var referencePaths=new[]{"financialVouchers","payments","expenses","salaryTransactions","salaryPayments","invoices","bookPurchases","purchaseInvoices","openingBalances","schoolAssets","users"}
                .Select(root=>SchoolDocumentStore.Key(new[]{root})).Concat(new[]{SchoolDocumentStore.Key(new[]{"v12","journalLines"}),SchoolDocumentStore.Key(new[]{"v12","journalEntries"})}).ToArray();
            await using var cmd=Command(db,tx,"SELECT f.id FROM unnest(@ids::text[]) AS f(id) WHERE EXISTS (SELECT 1 FROM school_records r WHERE r.school_id=@school AND r.collection_path=ANY(@paths) AND (r.payload->>'accountId'=f.id OR r.payload->>'financialAccountId'=f.id OR r.payload->>'cashAccountId'=f.id OR r.payload->>'bankAccountId'=f.id OR r.payload->>'paymentAccountId'=f.id OR r.payload->>'fundingAccountId'=f.id OR r.payload->>'cashboxId'=f.id OR r.payload->>'assignedFinancialAccountId'=f.id OR EXISTS (SELECT 1 FROM jsonb_array_elements_text(CASE WHEN jsonb_typeof(r.payload->'allowedFinancialAccountIds')='array' THEN r.payload->'allowedFinancialAccountIds' ELSE '[]'::jsonb END) allowed(value) WHERE allowed.value=f.id) OR r.collection_path='[\"v12\",\"journalLines\"]' AND r.payload->>'accountId' IN ('1101-CASH','1102-BANK') AND COALESCE(r.payload->>'financialAccountId','')='' OR EXISTS (SELECT 1 FROM jsonb_array_elements(CASE WHEN jsonb_typeof(r.payload->'lines')='array' THEN r.payload->'lines' ELSE '[]'::jsonb END) l WHERE l->>'financialAccountId'=f.id OR l->>'accountId'=f.id OR l->>'accountId' IN ('1101-CASH','1102-BANK') AND COALESCE(l->>'financialAccountId','')='')))",("school",actor.SchoolId),("ids",fundIds.ToArray()),("paths",referencePaths));
            var history=new JsonArray();await using var reader=await cmd.ExecuteReaderAsync(ct);while(await reader.ReadAsync(ct))history.Add(reader.GetString(0));data["_nativeFundHistory345"]=history;
        }
        var studentIds=related.Select(r=>Text(r,"studentId")).Where(s=>s.Length>0).ToHashSet(StringComparer.Ordinal);
        if(touched.TryGetValue("[\"students\"]",out var changedStudents))studentIds.UnionWith(changedStudents);
        var classIds=related.Select(r=>Text(r,"classId")).Where(s=>s.Length>0).Distinct().ToArray();
        var years=(managementRegistration392?Rows(data,"years").Select(r=>Text(r,"id")):related.Select(r=>Text(r,"yearId"))).Where(s=>s.Length>0).Append(Text(data["settings"],"academicYearId")).Distinct().ToArray();
        if(transferDocuments)
        {
            foreach(var collection in new[]{"studentDocuments","academicHistory","certificates"})
            {
                var path=new[]{collection};var key=SchoolDocumentStore.Key(path);
                if(!store.HasStoredPath361(path) || data[collection] is JsonArray {Count:>0})continue;
                var own=touched.GetValueOrDefault(key)??[];
                data[collection]=await ReadRowsAsync(db,tx,actor.SchoolId,key,
                    "entity_id=ANY(@own) OR student_id=ANY(@students) AND year_id=ANY(@years)",ct,
                    ("own",own.ToArray()),("students",studentIds.ToArray()),("years",years));
            }
        }
        // Historical imports intentionally keep their canonical annual evidence
        // outside the current-year registration packet. Read it from this
        // school's authoritative rows, limited to the affected pupils.
        if(managementRegistration392)
        {
            var key=SchoolDocumentStore.Key(new[]{"academicHistory"});
            var own=touched.GetValueOrDefault(key)??[];
            data["academicHistory"]=await ReadRowsAsync(db,tx,actor.SchoolId,key,
                "entity_id=ANY(@own) OR student_id=ANY(@students) AND (year_id=ANY(@years) OR year_id='')",ct,
                ("own",own.ToArray()),("students",studentIds.ToArray()),("years",years));
        }
        var studentsData=data["students"]!.AsArray();
        var attendanceScopes491=studentAttendance491?AttendanceScopes491(data,related):new JsonArray();
        var attendanceMonths491=attendanceScopes491.OfType<JsonObject>().Select(r=>Text(r,"month")).Distinct().ToArray();
        var attendanceTerms491=attendanceScopes491.OfType<JsonObject>().Select(r=>Text(r,"term")).Where(s=>s.Length>0).Distinct().ToArray();
        if(studentAttendance491) {
            // A compact class lock has rosterIds but no studentId. Derive the
            // roster from authoritative enrollments, never client rosterIds.
            var membership491=await ReadRowsAsync(db,tx,actor.SchoolId,"[\"enrollments\"]","class_id=ANY(@classes) AND (year_id=ANY(@years) OR year_id='')",ct,("classes",classIds),("years",years));
            studentIds.UnionWith(membership491.OfType<JsonObject>().Select(r=>Text(r,"studentId")).Where(s=>s.Length>0));
            if(Number(data["settings"],"academicBoundariesVersion")==0)studentIds.UnionWith(studentsData.OfType<JsonObject>().Where(r=>classIds.Contains(Text(r,"classId"))).Select(r=>Text(r,"id")));
            // Status and active-membership witnesses need no photos, documents
            // or private contact fields from the full pupil payload.
            var fields491=new[]{"id","classId","yearId","active","status","deletedAt","cancelledAt","cancelled"};
            await using(var witnesses491=Command(db,tx,"SELECT jsonb_object_agg(f.key,f.value)::text FROM school_records r CROSS JOIN LATERAL jsonb_each(r.payload) f WHERE r.school_id=@school AND r.collection_path='[\"students\"]' AND r.entity_id=ANY(@ids) AND f.key=ANY(@fields) GROUP BY r.entity_id,r.position ORDER BY r.position",("school",actor.SchoolId),("ids",studentIds.ToArray()),("fields",fields491))) {
                long witnessBytes491=0;await using var reader491=await witnesses491.ExecuteReaderAsync(ct);while(await reader491.ReadAsync(ct)){var text491=reader491.GetString(0);witnessBytes491+=System.Text.Encoding.UTF8.GetByteCount(text491);if(witnessBytes491>48L*1024*1024)throw new ApiProblemException(413,"VALIDATION_SCOPE_TOO_LARGE","مراجع طلاب التحضير تتجاوز ميزانية القراءة الآمنة؛ لم يعتمد تحضير ناقص.");var value=JsonNode.Parse(text491)!.AsObject();var prior=studentsData.OfType<JsonObject>().FirstOrDefault(r=>Text(r,"id")==Text(value,"id"));if(prior is null)studentsData.Add(value);else foreach(var field in fields491){prior.Remove(field);if(value[field] is{} cell)prior[field]=cell.DeepClone();}}
            }
            var ownTimetable491=touched.GetValueOrDefault("[\"timetable\"]")??[];
            data["timetable"]=await ReadRowsAsync(db,tx,actor.SchoolId,"[\"timetable\"]","entity_id=ANY(@own) OR class_id=ANY(@classes) AND (year_id=ANY(@years) OR year_id='')",ct,("own",ownTimetable491.ToArray()),("classes",classIds),("years",years));
        }
        // Electronic approval creates an enrollment without editing the global
        // student. Its small identity index omits gender/admission fields; read
        // the actual affected pupils before replaying the unchanged intake rules.
        if((managementRegistration392||touched.ContainsKey("[\"enrollments\"]"))&&studentIds.Count>0) {
            var admissionStudents431=await ReadRowsAsync(db,tx,actor.SchoolId,"[\"students\"]","entity_id=ANY(@ids)",ct,("ids",studentIds.ToArray()));
            foreach(var row in admissionStudents431.OfType<JsonObject>()){var index=studentsData.ToList().FindIndex(n=>n is JsonObject o&&Text(o,"id")==Text(row,"id"));if(index>=0)studentsData[index]=row.DeepClone();else studentsData.Add(row.DeepClone());}
        }
        if(affected.TryGetValue("[\"students\"]",out var fullStudents))foreach(var row in fullStudents.OfType<JsonObject>()) {
            var index=studentsData.ToList().FindIndex(n=>n is JsonObject o&&Text(o,"id")==Text(row,"id"));if(index>=0)studentsData[index]=row.DeepClone();else studentsData.Add(row.DeepClone());
        }
        var requestKeys=touched.GetValueOrDefault("[\"v12\",\"dataChangeRequests\"]")??[];
        var decidedRequests=NestedRows(data,"dataChangeRequests").Where(r=>requestKeys.Contains(Text(r,"id"))).ToArray();
        var requestStudents=decidedRequests.Where(r=>Text(r,"targetType")=="student").Select(r=>Text(r,"targetId")).Where(s=>s.Length>0).ToArray();
        var requestGuardians=decidedRequests.Where(r=>Text(r,"targetType")=="guardian").Select(r=>Text(r,"targetId")).Where(s=>s.Length>0).ToArray();
        if(requestStudents.Length>0||requestGuardians.Length>0)
        {
            var targets=await ReadRowsAsync(db,tx,actor.SchoolId,"[\"students\"]","entity_id=ANY(@ids) OR payload->>'guardianId'=ANY(@guardians)",ct,("ids",requestStudents),("guardians",requestGuardians));
            foreach(var row in targets.OfType<JsonObject>()) {var index=studentsData.ToList().FindIndex(n=>n is JsonObject o&&Text(o,"id")==Text(row,"id"));if(index>=0)studentsData[index]=row.DeepClone();else studentsData.Add(row.DeepClone());}
        }
        var financialRecordsOnly423 = FinancialRecordsOnly423(changes);
        foreach(var path in new[]{new[]{"enrollments"},new[]{"grades"},new[]{"monthlyAssessments"},new[]{"attendance"},new[]{"termStates"},new[]{"v12","gradeSubmissions"},new[]{"v12","gradeReopenGrants"},new[]{"v12","unlockRequests"},new[]{"v12","operationLedger"},new[]{"v12","notifications"}}) {
            if(studentAttendance491&&path.Length==1&&path[0]=="attendance")continue;
            var key=SchoolDocumentStore.Key(path);var own=touched.GetValueOrDefault(key)??[];
            // Keep exact touched witnesses, enrollment and period state. A cash
            // receipt must not deserialize every mark/submission/audit for the
            // pupil's class into the financial replay engine.
            var ownOnly423 = financialRecordsOnly423 && path[^1] is not ("enrollments" or "termStates");
            // Book delivery notices have stable pupil/batch IDs. Retain their
            // existing row when another accepted piece of that batch updates it;
            // other notifications/grades remain outside a money-only scope.
            var bookNotice451=ownOnly423&&path[^1]=="notifications"&&names.Contains("bookDistributions");
            var ownFilter451="entity_id=ANY(@own)"+(bookNotice451?" OR payload->>'type'='book_delivery451' AND (year_id=ANY(@years) OR year_id='') AND student_id=ANY(@students)":"");
            var marksFilter491=studentAttendance491&&path.Length==1?(path[0]=="monthlyAssessments"?" AND payload->>'month'=ANY(@months491)":path[0]=="grades"?" AND payload->>'term'=ANY(@terms491)":""):"";
            var scoped=await ReadRowsAsync(db,tx,actor.SchoolId,key,ownOnly423 ? ownFilter451 : "entity_id=ANY(@own) OR (year_id=ANY(@years) OR year_id='') AND (student_id=ANY(@students) OR student_id='' AND class_id=ANY(@classes))"+marksFilter491,ct,("own",own.ToArray()),("years",years),("students",studentIds.ToArray()),("classes",classIds),("months491",attendanceMonths491),("terms491",attendanceTerms491));
            if(path.Length==1)data[path[0]]=scoped;else data["v12"]![path[1]]=scoped;
        }
        if(studentAttendance491) {
            // Monthly automatic marks need this month only. An editable legacy
            // term mark also needs its term's attendance denominator; frozen
            // approved/published term rows never widen this read.
            foreach(var scope491 in attendanceScopes491.OfType<JsonObject>())if(Text(scope491,"term").Length>0&&Rows(data,"grades").Any(g=>Text(g,"classId")==Text(scope491,"classId")&&(Text(g,"yearId")==Text(scope491,"yearId")||Text(g,"yearId")=="")&&Text(g,"term")==Text(scope491,"term")&&!Yes(g,"approved")&&!Yes(g,"published")&&Text(g,"status") is not ("approved" or "published" or "معتمد" or "منشور"))) {
                if(Text(scope491,"termStart").Length>0)scope491["start"]=Text(scope491,"termStart");if(Text(scope491,"termEnd").Length>0)scope491["end"]=Text(scope491,"termEnd");
            }
            foreach(var table491 in new[]{"attendance","attendancePeriods","attendanceLocks","attendancePeriodLocks"}) {
                var key491=SchoolDocumentStore.Key(new[]{table491});var own491=touched.GetValueOrDefault(key491)??[];
                data[table491]=await ReadRowsAsync(db,tx,actor.SchoolId,key491,"entity_id=ANY(@own) OR class_id=ANY(@classes) AND EXISTS(SELECT 1 FROM jsonb_array_elements(@scopes491::jsonb) s WHERE class_id=s->>'classId' AND (year_id=s->>'yearId' OR year_id='') AND payload->>'date'>=s->>'start' AND payload->>'date'<=s->>'end')",ct,("own",own491.ToArray()),("classes",classIds),("scopes491",attendanceScopes491.ToJsonString()));
            }
        }
        if(activityScope475) {
            // Enrollment existence is a school/year boundary, including when a
            // participant row or an independently saved notice has no class leaf.
            data["enrollments"]=await ReadRowsAsync(db,tx,actor.SchoolId,"[\"enrollments\"]","year_id=@year OR year_id=''",ct,("year",Text(data["settings"],"academicYearId")));
        }
        if (names.Contains("gradeSubmissions"))
        {
            var batches416 = related.Select(r => Text(r,"submittedBatchId336")).Where(s => s.Length > 0).Distinct(StringComparer.Ordinal).ToArray();
            batches416 = batches416.Concat(related.SelectMany(r => new[] {Text(r,"teacherBatchId336"),Text(r,"teacherRequestId424"),Text(r,"publishedBatchId336")})).Where(s=>s.Length>0).Distinct(StringComparer.Ordinal).ToArray();
            if (batches416.Length > 0)
            {
                var cohort416 = await ReadRowsAsync(db,tx,actor.SchoolId,"[\"v12\",\"gradeSubmissions\"]","payload->>'submittedBatchId336'=ANY(@batches) OR payload->>'teacherBatchId336'=ANY(@batches) OR payload->>'teacherRequestId424'=ANY(@batches) OR payload->>'publishedBatchId336'=ANY(@batches)",ct,("batches",batches416));
                var current416 = data["v12"]!["gradeSubmissions"]!.AsArray();
                var known416 = current416.OfType<JsonObject>().Select(r=>Text(r,"id")).ToHashSet(StringComparer.Ordinal);
                foreach (var row416 in cohort416.OfType<JsonObject>()) if (known416.Add(Text(row416,"id"))) current416.Add(row416.DeepClone());
            }
            // A request can span classes. Its teacher notice deliberately has
            // no pupil/class key, so the ordinary row scope cannot witness an
            // existing notice when a later partial return updates the count.
            var requests444=related.Select(r=>new {Id=Text(r,"teacherRequestId424"),Teacher=Text(r,"by"),Year=Text(r,"yearId")})
                .Where(r=>r.Id.Length>0&&r.Teacher.Length>0&&r.Year.Length>0).Distinct().ToArray();
            if(requests444.Length>0) {
                var keys444=new JsonArray(requests444.Select(r=>(JsonNode)new JsonObject{["id"]=r.Id,["teacher"]=r.Teacher,["year"]=r.Year}).ToArray());
                var notices444=await ReadRowsAsync(db,tx,actor.SchoolId,"[\"v12\",\"notifications\"]","payload->>'type'='grade_workflow' AND payload->>'public'='false' AND EXISTS (SELECT 1 FROM jsonb_array_elements(@requests444::jsonb) request444 WHERE payload->>'teacherRequestId424'=request444->>'id' AND payload->>'yearId'=request444->>'year' AND CASE WHEN jsonb_typeof(payload->'recipients')='array' THEN jsonb_array_length(payload->'recipients')=1 AND payload->'recipients'->>0=request444->>'teacher' ELSE false END)",ct,("requests444",keys444.ToJsonString()));
                var current444=data["v12"]!["notifications"]!.AsArray();
                var known444=current444.OfType<JsonObject>().Select(r=>Text(r,"id")).ToHashSet(StringComparer.Ordinal);
                foreach(var notice444 in notices444.OfType<JsonObject>())if(known444.Add(Text(notice444,"id")))current444.Add(notice444.DeepClone());
            }
        }
        // Term-state field edits must see their existing unassigned rows too.
        // These are small per-year definitions, not every student's grade.
        // Allocation may start at a full requested section and choose an existing
        // sibling. Reading only the final class hides the original occupied seats
        // and makes exact replay choose a different class. Keep current-year seats
        // complete; historical enrollments remain limited to the affected pupils.
        if(transferDocuments&&!managementRegistration392 && !Yes(data["settings"],"strictAcademicBoundaries"))
        {
            // Legacy current-year printing can use a pupil without an enrollment
            // only when the whole year has no enrollments, not merely this scope.
            var year=Text(data["settings"],"academicYearId");
            var enrollments=data["enrollments"]!.AsArray();
            if(year.Length>0&&!enrollments.OfType<JsonObject>().Any(e=>Text(e,"yearId")==year &&
                Text(e,"status") is not ("excluded" or "notCopied" or "غير منسوخ")))
            {
                var witness=await ReadRowsAsync(db,tx,actor.SchoolId,"[\"enrollments\"]",
                    "year_id=@year AND entity_id=(SELECT entity_id FROM school_records WHERE school_id=@school AND collection_path=@path AND year_id=@year AND coalesce(payload->>'status','') NOT IN ('excluded','notCopied','غير منسوخ') ORDER BY position LIMIT 1)",ct,("year",year));
                if(witness.Count>0)enrollments.Add(witness[0]!.DeepClone());
            }
        }
        if(managementRegistration392)data["enrollments"]=await ReadRowsAsync(db,tx,actor.SchoolId,"[\"enrollments\"]","student_id=ANY(@students) OR year_id=@year",ct,("students",studentIds.ToArray()),("year",Text(data["settings"],"academicYearId")));
        if(metadataScope||gradePolicyScope)data["termStates"]=await ReadRowsAsync(db,tx,actor.SchoolId,"[\"termStates\"]","true",ct);
        if(gradePolicyScope) {
            // Historical freezes need witnesses for each calculation scope,
            // not every student's scores/photos. The trusted witness array is
            // validation-only; it never creates stored grades or wire changes.
            var historyRoots=new[]{"monthlyAssessments","grades","gradeSubmissions","gradeReopenGrants","gradePublicationEvents","certificates","annualResults","examResults","results","savedResults","resultSummaries"};
            var historyPaths=historyRoots.SelectMany(root=>new[]{SchoolDocumentStore.Key(new[]{root}),SchoolDocumentStore.Key(new[]{"v12",root})}).ToArray();
            var witnesses=new JsonArray();
            const string historySql="""
                SELECT DISTINCT
                    CASE WHEN NULLIF(payload->>'academicYearId','') IS NOT NULL AND payload->>'academicYearId'<>year_id
                        OR payload ?| ARRAY['gradeData','document','resultSnapshot'] AND EXISTS (
                            SELECT 1 FROM jsonb_path_query(payload,'$.**.yearId') AS n WHERE n #>> '{}'<>year_id
                            UNION ALL SELECT 1 FROM jsonb_path_query(payload,'$.**.academicYearId') AS n WHERE NULLIF(n #>> '{}','') IS NOT NULL AND n #>> '{}'<>year_id
                        ) THEN '' ELSE COALESCE(year_id,'') END,
                    CASE WHEN payload ?| ARRAY['gradeData','document','resultSnapshot'] THEN '' ELSE COALESCE(class_id,'') END,
                    CASE WHEN payload ?| ARRAY['gradeData','document','resultSnapshot'] THEN '' ELSE COALESCE(payload->>'subjectId','') END,
                    CASE WHEN payload ?| ARRAY['gradeData','document','resultSnapshot'] THEN '' ELSE COALESCE(payload->>'term','') END,
                    CASE WHEN payload ?| ARRAY['gradeData','document','resultSnapshot'] THEN '' ELSE COALESCE(payload->>'month','') END
                FROM school_records WHERE school_id=@school AND (
                    collection_path=ANY(@paths) OR collection_path=@requests AND payload->>'type'='grade'
                    OR collection_path=@enrollments AND (payload->>'annualResult' IS NOT NULL OR payload->>'resultStatus' IS NOT NULL OR payload->>'finalResult' IS NOT NULL OR payload->>'resultSnapshot' IS NOT NULL)
                ) LIMIT 50001
                """;
            await using var cmd=Command(db,tx,historySql,("school",actor.SchoolId),("paths",historyPaths),("requests",SchoolDocumentStore.Key(new[]{"v12","unlockRequests"})),("enrollments",SchoolDocumentStore.Key(new[]{"enrollments"})));
            await using var reader=await cmd.ExecuteReaderAsync(ct);
            while(await reader.ReadAsync(ct)) {
                if(witnesses.Count>=50000)throw new ApiProblemException(413,"GRADE_HISTORY_SCOPE_TOO_LARGE","نطاقات نتائج المدرسة تحتاج تحققاً مجزأً؛ لم تتغير السياسة التاريخية.");
                witnesses.Add(new JsonObject{["yearId"]=reader.GetString(0),["classId"]=reader.GetString(1),["subjectId"]=reader.GetString(2),["term"]=reader.GetString(3),["month"]=reader.GetString(4)});
            }
            data["_nativeGradeHistory344"]=witnesses;
        }
        if(firstRunSeedScope504 || legacyFeeSeed504)
        {
            // First-run proofs must see ALL prior documents, even when the
            // ordinary read path deliberately selects only affected students,
            // term IDs or audit rows. Restore their full SQL-derived witnesses
            // after those projections, bounded by SchoolDocumentStore's 64 MiB
            // budget. Nothing is accepted based on an omitted collection.
            var witnessNames504=new HashSet<string>(StringComparer.Ordinal);
            if(firstRunSeedScope504)witnessNames504.UnionWith(FirstRunSeedWitnesses504);
            if(legacyFeeSeed504)witnessNames504.UnionWith(LegacyFeeSeedWitnesses504);
            var seedWitnesses504=await store.ReadAsync(path=>witnessNames504.Contains(path[^1]),ct);
            var sourceExtension504=seedWitnesses504["v12"] as JsonObject;
            var targetExtension504=data["v12"]!.AsObject();
            foreach(var key in witnessNames504)
            {
                if(seedWitnesses504.TryGetPropertyValue(key,out var rootValue))data[key]=rootValue?.DeepClone();
                else data.Remove(key);
                if(sourceExtension504 is not null && sourceExtension504.TryGetPropertyValue(key,out var nestedValue))
                    targetExtension504[key]=nestedValue?.DeepClone();
                else targetExtension504.Remove(key);
            }
        }
        // Scoped row reads use empty arrays for validation, but they must not
        // conceal a collection's actual absence when applying its initializer.
        // Otherwise Diff drops the initializer and the following row cannot be
        // written to PostgreSQL. Keep original wire preconditions unchanged.
        foreach (var change in changes.OfType<JsonObject>()) {
            var path=change["path"]!.AsArray().TakeWhile(n=>n is JsonValue).Select(n=>n!.ToString()).ToArray();
            if(path.Length is < 1 or > 2 || store.HasStoredPath361(path))continue;
            if(path.Length==1 && data[path[0]] is JsonArray)data.Remove(path[0]);
            else if(path.Length==2 && data[path[0]] is JsonObject parent && parent[path[1]] is JsonArray)parent.Remove(path[1]);
        }
        // An empty validation view is not a stored inbox. The first trusted
        // workflow notice must carry its collection initializer into the same
        // SQL transaction, rather than trying to append to a missing collection.
        if(!store.HasStoredPath361(new[]{"v12","notifications"}) && data["v12"] is JsonObject notificationExtension365 && notificationExtension365["notifications"] is JsonArray { Count: 0 })
            notificationExtension365.Remove("notifications");
        if(staffScope406)data["_nativeSchoolId406"]=actor.SchoolId;
        return data;
    }
    private static IEnumerable<JsonObject> Rows(JsonObject data, string key) => (data[key] as JsonArray ?? []).OfType<JsonObject>();
    private static IEnumerable<JsonObject> NestedRows(JsonObject data, string key) => (data["v12"]?[key] as JsonArray ?? []).OfType<JsonObject>();
    private static bool GradeDecision374(JsonArray changes)
    {
        // Only existing workflow rows and their newly appended audit witnesses.
        // Preserve the original field-level preconditions in JsonDelta.Apply;
        // compact only the trusted engine's before/after comparison input.
        return changes.Count > 0 && changes.All(c => c is JsonObject)
            && changes.OfType<JsonObject>().Any(c => c["path"] is JsonArray p && p.Count >= 3 && p[0]?.ToString() == "v12" && p[1]?.ToString() == "gradeSubmissions")
            && changes.OfType<JsonObject>().All(c => c["path"] is JsonArray p && p.Count >= 3 && p[0]?.ToString() == "v12" && p[2] is JsonObject
                && (p[1]?.ToString() == "gradeSubmissions" && (p.Count > 3 || Yes(c,"beforeExists") && Yes(c,"afterExists"))
                    || p.Count == 3 && p[1]?.ToString() == "operationLedger" && !Yes(c,"beforeExists") && Yes(c,"afterExists") && c["after"] is JsonObject a && Text(a,"kind") == "gradeWorkflow326"));
    }
    private static JsonArray CompactStorageChanges(JsonObject before,JsonObject after,JsonArray changes,bool keepStudentLeaves453=false)
    {
        // Wire changes remain untouched. Multiple field edits of one validated
        // record need one SQL record write, under the same school lock/transaction.
        var groups=new Dictionary<string,List<JsonObject>>(StringComparer.Ordinal);
        string? RecordKey(JsonObject change) {
            // A year media projection contains no authoritative image bodies.
            // Keep its student leaf edits against each full stored SQL row.
            if(keepStudentLeaves453&&change["path"]?[0]?.ToString()=="students")return null;
            var path=change["path"]!.AsArray();var index=path.ToList().FindIndex(n=>n is JsonObject o&&o.ContainsKey("id"));
            return index>0&&path.Take(index).All(n=>n is JsonValue)?CanonicalJson(new JsonArray(path.Take(index+1).Select(n=>n?.DeepClone()).ToArray())):null;
        }
        foreach(var c in changes.OfType<JsonObject>())if(RecordKey(c) is string key) {
            if(!groups.TryGetValue(key,out var list))groups[key]=list=[];list.Add(c);
        }
        var beforeMaps=new Dictionary<string,Dictionary<string,JsonObject>>(StringComparer.Ordinal);
        var afterMaps=new Dictionary<string,Dictionary<string,JsonObject>>(StringComparer.Ordinal);
        JsonObject? Record(JsonObject data,JsonArray path,Dictionary<string,Dictionary<string,JsonObject>> cache) {
            var prefix=SchoolDocumentStore.Key(path.Take(path.Count-1).Select(n=>n!.ToString()));
            if(!cache.TryGetValue(prefix,out var records)) {
                JsonNode? node=data;foreach(var part in path.Take(path.Count-1))node=(node as JsonObject)?[part!.ToString()];
                records=(node as JsonArray??[]).OfType<JsonObject>().ToDictionary(r=>Text(r,"id"),StringComparer.Ordinal);cache[prefix]=records;
            }
            return records.GetValueOrDefault(Text(path[^1],"id"));
        }
        var emitted=new HashSet<string>(StringComparer.Ordinal);var result=new JsonArray();
        foreach(var c in changes.OfType<JsonObject>()) {
            var key=RecordKey(c);
            if(key is null||groups[key].Count<2){result.Add(c.DeepClone());continue;}
            if(!emitted.Add(key))continue;
            var path=JsonNode.Parse(key)!.AsArray();var old=Record(before,path,beforeMaps);var next=Record(after,path,afterMaps);
            if(old is null&&next is null)throw new ApiProblemException(409,"STORAGE_SCOPE_INCOMPLETE","نطاق السجل المتحقق غير مكتمل؛ لم تُحفظ العملية جزئيًا.");
            result.Add(new JsonObject{["path"]=path,["beforeExists"]=old is not null,["before"]=old?.DeepClone(),["afterExists"]=next is not null,["after"]=next?.DeepClone()});
        }
        return result;
    }
    // Health records are private, permanent student records, never a generic root bypass.
    private static readonly HashSet<string> HealthFields610 = new(new[]{"id","studentId","active","createdAt","createdBy","updatedAt","updatedBy","bloodType","allergies","chronicDiseases","medications","disabilities","emergencyContact","medicalNotes"},StringComparer.Ordinal);
    private static readonly HashSet<string> HealthText610 = new(new[]{"bloodType","allergies","chronicDiseases","medications","disabilities","emergencyContact","medicalNotes"},StringComparer.Ordinal);
    private static void RequireHealthActor610(Actor actor,JsonArray changes) {
        if(changes.OfType<JsonObject>().Any(c=>c["path"]?[0]?.ToString()=="studentHealth292"&&!EmptyInitialization(c))&&!actor.Admin)
            throw new ApiProblemException(403,"STUDENT_HEALTH_ADMIN_REQUIRED","تعديل الملف الصحي متاح لمدير النظام الكامل فقط.");
    }
    private static void ValidateHealth610(JsonObject before,JsonObject after,JsonArray changes,Actor actor) {
        RequireHealthActor610(actor,changes);
        var ids=new HashSet<string>(StringComparer.Ordinal);
        foreach(var change in changes.OfType<JsonObject>()) {
            if(change["path"] is not JsonArray p||p.Count==0||p[0]?.ToString()!="studentHealth292"||EmptyInitialization(change))continue;
            if(p.Count<2||p.Count>3||p[1] is not JsonObject {Count:1} selector||Text(selector,"id").Length==0||p.Count==3&&!HealthFields610.Contains(p[2]?.ToString()??""))
                throw new ApiProblemException(409,"STUDENT_HEALTH_PATH_INVALID","يجب تحديث سجل صحي محدد دون استبدال المجموعة.");
            ids.Add(Text(selector,"id"));
        }
        if(ids.Count==0)return;
        var records=Rows(after,"studentHealth292").ToArray();
        foreach(var id in ids) {
            var old=Rows(before,"studentHealth292").SingleOrDefault(x=>Text(x,"id")==id);
            var matches=records.Where(x=>Text(x,"id")==id).ToArray();
            if(matches.Length!=1)throw new ApiProblemException(409,"STUDENT_HEALTH_DELETE_FORBIDDEN","لا يمكن حذف سجل صحي أو تكراره.");
            var row=matches[0];var sid=Text(row,"studentId");
            if(sid.Length==0||!Rows(after,"students").Any(s=>Text(s,"id")==sid)||row.Any(kv=>!HealthFields610.Contains(kv.Key))||!Yes(row,"active"))
                throw new ApiProblemException(409,"STUDENT_HEALTH_INVALID","السجل الصحي أو رابط الطالب غير صالح.");
            if(old is not null&&new[]{"id","studentId","createdAt","createdBy"}.Any(k=>!JsonNode.DeepEquals(old[k],row[k])))
                throw new ApiProblemException(409,"STUDENT_HEALTH_IDENTITY_IMMUTABLE","لا يمكن تغيير هوية الملف الصحي أو منشئه.");
            if(old is null&&Text(row,"createdBy")!=actor.UserId||Text(row,"updatedBy")!=actor.UserId)
                throw new ApiProblemException(403,"STUDENT_HEALTH_ACTOR_INVALID","منفذ تحديث الملف الصحي غير مطابق.");
            if(!DateTimeOffset.TryParse(Text(row,"updatedAt"),out _)||!DateTimeOffset.TryParse(Text(row,"createdAt"),out _))
                throw new ApiProblemException(409,"STUDENT_HEALTH_DATE_INVALID","تاريخ الملف الصحي غير صالح.");
            if(HealthText610.Any(k=>row[k] is not null&&(row[k] is not JsonValue v||!v.TryGetValue<string>(out var text)||text.Length>4000)))
                throw new ApiProblemException(409,"STUDENT_HEALTH_TEXT_INVALID","البيانات الصحية يجب أن تكون نصوصاً لا تتجاوز 4000 حرف للحقل.");
            if(records.Count(x=>Text(x,"studentId")==sid&&Yes(x,"active"))!=1)
                throw new ApiProblemException(409,"STUDENT_HEALTH_DUPLICATE","يوجد أكثر من ملف صحي فعال للطالب.");
        }
    }
    private static decimal Money(JsonNode? n) => decimal.TryParse(n?.ToString(), NumberStyles.Number, CultureInfo.InvariantCulture, out var value) ? value : throw new ApiProblemException(409,"FINANCIAL_NUMBER_INVALID","المبلغ المالي غير صالح.");
    private static Dictionary<string,List<JsonObject>> JournalLineIndex445(JsonObject snapshot)
    {
        var index=new Dictionary<string,List<JsonObject>>(StringComparer.Ordinal);
        void Add(string key,JsonObject line) {
            if(!index.TryGetValue(key,out var rows))index[key]=rows=new List<JsonObject>();
            rows.Add(line);
        }
        foreach(var line in NestedRows(snapshot,"journalLines")) {
            var entryId=Text(line,"entryId");var journalId=Text(line,"journalId");
            // Preserve the original OR predicate, including empty/missing IDs,
            // duplicate rows and collection order. Equal links match only once.
            Add(entryId,line);if(journalId!=entryId)Add(journalId,line);
        }
        return index;
    }
    private static void ValidateFinancial(JsonObject before, JsonObject after, JsonArray changes, Actor actor, bool lifecycle349 = false, bool gradeMigration349 = false, bool tailorProgress593 = false)
    {
        var notificationClearAnnouncements461=NotificationClearAnnouncementGroup461(changes);
        var inventorySettings463=InventorySettingsOperation463(changes);
        var inventoryBookReceipt495=InventoryBookReceiptOperation495(changes);
        var inventoryStockReceipt708=InventoryStockReceiptShape708.Matches(changes);
        var inventorySale694=InventorySaleShape694.Matches(changes);
        var procurement583=ProcurementShape583.Matches(changes);
        if(!lifecycle349 && !gradeMigration349 && changes.OfType<JsonObject>().Any(c=>c["path"]?[0]?.ToString()=="gradeLevels292"&&!EmptyInitialization(c)))
            throw new ApiProblemException(409,"DOMAIN_GUARD_NOT_PORTED","تعريف المرحلة يحتاج حارسه المستقل؛ لا يقبل هنا إلا نسخة إقفال متحققة كاملة.");
        var closed = (before["settings"]?["closedYearIds"] as JsonArray ?? []).Select(n => n?.ToString() ?? "").ToHashSet(StringComparer.Ordinal);
        foreach (var year in Rows(before,"years").Concat(Rows(before,"financialYears"))) if (Yes(year,"closed") || Yes(year,"locked") || Text(year,"status") is "closed" or "مغلق") closed.Add(Text(year,"id"));
        foreach (var change in changes.OfType<JsonObject>())
        {
            if(EmptyInitialization(change)||FirstRunMetadata504(change)||FirstRunRootVersion504(change)||LegacyFeeSeedRemovalShape504(change))continue;
            var path = change["path"]!.AsArray(); var names = path.OfType<JsonValue>().Select(p => p.ToString()).ToArray();
            if (names.Length == 0) throw new ApiProblemException(400,"INVALID_CHANGE_PATH","لا يمكن استبدال قاعدة المدرسة كاملة.");
            // During parity testing, incomplete domains fail closed. Never allow
            // stock, accounting or transport to bypass their production guards.
            if (!SupportedNativeRoots.Contains(names[0]) && !IsDecisionAppend688(change) && !(gradeMigration349&&(names[0] is "gradeLevels292" or "academicStages292")) && !(inventorySettings463&&InventorySettingsRoots463.Contains(names[0])) && !(inventorySale694&&names[0]=="inventoryReservations292")&&!(inventoryBookReceipt495&&InventoryBookReceiptShape495.Roots.Contains(names[0])) && !(inventoryStockReceipt708&&InventoryStockReceiptShape708.Roots.Contains(names[0])) && !(procurement583&&ProcurementShape583.Roots.Contains(names[0])) && !(lifecycle349&&YearInitializationRoots349.Contains(names[0])) && !(notificationClearAnnouncements461&&names[0]=="announcements") || names[0] == "v12" && (names.Length < 2 || !SupportedNativeExtensions.Contains(names[1]) && !(tailorProgress593 && names[1]=="tailorProgress591" && TailorRole568(actor.User))))
                throw new ApiProblemException(409,"DOMAIN_GUARD_NOT_PORTED","حارس هذا النوع من السجلات لم يكتمل بعد؛ العملية المحلية محفوظة: "+string.Join('.',names));
            // The official school code in the validated profile is business metadata.
            // Only this exact leaf is exempt; root device identity and every other
            // local-connection path retain their existing protection.
            var officialProfileCode450 = path.Count == 3 && names.SequenceEqual(new[] { "settings", "schoolProfile", "schoolCode" });
            if (names[0] == "settings" && !officialProfileCode450 && names.Skip(1).Any(n => new[] { "syncToken","fixedSecurityCode","schoolCode","syncUrl","syncApiUrl","syncV6" }.Contains(n))) throw new ApiProblemException(403,"LOCAL_CONNECTION_FIELD","حقول اتصال الجهاز ليست تغييرات مدرسة.");
            if(names[0]=="v12"&&names.Length>1&&names[1]=="schoolLicenseUsage") {
                var pathArray=change["path"]!.AsArray();
                if((pathArray.Count==2||pathArray.Count==3&&pathArray[2]?.ToString() is "licenseId" or "schoolId")
                    && !ZeroUsageBootstrap503(before,after,change,actor)
                    && !LicenseUsageScope514.BindEmpty(before,after,change,actor.SchoolId,actor.Admin))
                    throw new ApiProblemException(409,"LICENSE_EPOCH_GUARD_REQUIRED","تغيير هوية فترة الترخيص يحتاج خدمة التفعيل المعتمدة؛ لم يدمج مع عدادات مدرسة أخرى.");
            }
            if (!lifecycle349 && (names.Contains("yearClosings") || names.Contains("yearReopenings") || names[0] == "settings" && names.Contains("closedYearIds"))) throw new ApiProblemException(409,"YEAR_LIFECYCLE_GUARD_REQUIRED","الإقفال وإعادة الفتح يحتاجان اكتمال حارس النقل؛ العملية المحلية محفوظة.");
            var financial = names.Any(FinancialCollections.Contains);
            if (!financial) continue;
            var record = change["after"] as JsonObject ?? change["before"] as JsonObject;
            if (record is null && path.OfType<JsonObject>().FirstOrDefault() is JsonObject idPart)
            { var table = names[0] == "v12" ? NestedRows(before,names[1]) : Rows(before,names[0]); record = table.FirstOrDefault(r => Text(r,"id") == Text(idPart,"id")); }
            if (!lifecycle349 && record is not null && (closed.Contains(Text(record,"yearId")) || Yes(record,"yearLocked"))) throw new ApiProblemException(409,"FINANCIAL_YEAR_CLOSED","لا يمكن تغيير مستندات السنة المقفلة.");
            if (record is not null) foreach (var k in new[] { "amount","total","paid","debit","credit" }) if (record[k] is not null && Money(record[k]) < 0) throw new ApiProblemException(409,"FINANCIAL_AMOUNT_NEGATIVE","المبلغ المالي لا يمكن أن يكون سالبًا.");
        }
        if (!changes.OfType<JsonObject>().Any(c => c["path"]!.AsArray().Any(n => n is JsonValue && FinancialCollections.Contains(n.ToString())))) return;
        var sources = new HashSet<string>(StringComparer.Ordinal); var journalIds = new HashSet<string>(StringComparer.Ordinal);
        var lineIndex445=JournalLineIndex445(after);
        foreach (var entry in NestedRows(after,"journalEntries").Where(r => !Yes(r,"deleted") && Text(r,"status") is not ("cancelled" or "reversed" or "draft")))
        {
            var source = Text(entry,"sourceDocumentId"); if (source.Length == 0) source = Text(entry,"sourceId");
            if (source.Length > 0 && !sources.Add(Text(entry,"sourceType")+"|"+source)) throw new ApiProblemException(409,"DUPLICATE_FINANCIAL_SOURCE","تكرر القيد لنفس المستند.");
            var id = Text(entry,"id"); journalIds.Add(id);
            var lines = lineIndex445.TryGetValue(id,out var indexedLines445)?indexedLines445.ToArray():Array.Empty<JsonObject>();
            if (lines.Length == 0 && entry["lines"] is JsonArray embedded) lines = embedded.OfType<JsonObject>().ToArray();
            if (lines.Length < 2 || lines.Any(l => Text(l,"accountId").Length == 0)) throw new ApiProblemException(409,"JOURNAL_LINES_INVALID","القيد يتطلب حسابين وأسطرًا صحيحة.");
            var debit = lines.Sum(l => Money(l["debit"] ?? JsonValue.Create(0))); var credit = lines.Sum(l => Money(l["credit"] ?? JsonValue.Create(0)));
            if (debit <= 0 || Math.Abs(debit-credit) > 0.005m || lines.Any(l => Money(l["debit"] ?? JsonValue.Create(0)) < 0 || Money(l["credit"] ?? JsonValue.Create(0)) < 0)) throw new ApiProblemException(409,"JOURNAL_UNBALANCED","القيد المالي غير متوازن.");
        }
        foreach (var root in new[] { "invoices","financialVouchers","payments" }) {
            var keys = new HashSet<string>(StringComparer.Ordinal);
            foreach (var row in Rows(after,root).Where(r => Text(r,"deletedAt").Length == 0)) {
                var number = Text(row,"number"); if (number.Length > 0 && !keys.Add(Text(row,"yearId")+"|"+Text(row,"type")+"|"+number)) throw new ApiProblemException(409,"DUPLICATE_DOCUMENT_NUMBER","رقم المستند مكرر في السنة والنوع نفسه.");
            }
        }
    }
    private static async Task ValidateAndSaveAsync(NpgsqlConnection db, NpgsqlTransaction tx, Actor actor, SchoolDocumentStore store, JsonObject before, JsonObject after, JsonArray changes, string id, CancellationToken ct, bool lifecycle349 = false, bool gradeMigration349 = false, JsonArray? archivedClasses350 = null, string device449 = "", bool historicalImport452 = false, bool tailorProgress593 = false)
    {
        var roots = changes.OfType<JsonObject>().Select(c => c["path"]!.AsArray()).Where(p => p.Count > 0).Select(p => p[0]!.ToString() == "v12" && p.Count > 1 ? p[1]!.ToString() : p[0]!.ToString()).ToHashSet(StringComparer.Ordinal);
        if(roots.Contains("users"))ValidateProtectedAdministrators720(before,after,actor);
        ValidateHealth610(before,after,changes,actor);
        var oldAppearance610=before["settings"]?["certificateSettings292"]?["appearance610"];
        var newAppearance610=after["settings"]?["certificateSettings292"]?["appearance610"];
        if(!JsonNode.DeepEquals(oldAppearance610,newAppearance610)) {
            if(!actor.Admin)throw new ApiProblemException(403,"CERTIFICATE_APPEARANCE_ADMIN_REQUIRED","تصميم الشهادة متاح لمدير النظام الكامل.");
            if(newAppearance610 is not null) {
                if(newAppearance610 is not JsonObject appearance||appearance.Count!=6||new[]{"background","accent","line","tint"}.Any(k=>!System.Text.RegularExpressions.Regex.IsMatch(Text(appearance,k),"^#[0-9a-fA-F]{6}$"))||Text(appearance,"frame") is not ("template" or "simple" or "none")||appearance["title"] is not JsonValue title||!title.TryGetValue<string>(out var titleText)||titleText.Length>60)
                    throw new ApiProblemException(409,"CERTIFICATE_APPEARANCE_INVALID","ألوان أو إطار أو عنوان الشهادة غير صالح.");
            }
        }
        ValidateLicenseMirror421(before,after,changes,actor.SchoolId);
        ValidateGradeStudentReferences442(before,after,changes);
        ValidateBootstrapDefinitions504(before,after,changes,actor);
        await ValidateBuildingDeletion449Async(db,tx,actor,changes,id,device449,ct);
        await ValidateBuildingCapacity474Async(db,tx,actor,after,changes,ct);
        if(historicalImport452)SnapshotValidator.ValidateHistorical452(after,roots,before);
        else SnapshotValidator.Validate(after, roots, before, archivedClasses350?.OfType<JsonValue>().Select(n=>n.ToString()));
        ValidateFinancial(before, after, changes, actor, lifecycle349, gradeMigration349, tailorProgress593);
        ValidateDriverAccounts509(before,after,roots);
        ValidateTailorAccounts568(before,after,roots);
        if(roots.Contains("users")&&!Rows(after,"users").Any(u=>IsAdmin(u)&&Text(u,"deletedAt").Length==0&&(!u.ContainsKey("active")||Yes(u,"active"))))
            throw new ApiProblemException(409,"LAST_FULL_ADMIN_REQUIRED","يجب إبقاء مدير مدرسة كامل فعال حتى لا تُقفل مساحة المدرسة.");
        // Historical validation uses read-only identity projections. Keep its
        // verified leaf edits as leaves: compacting two such edits into a whole
        // projected row would lose immutable photos/custom/account fields.
        store.AssertYearMediaCommit453(changes);
        await store.ApplyManyAsync(historicalImport452?changes:CompactStorageChanges(before,after,changes,keepStudentLeaves453:store.YearMediaProjection453),ct);
        await CheckChangedContacts682Async(db,tx,actor.SchoolId,before,after,changes,ct);
        if (roots.Contains("users"))
        {
            if(historicalImport452)await SyncHistoricalFamilyAccounts452Async(db,tx,actor,before,after,changes,ct);
            else await SyncService.SyncAccountsAsync(db,tx,actor.SchoolId,after,ct,previousSnapshot407:before);
        }
        await store.SaveAsync(actor.Revision + 1, ct);
    }
    private static async Task<JsonArray> RebaseUsageAsync(NpgsqlConnection db, NpgsqlTransaction tx, Actor actor, JsonObject before, JsonArray changes, long baseRevision, CancellationToken ct)
    {
        var result = changes.DeepClone().AsArray(); var counters = new List<(JsonObject Change, string Key)>();
        foreach (var c in result.OfType<JsonObject>()) {
            var p = c["path"]!.AsArray(); var key = p.Count == 2 && p[0]?.ToString() == "v12" && p[1]?.ToString() == "operationCount" ? "operationCount"
                : p.Count == 3 && p[0]?.ToString() == "v12" && p[1]?.ToString() == "schoolLicenseUsage" && p[2]?.ToString() is "trialUsed" or "licenseUsed" ? p[2]!.ToString() : "";
            if (key.Length > 0) counters.Add((c,key));
        }
        if (counters.Count == 0) return result;
        // Rebase additive usage only when every intervening revision is available
        // and no license identity/counter reset occurred. Never merge a new epoch.
        var epochChanged = false; var last = baseRevision;
        await using var cmd = Command(db,tx,"SELECT revision,changes::text FROM native_changes WHERE school_id=@school AND revision>@base ORDER BY revision LIMIT 10001", ("school",actor.SchoolId),("base",baseRevision));
        await using (var reader = await cmd.ExecuteReaderAsync(ct)) while (await reader.ReadAsync(ct)) {
            var revision = reader.GetInt64(0); if (revision != last+1 || revision-baseRevision > 10000) epochChanged = true; last = revision;
            foreach (var c in JsonNode.Parse(reader.GetString(1))!.AsArray().OfType<JsonObject>()) {
                var p = c["path"]!.AsArray().Select(n => n?.ToString() ?? "").ToArray();
                if (p.Length >= 2 && p[0] == "v12" && p[1] is "schoolLicense" or "schoolLicenseUsage") {
                    if (p.Length <= 2 || p.Length == 3 && p[2] is "licenseId" or "schoolId" or "code" or "payload") epochChanged = true;
                    if (p.Length == 3 && p[2] is "trialUsed" or "licenseUsed" && Number(c,"after",-1) < Number(c,"before",-1)) epochChanged = true;
                }
                if (p.SequenceEqual(new[] { "v12","operationCount" }) && Number(c,"after",-1) < Number(c,"before",-1)) epochChanged = true;
            }
        }
        if (last != actor.Revision) epochChanged = true;
        foreach (var (change,key) in counters) {
            if(!Yes(change,"afterExists")||!long.TryParse(Text(change,"after"),out var proposed)||proposed<0||proposed>9007199254740991L)
                throw new ApiProblemException(409,"OPERATION_CONFLICT","لا يمكن حذف عداد الاستهلاك أو استبداله بقيمة غير صحيحة.");
            if (!Yes(change,"beforeExists") || !Yes(change,"afterExists")) continue;
            var prior = Number(change,"before",-1); var next = Number(change,"after",-1); var currentNode = key == "operationCount" ? before["v12"]?[key] : before["v12"]?["schoolLicenseUsage"]?[key];
            if (!long.TryParse(currentNode?.ToString(),out var current) || prior < 0 || next < prior || current < 0 || next > 9007199254740991L) throw new ApiProblemException(409,"OPERATION_CONFLICT","تعذر إثبات عداد الاستهلاك الحالي.");
            if (current == prior) continue;
            if (epochChanged || current+next-prior > 9007199254740991L) throw new ApiProblemException(409,"OPERATION_CONFLICT","تعذر إثبات فترة الاستهلاك؛ لم يدمج مع ترخيص آخر.");
            change["before"] = current; change["after"] = current+next-prior;
        }
        return result;
    }
}
