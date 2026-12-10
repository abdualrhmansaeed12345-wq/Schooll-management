using System.Reflection;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using SchoolManagement.Mobile;

var fixture = Path.Combine(Path.GetTempPath(), "License476-Host-" + Guid.NewGuid().ToString("N")); Directory.CreateDirectory(fixture);
var checks = new List<string>(); var school = "SCH-QAHOSTAA"; var other = "SCH-QAHOSTBB";
var ownerHome = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Alhumairi", "SchoolActivationOwner413");
string Hash(string file) { using var input = File.OpenRead(file); return Convert.ToHexString(SHA256.HashData(input)); }
Dictionary<string, string> OwnerFiles() => Directory.EnumerateFiles(ownerHome, "*", SearchOption.AllDirectories).ToDictionary(p => p, Hash, StringComparer.OrdinalIgnoreCase);
var ownerBefore = OwnerFiles(); var ownerUnchanged = false; string? errorText = null;
void Check(bool value, string name) { if (!value) throw new Exception(name); checks.Add(name); Console.WriteLine("PASS " + name); }
void Reject(Action action, string name) { try { action(); } catch (Exception) { Check(true, name); return; } throw new Exception("Did not reject: " + name); }
string Root(string name, string id) { var root = Path.Combine(fixture, name); Directory.CreateDirectory(Path.Combine(root, "artifacts", "LocalHost435")); File.WriteAllText(Path.Combine(root, "payload-manifest.json"), "{}"); File.WriteAllText(Path.Combine(root, "artifacts", "LocalHost435", "selected-school.json"), JsonSerializer.Serialize(new { schoolId = id })); File.WriteAllText(Path.Combine(root, "school-data.sentinel"), "QA original pending operation"); return root; }
void Json(string path, object value) { Directory.CreateDirectory(Path.GetDirectoryName(path)!); File.WriteAllText(path, JsonSerializer.Serialize(value)); }
void CopyTree(string source, string target) { Directory.CreateDirectory(target); foreach (var f in Directory.EnumerateFiles(source)) File.Copy(f, Path.Combine(target, Path.GetFileName(f))); foreach (var d in Directory.EnumerateDirectories(source)) CopyTree(d, Path.Combine(target, Path.GetFileName(d))); }
string Encode(byte[] bytes) => Convert.ToBase64String(bytes).TrimEnd('=').Replace('+', '-').Replace('/', '_');
try
{
    var generic = Path.Combine(fixture, "Generic"); Directory.CreateDirectory(generic);
    Check(SchoolInstallationProof476.ReadOwnedSchool(generic) == "", "generic directory has no implicit school authority");
    var legacy = Root("Legacy", school); var sentinel = Hash(Path.Combine(legacy, "school-data.sentinel"));
    Reject(() => SchoolInstallationProof476.AssertManagedRoot(legacy), "managed legacy host requires approval");
    var request = SchoolInstallationProof476.CreateHostRequest476(legacy, school);
    var parsed = SchoolDeviceGrant476.ParseRequest(request.Request);
    Check(request.LocalCandidate && parsed.Scope == "school-host-device" && parsed.SchoolId == school, "legacy request preserves school and has explicit host scope");
    Check(parsed.DataDigest == SchoolInstallationProof476.HostDigest476(school, request.Fingerprint), "host request digest binds canonical school and machine key");
    var candidateKey = Path.Combine(request.Slot, "owner.dpapi"); var candidateHash = Hash(candidateKey);
    var repeated = SchoolInstallationProof476.CreateHostRequest476(legacy, school);
    Check(repeated == request && Hash(candidateKey) == candidateHash, "request retry reuses protected candidate without replacing keys");
    Reject(() => SchoolInstallationProof476.AssertManagedRoot(legacy), "unapproved candidate cannot start host");
    Check(!File.Exists(Path.Combine(legacy, "HostAuthorization476", "active.json")), "request generation does not activate host");
    using var owner = ReadOnlyOwnerKey476.Open();
    var dataRequest = SchoolDeviceGrant476.CreateRequest(school, request.Fingerprint, parsed.DataDigest);
    var dataCode = SchoolDeviceGrant476.Issue(dataRequest, owner);
    Reject(() => SchoolInstallationProof476.ApplyHostAuthorization476(legacy, request, dataCode), "data grant cannot approve host");
    var clockCode = SchoolDeviceGrant476.Issue(SchoolDeviceGrant476.CreateRequest(school, request.Fingerprint, parsed.DataDigest, "school-license-clock"), owner);
    Reject(() => SchoolInstallationProof476.ApplyHostAuthorization476(legacy, request, clockCode), "clock repair grant cannot approve host");
    var otherCode = SchoolDeviceGrant476.Issue(SchoolDeviceGrant476.CreateRequest(other, request.Fingerprint, parsed.DataDigest, "school-host-device"), owner);
    Reject(() => SchoolInstallationProof476.ApplyHostAuthorization476(legacy, request, otherCode), "another-school host grant is rejected");
    var grant = SchoolDeviceGrant476.Issue(request.Request, owner);
    var wrong = grant[..^1] + (grant[^1] == 'A' ? 'B' : 'A');
    Reject(() => SchoolInstallationProof476.ApplyHostAuthorization476(legacy, request, wrong), "tampered owner signature is rejected");
    Check(!File.Exists(Path.Combine(legacy, "HostAuthorization476", "active.json")), "all refused permits leave host inactive");
    SchoolInstallationProof476.ApplyHostAuthorization476(legacy, request, grant);
    var renamed = Path.Combine(legacy, "RenamedClient", "Nested"); Directory.CreateDirectory(renamed);
    Check(SchoolInstallationProof476.ReadOwnedSchool(renamed) == school, "signed host approval survives renamed or nested Client");
    Check(SchoolInstallationProof476.RequiresCloudOwnerTransfer(legacy), "separate local owner explicitly requires cloud transfer");
    SchoolInstallationProof476.AssertRuntimeSchool(legacy, school); Check(true, "approved host passes exact runtime school gate");
    Reject(() => SchoolInstallationProof476.AssertRuntimeSchool(legacy, other), "approved host cannot run another school");
    Check(!Directory.Exists(Path.Combine(legacy, "Provisioning449")), "approval never creates replacement cloud reservation");
    Check(Hash(Path.Combine(legacy, "school-data.sentinel")) == sentinel && Hash(candidateKey) == candidateHash, "school data and candidate key stay byte-identical after approval");
    var permit = Path.Combine(request.Slot, "authorization.dpapi"); var validPermit = File.ReadAllBytes(permit);
    File.WriteAllBytes(permit, RandomNumberGenerator.GetBytes(validPermit.Length));
    Reject(() => SchoolInstallationProof476.AssertManagedRoot(legacy), "unreadable protected approval fails closed");
    File.WriteAllBytes(permit, validPermit); Check(SchoolInstallationProof476.ReadOwnedSchool(renamed) == school, "restoring exact protected approval restores access");
    Reject(() => SchoolInstallationProof476.ApplyHostAuthorization476(legacy, request with { Slot = fixture }, grant), "request cannot escape the private slot directory");
    var active = Path.Combine(legacy, "HostAuthorization476", "active.json"); var activeBytes = File.ReadAllBytes(active); Json(active, new { version = 1, slot = ".." });
    Reject(() => SchoolInstallationProof476.AssertManagedRoot(legacy), "active slot traversal is refused"); File.WriteAllBytes(active, activeBytes);
    var copied = Path.Combine(fixture, "CopiedHost"); CopyTree(legacy, copied);
    var oldPrivate = Path.Combine(copied, Path.GetRelativePath(legacy, request.Slot), "owner.dpapi"); File.WriteAllBytes(oldPrivate, RandomNumberGenerator.GetBytes(new FileInfo(oldPrivate).Length > 0 ? (int)new FileInfo(oldPrivate).Length : 256)); var oldPrivateHash = Hash(oldPrivate);
    Reject(() => SchoolInstallationProof476.AssertManagedRoot(copied), "copied or unreadable machine proof cannot authorize host");
    var transferRequest = SchoolInstallationProof476.CreateHostRequest476(copied, school);
    Check(transferRequest.LocalCandidate && transferRequest.Fingerprint != request.Fingerprint && Hash(oldPrivate) == oldPrivateHash, "explicit transfer request creates separate key and preserves inaccessible original");
    Reject(() => SchoolInstallationProof476.ApplyHostAuthorization476(copied, transferRequest, grant), "old host grant cannot authorize a new machine key");
    SchoolInstallationProof476.ApplyHostAuthorization476(copied, transferRequest, SchoolDeviceGrant476.Issue(transferRequest.Request, owner));
    Check(SchoolInstallationProof476.ReadOwnedSchool(Path.Combine(copied, "Client")) == school && Hash(oldPrivate) == oldPrivateHash, "new signed transfer approval authorizes only new key without changing original");
    var mixed = Root("ConflictingSchool", school); Json(Path.Combine(mixed, "Public", "school-connection.public.json"), new { schoolId = other });
    Reject(() => SchoolInstallationProof476.CreateHostRequest476(mixed, school), "conflicting existing school identities are never adopted");
    Check(!Directory.Exists(Path.Combine(mixed, "HostAuthorization476")), "identity conflict produces no candidate key");
    var original = Root("OriginalReserved", school); var provision = Path.Combine(original, "Provisioning449");
    typeof(SchoolInstallationProof476).GetMethod("SecureHostDirectory", BindingFlags.NonPublic | BindingFlags.Static)!.Invoke(null, new object[] { provision });
    File.Copy(candidateKey, Path.Combine(provision, "owner.dpapi"));
    Json(Path.Combine(provision, "reservation.json"), new { ok = true, protocol = 1, schoolId = school, revision = 0, state = "Reserved", ownerKeyFingerprint = request.Fingerprint });
    var originalKeyHash = Hash(Path.Combine(provision, "owner.dpapi")); var reservationHash = Hash(Path.Combine(provision, "reservation.json"));
    Reject(() => SchoolInstallationProof476.AssertRuntimeSchool(original, school), "unapproved original reservation cannot start host before seed");
    Check(SchoolInstallationProof476.ReadOwnedSchool(Path.Combine(original, "Client")) == "", "plain reservation does not confer business-data admission");
    var originalRequest = SchoolInstallationProof476.CreateHostRequest476(original, school);
    Check(!originalRequest.LocalCandidate && originalRequest.Fingerprint == request.Fingerprint && !File.Exists(Path.Combine(originalRequest.Slot, "owner.dpapi")), "existing protected owner reused without copying or replacing cloud key");
    SchoolInstallationProof476.ApplyHostAuthorization476(original, originalRequest, SchoolDeviceGrant476.Issue(originalRequest.Request, owner));
    Check(SchoolInstallationProof476.ReadOwnedSchool(Path.Combine(original, "Client")) == school && !SchoolInstallationProof476.RequiresCloudOwnerTransfer(original), "original-owner host grant retains directory ownership");
    SchoolInstallationProof476.AssertRuntimeSchool(original, school); Check(true, "approved original reservation starts first Prepare before seed exists");
    Check(Hash(Path.Combine(provision, "owner.dpapi")) == originalKeyHash && Hash(Path.Combine(provision, "reservation.json")) == reservationHash, "owner and reservation remain byte-identical after original-host approval");
    var published = Root("PublishedReceipt", school); typeof(SchoolInstallationProof476).GetMethod("SecureHostDirectory", BindingFlags.NonPublic | BindingFlags.Static)!.Invoke(null, new object[] { Path.Combine(published, "Provisioning449") }); foreach (var originalFile in Directory.EnumerateFiles(provision).Where(p => Path.GetFileName(p) != "owner-acl.json")) File.Copy(originalFile, Path.Combine(published, "Provisioning449", Path.GetFileName(originalFile)));
    using var privateHost = (RSA)typeof(SchoolInstallationProof476).GetMethod("LoadMachineOwner", BindingFlags.NonPublic | BindingFlags.Static)!.Invoke(null, new object[] { Path.Combine(published, "Provisioning449") })!;
    using var routeSigner = ECDsa.Create(ECCurve.NamedCurves.nistP256); var routePublic = Convert.ToBase64String(routeSigner.ExportSubjectPublicKeyInfo());
    var profile = new { version = 1, schoolId = school, authorityId = "LAN435-" + new string('a', 32), localEndpoint = "https://192.168.2.2:5443/api/sync", cloudEndpoint = "", certificateSha256 = new string('b', 64), mode = "local-relay" };
    var profileJson = JsonSerializer.Serialize(profile); var profileHash = SchoolRouteAttestation449.ProfileHash(profileJson); var requestId = Guid.NewGuid().ToString("D"); var issued = DateTimeOffset.UtcNow.AddDays(-60).ToUnixTimeSeconds();
    var routePayload = JsonSerializer.SerializeToUtf8Bytes(new { protocol = 1, purpose = "school-route", keyId = "school-routing-449", schoolId = school, revision = 1, issuedAtUnix = issued, expiresAtUnix = issued + 30 * 86400, profile });
    var domain = Encoding.UTF8.GetBytes("SchoolRoute449\n"); var routeSigned = domain.Concat(routePayload).ToArray(); var attestation = "SCHR1." + Encode(routePayload) + "." + Encode(routeSigner.SignData(routeSigned, HashAlgorithmName.SHA256, DSASignatureFormat.IeeeP1363FixedFieldConcatenation));
    var publishPayload = JsonSerializer.SerializeToUtf8Bytes(new { protocol = 1, purpose = "publish", requestId, schoolId = school, expectedRevision = 0, profile });
    var publishSigned = Encoding.UTF8.GetBytes("SchoolDirectory449\n").Concat(publishPayload).ToArray();
    Json(Path.Combine(published, "Provisioning449", "receipts", requestId + ".request.json"), new { payload = Encode(publishPayload), signature = Encode(privateHost.SignData(publishSigned, HashAlgorithmName.SHA256, RSASignaturePadding.Pss)) });
    var receiptFile = Path.Combine(published, "Provisioning449", "publish-receipt.json"); Json(receiptFile, new { requestId, protocol = 1, schoolId = school, revision = 1, state = "Active", profileHash, attestation, checkedAtUtc = (string?)null });
    Check(SchoolRouteAttestation449.VerifyWithKey(attestation, school, routePublic, DateTimeOffset.FromUnixTimeSeconds(issued)).SchoolId == school, "public attestation fixture has a valid historical route signature");
    Check(SchoolInstallationProof476.ReadOwnedSchool(Path.Combine(published, "Client")) == "", "public signed route plus original local request never grants host authority");
    Reject(() => SchoolInstallationProof476.AssertManagedRoot(published), "published host without explicit owner permit remains blocked");
    var forged = Root("ForgedLocalOwner", school); var freshRequest = SchoolInstallationProof476.CreateHostRequest476(forged, school); var freshArea = Path.Combine(forged, "Provisioning449");
    typeof(SchoolInstallationProof476).GetMethod("SecureHostDirectory", BindingFlags.NonPublic | BindingFlags.Static)!.Invoke(null, new object[] { freshArea });
    File.Copy(Path.Combine(freshRequest.Slot, "owner.dpapi"), Path.Combine(freshArea, "owner.dpapi"));
    Json(Path.Combine(freshArea, "reservation.json"), new { ok = true, protocol = 1, schoolId = school, revision = 0, state = "Reserved", ownerKeyFingerprint = freshRequest.Fingerprint });
    using var forgedOwner = (RSA)typeof(SchoolInstallationProof476).GetMethod("LoadMachineOwner", BindingFlags.NonPublic | BindingFlags.Static)!.Invoke(null, new object[] { freshArea })!;
    Json(Path.Combine(freshArea, "receipts", requestId + ".request.json"), new { payload = Encode(publishPayload), signature = Encode(forgedOwner.SignData(publishSigned, HashAlgorithmName.SHA256, RSASignaturePadding.Pss)) });
    File.Copy(receiptFile, Path.Combine(freshArea, "publish-receipt.json"));
    Check(SchoolInstallationProof476.ReadOwnedSchool(Path.Combine(forged, "Client")) == "", "reused public attestation plus attacker key and re-signed request cannot confer authority");
    Reject(() => SchoolInstallationProof476.AssertRuntimeSchool(forged, school), "forged fresh locally-owned key cannot start service");
    var forgedKeyHash = Hash(Path.Combine(freshArea, "owner.dpapi"));
    SchoolInstallationProof476.ApplyHostAuthorization476(forged, freshRequest, SchoolDeviceGrant476.Issue(freshRequest.Request, owner));
    SchoolInstallationProof476.AssertRuntimeSchool(forged, school); Check(true, "same previously refused fixture becomes authorized only after true owner grant");
    Check(Hash(Path.Combine(freshArea, "owner.dpapi")) == forgedKeyHash, "signed admission preserves all existing cloud-owner key bytes");
    var intended = Path.Combine(fixture, "ExistingSchoolBeforePrepare"); Directory.CreateDirectory(intended); File.WriteAllText(Path.Combine(intended, "payload-manifest.json"), "{}");
    var intent = SchoolInstallationProof476.CreateHostRequest476(intended, school);
    Reject(() => SchoolInstallationProof476.AssertManagedRoot(intended), "explicit existing-school request alone cannot start blank host");
    SchoolInstallationProof476.ApplyHostAuthorization476(intended, intent, SchoolDeviceGrant476.Issue(intent.Request, owner));
    SchoolInstallationProof476.AssertRuntimeSchool(intended, school); Check(SchoolInstallationProof476.ReadOwnedSchool(Path.Combine(intended, "Client")) == school, "signed existing-school intent supports first Prepare without inventing a school");
    Check(Hash(Path.Combine(legacy, "school-data.sentinel")) == sentinel, "all refusal and transfer tests preserve original school data sentinel");
}
catch (Exception error) { errorText = error.ToString(); Environment.ExitCode = 1; Console.Error.WriteLine(errorText); }
finally
{
    var after = OwnerFiles(); ownerUnchanged = ownerBefore.Count == after.Count && ownerBefore.All(x => after.TryGetValue(x.Key, out var hash) && hash == x.Value);
    if (!ownerUnchanged) { Environment.ExitCode = 1; errorText = (errorText ?? "") + " Owner files changed."; }
    var report = new { ok = errorText is null && ownerUnchanged, fixture, productionTouched = false, actualScm = false, network = false, ownerFilesUnchanged = ownerUnchanged, ownerFilesChecked = ownerBefore.Count, tests = checks, error = errorText, utc = DateTimeOffset.UtcNow };
    File.WriteAllText(Path.Combine(fixture, "result.json"), JsonSerializer.Serialize(report, new JsonSerializerOptions { WriteIndented = true }));
    Console.WriteLine(JsonSerializer.Serialize(new { report.ok, checks = checks.Count, ownerFilesUnchanged = ownerUnchanged, result = Path.Combine(fixture, "result.json") }));
}
