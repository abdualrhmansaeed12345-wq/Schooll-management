using System.Reflection;
using System.Text.Json.Nodes;

// Invoke the real compiled server guards, not mocks. These are regression
// contracts only: nothing is written to any school or production database.
var ruleType = Type.GetType(
    "SchoolManagement.SyncApi.Infrastructure.NativeRules, SchoolManagement.SyncApi",
    throwOnError: true)!;
const BindingFlags flags = BindingFlags.NonPublic | BindingFlags.Static;
var notifications = ruleType.GetMethod("YearNotificationBodies432", flags)
    ?? throw new Exception("Production year notification guard not found");
var roles = ruleType.GetMethod("YearProtectedRoleAlias447", flags)
    ?? throw new Exception("Production system-role guard not found");
var checks = 0;
void Assert(bool condition, string message)
{
    if (!condition) throw new Exception(message);
    checks++;
}
void RunNotifications(JsonObject prior, JsonObject actual) =>
    notifications.Invoke(null, new object[] { prior, actual });
void RejectNotifications(JsonObject prior, JsonObject actual, string caseName)
{
    try { RunNotifications(prior, actual); }
    catch (TargetInvocationException ex) when (ex.InnerException is not null)
    {
        Assert(ex.InnerException.Message.Contains("دورة السنة تؤرشف التنبيهات السابقة", StringComparison.Ordinal),
            "Wrong notification error for " + caseName + ": " + ex.InnerException.Message);
        return;
    }
    throw new Exception("Tampered notification accepted: " + caseName);
}
int RoleAlias(JsonArray oldUsers, JsonArray newUsers) =>
    (int)(roles.Invoke(null, new object[] { oldUsers, newUsers })
        ?? throw new Exception("No role result"));
void RejectRoles(JsonArray oldUsers, JsonArray newUsers, string caseName)
{
    try { _ = RoleAlias(oldUsers, newUsers); }
    catch (TargetInvocationException ex) when (ex.InnerException is not null)
    {
        checks++;
        return;
    }
    throw new Exception("Unexpected role upgrade accepted: " + caseName);
}

// Year creation/closing may mark archival metadata but cannot rewrite a
// recipient, source, content or original notification in either namespace.
var source = JsonNode.Parse("""
{
  "announcements": [
    {"id":"A1","sourceType":"year","type":"notice","yearId":"Y1","createdAt":"2025-09-01","recipientId":"PARENT1","body":"original","deletedAt":null}
  ],
  "v12": {
    "notifications": [
      {"id":"N1","sourceType":"attendance","type":"absence","yearId":"Y1","createdAt":"2025-09-02","userId":"GUARDIAN2","body":"original","deletedAt":null}
    ]
  }
}
""")!.AsObject();
source["announcements"]![0]!["body"] = new string('A', 128 * 1024);
source["v12"]!["notifications"]![0]!["body"] = new string('B', 128 * 1024);
var sourceJson = source.ToJsonString();
var actual = (JsonObject)source.DeepClone();
actual["announcements"]![0]!["deletedAt"] = "2026-11-22T00:00:00Z";
actual["v12"]!["notifications"]![0]!["deletedBy"] = "SYSTEM";
var originalActualJson = actual.ToJsonString();
var projectedBefore = (JsonObject)source.DeepClone();
var projectedAfter = (JsonObject)actual.DeepClone();
RunNotifications(projectedBefore, projectedAfter);
Assert(projectedBefore["announcements"]![0]!["body"] is null &&
       projectedAfter["announcements"]![0]!["body"] is null, "Archived announcement payload was not elided");
Assert(projectedBefore["v12"]!["notifications"]![0]!["body"] is null &&
       projectedAfter["v12"]!["notifications"]![0]!["body"] is null, "Archived notification payload was not elided");
Assert(projectedAfter["announcements"]![0]!["deletedAt"]?.ToString() == "2026-11-22T00:00:00Z",
    "Legitimate archive metadata was discarded");
Assert(projectedAfter["v12"]!["notifications"]![0]!["deletedBy"]?.ToString() == "SYSTEM",
    "Legitimate archive actor was discarded");
Assert(source.ToJsonString() == sourceJson && actual.ToJsonString() == originalActualJson,
    "Original historical school documents were modified by projection");
Assert(projectedBefore.ToJsonString().Length < sourceJson.Length / 4,
    "Large immutable bodies were retained in year replay");

// Never silently ignore recipient or source changes, even when an archival
// marker is updated at the same time.
var recipientChange = (JsonObject)actual.DeepClone();
recipientChange["announcements"]![0]!["recipientId"] = "ANOTHER_USER";
RejectNotifications((JsonObject)source.DeepClone(), recipientChange, "announcement recipient");
var notificationChange = (JsonObject)actual.DeepClone();
notificationChange["v12"]!["notifications"]![0]!["body"] = "tampered";
RejectNotifications((JsonObject)source.DeepClone(), notificationChange, "notification body");
var newField = (JsonObject)actual.DeepClone();
newField["announcements"]![0]!["silentPolicyOverride"] = true;
RejectNotifications((JsonObject)source.DeepClone(), newField, "unexpected field");
var duplicate = (JsonObject)actual.DeepClone();
duplicate["announcements"]!.AsArray().Add(duplicate["announcements"]![0]!.DeepClone());
RejectNotifications((JsonObject)source.DeepClone(), duplicate, "duplicate identity");

// The historical system admin's one legacy role spelling can normalize,
// but an active branch manager, a second account or any other account field
// may not be elevated as a side effect of creating a school year.
var beforeUsers = JsonNode.Parse("""
[
 {"id":"U1","username":"admin","role":"مدير","active":true,"isFullAdmin":true,"branchId":"","permissions":{"settings":true}},
 {"id":"U2","username":"branch.manager","role":"مدير","active":true,"isFullAdmin":false,"branchId":"BOYS","permissions":{"settings":false}}
]
""")!.AsArray();
var adminNormalized = (JsonArray)beforeUsers.DeepClone();
adminNormalized[0]!["role"] = "admin";
Assert(RoleAlias(beforeUsers, (JsonArray)beforeUsers.DeepClone()) == -1, "An unchanged user list falsely became a role change");
Assert(RoleAlias(beforeUsers, adminNormalized) == 0, "Only the original full admin alias was incorrectly denied");
var branchUpgraded = (JsonArray)beforeUsers.DeepClone();
branchUpgraded[1]!["role"] = "admin";
RejectRoles(beforeUsers, branchUpgraded, "branch manager elevation");
var extraChange = (JsonArray)adminNormalized.DeepClone();
extraChange[0]!["permissions"]!["settings"] = false;
RejectRoles(beforeUsers, extraChange, "permission mutation alongside alias");
var twoChanges = (JsonArray)adminNormalized.DeepClone();
twoChanges[1]!["role"] = "admin";
RejectRoles(beforeUsers, twoChanges, "multiple role changes");
var changedIdentity = (JsonArray)adminNormalized.DeepClone();
changedIdentity[0]!["username"] = "admin2";
RejectRoles(beforeUsers, changedIdentity, "system admin username change");

Console.WriteLine($"PASS: {checks} real SyncApi year/notification/account integrity assertions; no school data modified.");
