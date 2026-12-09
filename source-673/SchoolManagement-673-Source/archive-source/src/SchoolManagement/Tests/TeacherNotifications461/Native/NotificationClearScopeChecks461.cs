using System.Diagnostics;
using System.Reflection;
using System.Text.Json;
using System.Text.Json.Nodes;
using Jint;

internal static class NotificationClearScopeChecks461
{
    internal static (int Passed, int Failed) Run(object rules, Type type, JsonObject small, JsonObject future, JsonObject legacy, JsonObject load)
    {
        var passed = 0; var failed = 0;
        var project = type.GetMethod("NotificationClearScope461", BindingFlags.Static | BindingFlags.NonPublic)
            ?? throw new Exception("NotificationClearScope461 source must be included before running these checks.");
        var sources = (Prepared<Acornima.Ast.Script>[])type.GetField("_sources", BindingFlags.Instance | BindingFlags.NonPublic)!.GetValue(rules)!;
        var json = new JsonSerializerOptions { Encoder = System.Text.Encodings.Web.JavaScriptEncoder.UnsafeRelaxedJsonEscaping };
        string Wire(JsonNode value) => value.ToJsonString(json);
        JsonObject Copy(JsonObject value) => value.DeepClone().AsObject();
        JsonObject Scope(JsonObject value) => (JsonObject)project.Invoke(null, new object[] { value })!;
        void Check(string name, bool ok) { Console.WriteLine((ok ? "PASS " : "FAIL ") + name); if (ok) passed++; else failed++; }
        (JsonObject? Result, string? Error, long Milliseconds) Raw(JsonObject input)
        {
            var sw = Stopwatch.StartNew();
            try
            {
                var engine = new Engine(options => options.LimitMemory(320L * 1024 * 1024)
                    .TimeoutInterval(TimeSpan.FromSeconds(12)).MaxStatements(12_000_000).LimitRecursion(100));
                engine.Execute("globalThis.window=globalThis;globalThis.__nativeMicrotasks346=[];globalThis.queueMicrotask=f=>__nativeMicrotasks346.push(f);globalThis.structuredClone=x=>x===undefined?undefined:JSON.parse(JSON.stringify(x));");
                foreach (var source in sources) engine.Execute(source);
                engine.SetValue("__scopeInput461", Wire(input));
                var result = JsonNode.Parse(engine.Evaluate("JSON.stringify(SchoolNativeApi337.validate(JSON.parse(__scopeInput461)))").AsString())!.AsObject();
                engine.Execute("while(__nativeMicrotasks346.length)__nativeMicrotasks346.shift()();");
                return (result, null, sw.ElapsedMilliseconds);
            }
            catch (Exception error) { return (null, error.Message, sw.ElapsedMilliseconds); }
        }
        bool Equal((JsonObject? Result, string? Error, long Milliseconds) a, (JsonObject? Result, string? Error, long Milliseconds) b) =>
            a.Result is not null && b.Result is not null ? JsonNode.DeepEquals(a.Result, b.Result) : a.Error is not null && a.Error == b.Error;
        JsonArray Notices(JsonObject input, string side) => input[side]!["v12"]!["notifications"]!.AsArray();
        JsonObject Audit(JsonObject input) => input["after"]!["v12"]!["operationLedger"]!.AsArray().Last()!.AsObject();
        void SyncAudit(JsonObject input)
        {
            var audit = Audit(input);
            input["changes"]!.AsArray().OfType<JsonObject>().Single(c => c["path"]?.AsArray().Count == 3 &&
                c["path"]![0]?.ToString() == "v12" && c["path"]![1]?.ToString() == "operationLedger")["after"] = audit.DeepClone();
        }
        void SetNoticeField(JsonObject input, string id, string field, JsonNode? value)
        {
            var before = Notices(input, "before").OfType<JsonObject>().Single(row => row["id"]?.ToString() == id);
            var after = Notices(input, "after").OfType<JsonObject>().Single(row => row["id"]?.ToString() == id);
            after[field] = value?.DeepClone();
            var path = new JsonArray("v12", "notifications", new JsonObject { ["id"] = id }, field);
            var changes = input["changes"]!.AsArray();
            var change = changes.OfType<JsonObject>().SingleOrDefault(c => JsonNode.DeepEquals(c["path"], path));
            if (change is null)
            {
                change = new JsonObject { ["path"] = path, ["beforeExists"] = before.ContainsKey(field),
                    ["before"] = before[field]?.DeepClone(), ["afterExists"] = true, ["after"] = value?.DeepClone() };
                changes.Add(change);
            }
            else { change["afterExists"] = true; change["after"] = value?.DeepClone(); }
        }

        var original = Wire(small); var view = Scope(small);
        Check("compact clear chooses a private bounded notice view", !ReferenceEquals(view, small) && Notices(view, "before").Count == 0 && Notices(view, "after").Count == 0);
        Check("scope never mutates caller originals", Wire(small) == original);
        foreach (var key in new[] { "actor", "changes", "operationId", "compactValidation350" })
            Check("complete root evidence retained: " + key, JsonNode.DeepEquals(view[key], small[key]));
        foreach (var side in new[] { "before", "after" })
        {
            Check("complete user/actor permission evidence retained by notification scope " + side, JsonNode.DeepEquals(view[side]!["users"], small[side]!["users"]));
            Check("complete year and settings retained " + side, JsonNode.DeepEquals(view[side]!["years"], small[side]!["years"]) && JsonNode.DeepEquals(view[side]!["settings"], small[side]!["settings"]));
            Check("complete append-only ledger retained " + side, JsonNode.DeepEquals(view[side]!["v12"]!["operationLedger"], small[side]!["v12"]!["operationLedger"]));
        }
        var acceptedFull = Raw(small); var acceptedView = Raw(view);
        Check("full and scoped real Jint accept the administrator with equal canonical result", acceptedFull.Result is not null && Equal(acceptedFull, acceptedView));
        var futureView = Scope(future);
        Check("future notices remain complete on both images", Notices(futureView, "before").Count == 1 && Notices(futureView, "after").Count == 1 &&
            JsonNode.DeepEquals(Notices(futureView, "before")[0], Notices(future, "before").Last()) &&
            JsonNode.DeepEquals(Notices(futureView, "after")[0], Notices(future, "after").Last()));
        Check("future announcements remain complete on both images", futureView["before"]!["announcements"]!.AsArray().Count == 1 && futureView["after"]!["announcements"]!.AsArray().Count == 1);
        var validFuture = Raw(future); var scopedFuture = Raw(futureView);
        Check("full and scoped Jint accept canonical future exceptions", validFuture.Result is not null && Equal(validFuture, scopedFuture));
        Check("legacy clear follows the unmodified full path", ReferenceEquals(legacy, Scope(legacy)));
        Check("legacy per-notice clear remains accepted by actual Jint", Raw(legacy).Result is not null);

        void Fallback(string name, Action<JsonObject> alter, JsonObject? seed = null)
        {
            var input = Copy(seed ?? small); alter(input); var text = Wire(input);
            Check(name, ReferenceEquals(input, Scope(input)) && Wire(input) == text);
        }
        Fallback("whole settings path does not select cutoff optimization", x => x["changes"]![0]!["path"] = new JsonArray("settings"));
        Fallback("noncompact validation stays complete", x => x["compactValidation350"] = false);
        Fallback("array count mismatch is never hidden", x => Notices(x, "after").RemoveAt(0));
        Fallback("different row ordering is never hidden", x => { var rows = Notices(x, "after"); var first = rows[0]!.DeepClone(); rows[0] = rows[1]!.DeepClone(); rows[1] = first; });
        Fallback("changed row ID is never hidden", x => Notices(x, "after")[0]!["id"] = "UNDECLARED-ID");
        Fallback("duplicate source IDs force original validation", x => { Notices(x, "before")[1]!["id"] = "N461-0"; Notices(x, "after")[1]!["id"] = "N461-0"; });
        Fallback("missing source ID forces original validation", x => { Notices(x, "before")[0]!.AsObject().Remove("id"); Notices(x, "after")[0]!.AsObject().Remove("id"); });
        Fallback("undeclared message edit stays visible to full validation", x => Notices(x, "after")[0]!["title"] = "undeclared");
        Fallback("declared message edit is outside the compact clear scope", x => SetNoticeField(x, "N461-0", "title", "declared injection"));
        Fallback("changed before-value in the original delta is not accepted as proof", x => x["changes"]![0]!["beforeExists"] = true);
        Fallback("missing selected notice forces original validation", x => { Audit(x)["after"]!["futureNotificationIds"] = new JsonArray("n:MISSING"); SyncAudit(x); });
        Fallback("duplicate selected notices force original validation", x => { Audit(x)["after"]!["futureNotificationIds"] = new JsonArray("n:N461-0", "n:N461-0"); SyncAudit(x); });
        Fallback("forged ledger entry cannot differ from its original delta", x => Audit(x)["userId"] = "TU1");
        Fallback("old audit history cannot be omitted from the view", x => { x["before"]!["v12"]!["operationLedger"]!.AsArray().Add(new JsonObject { ["id"] = "HISTORY" }); });
        Fallback("account changes force original validation", x =>
        {
            x["changes"]!.AsArray().Add(new JsonObject { ["path"] = new JsonArray("users", new JsonObject { ["id"] = "TU1" }, "phone"), ["beforeExists"] = false, ["afterExists"] = true, ["after"] = "123" });
            x["after"]!["users"]![1]!["phone"] = "123";
        });
        Fallback("selected notice deleted from the collection forces original validation", x => Notices(x, "after").RemoveAt(Notices(x, "after").Count - 1), future);

        void RejectedBoth(string name, Action<JsonObject> alter, JsonObject? seed = null)
        {
            var input = Copy(seed ?? small); alter(input); var text = Wire(input); var scoped = Scope(input);
            var full = Raw(input); var reduced = Raw(scoped);
            Check(name, full.Error is not null && Equal(full, reduced) && Wire(input) == text);
            if (full.Error is null || !Equal(full, reduced))
                Console.WriteLine(JsonSerializer.Serialize(new { name, fullError = full.Error, scopedError = reduced.Error, fullResult = full.Result, scopedResult = reduced.Result }));
        }
        RejectedBoth("teacher is explicitly rejected by full and scoped actual Jint", x => x["actor"] = x["before"]!["users"]![1]!.DeepClone());
        RejectedBoth("forged audit actor is rejected without dropping evidence", x => { Audit(x)["userId"] = "TU1"; SyncAudit(x); });
        RejectedBoth("forged audit cutoff is rejected without dropping evidence", x => { Audit(x)["after"]!["cutoff"] = "2026-10-28T00:00:00.000Z"; SyncAudit(x); });
        RejectedBoth("invalid cutoff is explicitly rejected", x =>
        {
            x["after"]!["settings"]!["notificationClearedBefore312"] = "bad";
            x["changes"]![0]!["after"] = "bad";
        });
        RejectedBoth("selecting an ordinary notice as a future exception is rejected", x => { Audit(x)["after"]!["futureNotificationIds"] = new JsonArray("n:N461-0"); SyncAudit(x); });
        RejectedBoth("selected nonexistent notice is explicitly rejected", x => { Audit(x)["after"]!["futureNotificationIds"] = new JsonArray("n:MISSING"); SyncAudit(x); });
        RejectedBoth("undeclared changed notice remains rejected", x => Notices(x, "after")[0]!["title"] = "undeclared");
        RejectedBoth("declared wrong tombstone creator remains rejected", x => SetNoticeField(x, "FUTURE-NOTICE", "deletedBy", "TU1"), future);
        RejectedBoth("changed future row remains present when audit omits its ID", x => { Audit(x)["after"]!["futureNotificationIds"] = new JsonArray("a:FUTURE-ANNOUNCEMENT"); SyncAudit(x); }, future);
        var invalidSelected = Copy(small); Audit(invalidSelected)["after"]!["futureNotificationIds"] = new JsonArray("n:N461-0"); SyncAudit(invalidSelected);
        Check("selected unchanged row is retained for the rejecting guard", Notices(Scope(invalidSelected), "before").Count == 1);
        var undeclaredSelection = Copy(future); Audit(undeclaredSelection)["after"]!["futureNotificationIds"] = new JsonArray("a:FUTURE-ANNOUNCEMENT"); SyncAudit(undeclaredSelection);
        Check("every changed row is retained even if omitted from selected IDs", Notices(Scope(undeclaredSelection), "after").Count == 1);

        var largeOriginal = Wire(load); var selectionTimer = Stopwatch.StartNew(); var largeView = Scope(load); selectionTimer.Stop();
        var fullLarge = Raw(load); var scopedLarge = Raw(largeView);
        Check("8,000-notice full and bounded actual Jint results are equal", fullLarge.Result is not null && Equal(fullLarge, scopedLarge));
        Check("8,000-notice originals remain complete and unchanged", Notices(load, "before").Count == 8000 && Notices(load, "after").Count == 8000 && Wire(load) == largeOriginal);
        Console.WriteLine(JsonSerializer.Serialize(new { benchmark = "notification-clear-native-scope461", noticeCount = Notices(load, "before").Count,
            retained = Notices(largeView, "before").Count, fullInputBytes = System.Text.Encoding.UTF8.GetByteCount(largeOriginal),
            scopedInputBytes = System.Text.Encoding.UTF8.GetByteCount(Wire(largeView)), hostScopeMilliseconds = selectionTimer.ElapsedMilliseconds,
            fullJintMilliseconds = fullLarge.Milliseconds, scopedJintMilliseconds = scopedLarge.Milliseconds,
            fullError = fullLarge.Error, scopedError = scopedLarge.Error }));
        return (passed, failed);
    }
}
