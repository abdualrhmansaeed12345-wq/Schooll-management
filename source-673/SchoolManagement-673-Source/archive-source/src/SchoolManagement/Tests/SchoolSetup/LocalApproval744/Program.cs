using System.Security.Cryptography;
using System.Text.Json;
using SchoolManagement.Mobile;
using SchoolSetup;

var temp = Directory.CreateTempSubdirectory("school-local-approval744-").FullName;
try
{
    var named = Directory.CreateDirectory(Path.Combine(temp, "named")).FullName;
    Reject(() => Provisioning449.PrepareLocalOnly744(named, true, "SCH-01"));
    Check(!Provisioning449.HasState(named), "invalid school did not claim a new installation");
    var chosen = Provisioning449.PrepareLocalOnly744(named, true, " sch-abc234 ");
    Check(chosen == "SCH-ABC234", "selected ID before local setup");
    Check(!ApplicationApproval481.HasApprovedHost(named, chosen), "custom ID never grants host approval");
    Reject(() => Provisioning449.PrepareLocalOnly744(named, true, "SCH-NEW234"));
    Check(Provisioning449.PrepareLocalOnly744(named, true, "") == chosen, "retained the selected ID on retry");
    var selectedLan = Directory.CreateDirectory(Path.Combine(temp, "selectedLan-choice")).FullName;
    Check(Provisioning449.EnsureLocalIdentity488(selectedLan, "SCH-NET234").SchoolId == "SCH-NET234", "LAN ID choice");
    Reject(() => Provisioning449.EnsureLocalIdentity488(selectedLan, "SCH-NEW234"));
    Check(Provisioning449.EnsureLocalIdentity488(selectedLan).SchoolId == "SCH-NET234", "LAN identity stayed fixed");
    var fresh = Path.Combine(temp, "fresh");
    Directory.CreateDirectory(fresh);
    var school = Provisioning449.PrepareLocalOnly744(fresh, true, "");
    Check(SetupInput.ValidSchool(school), "created school code");
    Check(Provisioning449.PrepareLocalOnly744(fresh, true, "") == school, "resumed same school");
    Check(SchoolInstallationProof476.LocalOnlySchool744(fresh) == school, "offline mode");
    Check(!SchoolInstallationProof476.HasNetworkProfile744(fresh), "no network service configuration");
    var first = SchoolInstallationProof476.CreateHostRequest476(fresh, school);
    Check(first.Request == SchoolInstallationProof476.CreateHostRequest476(fresh, school).Request, "stable host request");
    Check(!ApplicationApproval481.HasApprovedHost(fresh, school), "pending request cannot admit the host");
    const string other = "SCH-DEMOABCD";
    Reject(() => Provisioning449.PrepareLocalOnly744(fresh, false, other));
    var existing = Path.Combine(temp, "existing");
    Directory.CreateDirectory(existing);
    Check(Provisioning449.PrepareLocalOnly744(existing, false, other) == other, "recognized explicit existing school");
    var request = SchoolInstallationProof476.CreateHostRequest476(existing, other);
    Check(request.LocalCandidate && !ApplicationApproval481.HasApprovedHost(existing, other), "explicit code still requires signed approval");
    var pointer = Path.Combine(existing, "HostAuthorization476", "pending.json");
    var before = File.ReadAllBytes(pointer);
    File.WriteAllBytes(Path.Combine(request.Slot, "owner.dpapi"), new byte[32]);
    Reject(() => SchoolInstallationProof476.CreateHostRequest476(existing, other));
    Check(before.SequenceEqual(File.ReadAllBytes(pointer)), "preserved pending pointer after unreadable test key");
    // A profile from an existing LAN installation takes precedence over an older offline marker.
    var lan = Path.Combine(fresh, "artifacts", "LocalHost435");
    Directory.CreateDirectory(lan);
    File.WriteAllText(Path.Combine(lan, "selected-school.json"), JsonSerializer.Serialize(new { schoolId = school }));
    Check(SchoolInstallationProof476.LocalOnlySchool744(fresh) == "", "LAN profile takes precedence");
    Check(Provisioning449.PrepareLocalOnly744(fresh, true, "") == school, "kept LAN identity");
    Directory.CreateDirectory(Path.Combine(lan, other));
    Reject(() => Provisioning449.PrepareLocalOnly744(fresh, true, ""));
    var priorData = Path.Combine(temp, "prior-data");
    var data = Directory.CreateDirectory(Path.Combine(priorData, "Client", "SchoolData")).FullName;
    var sentinel = Path.Combine(data, "existing.db3");
    File.WriteAllText(sentinel, "unmodified school data");
    Reject(() => Provisioning449.PrepareLocalOnly744(priorData, true, ""));
    Check(File.ReadAllText(sentinel) == "unmodified school data", "kept previous data");
    var copyRoot = Path.Combine(temp, "profile766");
    var publicFile = Path.Combine(Directory.CreateDirectory(Path.Combine(copyRoot, "Public")).FullName, "school-connection.public.json");
    var connection = JsonSerializer.Serialize(new { version=1, schoolId=other, authorityId="LAN435-"+new string('a',32),
        localEndpoint="https://192.168.1.42:7443/api/sync", cloudEndpoint="", certificateSha256=new string('b',64), mode="local-relay" });
    Reject(() => Provisioning449.ExportProfile766(copyRoot, other));
    File.WriteAllText(publicFile, connection, System.Text.Encoding.UTF8);
    Check(SchoolLoginCode462.Create(Provisioning449.ExportProfile766(copyRoot, other), other).StartsWith("SCH1."), "public profile with BOM and login code");
    Reject(() => Provisioning449.ExportProfile766(copyRoot, "SCH-OTHERQA"));
    File.WriteAllText(publicFile, connection.Replace("{","{\"secret\":true,"));
    Reject(() => Provisioning449.ExportProfile766(copyRoot, other));
    File.WriteAllText(publicFile, connection);
    var paired = Directory.CreateDirectory(Path.Combine(copyRoot, "artifacts", "LocalHost435", other, "bridge")).FullName;
    File.WriteAllText(Path.Combine(paired,"school-connection.public.json"), connection.Replace("192.168.1.42","192.168.1.43"));
    Reject(() => Provisioning449.ExportProfile766(copyRoot, other));
    File.Delete(publicFile);
    Reject(() => Provisioning449.ExportProfile766(copyRoot, other));
    CheckSignedDiagnostics();
}
finally { Directory.Delete(temp, true); }

