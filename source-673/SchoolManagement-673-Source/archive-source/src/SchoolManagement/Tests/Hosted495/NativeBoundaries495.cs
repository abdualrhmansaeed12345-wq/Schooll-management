using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using System.Text.RegularExpressions;

// No production device binding, HTTP transport, MAUI host, SQLite implementation,
// runtime installer, service helper, or process launcher is linked in this target.
namespace SchoolManagement.Mobile
{
    internal static class Fixture494
    {
        private const string Parent = @"D:\SchoolManagement_475_Full_Source_20261102\artifacts\Update495\Hosted495";
        private static string root = "", current = "";
        internal static int Mounts, CredentialWrites, PreferenceWrites, NotificationClears;
        internal static string Current
        {
            get { if (current.Length == 0) throw new InvalidOperationException("Fixture not ready"); AssertOwned(current); return current; }
        }
        internal static string Root { get { if (root.Length == 0) throw new InvalidOperationException("Fixture not ready"); return root; } }
        internal static void Begin(string requested)
        {
            if (!OperatingSystem.IsWindows() || root.Length != 0) throw new InvalidOperationException("Fresh Windows fixture required");
            var path = Path.GetFullPath(requested);
            if (!string.Equals(Path.GetDirectoryName(path), Parent, StringComparison.OrdinalIgnoreCase) ||
                !Regex.IsMatch(Path.GetFileName(path), "^Run-[a-f0-9]{32}$") || Directory.Exists(path) || File.Exists(path))
                throw new InvalidOperationException("Only a new nonce-owned Update495/Hosted495 fixture is allowed");
            RejectLinks(path);
            Directory.CreateDirectory(path);
            root = path;
            WriteNew(Path.Combine(root, "FIXTURE_OWNER494.txt"), Encoding.UTF8.GetBytes(Path.GetFileName(path)));
        }
        internal static void Case(string name)
        {
            if (!Regex.IsMatch(name, "^[a-z][a-z0-9-]{1,50}$")) throw new InvalidOperationException("Invalid fixture case name");
            var path = Path.Combine(Root, name); AssertOwned(path);
            if (Directory.Exists(path) || File.Exists(path)) throw new InvalidOperationException("Case already exists");
            Directory.CreateDirectory(path); current = path;
            Mounts = CredentialWrites = PreferenceWrites = NotificationClears = 0;
            SchoolSqliteWorkspaceStore.Writes = 0; SchoolSqliteWorkspaceStore.AfterRead = null;
            SyncHttpTransport.Calls = 0; HybridProfileStore435.Paired.Clear(); SchoolDataBinding476.Allowed.Clear();
        }
        internal static void AssertOwned(string path)
        {
            if (root.Length == 0) throw new InvalidOperationException("Fixture initialization failed");
            path = Path.GetFullPath(path);
            if (!string.Equals(path, root, StringComparison.OrdinalIgnoreCase) &&
                !path.StartsWith(root + Path.DirectorySeparatorChar, StringComparison.OrdinalIgnoreCase))
                throw new InvalidOperationException("Out-of-fixture path blocked");
            RejectLinks(path);
        }
        private static void RejectLinks(string path)
        {
            for (string? cursor = Path.GetFullPath(path); cursor is not null; cursor = Path.GetDirectoryName(cursor))
                if ((File.Exists(cursor) || Directory.Exists(cursor)) && File.GetAttributes(cursor).HasFlag(FileAttributes.ReparsePoint))
                    throw new IOException("Fixture links are forbidden");
        }
        internal static void WriteNew(string path, byte[] bytes)
        {
            AssertOwned(path);
            using var output = new FileStream(path, FileMode.CreateNew, FileAccess.Write, FileShare.None, 4096, FileOptions.WriteThrough);
            output.Write(bytes); output.Flush(true);
        }
        internal static byte[] Read(string path) { AssertOwned(path); return File.ReadAllBytes(path); }
        internal static string Hash(string path) => Convert.ToHexString(SHA256.HashData(Read(path))).ToLowerInvariant();
    }

