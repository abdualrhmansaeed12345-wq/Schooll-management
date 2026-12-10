using System.Diagnostics;
using System.Linq.Expressions;
using System.Reflection;
using System.Runtime.ExceptionServices;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using System.Text.Json;
using Microsoft.Data.Sqlite;
using SchoolManagement.Mobile;

internal static class Program
{
    private const BindingFlags Static = BindingFlags.Static | BindingFlags.NonPublic;
    private static readonly List<object> Results = [];
    private static readonly Dictionary<string, object> Measurements = new();
    private static int failures;
    private static void Check(bool value, string why) { if (!value) throw new InvalidOperationException(why); }
    private static T Reject<T>(Action work, string why) where T : Exception
    {
        try { work(); } catch (T error) { return error; }
        throw new InvalidOperationException(why);
    }
    private static async Task<T> RejectAsync<T>(Func<Task> work, string why) where T : Exception
    {
        try { await work(); } catch (T error) { return error; }
        throw new InvalidOperationException(why);
    }
    private static object? Invoke(MethodInfo method, params object?[] args)
    {
        try { return method.Invoke(null, args); }
        catch (TargetInvocationException error) when (error.InnerException is not null)
        { ExceptionDispatchInfo.Capture(error.InnerException).Throw(); throw; }
    }
    // Both old and repaired sources compile this harness. The --compat run
    // calls unchanged APIs; new lifecycle/receipt tests use reflection only.
    private static Task Apply(SchoolApplicationAuthorization481.Context context, string code, Func<string, string, Task> host, Action<string>? phase = null)
    {
        var method = typeof(SchoolApplicationAuthorization481).GetMethod("ApplyForCurrentUser481", Static)!;
        if (method.GetParameters().Length == 3)
        {
            Check(phase is null, "The new phase API is required only outside --compat mode.");
            return (Task)Invoke(method, context, code, host)!;
        }
        Delegate? progress = null;
        if (phase is not null)
        {
            var type = method.GetParameters()[3].ParameterType;
            var parameter = Expression.Parameter(type.GenericTypeArguments[0], "phase");
            var text = Expression.Call(Expression.Convert(parameter, typeof(object)), typeof(object).GetMethod(nameof(object.ToString))!);
            progress = Expression.Lambda(type, Expression.Invoke(Expression.Constant(phase), text), parameter).Compile();
        }
        return (Task)Invoke(method, context, code, host, progress)!;
    }
    private static object Receipt(SchoolApplicationAuthorization481.Context context, string code)
    {
        var method = typeof(SchoolDataBinding476).GetMethod("ValidatePendingApproval731", Static) ?? throw new MissingMethodException("Repaired pending validation receipt is absent.");
        return Invoke(method, context.Data, context.Root, context.Request, code)!;
    }
    private static void SaveReceipt(SchoolApplicationAuthorization481.Context context, string code, object receipt)
    {
        var method = typeof(SchoolDataBinding476).GetMethod("SavePendingApplication481", Static)!;
        Check(method.GetParameters().Length == 5, "Receipt cannot be silently ignored.");
        Invoke(method, context.Data, context.Root, context.Request, code, receipt);
    }
    private static async Task Case(string home, string name, Func<Fixture731, Task> test)
    {
        var watch = Stopwatch.StartNew();
        try { await test(new Fixture731(Path.Combine(home, name))); Results.Add(new { name, ok = true, elapsedMs = watch.ElapsedMilliseconds }); Console.WriteLine("PASS " + name); }
        catch (Exception error)
        {
            failures++; Results.Add(new { name, ok = false, elapsedMs = watch.ElapsedMilliseconds, type = error.GetType().FullName, error = error.ToString() }); Console.Error.WriteLine("FAIL " + name + ": " + error);
        }
    }
    private static Task Sync(Action work) { work(); return Task.CompletedTask; }
    public static async Task<int> Main(string[] args)
    {
        if (!OperatingSystem.IsWindows()) throw new PlatformNotSupportedException("Actual CurrentUser DPAPI requires Windows.");
        if (args.Length > 2 || args.Length == 2 && args[1] != "--compat") throw new ArgumentException("Usage: DeviceAdmission731 [<fresh-output-root> [--compat]]");
        var home = args.Length == 0 ? Path.Combine(Path.GetTempPath(), "school-device-admission731-" + Guid.NewGuid().ToString("N")) : Path.GetFullPath(args[0]);
        if (Directory.Exists(home)) throw new IOException("Refusing to overwrite test evidence."); Directory.CreateDirectory(home);
        var compat = args.Length == 2;

        await Case(home, "legacy-current-without-history", f => Sync(() =>
        {
            f.Sqlite(); var before = Fixture731.Hash(f.Database); var context = f.Ensure(); SchoolDataBinding476.AssertAdmitted(context, Fixture731.A);
            Check(Fixture731.Hash(f.Database) == before, "Admission rewrote the legacy snapshot or its outbox.");
            using var db = f.Open(true); using var query = db.CreateCommand(); query.CommandText = "SELECT count(*) FROM sqlite_schema WHERE name='workspace_snapshot_history' COLLATE NOCASE";
            Check(Convert.ToInt32(query.ExecuteScalar()) == 0, "Admission must not create a history table.");
        }));
        await Case(home, "current-and-valid-history", f => Sync(() =>
        {
            f.Sqlite(Fixture731.History()); f.AddHistory(Fixture731.A); var before = Fixture731.Hash(f.Database);
            var context = f.Ensure(); SchoolDataBinding476.AssertAdmitted(context, Fixture731.A); Check(Fixture731.Hash(f.Database) == before, "Existing history changed.");
        }));
        foreach (var table in new[] { "workspace_snapshot_history", "WORKSPACE_SNAPSHOT_HISTORY" })
            await Case(home, "foreign-history-" + (table[0] == 'w' ? "lower" : "upper"), f => Sync(() =>
            {
                f.Sqlite(Fixture731.History(table)); _ = f.Ensure(); f.AddHistory(Fixture731.B, table); var before = Fixture731.Hash(f.Database);
                var error = Reject<SchoolDeviceApprovalRequired476>(() => f.Ensure(), "Foreign history was ignored.");
                Check(error.School == Fixture731.B, "The rejected history school was not exact."); Check(Fixture731.Hash(f.Database) == before, "Refusal mutated history.");
            }));
        await Case(home, "malformed-existing-history", f => Sync(() =>
        {
            f.Sqlite("CREATE TABLE workspace_snapshot_history(id INTEGER PRIMARY KEY,unrelated TEXT)"); var before = Fixture731.Hash(f.Database);
            Reject<SqliteException>(() => f.Ensure(), "Malformed history was treated as absent."); Check(Fixture731.Hash(f.Database) == before, "Malformed history changed.");
        }));
        await Case(home, "malformed-current-json", f => Sync(() =>
        {
            f.Sqlite(Fixture731.History(), badCurrent: true); var before = Fixture731.Hash(f.Database);
            Reject<SqliteException>(() => f.Ensure(), "Invalid current JSON was admitted."); Check(Fixture731.Hash(f.Database) == before, "Invalid current bytes changed.");
        }));
        await Case(home, "manager-inventory-remains-guarded", f => Sync(() =>
        {
            f.Json(); var admitted = f.Ensure(); var manager = Path.Combine(f.Data, WorkspacePolicy.ManagerFile720(Fixture731.B, "fixture-admin")); f.Json(manager, Fixture731.B);
            var before = Fixture731.Hash(manager);
            var error = Reject<SchoolDeviceApprovalRequired476>(() => f.Ensure(), "Unadmitted manager workspace was invisible to admission.");
            Check(error.School == Fixture731.B && Fixture731.Hash(manager) == before, "Exact manager-school refusal/data preservation failed.");
            SchoolDataBinding476.AssertAdmitted(admitted, Fixture731.A);
            Reject<SchoolDeviceApprovalRequired476>(() => SchoolDataBinding476.AssertAdmitted(admitted, Fixture731.B), "Foreign manager school gained admission.");
        }));
        await Case(home, "unified-request-stable-across-empty-wal", f => Sync(() =>
        {
            f.Sqlite();
            var path = f.Database + "-wal";
            var initial = f.Approval();
            File.WriteAllBytes(path, []);
            var empty = f.Approval();
            Check(initial.Request == empty.Request, "An empty WAL changed the unified request.");
            File.Delete(path);
            Check(f.Approval().Request == empty.Request, "Removing an empty WAL invalidated the unified request.");
        }));
        await Case(home, "exact-digest-modern-and-empty-wal-legacy", f => Sync(() =>
        {
            f.Json(); File.WriteAllBytes(f.Database, []); File.WriteAllBytes(f.Database + "-wal", []);
            var files = new[] { f.Business, f.Database, f.Database + "-wal" };
            var modern = Fixture731.ReferenceDigest(files, true); var legacy = Fixture731.ReferenceDigest(files, false);
            Check(modern != legacy, "Fixture did not distinguish both supported digest formats.");
            Check(SchoolDataBinding476.DataDigest(f.Data, true) == modern && SchoolDataBinding476.DataDigest(f.Data) == legacy, "Full digest bytes/format changed.");
            Check(SchoolDataBinding476.MatchesApprovalDigest(f.Data, modern) && SchoolDataBinding476.MatchesApprovalDigest(f.Data, legacy), "A supported exact digest was rejected.");
            Check(!SchoolDataBinding476.MatchesApprovalDigest(f.Data, new string('f', 64)), "Wrong full digest was accepted.");
            File.WriteAllBytes(f.Database + "-wal", [1, 2, 3]);
            Check(!SchoolDataBinding476.MatchesApprovalDigest(f.Data, modern) && !SchoolDataBinding476.MatchesApprovalDigest(f.Data, legacy), "Changed nonempty WAL passed old proof.");
        }));
        await Case(home, "manager-files-covered-by-exact-digest", f => Sync(() =>
        {
            f.Json(); var manager = Path.Combine(f.Data, WorkspacePolicy.ManagerFile720(Fixture731.A, "fixture-admin")); f.Json(manager);
            Check(SchoolDataBinding476.DataDigest(f.Data) == Fixture731.ReferenceDigest(new[] { f.Business, manager }, false), "Manager bytes were omitted from approval digest.");
        }));
        foreach (var change in new[] { "mutate", "create", "remove" })
            await Case(home, "changed-files-before-apply-" + change, f => Sync(() =>
            {
                f.Json(); var backup = f.Business + ".bak"; f.Json(backup); var context = f.Approval(); var code = Fixture731.Code(context);
                _ = SchoolApplicationAuthorization481.Validate(context, code);
                if (change == "mutate") File.AppendAllText(f.Business, " ");
                else if (change == "create") f.Json(Path.Combine(f.Data, WorkspacePolicy.ManagerFile720(Fixture731.A, "new-admin")));
                else File.Delete(backup);
                var snapshot = Directory.GetFiles(f.Data).ToDictionary(Path.GetFileName, Fixture731.Hash);
                var parsed = SchoolAppApproval481.ParseRequest(context.Request); var grant = SchoolAppApproval481.Verify(code, context.Request);
                Reject<InvalidDataException>(() => SchoolDataBinding476.Apply(context.Data, parsed.DataRequest, grant.DataCode), "Changed inventory gained admission.");
                Check(!File.Exists(Path.Combine(f.Data, SchoolDataBinding476.StampName)), "Rejected changed files gained a stamp.");
                Check(snapshot.All(item => Fixture731.Hash(Path.Combine(f.Data, item.Key!)) == item.Value), "Rejected approval changed business bytes.");
            }));
        await Case(home, "invalid-grant-retains-data-and-no-admission", async f =>
        {
            f.Json(); var before = Fixture731.Hash(f.Business); var context = f.Approval(); var code = Fixture731.Code(context);
            var grant = SchoolAppApproval481.Verify(code, context.Request); var bad = grant.DataCode[..^5] + "AAAAA";
            Reject<CryptographicException>(() => SchoolDeviceGrant476.Verify(bad, SchoolAppApproval481.ParseRequest(context.Request).Data), "Fixture signature verification is not real.");
            await RejectAsync<InvalidDataException>(() => Apply(context, "BAD731.invalid", (_, _) => throw new Exception("Host must not run")), "Malformed app grant was accepted.");
            Check(Fixture731.Hash(f.Business) == before && !File.Exists(Path.Combine(f.Data, SchoolDataBinding476.StampName)), "Invalid grant changed admission/data.");
        });
        await Case(home, "service-cancellation-and-real-retry", async f =>
        {
            f.Json(); var before = Fixture731.Hash(f.Business); var context = f.Approval(); var code = Fixture731.Code(context); var calls = 0;
            await RejectAsync<OperationCanceledException>(() => Apply(context, code, (_, _) => { calls++; throw new OperationCanceledException("Synthetic UAC cancellation"); }), "Service cancellation became success.");
            Check(calls == 1 && SchoolDataBinding476.ReadPendingApplication481(context.Data, f.Root)?.RuntimePending == true, "Cancellation lost its protected pending service step.");
            var key = Path.Combine(f.Device, "device-key476.dpapi"); var keyBefore = Fixture731.Hash(key);
            var pending = SchoolApplicationAuthorization481.ResumePending481(f.Root, f.Data, f.Device) ?? throw new Exception("Saved approval did not resume.");
            Check(pending.Code == code && pending.Context.Request == context.Request, "Retry changed the signed grant/request.");
            await Apply(pending.Context, pending.Code, async (request, approval) => { calls++; await f.StartHost(request, approval); });
            Check(calls == 2 && SchoolDataBinding476.ReadPendingApplication481(context.Data, f.Root) is null, "Verified service step did not complete once.");
            SchoolDataBinding476.AssertAdmitted(f.Ensure(), Fixture731.A);
            Check(Fixture731.Hash(key) == keyBefore && Fixture731.Hash(f.Business) == before, "Retry replaced device identity or business/outbox/audit bytes.");
        });
        await Case(home, "approval-io-observation", async f =>
        {
            f.Json(); var bytes = File.ReadAllText(f.Business); File.WriteAllText(f.Business, bytes[..^1] + ",\"archivePadding\":\"" + new string('x', 12 * 1024 * 1024) + "\"}");
            var context = f.Approval(); var code = Fixture731.Code(context); var before = Fixture731.Hash(f.Business); var ioBefore = ReadBytes(); var timer = Stopwatch.StartNew();
            await Apply(context, code, f.StartHost);
            Measurements["approval"] = new { payloadBytes = new FileInfo(f.Business).Length, readBytes = ReadBytes() - ioBefore, elapsedMs = timer.ElapsedMilliseconds, observationOnly = true };
            Check(Fixture731.Hash(f.Business) == before, "Observed approval changed full business bytes.");
        });

        if (!compat)
        {
            await Case(home, "history-view-is-not-an-absent-table", f => Sync(() =>
            {
                f.Sqlite("CREATE VIEW workspace_snapshot_history AS SELECT 1 AS id,payload_json FROM workspace_snapshot");
                Reject<InvalidDataException>(() => f.Ensure(), "A view was treated as an absent optional history table.");
            }));
            await Case(home, "pending-receipt-is-one-use-and-not-admission", f => Sync(() =>
            {
                f.Json(); var context = f.Approval(); var code = Fixture731.Code(context); var receipt = Receipt(context, code);
                SaveReceipt(context, code, receipt);
                Check(SchoolDataBinding476.ReadPendingApplication481(context.Data, f.Root)?.Code == code, "Exact protected pending intent missing.");
                Reject<SchoolDeviceApprovalRequired476>(() => SchoolDataBinding476.AssertAdmitted(context.Data, Fixture731.A), "Pending receipt became school authority.");
                Reject<InvalidDataException>(() => SaveReceipt(context, code, receipt), "Consumed receipt was reused.");
            }));
            foreach (var changed in new[] { "context", "root", "request", "code", "issuer" })
                await Case(home, "pending-receipt-rejects-" + changed, f => Sync(() =>
                {
                    f.Json(); var context = f.Approval(); var code = Fixture731.Code(context); var receipt = Receipt(context, code);
                    var next = changed switch { "context" => context with { Data = context.Data with { } }, "root" => context with { Root = f.Root + "-other" }, "request" => context with { Request = context.Request + "\n" }, _ => context };
                    if (changed == "code") code = Fixture731.Code(context);
                    if (changed == "issuer") receipt = Activator.CreateInstance(receipt.GetType(), BindingFlags.Instance | BindingFlags.Public | BindingFlags.NonPublic, null, new object[] { new object(), context.Data, context.Root, context.Request, code }, null)!;
                    Reject<InvalidDataException>(() => SaveReceipt(next, code, receipt), "A stale/forged pending receipt was accepted.");
                    Check(!File.Exists(Path.Combine(f.Data, SchoolDataBinding476.StampName)), "Rejected receipt created school authority.");
                }));
            foreach (var change in new[] { "mutate", "create", "remove", "installation" })
                await Case(home, "fresh-final-check-after-preparation-" + change, async f =>
                {
                    f.Json(); var backup = f.Business + ".bak"; f.Json(backup); var context = f.Approval(); var code = Fixture731.Code(context); var changed = false; var hostCalled = false;
                    await RejectAsync<InvalidDataException>(() => Apply(context, code, (_, _) => { hostCalled = true; throw new Exception("Host must not run"); }, phase =>
                    {
                        if (phase != "SavingDeviceApproval") return; changed = true;
                        if (change == "mutate") File.AppendAllText(f.Business, " ");
                        else if (change == "create") f.Json(Path.Combine(f.Data, WorkspacePolicy.ManagerFile720(Fixture731.A, "new-admin")));
                        else if (change == "remove") File.Delete(backup);
                        else File.WriteAllText(Path.Combine(f.Root, "fixture-school.txt"), Fixture731.B);
                    }), "Changed current source was admitted from an earlier receipt.");
                    Check(changed && !hostCalled && !File.Exists(Path.Combine(f.Data, SchoolDataBinding476.StampName)), "Source race did not remain fail-closed.");
                });
            await Case(home, "service-phase-is-not-early-success", async f =>
            {
                f.Json(); var before = Fixture731.Hash(f.Business); var context = f.Approval(); var code = Fixture731.Code(context); var phases = new List<string>();
                var entered = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously); var release = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
                var task = Apply(context, code, async (request, approval) => { entered.SetResult(); await release.Task; await f.StartHost(request, approval); }, phase => phases.Add(phase));
                await entered.Task.WaitAsync(TimeSpan.FromSeconds(30));
                try { Check(!task.IsCompleted && phases.SequenceEqual(new[] { "VerifyingPermit", "SavingDeviceApproval", "StartingSchoolService" }), "Service startup was reported as completed early."); }
                finally { release.TrySetResult(); await task; }
                Check(phases.SequenceEqual(new[] { "VerifyingPermit", "SavingDeviceApproval", "StartingSchoolService", "VerifyingLocalAdmission" }), "Real approval phases were reordered or omitted.");
                Check(Fixture731.Hash(f.Business) == before, "Phases changed business bytes.");
            });
            await Case(home, "presentation-failure-does-not-change-authority", async f =>
            {
                f.Json(); var context = f.Approval(); var code = Fixture731.Code(context);
                await Apply(context, code, f.StartHost, _ => throw new InvalidOperationException("Synthetic disposed UI"));
                SchoolDataBinding476.AssertAdmitted(f.Ensure(), Fixture731.A);
                Check(SchoolDataBinding476.ReadPendingApplication481(context.Data, f.Root) is null, "Presentation failure stranded verified approval.");
            });
        }
        var report = new { ok = failures == 0, failures, cases = Results, measurements = Measurements, mode = compat ? "unchanged-api-compatibility" : "full", actualWindowsDpapi = true, productionBindingAndCoordinator = true, syntheticEphemeralIssuerAndHost = true, noProductionKeysOrData = true };
        File.WriteAllText(Path.Combine(home, "result.json"), JsonSerializer.Serialize(report, new JsonSerializerOptions { WriteIndented = true }));
        Console.WriteLine(JsonSerializer.Serialize(new { ok = failures == 0, cases = Results.Count, failures, compat, measurements = Measurements, report = Path.Combine(home, "result.json") })); return failures == 0 ? 0 : 1;
    }
    [StructLayout(LayoutKind.Sequential)] private struct IoCounters { public ulong ReadOperations, WriteOperations, OtherOperations, ReadTransfer, WriteTransfer, OtherTransfer; }
    [DllImport("kernel32.dll", SetLastError = true)] [return: MarshalAs(UnmanagedType.Bool)] private static extern bool GetProcessIoCounters(IntPtr process, out IoCounters counters);
    private static ulong ReadBytes()
    {
        using var process = Process.GetCurrentProcess(); if (!GetProcessIoCounters(process.Handle, out var counters)) throw new System.ComponentModel.Win32Exception(Marshal.GetLastWin32Error()); return counters.ReadTransfer;
    }
}
