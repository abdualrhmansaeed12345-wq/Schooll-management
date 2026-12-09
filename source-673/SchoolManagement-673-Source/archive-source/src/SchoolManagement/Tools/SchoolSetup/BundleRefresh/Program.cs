using System.IO.Compression;
using System.Reflection.Metadata;
using System.Reflection.PortableExecutable;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;

if (args.Length > 0 && args[0] == "--full") { FullPackageBuilder462.Run(args); return; }

if (args.Length != 5) throw new ArgumentException("base-installer windows-publish output-installer release-number client-version");
var oldPath = Path.GetFullPath(args[0]); var windows = Path.GetFullPath(args[1]); var target = Path.GetFullPath(args[2]); var releaseNumber = long.Parse(args[3]);
if (File.Exists(target) || File.Exists(target + ".partial")) throw new IOException("Output already exists; use a new release directory.");
SchoolSetup.BackendRuntimeRequirements464.ValidateSelfContainedDirectory(windows, "SchoolManagement.Mobile", new[] { "Microsoft.NETCore.App" });
var files = Directory.GetFiles(windows, "*", SearchOption.AllDirectories).Where(f => !new[] { ".pdb", ".tmp" }.Contains(Path.GetExtension(f), StringComparer.OrdinalIgnoreCase)).ToDictionary(f => "Client/" + Path.GetRelativePath(windows, f).Replace('\\', '/'), f => f);
foreach (var name in files.Keys)
    if (System.Text.RegularExpressions.Regex.IsMatch(name, @"(?i)(^|/)(SchoolData|obj|\.git)(/|$)|\.(csproj|sln|cs|private|pem|pfx|key|db3?|sqlite3?|log)$|school-connection.*\.json$")) throw new IOException("Non-generic publish content: " + name);
using (var dll = File.OpenRead(Path.Combine(windows, "SchoolManagement.Mobile.dll")))
using (var pe = new PEReader(dll))
{
    var metadata = pe.GetMetadataReader();
    foreach (var handle in metadata.ManifestResources)
        if (metadata.GetString(metadata.GetManifestResource(handle).Name).Contains("school-connection.public.json", StringComparison.OrdinalIgnoreCase)) throw new IOException("Client embeds a school identity.");
}
var footer = Encoding.ASCII.GetBytes("SCHOOLSETUP_PAYLOAD_V1");
using var original = File.OpenRead(oldPath);
original.Seek(-footer.Length, SeekOrigin.End); var marker = new byte[footer.Length]; original.ReadExactly(marker);
if (!marker.SequenceEqual(footer)) throw new IOException("Invalid base installer footer");
original.Seek(-footer.Length - 8, SeekOrigin.End); var bytes = new byte[8]; original.ReadExactly(bytes);
var payloadLength = BitConverter.ToInt64(bytes); var coreLength = original.Length - footer.Length - 8 - payloadLength;
if (payloadLength <= 0 || coreLength <= 0) throw new IOException("Invalid base installer length");
using var source = new OffsetStream(original, coreLength, payloadLength, false);
using var archive = new ZipArchive(source, ZipArchiveMode.Read, true);
SchoolSetup.BackendRuntimeRequirements464.ValidateArchive(archive, "artifacts/Build435/Runtime/Backend/");
// A client-only refresh retains Setup; incomplete older bases need a full release.
SchoolSetup.SetupRuntimeToolRequirements493.ValidateArchive(archive);
using var manifestStream = archive.GetEntry("payload-manifest.json")!.Open();
var previous = JsonSerializer.Deserialize<Dictionary<string, string>>(manifestStream)!;
if (previous.Count < 100 || archive.Entries.Count != previous.Count + 1) throw new IOException("Incomplete base installer");
byte[] releaseBytes;
using (var stream = archive.GetEntry("school-release.json")!.Open()) { using var buffer = new MemoryStream(); stream.CopyTo(buffer); releaseBytes = buffer.ToArray(); }
if (!Convert.ToHexString(SHA256.HashData(releaseBytes)).Equals(previous["school-release.json"], StringComparison.OrdinalIgnoreCase)) throw new IOException("Invalid base release metadata");
var release = JsonNode.Parse(releaseBytes)!.AsObject();
if ((release["Architecture"]?.GetValue<string>() ?? "x64") != SchoolSetup.BackendRuntimeRequirements464.WindowsArchitecture)
    throw new IOException("The replacement client must match the base installer architecture.");
