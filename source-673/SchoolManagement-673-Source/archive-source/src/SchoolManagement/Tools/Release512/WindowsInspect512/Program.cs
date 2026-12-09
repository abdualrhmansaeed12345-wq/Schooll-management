using System.Buffers.Binary;
using System.Reflection.Metadata;
using System.Reflection.PortableExecutable;
using System.Security.Cryptography;
using System.Text.Json;

// Reads metadata and embedded bytes only. Never loads or executes the assembly.
if (args.Length != 2 || File.Exists(args[1]))
    throw new ArgumentException("WindowsInspect512 input.dll new-report.json");
var input = Path.GetFullPath(args[0]);
var output = Path.GetFullPath(args[1]);
foreach (var path in new[] { input, output })
    for (var cursor = path; cursor is not null; cursor = Path.GetDirectoryName(cursor))
        if ((File.Exists(cursor) || Directory.Exists(cursor)) &&
            (File.GetAttributes(cursor) & FileAttributes.ReparsePoint) != 0)
            throw new IOException("Linked input or output refused.");
var bytes = File.ReadAllBytes(input);
using var stream = new MemoryStream(bytes, false);
using var pe = new PEReader(stream);
if (!pe.HasMetadata || pe.PEHeaders.CorHeader is null)
    throw new InvalidDataException("Managed assembly required.");
var metadata = pe.GetMetadataReader();
var assembly = metadata.GetAssemblyDefinition();
var cor = pe.PEHeaders.CorHeader;
var resourceDirectory = cor.ResourcesDirectory;
var payload = pe.GetSectionData(resourceDirectory.RelativeVirtualAddress)
    .GetContent(0, resourceDirectory.Size).ToArray();
var resources = new SortedDictionary<string, object>(StringComparer.Ordinal);
var normalized = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
foreach (var handle in metadata.ManifestResources)
{
    var resource = metadata.GetManifestResource(handle);
    var name = metadata.GetString(resource.Name);
    if (!resource.Implementation.IsNil || !normalized.Add(name.Replace('\\', '/')))
        throw new InvalidDataException("External or duplicate resource refused.");
    var offset = checked((int)resource.Offset);
    if (offset < 0 || offset > payload.Length - 4)
        throw new InvalidDataException("Embedded resource header out of bounds.");
    var length = checked((int)BinaryPrimitives.ReadUInt32LittleEndian(payload.AsSpan(offset, 4)));
    if (length < 0 || length > payload.Length - offset - 4)
        throw new InvalidDataException("Embedded resource bytes out of bounds.");
    var data = payload.AsSpan(offset + 4, length);
    resources.Add(name, new { bytes = length, sha256 = Convert.ToHexStringLower(SHA256.HashData(data)) });
}
var report = new
{
    format = 512, ok = true,
    assemblyName = metadata.GetString(assembly.Name), assemblyVersion = assembly.Version.ToString(),
    moduleMvid = metadata.GetGuid(metadata.GetModuleDefinition().Mvid),
    sha256 = Convert.ToHexStringLower(SHA256.HashData(bytes)), bytes = bytes.LongLength,
    resources, resourceCount = resources.Count, assemblyExecuted = false,
    ilOnly = cor.Flags.HasFlag(CorFlags.ILOnly),
    readyToRun = cor.ManagedNativeHeaderDirectory.Size != 0,
    strongNameSigned = cor.Flags.HasFlag(CorFlags.StrongNameSigned),
    authenticodeSigned = pe.PEHeaders.PEHeader!.CertificateTableDirectory.Size != 0
};
using var destination = new FileStream(output, FileMode.CreateNew, FileAccess.Write, FileShare.None);
JsonSerializer.Serialize(destination, report, new JsonSerializerOptions { WriteIndented = true });
Console.WriteLine(JsonSerializer.Serialize(new { report.ok, report.assemblyName, report.resourceCount, output }));
