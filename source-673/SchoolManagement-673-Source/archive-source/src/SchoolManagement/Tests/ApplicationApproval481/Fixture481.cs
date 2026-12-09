using System.Diagnostics;
using System.Net;
using System.Reflection;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using SchoolManagement.Mobile;
using SchoolSetup;

internal sealed class Fixture481
{
    internal const string School = "SCH-QASINGLEAB", OtherSchool = "SCH-QASINGLECD";
    internal string Home { get; }
    internal string Root => Path.Combine(Home, "installation");
    internal string Client => Path.Combine(Root, "Client");
    internal string Data => Path.Combine(Client, "SchoolData");
    internal string DeviceHome => Path.Combine(Home, "DeviceAuthorization476-QA");
    internal string SchoolId { get; }
    internal string Business => Path.Combine(Data, "school-management-v1393.json");
    internal string Lock => Path.Combine(Data, "school-official-workspace.lock");
    internal string DataKey => Path.Combine(DeviceHome, "device-key476.dpapi");
    internal string Stamp => Path.Combine(Data, SchoolDataBinding476.StampName);
    internal string Ledger => Path.Combine(DeviceHome, "bindings", Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(Path.TrimEndingDirectorySeparator(Path.GetFullPath(Data)).ToUpperInvariant()))).ToLowerInvariant() + ".dpapi");

    internal Fixture481(string home, string school = School)
    {
        Home = Path.GetFullPath(home);
        if (school is not (School or OtherSchool)) throw new InvalidOperationException("Only synthetic fixture schools are allowed.");
        SchoolId = school;
    }

    internal async Task ReserveAsync()
    {
        Directory.CreateDirectory(Client);
        using var http = new HttpClient(new ReservationHandler481(SchoolId));
        var reserved = await Provisioning449.ReserveAsync(Root, default, http);
        if (reserved.SchoolId != SchoolId) throw new InvalidDataException("Fixture reservation mismatch.");
        // Repeat the real reservation state machine to prove reservation retry
        // neither requests a permit nor replaces an existing private owner.
        var key = Path.Combine(Root, "Provisioning449", "owner.dpapi");
        var before = Hash(key);
        var repeated = await Provisioning449.ReserveAsync(Root, default, http);
        if (repeated.SchoolId != SchoolId || before != Hash(key)) throw new InvalidDataException("Reservation retry changed school or key.");
    }

    internal void WriteBusiness(bool includeLock = true, bool bom = false)
    {
        Directory.CreateDirectory(Data);
        File.WriteAllBytes(Business, JsonSerializer.SerializeToUtf8Bytes(new
        {
            settings = new { schoolCode = SchoolId },
            v12 = new { tenant = new { schoolId = SchoolId, registered = true } },
            students = new[] { new { id = "QA-SYNTHETIC-ONLY", name = "Single approval fixture" } },
            outbox = new[] { new { id = "QA-PENDING-OPERATION", state = "pending", revision = 7 } },
            ack = new { lastServerRevision = 6, operationId = "QA-ACK-SENTINEL" }
        }));
        File.WriteAllText(Path.Combine(Data, "monthly-subscription.sentinel"), "SCHL1-fixture-placeholder; expires=2027-01-02T00:00:00Z", new UTF8Encoding(false));
        File.WriteAllText(Path.Combine(Data, "protected-clock.sentinel"), "2026-11-02T12:00:00Z", new UTF8Encoding(false));
        if (includeLock) WriteLock(bom);
    }

    internal void WriteLock(bool bom)
        => File.WriteAllText(Lock, JsonSerializer.Serialize(new { schoolId = SchoolId, mode = "official" }), new UTF8Encoding(bom));

    internal SchoolInstallationProof476.HostRequest476 HostRequest()
        => SchoolInstallationProof476.CreateHostRequest476(Root, SchoolId);

    internal SchoolDataBinding476.Context DataContext(string hostSchool = "")
    {
        try { return SchoolDataBinding476.Ensure(Data, DeviceHome, null, hostSchool); }
        catch (SchoolDeviceApprovalRequired476 pending) { return pending.Context; }
    }

    internal void AssertStrictlyAdmitted()
    {
        SchoolInstallationProof476.AssertClientOwnership(Client);
        SchoolInstallationProof476.AssertRuntimeSchool(Root, SchoolId);
        var hostSchool = SchoolInstallationProof476.ReadOwnedSchool(Client);
        if (hostSchool != SchoolId) throw new InvalidDataException("Wrong owned school.");
        var data = SchoolDataBinding476.Ensure(Data, DeviceHome, null, hostSchool);
        SchoolDataBinding476.AssertAdmitted(data, SchoolId);
    }

    internal Dictionary<string, string> BusinessHashes()
        => Directory.Exists(Data) ? Directory.EnumerateFiles(Data)
            .Where(p => Path.GetFileName(p).StartsWith("school-management-", StringComparison.Ordinal)
                || Path.GetFileName(p) == "school-official-workspace.lock"
                || Path.GetExtension(p) == ".sentinel")
            .ToDictionary(p => Path.GetFileName(p), Hash, StringComparer.Ordinal) : new(StringComparer.Ordinal);

    internal static Dictionary<string, string> TreeHashes(string root)
        => Directory.Exists(root) ? Directory.EnumerateFiles(root, "*", SearchOption.AllDirectories)
            .ToDictionary(p => Path.GetRelativePath(root, p), Hash, StringComparer.OrdinalIgnoreCase) : new(StringComparer.OrdinalIgnoreCase);

    internal static bool Equal(IReadOnlyDictionary<string, string> a, IReadOnlyDictionary<string, string> b)
        => a.Count == b.Count && a.All(x => b.TryGetValue(x.Key, out var hash) && hash == x.Value);

    internal static string Hash(string path)
    {
        using var input = File.OpenRead(path);
        return Convert.ToHexString(SHA256.HashData(input)).ToLowerInvariant();
    }

    internal static void CopyTree(string source, string destination)
    {
        Directory.CreateDirectory(destination);
        foreach (var file in Directory.EnumerateFiles(source)) File.Copy(file, Path.Combine(destination, Path.GetFileName(file)), false);
        foreach (var directory in Directory.EnumerateDirectories(source)) CopyTree(directory, Path.Combine(destination, Path.GetFileName(directory)));
    }

    internal static void PrepareChildRuntime(string home)
    {
        var client = Path.Combine(Path.GetFullPath(home), "installation", "Client");
        var assembly = Assembly.GetExecutingAssembly().Location;
        var runtime = Path.GetDirectoryName(assembly)!;
        // AppContext.BaseDirectory must be the actual managed synthetic Client,
        // so the production startup gate discovers its parent installation.
        foreach (var file in Directory.EnumerateFiles(runtime, "*", SearchOption.AllDirectories))
        {
            var relative = Path.GetRelativePath(runtime, file);
            var destination = Path.Combine(client, relative);
            Directory.CreateDirectory(Path.GetDirectoryName(destination)!);
            if (!File.Exists(destination) || Hash(destination) != Hash(file)) File.Copy(file, destination, true);
        }
    }

    internal static async Task<JsonElement> ChildAsync(params string[] args)
    {
        var executable = Environment.ProcessPath ?? throw new InvalidOperationException("Missing test process path.");
        if (args.Length != 3) throw new InvalidOperationException("Fixture child requires a mode, home and school.");
        PrepareChildRuntime(args[1]);
        var client = Path.Combine(Path.GetFullPath(args[1]), "installation", "Client");
        var assembly = Assembly.GetExecutingAssembly().Location;
        var dotnet = Path.GetFileNameWithoutExtension(executable).Equals("dotnet", StringComparison.OrdinalIgnoreCase);
        var childExecutable = dotnet ? executable : Path.Combine(client, Path.GetFileName(executable));
        var info = new ProcessStartInfo(childExecutable) { UseShellExecute = false, RedirectStandardOutput = true, RedirectStandardError = true, CreateNoWindow = true };
        if (dotnet) info.ArgumentList.Add(Path.Combine(client, Path.GetFileName(assembly)));
        foreach (var arg in args) info.ArgumentList.Add(arg);
        using var process = Process.Start(info) ?? throw new IOException("Could not launch isolated restart verifier.");
        var output = process.StandardOutput.ReadToEndAsync(); var error = process.StandardError.ReadToEndAsync();
        using var timeout = new CancellationTokenSource(TimeSpan.FromSeconds(45));
        try { await process.WaitForExitAsync(timeout.Token); }
        catch (OperationCanceledException) { process.Kill(entireProcessTree: true); throw new TimeoutException("Fixture child exceeded 45 seconds."); }
        var text = await output; var stderr = await error;
        if (process.ExitCode != 0) throw new InvalidOperationException("Fixture child failed: " + stderr + text);
        using var result = JsonDocument.Parse(text);
        return result.RootElement.Clone();
    }
}

