using System.Diagnostics;
using System.Net.Http;
using System.Security.Cryptography;
using System.Text.Json;
using SchoolManagement.Mobile;

namespace SchoolSetup;

// Restarts only the gateway Process owned by SchoolService. PostgreSQL and the sync API remain running.
internal sealed class BridgeRouteReload450
{
    private readonly string home;
    private readonly string school;
    private readonly string configPath;
    private byte[] activeConfig;
    private string activeProfileHash;
    private string handledRequest = "";
    internal BridgeRouteReload450(string home, string school)
    {
        this.home = Path.GetFullPath(home); this.school = school;
        configPath = Path.Combine(this.home, "bridge", "local-host.json");
        activeConfig = Read(configPath, 16384);
        activeProfileHash = ProfileHash(activeConfig);
    }
    private static byte[] Read(string file, int limit)
    {
        for (var current = file; current != null; current = Path.GetDirectoryName(current))
            if ((File.Exists(current) || Directory.Exists(current)) && (File.GetAttributes(current) & FileAttributes.ReparsePoint) != 0) throw new IOException("Linked gateway path");
        using var stream = new FileStream(file, FileMode.Open, FileAccess.Read, FileShare.ReadWrite | FileShare.Delete);
        if (stream.Length > limit) throw new IOException("Gateway metadata limit");
        var bytes = new byte[checked((int)stream.Length)]; stream.ReadExactly(bytes); return bytes;
    }
    private static string ProfileHash(byte[] config)
    {
        using var doc = JsonDocument.Parse(config);
        return SchoolRouteAttestation449.ProfileHash(doc.RootElement.GetProperty("profile").GetRawText());
    }
    internal static void ValidateChange(byte[] before, byte[] after, string school, string expectedHash)
    {
        using var oldDoc = JsonDocument.Parse(before); using var newDoc = JsonDocument.Parse(after);
        var oldConfig = oldDoc.RootElement; var newConfig = newDoc.RootElement;
        if (newConfig.ValueKind != JsonValueKind.Object || oldConfig.EnumerateObject().Count() != newConfig.EnumerateObject().Count() || newConfig.EnumerateObject().Select(p => p.Name).Distinct().Count() != newConfig.EnumerateObject().Count()) throw new IOException("Gateway configuration shape changed");
        foreach (var field in oldConfig.EnumerateObject())
            if (field.Name != "profile" && (!newConfig.TryGetProperty(field.Name, out var value) || !JsonElement.DeepEquals(field.Value, value))) throw new IOException("Gateway runtime configuration changed");
        var oldProfile = oldConfig.GetProperty("profile"); var newProfile = newConfig.GetProperty("profile");
        _ = SchoolRouteAttestation449.ParseProfile(oldProfile, school);
        _ = SchoolRouteAttestation449.ParseProfile(newProfile, school);
        foreach (var name in new[] { "schoolId", "authorityId", "localEndpoint", "certificateSha256", "mode", "cloudEndpoint" })
            if (oldProfile.GetProperty(name).GetString() != newProfile.GetProperty(name).GetString()) throw new IOException("Gateway immutable identity changed");
        if (SchoolRouteAttestation449.ProfileHash(newProfile.GetRawText()) != expectedHash) throw new IOException("Gateway profile hash mismatch");
        var local = new Uri(newProfile.GetProperty("localEndpoint").GetString()!);
        if (newConfig.GetProperty("listen").GetString() != "0.0.0.0:" + local.Port) throw new IOException("Gateway wildcard listener mismatch");
        if (newProfile.TryGetProperty("privateEndpoint", out var remote) && new Uri(remote.GetString()!).Port != local.Port) throw new IOException("Gateway VPN port changed");
    }
    private static void Atomic(string file, byte[] bytes)
    {
        var temporary = file + ".450-" + Guid.NewGuid().ToString("N") + ".tmp";
        using (var stream = new FileStream(temporary, FileMode.CreateNew, FileAccess.Write, FileShare.None)) { stream.Write(bytes); stream.Flush(true); }
        File.Move(temporary, file, true);
    }
    internal static void ValidatePublicChange469(byte[] before, byte[] after, string school, string expectedHash)
    {
        using var oldDoc = JsonDocument.Parse(before); using var newDoc = JsonDocument.Parse(after);
        var oldConfig = oldDoc.RootElement; var next = newDoc.RootElement;
        if (oldConfig.ValueKind != JsonValueKind.Object || next.ValueKind != JsonValueKind.Object ||
            oldConfig.EnumerateObject().Select(p => p.Name).Distinct().Count() != oldConfig.EnumerateObject().Count() ||
            next.EnumerateObject().Select(p => p.Name).Distinct().Count() != next.EnumerateObject().Count()) throw new IOException("Duplicate public gateway configuration");
        foreach (var field in oldConfig.EnumerateObject())
            if (field.Name is not ("profile" or "publicListen") && (!next.TryGetProperty(field.Name, out var value) || !JsonElement.DeepEquals(field.Value, value))) throw new IOException("Public route cannot change gateway runtime");
        foreach (var field in next.EnumerateObject())
            if (field.Name != "publicListen" && !oldConfig.TryGetProperty(field.Name, out _)) throw new IOException("Unexpected public gateway field");
        var oldProfile = oldConfig.GetProperty("profile"); var profile = next.GetProperty("profile");
        _ = SchoolRouteAttestation449.ParseProfile(oldProfile, school); _ = SchoolRouteAttestation449.ParseProfile(profile, school);
        foreach (var name in new[] { "schoolId", "authorityId", "localEndpoint", "certificateSha256", "mode", "version" })
            if (!JsonElement.DeepEquals(oldProfile.GetProperty(name), profile.GetProperty(name))) throw new IOException("Public route cannot replace school identity");
        string Private(JsonElement p) => p.TryGetProperty("privateEndpoint", out var x) ? x.GetString() ?? "" : "";
        if (Private(oldProfile) != Private(profile)) throw new IOException("Public route cannot change the existing VPN");
        if (SchoolRouteAttestation449.ProfileHash(profile.GetRawText()) != expectedHash) throw new IOException("Public route profile hash mismatch");
        var local = new Uri(profile.GetProperty("localEndpoint").GetString()!);
        if (next.GetProperty("listen").GetString() != "0.0.0.0:" + local.Port) throw new IOException("Public route cannot disable LAN");
        if (next.TryGetProperty("publicListen", out var listen))
        {
            var text = listen.GetString() ?? "";
            if (text.Length > 0 && (!Uri.TryCreate("http://" + text, UriKind.Absolute, out var uri) || uri.Host != "127.0.0.1" ||
                uri.Port < 1024 || text != "127.0.0.1:" + uri.Port || uri.Port == local.Port ||
                uri.Port == new Uri(next.GetProperty("backend").GetString()!).Port || profile.GetProperty("cloudEndpoint").GetString()!.Length == 0)) throw new IOException("Tunnel origin must be a separate literal loopback port");
        }
    }
    private void Reply(string requestId, string hash, string state, string? error = null) => Atomic(Path.Combine(home, "bridge", "route-reload450.result.json"), JsonSerializer.SerializeToUtf8Bytes(new { protocol = 1, requestId, schoolId = school, profileHash = hash, state, error, observedAtUtc = DateTimeOffset.UtcNow.ToString("O") }));
    internal async Task<Process> PollAsync(Process gateway, Func<Process> startGateway, Action<Process> removeGateway, Action<string> log, CancellationToken cancellation,
        Func<byte[], CancellationToken, Task>? testProbe = null)
    {
        var file = Path.Combine(home, "bridge", "route-reload450.request.json");
        if (!File.Exists(file)) return gateway;
        string id = "", hash = "";
        try
        {
            using var doc = JsonDocument.Parse(Read(file, 4096)); var request = doc.RootElement;
            if (request.ValueKind != JsonValueKind.Object || request.EnumerateObject().Count() != 5 || request.EnumerateObject().Select(p => p.Name).Distinct().Count() != 5 || request.GetProperty("protocol").GetInt32() is not (1 or 2) || request.GetProperty("schoolId").GetString() != school) throw new IOException("Gateway request identity invalid");
            id = request.GetProperty("requestId").GetString()!; hash = request.GetProperty("profileHash").GetString()!;
            if (!Guid.TryParseExact(id, "D", out var guid) || guid.ToString("D") != id || hash.Length != 64 || hash.Any(c => c is not (>= 'a' and <= 'f') and not (>= '0' and <= '9'))) throw new IOException("Gateway request invalid");
            if (id == handledRequest) return gateway;
            if (!DateTimeOffset.TryParse(request.GetProperty("createdAtUtc").GetString(), out var created) || created < DateTimeOffset.UtcNow.AddMinutes(-5) || created > DateTimeOffset.UtcNow.AddSeconds(15)) throw new IOException("Gateway request expired");
            var desired = Read(configPath, 16384);
            if (request.GetProperty("protocol").GetInt32() == 2) ValidatePublicChange469(activeConfig, desired, school, hash);
            else ValidateChange(activeConfig, desired, school, hash);
            var publicBytes = Read(Path.Combine(home, "bridge", "school-connection.public.json"), 16384);
            if (SchoolRouteAttestation449.ProfileHash(System.Text.Encoding.UTF8.GetString(publicBytes)) != hash) throw new IOException("Gateway request public profile mismatch");
            var probe = testProbe ?? ProbeAsync;
            if (hash == activeProfileHash && SHA256.HashData(activeConfig).SequenceEqual(SHA256.HashData(desired)))
            {
                await probe(activeConfig, cancellation); handledRequest = id; Reply(id, hash, "Ready"); return gateway;
            }
            var previous = activeConfig;
            var changed = false;
            try
            {
                await StopOwnedAsync(gateway, cancellation); removeGateway(gateway); gateway.Dispose();
                gateway = startGateway(); changed = true;
                Exception? last = null;
                for (var attempt = 0; attempt < 20; attempt++)
                {
                    cancellation.ThrowIfCancellationRequested();
                    if (gateway.HasExited) throw new IOException("Reloaded gateway exited");
                    try { await probe(desired, cancellation); last = null; break; }
                    catch (Exception error) when (error is not OperationCanceledException) { last = error; await Task.Delay(500, cancellation); }
                }
                if (last != null) throw new IOException("Reloaded gateway identity was not confirmed", last);
                activeConfig = desired; activeProfileHash = hash; handledRequest = id; Reply(id, hash, "Ready");
                log("School gateway route reloaded and pinned identity confirmed. Database/API processes retained.");
            }
            catch (Exception failure) when (!cancellation.IsCancellationRequested)
            {
                if (changed) { await StopOwnedAsync(gateway, cancellation); removeGateway(gateway); gateway.Dispose(); }
                // Roll back only the exact candidate we loaded, never a concurrent administrator change.
                if (!SHA256.HashData(Read(configPath, 16384)).SequenceEqual(SHA256.HashData(desired))) throw new IOException("Gateway rollback conflict", failure);
                Atomic(configPath, previous);
                gateway = startGateway();
                Exception? restoreError = null;
                for (var attempt = 0; attempt < 20; attempt++)
                {
                    cancellation.ThrowIfCancellationRequested();
                    if (gateway.HasExited) throw new IOException("Restored gateway exited");
                    try { await probe(previous, cancellation); restoreError = null; break; }
                    catch (Exception error) when (error is not OperationCanceledException) { restoreError = error; await Task.Delay(500, cancellation); }
                }
                if (restoreError != null) throw new IOException("Restored gateway identity was not confirmed", restoreError);
                handledRequest = id; Reply(id, hash, "RolledBack", failure.GetType().Name);
                log("Gateway reload failed; the previous owned gateway configuration was restored. Database/API processes retained.");
            }
        }
        catch (Exception error) when (!cancellation.IsCancellationRequested)
        {
            // Invalid requests never stop a process. A rejected valid ID remains visible to the caller.
            if (Guid.TryParseExact(id, "D", out _)) { handledRequest = id; Reply(id, hash, "Rejected", error.GetType().Name); }
            log("School gateway route request rejected: " + error.GetType().Name);
        }
        return gateway;
    }
    internal static async Task StopOwnedAsync(Process process, CancellationToken cancellation)
    {
        if (process.HasExited) return;
        process.Kill(entireProcessTree: true);
        using var timeout = CancellationTokenSource.CreateLinkedTokenSource(cancellation); timeout.CancelAfter(TimeSpan.FromSeconds(5));
        await process.WaitForExitAsync(timeout.Token);
    }
    private static async Task ProbeAsync(byte[] config, CancellationToken cancellation)
    {
        using var doc = JsonDocument.Parse(config); var profile = doc.RootElement.GetProperty("profile");
        var pin = profile.GetProperty("certificateSha256").GetString(); var school = profile.GetProperty("schoolId").GetString(); var authority = profile.GetProperty("authorityId").GetString();
        var remote = profile.TryGetProperty("privateEndpoint", out var value) ? value.GetString() ?? "" : "";
        using var handler = new HttpClientHandler { UseProxy = false, AllowAutoRedirect = false };
        handler.ServerCertificateCustomValidationCallback = (_, cert, _, _) => cert != null && DateTime.UtcNow >= cert.NotBefore.ToUniversalTime() && DateTime.UtcNow <= cert.NotAfter.ToUniversalTime() && Convert.ToHexString(SHA256.HashData(cert.RawData)).Equals(pin, StringComparison.OrdinalIgnoreCase);
        using var client = new HttpClient(handler) { Timeout = TimeSpan.FromSeconds(3) };
        var port = new Uri(profile.GetProperty("localEndpoint").GetString()!).Port;
        using var response = await client.GetAsync("https://127.0.0.1:" + port + "/hybrid435/identity", HttpCompletionOption.ResponseHeadersRead, cancellation);
        if (!response.IsSuccessStatusCode) throw new IOException("Gateway identity status");
        await using var body = await response.Content.ReadAsStreamAsync(cancellation); using var buffer = new MemoryStream(); var bytes = new byte[4096];
        for (int count; (count = await body.ReadAsync(bytes, cancellation)) > 0;) { if (buffer.Length + count > 12000) throw new IOException("Gateway identity limit"); buffer.Write(bytes, 0, count); }
        using var identity = JsonDocument.Parse(buffer.ToArray()); var i = identity.RootElement;
        var actualRemote = i.TryGetProperty("privateEndpoint", out var advertised) ? advertised.GetString() ?? "" : "";
        if (!i.GetProperty("ok").GetBoolean() || i.GetProperty("hybridProtocol").GetInt32() != 435 || i.GetProperty("schoolId").GetString() != school || i.GetProperty("authorityId").GetString() != authority || i.GetProperty("role").GetString() != "local" || !i.GetProperty("backendReady").GetBoolean() || i.GetProperty("cloudReplicaReady").ValueKind != JsonValueKind.False || i.GetProperty("cloudEndpoint").GetString() != profile.GetProperty("cloudEndpoint").GetString() || actualRemote != remote) throw new IOException("Gateway pinned identity mismatch");
        if (doc.RootElement.TryGetProperty("publicListen", out var listen) && listen.GetString() is { Length: > 0 } origin)
        {
            using var publicResponse = await client.GetAsync("http://" + origin + "/hybrid435/" + school + "/identity", HttpCompletionOption.ResponseHeadersRead, cancellation);
            if (!publicResponse.IsSuccessStatusCode || publicResponse.Content.Headers.ContentLength > 12000) throw new IOException("Tunnel origin identity status");
            await using var stream = await publicResponse.Content.ReadAsStreamAsync(cancellation); using var output = new MemoryStream();
            for (int count; (count = await stream.ReadAsync(bytes, cancellation)) > 0;) { if (output.Length + count > 12000) throw new IOException("Tunnel origin identity limit"); output.Write(bytes, 0, count); }
            using var publicIdentity = JsonDocument.Parse(output.ToArray()); var p = publicIdentity.RootElement;
            if (!p.GetProperty("ok").GetBoolean() || p.GetProperty("hybridProtocol").GetInt32() != 435 || p.GetProperty("schoolId").GetString() != school || p.GetProperty("authorityId").GetString() != authority || p.GetProperty("role").GetString() != "relay" || !p.GetProperty("backendReady").GetBoolean() || p.GetProperty("cloudReplicaReady").ValueKind != JsonValueKind.False || p.GetProperty("cloudEndpoint").GetString() != profile.GetProperty("cloudEndpoint").GetString()) throw new IOException("Tunnel origin identity mismatch");
        }
    }
}
