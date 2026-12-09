using System.Text.Json.Nodes;

namespace SchoolManagement.SyncApi.Infrastructure;

internal sealed partial class NativeRules
{
    // These closed domains authorize the acting user, not a recipient's legacy
    // permission tree. Keep all identities, actor rights, business images and
    // deltas. Only equal, unrelated permission copies leave this private Jint
    // view. The SQL images, wire originals and receipt hashes remain unchanged.
    private static JsonObject OperationalAccountScope461(JsonObject input)
    {
        if (input["compactValidation350"]?.ToString() != "true" ||
            input["changes"] is not JsonArray { Count: > 0 } changes ||
            input["before"] is not JsonObject before || input["after"] is not JsonObject after ||
            before["users"] is not JsonArray oldUsers || after["users"] is not JsonArray newUsers ||
            !JsonNode.DeepEquals(oldUsers, newUsers)) return input;
        var actorId = input["actor"]?["id"]?.ToString();
        if (string.IsNullOrEmpty(actorId)) return input;
        var ids = new HashSet<string>(StringComparer.Ordinal);
        foreach (var item in oldUsers)
            if (item is not JsonObject user || string.IsNullOrEmpty(user["id"]?.ToString()) ||
                !ids.Add(user["id"]!.ToString())) return input;
        if (!ids.Contains(actorId)) return input;

        var settings = new HashSet<string>(StringComparer.Ordinal)
        {
            "schoolName", "schoolNameEn", "schoolProfile", "schoolLogo", "logo", "address", "phone", "email",
            "website", "header", "licenseNo", "ownershipName", "academicYearLabel", "educationOffice",
            "ministry", "principalName", "deputyName", "socialWorkerName", "village", "street",
            "postalCode", "addressDetails", "countryId", "governorateId", "directorateId", "uzlaId",
            "countryName", "governorateName", "directorateName", "uzlaName", "timezone",
            "attendancePolicy", "staffAttendancePolicy", "notificationClearedBefore312",
            "classCapacity", "allowWithoutBirthCertificate", "allowNewAnyGrade", "requireGuardianPhone",
            "requireTransferDocuments", "strictStudentName"
        };
        var transport = new HashSet<string>(StringComparer.Ordinal)
        {
            "transportPolicies292", "routeStops292", "transportRequests292", "transportWaitlist292",
            "transportHistory292", "transportTrips292", "transportTripEvents292", "vehicleMaintenance292",
            "fuelTransactions292", "vehicleDocuments292", "vehicleIncidents292", "transportGps292",
            "buses", "routes", "transportAssignments"
        };
        var primary = false;var settingsPrimary463=false;var structural463=false;
        // This selector forbids user/role edits, financial effects and movements.
        // Equal users and the complete acting account were proved above.
        if (InventorySettingsShape463.Matches(changes)) primary = true;
        else foreach (var item in changes)
        {
            if (item is not JsonObject change || change["path"] is not JsonArray { Count: > 0 } path ||
                path[0] is not JsonValue rootValue || !rootValue.TryGetValue<string>(out var root)) return input;
            if (root == "settings" && path.Count >= 2 && path[1] is JsonValue settingValue &&
                settingValue.TryGetValue<string>(out var setting) && settings.Contains(setting))
            { primary = true;settingsPrimary463=true; continue; }
            if (root is "academicStages292" or "gradeLevels292" or "classes")
            { structural463=true; continue; }
            if (root == "bookDistributions" || transport.Contains(root))
            { primary = true; continue; }
            // Financial effects still pass every invoice, stock, transport,
            // journal and idempotency guard with the complete business rows.
            if (root is "invoices" or "financialVouchers" or "payments" or "expenses" or
                "salaryTransactions" or "bookPurchases" or "v6AuditLog" or "announcements") continue;
            if (root == "v12" && path.Count >= 2 && path[1] is JsonValue extensionValue &&
                extensionValue.TryGetValue<string>(out var extension))
            {
                if (extension == "schoolProfile") { primary = true; continue; }
                if (extension is "notifications" or "operationLedger" or "auditChain" or "journalEntries" or
                    "journalLines" or "installmentPlans" or "operationCount" or "schoolLicenseUsage") continue;
            }
            // In particular, account/role changes, portal decisions, grades,
            // registration and year transitions require their own exact scope.
            return input;
        }
        if (!primary || structural463&&!settingsPrimary463) return input;
        static bool PermissionTree(string name) => name is "permissions" or "v12Permissions" or "permissionsV1393T";
        JsonObject Image(JsonObject image)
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
                        if (actor || !PermissionTree(name)) account[name] = body?.DeepClone();
                    users.Add(account);
                }
                result[key] = users;
            }
            return result;
        }
        var view = new JsonObject();
        foreach (var (key, value) in input)
            view[key] = key is "before" or "after" ? Image(value!.AsObject()) : value?.DeepClone();
        return view;
    }
}