internal sealed class ReservationHandler481(string school) : HttpMessageHandler
{
    protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellation)
    {
        if (request.Method != HttpMethod.Post || request.RequestUri?.AbsoluteUri != "https://directory.invalid/reserve") throw new InvalidOperationException("Unexpected test network operation.");
        using var envelope = JsonDocument.Parse(await request.Content!.ReadAsByteArrayAsync(cancellation));
        static byte[] Decode(string value) => Convert.FromBase64String(value.Replace('-', '+').Replace('_', '/') + new string('=', (4 - value.Length % 4) % 4));
        var payload = Decode(envelope.RootElement.GetProperty("payload").GetString()!);
        using var data = JsonDocument.Parse(payload);
        var publicKey = Decode(data.RootElement.GetProperty("ownerPublicKey").GetString()!);
        using var owner = RSA.Create(); owner.ImportSubjectPublicKeyInfo(publicKey, out _);
        var signed = Encoding.UTF8.GetBytes("SchoolDirectory449\n").Concat(payload).ToArray();
        if (!owner.VerifyData(signed, Decode(envelope.RootElement.GetProperty("signature").GetString()!), HashAlgorithmName.SHA256, RSASignaturePadding.Pss))
            throw new CryptographicException("Test reservation proof was invalid.");
        var response = JsonSerializer.Serialize(new { ok = true, protocol = 1, schoolId = school, revision = 0, state = "Reserved", ownerKeyFingerprint = Convert.ToHexString(SHA256.HashData(publicKey)).ToLowerInvariant() });
        return new(HttpStatusCode.OK) { Content = new StringContent(response, Encoding.UTF8, "application/json") };
    }
}
