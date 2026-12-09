using System.Text.Json.Nodes;

namespace SchoolManagement.SyncApi.Infrastructure;

internal sealed partial class NativeRules
{
    private static JsonObject AcademicScope401(JsonObject input)
    {
        if (input["compactValidation350"]?.ToString() != "true" || input["changes"] is not JsonArray { Count: > 0 } changes ||
            input["before"] is not JsonObject before || input["after"] is not JsonObject after ||
            before["users"] is not JsonArray oldUsers || after["users"] is not JsonArray newUsers)
            return input;
        static bool Academic(JsonNode? node) => node?["path"] is JsonArray { Count: > 0 } path &&
            path[0]?.ToString() is "classSubjects" or "classCurricula" or "staffYears" or "timetable" or "subjects" or "classes" or "gradeLevels292" or "periodTimes";
        var actorId = input["actor"]?["id"]?.ToString();
        static bool ManagerAlias431(JsonNode? role) => role?.ToString() is "admin" or "manager" or "schoolmanager" or "مدير" or "مديرالنظام" or "مديرالمدرسة";
        bool ActorRole431(JsonNode? node) => node?["path"] is JsonArray { Count: 3 } path && path[0]?.ToString()=="users" && path[1]?["id"]?.ToString()==actorId && path[2]?.ToString()=="role" && ManagerAlias431(node["before"]) && ManagerAlias431(node["after"]);
        static bool Keyed448(JsonArray path) => path.Count > 1 && path[1] is JsonObject key && !string.IsNullOrEmpty(key["id"]?.ToString());
        static bool Calendar448(JsonNode? node) => node?["path"] is JsonArray { Count: > 1 } path &&
            (path[0]?.ToString() == "lessonPeriods" && Keyed448(path) ||
             path[0]?.ToString() == "settings" && path.Count == 2 && path[1]?.ToString() is
                "schoolDayStart" or "lessonCount" or "weeklyPeriods" or "maxSubjectPerDay" or
                "lessonDurationMinutes" or "periodDuration" or "classDuration" or "breakAfterPeriod" or "breakMinutes" or
                "term1Start" or "term1End" or "term2Start" or "term2End" ||
             path[0]?.ToString() == "v12" && path.Count == 3 && path[1]?.ToString() == "schoolCalendar" &&
                path[2]?.ToString() is "weekend" or "dayStart" or "weekDays" or "weekStart" or
                    "breakAfter" or "breakMinutes" or "lessonMinutes" or "lessonsPerDay");
        static bool TermPair448(JsonNode? node) => node?["path"] is JsonArray { Count: > 1 } path && Keyed448(path) &&
            (path[0]?.ToString() == "years" && path.Count == 3 && path[2]?.ToString() == "termIds" ||
             path[0]?.ToString() == "terms" && (path.Count == 2 || path.Count == 3 && path[2]?.ToString() is
                "id" or "createdAt" or "createdBy" or "name" or "yearId" or "academicYearId" or "order" or
                "start" or "end" or "status" or "active" or "updatedAt" or "updatedBy") ||
             path[0]?.ToString() == "termStates" && (path.Count == 2 || path.Count == 3 && path[2]?.ToString() is
                "id" or "yearId" or "termId" or "term" or "status" or "updatedAt" or "updatedBy"));
        var academic = changes.Any(Academic);
        var calendar = changes.Any(Calendar448);
        bool Allowed(JsonNode? node) => Academic(node) || Calendar448(node) || ActorRole431(node) ||
            calendar && TermPair448(node) || node?["path"] is JsonArray { Count: > 0 } path &&
            (academic && path.Count == 2 && path[0]?.ToString() == "settings" && path[1]?.ToString() == "curriculumConfiguredScopes" ||
             path[0]?.ToString() == "v6AuditLog" || path.Count > 1 && path[0]?.ToString() == "v12" &&
             path[1]?.ToString() is "auditChain" or "operationLedger" or "academicStructureAudit292" or "notifications");
        if ((!academic && !calendar) || !changes.All(Allowed)) return input;

        // Academic validation does not edit accounts. Prove the complete account
        // image unchanged before trimming only other users' legacy permission
        // trees from the internal JS view. The authenticated actor retains every
        // permission; complete original records remain in the SQL transaction.
        var comparable=oldUsers;
        if(changes.Any(ActorRole431)) {
            comparable=oldUsers.DeepClone().AsArray();
            var prior=comparable.OfType<JsonObject>().SingleOrDefault(u=>u["id"]?.ToString()==actorId);
            var next=newUsers.OfType<JsonObject>().SingleOrDefault(u=>u["id"]?.ToString()==actorId);
            if(prior is null||next is null||!ManagerAlias431(prior["role"])||!ManagerAlias431(next["role"]))return input;
            prior["role"]=next["role"]?.DeepClone();
        }
        if (!JsonNode.DeepEquals(comparable, newUsers))
            throw new ApiProblemException(409, "BUSINESS_RULE_REJECTED", "تعديل التعريف الأكاديمي لا يغيّر الحسابات أو صلاحياتها.");
        if (string.IsNullOrEmpty(actorId)) return input;
        var ids = new HashSet<string>(StringComparer.Ordinal);
        foreach (var item in oldUsers)
            if (item is not JsonObject user || string.IsNullOrEmpty(user["id"]?.ToString()) ||
                !ids.Add(user["id"]!.ToString())) return input;
        if (!ids.Contains(actorId)) return input;

        // Do not allocate permission trees just to discard them. Retain every
        // identity and non-legacy right, every actor field and every business row.
        static bool PermissionTree448(string name) => name is "permissions" or "v12Permissions" or "permissionsV1393T";
        JsonObject Image448(JsonObject image)
        {
            var result = new JsonObject();
            foreach (var (key, value) in image)
            {
                if (key != "users") { result[key] = value?.DeepClone(); continue; }
                var users = new JsonArray();
                foreach (var user in image["users"]!.AsArray().OfType<JsonObject>())
                {
                    var account = new JsonObject();
                    var actor = user["id"]!.ToString() == actorId;
                    foreach (var (name, body) in user)
                        if (actor || !PermissionTree448(name)) account[name] = body?.DeepClone();
                    users.Add(account);
                }
                result[key] = users;
            }
            return result;
        }
        var view = new JsonObject();
        foreach (var (key, value) in input)
            view[key] = key is "before" or "after" ? Image448(value!.AsObject()) : value?.DeepClone();
        return view;
    }
}
