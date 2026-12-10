using System.Net;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using System.Text.RegularExpressions;

namespace SchoolManagement.Mobile;

// Host integration fixture only. The production handler, hosted profile validator
// and hosted profile store are linked unchanged. Directory, proof verification,
// transport, WebView and workspace reads are explicit synthetic boundaries.
// No real HTTP client, MAUI, device authorization, SQLite or service is linked.
internal static class ClientFixture507
{
    private static string root = "", current = "";
    private static readonly Dictionary<string, byte[]> ProtectedFiles = new(StringComparer.Ordinal);
    internal static readonly List<string> Events = [];
    internal static int WorkspaceWrites, ApprovalCalls, CredentialWrites, Mounts;
    internal static string Root => root.Length > 0 ? root : throw new InvalidOperationException("Fixture not initialized");
    internal static string Current
    {
        get { if (current.Length == 0) throw new InvalidOperationException("No fixture case"); AssertOwned(current); return current; }
    }

    internal static void Begin()
    {
        if (root.Length > 0) throw new InvalidOperationException("One owned fixture per process");
        var candidate = Path.Combine(Path.GetTempPath(), "school-client-hosted507-" + Guid.NewGuid().ToString("N"));
        RejectLinks(candidate);
        if (File.Exists(candidate) || Directory.Exists(candidate)) throw new IOException("Fixture already exists");
        Directory.CreateDirectory(candidate); root = candidate;
        WriteNew(Path.Combine(root, "FIXTURE_OWNER507.txt"), Encoding.UTF8.GetBytes("Synthetic client-native discovery fixture507"));
    }
    internal static void Case(string name)
    {
        if (!Regex.IsMatch(name, "^[a-z0-9][a-z0-9-]{1,100}$")) throw new InvalidOperationException("Invalid case name");
        current = Path.Combine(Root, name); AssertOwned(current);
        if (File.Exists(current) || Directory.Exists(current)) throw new IOException("Case already exists");
        Directory.CreateDirectory(current); ProtectedFiles.Clear(); Events.Clear();
        WorkspaceWrites = ApprovalCalls = CredentialWrites = Mounts = 0;
        HybridProfileStore435.Paired.Clear(); PackagedSchoolConnection435.Profiles.Clear();
        SchoolDirectory449.Reset(); SchoolRouteAttestation449.Reset(); SyncHttpTransport.Reset();
        Seed(WorkspacePolicy.OfficialFile, new
        {
            settings = new { schoolCode = "SCH-ORIGINALZ", syncUrl = "https://original.fixture.invalid/api/sync" },
            users = new[] { new { id = "ORIGINAL507", username = "original507", role = "admin" } },
            _localSyncAck317 = new { operations = new[] { new { operationId = "IMMUTABLE507", status = "Pending", payloadHash = "unchanged507" } } }
        });
    }
    internal static void Seed(string name, object value)
    {
        var path = OwnedFile(name); var bytes = JsonSerializer.SerializeToUtf8Bytes(value);
        WriteNew(path, bytes); ProtectedFiles.Add(path, bytes);
    }
    internal static string OwnedFile(string name)
    {
        if (name != Path.GetFileName(name)) throw new IOException("Fixture files must be direct children");
        var path = Path.Combine(Current, name); AssertOwned(path); return path;
    }
    internal static byte[]? ReadWorkspace(string name)
    {
        var path = OwnedFile(name); return File.Exists(path) ? File.ReadAllBytes(path) : null;
    }
    internal static bool ProtectedUnchanged() => ProtectedFiles.All(p => File.Exists(p.Key) && File.ReadAllBytes(p.Key).SequenceEqual(p.Value));
    internal static void AssertOwned(string path)
    {
        var full = Path.GetFullPath(path);
        if (root.Length == 0 || (!string.Equals(full, root, StringComparison.Ordinal) &&
            !full.StartsWith(root + Path.DirectorySeparatorChar, StringComparison.Ordinal)))
            throw new IOException("Out-of-fixture access refused");
        RejectLinks(full);
    }
    private static void RejectLinks(string path)
    {
        for (string? cursor = Path.GetFullPath(path); cursor is not null; cursor = Path.GetDirectoryName(cursor))
            if ((File.Exists(cursor) || Directory.Exists(cursor)) && File.GetAttributes(cursor).HasFlag(FileAttributes.ReparsePoint))
                throw new IOException("Fixture links refused");
    }
    private static void WriteNew(string path, byte[] bytes)
    {
        AssertOwned(path);
        using var output = new FileStream(path, FileMode.CreateNew, FileAccess.Write, FileShare.None, 4096, FileOptions.WriteThrough);
        output.Write(bytes); output.Flush(true);
    }
}

