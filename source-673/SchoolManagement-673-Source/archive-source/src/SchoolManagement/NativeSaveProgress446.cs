using System;
using System.Text.Json;
using System.Threading.Tasks;

namespace SchoolManagement.Mobile;

// UI progress is advisory. Only the actual SQLite task can complete a local
// save; an unavailable WebView progress callback must not hold its durable ACK.
internal static class NativeSaveProgress446
{
    internal static string CurrentScript(string progressPrefix, string sequence, string? generation)
        => "if(window.__schoolNativeSavePending===true&&Number(window.__schoolNativeSaveGeneration||0)===Number(" +
            JsonSerializer.Serialize(generation) + ")&&(" + JsonSerializer.Serialize(sequence) + "==='flush'||Number(" +
            JsonSerializer.Serialize(sequence) + ")>=Number(window.__schoolNativeSaveSeq||0))){" + progressPrefix + "'sqlite',0,0);}";

    internal static Task WaitAsync(Task writing, Func<Task> progress, Action<Exception> reportFailure)
        => WaitAsync(writing, progress, reportFailure, TimeSpan.FromSeconds(15), TimeSpan.FromSeconds(5));

    internal static async Task WaitAsync(Task writing, Func<Task> progress, Action<Exception> reportFailure,
        TimeSpan progressTimeout, TimeSpan heartbeatInterval)
    {
        ArgumentNullException.ThrowIfNull(writing);
        ArgumentNullException.ThrowIfNull(progress);
        ArgumentNullException.ThrowIfNull(reportFailure);
        if (progressTimeout <= TimeSpan.Zero) throw new ArgumentOutOfRangeException(nameof(progressTimeout));
        if (heartbeatInterval <= TimeSpan.Zero) throw new ArgumentOutOfRangeException(nameof(heartbeatInterval));
        Task? pendingProgress = null;
        while (!writing.IsCompleted)
        {
            // A timed-out WebView call can still finish later. Keep observing
            // that one call instead of accumulating more requests behind it.
            if (pendingProgress is null || pendingProgress.IsCompleted)
                pendingProgress = ObserveProgressAsync(progress, reportFailure, progressTimeout);
            await Task.WhenAny(writing, Task.Delay(heartbeatInterval));
        }
        // Preserve cancellation/failure; progress never authorizes a save.
        await writing;
    }

    private static async Task ObserveProgressAsync(Func<Task> progress, Action<Exception> reportFailure, TimeSpan timeout)
    {
        try
        {
            var pending = progress() ?? throw new InvalidOperationException("Native save progress returned no task.");
            using var deadline = new System.Threading.CancellationTokenSource();
            if (await Task.WhenAny(pending, Task.Delay(timeout, deadline.Token)).ConfigureAwait(false) != pending)
                Report(new TimeoutException("Native save progress did not complete within its deadline."), reportFailure);
            else deadline.Cancel();
            // Observe a late fault even when the write has already committed.
            // This task remains pending after timeout, limiting progress to one
            // outstanding call for this write without delaying its completion.
            await pending.ConfigureAwait(false);
        }
        catch (Exception error) { Report(error, reportFailure); }
    }

    private static void Report(Exception error, Action<Exception> reportFailure)
    {
        try { reportFailure(error); }
        catch (Exception reportingError)
        { System.Diagnostics.Trace.WriteLine("Native save progress reporting failed: " + reportingError.GetType().Name); }
    }
}
