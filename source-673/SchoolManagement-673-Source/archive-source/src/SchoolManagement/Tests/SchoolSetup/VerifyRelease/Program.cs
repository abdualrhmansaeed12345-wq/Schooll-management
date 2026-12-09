using System.Buffers.Binary;
using System.Reflection.Metadata;
using System.Reflection.PortableExecutable;
using System.Security.Cryptography;
using System.Text.Json;

var root = Path.GetFullPath(args[0]); var dll = Path.GetFullPath(args[1]);
using var file = File.OpenRead(dll); using var pe = new PEReader(file); var metadata = pe.GetMetadataReader();
var data = pe.GetSectionData(pe.PEHeaders.CorHeader!.ResourcesDirectory.RelativeVirtualAddress).GetContent().AsSpan();
var resources = new Dictionary<string, byte[]>();
foreach (var handle in metadata.ManifestResources)
{
    var resource = metadata.GetManifestResource(handle); if (!resource.Implementation.IsNil) continue;
    var name = metadata.GetString(resource.Name).Replace('\\', '/');
    var offset = checked((int)resource.Offset); var length = BinaryPrimitives.ReadInt32LittleEndian(data.Slice(offset, 4));
    resources[name] = data.Slice(offset + 4, length).ToArray();
    if (name.Contains("school-connection.public.json", StringComparison.OrdinalIgnoreCase)) throw new Exception("School-specific identity in generic client");
}
int count = 0; var identityOnly = args.Length > 2 && args[2] == "--identity-only";
var raw = Path.Combine(root, "Resources", "Raw");
foreach (var path in Directory.GetFiles(raw, "*", SearchOption.AllDirectories).Where(p => !identityOnly && new[] { ".js", ".css", ".html" }.Contains(Path.GetExtension(p))))
{
    var relative = Path.GetRelativePath(raw, path).Replace('\\', '/');
    if (!resources.TryGetValue("SchoolEmbedded/" + relative, out var embedded) || !embedded.SequenceEqual(File.ReadAllBytes(path))) throw new Exception("Stale or absent compiled resource: " + relative);
    count++;
}
Console.WriteLine(JsonSerializer.Serialize(new { ok = true, genericSchoolIdentity = true, matchedResources = count, sha256 = Convert.ToHexString(SHA256.HashData(File.ReadAllBytes(dll))).ToLowerInvariant() }));
if (args.Length > 2 && !identityOnly) BundleCheck.Verify(args[2], dll);