internal static class SchoolStorage { internal static string AppDataDirectory => ClientFixture507.Current; }
internal sealed record HybridProfile435(string SchoolId);
internal static class HybridProfileStore435
{
    internal static readonly HashSet<string> Paired = new(StringComparer.Ordinal);
    internal static HybridProfile435? Read(string school) => Paired.Contains(school) ? new(school) : null;
}
internal static class PackagedSchoolConnection435
{
    internal static readonly Dictionary<string, HybridProfile435> Profiles = new(StringComparer.Ordinal);
    internal static HybridProfile435? ForSchool(string school) => Profiles.GetValueOrDefault(school);
}
internal static class SchoolDirectory449
{
    internal sealed record Lookup(HybridProfile435? Profile, string Status, string Source = "", string? Attestation = null,
        Uri? DiscoveryEndpoint = null, bool DiscoveryVpn = false, string HostedEndpoint = "")
    { internal bool HasRoute => Profile is not null || HostedEndpoint.Length > 0; }
    internal static readonly List<string> Requests = [];
    internal static Lookup Result = new(null, "SCHOOL_ROUTE_NOT_FOUND");
    internal static Action? BeforeReturn;
    internal static Exception? Failure;
    internal static void Reset() { Requests.Clear(); Result = new(null, "SCHOOL_ROUTE_NOT_FOUND"); BeforeReturn = null; Failure = null; }
    internal static async Task<Lookup> ResolveAsync(string school, CancellationToken cancellation)
    {
        cancellation.ThrowIfCancellationRequested(); Requests.Add(school); ClientFixture507.Events.Add("directory:" + school);
        await Task.Yield(); BeforeReturn?.Invoke(); cancellation.ThrowIfCancellationRequested();
        if (Failure is not null) throw Failure;
        return Result;
    }
}