static void Check(bool pass, string message)
{
    if (!pass) throw new Exception(message);
    Console.WriteLine("PASS " + message);
}
static void Reject(Action action)
{
    try { action(); }
    catch (Exception e) when (e is IOException or InvalidDataException or CryptographicException or SchoolHostOwnershipException476) { return; }
    throw new Exception("Expected rejection.");
}
static void CheckSignedDiagnostics()
{
    using var signer = RSA.Create(3072);
    var now = DateTimeOffset.UtcNow;
    var input = new SchoolDeviceGrant476.Request("SCH-DEMOABCD", new string('a', 64), new string('b', 64));
    var payload = JsonSerializer.SerializeToUtf8Bytes(new { version = 1, appId = SchoolDeviceGrant476.AppId, purpose = input.Scope, scope = input.Scope,
        keyId = SchoolDeviceGrant476.KeyId, schoolId = input.SchoolId, deviceFingerprint = input.DeviceFingerprint, dataDigest = input.DataDigest,
        authorizationId = "AUTH476-" + Guid.NewGuid().ToString("N"), issuedAt = now.ToString("O") });
    static string Encode(byte[] bytes) => Convert.ToBase64String(bytes).TrimEnd('=').Replace('+','-').Replace('/','_');
    var code = "SCHD476." + Encode(payload) + "." + Encode(signer.SignData(payload, HashAlgorithmName.SHA256, RSASignaturePadding.Pkcs1));
    Check(SchoolDeviceGrant476.VerifyIssuedAtWithKey(code, input, signer, now) == now, "matching signed test permit");
    void Reason(SchoolDeviceGrant476.Request expected, DateTimeOffset clock, string phrase)
    {
        try { SchoolDeviceGrant476.VerifyIssuedAtWithKey(code, expected, signer, clock); }
        catch (InvalidDataException e) when (e.Message.Contains(phrase, StringComparison.Ordinal)) { return; }
        throw new Exception("Missing rejection detail: " + phrase);
    }
    Reason(input with { SchoolId = "SCH-DEMOXYZ" }, now, "رمز المدرسة");
    Reason(input with { DeviceFingerprint = new string('c',64) }, now, "مفتاح جهاز");
    Reason(input with { DataDigest = new string('d',64) }, now, "بصمة طلب");
    Reason(input with { Scope = "school-host-device" }, now, "نوع التصريح");
    Reason(input, now.AddDays(-2), "UTC");
    Reject(() => SchoolDeviceGrant476.Verify(code, input, now));
    Console.WriteLine("PASS differentiated signed rejection reasons and production issuer check");
}
