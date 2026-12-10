using System;
using System.Collections.Concurrent;
using System.IO;
using System.Net.Http;
using System.Text.Json;
using System.Threading;
using System.Threading.Tasks;

namespace SchoolManagement.Mobile;

// Discover public route updates before the first business POST. The saved school,
// primary authority, logical Outbox URL and TLS pin remain exact trust anchors.
// Opening an authenticated offline workspace never invokes this preflight.
internal static class SchoolRouteRefresh450
{
    private sealed record Published(HybridProfile435 Source, HybridProfile435 Profile,
        string Attestation, SchoolRouteAttestation449.VerifiedRoute Proof);
    private sealed class Entry
    {
        internal readonly SemaphoreSlim Gate = new(1, 1);
        internal Published? Current;
        internal long RetryAfter;
    }
    private static readonly ConcurrentDictionary<string, Entry> Cache = new();

    private static Entry For(HybridProfile435 profile)
    {
        // Saving an added VPN route must not discard the highest accepted revision.
        var key = JsonSerializer.Serialize(new { profile.Version, profile.Mode, profile.SchoolId,
            profile.AuthorityId, profile.LocalEndpoint, profile.CertificateSha256 });
        if (!Cache.ContainsKey(key) && Cache.Count >= 32)
            throw new InvalidOperationException("أعد فتح التطبيق لتجديد مسارات المدارس المحفوظة.");
        return Cache.GetOrAdd(key, _ => new Entry());
    }

    internal static HybridProfile435 ValidateCandidate(HybridProfile435 original,
        SchoolDirectory449.Lookup lookup, long minimumRevision, string previousHash,
        out SchoolRouteAttestation449.VerifiedRoute proof)
    {
        original.Validate();
        if (lookup.Profile is null || string.IsNullOrEmpty(lookup.Attestation))
            throw new InvalidDataException("لم يوجد إثبات موقّع لمسار المدرسة الجديد.");
        proof = SchoolHostRoute492.VerifyAny(lookup.Attestation, original.SchoolId);
        var candidate = HybridProfile435.Parse(proof.ProfileJson);
        if (SchoolRouteAttestation449.ProfileHash(JsonSerializer.Serialize(lookup.Profile)) != proof.ProfileHash ||
            candidate.SchoolId != original.SchoolId || candidate.AuthorityId != original.AuthorityId ||
            candidate.LocalEndpoint != original.LocalEndpoint || candidate.CertificateSha256 != original.CertificateSha256 ||
            candidate.Version != original.Version || candidate.Mode != original.Mode)
            throw new InvalidDataException("مسار المدرسة المنشور لا يطابق المدرسة والشهادة المحفوظتين؛ لم تتغير وجهة العمليات.");
        if (proof.Revision < minimumRevision || proof.Revision == minimumRevision &&
            previousHash.Length > 0 && proof.ProfileHash != previousHash)
            throw new InvalidDataException("إثبات مسار المدرسة أقدم من آخر مسار تم التحقق منه.");
        return candidate;
    }

    private static SchoolRouteAttestation449.VerifiedRoute FreshProof(string attestation, HybridProfile435 profile)
    {
        var proof = SchoolHostRoute492.VerifyAny(attestation, profile.SchoolId);
        if (proof.ProfileHash != SchoolRouteAttestation449.ProfileHash(JsonSerializer.Serialize(profile)))
            throw new InvalidDataException("إثبات الاتصال لا يطابق المسار الذي تم فحصه.");
        return proof;
    }

    internal static void AssertFreshForSave(HybridProfile435 original, HybridProfile435 candidate)
    {
        var published = Volatile.Read(ref For(original).Current);
        if (published is null || published.Profile != candidate)
            throw new InvalidDataException("تغيّر مسار المدرسة أثناء التحقق؛ أعد الفحص قبل حفظه.");
        _ = FreshProof(published.Attestation, candidate);
    }

    internal static async Task<HybridProfile435> PrepareAsync(HybridProfile435 original, CancellationToken cancellation)
    {
        original.Validate();
        cancellation.ThrowIfCancellationRequested();
        var entry = For(original);
        await entry.Gate.WaitAsync(cancellation).ConfigureAwait(false);
        try
        {
            var current = Volatile.Read(ref entry.Current);
            var usePublished = current is not null && current.Proof.ExpiresAtUnix > DateTimeOffset.UtcNow.ToUnixTimeSeconds() &&
                (original == current.Source || original == current.Profile);
            // A newly and explicitly trusted profile is tried on its own; it is
            // never silently replaced by an older cached route of the same school.
            var candidate = usePublished ? current!.Profile : original;
            try
            {
                await HybridHttpTransport435.VerifyAsync(candidate, cancellation).ConfigureAwait(false);
                if (usePublished) _ = FreshProof(current!.Attestation, candidate);
                return candidate;
            }
            catch (Exception routeError) when (HybridHttpTransport435.MayRefreshPublishedRoute450(routeError, cancellation))
            {
                // No business request has been sent. Existing working LAN/VPN
                // routes do not depend on publisher availability.
                if (Interlocked.Read(ref entry.RetryAfter) > Environment.TickCount64) throw;
                Interlocked.Exchange(ref entry.RetryAfter, Environment.TickCount64 + 30000);
                var lookup = await SchoolDirectory449.ResolveAsync(original.SchoolId, cancellation).ConfigureAwait(false);
                if (lookup.Profile is null) throw;
                var refreshed = ValidateCandidate(original, lookup, current?.Proof.Revision ?? 0,
                    current?.Proof.ProfileHash ?? "", out _);
                if (refreshed == candidate) throw;
                // Require the primary's exact advertised VPN route. No first-pairing
                // exception or unverified alias is introduced by background sync.
                await HybridHttpTransport435.VerifyAsync(refreshed, cancellation).ConfigureAwait(false);
                cancellation.ThrowIfCancellationRequested();
                var proof = FreshProof(lookup.Attestation!, refreshed);
                Volatile.Write(ref entry.Current, new Published(original, refreshed, lookup.Attestation!, proof));
                Interlocked.Exchange(ref entry.RetryAfter, 0);
                return refreshed;
            }
        }
        finally { entry.Gate.Release(); }
    }

    internal static async Task<HttpResponseMessage> SendAsync(HybridProfile435 original,
        HttpContent content, CancellationToken cancellation)
    {
        var profile = await PrepareAsync(original, cancellation).ConfigureAwait(false);
        // Never catch/replay a business POST here. The original idempotent Outbox
        // remains responsible for lost ACKs and retries.
        return await HybridHttpTransport435.SendAsync(profile, content, cancellation).ConfigureAwait(false);
    }
}
