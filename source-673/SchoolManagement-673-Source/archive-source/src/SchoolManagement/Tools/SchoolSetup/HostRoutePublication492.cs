using System.Text;
using System.Text.Json;
using SchoolManagement.Mobile;

namespace SchoolSetup;

// A small public publication beside the running primary, independent of hosting.
// It does not reserve school codes, read business rows, mutate sync or change keys.
internal static class HostRoutePublication492
{
    internal const string FileName = "school-route492.public.json";
    private static readonly UTF8Encoding Utf8 = new(false, true);

    internal static async Task RunAsync(string root, string school, Action<string> log, CancellationToken cancellation)
    {
        string lastFailure = "";
        while (!cancellation.IsCancellationRequested)
        {
            try
            {
                var changed = await PublishAsync(root, school, cancellation);
                if (changed) log("School signed LAN/VPN discovery proof is ready (public metadata only).");
                lastFailure = "";
            }
            catch (OperationCanceledException) when (cancellation.IsCancellationRequested) { break; }
            catch (Exception error)
            {
                var type = error.GetType().Name;
                if (type != lastFailure) log("School signed discovery publication pending: " + type);
                lastFailure = type;
            }
            try { await Task.Delay(TimeSpan.FromSeconds(30), cancellation); }
            catch (OperationCanceledException) when (cancellation.IsCancellationRequested) { break; }
        }
    }

    internal static async Task<bool> PublishAsync(string root, string school, CancellationToken cancellation)
    {
        cancellation.ThrowIfCancellationRequested();
        root = Path.GetFullPath(root);
        if (!SchoolDeviceGrant476.ValidSchool(school)) throw new InvalidDataException("رمز المدرسة غير صالح للنشر.");
        SchoolInstallationProof476.AssertRuntimeSchool(root, school);
        var owner = SchoolInstallationProof476.HostRouteOwnerFingerprint492(root, school);
        var bridge = Path.Combine(root, "artifacts", "LocalHost435", school, "bridge");
        if (File.Exists(Path.Combine(bridge, "public-route469.lock"))) return false;
        var source = Path.Combine(bridge, "school-connection.public.json");
        var profile = ReadProfile(source, school);
        var hash = SchoolRouteAttestation449.ProfileHash(profile);
        var target = Path.Combine(bridge, FileName);
        var publicTarget = Path.Combine(root, "Public", FileName);
        var now = DateTimeOffset.UtcNow;
        var previousBytes = File.Exists(target) ? Read(target, 16384) : null;
        SchoolHostRoute492.Details? previous = previousBytes is not null ? ReadReceipt(previousBytes, school, now) : null;
        if (previous is not null && previous.OwnerFingerprint != owner)
            throw new InvalidDataException("إثبات الاتصال السابق يخص مفتاح خادم مختلف؛ يلزم نقل موثق.");
        if (!NeedsRefresh(previous, hash, owner, now))
        {
            if (File.Exists(Path.Combine(bridge, "public-route469.lock")) || ReadProfile(source, school) != profile)
                throw new IOException("تغير مسار المدرسة أثناء استكمال نسخة الإثبات العامة.");
            // Repair a previously interrupted second write on the next loop,
            // without changing the school, signing key, revision or expiry.
            return EnsurePublicCopy(publicTarget, previousBytes!);
        }

        // Publishing a live proof requires the pinned local identity AND the
        // existing account_route check. A listening port alone is not readiness.
        var ready = await Provisioning449.CheckLocalReady488(root, school, cancellation);
        if (!ready.Registered || !ready.AccountLoginReady) return false;
        if (File.Exists(Path.Combine(bridge, "public-route469.lock")) || ReadProfile(source, school) != profile)
            throw new IOException("تغير مسار المدرسة أثناء تجهيز إثبات الاتصال.");
        var revision = NextRevision(previous?.Route.Revision ?? 0, now);
        var proof = SchoolInstallationProof476.CreateHostRoute492(root, school, profile, revision);
        var verified = SchoolHostRoute492.VerifyDetails(proof, school);
        if (verified.OwnerFingerprint != owner || verified.Route.ProfileHash != hash)
            throw new InvalidDataException("إثبات اتصال المدرسة لا يطابق الخادم الحالي.");
        cancellation.ThrowIfCancellationRequested();
        if (File.Exists(Path.Combine(bridge, "public-route469.lock")) || ReadProfile(source, school) != profile ||
            SchoolInstallationProof476.HostRouteOwnerFingerprint492(root, school) != owner)
            throw new IOException("تغير اتصال أو مالك الخادم قبل نشر الإثبات.");
        var bytes = ReceiptBytes(school, proof, verified);
        // The responder checks this receipt against the current public profile on
        // every refresh. A concurrent route change cannot advertise the old proof.
        AtomicWrite(target, bytes);
        AtomicWrite(Path.Combine(root, "Public", FileName), bytes);
        return true;
    }

