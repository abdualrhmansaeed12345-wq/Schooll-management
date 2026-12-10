using System.Text.Json;
using SchoolManagement.Mobile;

internal static class HotspotRaces497
{
    internal static async Task Run(string name)
    {
        const string school = "SCH-HOTSPOTTEST", other = "SCH-OTHERSCHOOL";
        Func<Task<bool>> current = () => Task.FromResult(true); var checks = 0;
        void Check(bool value, string text) { if (!value) throw new Exception(text); checks++; }
        async Task Failure(string code, Task task) { try { await task.WaitAsync(TimeSpan.FromSeconds(2)); } catch (SchoolHotspotException497 error) { Check(error.Code == code, "Expected " + code + ", got " + error.Code); return; } throw new Exception("Expected failure " + code); }
        var p = new FakePlatform(); var o = new SchoolHotspotController497(p);
        if (name is "pre-inspect" or "pre-current") {
            var inspect = new TaskCompletionSource<SchoolHotspotCapability497>(TaskCreationOptions.RunContinuationsAsynchronously);
            var verify = new TaskCompletionSource<bool>(TaskCreationOptions.RunContinuationsAsynchronously);
            if (name == "pre-inspect") p.FirstInspectGate = inspect;
            var calls = 0; Func<Task<bool>> guard = name == "pre-current" ? () => ++calls == 1 ? verify.Task : current() : current;
            var start = o.StartAsync(school, guard); await o.StopAsync(school, current);
            inspect.TrySetResult(FakePlatform.Default); verify.TrySetResult(true); await Task.Delay(40);
            Check(p.Starts == 0, "Stop during the first asynchronous preflight must prevent a later OS start");
            await Failure("HOTSPOT_CANCELLED497", start);
        } else if (name is "old-catch-same" or "old-catch-different") {
            var target = name == "old-catch-same" ? school : other;
            p.Capability = FakePlatform.Default with { Permission = "NotRequested" }; p.PermissionGateFirstOnly = true;
            p.PermissionGate = new(TaskCreationOptions.RunContinuationsAsynchronously);
            var old = o.StartAsync(school, current); Check(p.Permissions == 1, "Old attempt awaits its permission result");
            await o.StopAsync(school, current);
            var next = o.StartAsync(target, current); var lease = new FakeReservation(); p.Events!.Started(lease); await next;
            p.PermissionGate.SetResult(true); await Failure("HOTSPOT_CANCELLED497", old);
            var state = await o.StatusAsync(target);
            Check(state.running && state.status == "Running" && state.reasonCode == "" && lease.Closes == 0 && p.Starts == 1, "An obsolete permission result must not clobber or close a newer attempt");
            await o.StopAsync(target, current);
        } else if (name is "stale-stop-same" or "stale-stop-different") {
            var target = name == "stale-stop-same" ? school : other;
            var initial = o.StartAsync(school, current); var first = new FakeReservation(); var oldEvents = p.Events!; oldEvents.Started(first); await initial;
            var verify = new TaskCompletionSource<bool>(TaskCreationOptions.RunContinuationsAsynchronously);
            var stopping = o.StopAsync(school, () => verify.Task);
            oldEvents.Stopped();
            var next = o.StartAsync(target, current); var second = new FakeReservation(); p.Events!.Started(second); await next;
            verify.SetResult(true); await Failure("HOTSPOT_OPERATION_SUPERSEDED497", stopping);
            var state = await o.StatusAsync(target);
            Check(state.running && state.reasonCode == "" && second.Closes == 0, "An older suspended stop must not stop or change a newer native owner");
            await o.StopAsync(target, current);
        } else if (name is "credentials-same" or "credentials-different") {
            var target = name == "credentials-same" ? school : other;
            using var entered = new ManualResetEventSlim(); using var release = new ManualResetEventSlim();
            var first = o.StartAsync(school, current); var old = p.Events!;
            var lease = new FakeReservation { ReadCredentials = () => { entered.Set(); release.Wait(TimeSpan.FromSeconds(2)); throw new InvalidOperationException("Synthetic stale credential read failure"); } };
            var callback = Task.Run(() => old.Started(lease)); Check(entered.Wait(TimeSpan.FromSeconds(1)), "Old credential read suspended");
            await o.StopAsync(school, current); await Failure("HOTSPOT_CANCELLED497", first);
            var next = o.StartAsync(target, current); var live = new FakeReservation(); p.Events!.Started(live); await next;
            release.Set(); await callback; var state = await o.StatusAsync(target);
            Check(state.running && state.status == "Running" && state.reasonCode == "" && live.Closes == 0 && lease.Closes == 1, "Late credential failure from an old attempt cannot change the newer state");
            await o.StopAsync(target, current);
        } else if (name == "capability-order") {
            p.FirstInspectGate = new(TaskCreationOptions.RunContinuationsAsynchronously);
            var oldRead = o.StatusAsync(school);
            p.Capability = FakePlatform.Default with { StaConnected = true, StaApConcurrent = false };
            var verify = new TaskCompletionSource<bool>(TaskCreationOptions.RunContinuationsAsynchronously);
            var start = o.StartAsync(school, () => verify.Task);
            p.FirstInspectGate.SetResult(FakePlatform.Default); await oldRead; verify.SetResult(true);
            await Failure("HOTSPOT_STA_AP_CONFLICT497", start);
            Check(p.Starts == 0 && (await o.StatusAsync(school)).staConnected, "Older passive inspection cannot weaken the current local capability preflight");
        } else if (name == "post-invoke-throw") {
            p.CaptureThenThrow = true; p.StartError = new InvalidOperationException("Synthetic unknown post-invocation transport failure");
            await Failure("HOTSPOT_STATE_UNCERTAIN497", o.StartAsync(school, current));
            var duplicate = await o.StartAsync(school, current);
            Check(duplicate.status == "StateUncertain" && p.Starts == 1 && !duplicate.canStart, "Unknown post-invocation failure retains owner and blocks blind retry");
            await o.StopAsync(school, current); var late = new FakeReservation(); p.Events!.Started(late);
            Check(late.Closes == 1 && !(await o.StatusAsync(school)).running, "Late callback after uncertain invocation and explicit stop is released");
            var gate = new SchoolHotspotNativeGate497(); var a = new object(); var b = new object(); var invoked = 0;
            var failed = false; try { gate.Start(a, () => { invoked++; throw new InvalidOperationException("Synthetic IPC failure after invocation"); }); } catch (InvalidOperationException error) { failed = error.Message.Contains("Synthetic IPC"); }
            Check(failed, "Native invocation failure is observed by its caller");
            var blocked = false; try { gate.Start(b, () => invoked++); } catch (InvalidOperationException) { blocked = true; }
            Check(blocked && invoked == 1, "Actual native gate retains ambiguous invocation owner");
            gate.End(a); gate.Start(b, () => invoked++); gate.End(b); Check(invoked == 2, "Terminal callback resolves ambiguous native invocation");
        } else throw new Exception("Unknown isolated race scenario");
        Console.WriteLine(JsonSerializer.Serialize(new { ok = true, version = 497, scenario = name, checksPassed = checks, actualProductionLifecycleCompiled = true, realRadioCalls = 0 }));
    }
}
