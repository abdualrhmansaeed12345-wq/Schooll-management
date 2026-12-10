using System.Diagnostics;
using System.Text.Json;
using SchoolManagement.Mobile;

var checks = new List<string>();
var timeout = TimeSpan.FromMilliseconds(45);
var heartbeat = TimeSpan.FromMilliseconds(10);
TaskCompletionSource NewSignal() => new(TaskCreationOptions.RunContinuationsAsynchronously);
void Check(bool condition, string name) { if (!condition) throw new Exception(name); checks.Add(name); }
async Task Finishes(Task task) => await task.WaitAsync(TimeSpan.FromSeconds(3));
async Task Throws<T>(Task task, string name) where T : Exception
{ try { await task.WaitAsync(TimeSpan.FromSeconds(3)); } catch (T) { Check(true, name); return; } throw new Exception(name); }

// The original UI dependency blocks on progress even after SQLite completes.
var beforeWrite = NewSignal(); var beforeProgress = NewSignal();
async Task OriginalWait() { while (!beforeWrite.Task.IsCompleted) { await beforeProgress.Task.WaitAsync(TimeSpan.FromSeconds(15)); await Task.WhenAny(beforeWrite.Task, Task.Delay(TimeSpan.FromSeconds(5))); } await beforeWrite.Task; }
var beforeClock = Stopwatch.StartNew(); var before = OriginalWait(); beforeWrite.SetResult();
Check(!before.IsCompleted, "original loop still waits for advisory progress after disk completion");
await Task.Delay(250); beforeProgress.SetResult(); await Finishes(before); var beforeMs = beforeClock.Elapsed.TotalMilliseconds;

var writing = NewSignal(); var progress = NewSignal(); var lateFailure = NewSignal(); var progressCalls = 0;
var clock = Stopwatch.StartNew();
var wait = NativeSaveProgress446.WaitAsync(writing.Task, () => { progressCalls++; return progress.Task; }, _ => lateFailure.TrySetResult(), timeout, heartbeat);
writing.SetResult(); await Finishes(wait); var afterMs = clock.Elapsed.TotalMilliseconds;
Check(!progress.Task.IsCompleted, "disk completion returns while advisory progress is still pending");
Check(progressCalls == 1, "fast write starts at most one progress request");
progress.SetException(new IOException("Synthetic late WebView failure")); await Finishes(lateFailure.Task);
Check(wait.IsCompletedSuccessfully, "late progress failure cannot change committed save result");

writing = NewSignal(); var twoHeartbeats = NewSignal(); progressCalls = 0;
wait = NativeSaveProgress446.WaitAsync(writing.Task, () => { if (++progressCalls >= 2) twoHeartbeats.TrySetResult(); return Task.CompletedTask; }, _ => throw new Exception("Unexpected failure"), timeout, heartbeat);
await Finishes(twoHeartbeats.Task);
Check(!wait.IsCompleted, "successful progress heartbeats never acknowledge uncommitted disk");
writing.SetResult(); await Finishes(wait);
Check(progressCalls >= 2, "slow writes retain progress heartbeat");

writing = NewSignal(); progress = NewSignal();
wait = NativeSaveProgress446.WaitAsync(writing.Task, () => progress.Task, _ => { }, timeout, heartbeat);
writing.SetException(new IOException("Synthetic disk failure")); await Throws<IOException>(wait, "disk failure remains a save failure"); progress.SetResult();
writing = NewSignal();
wait = NativeSaveProgress446.WaitAsync(writing.Task, () => Task.CompletedTask, _ => { }, timeout, heartbeat);
writing.SetCanceled(); await Throws<TaskCanceledException>(wait, "disk cancellation remains cancellation");

writing = NewSignal(); var syncFailure = NewSignal();
wait = NativeSaveProgress446.WaitAsync(writing.Task, () => throw new IOException("Synthetic synchronous progress failure"), _ => syncFailure.TrySetResult(), timeout, heartbeat);
await Finishes(syncFailure.Task); Check(!wait.IsCompleted, "synchronous progress failure does not acknowledge disk"); writing.SetResult(); await Finishes(wait);

writing = NewSignal(); var asyncFailure = NewSignal();
wait = NativeSaveProgress446.WaitAsync(writing.Task, () => Task.FromException(new IOException("Synthetic asynchronous progress failure")), _ => asyncFailure.TrySetResult(), timeout, heartbeat);
await Finishes(asyncFailure.Task); Check(!wait.IsCompleted, "asynchronous progress failure does not acknowledge disk"); writing.SetResult(); await Finishes(wait);

writing = NewSignal(); progress = NewSignal(); var timedOut = NewSignal(); lateFailure = NewSignal(); var timeouts = 0; var lateFaults = 0; progressCalls = 0;
wait = NativeSaveProgress446.WaitAsync(writing.Task, () => { progressCalls++; return progress.Task; }, error => { if (error is TimeoutException) { timeouts++; timedOut.TrySetResult(); } else { lateFaults++; lateFailure.TrySetResult(); } }, timeout, heartbeat);
await Finishes(timedOut.Task); await Task.Delay(heartbeat * 4);
Check(timeouts == 1 && progressCalls == 1, "timed-out outstanding progress is reported once and never overlapped");
Check(!wait.IsCompleted, "progress timeout never acknowledges unfinished disk");
writing.SetResult(); await Finishes(wait); Check(!progress.Task.IsCompleted, "disk can finish after progress timeout without awaiting UI");
progress.SetException(new IOException("Synthetic post-timeout late failure")); await Finishes(lateFailure.Task);
Check(lateFaults == 1 && timeouts == 1, "late fault after timeout remains observed exactly once");