    internal static bool NeedsRefresh(SchoolHostRoute492.Details? previous, string hash, string owner, DateTimeOffset now) =>
        previous is null || previous.OwnerFingerprint != owner || previous.Route.ProfileHash != hash ||
        previous.Route.ExpiresAtUnix - now.ToUnixTimeSeconds() <= SchoolHostRoute492.RefreshBeforeExpirySeconds;

    internal static long NextRevision(long previous, DateTimeOffset now)
    {
        var next = Math.Max(checked(previous + 1), now.ToUnixTimeMilliseconds());
        if (previous < 0 || next is < 1 or > 9007199254740991L)
            throw new InvalidDataException("مراجعة اتصال المدرسة تجاوزت الحد المسموح.");
        return next;
    }

    internal static byte[] ReceiptBytes(string school, string proof, SchoolHostRoute492.Details verified) =>
        JsonSerializer.SerializeToUtf8Bytes(new { protocol = 1, schoolId = school, revision = verified.Route.Revision,
            profileHash = verified.Route.ProfileHash, attestation = proof });

    internal static bool EnsurePublicCopy(string path, byte[] verifiedReceipt)
    {
        if (verifiedReceipt.Length is < 2 or > 16384) throw new InvalidDataException("حجم إيصال الاتصال غير صالح.");
        RejectLinks(path);
        if (File.Exists(path) && new FileInfo(path).Length == verifiedReceipt.Length &&
            Read(path, 16384).AsSpan().SequenceEqual(verifiedReceipt)) return false;
        AtomicWrite(path, verifiedReceipt);
        return true;
    }

    private static SchoolHostRoute492.Details ReadReceipt(byte[] bytes, string school, DateTimeOffset now)
    {
        using var document = JsonDocument.Parse(bytes, new JsonDocumentOptions { MaxDepth = 4 });
        var value = document.RootElement;
        SchoolRouteAttestation449.Exact(value, "protocol", "schoolId", "revision", "profileHash", "attestation");
        var proof = SchoolRouteAttestation449.Text(value, "attestation", SchoolRouteAttestation449.MaximumAttestationCharacters);
        var verified = SchoolHostRoute492.VerifyHistorical(proof, school, now);
        if (SchoolRouteAttestation449.Integer(value, "protocol") != 1 ||
            SchoolRouteAttestation449.Text(value, "schoolId", 40) != school ||
            SchoolRouteAttestation449.Integer(value, "revision") != verified.Route.Revision ||
            SchoolRouteAttestation449.Text(value, "profileHash", 64) != verified.Route.ProfileHash)
            throw new InvalidDataException("إيصال إثبات اتصال المدرسة لا يطابق توقيعه.");
        return verified;
    }
    private static string ReadProfile(string path, string school)
    {
        var text = Utf8.GetString(Read(path, 6000));
        if (text.Length > 0 && text[0] == '\ufeff') text = text[1..];
        var canonical = SchoolRouteAttestation449.CanonicalProfileJson(text);
        using var document = JsonDocument.Parse(canonical);
        if (SchoolRouteAttestation449.Text(document.RootElement, "schoolId", 40) != school)
            throw new InvalidDataException("ملف الاتصال يخص مدرسة أخرى.");
        return canonical;
    }
    private static byte[] Read(string path, int maximum)
    {
        RejectLinks(path);
        using var stream = new FileStream(path, FileMode.Open, FileAccess.Read, FileShare.Read);
        if (stream.Length is < 2 || stream.Length > maximum) throw new InvalidDataException("حجم ملف الاتصال غير صالح.");
        var bytes = new byte[(int)stream.Length]; stream.ReadExactly(bytes);
        if (stream.ReadByte() != -1) throw new IOException("تغير ملف الاتصال أثناء قراءته.");
        return bytes;
    }
    private static void AtomicWrite(string path, byte[] bytes)
    {
        RejectLinks(path);
        var parent = Path.GetDirectoryName(path)!;
        if (!Directory.Exists(parent)) throw new IOException("مجلد اتصال المدرسة غير مكتمل.");
        var temporary = path + ".tmp-" + Guid.NewGuid().ToString("N");
        try
        {
            using (var file = new FileStream(temporary, FileMode.CreateNew, FileAccess.Write, FileShare.None))
            { file.Write(bytes); file.Flush(true); }
            File.Move(temporary, path, true);
        }
        finally { if (File.Exists(temporary)) File.Delete(temporary); }
    }
    private static void RejectLinks(string path)
    {
        for (var current = Path.GetFullPath(path); !string.IsNullOrEmpty(current); current = Path.GetDirectoryName(current))
            if ((File.Exists(current) || Directory.Exists(current)) &&
                (File.GetAttributes(current) & FileAttributes.ReparsePoint) != 0)
                throw new IOException("مسار نشر اتصال المدرسة لا يقبل الروابط.");
    }
}
