using System;
using System.Diagnostics;
using System.Threading.Tasks;

namespace SchoolManagement.Mobile;

// Optional work must not occupy the durable SQLite writer. Keep only the active
// job and the newest pending snapshot, so repeated saves cannot grow this queue.
internal sealed class LatestBackgroundWork328(Action<string> reportFailure)
{
    private readonly object _gate = new();
    private Func<Task>? _latest;
    private bool _running;

    internal void Enqueue(Func<Task> work)
    {
        lock (_gate)
        {
            _latest = work;
            if (_running) return;
            _running = true;
        }
        _ = Task.Run(DrainAsync);
    }

    private async Task DrainAsync()
    {
        while (true)
        {
            Func<Task> work;
            lock (_gate)
            {
                if (_latest is null) { _running = false; return; }
                work = _latest;
                _latest = null;
            }
            try { await work().ConfigureAwait(false); }
            catch (Exception error)
            {
                try { reportFailure(error.Message); }
                catch (Exception reportError) { Debug.WriteLine("Background backup error reporting failed: " + reportError.GetType().Name); }
            }
        }
    }
}