    internal static class SchoolStorage { internal static string AppDataDirectory => Fixture494.Current; }
    internal sealed class SchoolDeviceApprovalRequired476(string school) : Exception("SYNTHETIC_DEVICE_APPROVAL_REQUIRED")
    { internal string School { get; } = school; }
    internal static class SchoolDataBinding476
    {
        internal static readonly HashSet<string> Allowed = new(StringComparer.Ordinal);
        internal static void RequireWorkspaceSchool489(string school)
        { if (!Allowed.Contains(school)) throw new SchoolDeviceApprovalRequired476(school); }
    }
    internal static class HybridProfileStore435
    {
        internal static readonly HashSet<string> Paired = new(StringComparer.Ordinal);
        internal static object? Read(string school) => Paired.Contains(school) ? new object() : null;
    }
    internal sealed class SyncTlsDiagnostics { }
    internal static class SyncHttpTransport
    {
        internal static int Calls;
        internal static Task<HttpResponseMessage> HealthAsync(Uri endpoint, HttpContent content, SyncTlsDiagnostics diagnostics, CancellationToken cancellation)
        { Calls++; return Task.FromException<HttpResponseMessage>(new InvalidOperationException("Real or simulated transport is forbidden in the draft-only native fixture")); }
    }
    internal static class SchoolNotificationService
    { internal static Task ClearAsync() { Fixture494.NotificationClears++; throw new InvalidOperationException("Notification mutation forbidden in draft fixture"); } }

