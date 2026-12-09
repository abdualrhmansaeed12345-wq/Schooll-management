using System.Reflection;
using System.Text.Json.Nodes;

internal static class NotificationAnnouncementGateChecks461
{
    internal static (int Passed, int Failed) Run(Assembly assembly, JsonObject future)
    {
        var passed = 0; var failed = 0;
        var type = assembly.GetType("SchoolManagement.SyncApi.Services.NativeSyncService", true)!;
        var gate = type.GetMethod("NotificationClearAnnouncementGroup461", BindingFlags.NonPublic | BindingFlags.Static)
            ?? throw new Exception("NotificationClearAnnouncementGroup461 is missing from the real connector assembly.");
        var validate = type.GetMethod("ValidateFinancial", BindingFlags.NonPublic | BindingFlags.Static)!;
        bool Shape(JsonArray changes) => (bool)gate.Invoke(null, new object[] { changes })!;
        string? Domain(JsonArray changes)
        {
            try { validate.Invoke(null, new object[] { future["before"]!, future["after"]!, changes, false, false }); return null; }
            catch (TargetInvocationException error)
            {
                var cause = error.InnerException!;
                return cause.GetType().GetProperty("Code", BindingFlags.Public | BindingFlags.NonPublic | BindingFlags.Instance)?.GetValue(cause)?.ToString() ?? cause.GetType().Name;
            }
        }
        void Check(string name, bool ok) { Console.WriteLine((ok ? "PASS " : "FAIL ") + name); if (ok) passed++; else failed++; }
        JsonArray Copy() => future["changes"]!.DeepClone().AsArray();
        static bool Audit(JsonNode? node) => node?["path"]?[0]?.ToString() == "v12" && node?["path"]?[1]?.ToString() == "operationLedger";
        static bool Cutoff(JsonNode? node) => node?["path"]?[0]?.ToString() == "settings";
        var valid = Copy(); var original = valid.ToJsonString();
        Check("complete cutoff audit plus announcement tombstones passes narrow connector shape gate", Shape(valid));
        Check("valid announcement clear passes existing native domain gate", Domain(valid) is null);
        Check("connector shape and domain checks preserve every original change", original == valid.ToJsonString());
        void Rejected(string name, Action<JsonArray> alter)
        {
            var changes = Copy(); alter(changes); var original = changes.ToJsonString();
            Check(name + " retains DOMAIN_GUARD_NOT_PORTED", !Shape(changes) && Domain(changes) == "DOMAIN_GUARD_NOT_PORTED" && original == changes.ToJsonString());
        }
        Rejected("missing clear audit", x => x.Remove(x.First(Audit)));
        Rejected("missing cutoff", x => x.Remove(x.First(Cutoff)));
        Rejected("duplicate clear audit", x => x.Add(x.First(Audit)!.DeepClone()));
        Rejected("duplicate cutoff", x => x.Add(x.First(Cutoff)!.DeepClone()));
        Rejected("legacy audit does not enable announcement writes", x => x.First(Audit)!["after"]!["after"]!["mode"] = "legacy");
        Rejected("other ledger kind", x => x.First(Audit)!["after"]!["kind"] = "other");
        Rejected("other ledger action", x => x.First(Audit)!["after"]!["action"] = "beginYear");
        Rejected("missing declared future exceptions", x => x.First(Audit)!["after"]!["after"]!.AsObject().Remove("futureNotificationIds"));
        foreach (var field in new[] { "title", "body", "createdAt", "recipients" })
            Rejected("announcement " + field + " edit", x => x.Add(new JsonObject {
                ["path"] = new JsonArray("announcements", new JsonObject { ["id"] = "FUTURE-ANNOUNCEMENT" }, field),
                ["beforeExists"] = false, ["afterExists"] = true, ["after"] = "injected" }));
        Rejected("announcement row creation", x => x.Add(new JsonObject {
            ["path"] = new JsonArray("announcements", new JsonObject { ["id"] = "NEW-ANNOUNCEMENT" }),
            ["beforeExists"] = false, ["afterExists"] = true, ["after"] = new JsonObject { ["id"] = "NEW-ANNOUNCEMENT" } }));
        Rejected("announcement row deletion", x => x.Add(new JsonObject {
            ["path"] = new JsonArray("announcements", new JsonObject { ["id"] = "ORDINARY-ANNOUNCEMENT" }),
            ["beforeExists"] = true, ["before"] = new JsonObject { ["id"] = "ORDINARY-ANNOUNCEMENT" }, ["afterExists"] = false }));
        Rejected("announcement collection replacement", x => x.Add(new JsonObject {
            ["path"] = new JsonArray("announcements"), ["beforeExists"] = true, ["afterExists"] = true, ["after"] = new JsonArray() }));
        Rejected("tombstone removal", x => x.First(c => c?["path"]?[0]?.ToString() == "announcements")!["afterExists"] = false);
        Rejected("malformed compound row selector", x => x.First(c => c?["path"]?[0]?.ToString() == "announcements")!["path"]![1]!["unexpected"] = true);
        Rejected("unrelated account update in same group", x => x.Add(new JsonObject {
            ["path"] = new JsonArray("users", new JsonObject { ["id"] = "TU1" }, "phone"),
            ["beforeExists"] = false, ["afterExists"] = true, ["after"] = "123" }));
        Rejected("unrelated school setting in same group", x => x.Add(new JsonObject {
            ["path"] = new JsonArray("settings", "schoolName"), ["beforeExists"] = false, ["afterExists"] = true, ["after"] = "Injected" }));
        var announcementOnly = new JsonArray(valid.Where(x => x?["path"]?[0]?.ToString() == "announcements").Select(x => x!.DeepClone()).ToArray());
        var remainder = new JsonArray(valid.Where(x => x?["path"]?[0]?.ToString() != "announcements").Select(x => x!.DeepClone()).ToArray());
        Check("announcement-only prepared part cannot independently enter the domain", !Shape(announcementOnly) && Domain(announcementOnly) == "DOMAIN_GUARD_NOT_PORTED");
        Check("cutoff-only prepared part cannot grant announcement access", !Shape(remainder));
        var assembled = new JsonArray(announcementOnly.Concat(remainder).Select(x => x!.DeepClone()).ToArray());
        Check("complete assembled parts are recognized independent of part ordering", Shape(assembled) && Domain(assembled) is null);
        return (passed, failed);
    }
}