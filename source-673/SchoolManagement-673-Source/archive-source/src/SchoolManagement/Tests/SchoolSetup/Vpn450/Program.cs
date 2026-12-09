using System.Diagnostics;
using System.Net;
using System.Net.Security;
using System.Net.Sockets;
using System.Security.Authentication;
using System.Security.Cryptography;
using System.Security.Cryptography.X509Certificates;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using SchoolManagement.Mobile;
using SchoolSetup;

internal static class SetupVpn450Tests
{
    private static int assertions;
    private static void Check(bool value, string message) { if (!value) throw new Exception(message); assertions++; }
    private static void Throws(Action action, string message) { try { action(); } catch { assertions++; return; } throw new Exception(message); }
    private static string school = "SCH-ABCDEFGH2345";
    private static string authority = "LAN435-" + new string('a', 32);
    private static byte[] ProfileBytes(JsonObject profile) => Encoding.UTF8.GetBytes(SchoolRouteAttestation449.CanonicalProfileJson(profile.ToJsonString()));
    private static void Atomic(string file, byte[] bytes) { var temp = file + ".test-" + Guid.NewGuid().ToString("N"); File.WriteAllBytes(temp, bytes); File.Move(temp, file, true); }
    public static async Task<int> Main(string[] args)
    {
        if (args.Length > 0 && args[0] == "--gateway") { await Gateway(args[1]); return 0; }
        if (args.Length > 0 && args[0] == "--supervisor") { await Supervisor(args[1]); return 0; }
        if (args.Length > 0 && args[0] == "--sleep") { await Task.Delay(Timeout.Infinite); return 0; }
        if (args.Length > 0 && args[0] == "--exit") return 7;
        if (args.Length != 1) throw new Exception("Owned fixture directory required");
        var root = Path.GetFullPath(args[0]);
        if (!root.StartsWith(Path.GetTempPath(), StringComparison.OrdinalIgnoreCase) || !Path.GetFileName(root).StartsWith("SchoolManagement-Regression450-Setup-", StringComparison.Ordinal)) throw new Exception("Tests require owned temporary directory");
        Directory.CreateDirectory(root); var home = Path.Combine(root, "host"); var bridge = Path.Combine(home, "bridge"); Directory.CreateDirectory(bridge);
        using var key = RSA.Create(2048); var request = new CertificateRequest("CN=School450Fixture", key, HashAlgorithmName.SHA256, RSASignaturePadding.Pkcs1);
        request.CertificateExtensions.Add(new X509BasicConstraintsExtension(false, false, 0, false));
        using var certificate = request.CreateSelfSigned(DateTimeOffset.UtcNow.AddMinutes(-1), DateTimeOffset.UtcNow.AddDays(1));
        File.WriteAllText(Path.Combine(root, "server-cert.pem"), certificate.ExportCertificatePem()); File.WriteAllText(Path.Combine(root, "server-key.pem"), key.ExportPkcs8PrivateKeyPem());
        var pin = Convert.ToHexString(SHA256.HashData(certificate.RawData)).ToLowerInvariant();
        var listener = new TcpListener(IPAddress.Loopback, 0); listener.Start(); var port = ((IPEndPoint)listener.LocalEndpoint).Port; listener.Stop();
        var profile = new JsonObject { ["version"] = 1, ["schoolId"] = school, ["authorityId"] = authority, ["localEndpoint"] = $"https://192.168.87.2:{port}/api/sync", ["cloudEndpoint"] = "", ["certificateSha256"] = pin, ["mode"] = "local-relay" };
        var config = new JsonObject { ["profile"] = profile.DeepClone(), ["listen"] = "0.0.0.0:" + port, ["backend"] = "http://127.0.0.1:5153/api/sync", ["certFile"] = Path.Combine(root, "server-cert.pem"), ["keyFile"] = Path.Combine(root, "server-key.pem"), ["peerSecretFile"] = "synthetic-never-read", ["maxRequestBytes"] = 8388608, ["maxResponseBytes"] = 8388608 };
        var original = Encoding.UTF8.GetBytes(config.ToJsonString()); var configPath = Path.Combine(bridge, "local-host.json"); File.WriteAllBytes(configPath, original); File.WriteAllBytes(Path.Combine(bridge, "school-connection.public.json"), ProfileBytes(profile));
        var nextProfile = (JsonObject)profile.DeepClone(); nextProfile["privateEndpoint"] = $"https://100.75.8.9:{port}/api/sync";
        var nextConfig = (JsonObject)config.DeepClone(); nextConfig["profile"] = nextProfile.DeepClone(); var desired = Encoding.UTF8.GetBytes(nextConfig.ToJsonString()); var hash = SchoolRouteAttestation449.ProfileHash(nextProfile.ToJsonString());
        var children = new List<Process>(); var startCount = 0; var failNext = false;
        Process Start(string mode) { var info = new ProcessStartInfo("dotnet") { UseShellExecute = false, CreateNoWindow = true, RedirectStandardOutput = true, RedirectStandardError = true }; info.ArgumentList.Add(typeof(SetupVpn450Tests).Assembly.Location); info.ArgumentList.Add(mode); if (mode == "--gateway") info.ArgumentList.Add(configPath); var process = Process.Start(info)!; children.Add(process); return process; }
        Process StartGateway() { startCount++; var mode = failNext ? "--exit" : "--gateway"; failNext = false; return Start(mode); }
        void Remove(Process process) { children.Remove(process); }
        void WriteRequest(string requestedHash, DateTimeOffset? when = null) => Atomic(Path.Combine(bridge, "route-reload450.request.json"), JsonSerializer.SerializeToUtf8Bytes(new { protocol = 1, requestId = Guid.NewGuid().ToString("D"), schoolId = school, profileHash = requestedHash, createdAtUtc = (when ?? DateTimeOffset.UtcNow).ToString("O") }));
        string State() { using var doc = JsonDocument.Parse(File.ReadAllBytes(Path.Combine(bridge, "route-reload450.result.json"))); return doc.RootElement.GetProperty("state").GetString()!; }
        var log = new List<string>(); var cancellation = new CancellationTokenSource(TimeSpan.FromSeconds(50));
        try
        {
            BridgeRouteReload450.ValidateChange(original, desired, school, hash); Check(true, "VPN-only change accepted");
            foreach (var field in new[] { "schoolId", "authorityId", "certificateSha256", "localEndpoint", "cloudEndpoint" }) {
                var bad = (JsonObject)nextConfig.DeepClone(); bad["profile"]![field] = field == "schoolId" ? "SCH-ZYXWVUTS2345" : "changed";
                Throws(() => BridgeRouteReload450.ValidateChange(original, Encoding.UTF8.GetBytes(bad.ToJsonString()), school, hash), "Immutable field accepted: " + field);
            }
            foreach (var field in new[] { "backend", "listen", "keyFile", "certFile", "peerSecretFile" }) {
                var bad = (JsonObject)nextConfig.DeepClone(); bad[field] = "changed";
                Throws(() => BridgeRouteReload450.ValidateChange(original, Encoding.UTF8.GetBytes(bad.ToJsonString()), school, hash), "Runtime field accepted: " + field);
            }
            var api = Start("--sleep"); var database = Start("--sleep"); var gateway = StartGateway();
            var reloader = new BridgeRouteReload450(home, school);
            await Task.Delay(500); var beforePid = gateway.Id;
            Atomic(configPath, desired); Atomic(Path.Combine(bridge, "school-connection.public.json"), ProfileBytes(nextProfile)); WriteRequest(hash);
            gateway = await reloader.PollAsync(gateway, StartGateway, Remove, log.Add, cancellation.Token);
            Check(State() == "Ready", "Actual pinned gateway reload failed"); Check(gateway.Id != beforePid && startCount == 2, "Gateway was not restarted exactly once");
            Check(!api.HasExited && !database.HasExited, "API/database processes were stopped"); Check(File.ReadAllBytes(configPath).SequenceEqual(desired), "Desired config was not retained");
            var samePid = gateway.Id; gateway = await reloader.PollAsync(gateway, StartGateway, Remove, log.Add, cancellation.Token);
            Check(gateway.Id == samePid && startCount == 2, "Duplicate request restarted gateway");
            WriteRequest(hash); gateway = await reloader.PollAsync(gateway, StartGateway, Remove, log.Add, cancellation.Token);
            Check(State() == "Ready" && gateway.Id == samePid && startCount == 2, "New request for same route restarted gateway");
            WriteRequest(new string('f', 64)); gateway = await reloader.PollAsync(gateway, StartGateway, Remove, log.Add, cancellation.Token);
            Check(State() == "Rejected" && gateway.Id == samePid, "Wrong hash changed gateway");
            WriteRequest(hash, DateTimeOffset.UtcNow.AddMinutes(-6)); gateway = await reloader.PollAsync(gateway, StartGateway, Remove, log.Add, cancellation.Token);
            Check(State() == "Rejected" && gateway.Id == samePid, "Expired request changed gateway");
            // A failed candidate process must restore the old loaded route while preserving other children.
            Atomic(configPath, original); Atomic(Path.Combine(bridge, "school-connection.public.json"), ProfileBytes(profile)); WriteRequest(SchoolRouteAttestation449.ProfileHash(profile.ToJsonString())); failNext = true;
            gateway = await reloader.PollAsync(gateway, StartGateway, Remove, log.Add, cancellation.Token);
            Check(State() == "RolledBack", "Failed gateway did not report rollback"); Check(File.ReadAllBytes(configPath).SequenceEqual(desired), "Failed reload did not restore exact previous config");
            Check(!gateway.HasExited && !api.HasExited && !database.HasExited, "Rollback failed to preserve live services"); Check(startCount == 4, "Rollback started unexpected processes");
            File.WriteAllText(Path.Combine(root, "bridge-result.json"), JsonSerializer.Serialize(new { ok = true, assertions, actualOwnedGatewayStarts = startCount, otherProcessesPreserved = true, realSchoolDataAccessed = false, servicesUsed = false, fixture = root, log }));
            Console.WriteLine(File.ReadAllText(Path.Combine(root, "bridge-result.json"))); return 0;
        }
        catch (Exception error) { File.WriteAllText(Path.Combine(root, "bridge-result.json"), JsonSerializer.Serialize(new { ok = false, assertions, error = error.ToString(), log })); Console.Error.WriteLine(error); return 1; }
        finally { foreach (var process in children) { try { await BridgeRouteReload450.StopOwnedAsync(process, CancellationToken.None); } finally { process.Dispose(); } } }
    }
    private static async Task Gateway(string configPath)
    {
        using var doc = JsonDocument.Parse(File.ReadAllBytes(configPath)); var config = doc.RootElement; var profile = config.GetProperty("profile");
        using var pem = X509Certificate2.CreateFromPemFile(config.GetProperty("certFile").GetString()!, config.GetProperty("keyFile").GetString()!);
        // Windows Schannel requires a reloadable fixture key; no certificate store or production key is used.
        using var cert = X509CertificateLoader.LoadPkcs12(pem.Export(X509ContentType.Pfx), null, X509KeyStorageFlags.Exportable);
        var port = new Uri(profile.GetProperty("localEndpoint").GetString()!).Port; var listener = new TcpListener(IPAddress.Loopback, port); listener.Start();
        while (true) {
            var tcp = await listener.AcceptTcpClientAsync();
            _ = Task.Run(async () => {
                using (tcp) using (var stream = new SslStream(tcp.GetStream(), false)) {
                    try {
                        await stream.AuthenticateAsServerAsync(cert, false, SslProtocols.Tls12, false);
                        var buffer = new byte[4096]; _ = await stream.ReadAsync(buffer);
                        var payload = JsonSerializer.SerializeToUtf8Bytes(new { ok = true, hybridProtocol = 435, schoolId = profile.GetProperty("schoolId").GetString(), authorityId = profile.GetProperty("authorityId").GetString(), role = "local", backendReady = true, cloudReplicaReady = false, cloudEndpoint = profile.GetProperty("cloudEndpoint").GetString(), privateEndpoint = profile.TryGetProperty("privateEndpoint", out var endpoint) ? endpoint.GetString() : "" });
                        var header = Encoding.ASCII.GetBytes("HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nContent-Length: " + payload.Length + "\r\nConnection: close\r\n\r\n"); await stream.WriteAsync(header); await stream.WriteAsync(payload);
                    } catch (Exception error) when (error is IOException or AuthenticationException) { }
                }
            });
        }
    }
    private static async Task Supervisor(string home)
    {
        home = Path.GetFullPath(home);
        if (!home.StartsWith(Path.GetTempPath(), StringComparison.OrdinalIgnoreCase) || !home.Contains("SchoolManagement-Regression450-Setup-", StringComparison.Ordinal)) throw new Exception("Owned test home required");
        var configPath = Path.Combine(home, "bridge", "local-host.json");
        Process Start() { var info = new ProcessStartInfo("dotnet") { UseShellExecute = false, CreateNoWindow = true }; info.ArgumentList.Add(typeof(SetupVpn450Tests).Assembly.Location); info.ArgumentList.Add("--gateway"); info.ArgumentList.Add(configPath); return Process.Start(info)!; }
        var gateway = Start(); var reload = new BridgeRouteReload450(home, school);
        try {
            while (!File.Exists(Path.Combine(home, "bridge", "supervisor-stop.test"))) {
                gateway = await reload.PollAsync(gateway, Start, _ => { }, Console.WriteLine, CancellationToken.None);
                if (gateway.HasExited) throw new Exception("Synthetic gateway exited");
                await Task.Delay(100);
            }
        } finally { await BridgeRouteReload450.StopOwnedAsync(gateway, CancellationToken.None); gateway.Dispose(); }
    }
}
