using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Net;
using System.Net.Http;
using System.Text;
using System.Text.Json;
using System.Threading;
using System.Threading.Tasks;

namespace SchoolManagement.Mobile;

// Resolves public routing metadata only. No caller-selected URL, verification
// key, username, password or school database may enter this request.
internal static class SchoolDirectory449
{
    // Optional signed public lookup. Saved routes and signed LAN/VPN discovery
    // remain usable independently, including when the directory is unavailable.
    internal static readonly string ResolveEndpoint = "https://schools.alhumairischoolmanagement.com/api/school-directory/v1/resolve";
    internal sealed record Lookup(HybridProfile435? Profile, string Status, string Source = "", string? Attestation = null,
        Uri? DiscoveryEndpoint = null, bool DiscoveryVpn = false, string HostedEndpoint = "")
    {
        // Keep the LAN profile strongly typed. A hosted authority is not a
        // hybrid route, even though both use the same signed public directory.
        internal bool HasRoute => Profile is not null || HostedEndpoint.Length > 0;
    }
    private static readonly HttpClient Client = new(new SocketsHttpHandler
    {
        AllowAutoRedirect = false, UseCookies = false, ConnectTimeout = TimeSpan.FromSeconds(6),
        AutomaticDecompression = DecompressionMethods.GZip | DecompressionMethods.Deflate,
        PooledConnectionLifetime = TimeSpan.FromMinutes(2), MaxConnectionsPerServer = 4
    }) { Timeout = Timeout.InfiniteTimeSpan };
    private static readonly object Gate = new();
    private static readonly Dictionary<string, Entry> Cache = new(StringComparer.Ordinal);
    private sealed class Entry
    {
        internal readonly Lazy<Task<Lookup>> Work;
        internal long Expires = long.MaxValue;
        internal Entry(string school) => Work = new(() => Execute(school), LazyThreadSafetyMode.ExecutionAndPublication);
        private async Task<Lookup> Execute(string school)
        {
            try
            {
                var result = await ResolveUncached(school).ConfigureAwait(false);
                var ttl = result.HasRoute ? 30000L : 3000L;
                Interlocked.Exchange(ref Expires, Environment.TickCount64 + ttl);
                return result;
            }
            catch
            {
                lock (Gate) if (Cache.TryGetValue(school, out var entry) && ReferenceEquals(entry, this)) Cache.Remove(school);
                throw;
            }
        }
    }
    internal static async Task<Lookup> ResolveAsync(string school, CancellationToken cancellation)
    {
        cancellation.ThrowIfCancellationRequested();
        if (HybridProfile435.NormalizeSchoolCode(school) != school ||
            !System.Text.RegularExpressions.Regex.IsMatch(school, @"\ASCH-[A-Z2-9]{6,24}\z"))
            throw new InvalidDataException("أدخل رمز المدرسة الصحيح.");
        Entry entry;
        lock (Gate)
        {
            foreach (var expired in Cache.Where(p => p.Value.Work.IsValueCreated && p.Value.Work.Value.IsCompleted &&
                Interlocked.Read(ref p.Value.Expires) <= Environment.TickCount64).Select(p => p.Key).ToArray()) Cache.Remove(expired);
            if (!Cache.TryGetValue(school, out entry!))
            {
                if (Cache.Count >= 32)
                {
                    var completed = Cache.FirstOrDefault(p => p.Value.Work.IsValueCreated && p.Value.Work.Value.IsCompleted);
                    if (completed.Key is not null) Cache.Remove(completed.Key);
                    else return new Lookup(null, "SCHOOL_DIRECTORY_UNAVAILABLE");
                }
                Cache[school] = entry = new Entry(school);
            }
        }
        // A caller cancellation does not cancel another caller's public lookup.
        // Every shared request still has its own short independent deadline.
        var result = await entry.Work.Value.WaitAsync(cancellation).ConfigureAwait(false);
        if (result.HasRoute)
        {
            try { _ = SchoolHostRoute492.VerifyAny(result.Attestation!, school); }
            catch
            {
                lock (Gate) if (Cache.TryGetValue(school, out var saved) && ReferenceEquals(saved, entry)) Cache.Remove(school);
                throw;
            }
        }
        return result;
    }

