using System.Buffers.Binary;
using System.IO.Compression;
using System.Reflection.Metadata;
using System.Reflection.PortableExecutable;
using System.Security.Cryptography;
using System.Text.Json;

var root = Path.GetFullPath(Environment.GetEnvironmentVariable("SCHOOL_NETWORK437_TEST_ROOT") ?? throw new Exception("Project root required"));
string At(string relative) => Path.Combine(root, relative);
byte[] Bytes(Stream stream) { using var buffer = new MemoryStream(); stream.CopyTo(buffer); return buffer.ToArray(); }
Dictionary<string, byte[]> Resources(byte[] dll)
{
    using var pe = new PEReader(new MemoryStream(dll)); var metadata = pe.GetMetadataReader();
    var block = pe.GetSectionData(pe.PEHeaders.CorHeader!.ResourcesDirectory.RelativeVirtualAddress).GetContent().AsSpan();
    var result = new Dictionary<string, byte[]>();
    foreach (var handle in metadata.ManifestResources)
    {
        var resource = metadata.GetManifestResource(handle); if (!resource.Implementation.IsNil) continue;
        var offset = checked((int)resource.Offset); var length = BinaryPrimitives.ReadInt32LittleEndian(block.Slice(offset, 4));
        if (length < 0 || length > 64 * 1024 * 1024) throw new Exception("Unexpected resource size");
        result.Add(metadata.GetString(resource.Name).Replace('\\', '/'), block.Slice(offset + 4, length).ToArray());
    }
    return result;
}
var windowsRoot = "artifacts/Build435/Windows-Network437/Windows/";
var androidRoot = "artifacts/Build435/Android-Network437/";
var androidManaged = androidRoot + "bin/Debug/net10.0-android36.0/";
var winBytes = File.ReadAllBytes(At(windowsRoot + "SchoolManagement.Mobile.dll"));
var phoneBytes = File.ReadAllBytes(At(androidManaged + "SchoolManagement.DesktopQA326.dll"));
var win = Resources(winBytes); var phone = Resources(phoneBytes);
var profile = File.ReadAllBytes(At("school-connection.public.json"));
const string resourceName = "SchoolPackaged/school-connection.public.json";
if (!win[resourceName].SequenceEqual(profile) || !phone[resourceName].SequenceEqual(profile)) throw new Exception("Public profile differs from source");
var apk = At(androidRoot + "com.alhumairi.schoolmanagement.qa326native-Signed.apk");
using var zip = ZipFile.OpenRead(apk); var raw = At("Resources/Raw"); var resourcesChecked = 0;
foreach (var file in Directory.GetFiles(raw, "*", SearchOption.AllDirectories).Where(f => new[] { ".js", ".css", ".html" }.Contains(Path.GetExtension(f))))
{
    var relative = Path.GetRelativePath(raw, file).Replace('\\', '/'); var expected = File.ReadAllBytes(file);
    if (!win.TryGetValue("SchoolEmbedded/" + relative, out var actual) || !actual.SequenceEqual(expected)) throw new Exception("Stale Windows asset: " + relative);
    using var stream = (zip.GetEntry("assets/" + relative) ?? throw new Exception("Missing Android asset: " + relative)).Open();
    if (!Bytes(stream).SequenceEqual(expected)) throw new Exception("Stale Android asset: " + relative);
    resourcesChecked++;
}
var architectures = 0;
foreach (var entry in zip.Entries.Where(e => e.FullName.EndsWith("/lib_SchoolManagement.DesktopQA326.dll.so", StringComparison.Ordinal)))
{
    using var stream = entry.Open(); var wrapper = Bytes(stream); var offset = wrapper.AsSpan().IndexOf(phoneBytes.AsSpan(0, 64));
    if (offset < 0 || wrapper.Length - offset < phoneBytes.Length || !wrapper.AsSpan(offset, phoneBytes.Length).SequenceEqual(phoneBytes)) throw new Exception("APK compiled assembly mismatch");
    architectures++;
}
if (architectures != 2) throw new Exception("Expected ARM64 and x64 in isolated APK");
if (zip.Entries.Any(e => e.FullName.Contains("SchoolData/", StringComparison.OrdinalIgnoreCase) || e.FullName.EndsWith(".private") || e.FullName.EndsWith(".db3") || e.FullName.EndsWith("server-key.pem"))) throw new Exception("Private files in APK");
int VerifySources(string pdb, bool android)
{
    using var stream = File.OpenRead(At(pdb)); using var provider = MetadataReaderProvider.FromPortablePdbStream(stream); var metadata = provider.GetMetadataReader();
    var wanted = new List<string> { "HybridProfile435.cs", "HybridHttpTransport435.cs", "HybridLanDiscovery437.cs", "MainPage.Hybrid435.cs" };
    if (android) wanted.Add("Platforms/Android/SchoolLanSocket435.cs");
    foreach (var file in wanted)
    {
        var name = At(file).Replace('\\', '/'); var found = false;
        foreach (var handle in metadata.Documents)
        {
            var doc = metadata.GetDocument(handle);
            if (!metadata.GetString(doc.Name).Replace('\\', '/').Equals(name, StringComparison.OrdinalIgnoreCase)) continue;
            if (metadata.GetGuid(doc.HashAlgorithm) != Guid.Parse("8829d00f-11b8-4213-878b-770e8597ac16") || !metadata.GetBlobBytes(doc.Hash).SequenceEqual(SHA256.HashData(File.ReadAllBytes(At(file))))) throw new Exception("Compiled source differs: " + file);
            found = true;
        }
        if (!found) throw new Exception("Source missing from PDB: " + file);
    }
    return wanted.Count;
}
var winSources = VerifySources(windowsRoot + "SchoolManagement.Mobile.pdb", false);
var phoneSources = VerifySources(androidManaged + "SchoolManagement.DesktopQA326.pdb", true);
var report = new { ok = true, resourcesChecked, architecturesVerified = architectures, windowsSourcesVerified = winSources, androidSourcesVerified = phoneSources, publicProfileMatches = true, apkSha256 = Convert.ToHexString(SHA256.HashData(File.ReadAllBytes(apk))).ToLowerInvariant(), windowsAssemblySha256 = Convert.ToHexString(SHA256.HashData(winBytes)).ToLowerInvariant(), phoneInspected = false, installed = false, privateFilesIncluded = false };
var json = JsonSerializer.Serialize(report, new JsonSerializerOptions { WriteIndented = true });
File.WriteAllText(At("artifacts/Network437/PACKAGES_VERIFIED.json"), json); Console.WriteLine(json);
