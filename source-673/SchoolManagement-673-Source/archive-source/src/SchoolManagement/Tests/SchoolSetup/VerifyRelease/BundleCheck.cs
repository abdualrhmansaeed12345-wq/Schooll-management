using System.IO.Compression;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;

internal static class BundleCheck
{
    internal static void Verify(string path, string expectedClient)
    {
        using var file = File.OpenRead(path); var marker = Encoding.ASCII.GetBytes("SCHOOLSETUP_PAYLOAD_V1");
        file.Seek(-marker.Length, SeekOrigin.End); var found = new byte[marker.Length]; file.ReadExactly(found);
        if (!found.SequenceEqual(marker)) throw new Exception("Missing executable payload footer");
        file.Seek(-marker.Length - 8, SeekOrigin.End); var size = new byte[8]; file.ReadExactly(size);
        var length = BitConverter.ToInt64(size); var start = file.Length - marker.Length - 8 - length;
        if (length < 1 || start < 1) throw new Exception("Invalid executable payload length");
        using var slice = new Slice(file, start, length); using var archive = new ZipArchive(slice, ZipArchiveMode.Read);
        using var input = archive.GetEntry("payload-manifest.json")!.Open();
        var manifest = JsonSerializer.Deserialize<Dictionary<string, string>>(input)!;
        if (archive.Entries.Count != manifest.Count + 1 || archive.Entries.Select(e => e.FullName).Distinct(StringComparer.OrdinalIgnoreCase).Count() != archive.Entries.Count) throw new Exception("Unmanifested or duplicate archive entries");
        using var expectedFile = File.OpenRead(expectedClient);
        var expectedHash = Convert.ToHexString(SHA256.HashData(expectedFile));
        if (!manifest.TryGetValue("Client/SchoolManagement.Mobile.dll", out var clientHash) || !clientHash.Equals(expectedHash, StringComparison.OrdinalIgnoreCase)) throw new Exception("Bundled client differs from the verified current build");
        long expanded = 0;
        foreach (var pair in manifest)
        {
            if (System.Text.RegularExpressions.Regex.IsMatch(pair.Key, @"(?i)(^|/)(SchoolData|LocalHost435)(/|$)|\.(csproj|sln|private|pem|pfx|db3|sqlite|tmp)$|school-connection\.public\.json$")) throw new Exception("Private, temporary or source-project content in installer: " + pair.Key);
            var entry = archive.GetEntry(pair.Key) ?? throw new Exception("Missing entry: " + pair.Key);
            using var stream = entry.Open(); var hash = Convert.ToHexString(SHA256.HashData(stream));
            if (!hash.Equals(pair.Value, StringComparison.OrdinalIgnoreCase)) throw new Exception("Corrupt archive entry: " + pair.Key);
            expanded += entry.Length;
        }
        using var releaseStream = archive.GetEntry("school-release.json")!.Open();
        using var release = JsonDocument.Parse(releaseStream);
        Console.WriteLine(JsonSerializer.Serialize(new { completeExecutableVerified = true, entriesVerified = manifest.Count, expandedBytes = expanded, bundledClientMatchesCurrentBuild = true, privateSchoolData = false, sourceProjectRequired = false, release = release.RootElement }));
    }
    private sealed class Slice(FileStream file, long start, long length) : Stream
    {
        private long position;
        public override bool CanRead => true;
        public override bool CanSeek => true;
        public override bool CanWrite => false;
        public override long Length => length;
        public override long Position { get => position; set => Seek(value, SeekOrigin.Begin); }
        public override int Read(byte[] buffer, int offset, int count) { file.Position = start + position; var read = file.Read(buffer, offset, (int)Math.Min(count, length - position)); position += read; return read; }
        public override long Seek(long offset, SeekOrigin origin) { var next = origin switch { SeekOrigin.Begin => offset, SeekOrigin.Current => position + offset, _ => length + offset }; if (next < 0 || next > length) throw new IOException("Out of payload bounds"); return position = next; }
        public override void Flush() { }
        public override void SetLength(long value) => throw new NotSupportedException();
        public override void Write(byte[] buffer, int offset, int count) => throw new NotSupportedException();
    }
}