progressCalls = 0;
await Finishes(NativeSaveProgress446.WaitAsync(Task.CompletedTask, () => { progressCalls++; return Task.CompletedTask; }, _ => { }, timeout, heartbeat));
Check(progressCalls == 0, "already committed write starts no progress request");
writing = NewSignal(); var nullProgress = NewSignal();
wait = NativeSaveProgress446.WaitAsync(writing.Task, () => null!, _ => nullProgress.TrySetResult(), timeout, heartbeat);
await Finishes(nullProgress.Task); Check(!wait.IsCompleted, "invalid progress task cannot authorize disk"); writing.SetResult(); await Finishes(wait);
writing = NewSignal();
wait = NativeSaveProgress446.WaitAsync(writing.Task, () => throw new IOException("Synthetic progress failure"), _ => throw new IOException("Synthetic diagnostics failure"), timeout, heartbeat);
writing.SetResult(); await Finishes(wait); Check(wait.IsCompletedSuccessfully, "diagnostic callback failure cannot overturn disk success");

var root = Path.GetFullPath(Path.Combine(AppContext.BaseDirectory, "../../../../.."));
var source = File.ReadAllText(Path.Combine(root, "MainPage.cs"));
Check(source.Contains("await NativeSaveProgress446.WaitAsync(writing,") && source.Contains("() => CurrentDocument() ? savingView.EvaluateJavaScriptAsync(sqliteProgress446) : Task.CompletedTask") && source.Contains("NativeSaveProgress446.CurrentScript(progress, seq, generation)"), "native call keeps current document guard and guarded progress script");
Check(source.IndexOf("await NativeSaveProgress446.WaitAsync(writing,", StringComparison.Ordinal) < source.IndexOf("durableWritten = true;", StringComparison.Ordinal), "native durable completion remains after actual write task");
string Prefix(string sequence) => "if(window.__schoolUiGeneration313==='DOC'&&window.v139NativeSaveProgress)window.v139NativeSaveProgress(" + JsonSerializer.Serialize(sequence) + ",\"9\",";
var scripts = JsonSerializer.Serialize(new { numeric = NativeSaveProgress446.CurrentScript(Prefix("7"), "7", "9"), manual = NativeSaveProgress446.CurrentScript(Prefix("flush"), "flush", "9") });
const string nodeScript = """
const vm=require('node:vm'),scripts=JSON.parse(process.argv[1]);let checks=0;
function run(name,script,patch,expected){let calls=0;const window={__schoolUiGeneration313:'DOC',__schoolNativeSavePending:true,__schoolNativeSaveGeneration:9,__schoolNativeSaveSeq:7,v139NativeSaveProgress(){calls++;},...patch};vm.runInNewContext(script,{window});if(calls!==expected)throw Error(name);checks++;}
run('current pending write progress',scripts.numeric,{},1);
run('late progress after ACK',scripts.numeric,{__schoolNativeSavePending:false},0);
run('unset pending does not authorize progress',scripts.numeric,{__schoolNativeSavePending:undefined},0);
run('older generation',scripts.numeric,{__schoolNativeSaveGeneration:10},0);
run('older sequence',scripts.numeric,{__schoolNativeSaveSeq:8},0);
run('older document',scripts.numeric,{__schoolUiGeneration313:'NEW'},0);
run('manual flush pending',scripts.manual,{__schoolNativeSaveSeq:100},1);
run('manual flush after ACK',scripts.manual,{__schoolNativeSaveSeq:100,__schoolNativeSavePending:false},0);
process.stdout.write(JSON.stringify({ok:true,checks}));
""";
using (var node = new Process { StartInfo = new ProcessStartInfo("node") { RedirectStandardOutput = true, RedirectStandardError = true, UseShellExecute = false, CreateNoWindow = true } })
{
    node.StartInfo.ArgumentList.Add("-e"); node.StartInfo.ArgumentList.Add(nodeScript); node.StartInfo.ArgumentList.Add(scripts);
    node.Start(); var output = node.StandardOutput.ReadToEnd(); var error = node.StandardError.ReadToEnd(); node.WaitForExit();
    if (node.ExitCode != 0) throw new Exception("Generated progress script verification failed: " + error);
    using var result = JsonDocument.Parse(output);
    Check(result.RootElement.GetProperty("ok").GetBoolean() && result.RootElement.GetProperty("checks").GetInt32() == 8, "generated JavaScript ignores ACKed/stale writes and permits a current pending manual flush (8 VM checks)");
}
Console.WriteLine(JsonSerializer.Serialize(new { ok = true, checksPassed = checks.Count, checks, imposedProgressWaitMs = 250, originalElapsedMs = beforeMs, fixedElapsedMs = afterMs, syntheticTasksOnly = true, schoolDataRead = false }));