// This is deliberately NOT a cryptographic implementation. It is a fail-closed,
// explicit proof boundary for handler ordering and persistence tests. The sibling
// Native project owns tests of the real signature/parser implementation.
internal static class SchoolRouteAttestation449
{
    internal sealed record VerifiedRoute(string SchoolId, long Revision, long IssuedAtUnix,
        long ExpiresAtUnix, string ProfileJson, string ProfileHash);
    internal sealed record PublicProfile(string SchoolId, string CanonicalJson, string ProfileHash);
    internal sealed record SyntheticProof(string SchoolId, string Endpoint, long ExpiresAtUnix, bool Trusted);
    private static readonly Dictionary<string, SyntheticProof> Proofs = new(StringComparer.Ordinal);
    internal static readonly List<string> Verifications = [];
    internal static DateTimeOffset Clock;
    internal static Action<int>? BeforeVerify;
    internal static void Reset()
    {
        Proofs.Clear(); Verifications.Clear(); Clock = DateTimeOffset.FromUnixTimeSeconds(1804809600); BeforeVerify = null;
    }
    internal static string Register(string school, string endpoint, bool trusted = true, bool expired = false)
    {
        var token = "SYNTHETIC-PROOF507-" + Guid.NewGuid().ToString("N");
        Proofs.Add(token, new(school, endpoint, Clock.ToUnixTimeSeconds() + (expired ? -1 : 60), trusted)); return token;
    }
    internal static VerifiedRoute Verify(string attestation, string expectedSchool, DateTimeOffset? clock = null)
    {
        Verifications.Add(expectedSchool); ClientFixture507.Events.Add("verify:" + expectedSchool); BeforeVerify?.Invoke(Verifications.Count);
        if (!Proofs.TryGetValue(attestation, out var proof) || !proof.Trusted || proof.SchoolId != expectedSchool ||
            proof.ExpiresAtUnix <= (clock ?? Clock).ToUnixTimeSeconds())
            throw new InvalidDataException("SYNTHETIC_UNTRUSTED_EXPIRED_OR_FOREIGN_PROOF507");
        var profile = HostedSchoolProfile489.From(proof.SchoolId, proof.Endpoint);
        var parsed = ParseDirectoryProfile(JsonSerializer.SerializeToElement(profile), expectedSchool);
        return new(expectedSchool, 7, proof.ExpiresAtUnix - 60, proof.ExpiresAtUnix, parsed.CanonicalJson, parsed.ProfileHash);
    }
    internal static PublicProfile ParseDirectoryProfile(JsonElement profile, string expectedSchool)
    {
        var parsed = JsonSerializer.Deserialize<HostedSchoolProfile489>(profile.GetRawText())?.Validate()
            ?? throw new InvalidDataException("SYNTHETIC_MISSING_PROFILE507");
        if (parsed.SchoolId != expectedSchool) throw new InvalidDataException("SYNTHETIC_FOREIGN_PROFILE507");
        var canonical = JsonSerializer.Serialize(parsed);
        return new(expectedSchool, canonical, Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(canonical))).ToLowerInvariant());
    }
}
internal sealed class SyncTlsDiagnostics { }
internal static class SyncHttpTransport
{
    internal sealed record Request(Uri Endpoint, JsonElement Body);
    internal static readonly List<Request> Requests = [];
    internal static Func<Uri, JsonElement, Task<HttpResponseMessage>>? Responder;
    internal static void Reset() { Requests.Clear(); Responder = null; }
    internal static async Task<HttpResponseMessage> HealthAsync(Uri endpoint, HttpContent content, SyncTlsDiagnostics diagnostics, CancellationToken cancellation)
    {
        cancellation.ThrowIfCancellationRequested();
        using var document = JsonDocument.Parse(await content.ReadAsStringAsync(cancellation));
        var body = document.RootElement.Clone(); Requests.Add(new(endpoint, body));
        ClientFixture507.Events.Add("http:" + WorkspacePolicy.Text(body, "action"));
        if (body.EnumerateObject().Any(p => p.Name is not ("action" or "schoolId")))
            throw new InvalidOperationException("CREDENTIAL_OR_NONPUBLIC_FIELD_REACHED_TRANSPORT507");
        if (Responder is not null) return await Responder(endpoint, body);
        return Default(endpoint, body);
    }
    internal static HttpResponseMessage Default(Uri endpoint, JsonElement body) =>
        WorkspacePolicy.Text(body, "action") switch
        {
            "health" => Json(new { ok = true, hostedPrimary489Version = 1, hostedEndpoint489 = endpoint.AbsoluteUri, storageWritable = true, syncAckVersion = 317 }),
            "account_route" => Json(new { ok = true, schoolId = WorkspacePolicy.Text(body, "schoolId") }),
            _ => throw new InvalidOperationException("UNEXPECTED_PUBLIC_ACTION507")
        };
    internal static HttpResponseMessage Json(object body, HttpStatusCode status = HttpStatusCode.OK) =>
        new(status) { Content = new StringContent(JsonSerializer.Serialize(body)) };
}
internal sealed class SchoolDeviceApprovalRequired476 : Exception { }
internal static class SchoolDataBinding476
{
    internal static void RequireWorkspaceSchool489(string school)
    { ClientFixture507.ApprovalCalls++; throw new InvalidOperationException("DEVICE_ADMISSION_NOT_PART_OF_PUBLIC_DISCOVERY507"); }
}
internal sealed class Readiness507
{
    internal string Generation = "synthetic-document507";
    internal bool IsCurrent(string value) => value == Generation;
}
internal sealed class View507
{
    internal bool Logged;
    internal JsonObject? Reply;
    internal Task<string> EvaluateJavaScriptAsync(string text)
    {
        if (text == "String(!!window.currentUser)") return Task.FromResult(Logged ? "true" : "false");
        if (text.StartsWith("window.SchoolHosted489?.receive(", StringComparison.Ordinal))
        {
            var comma = text.IndexOf(','); Reply = JsonNode.Parse(text[(comma + 1)..^2])!.AsObject();
            return Task.FromResult("");
        }
        throw new InvalidOperationException("UNEXPECTED_WEBVIEW_ACTION507");
    }
}
public sealed partial class MainPage
{
    private bool _workspaceSwitchBusy, _demoWorkspace;
    private readonly SemaphoreSlim _loadLock = new(1, 1);
    private string _workspaceEpoch = "synthetic-epoch507", workspaceFile = WorkspacePolicy.OfficialFile, transfer = "";
    private View507 _webView = new();
    private readonly Readiness507 _documentReadiness313 = new();
    private string WorkspaceFileName => workspaceFile;
    private string GetQueryValue(string url, string key)
    {
        foreach (var item in new Uri(url).Query.TrimStart('?').Split('&'))
        {
            var pair = item.Split('=', 2);
            if (Uri.UnescapeDataString(pair[0]) == key) return pair.Length > 1 ? Uri.UnescapeDataString(pair[1]) : "";
        }
        return "";
    }
    private static string NormalizeJavaScriptString(string value) => value;
    private Task<string> ReadUtf8JavaScriptAsync(string expression)
    {
        if (!expression.Contains("__schoolHostedRequests489", StringComparison.Ordinal)) throw new InvalidOperationException("Unexpected bridge read");
        return Task.FromResult(transfer);
    }
    private byte[]? ReadWorkspaceBytes292(string file) => ClientFixture507.ReadWorkspace(file);
    private (string File, JsonElement? Metadata, bool Exists) ReadSchoolShared489(string school)
    {
        var named = WorkspacePolicy.SchoolFile(school);
        var bytes = ReadWorkspaceBytes292(named);
        if (bytes is { Length: > 0 })
        {
            using var data = JsonDocument.Parse(bytes);
            if (WorkspacePolicy.School(data.RootElement) != school) throw new InvalidDataException("Synthetic workspace identity mismatch");
            return (named, data.RootElement.Clone(), true);
        }
        var primary = ReadWorkspaceBytes292(WorkspacePolicy.OfficialFile);
        if (primary is { Length: > 0 })
        {
            using var data = JsonDocument.Parse(primary);
            if (WorkspacePolicy.School(data.RootElement) == school && !WorkspacePolicy.Demo(data.RootElement))
                return (WorkspacePolicy.OfficialFile, data.RootElement.Clone(), true);
        }
        return (named, null, false);
    }
    private static string WorkspaceHash292(byte[] bytes) => Convert.ToHexString(SHA256.HashData(bytes));
    private void SaveWorkspaceBytes292(string file, byte[] bytes, string school, bool demo, string sequence)
    { ClientFixture507.WorkspaceWrites++; throw new InvalidOperationException("DISCOVERY_MUST_NOT_SAVE_DATABASE507"); }
    private Task ShowDeviceApproval476Async(SchoolDeviceApprovalRequired476 approval)
    { ClientFixture507.ApprovalCalls++; throw new InvalidOperationException("DISCOVERY_MUST_NOT_PROMPT_ADMISSION507"); }
    internal async Task<JsonObject?> Hosted(JsonObject request)
    {
        transfer = request.ToJsonString(); var original = _webView; original.Reply = null;
        await HandleHosted489Async("schoolapp://hosted-school489?id=SYNTHETIC507&epoch=" + _workspaceEpoch);
        return original.Reply;
    }
    internal void ChangeContext(string kind)
    {
        switch (kind)
        {
            case "epoch": _workspaceEpoch = "changed-epoch507"; break;
            case "file": workspaceFile = "changed-workspace507.json"; break;
            case "document": _documentReadiness313.Generation = "changed-document507"; break;
            case "view": _webView = new(); break;
            case "login": _webView.Logged = true; break;
            case "busy": _workspaceSwitchBusy = true; break;
            case "load": _loadLock.Wait(); break;
            case "demo": _demoWorkspace = true; break;
            default: throw new InvalidOperationException("Unknown synthetic context change");
        }
    }
}
