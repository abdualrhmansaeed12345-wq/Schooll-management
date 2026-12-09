using System.Text.Json.Nodes;

namespace SchoolManagement.SyncApi.Services;

internal sealed partial class NativeSyncService
{
    private static void ValidateNewSchoolDomains(JsonObject source)
    {
        var definitions=new HashSet<string>(new[]{"accounts","currencies","financialAccounts","suppliers"},StringComparer.Ordinal);
        foreach(var table in FinancialCollections.Except(definitions).Concat(new[]{"inventory","bookIssues","yearClosings","yearReopenings","inventoryCarryForwards"}))
            if(Rows(source,table).Any()||NestedRows(source,table).Any())
                throw new Infrastructure.ApiProblemException(409,"REGISTER_UNSUPPORTED_EXISTING_DOMAIN","إنشاء المساحة الجديدة لا ينقل المستندات المالية أو الإقفال القائم؛ أنشئ مساحة فارغة أو استخدم النقل المتحقق: "+table);
        if(Rows(source,"financialAccounts").Any(r=>Money(r["openingBalance"]??JsonValue.Create(0))!=0))
            throw new Infrastructure.ApiProblemException(409,"REGISTER_UNSUPPORTED_OPENING_BALANCE","الرصيد الافتتاحي القائم يحتاج مسار النقل المتحقق؛ لم تُنشأ نسخة مالية بديلة.");
        foreach(var field in new[]{"periods","partners","contributions","distributions","adminSupplies","analytics"})
            if((source["v12"]?["ledger250"]?[field] as JsonArray??[]).Count>0)
                throw new Infrastructure.ApiProblemException(409,"REGISTER_UNSUPPORTED_EXISTING_DOMAIN","سجلات الدليل المالي القائمة تحتاج النقل المتحقق: "+field);
    }
    // These are empty arrays emitted by the ORIGINAL APK 503 module init()
    // routines, even when the user has not created a business operation. They
    // are deliberately separate from SupportedNativeRoots: only absent -> []
    // is authorized here; real records retain their existing domain guards.
    private static readonly HashSet<string> ModuleEmptyInitializationPaths506 = new(StringComparer.Ordinal) {
        // inventory-management292-core.js: TABLES and init(), lines 6, 22-24.
        "inventoryPolicies292","inventoryCategories292","inventoryUnits292","warehousePermissions292",
        "supplierItemPrices292","purchaseRequests292","purchaseOrders292","goodsReceipts292",
        "inventoryMovements292","inventoryReservations292","inventoryCounts292","inventoryRequests292","studentItemDeliveries292",
        // transport-management292-core.js: TABLES and init(), lines 6, 19-21.
        "transportPolicies292","routeStops292","transportRequests292","transportWaitlist292",
        "transportHistory292","transportTrips292","transportTripEvents292","vehicleMaintenance292",
        "fuelTransactions292","vehicleDocuments292","vehicleIncidents292","transportGps292",
        // financial-management292-core.js: TABLES and init(), lines 9, 48-54.
        "financialPolicies292","financialCostCenters292","financialApprovals292","cashSessions292",
        "bankReconciliations292","financialTransfers292","financialAttachments292",
        // inventory init() and erp-core.js init(), lines 107-109.
        "schoolBooks","schoolWarehouses","suppliers","bookPurchases","bookDistributions","lessonPlans",
        // The remaining module init() paths are source-proven empty lists,
        // not their populated defaults, settings objects, or audit records.
        "studentAttachments292", // student-attachments292-core.js:381.
        "terms","gradeLevels292","v12.academicStructureAudit292", // academic-structure292-core.js:88-89.
        "v12.branches250", // branches250-core.js:4.
        "v12.onlinePaymentRequests", // online-registration-core.js:15.
        "feePlans","feeRangePlans", // fee-settings292-core.js:20.
        "staffAttendanceDays","staffDeductions" // staff-attendance-v56-core.js:4.
    };
    private static readonly HashSet<string> EmptyInitializationPaths = new(new[] {
        "academicStages292",
        // The first academic-year wizard initializes these absent lists only.
        // EmptyInitialization still rejects records, edits and deletions.
        "certificates","historicalResultImports","permissionAudit","deletedYears",
        // The year wizard emits these absent-to-empty initializers separately
        // from its atomic year graph. This does not authorize record mutations.
        "officialResultImports","examSchedules","termExamSchedules","examResults","homework","homeworkAssignments","promotions","teacherAssignments","yearSnapshots","yearTransitions","classFees",
        "branches","schoolLibrary","libraryLoans","schoolSupplies","supplyMovements","examSeats","radioSegments","radioPrograms","guardianLinks","purchaseReturns","studentInvoiceReturns","stockTransfers","stockAdjustments","bookPriceRules","studentLifecycle292","studentNotes292","studentHealth292","studentPrivacy292","inventoryOpeningBalances","schoolAssets","gradeChangeLog","openingBalances","academicHistory",
        "v12.yearClosingReports","v12.yearReopenings","v12.inventoryCarryForwards",
        // Creating an absent empty list has no financial effect. Non-empty fee
        // policies, audits and installment schedules still require their guards.
        "v12.feeSettingsAudit292","v12.feePolicies250","v12.installmentPlans","v12.registrationPeriods","v12.registrationRequests",
        // 503: legacy desktop/Android first-school setup creates these as nested
        // empty v12 collections. This exemption permits absent -> [] only.
        // Populated exam schedules, assessment records and deletions must still
        // pass their proper academic-domain validators (or fail closed).
        "v12.examSchedules","v12.termExamSchedules","v12.examResults",
        "v12.homework","v12.homeworkAssignments","v12.promotions",
        "v12.teacherAssignments",
        // First-school setup also emits an absent -> [] school holiday list.
        // This is NOT permission to create, change or delete holiday records:
        // such operations continue to fail with DOMAIN_GUARD_NOT_PORTED until
        // the actual calendar-domain rules are ported and verified.
        "v12.holidays",
        // Android 13.10.311/503 initializes the following legacy v12 arrays
        // on a brand-new school. The 503 APK sets each to [] in its local
        // bootstrap. Only absent -> [] is accepted here: real textbook/issue,
        // grade, attendance, finance and audit records remain guard-protected.
        "v12.textbooks","v12.bookIssues",
        "v12.attendanceSubmissions","v12.gradeSubmissions","v12.unlockRequests",
        "v12.dataChangeRequests","v12.appointments","v12.leaveRequests",
        "v12.notifications","v12.readReceipts","v12.auditChain",
        "v12.journalEntries","v12.journalLines",
        // Additional empty lists emitted by the ORIGINAL 503 startup
        // initializers, including the Android-only local queue shells. This
        // does not authorize appending records to unported domains.
        "studentDocuments","studentDiscounts","permissionRequests","schoolNotifications","v6NotifiedAbsenceKeys","districts","uzlahs",
        "v12.voidedInvoices","v12.staffPunches","v12.staffPunchQueue","v12.complaintQueue","v12.legacyNotificationArchive","v12.guideReads",
        // Populated lookup definitions have their own bounded full-admin
        // validator; these entries only publish the empty-list capability.
        "v12.qualifications","v12.schoolStages","v12.sections","bellSchedule","lessonTimes",
        // V60's initializer creates these empty lists when issuing a receipt.
        // This permits only absent -> empty, never a document in these domains.
        "v12.complaints","v12.suggestions","v12.yearClosings"
    }.Concat(ModuleEmptyInitializationPaths506),StringComparer.Ordinal);
    private static bool EmptyInitialization(JsonObject change)
    {
        var path=change["path"] as JsonArray;
        if(path is null || path.Count is not (1 or 2) || path.Any(n=>n is not JsonValue) ||
            change["after"] is not JsonArray { Count: 0 })return false;
        var key=string.Join('.',path.Select(n=>n!.ToString()));
        if(!EmptyInitializationPaths.Contains(key))return false;
        // Do not infer "absent" from an omitted/null/string flag on the new
        // module paths. JsonDelta still checks the stored preimage, so this
        // cannot clear an existing collection or conceal a stale update.
        if(ModuleEmptyInitializationPaths506.Contains(key))return
            path.All(segment=>segment is JsonValue value && value.TryGetValue<string>(out _)) &&
            path.Select(segment=>segment!.ToString()).SequenceEqual(key.Split('.')) &&
            change["beforeExists"] is JsonValue before && before.TryGetValue<bool>(out var beforeExists) && !beforeExists &&
            change["afterExists"] is JsonValue after && after.TryGetValue<bool>(out var afterExists) && afterExists;
        return !Yes(change,"beforeExists") && Yes(change,"afterExists");
    }
}
