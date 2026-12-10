using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using SchoolSetup;
var checks = new List<string>();
void Check(bool ok, string name) { if (!ok) throw new Exception(name); checks.Add(name); Console.WriteLine("PASS " + name); }
var source = new JsonObject { ["version"] = 1, ["schoolId"] = "SCH-QACODEBBB", ["authorityId"] = "LAN435-" + new string('a', 32),
    ["localEndpoint"] = "https://192.168.18.2:7443/api/sync", ["cloudEndpoint"] = "", ["privateEndpoint"] = "https://100.72.1.2:7443/api/sync",
    ["certificateSha256"] = new string('b', 64), ["mode"] = "local-relay" };
JsonObject Decode(string code) { var value = code[5..].Replace('-', '+').Replace('_', '/'); value += new string('=', (4 - value.Length % 4) % 4); return JsonNode.Parse(Convert.FromBase64String(value))!.AsObject(); }
var encoded = SchoolLoginCode462.Create(source.ToJsonString(), "SCH-QACODEBBB", "مدرسة اختبار آمنة");
var decoded = Decode(encoded);
Check(encoded.StartsWith("SCH1.") && encoded.Length < 6000, "existing SCH1 format and bounded code");
Check(decoded["v"]!.GetValue<int>() == 1 && decoded["s"]!.GetValue<string>() == "SCH-QACODEBBB", "historical school identity retained");
Check(decoded["u"]!.GetValue<string>() == "", "school-wide code does not bind a user");
Check(decoded["n"]!.GetValue<string>() == "مدرسة اختبار آمنة", "UTF8 school name survives round-trip");
Check(decoded["e"]!.GetValue<string>() == source["localEndpoint"]!.GetValue<string>(), "local route survives round-trip");
Check(decoded["h"]!["privateEndpoint"]!.GetValue<string>() == source["privateEndpoint"]!.GetValue<string>(), "VPN route survives round-trip");
var privateSource = source.DeepClone().AsObject(); privateSource["password"] = "DO-NOT-DISTRIBUTE"; privateSource["bootstrapKey"] = "DO-NOT-DISTRIBUTE"; privateSource["database"] = new JsonObject { ["secret"] = "DO-NOT-DISTRIBUTE" };
var publicOnly = Encoding.UTF8.GetString(Convert.FromBase64String(SchoolLoginCode462.Create(privateSource.ToJsonString(), "SCH-QACODEBBB")[5..].Replace('-', '+').Replace('_', '/').PadRight(((SchoolLoginCode462.Create(privateSource.ToJsonString(), "SCH-QACODEBBB").Length - 5 + 3) / 4) * 4, '=')));
Check(!publicOnly.Contains("DO-NOT-DISTRIBUTE") && !publicOnly.Contains("bootstrapKey") && !publicOnly.Contains("password"), "private and unknown input fields never enter code");
void Reject(JsonObject profile, string school, string name, string label) { var rejected = false; try { SchoolLoginCode462.Create(profile.ToJsonString(), school, name); } catch (Exception e) when (e is IOException or JsonException or InvalidOperationException) { rejected = true; } Check(rejected, label); }
void Bad(string field, JsonNode? value, string label) { var bad = source.DeepClone().AsObject(); bad[field] = value; Reject(bad, "SCH-QACODEBBB", "", label); }
Reject(source, "SCH-OTHERSCHOOL", "", "another school cannot be encoded for selected school");
Bad("version", 2, "unknown format rejected");
Bad("mode", "cloud", "unknown mode rejected");
Bad("certificateSha256", new string('b', 63), "invalid certificate pin rejected");
Bad("authorityId", "LAN435-bad", "invalid authority rejected");
Bad("localEndpoint", "http://192.168.18.2:7443/api/sync", "plaintext local endpoint rejected");
Bad("localEndpoint", "https://8.8.8.8:7443/api/sync", "public address cannot impersonate local route");
Bad("localEndpoint", "https://user:secret@192.168.18.2:7443/api/sync", "embedded credentials rejected");
Bad("localEndpoint", "https://192.168.18.2:7443/api/sync?token=hidden", "query token rejected");
Bad("localEndpoint", "https://192.168.18.2:7443/other", "unexpected API path rejected");
// Private RFC1918 overlays have been supported by the production formatter
// and native HybridProfile since before 572. Keep both valid modes tested.
var overlay=source.DeepClone().AsObject(); overlay["privateEndpoint"]="https://192.168.18.3:7443/api/sync";
Check(Decode(SchoolLoginCode462.Create(overlay.ToJsonString(),"SCH-QACODEBBB"))["h"]!["privateEndpoint"]!.GetValue<string>()=="https://192.168.18.3:7443/api/sync","approved private IPv4 overlay is retained");
Bad("privateEndpoint", "https://8.8.8.8:7443/api/sync", "public address cannot impersonate a private overlay");
Bad("privateEndpoint", "https://100.72.1.2:7444/api/sync", "different VPN port rejected");
Bad("cloudEndpoint", "https://127.0.0.1/api/sync", "loopback cloud route rejected");
Reject(source, "SCH-QACODEBBB", new string('x', 121), "oversized school name rejected");
var duplicate = source.ToJsonString().Replace("\"version\":1", "\"version\":1,\"version\":1"); var duplicateRejected = false; try { SchoolLoginCode462.Create(duplicate, "SCH-QACODEBBB"); } catch (IOException) { duplicateRejected = true; }
Check(duplicateRejected, "duplicate profile fields rejected");
var localOnly = source.DeepClone().AsObject(); localOnly.Remove("privateEndpoint"); var localCode = Decode(SchoolLoginCode462.Create(localOnly.ToJsonString(), "SCH-QACODEBBB"));
Check(localCode["h"]!["privateEndpoint"] is null && localCode["u"]!.GetValue<string>() == "", "local-only school code supported before VPN enrollment");
var output = args.Length > 0 ? args[0] : throw new ArgumentException("result path");
Directory.CreateDirectory(Path.GetDirectoryName(Path.GetFullPath(output))!);
File.WriteAllText(output, JsonSerializer.Serialize(new { passed = checks.Count, checks, synthetic = true, code = encoded }, new JsonSerializerOptions { WriteIndented = true }));
Console.WriteLine("SCHOOL_LOGIN_CODE_462_PASS " + checks.Count);
