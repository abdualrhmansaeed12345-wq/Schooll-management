using System.Text.Json.Nodes;

namespace SchoolManagement.SyncApi.Services;

internal sealed partial class NativeSyncService
{
    // These guards authorize the complete actor and read other accounts only
    // as unchanged identities. Family/portal decisions are deliberately absent:
    // their personal-student scope can consult another account's permissions.
    private static bool NativeAdministrativeActorRead445(JsonArray changes)
    {
        var domain=false;var academic=false;var subjectLink=false;
        var calendar=false;var termPair=false;var curriculumScope=false;
        static bool Keyed448(JsonArray path) => path.Count > 1 && path[1] is JsonObject key && !string.IsNullOrEmpty(key["id"]?.ToString());
        foreach(var item in changes)
        {
            if(item is not JsonObject c||c["path"] is not JsonArray {Count:>0} p)return false;
            var root=p[0]?.ToString();
            if(root is "staffYears" or "classCurricula" or "classSubjects" or "timetable" or "floorAssignments")
            {
                if(p.Count<2||p[1] is not JsonObject key||string.IsNullOrEmpty(key["id"]?.ToString()))return false;
                domain=true;academic=true;continue;
            }
            // The assignment core maintains these two subject links alongside
            // its keyed assignment and matching audit. Other subject edits use
            // the original full read and retain every existing guard.
            if(root=="subjects"&&p.Count==3&&p[1] is JsonObject subject&&
               !string.IsNullOrEmpty(subject["id"]?.ToString())&&p[2]?.ToString() is "yearIds" or "branchIds")
            {subjectLink=true;continue;}
            if(root is "settings" or "v12"&&p.Count==3&&p[1]?.ToString()=="schoolProfile"&&
               p[2]?.ToString() is "name" or "schoolName" or "nameEn" or "phone" or "whatsapp" or "email" or "website" or "address" or "header" or
                   "portalPhone" or "portalEmail" or "portalAddress" or "portalContactNote" or "licenseNo" or "ownershipName" or "educationOffice" or
                   "ministry" or "principalName" or "deputyName" or "socialWorkerName" or "village" or "street" or "postalCode" or "addressDetails" or
                   "notes" or "countryName" or "governorateName" or "directorateName" or "uzlaName")
            {domain=true;continue;}
            if(root=="v12"&&p.Count==3&&p[1]?.ToString()=="schoolCalendar"&&
               p[2]?.ToString() is "weekend" or "dayStart" or "weekDays" or "weekStart" or "breakAfter" or "breakMinutes" or "lessonMinutes" or "lessonsPerDay")
            {domain=true;calendar=true;continue;}
            if(root=="lessonPeriods"&&Keyed448(p) ||
               root=="settings"&&p.Count==2&&p[1]?.ToString() is
                   "schoolDayStart" or "lessonCount" or "weeklyPeriods" or "maxSubjectPerDay" or
                   "lessonDurationMinutes" or "periodDuration" or "classDuration" or "breakAfterPeriod" or "breakMinutes" or
                   "term1Start" or "term1End" or "term2Start" or "term2End")
            {domain=true;calendar=true;continue;}
            if(root=="settings"&&p.Count==2&&p[1]?.ToString()=="curriculumConfiguredScopes")
            {curriculumScope=true;continue;}
            // saveTermPair accompanies calendar saves. Keep this projection
            // closed to keyed term rows and the exact year link it maintains.
            // Term replay and matching audit guards still validate every value.
            if(Keyed448(p)&&
               (root=="years"&&p.Count==3&&p[2]?.ToString()=="termIds" ||
                root=="terms"&&(p.Count==2||p.Count==3&&p[2]?.ToString() is
                    "id" or "createdAt" or "createdBy" or "name" or "yearId" or "academicYearId" or "order" or
                    "start" or "end" or "status" or "active" or "updatedAt" or "updatedBy") ||
                root=="termStates"&&(p.Count==2||p.Count==3&&p[2]?.ToString() is
                    "id" or "yearId" or "termId" or "term" or "status" or "updatedAt" or "updatedBy")))
            {termPair=true;continue;}
            if(root=="v6AuditLog")continue;
            if(root=="v12"&&p.Count>1&&p[1]?.ToString() is "academicStructureAudit292" or "operationLedger" or "notifications" or "auditChain" or "operationCount" or "schoolLicenseUsage")continue;
            return false;
        }
        return domain&&(!subjectLink||academic)&&(!curriculumScope||academic)&&(!termPair||calendar);
    }
}
