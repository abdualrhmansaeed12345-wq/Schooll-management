using System.Text;
using System.Text.Json.Nodes;
using System.Diagnostics;
using SchoolSetup;
using SchoolManagement.Mobile;

if (args.Length == 4 && args[0] == "--bridge-worker")
{
    var home = Path.GetFullPath(args[1]); var school = args[2]; var binary = Path.GetFullPath(args[3]);
    Process Start()
    {
        var info = new ProcessStartInfo(binary) { WorkingDirectory = home, UseShellExecute = false, CreateNoWindow = true, RedirectStandardOutput = true, RedirectStandardError = true };
        foreach (var a in new[] { "local", "--config", Path.Combine(home, "bridge", "local-host.json") }) info.ArgumentList.Add(a);
        var p = new Process { StartInfo = info }; p.OutputDataReceived += (_, e) => { if (e.Data != null) Console.WriteLine(e.Data); }; p.ErrorDataReceived += (_, e) => { if (e.Data != null) Console.WriteLine(e.Data); }; p.Start(); p.BeginOutputReadLine(); p.BeginErrorReadLine(); return p;
    }
    var gateway = Start(); var reload = new BridgeRouteReload450(home, school);
    try {
        var deadline = DateTime.UtcNow.AddMinutes(15);
        while (!File.Exists(Path.Combine(home, "qa-worker.stop")) && DateTime.UtcNow < deadline) {
            if (gateway.HasExited) throw new IOException("Owned QA gateway exited");
            gateway = await reload.PollAsync(gateway, Start, _ => { }, Console.WriteLine, default);
            await Task.Delay(100);
        }
    } finally { await BridgeRouteReload450.StopOwnedAsync(gateway, default); gateway.Dispose(); }
    return;
}

var results = new List<string>();
var before = JsonNode.Parse("""
{"profile":{"version":1,"schoolId":"SCH-PUBLICAA","authorityId":"LAN435-aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa","localEndpoint":"https://192.168.50.1:7443/api/sync","cloudEndpoint":"","certificateSha256":"bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb","mode":"local-relay","privateEndpoint":"https://100.72.55.2:7443/api/sync"},"listen":"0.0.0.0:7443","backend":"http://127.0.0.1:5153/api/sync","certFile":"C:/synthetic/server.crt","keyFile":"C:/synthetic/server.key","peerSecretFile":"C:/synthetic/peer.private","maxRequestBytes":8388608,"maxResponseBytes":8388608}
""")!;
var next = before.DeepClone(); next["publicListen"] = "127.0.0.1:47461";
next["profile"]!["cloudEndpoint"] = "https://school.example.invalid/hybrid435/SCH-PUBLICAA/api/sync";
byte[] Bytes(JsonNode n) => Encoding.UTF8.GetBytes(n.ToJsonString());
string Hash(JsonNode n) => SchoolRouteAttestation449.ProfileHash(n["profile"]!.ToJsonString());
void Check(bool yes, string name) { if (!yes) throw new Exception(name); results.Add(name); Console.WriteLine("PASS " + name); }
void Valid(JsonNode a, JsonNode b) => BridgeRouteReload450.ValidatePublicChange469(Bytes(a), Bytes(b), "SCH-PUBLICAA", Hash(b));
void Refuse(Action action, string name) { try { action(); } catch (Exception e) when (e is IOException or InvalidOperationException or InvalidDataException) { Check(true, name); return; } throw new Exception("Expected refusal: " + name); }
Valid(before, next); Check(true, "explicit public update preserves original trust and accepts only a loopback origin");
Valid(next, before); Check(true, "rollback can remove only the newly introduced public route and listener");
Refuse(() => BridgeRouteReload450.ValidateChange(Bytes(before), Bytes(next), "SCH-PUBLICAA", Hash(next)), "legacy VPN request cannot enable a public listener or replace cloud route");
foreach (var address in new[] { "0.0.0.0:47461", "192.168.50.1:47461", "100.72.55.2:47461", "localhost:47461", "127.0.0.1:5153", "127.0.0.1:7443", "127.0.0.1:80", "127.0.0.1:47461/path" }) {
    var x = next.DeepClone(); x["publicListen"] = address;
    Refuse(() => Valid(before, x), "reject nonloopback, shared or invalid origin " + address);
}
foreach (var field in new[] { "backend", "keyFile", "certFile", "listen", "peerSecretFile" }) {
    var x = next.DeepClone(); x[field] = field == "listen" ? "127.0.0.1:7443" : "http://attacker.example.invalid:5153/api/sync";
    Refuse(() => Valid(before, x), "public update cannot modify " + field);
}
foreach (var field in new[] { "schoolId", "authorityId", "certificateSha256", "localEndpoint", "privateEndpoint" }) {
    var x = next.DeepClone(); x["profile"]![field] = field switch { "schoolId" => "SCH-OTHERAAA", "authorityId" => "LAN435-" + new string('c', 32), "certificateSha256" => new string('d', 64), _ => "https://10.22.33.1:7443/api/sync" };
    Refuse(() => Valid(before, x), "public update cannot replace " + field);
}
Refuse(() => BridgeRouteReload450.ValidatePublicChange469(Bytes(before), Bytes(next), "SCH-PUBLICAA", new string('f', 64)), "wrong profile digest is refused");
var extra = next.DeepClone(); extra["newRuntimeSetting"] = "unsafe";
Refuse(() => Valid(before, extra), "unknown runtime setting is refused");
var noCloud = next.DeepClone(); noCloud["profile"]!["cloudEndpoint"] = "";
Refuse(() => Valid(before, noCloud), "public listener cannot claim readiness without public HTTPS metadata");
Console.WriteLine(System.Text.Json.JsonSerializer.Serialize(new { ok = true, checks = results.Count, tests = results, actualProductionServiceTouched = false }));
