using System.Reflection.Metadata;
using System.Reflection.PortableExecutable;
using System.Security.Cryptography;
using System.Text.Json;

if (args.Length == 2 && args[0] == "--admission-request")
{
    var reason = "read-input";
    var leadingByteOrderMark = false;
    var inputCodePage = Console.InputEncoding.CodePage;
    var expectedPrefixPresent = false;
    try
    {
        // The request travels through stdin, never argv, logs or an artifact.
        var buffer = new char[SchoolManagement.Mobile.SchoolAppApproval481.MaxRequestLength + 1];
        var count = Console.In.ReadBlock(buffer, 0, buffer.Length);
        leadingByteOrderMark = count > 0 && buffer[0] == '\ufeff';
        var input = new string(buffer, 0, count);
        expectedPrefixPresent = input.StartsWith("SAPP481.", StringComparison.Ordinal);
        reason = "input-size";
        if (count == buffer.Length) throw new InvalidDataException();
        reason = "parse-request";
        var request = SchoolManagement.Mobile.SchoolAppApproval481.ParseRequest(input);
        reason = "school-identity";
        if (args[1] != "SCH-FRTEST725" || request.SchoolId != args[1]) throw new InvalidDataException();
        reason = "data-scope";
        if (request.Data.Scope != "school-data-device") throw new InvalidDataException();
        Console.WriteLine(JsonSerializer.Serialize(new { valid = true, schoolId = request.SchoolId, productionRequestParser = true }));
    }
    catch (Exception error)
    {
        Console.WriteLine(JsonSerializer.Serialize(new { valid = false, productionRequestParser = true,
            reason, leadingByteOrderMark, inputCodePage, expectedPrefixPresent, exceptionType = error.GetType().Name }));
        Console.Error.WriteLine("The generated request did not satisfy the original school admission contract.");
        Environment.ExitCode = 1;
    }
    return;
}

if (args.Length != 4) throw new ArgumentException("client-dll server-dll display-version source-commit");
var version = args[2];
var expectedVersion = Environment.GetEnvironmentVariable("SCHOOL_RELEASE_VERSION");
if (!int.TryParse(Environment.GetEnvironmentVariable("SCHOOL_RELEASE_CODE"), out var releaseCode) || releaseCode < 723)
    throw new InvalidDataException("Expected reviewed release code is absent.");
var source = args[3];
if (version != expectedVersion || !System.Text.RegularExpressions.Regex.IsMatch(source, "^[a-f0-9]{40}$"))
    throw new InvalidDataException("Unexpected 725 version/source identity.");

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
    client.GetValueOrDefault("SchoolClientBuild") != releaseCode.ToString(System.Globalization.CultureInfo.InvariantCulture) ||
    client.GetValueOrDefault("SchoolClientVersion") != version)
    throw new InvalidDataException("The compiled client is not the original-identity 725 build.");
if (server["assemblyName"] != "SchoolManagement.SyncApi" ||
    server["assemblyVersion"] != version + ".0" ||
    server.GetValueOrDefault("informationalVersion") != version + "+" + source)
    throw new InvalidDataException("The compiled server does not identify this exact 725 source.");
Console.WriteLine(JsonSerializer.Serialize(new {
    format = 1, sourceCommit = source, release = releaseCode, displayVersion = version,
    originalApplicationId = "com.alhumairi.schoolmanagement", client, server,
    actualCompiledMetadataVerified = true
}));
