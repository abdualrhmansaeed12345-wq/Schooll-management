using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using SchoolManagement.Mobile;

#if !WINDOWS || !DESKTOP_QA
#error This test must use the isolated Windows DESKTOP_QA device store.
#endif

internal static class AdmissionFixture496
{
    internal const string School = "SCH-AAAAAA", Foreign = "SCH-BBBBBB";
    internal const string Endpoint = "https://synthetic496.example/api/sync";
    internal static string Data = "", Root = "";
    private static int checks, transportCalls, approvalRequests;
    private static readonly List<string> observations = [];
    private static string Hash(string file) => Convert.ToHexString(SHA256.HashData(File.ReadAllBytes(file))).ToLowerInvariant();
    private static void Check(bool value, string reason)
    { if (!value) throw new InvalidOperationException(reason); checks++; observations.Add(reason); }
    private static SchoolDeviceApprovalRequired476 Needs(Action action)
    { try { action(); } catch (SchoolDeviceApprovalRequired476 required) { approvalRequests++; return required; } throw new Exception("Missing signed admission was not rejected"); }
    private static Dictionary<string, string> Files(string directory) => Directory.EnumerateFiles(directory, "*", SearchOption.AllDirectories)
        .ToDictionary(file => Path.GetRelativePath(directory, file), Hash, StringComparer.Ordinal);
    private static bool Equal(Dictionary<string, string> before, Dictionary<string, string> after)
        => before.Count == after.Count && before.All(row => after.TryGetValue(row.Key, out var hash) && hash == row.Value);

