using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Net;
using System.Net.NetworkInformation;
using System.Net.Sockets;
using System.Security.Cryptography;
using System.Text.Json;
using System.Threading;
using System.Threading.Tasks;

namespace SchoolManagement.Mobile;

// Discovery contains public metadata only. Unsigned legacy replies are hints;
// automatic first login requires a fixed-root publisher proof or its approved
// host delegation, then the pinned primary TLS/school identity before credentials.
internal static class SchoolFirstConnection459
{
    internal const int Port = 47459;
    internal sealed record Candidate(HybridProfile435 Profile, Uri Endpoint, bool Vpn, string? Attestation = null);
    internal sealed record AttestedCandidate449(Candidate Candidate, SchoolRouteAttestation449.VerifiedRoute Proof);
    internal static bool VpnAddress(IPAddress ip)
    {
        var b = ip.GetAddressBytes(); return b.Length == 4 && b[0] == 100 && b[1] is >= 64 and <= 127;
    }
    internal static Candidate? Parse(byte[] packet, IPEndPoint sender, IPAddress local, IPAddress mask, string nonce, string school, IPAddress? vpn = null)
    {
        if (packet.Length > 16384 || sender.Port != Port) return null;
        var a = sender.Address.GetAddressBytes(); var b = local.GetAddressBytes(); var m = mask.GetAddressBytes();
        if (vpn != null ? !VpnAddress(vpn) || !sender.Address.Equals(vpn) :
            !HybridProfile435.PrivateV4(sender.Address.ToString()) || a.Length != 4 || b.Length != 4 || m.Length != 4 || !m.Any(x => x != 0) || Enumerable.Range(0, 4).Any(i => (a[i] & m[i]) != (b[i] & m[i]))) return null;
        try
        {
            using var doc = JsonDocument.Parse(packet); var d = doc.RootElement;
            var keys = new[] { "protocol", "nonce", "schoolId", "profile", "attestation" };
            if (d.ValueKind != JsonValueKind.Object || d.EnumerateObject().Count() is < 4 or > 5 ||
                d.EnumerateObject().Select(x => x.Name).Distinct().Count() != d.EnumerateObject().Count() || d.EnumerateObject().Any(x => !keys.Contains(x.Name))) return null;
            string? attestation = null;
            if (d.TryGetProperty("attestation", out var proof))
            {
                if (proof.ValueKind != JsonValueKind.String || (attestation = proof.GetString()) is null ||
                    attestation.Length is < 20 or > SchoolRouteAttestation449.MaximumAttestationCharacters) return null;
            }
            else if (packet.Length > 2000) return null;
            if (d.GetProperty("protocol").GetString() != "school-bootstrap459" || d.GetProperty("nonce").GetString() != nonce || d.GetProperty("schoolId").GetString() != school) return null;
            var body = d.GetProperty("profile");
            if (body.ValueKind != JsonValueKind.Object || body.EnumerateObject().Select(x => x.Name).Distinct().Count() != body.EnumerateObject().Count()) return null;
            foreach (var name in new[] { "schoolId", "authorityId", "localEndpoint", "cloudEndpoint", "certificateSha256", "mode" })
                if (!body.TryGetProperty(name, out var field) || field.ValueKind != JsonValueKind.String) return null;
            if (!body.TryGetProperty("version", out var v) || !v.TryGetInt32(out var version) || version != 1 ||
                body.TryGetProperty("privateEndpoint", out var alias) && alias.ValueKind is not (JsonValueKind.Null or JsonValueKind.String)) return null;
            var profile = HybridProfile435.Parse(body.GetRawText());
            if (profile.SchoolId != school || new Uri(profile.LocalEndpoint).Port < 1024) return null;
            if (attestation is null)
            {
                // Legacy unsigned hints retain their original restriction and never
                // enter the trusted first-login path below.
                if (profile.CloudEndpoint.Length != 0) return null;
            }
            else
            {
                // Presence is insufficient: authenticate the fixed publisher root (or
                // its host delegation), school, lifetime and complete exact profile.
                var verified = SchoolHostRoute492.VerifyAny(attestation, school);
                if (verified.ProfileHash != SchoolRouteAttestation449.ProfileHash(body.GetRawText())) return null;
                profile = HybridProfile435.Parse(verified.ProfileJson);
            }
            if (vpn != null && profile.PrivateEndpoint != $"https://{vpn}:{new Uri(profile.LocalEndpoint).Port}/api/sync") return null;
            return new Candidate(profile, new Uri($"https://{sender.Address}:{new Uri(profile.LocalEndpoint).Port}/api/sync"), vpn != null, attestation);
        }
        catch (Exception e) when (e is JsonException or InvalidDataException or InvalidOperationException or KeyNotFoundException or FormatException) { return null; }
    }
    internal static Candidate? Unique(IEnumerable<Candidate> hints)
    {
        var groups = hints.GroupBy(x => (x.Profile.SchoolId, x.Profile.AuthorityId, x.Profile.CertificateSha256, x.Profile.LocalEndpoint)).ToArray();
        if (groups.Length > 1) throw new InvalidDataException("اكتُشف أكثر من خادم مختلف لرمز المدرسة نفسه؛ راجع إعداد الخدمة لدى المدير. لم تُرسل كلمة المرور.");
        // Multiple interfaces for the same pinned primary are not multiple schools.
        return groups.FirstOrDefault()?.OrderBy(x => x.Vpn).FirstOrDefault();
    }
    internal static AttestedCandidate449? Attested449(Candidate candidate, string school)
    {
        if (candidate.Attestation is null) return null;
        try
        {
            var proof = SchoolHostRoute492.VerifyAny(candidate.Attestation, school);
            if (proof.ProfileHash != SchoolRouteAttestation449.ProfileHash(JsonSerializer.Serialize(candidate.Profile))) return null;
            return new AttestedCandidate449(candidate, proof);
        }
        catch (InvalidDataException) { return null; } // Untrusted broadcast material is never a trust anchor.
    }
    internal static AttestedCandidate449? UniqueAttested449(IEnumerable<AttestedCandidate449> hints)
    {
        var values = hints.ToArray();
        _ = Unique(values.Select(x => x.Candidate)); // Preserve school/authority/pin ambiguity protection.
        if (values.Length == 0) return null;
        var newest = values.Max(x => x.Proof.Revision);
        var selected = values.Where(x => x.Proof.Revision == newest).ToArray();
        if (selected.Select(x => x.Proof.ProfileHash).Distinct(StringComparer.Ordinal).Count() != 1)
            throw new InvalidDataException("وصل إثباتان مختلفان لاتصال المدرسة بالمراجعة نفسها؛ لم تُرسل كلمة المرور.");
        return selected.OrderBy(x => x.Candidate.Vpn).First();
    }
    internal static async Task<IReadOnlyList<AttestedCandidate449>> DiscoverAttested449Async(string school, CancellationToken ct)
    {
        var hints = await DiscoverAsync(school, ct).ConfigureAwait(false);
        return hints.Select(x => Attested449(x, school)).Where(x => x is not null).Cast<AttestedCandidate449>().ToArray();
    }
    internal static async Task<IReadOnlyList<Candidate>> DiscoverAsync(string school, CancellationToken ct)
    {
        if (!System.Text.RegularExpressions.Regex.IsMatch(school, "^SCH-[A-Z2-9]{6,24}$")) throw new InvalidDataException("رمز مدرسة غير صالح.");
        var nonce = Convert.ToHexString(RandomNumberGenerator.GetBytes(16)).ToLowerInvariant();
        var query = JsonSerializer.SerializeToUtf8Bytes(new { protocol = "school-bootstrap459", nonce, schoolId = school });
        using var deadline = CancellationTokenSource.CreateLinkedTokenSource(ct); deadline.CancelAfter(3200);
        var tasks = new List<Task<List<Candidate>>>();
        try
        {
            var addresses = NetworkInterface.GetAllNetworkInterfaces().Where(n => n.OperationalStatus == OperationalStatus.Up)
                .SelectMany(n => n.GetIPProperties().UnicastAddresses).Where(x => x.Address.AddressFamily == AddressFamily.InterNetwork && HybridProfile435.PrivateV4(x.Address.ToString()) && x.IPv4Mask != null)
                .GroupBy(x => x.Address).Select(x => x.First()).Take(8).ToArray();
            foreach (var unicast in addresses) tasks.Add(Query(unicast.Address, unicast.IPv4Mask!, null));
        }
        catch (NetworkInformationException e) { System.Diagnostics.Trace.WriteLine("School first discovery interfaces: " + e.GetType().Name); }
        tasks.Add(VpnQuery());
        var answers = await Task.WhenAll(tasks).ConfigureAwait(false); ct.ThrowIfCancellationRequested();
        return answers.SelectMany(x => x).ToArray();

        async Task<List<Candidate>> VpnQuery()
        {
            try
            {
                // The school's VPN administrator names its PC after the school code.
                // System DNS/MagicDNS resolves it only inside that school's VPN.
                var ips = await Dns.GetHostAddressesAsync(school.ToLowerInvariant(), deadline.Token).ConfigureAwait(false);
                var results = await Task.WhenAll(ips.Where(VpnAddress).Distinct().Take(2).Select(ip => Query(IPAddress.Any, IPAddress.Any, ip))).ConfigureAwait(false);
                return results.SelectMany(x => x).ToList();
            }
            catch (Exception e) when (!ct.IsCancellationRequested && e is SocketException or OperationCanceledException) { return new(); }
        }
        async Task<List<Candidate>> Query(IPAddress local, IPAddress mask, IPAddress? vpn)
        {
            var found = new List<Candidate>();
            using var socket = new Socket(AddressFamily.InterNetwork, SocketType.Dgram, ProtocolType.Udp) { EnableBroadcast = vpn == null };
            try
            {
                socket.Bind(new IPEndPoint(local, 0));
#if ANDROID
                if (vpn == null) SchoolLanSocket435.BindWifi(socket, local);
#endif
                var a = local.GetAddressBytes(); var m = mask.GetAddressBytes();
                if (vpn == null && !m.Any(x => x != 0)) return found;
                var target = vpn ?? new IPAddress(Enumerable.Range(0, 4).Select(i => (byte)(a[i] | ~m[i])).ToArray());
                await socket.SendToAsync(query, SocketFlags.None, new IPEndPoint(target, Port), deadline.Token).ConfigureAwait(false);
                // Retry discovery once; this is a public GET-like hint, never a write.
                using var retry = CancellationTokenSource.CreateLinkedTokenSource(deadline.Token);
                var resend = Resend();
                try
                {
                    var buffer = new byte[16385];
                    for (var i = 0; i < 32; i++)
                    {
                        var r = await socket.ReceiveFromAsync(buffer, SocketFlags.None, new IPEndPoint(IPAddress.Any, 0), deadline.Token).ConfigureAwait(false);
                        if (r.RemoteEndPoint is IPEndPoint peer && Parse(buffer.AsSpan(0, r.ReceivedBytes).ToArray(), peer, local, mask, nonce, school, vpn) is { } hint) found.Add(hint);
                    }
                }
                finally { retry.Cancel(); await resend.ConfigureAwait(false); }
                async Task Resend()
                {
                    try { await Task.Delay(800, retry.Token).ConfigureAwait(false); await socket.SendToAsync(query, SocketFlags.None, new IPEndPoint(target, Port), retry.Token).ConfigureAwait(false); }
                    catch (OperationCanceledException) when (retry.IsCancellationRequested) { }
                    catch (SocketException e) { System.Diagnostics.Trace.WriteLine("School discovery retry: " + e.GetType().Name); }
                }
            }
            catch (OperationCanceledException) when (!ct.IsCancellationRequested) { /* Bounded public discovery. */ }
            catch (Exception e) when (!ct.IsCancellationRequested && e is SocketException or IOException) { System.Diagnostics.Trace.WriteLine("School first discovery: " + e.GetType().Name); }
            return found;
        }
    }
}
