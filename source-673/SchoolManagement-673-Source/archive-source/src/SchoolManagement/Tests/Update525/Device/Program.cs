using System.Security.Cryptography;
using System.Text.Json;
using SchoolManagement.Mobile;

if (!OperatingSystem.IsWindows()) throw new PlatformNotSupportedException("Real Windows DPAPI is required.");
if (args.Length != 1) throw new ArgumentException("Pass a new temporary SchoolDeviceQA525-* directory.");
var root = Path.GetFullPath(args[0]);
if (!root.StartsWith(Path.GetFullPath(Path.GetTempPath()), StringComparison.OrdinalIgnoreCase) || !Path.GetFileName(root).StartsWith("SchoolDeviceQA525-", StringComparison.Ordinal) || Directory.Exists(root)) throw new InvalidOperationException("A fresh isolated QA directory is required.");
Directory.CreateDirectory(root);
const string school = "SCH-QAAPP525", other = "SCH-QAOTHER525";
var passed = new List<string>();
void Check(bool value, string label) { if (!value) throw new InvalidOperationException(label); passed.Add(label); Console.WriteLine("PASS " + label); }
void Pending(Action action, string label) { try { action(); } catch (SchoolDeviceApprovalRequired476) { Check(true, label); return; } throw new InvalidOperationException("Did not require approval: " + label); }
string Hash(string path) => Convert.ToHexString(SHA256.HashData(File.ReadAllBytes(path)));
string Make(string name) { var value = Path.Combine(root, name); Directory.CreateDirectory(value); return value; }
string Business(string directory, string id) { var path = Path.Combine(directory, "school-management-v1393.json"); File.WriteAllText(path, JsonSerializer.Serialize(new { settings = new { schoolCode = id }, pending = new[] { "ORIGINAL-PENDING-525" }, ack = new { operationId = "ORIGINAL-ACK-525", revision = 6 } })); return path; }

var data = Make("empty-before-setup"); var home = Path.Combine(root, "device");
var first = SchoolDataBinding476.Ensure(data, home, null);
Pending(() => SchoolDataBinding476.AssertAdmitted(first, school), "An empty client before school setup grants no admission.");
var key = Path.Combine(home, "device-key476.dpapi"); var originalKey = Hash(key);
var admitted = SchoolDataBinding476.Ensure(data, home, null, school);
SchoolDataBinding476.AssertAdmitted(admitted, school);
Check(Hash(key) == originalKey, "Verified-host reuse preserves the existing protected device key.");
Check(admitted.Fingerprint == first.Fingerprint, "Verified-host reuse preserves the original fingerprint.");
var stamp = Path.Combine(data, SchoolDataBinding476.StampName); var stampHash = Hash(stamp);
var business = Business(data, school); var businessHash = Hash(business);
for (var i = 0; i < 3; i++) SchoolDataBinding476.AssertAdmitted(SchoolDataBinding476.Ensure(data, home, null, school), school);
Check(Hash(stamp) == stampHash, "Reopening and first login reuse the admission without rewriting the stamp.");
Check(Hash(business) == businessHash, "Reopening keeps business data, pending operation and original ACK intact.");
Pending(() => SchoolDataBinding476.AssertAdmitted(SchoolDataBinding476.Ensure(data, home, null, other), other), "A different host school cannot reuse the first school's approval.");
Check(Hash(stamp) == stampHash && Hash(business) == businessHash, "Refusing another school preserves both stamp and business bytes.");
var copied = Make("copied-data"); foreach (var file in Directory.GetFiles(data)) File.Copy(file, Path.Combine(copied, Path.GetFileName(file)));
Pending(() => SchoolDataBinding476.Ensure(copied, Path.Combine(root, "other-device"), null, school), "Copied business and device stamp cannot obtain host reuse on another device.");
var existing = Make("data-arrived-before-approval"); var existingHome = Path.Combine(root, "existing-device");
SchoolDataBinding476.Ensure(existing, existingHome, null); var existingBusiness = Business(existing, school); var existingHash = Hash(existingBusiness);
Pending(() => SchoolDataBinding476.Ensure(existing, existingHome, null, school), "An old empty admission cannot automatically authorize school data which has already arrived.");
Check(Hash(existingBusiness) == existingHash, "Unadmitted existing school data stays byte-identical.");
var fresh = Make("first-launch-after-setup"); var freshContext = SchoolDataBinding476.Ensure(fresh, Path.Combine(root, "fresh-device"), null, school);
SchoolDataBinding476.AssertAdmitted(freshContext, school); Check(true, "First launch after verified setup still uses the original host admission contract.");
File.WriteAllBytes(stamp, new byte[] { 1, 2, 3, 4 });
Pending(() => SchoolDataBinding476.Ensure(data, home, null, school), "A damaged stamp cannot be replaced through verified-host empty-cache reuse.");
var result = new { ok = true, passed = passed.Count, checks = passed, realWindowsDpapi = true, originalOwnerSignatureTested = false, productionSchoolAccessed = false, signingKeyCreated = false };
File.WriteAllText(Path.Combine(root, "DEVICE525.json"), JsonSerializer.Serialize(result, new JsonSerializerOptions { WriteIndented = true }));
Console.WriteLine(JsonSerializer.Serialize(new { ok = true, passed = passed.Count }));