    // A deliberately explicit fake transport boundary. This is NOT the whole
    // MAUI handler: it invokes its unchanged production admission policy and
    // validates HTTPS using the actual hosted endpoint policy, then records the
    // original bytes without a socket or database server.
    private static void Send(JsonObject body, string endpoint)
    {
        var school = body["schoolId"]?.GetValue<string>() ?? "";
        if (!SchoolDeviceGrant476.ValidSchool(school)) throw new InvalidDataException("Invalid fixture school");
        SchoolDataBinding476.RequireCurrentSchool(school);
        Check(HostedSchoolProfile489.Https(endpoint) == Endpoint, "The selected HTTPS endpoint remains exact");
        transportCalls++;
    }
    public static int Main(string[] args)
    {
        if (!OperatingSystem.IsWindows() || args.Length != 1) throw new InvalidOperationException("Fresh Windows fixture path required");
        var project = Path.GetFullPath(Path.Combine(AppContext.BaseDirectory, "../../../../../"));
        // Find the source root from this test's build graph, not AppData or an
        // installed application. Source code is read only for the wiring check.
        while (!File.Exists(Path.Combine(project, "SchoolManagement.Mobile.csproj")))
            project = Directory.GetParent(project)?.FullName ?? throw new IOException("Project root missing");
        var parent = Path.Combine(project, "artifacts", "Update496", "Admission496");
        var root = Path.GetFullPath(args[0]);
        if (!string.Equals(Path.GetDirectoryName(root), parent, StringComparison.OrdinalIgnoreCase) ||
            !System.Text.RegularExpressions.Regex.IsMatch(Path.GetFileName(root), "^Run-[a-f0-9]{32}$") || Directory.Exists(root) || File.Exists(root))
            throw new InvalidOperationException("Only a fresh nonce-owned in-project fixture is allowed");
        for (string? cursor = root; cursor is not null; cursor = Path.GetDirectoryName(cursor))
            if ((Directory.Exists(cursor) || File.Exists(cursor)) && File.GetAttributes(cursor).HasFlag(FileAttributes.ReparsePoint))
                throw new IOException("Fixture links are forbidden");
        Directory.CreateDirectory(root); File.WriteAllText(Path.Combine(root, "FIXTURE_OWNER496.txt"), Path.GetFileName(root));
        Root = root;
        Data = Path.Combine(root, "data"); var device = Path.Combine(root, "DeviceAuthorization476-QA"); Directory.CreateDirectory(Data);
        var database = Path.Combine(Data, "school-management-v1393.json");
        var snapshot = new JsonObject
        {
            ["settings"] = new JsonObject { ["schoolCode"] = School, ["schoolName"] = "Synthetic Admission School", ["syncUrl"] = Endpoint },
            ["v12"] = new JsonObject { ["tenant"] = new JsonObject { ["schoolId"] = School, ["registered"] = false } },
            ["users"] = new JsonArray(new JsonObject { ["id"] = "OWNER496", ["username"] = "owner496", ["role"] = "admin", ["active"] = true }),
            ["students"] = new JsonArray(),
            ["_localSyncAck317"] = new JsonObject { ["operations"] = new JsonArray() }
        };
        File.WriteAllText(database, snapshot.ToJsonString(), new UTF8Encoding(false));
        try
        {
            var actualDeviceHome = typeof(SchoolDataBinding476).GetProperty("DeviceHome", System.Reflection.BindingFlags.Static | System.Reflection.BindingFlags.NonPublic)?.GetValue(null) as string;
            Check(actualDeviceHome is not null && Path.GetFullPath(actualDeviceHome) == device,
                "Actual native entry points resolve only the nonce-owned QA device store");
            var initial = Needs(() => SchoolDataBinding476.Ensure(Data, device, null));
            Check(initial.School == School, "Initial admission refers to the existing configured school");
            var request = SchoolDataBinding476.CreateRequest(initial.Context, School);
            SchoolDataBinding476.Apply(initial.Context, request, SchoolDeviceGrant476.IssueFixture(request));
            var approved = SchoolDataBinding476.Ensure(Data, device, null);
            SchoolDataBinding476.AssertAdmitted(approved, School);
            var approvalsBefore = approvalRequests;
            var protectedBefore = Files(device); var dataBefore = Files(Data);
            var body = new JsonObject { ["action"] = "hosted_register489", ["schoolId"] = School,
                ["hostedEndpoint489"] = Endpoint, ["username"] = "owner496", ["database"] = snapshot.DeepClone() };
            var wire = body.ToJsonString();
            Send(body, Endpoint); Send(body, Endpoint);
            Check(approvalRequests == approvalsBefore && transportCalls == 2, "Same approved school and endpoint send without a second admission");
            Check(body.ToJsonString() == wire && body["database"]!["settings"]!["schoolCode"]!.GetValue<string>() == School,
                "Hosted registration preserves the configured SchoolId, owner and original snapshot bytes");
            Check(Equal(protectedBefore, Files(device)) && Equal(dataBefore, Files(Data)), "Allowed retries do not rewrite the protected admission or local database");
            var foreignBody = (JsonObject)body.DeepClone(); foreignBody["schoolId"] = Foreign;
            foreignBody["database"]!["settings"]!["schoolCode"] = Foreign;
            foreignBody["database"]!["v12"]!["tenant"]!["schoolId"] = Foreign;
            var foreign = Needs(() => Send(foreignBody, Endpoint));
            Check(foreign.School == Foreign && transportCalls == 2, "Another school is rejected before the fake transport boundary");
            Check(Equal(protectedBefore, Files(device)) && Equal(dataBefore, Files(Data)), "Foreign-school rejection preserves all existing bytes and admissions");
            SchoolDataBinding476.RequireWorkspaceSchool489(School);
            Check(approvalRequests == approvalsBefore + 1, "The same school remains admitted after the rejected foreign request");
            snapshot["settings"]!["syncValidatedEndpoint"] = Endpoint;
            File.WriteAllText(database, snapshot.ToJsonString(), new UTF8Encoding(false));
            Send(body, Endpoint);
            Check(transportCalls == 3 && approvalRequests == approvalsBefore + 1,
                "A legitimate later save within the admitted school does not demand another device grant");
            Check(Equal(protectedBefore, Files(device)), "Business changes do not regenerate or alter the approved device identity");
            var source = File.ReadAllText(Path.Combine(project, "MainPage.cs"));
            var gate = source.IndexOf("SchoolDataBinding476.RequireCurrentSchool(preparedBody368.SchoolId)", StringComparison.Ordinal);
            var network = source.IndexOf("transportStarted478 = true;", gate, StringComparison.Ordinal);
            Check(gate >= 0 && network > gate, "Actual MAUI source wires the admission check before starting HTTP");
            var result = new { ok = true, checks, observations, actualWindowsDpapi = true, actualProductionBinding = true,
                sameSchoolId = true, transportCalls, syntheticIssuer = true, realNetwork = false, realServer = false,
                fullMauiHandlerExecuted = false, liveInstallationFilesRead = false, productionSchoolDataRead = false, productionFilesModified = false,
                productionSources = new[] { "SchoolDataBinding476.cs", "HostedSchoolProfile489.cs", "WorkspacePolicy.cs", "MainPage.cs" }
                    .Select(file => new { file, sha256 = Hash(Path.Combine(project, file)) }).ToArray() };
            File.WriteAllText(Path.Combine(root, "ADMISSION496_RESULT.json"), JsonSerializer.Serialize(result, new JsonSerializerOptions { WriteIndented = true }));
            Console.WriteLine(JsonSerializer.Serialize(new { ok = true, checks, result = Path.Combine(root, "ADMISSION496_RESULT.json") })); return 0;
        }
        catch (Exception error)
        {
            File.WriteAllText(Path.Combine(root, "ADMISSION496_FAILURE.txt"), error.ToString()); Console.Error.WriteLine(error); return 1;
        }
    }
}
