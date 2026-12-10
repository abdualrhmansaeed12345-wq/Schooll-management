using System.Buffers.Binary;
using System.IO.Compression;
using System.Reflection.Metadata;
using System.Reflection.PortableExecutable;
using System.Security.Cryptography;
using System.Text.Json;

internal static class PackageInspection
{
    internal static void Verify(string root)
    {
        var build = Path.Combine(root, "artifacts", "Build435", "Android-LocalLogin4351");
        var apk = Path.Combine(build, "com.alhumairi.schoolmanagement.qa326native-Signed.apk");
        var dll = File.ReadAllBytes(Path.Combine(build, "bin", "Debug", "net10.0-android36.0", "SchoolManagement.DesktopQA326.dll"));
        using var pe = new PEReader(new MemoryStream(dll));
        var metadata = pe.GetMetadataReader();
        var matches = metadata.ManifestResources.Select(h => metadata.GetManifestResource(h)).Where(r => metadata.GetString(r.Name) == "SchoolPackaged/school-connection.public.json").ToArray();
        if (matches.Length != 1 || !matches[0].Implementation.IsNil) throw new Exception("Exactly one embedded public connection is required");
        var resourceBlock = pe.GetSectionData(pe.PEHeaders.CorHeader!.ResourcesDirectory.RelativeVirtualAddress).GetContent().AsSpan();
        var offset = checked((int)matches[0].Offset);
        var size = BinaryPrimitives.ReadInt32LittleEndian(resourceBlock.Slice(offset,4));
        var embedded = resourceBlock.Slice(offset+4,size).ToArray();
        var expected = File.ReadAllBytes(Path.Combine(root,"school-connection.public.json"));
        if (!embedded.AsSpan().SequenceEqual(expected)) throw new Exception("Packaged public identity differs from the prepared school");
        using var archive = ZipFile.OpenRead(apk);
        var count = 0;
        foreach(var entry in archive.Entries.Where(e => e.FullName.EndsWith("/lib_SchoolManagement.DesktopQA326.dll.so",StringComparison.Ordinal)))
        {
            using var stream = entry.Open();using var buffer = new MemoryStream();stream.CopyTo(buffer);
            var wrapper = buffer.ToArray();var position = wrapper.AsSpan().IndexOf(dll.AsSpan(0,64));
            if(position<0 || wrapper.Length-position<dll.Length || !wrapper.AsSpan(position,dll.Length).SequenceEqual(dll)) throw new Exception("APK managed assembly does not byte-match reviewed source output: "+entry.FullName);
            count++;
        }
        if(count!=2)throw new Exception("Expected ARM64 and x64 application assemblies");
        var proof = new {apk,architecturesVerified=count,managedAssemblyMatches=true,embeddedPublicProfileMatches=true,publicProfileSha256=Convert.ToHexString(SHA256.HashData(expected)).ToLowerInvariant(),applicationStarted=false,phoneTested=false};
        File.WriteAllText(Path.Combine(root,"artifacts","LocalLogin435","APK_PUBLIC_PROFILE_PROOF.json"),JsonSerializer.Serialize(proof,new JsonSerializerOptions{WriteIndented=true}));
        Console.WriteLine(JsonSerializer.Serialize(proof));
    }
}
