using System.Diagnostics;
using System.Net.Http;
using System.ServiceProcess;
using System.Text.Json;
using System.Text.RegularExpressions;

namespace SchoolSetup;

// Owns exactly one school's children. SCM restarts this service after an unexpected exit.
internal sealed class SchoolService : ServiceBase
{
    private readonly string school;
    private readonly List<Process> children = [];
    private CancellationTokenSource? stop;
    private Task? worker;
    private readonly object logLock = new();
    private string Home => Path.Combine(Program.Root, "artifacts", "LocalHost435", school);
    internal SchoolService(string id)
    {
        if (!Regex.IsMatch(id, "^SCH-[A-Z2-9]{6,24}$")) throw new ArgumentException("Invalid school code");
        school = id; ServiceName = "IntegratedSchool-" + id; CanStop = true; CanShutdown = true; AutoLog = false;
    }
    private void Log(string text) { lock (logLock) File.AppendAllText(Path.Combine(Home, "service.log"), DateTime.UtcNow.ToString("O") + " " + text + Environment.NewLine); }
    protected override void OnStart(string[] args)
    {
        stop = new CancellationTokenSource();
        worker = Task.Run(async () => { try { await Run(stop.Token); } catch (OperationCanceledException) when (stop.IsCancellationRequested) { } catch (Exception e) { Log(e.ToString()); Cleanup(); Environment.Exit(1); } });
    }
    protected override void OnStop() { RequestAdditionalTime(45000); stop?.Cancel(); worker?.GetAwaiter().GetResult(); Cleanup(); }
    protected override void OnShutdown() => OnStop();
    internal static void ConsoleRun(string id)
    {
        using var service = new SchoolService(id);
        using var cancellation = new CancellationTokenSource();
        Console.CancelKeyPress += (_, e) => { e.Cancel = true; cancellation.Cancel(); };
        var stopFile = Path.Combine(service.Home, "console-stop.request");
        if (File.Exists(stopFile)) throw new IOException("Previous console stop marker exists; use a fresh test fixture");
        var watch = Task.Run(async () => { while (!cancellation.IsCancellationRequested) { if (File.Exists(stopFile)) { cancellation.Cancel(); break; } await Task.Delay(300); } });
        try { service.Run(cancellation.Token).GetAwaiter().GetResult(); }
        catch (OperationCanceledException) when (cancellation.IsCancellationRequested) { }
        finally { cancellation.Cancel(); watch.GetAwaiter().GetResult(); service.Cleanup(); }
    }
    private Process Child(string exe, string cwd, IEnumerable<string> args, Dictionary<string, string>? env = null)
    {
        var info = new ProcessStartInfo(exe) { WorkingDirectory = cwd, UseShellExecute = false, CreateNoWindow = true, RedirectStandardOutput = true, RedirectStandardError = true };
        foreach (var arg in args) info.ArgumentList.Add(arg);
        if (env != null) foreach (var pair in env) info.Environment[pair.Key] = pair.Value;
        var p = new Process { StartInfo = info };
        p.OutputDataReceived += (_, e) => { if (e.Data != null) Log(e.Data); };
        p.ErrorDataReceived += (_, e) => { if (e.Data != null) Log(e.Data); };
        p.Start(); p.BeginOutputReadLine(); p.BeginErrorReadLine(); children.Add(p); return p;
    }
    private async Task Run(CancellationToken cancellation)
    {
        HostStartupPolicy508.AssertCanStart(Home);
        Provisioning449.AssertRuntimeOwnership(Program.Root, school);
        using var doc = JsonDocument.Parse(File.ReadAllText(Path.Combine(Home, "host.json")));
        var c = doc.RootElement;
        if (c.GetProperty("schoolId").GetString() != school || !string.Equals(c.GetProperty("home").GetString(), Home, StringComparison.OrdinalIgnoreCase)) throw new IOException("School/path mismatch");
        var credentialPolicy508 = HostStartupPolicy508.CredentialFirstLogin(c);
        // Runtime locations are fixed by the payload, never arbitrary paths from configuration.
        var pg = Path.Combine(Program.Root, "Dependencies", "PostgreSQL", "bin");
        var backend = Path.Combine(Program.Root, "artifacts", "Build435", "Runtime", "Backend");
        var bridge = Path.Combine(Program.Root, "DistributionTools", $"school-bridge-windows-{BackendRuntimeRequirements464.WindowsArchitecture}.exe");
        var databasePort = c.GetProperty("databasePort").GetInt32(); var apiPort = c.GetProperty("apiPort").GetInt32();
        var ports = new[] { databasePort, apiPort, c.GetProperty("tlsPort").GetInt32() };
        if (ports.Distinct().Count() != 3 || ports.Any(p => p < 1024 || p > 65535)) throw new IOException("Invalid ports");
        if (System.Net.NetworkInformation.IPGlobalProperties.GetIPGlobalProperties().GetActiveTcpListeners().Any(e => ports.Contains(e.Port))) throw new IOException("School port is already in use; existing processes were preserved");
        // postgres runs directly as a child so stopping the service does not leave an orphan.
        var database = Child(Path.Combine(pg, "postgres.exe"), Home, ["-D", Path.Combine(Home, "postgres-data")]);
        await WaitReady(async () => {
            var p = new ProcessStartInfo(Path.Combine(pg, "pg_isready.exe")) { UseShellExecute = false, CreateNoWindow = true, RedirectStandardOutput = true, RedirectStandardError = true };
            foreach (var a in new[] { "-h", "127.0.0.1", "-p", databasePort.ToString(), "-t", "1" }) p.ArgumentList.Add(a);
            using var check = Process.Start(p)!; await check.WaitForExitAsync(cancellation); return check.ExitCode == 0;
        }, database, cancellation);
        var apiEnvironment = new Dictionary<string, string> {
            ["SCHOOL_DB_CONNECTION_FILE"] = Path.Combine(Home, "database.private"), ["SCHOOL_DB_CONNECTION"] = "",
            ["SCHOOL_BOOTSTRAP_KEY_FILE"] = Path.Combine(Home, "bootstrap.private"), ["SCHOOL_BOOTSTRAP_KEY"] = "",
            ["NativeApi__Enabled"] = "true", ["SyncV2__RowStorageEnabled"] = "true", ["NativeApi__AllowSchoolRegistration"] = "true", ["Supabase__Enabled"] = "false",
            ["SchoolDirectory__Enabled"] = "false"
        };
        if (credentialPolicy508 is { } credentialLogin508)
            apiEnvironment["NativeApi__CredentialFirstLogin508Enabled"] = credentialLogin508 ? "true" : "false";
        var api = Child(Path.Combine(backend, "SchoolManagement.SyncApi.exe"), backend, ["--urls", "http://127.0.0.1:" + apiPort], apiEnvironment);
        using var http = new HttpClient { Timeout = TimeSpan.FromSeconds(15) };
        await WaitReady(async () => {
            using var response = await http.GetAsync("http://127.0.0.1:" + apiPort + "/health", cancellation);
            using var health = JsonDocument.Parse(await response.Content.ReadAsStringAsync(cancellation));
            return response.IsSuccessStatusCode && health.RootElement.GetProperty("status").GetString() == "READY";
        }, api, cancellation);
        // The TLS identity endpoint has a short backend deadline. Warm the real sync
        // handler before exposing the gateway, just like the existing host launcher.
        await WaitReady(async () => {
            using var content = new StringContent("{\"action\":\"health\"}",System.Text.Encoding.UTF8,"application/json");
            using var response = await http.PostAsync("http://127.0.0.1:" + apiPort + "/api/sync",content,cancellation);
            using var health = JsonDocument.Parse(await response.Content.ReadAsStringAsync(cancellation));
            return response.IsSuccessStatusCode && health.RootElement.GetProperty("ok").GetBoolean() && health.RootElement.GetProperty("status").GetString() == "READY";
        }, api, cancellation);
        Process StartGateway() => Child(bridge, Home, ["local", "--config", Path.Combine(Home, "bridge", "local-host.json")]);
        var gateway = StartGateway();
        var routeReload = new BridgeRouteReload450(Home, school);
        Child(Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.System), "WindowsPowerShell", "v1.0", "powershell.exe"), Home,
            ["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-File", Path.Combine(Program.Root, "Tools", "SourceDelivery435", "SchoolBootstrap459.ps1"), "-HostRoot", Home]);
        Log("School processes started; account registration and phone acceptance are separate checks.");
        using var publisherStop = CancellationTokenSource.CreateLinkedTokenSource(cancellation);
        var publisher = Task.WhenAll(
            Provisioning449.RunPublisherAsync(Program.Root, school, Log, publisherStop.Token),
            HostRoutePublication492.RunAsync(Program.Root, school, Log, publisherStop.Token));
        try {
            while (!cancellation.IsCancellationRequested) {
                gateway = await routeReload.PollAsync(gateway, StartGateway, process => children.Remove(process), Log, cancellation);
                if (children.Any(p => p.HasExited)) throw new IOException("A school process exited");
                await Task.Delay(1000, cancellation);
            }
        }
        finally { publisherStop.Cancel(); await publisher; }
    }
    private async Task WaitReady(Func<Task<bool>> probe, Process child, CancellationToken cancellation)
    {
        for (var i = 0; i < 60; i++) {
            cancellation.ThrowIfCancellationRequested(); if (child.HasExited) throw new IOException("School process exited during startup");
            try { if (await probe()) return; } catch (Exception e) when (e is HttpRequestException or TaskCanceledException or JsonException) { Log("Waiting: " + e.GetType().Name); }
            await Task.Delay(1000, cancellation);
        }
        throw new System.TimeoutException("School startup timeout");
    }
    private void Cleanup()
    {
        // Stop network consumers first, then request a normal PostgreSQL fast shutdown.
        foreach (var p in children.Skip(1).Reverse()) try { if (!p.HasExited) { p.Kill(true); p.WaitForExit(10000); } } catch (Exception e) { Log("Child stop: " + e.Message); }
        if (children.Count > 0 && !children[0].HasExited) {
            try { Program.Run(Path.Combine(Program.Root, "Dependencies", "PostgreSQL", "bin", "pg_ctl.exe"), ["-D", Path.Combine(Home, "postgres-data"), "-m", "fast", "-w", "-t", "30", "stop"], Home).GetAwaiter().GetResult(); }
            catch (Exception e) { Log("Database shutdown requires attention: " + e.Message); }
        }
        foreach (var p in children) p.Dispose(); children.Clear();
    }
}
