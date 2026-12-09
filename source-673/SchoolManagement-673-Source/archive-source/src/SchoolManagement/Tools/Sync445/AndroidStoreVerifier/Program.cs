using System.Buffers.Binary;
using System.IO.Compression;
using System.Reflection.Metadata;
using System.Reflection.PortableExecutable;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Xml.Linq;
using K4os.Compression.LZ4;

if (args.Length != 2) throw new Exception("Usage: AndroidStoreVerifier <project-root> <store-build-output>");
var root = Path.GetFullPath(args[0]);
var output = Path.GetFullPath(args[1]);
void Need(bool value, string message) { if (!value) throw new Exception(message); }
string Hash(byte[] bytes) => Convert.ToHexString(SHA256.HashData(bytes)).ToLowerInvariant();
byte[] Read(ZipArchiveEntry entry) { using var source = entry.Open(); using var copy = new MemoryStream(); source.CopyTo(copy); return copy.ToArray(); }
uint U32(byte[] b, int p) => BinaryPrimitives.ReadUInt32LittleEndian(b.AsSpan(p, 4));
ushort U16(byte[] b, int p) => BinaryPrimitives.ReadUInt16LittleEndian(b.AsSpan(p, 2));
ulong U64(byte[] b, int p) => BinaryPrimitives.ReadUInt64LittleEndian(b.AsSpan(p, 8));
int Int(ulong n) => checked((int)n);
byte[] Payload(byte[] elf)
{
    Need(elf.Length >= 64 && elf.AsSpan(0, 4).SequenceEqual(new byte[] {127, 69, 76, 70}) && elf[4] == 2 && elf[5] == 1, "Expected little-endian ELF64");
    var sections = Int(U64(elf, 40)); var size = U16(elf, 58); var count = U16(elf, 60); var stringsIndex = U16(elf, 62);
    Need(size == 64 && stringsIndex < count, "Unsupported ELF section table");
    var stringsSection = checked(sections + stringsIndex * size); var stringsOffset = Int(U64(elf, stringsSection + 24));
    for (var i = 0; i < count; i++)
    {
        var section = checked(sections + i * size); var nameAt = checked(stringsOffset + (int)U32(elf, section)); var end = Array.IndexOf(elf, (byte)0, nameAt);
        Need(end >= nameAt, "Invalid ELF section name");
        if (Encoding.UTF8.GetString(elf, nameAt, end - nameAt) != "payload") continue;
        return elf.AsSpan(Int(U64(elf, section + 24)), Int(U64(elf, section + 32))).ToArray();
    }
    throw new Exception("Assembly store ELF payload is missing");
}
byte[] AppAssembly(byte[] store)
{
    Need(U32(store, 0) == 0x41424158, "Expected XABA assembly store");
    var count = checked((int)U32(store, 8)); Need(count > 0 && count < 10000, "Unexpected assembly count");
    var descriptors = checked(20 + (int)U32(store, 16)); var names = checked(descriptors + count * 28);
    for (var i = 0; i < count; i++)
    {
        var length = checked((int)U32(store, names)); names = checked(names + 4);
        Need(length > 0 && length < 1000, "Invalid assembly name length");
        var name = Encoding.UTF8.GetString(store, names, length); names = checked(names + length);
        if (name != "SchoolManagement.Mobile.dll") continue;
        var descriptor = checked(descriptors + i * 28); var data = store.AsSpan(checked((int)U32(store, descriptor + 4)), checked((int)U32(store, descriptor + 8))).ToArray();
        if (U32(data, 0) != 0x5a4c4158) return data;
        var expandedLength = checked((int)U32(data, 8)); Need(expandedLength > 0 && expandedLength <= 64 * 1024 * 1024, "Invalid XALZ expanded length");
        var expanded = new byte[expandedLength];
        Need(LZ4Codec.Decode(data, 12, data.Length - 12, expanded, 0, expanded.Length) == expanded.Length, "Incomplete XALZ assembly decompression");
        return expanded;
    }
    throw new Exception("Application assembly is missing from the real bundle store");
}
Dictionary<string, byte[]> Resources(byte[] dll)
{
    using var pe = new PEReader(new MemoryStream(dll)); var metadata = pe.GetMetadataReader();
    var block = pe.GetSectionData(pe.PEHeaders.CorHeader!.ResourcesDirectory.RelativeVirtualAddress).GetContent().AsSpan(); var resources = new Dictionary<string, byte[]>();
    foreach (var handle in metadata.ManifestResources)
    {
        var resource = metadata.GetManifestResource(handle); if (!resource.Implementation.IsNil) continue;
        var offset = checked((int)resource.Offset); var length = BinaryPrimitives.ReadInt32LittleEndian(block.Slice(offset, 4));
        Need(length >= 0 && length < 64 * 1024 * 1024, "Invalid managed resource length");
        resources.Add(metadata.GetString(resource.Name).Replace('\\', '/'), block.Slice(offset + 4, length).ToArray());
    }
    return resources;
}
using var buildDocument = JsonDocument.Parse(File.ReadAllBytes(Path.Combine(output, "BUILD_RESULT.json")));
var build = buildDocument.RootElement;
var generic = build.TryGetProperty("genericSchoolIdentity", out var genericValue) && genericValue.ValueKind == JsonValueKind.True;
Need(build.GetProperty("target").GetString() == "AndroidStoreUnsigned" && build.GetProperty("buildSucceeded").GetBoolean() && build.GetProperty("unsigned").GetBoolean(), "Successful unsigned Release build required");
Need(Path.GetFullPath(build.GetProperty("source").GetString()!) == root && Path.GetFullPath(build.GetProperty("output").GetString()!) == output, "Build paths differ");
Need(build.GetProperty("configuration").GetString() == "Release", "Release build required");
var bundle = Path.Combine(output, "school-" + build.GetProperty("applicationVersion").GetString() + "-release-UNSIGNED.aab");
var bundleHash = Hash(File.ReadAllBytes(bundle)); Need(bundleHash == build.GetProperty("bundleSha256").GetString(), "Bundle differs from build result");
var manifest = XDocument.Load(Path.Combine(output, "manifest.decoded.xml")).Root!; XNamespace android = "http://schemas.android.com/apk/res/android";
Need((string?)manifest.Attribute("package") == "com.alhumairi.schoolmanagement", "Original application ID required");
Need((string?)manifest.Attribute(android + "versionCode") == build.GetProperty("applicationVersion").GetString() && (string?)manifest.Attribute(android + "versionName") == build.GetProperty("applicationDisplayVersion").GetString(), "Actual manifest version differs from reviewed build");
Need((string?)manifest.Element("uses-sdk")?.Attribute(android + "targetSdkVersion") == "36" && (string?)manifest.Element("uses-sdk")?.Attribute(android + "minSdkVersion") == "24", "Expected target API36 and minimum24");
var application = manifest.Element("application")!;
Need((string?)application.Attribute(android + "debuggable") != "true" && (string?)application.Attribute(android + "allowBackup") == "false" && (string?)application.Attribute(android + "usesCleartextTraffic") == "false", "Release/backup/TLS manifest requirements differ");
using var zip = ZipFile.OpenRead(bundle);
Need(!zip.Entries.GroupBy(e => e.FullName).Any(g => g.Count() != 1), "Duplicate bundle entry");
Need(!zip.Entries.Any(e => System.Text.RegularExpressions.Regex.IsMatch(e.FullName, "^META-INF/[^/]+\\.(SF|RSA|DSA|EC)$", System.Text.RegularExpressions.RegexOptions.IgnoreCase)), "Bundle unexpectedly signed");
Need(!zip.Entries.Any(e => e.FullName.Contains("SchoolData/", StringComparison.OrdinalIgnoreCase) || new[] { ".private", ".db3", ".sqlite", ".sqlite3", ".jks", ".keystore", ".pfx", ".p12" }.Any(x => e.FullName.EndsWith(x, StringComparison.OrdinalIgnoreCase)) || e.FullName.EndsWith("server-key.pem", StringComparison.OrdinalIgnoreCase)), "Private data or keys in bundle");
var resourcesChecked = 0; var raw = Path.Combine(root, "Resources/Raw");
foreach (var file in Directory.EnumerateFiles(raw, "*", SearchOption.AllDirectories).Where(f => new[] {".html", ".js", ".css"}.Contains(Path.GetExtension(f))))
{
    var name = Path.GetRelativePath(raw, file).Replace('\\', '/');
    Need(Read(zip.GetEntry("base/assets/" + name) ?? throw new Exception("Missing UI asset: " + name)).SequenceEqual(File.ReadAllBytes(file)), "Stale UI asset: " + name); resourcesChecked++;
}
Need(resourcesChecked == (generic ? 384 : 383), "Unexpected current UI asset count");
var profile = Array.Empty<byte>();
if (!generic)
{
profile = File.ReadAllBytes(Path.Combine(output, "school-connection.public.json")); Need(Hash(profile) == build.GetProperty("publicProfileSha256").GetString(), "Public profile changed after build");
using var profileDocument = JsonDocument.Parse(profile);
Need(profileDocument.RootElement.EnumerateObject().All(p => new[] {"version", "schoolId", "authorityId", "localEndpoint", "cloudEndpoint", "privateEndpoint", "certificateSha256", "mode"}.Contains(p.Name)), "Nonpublic profile field");
Need(profileDocument.RootElement.GetProperty("schoolId").GetString() == build.GetProperty("publicSchoolId").GetString(), "School identity changed");
}
var compiled = File.ReadAllBytes(Path.Combine(output, "bin/Release/net10.0-android36.0/SchoolManagement.Mobile.dll"));
var architectures = new[] {("arm64-v8a", "android-arm64"), ("x86_64", "android-x64")};
Need(zip.Entries.Where(e => e.FullName.StartsWith("base/lib/") && e.FullName.EndsWith(".so")).Select(e => e.FullName.Split('/')[2]).Distinct().Order().SequenceEqual(architectures.Select(a => a.Item1).Order()), "Unexpected bundle architectures");
foreach (var (abi, rid) in architectures)
{
    var packaged = AppAssembly(Payload(Read(zip.GetEntry("base/lib/" + abi + "/libassembly-store.so") ?? throw new Exception("Missing store: " + abi))));
    Need(packaged.SequenceEqual(compiled) && packaged.SequenceEqual(File.ReadAllBytes(Path.Combine(output, "obj/Release/net10.0-android36.0/" + rid + "/linked/SchoolManagement.Mobile.dll"))), "Packaged application assembly differs: " + abi);
    var embedded = Resources(packaged);
    Need(generic ? !embedded.Keys.Any(k => k.Contains("school-connection.public.json", StringComparison.OrdinalIgnoreCase)) : embedded["SchoolPackaged/school-connection.public.json"].SequenceEqual(profile), "Packaged public school identity differs: " + abi);
}
using var pdbStream = File.OpenRead(Path.Combine(output, "bin/Release/net10.0-android36.0/SchoolManagement.Mobile.pdb"));
using var pdbProvider = MetadataReaderProvider.FromPortablePdbStream(pdbStream); var pdb = pdbProvider.GetMetadataReader();
using (var pe = new PEReader(new MemoryStream(compiled)))
{
    var codeView = pe.ReadDebugDirectory().Single(e => e.Type == DebugDirectoryEntryType.CodeView);
    Need(pe.ReadCodeViewDebugDirectoryData(codeView).Guid == new Guid(pdb.DebugMetadataHeader!.Id.AsSpan(0, 16)), "PDB does not match packaged assembly");
}
var verifiedSources = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
foreach (var handle in pdb.Documents)
{
    var document = pdb.GetDocument(handle); var name = pdb.GetString(document.Name); var full = Path.GetFullPath(name);
    if (!full.StartsWith(root + Path.DirectorySeparatorChar, StringComparison.OrdinalIgnoreCase)) continue;
    var relative = Path.GetRelativePath(root, full).Replace('\\', '/'); if (relative.StartsWith("artifacts/", StringComparison.OrdinalIgnoreCase)) continue;
    Need(File.Exists(full), "Compiled project source missing: " + relative);
    Need(pdb.GetGuid(document.HashAlgorithm) == Guid.Parse("8829d00f-11b8-4213-878b-770e8597ac16") && pdb.GetBlobBytes(document.Hash).SequenceEqual(SHA256.HashData(File.ReadAllBytes(full))), "Compiled project source changed: " + relative);
    verifiedSources.Add(relative);
}
var required = new[] {"HybridProfile435.cs", "HybridHttpTransport435.cs", "HybridLanDiscovery437.cs", "MainPage.Hybrid435.cs", "MainPage.Network436.cs", "App.cs", "PackagedSchoolConnection435.cs", "SyncHttpTransport.cs", "Platforms/Android/SchoolLanSocket435.cs", "MainPage.cs", "NativeSaveProgress446.cs"};
Need(required.All(verifiedSources.Contains), "A required native sync source is missing");
if (generic) Need(verifiedSources.Contains("SchoolFirstConnection459.cs"), "Universal discovery source is missing from the compiled app");
var properties = File.ReadAllLines(Path.Combine(output, "obj/Release/net10.0-android36.0/build.props")).Select(l => l.Split('=', 2)).Where(p => p.Length == 2).ToDictionary(p => p[0], p => p[1]);
foreach (var (key, value) in new[] {("androidpackageformat", "aab"), ("aotassemblies", "false"), ("androidlinktool", "r8"), ("androidlinkmode", "sdkonly"), ("embedassembliesintoapk", "true"), ("androidgeneratejnimarshalmethods", "false")}) Need(properties[key] == value, "Unexpected native build parameter: " + key);
var nativeLibraries = 0;
foreach (var entry in zip.Entries.Where(e => e.FullName.StartsWith("base/lib/") && e.FullName.EndsWith(".so")))
{
    var elf = Read(entry); Need(elf[4] == 2 && elf[5] == 1, "ELF64 expected: " + entry.FullName); var headers = Int(U64(elf, 32)); var size = U16(elf, 54); var count = U16(elf, 56);
    Need(size == 56 && count > 0, "Unexpected ELF program headers");
    for (var i = 0; i < count; i++) { var p = headers + i * size; if (U32(elf, p) == 1) Need(U64(elf, p + 48) >= 16384, "Native library lacks 16KiB load alignment: " + entry.FullName); }
    nativeLibraries++;
}
var report = new { ok = true, applicationId = "com.alhumairi.schoolmanagement", applicationVersion = build.GetProperty("applicationVersion").GetString(), applicationDisplayVersion = build.GetProperty("applicationDisplayVersion").GetString(), configuration = "Release", targetSdkVersion = 36, minSdkVersion = 24, unsigned = true, bundleSha256 = bundleHash, bundleBytes = new FileInfo(bundle).Length, resourcesChecked, architectures = architectures.Select(a => a.Item1), packagedManagedAssemblySha256 = Hash(compiled), packagedAssemblyMatchesBothLinkedOutputs = true, requiredNativeSourcesVerified = required.Length, allProjectSourcesVerified = verifiedSources.Count, genericSchoolIdentity = generic, publicProfileMatches = !generic, publicProfileSha256 = generic ? null : Hash(profile), nativeLibrariesCheckedFor16KiBAlignment = nativeLibraries, privateFilesIncluded = false, productionSigningVerified = false, storeUploadReady = false, physicalDeviceTested = false, googlePlayUploaded = false, verifiedUtc = DateTimeOffset.UtcNow };
var json = JsonSerializer.Serialize(report, new JsonSerializerOptions {WriteIndented = true}); File.WriteAllText(Path.Combine(output, "STORE_BUNDLE_VERIFIED.json"), json); Console.WriteLine(json);
