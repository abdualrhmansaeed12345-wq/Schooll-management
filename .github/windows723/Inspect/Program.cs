using System.Reflection.Metadata;
using System.Reflection.PortableExecutable;
using System.Security.Cryptography;
using System.Text.Json;

if (args.Length == 2 && args[0] == "--admission-request")
{
    try
    {
        // The request travels through stdin, never argv, logs or an artifact.
        var buffer = new char[SchoolManagement.Mobile.SchoolAppApproval481.MaxRequestLength + 1];
        var count = Console.In.ReadBlock(buffer, 0, buffer.Length);
        if (count == buffer.Length) throw new InvalidDataException();
        var request = SchoolManagement.Mobile.SchoolAppApproval481.ParseRequest(new string(buffer, 0, count));
        if (args[1] != "SCH-FRTEST723" || request.SchoolId != args[1] || request.Data.Scope != "school-data-device")
            throw new InvalidDataException();
        Console.WriteLine(JsonSerializer.Serialize(new { valid = true, schoolId = request.SchoolId, productionRequestParser = true }));
    }
    catch
    {
        Console.Error.WriteLine("The generated request did not satisfy the original school admission contract.");
        Environment.ExitCode = 1;
    }
    return;
}

if (args.Length != 4) throw new ArgumentException("client-dll server-dll display-version source-commit");
var version = args[2];
var source = args[3];
if (version != "13.10.531" || !System.Text.RegularExpressions.Regex.IsMatch(source, "^[a-f0-9]{40}$"))
    throw new InvalidDataException("Unexpected 723 version/source identity.");

Dictionary<string, string> Read(string path)
{
    using var stream = File.OpenRead(path);
    using var pe = new PEReader(stream);
    var metadata = pe.GetMetadataReader();
    var assembly = metadata.GetAssemblyDefinition();
    var values = new Dictionary<string, string>(StringComparer.Ordinal) {
        ["assemblyName"] = metadata.GetString(assembly.Name),
        ["assemblyVersion"] = assembly.Version.ToString()
    };
    foreach (var handle in assembly.GetCustomAttributes())
    {
        var attribute = metadata.GetCustomAttribute(handle);
        if (attribute.Constructor.Kind != HandleKind.MemberReference) continue;
        var constructor = metadata.GetMemberReference((MemberReferenceHandle)attribute.Constructor);
        if (constructor.Parent.Kind != HandleKind.TypeReference) continue;
        var type = metadata.GetTypeReference((TypeReferenceHandle)constructor.Parent);
        if (metadata.GetString(type.Namespace) != "System.Reflection") continue;
        var name = metadata.GetString(type.Name);
        if (name is not ("AssemblyMetadataAttribute" or "AssemblyInformationalVersionAttribute")) continue;
        var reader = metadata.GetBlobReader(attribute.Value);
        if (reader.ReadUInt16() != 1) throw new InvalidDataException("Invalid assembly attribute.");
        if (name == "AssemblyMetadataAttribute")
        {
            var key = reader.ReadSerializedString() ?? throw new InvalidDataException("Null metadata key.");
            var value = reader.ReadSerializedString() ?? throw new InvalidDataException("Null metadata value.");
            if (key.StartsWith("School", StringComparison.Ordinal) && !values.TryAdd(key, value))
                throw new InvalidDataException("Duplicate school metadata.");
        }
        else values.Add("informationalVersion", reader.ReadSerializedString() ?? "");
    }
    stream.Position = 0;
    values["sha256"] = Convert.ToHexString(SHA256.HashData(stream)).ToLowerInvariant();
    return values;
}

var client = Read(args[0]);
var server = Read(args[1]);
if (client["assemblyName"] != "SchoolManagement.Mobile" ||
    client.GetValueOrDefault("SchoolClientBuild") != "723" ||
    client.GetValueOrDefault("SchoolClientVersion") != version)
    throw new InvalidDataException("The compiled client is not the original-identity 723 build.");
if (server["assemblyName"] != "SchoolManagement.SyncApi" ||
    server["assemblyVersion"] != version + ".0" ||
    server.GetValueOrDefault("informationalVersion") != version + "+" + source)
    throw new InvalidDataException("The compiled server does not identify this exact 723 source.");
Console.WriteLine(JsonSerializer.Serialize(new {
    format = 1, sourceCommit = source, release = 723, displayVersion = version,
    originalApplicationId = "com.alhumairi.schoolmanagement", client, server,
    actualCompiledMetadataVerified = true
}));