    // Deliberately a byte-file adapter, NOT SQLite. It uses production database
    // naming and actual durable filesystem writes inside the owned fixture only.
    // The production save/read wrapper and hosted handler are compiled unchanged.
    internal static class SchoolSqliteWorkspaceStore
    {
        internal static int Writes;
        internal static Action<string>? AfterRead;
        internal static string DatabasePath(string directory, string file)
        { var path = Path.Combine(directory, Path.GetFileNameWithoutExtension(file) + ".db3"); Fixture494.AssertOwned(path); return path; }
        internal static bool Exists(string path) { Fixture494.AssertOwned(path); return File.Exists(path) && new FileInfo(path).Length > 0; }
        internal static byte[]? TryRead(string path, long maximum)
        {
            Fixture494.AssertOwned(path);
            var bytes = File.Exists(path) ? Fixture494.Read(path) : null;
            if (bytes is not null && bytes.LongLength > maximum) throw new InvalidDataException("Fixture read limit");
            AfterRead?.Invoke(path); return bytes;
        }
        internal static byte[]? TryReadLatestHistory(string path, long maximum) { Fixture494.AssertOwned(path); return null; }
        internal static void BackupLegacyJson(string path) => Fixture494.AssertOwned(path);
        internal static string Save(string path, byte[] bytes, string school, bool demo, string sequence)
        {
            if (demo || sequence != "hosted-draft489") throw new InvalidOperationException("Non-draft persistence is forbidden in this fixture");
            Fixture494.WriteNew(path, bytes); Writes++;
            return Convert.ToHexString(SHA256.HashData(bytes));
        }
    }
    internal sealed class Readiness494
    { internal string Generation = "synthetic-document494"; internal bool IsCurrent(string value) => value == Generation; }
    internal sealed class View494
    {
        internal bool Logged; internal JsonObject? Reply;
        internal Task<string> EvaluateJavaScriptAsync(string text)
        {
            if (text == "String(!!window.currentUser)") return Task.FromResult(Logged ? "true" : "false");
            if (text.StartsWith("window.SchoolHosted489?.receive(", StringComparison.Ordinal))
            { var comma = text.IndexOf(','); Reply = JsonNode.Parse(text[(comma + 1)..^2])!.AsObject(); return Task.FromResult(""); }
            throw new InvalidOperationException("Unexpected WebView side effect in fixture");
        }
    }
    public sealed partial class MainPage
    {
        private bool _workspaceSwitchBusy, _demoWorkspace, _schoolWorkspaceReady, _pageReady;
        private readonly SemaphoreSlim _loadLock = new(1, 1);
        private string _workspaceEpoch = "synthetic-epoch494", _schoolWorkspace = "", _parentLogin290 = "null", _verifiedOfficialUser = "", _verifiedOfficialSchool = "";
        private readonly View494 _webView = new(); private readonly Readiness494 _documentReadiness313 = new();
        private const string NativeSessionCredentialKey = "synthetic494"; private const long MaxNativeDatabaseBytes = 16 * 1024 * 1024;
        private Task? _saveTask; private string transfer = "";
        private string _accountWorkspace495="";
  private bool _verifiedOfficialManager495;
  private string WorkspaceFileName => _accountWorkspace495.Length > 0 ? WorkspacePolicy.AccountFile495(_schoolWorkspace,_accountWorkspace495) : _schoolWorkspace.Length == 0 ? WorkspacePolicy.OfficialFile : WorkspacePolicy.SchoolFile(_schoolWorkspace);
        internal readonly List<string> Approvals = [];
        private string GetQueryValue(string text, string key)
        { foreach (var part in new Uri(text).Query.TrimStart('?').Split('&')) { var pair = part.Split('=', 2); if (Uri.UnescapeDataString(pair[0]) == key) return pair.Length > 1 ? Uri.UnescapeDataString(pair[1]) : ""; } return ""; }
        private static string NormalizeJavaScriptString(string value) => value;
        private Task<string> ReadUtf8JavaScriptAsync(string expression)
        { if (!expression.Contains("__schoolHostedRequests489", StringComparison.Ordinal)) throw new InvalidOperationException("Unexpected bridge read"); return Task.FromResult(transfer); }
        private Task ShowDeviceApproval476Async(SchoolDeviceApprovalRequired476 approval) { Approvals.Add(approval.School); return Task.CompletedTask; }
        private void RecordStartupPhase327(string phase, Exception? error = null) { }
        private Task FlushDatabaseAsync() => throw new InvalidOperationException("Workspace mutation forbidden in draft fixture");
        private Task MountNativeBootstrap724Async(JsonElement value, View494 view, Func<bool> current)
            => throw new InvalidOperationException("Staged workspace mounting forbidden in draft fixture");
        private Task LoadApplicationHtmlAsync() { Fixture494.Mounts++; throw new InvalidOperationException("Workspace mounting forbidden in draft fixture"); }
        internal async Task<JsonObject?> Hosted(JsonObject request)
        { transfer = request.ToJsonString(); _webView.Reply = null; await HandleHosted489Async("schoolapp://hosted-school489?id=SYNTHETIC494&epoch=" + _workspaceEpoch); return _webView.Reply; }
        internal void LogIn() => _webView.Logged = true;
        internal void Demo() => _demoWorkspace = true;
    }
}
namespace Microsoft.Maui.Storage
{
    internal static class SecureStorage { internal static Store Default { get; } = new(); }
    internal sealed class Store
    { internal Task SetAsync(string key, string value) { SchoolManagement.Mobile.Fixture494.CredentialWrites++; throw new InvalidOperationException("Credential storage forbidden in draft fixture"); } }
    internal static class Preferences { internal static PreferenceStore Default { get; } = new(); }
    internal sealed class PreferenceStore
    {
        internal void Set(string key, string value) { SchoolManagement.Mobile.Fixture494.PreferenceWrites++; throw new InvalidOperationException("Preference mutation forbidden in draft fixture"); }
        internal void Remove(string key) { SchoolManagement.Mobile.Fixture494.PreferenceWrites++; throw new InvalidOperationException("Preference mutation forbidden in draft fixture"); }
    }
}
