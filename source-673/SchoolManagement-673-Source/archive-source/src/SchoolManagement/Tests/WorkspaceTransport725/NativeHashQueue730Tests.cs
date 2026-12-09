using System.Text;
using System.Text.Json;
using SchoolManagement.Mobile;

internal static class NativeHashQueue730Tests
{
    private static string Id() => "HASH730-" + Guid.NewGuid().ToString("N");
    private static TaskCompletionSource<T> Signal<T>() => new(TaskCreationOptions.RunContinuationsAsynchronously);
    private static Task Dispatch(Action action) { action(); return Task.CompletedTask; }
    private static async Task Empty(NativeHashQueue730 queue)
    {
        var deadline = DateTime.UtcNow.AddSeconds(10);
        while (queue.Outstanding != 0 && DateTime.UtcNow < deadline) await Task.Delay(10);
        if (queue.Outstanding != 0) throw new Exception("Async native hash did not release its bounded slot.");
    }

    internal static async Task Run(Action<bool, string> check, UiLazyBlobSession723 session, string generation,
        string path, SchoolSqliteWorkspaceStore.UiRead447 read)
    {
        var compact = Encoding.UTF8.GetString(read.JsonBytes);
        var expected = session.Hash(generation, compact);
        var current = session.CaptureCurrent730(generation);
        using (var queue = new NativeHashQueue730())
        {
            var result = Signal<NativeHashQueue730.Reply>(); var id = Id();
            check(queue.TryStart(generation, id, compact, current, text => session.Hash(generation, text), Dispatch,
                value => result.TrySetResult(value)), "async native hash admits a current bounded request");
            var reply = await result.Task.WaitAsync(TimeSpan.FromSeconds(10));
            check(reply.Id == id && reply.Generation == generation && reply.Ok && reply.Sha == expected,
                "async delivery preserves the exact production native digest and request identity");
            using var json = JsonDocument.Parse(JsonSerializer.Serialize(reply));
            check(json.RootElement.EnumerateObject().Select(p => p.Name).SequenceEqual(new[] { "id", "generation", "ok", "sha" }),
                "native hash reply exposes only the four public protocol fields");
            check(NativeHashQueue730.CallbackScript(reply).Contains("window.__schoolUiGeneration313!==\"" + generation + "\"", StringComparison.Ordinal),
                "serialized native callback also guards the receiving JavaScript document generation");
            await Empty(queue);
        }

        // Keep the actual computation blocked. Admission and a caller heartbeat
        // must complete before the computation is released, without timing its cost.
        using (var queue = new NativeHashQueue730())
        using (var release = new ManualResetEventSlim())
        {
            var entered = Signal<bool>(); var admitted = Signal<bool>(); var heartbeat = Signal<bool>();
            var result = Signal<NativeHashQueue730.Reply>(); var heldId = Id();
            var caller = Task.Run(() =>
            {
                admitted.TrySetResult(queue.TryStart(generation, heldId, compact, current, _ =>
                { entered.TrySetResult(true); release.Wait(); return expected; }, Dispatch, value => result.TrySetResult(value)));
                heartbeat.TrySetResult(true);
            });
            try
            {
                check(await admitted.Task.WaitAsync(TimeSpan.FromSeconds(10)), "native hash admission returns while hashing remains blocked");
                await entered.Task.WaitAsync(TimeSpan.FromSeconds(10));
                check(await heartbeat.Task.WaitAsync(TimeSpan.FromSeconds(10)) && !result.Task.IsCompleted,
                    "the caller can process a heartbeat before a blocked native digest completes");
                check(queue.Outstanding == 1 && !queue.TryStart(generation, heldId, "{}", current, _ => expected, Dispatch, _ => { }),
                    "duplicate request identity is rejected even with seven free slots");
            }
            finally { release.Set(); }
            await caller; await result.Task.WaitAsync(TimeSpan.FromSeconds(10)); await Empty(queue);
        }

        using (var queue = new NativeHashQueue730())
        using (var release = new ManualResetEventSlim())
        {
            var replies = 0; var running = 0; var peak = 0; var metrics = new object();
            var entered = Signal<bool>(); var allReplied = Signal<bool>(); var ids = Enumerable.Range(0, 8).Select(_ => Id()).ToArray();
            try
            {
                foreach (var id in ids)
                    check(queue.TryStart(generation, id, "{}", current, _ =>
                    {
                        var active = Interlocked.Increment(ref running); lock (metrics) peak = Math.Max(peak, active);
                        entered.TrySetResult(true);
                        try { release.Wait(); return expected; } finally { Interlocked.Decrement(ref running); }
                    }, Dispatch,
                        _ => { if (Interlocked.Increment(ref replies) == 8) allReplied.TrySetResult(true); }), "one of eight bounded native hash slots is admitted");
                await entered.Task.WaitAsync(TimeSpan.FromSeconds(10));
                check(queue.Outstanding == 8 && !queue.TryStart(generation, Id(), "{}", current, _ => expected, Dispatch, _ => { }),
                    "a ninth native request is rejected instead of entering an unbounded queue");
                check(!queue.TryStart(generation, ids[0], "{}", current, _ => expected, Dispatch, _ => { }),
                    "an outstanding native request identity cannot be duplicated");
            }
            finally { release.Set(); }
            await allReplied.Task.WaitAsync(TimeSpan.FromSeconds(10));
            await Empty(queue);
            check(replies == 8, "all admitted native slots complete exactly once");
            check(peak == 1, "eight admitted requests retain the former single native digest execution bound");
            var recovered = Signal<NativeHashQueue730.Reply>();
            check(queue.TryStart(generation, Id(), "{}", current, _ => expected, Dispatch, r => recovered.TrySetResult(r)),
                "native capacity recovers after the admitted requests complete");
            await recovered.Task.WaitAsync(TimeSpan.FromSeconds(10)); await Empty(queue);
        }

        using (var queue = new NativeHashQueue730())
        {
            var id = Id(); var secondEntered = Signal<bool>(); var finishSecond = new ManualResetEventSlim();
            var firstReply = Signal<bool>(); var secondReply = Signal<bool>();
            try
            {
                check(queue.TryStart(generation, id, "{}", current, firstInput => expected, Dispatch, firstResult =>
                {
                    var admitted = queue.TryStart(generation, id, "{}", current,
                        secondInput => { secondEntered.TrySetResult(true); finishSecond.Wait(); return expected; }, Dispatch,
                        secondResult => secondReply.TrySetResult(true));
                    firstReply.TrySetResult(admitted);
                }), "native hash admits the initial request before a reentrant successor");
                check(await firstReply.Task.WaitAsync(TimeSpan.FromSeconds(10)),
                    "the UI reply can immediately admit a successor with the just-completed identifier");
                await secondEntered.Task.WaitAsync(TimeSpan.FromSeconds(10));
                // Allow the first task's finally to run while the successor is
                // still blocked; it must not remove that new request's identity.
                await Task.Delay(30);
                check(queue.Outstanding == 1 && !queue.TryStart(generation, id, "{}", current, _ => expected, Dispatch, _ => { }),
                    "an old completion cannot remove a reentrant successor's slot");
            }
            finally { finishSecond.Set(); }
            await secondReply.Task.WaitAsync(TimeSpan.FromSeconds(10)); await Empty(queue); finishSecond.Dispose();
        }

        using (var queue = new NativeHashQueue730())
        {
            foreach (var hash in new Func<string, string>[] { _ => throw new InvalidDataException("private synthetic detail"), _ => "invalid-digest" })
            {
                var result = Signal<NativeHashQueue730.Reply>();
                check(queue.TryStart(generation, Id(), "{}", current, hash, Dispatch, r => result.TrySetResult(r)), "native digest failure can be admitted");
                var reply = await result.Task.WaitAsync(TimeSpan.FromSeconds(10)); await Empty(queue);
                check(!reply.Ok && reply.Sha == "" && !JsonSerializer.Serialize(reply).Contains("private", StringComparison.Ordinal),
                    "native errors return failure without a digest, exception text, or private input");
            }
            var guards = 0; var work = 0; var replies = 0;
            check(queue.TryStart(generation, Id(), "{}", () => Interlocked.Increment(ref guards) == 1,
                _ => { Interlocked.Increment(ref work); return expected; }, Dispatch, _ => Interlocked.Increment(ref replies)),
                "a request can be revoked after admission but before native work");
            await Empty(queue);
            check(work == 0 && replies == 0, "a stale pre-work guard prevents both hashing and delivery");
            check(queue.TryStart(generation, Id(), "{}", current, _ => expected,
                _ => throw new IOException("private synthetic dispatch failure"), _ => replies++),
                "a request can encounter a failed UI dispatcher after native computation");
            await Empty(queue);
            check(replies == 0, "a failed dispatcher releases its slot without an unverified reply");
            var afterFailure = Signal<bool>();
            check(queue.TryStart(generation, Id(), "{}", current, _ => expected, Dispatch, _ => afterFailure.TrySetResult(true)),
                "native admission recovers after dispatcher failure");
            await afterFailure.Task.WaitAsync(TimeSpan.FromSeconds(10)); await Empty(queue);
        }

        using (var queue = new NativeHashQueue730())
        using (var release = new ManualResetEventSlim())
        {
            var entered = Signal<bool>(); var live = 1; var replies = 0;
            check(queue.TryStart(generation, Id(), "{}", () => Volatile.Read(ref live) == 1,
                _ => { entered.TrySetResult(true); release.Wait(); return expected; }, Dispatch, _ => Interlocked.Increment(ref replies)),
                "a native computation captures its original live document");
            try { await entered.Task.WaitAsync(TimeSpan.FromSeconds(10)); Volatile.Write(ref live, 0); }
            finally { release.Set(); }
            await Empty(queue);
            check(replies == 0, "a document replaced during native work receives no old digest");
        }

        using (var queue = new NativeHashQueue730())
        {
            var dispatched = Signal<Action>(); var finished = Signal<bool>(); var replies = 0;
            check(queue.TryStart(generation, Id(), "{}", current, _ => expected,
                action => { dispatched.TrySetResult(action); return finished.Task; }, _ => replies++),
                "an async result can wait for its actual UI dispatch");
            var callback = await dispatched.Task.WaitAsync(TimeSpan.FromSeconds(10));
            queue.Invalidate();
            check(queue.Outstanding == 1, "page invalidation retains capacity until the pending UI callback has ended");
            callback(); finished.TrySetResult(true); await Empty(queue);
            check(replies == 0, "a result queued before navigation is rejected again inside the UI callback");
        }

        using (var queue = new NativeHashQueue730())
        using (var release = new ManualResetEventSlim())
        {
            var entered = Signal<bool>(); var replies = 0;
            check(queue.TryStart(generation, Id(), "{}", current,
                _ => { entered.TrySetResult(true); release.Wait(); return expected; }, Dispatch, _ => replies++),
                "a request may be active when the native view disconnects");
            try
            {
                await entered.Task.WaitAsync(TimeSpan.FromSeconds(10)); queue.Dispose();
                check(queue.Outstanding == 1 && !queue.TryStart(generation, Id(), "{}", current, _ => expected, Dispatch, _ => { }),
                    "disconnect revokes admission without releasing a still-running slot");
            }
            finally { release.Set(); }
            await Empty(queue); check(replies == 0, "a disconnected native view receives no hash callback");
        }

        using (var queue = new NativeHashQueue730())
        {
            bool Admit(string gen, string id, string text) => queue.TryStart(gen, id, text, current, _ => expected, Dispatch, _ => { });
            foreach (var id in new[] { "", "HASH730-" + new string('a', 31), "HASH730-" + new string('A', 32), "HASH730-" + new string('g', 32), "OTHER730" + new string('a', 32) })
                check(!Admit(generation, id, "{}"), "native hash rejects malformed request identifiers");
            foreach (var gen in new[] { "", new string('a', 31), new string('A', 32), new string('g', 32) })
                check(!Admit(gen, Id(), "{}"), "native hash rejects malformed generation identifiers");
            check(!Admit(generation, Id(), new string('x', NativeHashQueue730.MaximumInputBytes + 1)), "native hash retains the32MiB character bound");
            check(!Admit(generation, Id(), new string('\u00e9', NativeHashQueue730.MaximumInputBytes / 2 + 1)), "native hash also enforces32MiB after UTF8 encoding");
            check(queue.Outstanding == 0, "invalid native inputs consume no pending capacity");
        }

        var priorState = session.CaptureCurrent730(generation);
        session.Prepare(generation, path, read);
        check(!priorState() && session.CaptureCurrent730(generation)(),
            "repreparing the same generation still revokes the exact captured native session state");
        using (var queue = new NativeHashQueue730())
            check(!queue.TryStart(generation, Id(), compact, priorState, text => session.Hash(generation, text), Dispatch, _ => { }),
                "a reused generation cannot admit work against a revoked session state");
    }
}