    private static async Task<Lookup> ResolveUncached(string school)
    {
        using var deadline = new CancellationTokenSource(TimeSpan.FromSeconds(8));
        var directory = ReadPublisher(school, deadline.Token);
        var local = ReadSignedDiscovery(school, deadline.Token);
        try
        {
            await Task.WhenAny(directory, local).ConfigureAwait(false);
            if (directory.IsCompleted)
            {
                var found = await directory.ConfigureAwait(false);
                if (found.HasRoute) return found;
                var nearby = await local.ConfigureAwait(false);
                return nearby.HasRoute ? nearby : found;
            }
            var discovered = await local.ConfigureAwait(false);
            // A completed malformed publisher response is never treated as absence.
            if (directory.IsCompleted)
            {
                var found = await directory.ConfigureAwait(false);
                return found.HasRoute ? found : discovered.HasRoute ? discovered : found;
            }
            return discovered.HasRoute ? discovered : await directory.ConfigureAwait(false);
        }
        finally
        {
            deadline.Cancel();
            await Observe(directory).ConfigureAwait(false);
            await Observe(local).ConfigureAwait(false);
        }
    }
    private static async Task Observe(Task task)
    {
        try { await task.ConfigureAwait(false); }
        catch (Exception error) { System.Diagnostics.Trace.WriteLine("Completed public school lookup: " + error.GetType().Name); }
    }
    private static async Task<Lookup> ReadSignedDiscovery(string school, CancellationToken cancellation)
    {
        try
        {
            var candidates = await SchoolFirstConnection459.DiscoverAttested449Async(school, cancellation).ConfigureAwait(false);
            var candidate = SchoolFirstConnection459.UniqueAttested449(candidates);
            return candidate is null ? new Lookup(null, "SCHOOL_ROUTE_NOT_FOUND") :
                new Lookup(HybridProfile435.Parse(candidate.Proof.ProfileJson), "SCHOOL_ROUTE_RESOLVED",
                    candidate.Candidate.Vpn ? "signed-vpn" : "signed-lan", candidate.Candidate.Attestation,
                    candidate.Candidate.Endpoint, candidate.Candidate.Vpn);
        }
        catch (OperationCanceledException) { return new Lookup(null, "SCHOOL_DIRECTORY_UNAVAILABLE"); }
    }
    private static async Task<Lookup> ReadPublisher(string school, CancellationToken cancellation)
    {
        if (ResolveEndpoint.Length == 0) return new Lookup(null, "SCHOOL_CONNECTION_REQUIRED");
        try
        {
            using var request = new HttpRequestMessage(HttpMethod.Post, ResolveEndpoint)
            { Content = new StringContent(JsonSerializer.Serialize(new { schoolId = school }), Encoding.UTF8, "application/json") };
            request.Headers.Accept.ParseAdd("application/json");
            using var response = await Client.SendAsync(request, HttpCompletionOption.ResponseHeadersRead, cancellation).ConfigureAwait(false);
            if ((int)response.StatusCode is >= 300 and < 400)
                throw InvalidResponse("دليل المدرسة أعاد تحويلًا غير مسموح؛ لم تُرسل كلمة المرور.");
            if (response.StatusCode != HttpStatusCode.OK && response.StatusCode != HttpStatusCode.NotFound)
                return new Lookup(null, "SCHOOL_DIRECTORY_UNAVAILABLE");
            if (response.Content.Headers.ContentLength > 16384)
                throw InvalidResponse("رد دليل المدرسة يتجاوز الحد المسموح.");
            await using var stream = await response.Content.ReadAsStreamAsync(cancellation).ConfigureAwait(false);
            using var memory = new MemoryStream(); var buffer = new byte[4096];
            for (;;)
            {
                var n = await stream.ReadAsync(buffer, cancellation).ConfigureAwait(false); if (n == 0) break;
                if (memory.Length + n > 16384) throw InvalidResponse("رد دليل المدرسة يتجاوز الحد المسموح.");
                memory.Write(buffer, 0, n);
            }
            var mediaType = response.Content.Headers.ContentType?.MediaType;
            if (response.StatusCode == HttpStatusCode.NotFound && mediaType != "application/json")
                return new Lookup(null, "SCHOOL_DIRECTORY_UNAVAILABLE");
            if (mediaType != "application/json") throw InvalidResponse("دليل المدرسة لم يُعد استجابة بيانات صالحة.");
            using var document = JsonDocument.Parse(memory.ToArray(), new JsonDocumentOptions { MaxDepth = 8 });
            var root = document.RootElement;
            if (response.StatusCode == HttpStatusCode.NotFound)
            {
                SchoolRouteAttestation449.Exact(root, "ok", "code", "message", "httpStatus");
                if (root.GetProperty("ok").ValueKind != JsonValueKind.False ||
                    root.GetProperty("code").GetString() != "SCHOOL_ROUTE_NOT_FOUND" ||
                    SchoolRouteAttestation449.Integer(root, "httpStatus") != 404 || root.GetProperty("message").ValueKind != JsonValueKind.String)
                    throw InvalidResponse("استجابة غياب المدرسة غير صالحة.");
                return new Lookup(null, "SCHOOL_ROUTE_NOT_FOUND");
            }
            SchoolRouteAttestation449.Exact(root, "ok", "protocol", "schoolId", "revision", "profile", "attestation");
            if (root.GetProperty("ok").ValueKind != JsonValueKind.True || SchoolRouteAttestation449.Integer(root, "protocol") != 1 ||
                SchoolRouteAttestation449.Text(root, "schoolId", 40) != school)
                throw InvalidResponse("استجابة دليل المدرسة لا تطابق الرمز المطلوب.");
            var revision = SchoolRouteAttestation449.Integer(root, "revision");
            var proofText = SchoolRouteAttestation449.Text(root, "attestation", SchoolRouteAttestation449.MaximumAttestationCharacters);
            var proof = SchoolRouteAttestation449.Verify(proofText, school);
            var profile = SchoolRouteAttestation449.ParseDirectoryProfile(root.GetProperty("profile"), school);
            if (proof.Revision != revision || proof.ProfileHash != profile.ProfileHash)
                throw InvalidResponse("ملف اتصال المدرسة لا يطابق إثبات الناشر الموقّع.");
            using var signedProfile = JsonDocument.Parse(proof.ProfileJson);
            if (SchoolRouteAttestation449.Text(signedProfile.RootElement, "mode", 32) == "hosted-primary489")
                return new Lookup(null, "SCHOOL_ROUTE_RESOLVED", "directory", proofText,
                    HostedEndpoint: SchoolRouteAttestation449.Text(signedProfile.RootElement, "endpoint", 1024));
            return new Lookup(HybridProfile435.Parse(proof.ProfileJson), "SCHOOL_ROUTE_RESOLVED", "directory", proofText);
        }
        catch (Exception error) when (error is HttpRequestException or OperationCanceledException || error is IOException && error is not InvalidDataException)
        { return new Lookup(null, "SCHOOL_DIRECTORY_UNAVAILABLE"); }
        catch (Exception error) when (error is JsonException or InvalidDataException or InvalidOperationException or KeyNotFoundException)
        {
            if (error is HybridConnectionProblem436) throw;
            throw InvalidResponse("تعذر التحقق من دليل اتصال المدرسة؛ لم تُرسل كلمة المرور.");
        }
    }
    private static HybridConnectionProblem436 InvalidResponse(string message) => new("SCHOOL_DIRECTORY_RESPONSE_INVALID", message);
}