if (releaseNumber <= release["Components"]!["Client"]!["Number"]!.GetValue<long>()) throw new IOException("Client release number must increase");
release["Components"]!["Client"]!["Number"] = releaseNumber; release["Components"]!["Client"]!["Version"] = args[4];
var next = new SortedDictionary<string, string>(StringComparer.Ordinal);
Directory.CreateDirectory(Path.GetDirectoryName(target)!);
using (var output = new FileStream(target + ".partial", FileMode.CreateNew, FileAccess.ReadWrite))
{
    original.Position = 0; var buffer = new byte[1024 * 1024]; long remaining = coreLength;
    while (remaining > 0) { var read = original.Read(buffer, 0, (int)Math.Min(buffer.Length, remaining)); if (read == 0) throw new EndOfStreamException(); output.Write(buffer, 0, read); remaining -= read; }
    using (var destination = new OffsetStream(output, coreLength, 0, true))
    using (var zip = new ZipArchive(destination, ZipArchiveMode.Create, true))
    {
        string Add(string name, Stream input)
        {
            using var hash = IncrementalHash.CreateHash(HashAlgorithmName.SHA256); using var entry = zip.CreateEntry(name, CompressionLevel.Optimal).Open();
            int read; while ((read = input.Read(buffer)) != 0) { entry.Write(buffer, 0, read); hash.AppendData(buffer, 0, read); }
            var digest = Convert.ToHexString(hash.GetHashAndReset()).ToLowerInvariant(); next.Add(name, digest); return digest;
        }
        foreach (var pair in previous)
        {
            if (pair.Key.StartsWith("Client/", StringComparison.Ordinal) || pair.Key == "school-release.json") continue;
            using var input = (archive.GetEntry(pair.Key) ?? throw new IOException("Missing base entry: " + pair.Key)).Open();
            if (!Add(pair.Key, input).Equals(pair.Value, StringComparison.OrdinalIgnoreCase)) throw new IOException("Base installer entry damaged: " + pair.Key);
        }
        foreach (var pair in files) { using var input = File.OpenRead(pair.Value); Add(pair.Key, input); }
        using (var input = new MemoryStream(Encoding.UTF8.GetBytes(release.ToJsonString()))) Add("school-release.json", input);
        using var manifestOutput = zip.CreateEntry("payload-manifest.json").Open(); manifestOutput.Write(JsonSerializer.SerializeToUtf8Bytes(next, new JsonSerializerOptions { WriteIndented = true }));
    }
    var newLength = output.Length - coreLength; output.Position = output.Length; output.Write(BitConverter.GetBytes(newLength)); output.Write(footer); output.Flush(true);
}
File.Move(target + ".partial", target);
using var final = File.OpenRead(target); var finalHash = Convert.ToHexString(SHA256.HashData(final)).ToLowerInvariant();
File.WriteAllText(Path.Combine(Path.GetDirectoryName(target)!, "SchoolSetup.sha256"), finalHash + "  SchoolSetup.exe" + Environment.NewLine);
Console.WriteLine(JsonSerializer.Serialize(new { output = target, sha256 = finalHash, entries = next.Count, clientRelease = releaseNumber, serverAndSetupRetained = true }));

sealed class OffsetStream(FileStream file, long start, long size, bool writable) : Stream
{
    private long position;
    public override bool CanRead => !writable;
    public override bool CanSeek => true;
    public override bool CanWrite => writable;
    public override long Length => writable ? file.Length - start : size;
    public override long Position { get => position; set => Seek(value, SeekOrigin.Begin); }
    public override int Read(byte[] buffer, int offset, int count) { file.Position = start + position; var n = file.Read(buffer, offset, (int)Math.Min(count, size - position)); position += n; return n; }
    public override void Write(byte[] buffer, int offset, int count) { file.Position = start + position; file.Write(buffer, offset, count); position += count; }
    public override long Seek(long offset, SeekOrigin origin) { var next = origin switch { SeekOrigin.Begin => offset, SeekOrigin.Current => position + offset, _ => Length + offset }; if (next < 0 || !writable && next > size) throw new IOException("Invalid payload seek"); return position = next; }
    public override void Flush() => file.Flush();
    public override void SetLength(long value) { if (!writable || value < 0) throw new IOException("Read-only payload"); file.SetLength(start + value); }
}
