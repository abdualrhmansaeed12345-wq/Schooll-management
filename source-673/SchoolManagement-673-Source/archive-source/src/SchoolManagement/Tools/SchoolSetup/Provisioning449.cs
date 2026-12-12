using System.Net;
using System.Net.Http;
using System.Runtime.InteropServices;
using System.Security.AccessControl;
using System.Security.Cryptography;
using System.Security.Cryptography.X509Certificates;
using System.Security.Principal;
using System.Text;
using System.Text.Json;
using SchoolManagement.Mobile;

namespace SchoolSetup;

// A customer's ownership key is generated once on its installation. No publisher secret is shipped.
internal static class Provisioning449
{
    // Public lookup/publication only. New school identity is still created locally.
    internal static readonly string DirectoryBase = "https://schools.alhumairischoolmanagement.com/api/school-directory/v1/";
    internal const string StateFolder = "Provisioning449";
    private static readonly UTF8Encoding Utf8 = new(false, true);
    private static readonly byte[] SignatureDomain = Utf8.GetBytes("SchoolDirectory449\n");
    internal sealed record Reservation(string SchoolId, long Revision, string OwnerKeyFingerprint);
    internal sealed record LocalReadiness(bool Registered, bool AccountLoginReady);
    internal sealed class DirectoryFailure(string code) : IOException(FailureMessage(code))
    {
        internal string Code { get; } = code;
        private static string FailureMessage(string code) => code switch {
            "SCHOOL_ROUTE_NOT_FOUND" => "لم يُنشر رمز المدرسة في دليل الدخول بعد. تبقى المدرسة وبياناتها محفوظة.",
            "SCHOOL_ROUTE_REVISION_CONFLICT" or "SCHOOL_ROUTE_MIGRATION_REQUIRED" => "تغيّرت هوية أو مراجعة ربط المدرسة؛ يلزم فحصها دون إنشاء رمز بديل.",
            "INVALID_OWNER_PROOF" => "لم يُقبل إثبات ملكية هذا التثبيت؛ احتُفظ بالمفتاح والطلب لإصلاح الربط.",
            "RATE_LIMITED" => "وصلت الخدمة إلى حد المحاولات؛ أعد المحاولة لاحقًا بنفس المدرسة.",
            _ => "تعذر إكمال خدمة دليل المدارس الآن. أعد المحاولة؛ سيُستخدم الرمز والطلب المحفوظان نفسيهما."
        };
    }
    internal static string StatePath(string root) => Path.Combine(Path.GetFullPath(root), StateFolder);
    private static string State(string root, string name) => Path.Combine(StatePath(root), name);
    private static string Public(string root, string name) => Path.Combine(Path.GetFullPath(root), "Public", name);
    internal static bool HasState(string root) => Directory.Exists(StatePath(root));
    // Verify the original machine-private owner before starting any host process.
    // A copied public seed is never enough, and a lost key is never regenerated.
    internal static void AssertRuntimeOwnership(string root, string school)
    {
        if (!SetupInput.ValidSchool(school)) throw new IOException("رمز المدرسة غير صالح لفحص ملكية التثبيت.");
        if (!SchoolInstallationProof476.HasManagedMarkers(root) && !HasExistingWorkspace(root)) return;
        SchoolInstallationProof476.AssertRuntimeSchool(root, school);
    }
    internal static string PublicSchool(string root)
    {
        var path = Public(root, "school-provisioning449.public.json");
        if (!File.Exists(path)) return "";
        var value = Parse(Read(path));
        var id = Text(value, "schoolId");
        if (!SetupInput.ValidSchool(id)) throw new IOException("وصف المدرسة المحفوظ غير صالح.");
        return id;
    }
    internal static bool HasExistingWorkspace(string root)
    {
        if (File.Exists(Path.Combine(root, "artifacts", "LocalHost435", "selected-school.json"))) return true;
        var hosts = Path.Combine(root, "artifacts", "LocalHost435");
        if (Directory.Exists(hosts) && Directory.EnumerateDirectories(hosts).Any(p => Path.GetFileName(p).StartsWith("SCH-", StringComparison.Ordinal))) return true;
        var data = Path.Combine(root, "Client", "SchoolData");
        if (!Directory.Exists(data)) return false;
        return Directory.EnumerateFiles(data).Any(p => Path.GetExtension(p).ToLowerInvariant() is ".json" or ".db3" or ".db" or ".sqlite" || Path.GetFileName(p) == "school-official-workspace.lock");
    }
    private static void EnsureOwner488(string root)
    {
        var area = StatePath(root);
        if (!Directory.Exists(area))
        {
            if (HasExistingWorkspace(root)) throw new IOException("توجد مدرسة أو بيانات محلية في هذا التثبيت. استخدم وضع المدرسة القائمة؛ لم يتغير رمزها.");
            SecureDirectory(area);
            using var owner = RSA.Create(3072);
            var clear = owner.ExportPkcs8PrivateKey();
            try { AtomicBytes(State(root, "owner.dpapi"), MachineProtection449.Protect(clear), false); }
            finally { CryptographicOperations.ZeroMemory(clear); }
        }
    }
    // Persist the signed intent before its receipt. Restart after either write resumes the SAME identity.
    private static string RequestedCode768(string value)
    {
        if (SetupInput.Validate(value, false) is { } error) throw new IOException(error);
        return SetupInput.Normalize(value);
    }

    private static void MatchCode768(string requested, string current)
    {
        if (requested.Length != 0 && requested != current)
            throw new IOException("بدأ اعتماد رمز مختلف لهذا التثبيت. استخدم رمز المدرسة المحفوظ دون تغيير هويتها.");
    }

    internal static Reservation EnsureLocalIdentity488(string root, string requestedSchool = "")
    {
        var requested = RequestedCode768(requestedSchool);
        EnsureOwner488(root);
        using var lease = Lease(root);
        using var key = LoadKey(root);
        var fingerprint = Fingerprint(key.ExportSubjectPublicKeyInfo());
        var intentPath = State(root, "local-identity488.json");
        JsonElement? intent = File.Exists(intentPath) ? ValidateLocalIdentity488(Read(intentPath), key, fingerprint) : null;
        if (File.Exists(State(root, "reservation.json")))
        {
            var saved = ValidateReservation(Parse(Read(State(root, "reservation.json"))), fingerprint);
            if (intent is { } original && Text(original, "schoolId") != saved.SchoolId)
                throw new IOException("هوية المدرسة المحفوظة لا تطابق أصل التهيئة؛ لم يُنشأ رمز بديل.");
            AssertSelected(root, saved.SchoolId);
            MatchCode768(requested, saved.SchoolId);
            return saved; // Includes old centrally reserved schools; never rotate them.
        }
        if (File.Exists(State(root, "reserve-request.json")))
            throw new IOException("يوجد طلب حجز سابق غير محسوم. استعد إيصال المدرسة الأصلية أو استكمل الطلب لدى خدمته السابقة؛ لم يُنشأ رمز جديد.");
        if (intent is null)
        {
            if (Directory.Exists(Path.Combine(root, "HostAuthorization476")) || HasExistingWorkspace(root))
                throw new IOException("بدأت تهيئة مدرسة في هذا المسار. يلزم استخدام هويتها الحالية.");
            // Leave blank for 120 random bits. A chosen ID is never proof of ownership.
            const string alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
            var school = requested.Length != 0 ? requested : "SCH-" + new string(RandomNumberGenerator.GetBytes(24).Select(b => alphabet[b & 31]).ToArray());
            AssertSelected(root, school);
            var payload = JsonSerializer.SerializeToUtf8Bytes(new { protocol = 1, purpose = "local-identity488", requestId = Guid.NewGuid().ToString("D"), schoolId = school, ownerKeyFingerprint = fingerprint });
            AtomicBytes(intentPath, Envelope(payload, key), false);
            intent = ValidateLocalIdentity488(Read(intentPath), key, fingerprint);
        }
        var id = Text(intent.Value, "schoolId"); MatchCode768(requested, id); AssertSelected(root, id);
        var receipt = JsonSerializer.SerializeToUtf8Bytes(new { ok = true, protocol = 1, schoolId = id, revision = 0, state = "Reserved", ownerKeyFingerprint = fingerprint });
        AtomicBytes(State(root, "reservation.json"), receipt, false);
        var result = ValidateReservation(Parse(Read(State(root, "reservation.json"))), fingerprint);
        if (result.SchoolId != id) throw new IOException("لم يتأكد حفظ هوية المدرسة المحلية.");
        return result;
    }
    internal static string PrepareLocalOnly744(string root, bool newSchool, string enteredSchool)
    {
        enteredSchool = RequestedCode768(enteredSchool);
        if (!newSchool && enteredSchool.Length == 0) throw new IOException("أدخل رمز المدرسة القائمة من نسختها الأصلية.");
        if (SchoolInstallationProof476.HasNetworkProfile744(root))
        {
            var installed = SchoolInstallationProof476.ReadSchoolIdentity476(root);
            if (enteredSchool.Length != 0 && installed != enteredSchool) throw new IOException("رمز المدرسة المدخل يختلف عن هوية التثبيت القائم.");
            return installed; // Keep the established LAN profile and its service unchanged.
        }
        if (!newSchool && !SetupInput.ValidSchool(enteredSchool)) throw new IOException("أدخل رمز المدرسة القائمة من نسختها الأصلية.");
        var modeFile = Public(root, SchoolInstallationProof476.LocalModeFile744);
        if (File.Exists(modeFile))
        {
            var previous = SchoolInstallationProof476.LocalOnlySchool744(root);
            if (enteredSchool.Length != 0 && previous != enteredSchool) throw new IOException("وضع التشغيل المحلي مرتبط بمدرسة أخرى.");
            return previous;
        }
        var hasHost = Directory.Exists(Path.Combine(root, "HostAuthorization476"));
        var school = newSchool ? (hasHost ? SchoolInstallationProof476.ReadSchoolIdentity476(root) : EnsureLocalIdentity488(root, enteredSchool).SchoolId) : enteredSchool;
        MatchCode768(enteredSchool, school);
        // For an existing installation the pending descriptor records explicit
        // school intent only. An authentic administration permit is still needed.
        var known = hasHost || File.Exists(State(root, "reservation.json"));
        if (known && SchoolInstallationProof476.ReadSchoolIdentity476(root) != school)
            throw new IOException("رمز المدرسة لا يطابق هوية التثبيت القائم.");
        if (!known) _ = SchoolInstallationProof476.CreateHostRequest476(root, school);
        var bytes = JsonSerializer.SerializeToUtf8Bytes(new { version = 1, mode = "local-only", schoolId = school });
        try { AtomicBytes(modeFile, bytes, false); }
        catch (IOException) when (File.Exists(modeFile)) { /* A concurrent preparation must select the same school. */ }
        if (SchoolInstallationProof476.LocalOnlySchool744(root) != school) throw new IOException("تغيرت وجهة التهيئة. راجع المدرسة ووضع الشبكة.");
        return school;
    }

    private static JsonElement ValidateLocalIdentity488(byte[] bytes, RSA key, string fingerprint)
    {
        var envelope = Parse(bytes); Members(envelope, "payload", "signature");
        var payload = Unbase64(Text(envelope, "payload")); var signature = Unbase64(Text(envelope, "signature"));
        if (payload.Length > 4096 || signature.Length != 384) throw new IOException("أصل هوية المدرسة غير صالح.");
        var signed = new byte[SignatureDomain.Length + payload.Length]; SignatureDomain.CopyTo(signed, 0); payload.CopyTo(signed, SignatureDomain.Length);
        if (!key.VerifyData(signed, signature, HashAlgorithmName.SHA256, RSASignaturePadding.Pss)) throw new IOException("تعذر التحقق من أصل هوية المدرسة؛ لم تُستبدل.");
        var value = Parse(payload); Members(value, "protocol", "purpose", "requestId", "schoolId", "ownerKeyFingerprint");
        if (Number(value, "protocol") != 1 || Text(value, "purpose") != "local-identity488" ||
            !Guid.TryParseExact(Text(value, "requestId"), "D", out var requestId) || requestId.ToString("D") != Text(value, "requestId") ||
            !SetupInput.ValidSchool(Text(value, "schoolId")) || Text(value, "ownerKeyFingerprint") != fingerprint)
            throw new IOException("أصل هوية المدرسة لا يطابق ملكية التثبيت.");
        return value;
    }
    internal static async Task<Reservation> ReserveAsync(string root, CancellationToken cancellation = default, HttpClient? testTransport = null)
    {
        cancellation.ThrowIfCancellationRequested();
        if (testTransport is null) return EnsureLocalIdentity488(root);
        EnsureOwner488(root);
        // A missing/lost key is never silently replaced, including after restoration.
        using var lease = Lease(root);
        using var key = LoadKey(root);
        var fingerprint = Fingerprint(key.ExportSubjectPublicKeyInfo());
        if (File.Exists(State(root, "reservation.json")))
        {
            var saved = ValidateReservation(Parse(Read(State(root, "reservation.json"))), fingerprint);
            AssertSelected(root, saved.SchoolId);
            return saved;
        }
        var requestPath = State(root, "reserve-request.json");
        if (!File.Exists(requestPath))
        {
            var payload = JsonSerializer.SerializeToUtf8Bytes(new { protocol = 1, purpose = "reserve", requestId = Guid.NewGuid().ToString("D"), ownerPublicKey = Base64(key.ExportSubjectPublicKeyInfo()) });
            AtomicBytes(requestPath, Envelope(payload, key), false);
        }
        var request = Read(requestPath);
        ValidateOwnedEnvelope(request, key, "reserve", null);
        var response = await SendAsync("reserve", request, cancellation, testTransport);
        var reservation = ValidateReservation(response, fingerprint);
        AssertSelected(root, reservation.SchoolId);
        AtomicBytes(State(root, "reservation.json"), JsonSerializer.SerializeToUtf8Bytes(response), false);
        return reservation;
    }
    internal static Reservation ReadReservation(string root)
    {
        using var key = LoadKey(root);
        var result = ValidateReservation(Parse(Read(State(root, "reservation.json"))), Fingerprint(key.ExportSubjectPublicKeyInfo()));
        if (File.Exists(State(root, "local-identity488.json")))
        {
            var intent = ValidateLocalIdentity488(Read(State(root, "local-identity488.json")), key, result.OwnerKeyFingerprint);
            if (Text(intent, "schoolId") != result.SchoolId) throw new IOException("إيصال المدرسة لا يطابق أصل هويتها المحلية.");
        }
        AssertSelected(root, result.SchoolId);
        return result;
    }
    internal static void WriteSeedAfterPrepare(string root, string school)
    {
        using var lease = Lease(root);
        var reservation = ReadReservation(root);
        if (reservation.SchoolId != school) throw new IOException("رمز التهيئة لا يطابق الحجز المحفوظ.");
        var selected = Parse(Read(Path.Combine(root, "artifacts", "LocalHost435", "selected-school.json")));
        if (Text(selected, "schoolId") != school) throw new IOException("لم يثبت اختيار الخدمة للمدرسة المحجوزة.");
        var profile = ReadProfile(root, school);
        var seed = JsonSerializer.SerializeToUtf8Bytes(new { protocol = 1, schoolId = school, ownerKeyFingerprint = reservation.OwnerKeyFingerprint, reserved = true, profile = Parse(Utf8.GetBytes(profile)) });
        var file = Public(root, "school-provisioning449.public.json");
        if (File.Exists(file))
        {
            var old = Parse(Read(file));
            if (Text(old, "schoolId") != school || Text(old, "ownerKeyFingerprint") != reservation.OwnerKeyFingerprint) throw new IOException("وصف التهيئة السابق يخص هوية أخرى؛ لم يُستبدل.");
        }
        AtomicBytes(file, seed);
    }
    private static void AssertSelected(string root, string school)
    {
        var selected = Path.Combine(root, "artifacts", "LocalHost435", "selected-school.json");
        if (File.Exists(selected) && Text(Parse(Read(selected)), "schoolId") != school) throw new IOException("الحجز لا يطابق المدرسة المثبتة. لم يتغير الرمز أو البيانات.");
        var hosts = Path.GetDirectoryName(selected)!;
        if (Directory.Exists(hosts) && Directory.EnumerateDirectories(hosts).Any(p => Path.GetFileName(p).StartsWith("SCH-", StringComparison.Ordinal) && Path.GetFileName(p) != school))
            throw new IOException("هذا التثبيت يحوي خدمة مدرسة أخرى؛ لم تُنشأ هوية إضافية.");
    }
    private static Reservation ValidateReservation(JsonElement value, string fingerprint)
    {
        Members(value, "ok", "protocol", "schoolId", "revision", "state", "ownerKeyFingerprint");
        var id = Text(value, "schoolId"); var revision = Number(value, "revision"); var state = Text(value, "state");
        if (!value.GetProperty("ok").GetBoolean() || Number(value, "protocol") != 1 || !SetupInput.ValidSchool(id) || Text(value, "ownerKeyFingerprint") != fingerprint ||
            !(state == "Reserved" && revision == 0 || state == "Active" && revision > 0)) throw new IOException("لم تُؤكد خدمة الدليل ملكية رمز المدرسة لهذا التثبيت.");
        return new(id, revision, fingerprint);
    }
    internal static async Task PublishIfReadyAsync(string root, string school, CancellationToken cancellation, HttpClient? testTransport = null, Func<string, CancellationToken, Task<LocalReadiness>>? testProbe = null)
    {
        if (testTransport is null && DirectoryBase.Length == 0) return;
        if (SchoolInstallationProof476.HasManagedMarkers(root)) SchoolInstallationProof476.AssertRuntimeSchool(root, school);
        if (SchoolInstallationProof476.HasManagedMarkers(root) && SchoolInstallationProof476.RequiresCloudOwnerTransfer(root)) throw new DirectoryFailure("SCHOOL_ROUTE_MIGRATION_REQUIRED");
        if (!HasState(root)) return; // Existing installations require an explicit, separately verified ownership claim.
        // Do not advertise a route while its local reload/external proof is pending,
        // or after an interrupted public-route transaction needs explicit recovery.
        if (File.Exists(Path.Combine(root, "artifacts", "LocalHost435", school, "bridge", "public-route469.lock"))) return;
        using var lease = Lease(root);
        var reservation = ReadReservation(root);
        if (reservation.SchoolId != school) throw new IOException("الناشر المحلي لا يملك رمز هذه المدرسة.");
        var profile = ReadProfile(root, school); var hash = SchoolRouteAttestation449.ProfileHash(profile);
        var receiptPath = State(root, "publish-receipt.json");
        JsonElement? receipt = File.Exists(receiptPath) ? Parse(Read(receiptPath)) : null;
        using var owner = LoadKey(root);
        SchoolRouteAttestation449.VerifiedRoute? priorProof = null;
        if (receipt is { } previousPublication)
        {
            priorProof = VerifyOwnedPublicationReceipt(root, previousPublication, school, owner);
            var previousProfile = Parse(Utf8.GetBytes(priorProof.ProfileJson)); var nextProfile = Parse(Utf8.GetBytes(profile));
            if (new[] { "schoolId", "authorityId", "localEndpoint", "certificateSha256" }.Any(field => Text(previousProfile, field) != Text(nextProfile, field)))
                throw new DirectoryFailure("SCHOOL_ROUTE_MIGRATION_REQUIRED");
        }
        var ready = await (testProbe is null ? ProbeLocalAsync(profile, cancellation) : testProbe(profile, cancellation));
        if (File.Exists(Path.Combine(root, "artifacts", "LocalHost435", school, "bridge", "public-route469.lock")) ||
            SchoolRouteAttestation449.ProfileHash(ReadProfile(root, school)) != hash) return;
        // The original owner may later be disabled after another manager takes over.
        // A signed owned prior activation plus the same registered pinned primary is enough to renew.
        if (!ready.Registered || priorProof is null && !ready.AccountLoginReady)
        {
            Status(root, school, ready.Registered ? "WaitingForAccounts" : "WaitingForRegistration", false, priorProof?.Revision ?? 0, hash);
            return;
        }
        var requestPath = State(root, "publish-request.json");
        var request = File.Exists(requestPath) ? Read(requestPath) : null;
        var current = request is null ? default : ValidateOwnedEnvelope(request, owner, "publish", school);
        var acknowledged = request is not null && receipt is { } saved && Text(saved, "requestId") == Text(current, "requestId");
        if (acknowledged && SchoolRouteAttestation449.ProfileHash(current.GetProperty("profile").GetRawText()) != Text(receipt!.Value, "profileHash"))
            throw new IOException("إيصال النشر لا يطابق الطلب المحفوظ.");
        if (receipt is { } existing)
        {
            var verified = priorProof!;
            if ((request is null || acknowledged) && verified.ProfileHash == hash && verified.ExpiresAtUnix - DateTimeOffset.UtcNow.ToUnixTimeSeconds() > 7 * 86400)
            {
                // Recheck the actual directory periodically, even when its signature remains current.
                if (!existing.TryGetProperty("checkedAtUtc", out var checkedAt) || checkedAt.ValueKind != JsonValueKind.String ||
                    !DateTimeOffset.TryParse(checkedAt.GetString(), out var lastCheck) || lastCheck < DateTimeOffset.UtcNow.AddMinutes(-5))
                {
                    var refreshedRoute = await ReadBackAsync(school, verified.Revision, hash, cancellation, testTransport);
                    var refreshed = SavedReceipt(Text(existing, "requestId"), school, refreshedRoute, true);
                    AtomicBytes(receiptPath, refreshed); existing = Parse(refreshed);
                }
                WritePublicReceipt(root, school, existing, hash);
                return;
            }
        }
        if (request is null || acknowledged)
        {
            var expected = receipt is { } previous ? Number(previous, "revision") : reservation.Revision;
            var claim = receipt is null && expected == 0 && File.Exists(State(root, "local-identity488.json"));
            var intent = new Dictionary<string, object> { ["protocol"] = 1, ["purpose"] = "publish", ["requestId"] = Guid.NewGuid().ToString("D"), ["schoolId"] = school, ["expectedRevision"] = expected, ["profile"] = Parse(Utf8.GetBytes(profile)) };
            if (claim)
            {
                var proofPath = Path.Combine(root, "artifacts", "LocalHost435", school, "bridge", HostRoutePublication492.FileName);
                if (!File.Exists(proofPath)) { Status(root, school, "WaitingForHostProof", false, 0, hash); return; }
                var publicProof = Parse(Read(proofPath));
                var proof = Text(publicProof, "attestation");
                var verified = SchoolHostRoute492.VerifyDetails(proof, school);
                if (verified.OwnerFingerprint != Fingerprint(owner.ExportSubjectPublicKeyInfo()) || verified.Route.ProfileHash != hash)
                { Status(root, school, "WaitingForCurrentHostProof", false, 0, hash); return; }
                intent["ownerPublicKey"] = Base64(owner.ExportSubjectPublicKeyInfo());
                intent["hostAttestation503"] = proof;
            }
            var payload = JsonSerializer.SerializeToUtf8Bytes(intent);
            request = Envelope(payload, owner);
            AtomicBytes(requestPath, request);
            current = ValidateOwnedEnvelope(request, owner, "publish", school);
        }
        Status(root, school, "Publishing", false, receipt is { } previousReceipt ? Number(previousReceipt, "revision") : 0, hash);
        var publishedProfile = SchoolRouteAttestation449.CanonicalProfileJson(current.GetProperty("profile").GetRawText());
        var publishedHash = SchoolRouteAttestation449.ProfileHash(publishedProfile);
        JsonElement response;
        try { response = await SendAsync("publish", request!, cancellation, testTransport); }
        catch (DirectoryFailure error) when (error.Code == "EXISTING_SCHOOL_PROOF_EXPIRED" && receipt is null && current.TryGetProperty("hostAttestation503", out _))
        {
            // The publisher returns this only before a first commit; accepted
            // retries return their original receipt even if the proof expired.
            // Preserve the refused public intent before requesting a fresh proof.
            if (!Read(requestPath).AsSpan().SequenceEqual(request)) throw new IOException("تغيّر طلب النشر أثناء تحديث إثبات المدرسة.");
            var archive = State(root, "expired-publications503"); Directory.CreateDirectory(archive);
            var archived = Path.Combine(archive, Text(current, "requestId") + ".json");
            if (File.Exists(archived))
            {
                if (!Read(archived).AsSpan().SequenceEqual(request)) throw new IOException("سجل طلب النشر السابق لا يطابق الأصل.");
                File.Delete(requestPath);
            }
            else File.Move(requestPath, archived);
            Status(root, school, "WaitingForCurrentHostProof", false, 0, hash); return;
        }
        Members(response, "ok", "protocol", "schoolId", "revision", "state", "profileHash", "attestation");
        var signed = VerifyPublished(response, school, publishedHash);
        // Exact replay can legitimately return a receipt issued more than 30 days ago.
        // Preserve its authenticated revision, then renew with a NEW owned request next tick.
        var historicalOnly = signed.ExpiresAtUnix <= DateTimeOffset.UtcNow.ToUnixTimeSeconds();
        var resolved = historicalOnly ? response : await ReadBackAsync(school, signed.Revision, publishedHash, cancellation, testTransport);
        var savedResponse = SavedReceipt(Text(current, "requestId"), school, resolved, !historicalOnly);
        var history = State(root, "receipts"); Directory.CreateDirectory(history);
        AtomicBytes(Path.Combine(history, Text(current, "requestId") + ".request.json"), request!);
        AtomicBytes(Path.Combine(history, Text(current, "requestId") + ".receipt.json"), savedResponse);
        AtomicBytes(receiptPath, savedResponse);
        // If the local VPN route changed during a retry, preserve the old receipt and publish the new route next tick.
        if (!historicalOnly && SchoolRouteAttestation449.ProfileHash(ReadProfile(root, school)) == publishedHash)
            WritePublicReceipt(root, school, Parse(savedResponse), publishedHash);
    }
    private static byte[] SavedReceipt(string requestId, string school, JsonElement response, bool checkedNow)
    {
        var proof = HistoricalProof(Text(response, "attestation"), school);
        return JsonSerializer.SerializeToUtf8Bytes(new { requestId, protocol = 1, schoolId = school, revision = proof.Revision, state = "Active", profileHash = proof.ProfileHash, attestation = Text(response, "attestation"), checkedAtUtc = checkedNow ? DateTimeOffset.UtcNow.ToString("O") : null });
    }
    private static async Task<JsonElement> ReadBackAsync(string school, long revision, string hash, CancellationToken cancellation, HttpClient? testTransport)
    {
        var resolved = await SendAsync("resolve", JsonSerializer.SerializeToUtf8Bytes(new { schoolId = school }), cancellation, testTransport);
        Members(resolved, "ok", "protocol", "schoolId", "revision", "profile", "attestation");
        var readback = SchoolRouteAttestation449.Verify(Text(resolved, "attestation"), school);
        if (!resolved.GetProperty("ok").GetBoolean() || Number(resolved, "protocol") != 1 || Text(resolved, "schoolId") != school ||
            Number(resolved, "revision") != revision || readback.Revision != revision || readback.ProfileHash != hash ||
            SchoolRouteAttestation449.ProfileHash(resolved.GetProperty("profile").GetRawText()) != hash)
            throw new IOException("لم يطابق فحص الدليل هوية المدرسة المنشورة؛ لم يُعلن الرمز جاهزًا.");
        return resolved;
    }
    private static SchoolRouteAttestation449.VerifiedRoute VerifyPublished(JsonElement value, string school, string hash)
    {
        var proof = HistoricalProof(Text(value, "attestation"), school);
        if (!value.GetProperty("ok").GetBoolean() || Number(value, "protocol") != 1 || Text(value, "schoolId") != school || Text(value, "state") != "Active" ||
            Number(value, "revision") != proof.Revision || Text(value, "profileHash") != hash || proof.ProfileHash != hash) throw new IOException("لم تتطابق شهادة ربط المدرسة مع نتيجة النشر.");
        return proof;
    }
    private static SchoolRouteAttestation449.VerifiedRoute VerifyHistoricalReceipt(JsonElement value, string school)
    {
        Members(value, "requestId", "protocol", "schoolId", "revision", "state", "profileHash", "attestation", "checkedAtUtc");
        var proof = HistoricalProof(Text(value, "attestation"), school);
        if (Number(value, "protocol") != 1 || Text(value, "schoolId") != school || Text(value, "state") != "Active" ||
            Number(value, "revision") != proof.Revision || Text(value, "profileHash") != proof.ProfileHash ||
            !Guid.TryParseExact(Text(value, "requestId"), "D", out var requestId) || requestId.ToString("D") != Text(value, "requestId"))
            throw new IOException("إيصال نشر المدرسة المحفوظ غير مطابق؛ لم يُستبدل.");
        return proof;
    }
    private static SchoolRouteAttestation449.VerifiedRoute VerifyOwnedPublicationReceipt(string root, JsonElement receipt, string school, RSA owner)
    {
        var proof = VerifyHistoricalReceipt(receipt, school);
        var original = Read(Path.Combine(State(root, "receipts"), Text(receipt, "requestId") + ".request.json"));
        var request = ValidateOwnedEnvelope(original, owner, "publish", school);
        var expected = Number(request, "expectedRevision");
        if (SchoolRouteAttestation449.ProfileHash(request.GetProperty("profile").GetRawText()) != proof.ProfileHash || proof.Revision < expected || proof.Revision > expected + 1)
            throw new IOException("إيصال تفعيل المدرسة لا يطابق طلبًا موقعًا من مالك هذا التثبيت.");
        return proof;
    }
    private static SchoolRouteAttestation449.VerifiedRoute HistoricalProof(string attestation, string school)
    {
        if (attestation.Length > 12288) throw new IOException("شهادة المدرسة أكبر من الحد.");
        var parts = attestation.Split('.');
        if (parts.Length != 3 || parts[0] != "SCHR1") throw new IOException("شهادة المدرسة غير صالحة.");
        var bytes = Unbase64(parts[1]); if (bytes.Length > 8192) throw new IOException("شهادة المدرسة أكبر من الحد.");
        var payload = Parse(bytes); var issuedAt = Number(payload, "issuedAtUnix");
        if (issuedAt > DateTimeOffset.UtcNow.AddMinutes(5).ToUnixTimeSeconds()) throw new IOException("تاريخ شهادة المدرسة في المستقبل.");
        // The candidate clock is authenticated by full signature verification below. Historical
        // verification acknowledges an owned request only; public routes always verify at current time.
        return SchoolRouteAttestation449.Verify(attestation, school, DateTimeOffset.FromUnixTimeSeconds(issuedAt));
    }
    private static void WritePublicReceipt(string root, string school, JsonElement receipt, string hash)
    {
        var proof = SchoolRouteAttestation449.Verify(Text(receipt, "attestation"), school);
        if (proof.ProfileHash != hash || SchoolRouteAttestation449.ProfileHash(ReadProfile(root, school)) != hash) throw new IOException("تغير ملف اتصال المدرسة قبل حفظ نتيجة النشر.");
        var bytes = JsonSerializer.SerializeToUtf8Bytes(new { protocol = 1, schoolId = school, revision = proof.Revision, profileHash = hash, attestation = Text(receipt, "attestation") });
        AtomicBytes(Path.Combine(root, "artifacts", "LocalHost435", school, "bridge", "school-route449.public.json"), bytes);
        AtomicBytes(Public(root, "school-route449.public.json"), bytes);
        Status(root, school, "Active", true, proof.Revision, hash, Text(receipt, "checkedAtUtc"));
    }
    internal static string ReadyShortCode(string root, string school)
    {
        SchoolInstallationProof476.AssertRuntimeSchool(root, school);
        if (SchoolInstallationProof476.RequiresCloudOwnerTransfer(root)) throw new DirectoryFailure("SCHOOL_ROUTE_MIGRATION_REQUIRED");
        var profile = ReadProfile(root, school);
        var status = Parse(Read(Public(root, "school-directory-status449.json")));
        if (Text(status, "schoolId") != school || Text(status, "state") != "Active" || status.GetProperty("shortCodeReady").ValueKind != JsonValueKind.True || Text(status, "profileHash") != SchoolRouteAttestation449.ProfileHash(profile))
            throw new IOException("لم يتأكد نشر رمز المدرسة وجاهزية خدمتها بعد. راجع حالة التسجيل والنشر في المعالج.");
        var receipt = Parse(Read(Public(root, "school-route449.public.json")));
        Members(receipt, "protocol", "schoolId", "revision", "profileHash", "attestation");
        var proof = SchoolRouteAttestation449.Verify(Text(receipt, "attestation"), school);
        if (Text(receipt, "schoolId") != school || Number(receipt, "protocol") != 1 || Number(receipt, "revision") != proof.Revision || Text(receipt, "profileHash") != proof.ProfileHash || proof.ProfileHash != SchoolRouteAttestation449.ProfileHash(profile))
            throw new IOException("رمز الدخول المختصر لم يتأكد لهذه الوجهة بعد. أكمل التسجيل ومزامنة الحسابات ونشر الربط.");
        return school;
    }
    internal static async Task RunPublisherAsync(string root, string school, Action<string> log, CancellationToken cancellation)
    {
        if (DirectoryBase.Length == 0) return;
        while (!cancellation.IsCancellationRequested)
        {
            try { await PublishIfReadyAsync(root, school, cancellation); }
            catch (OperationCanceledException) when (cancellation.IsCancellationRequested) { break; }
            catch (Exception error) { log("School directory publication pending: " + (error is DirectoryFailure f ? f.Code : error.GetType().Name)); }
            try { await Task.Delay(TimeSpan.FromSeconds(30), cancellation); } catch (OperationCanceledException) when (cancellation.IsCancellationRequested) { break; }
        }
    }
    private static void Status(string root, string school, string state, bool ready, long revision, string hash, string? checkedAt = null) => AtomicBytes(Public(root, "school-directory-status449.json"), JsonSerializer.SerializeToUtf8Bytes(new { protocol = 1, schoolId = school, state, shortCodeReady = ready, revision, profileHash = hash, checkedAtUtc = checkedAt, observedAtUtc = DateTimeOffset.UtcNow.ToString("O") }));
    private static string ReadProfile(string root, string school)
    {
        var path = Path.Combine(root, "artifacts", "LocalHost435", school, "bridge", "school-connection.public.json");
        var value = SchoolRouteAttestation449.CanonicalProfileJson(Utf8.GetString(Read(path)).TrimStart('\uFEFF'));
        if (Text(Parse(Utf8.GetBytes(value)), "schoolId") != school) throw new IOException("ملف الاتصال لا يطابق المدرسة المحددة.");
        return value;
    }
    internal static string ExportProfile766(string root, string school)
    {
        school = SetupInput.Normalize(school);
        if (!SetupInput.ValidSchool(school)) throw new IOException("أدخل رمز المدرسة الحالية قبل نسخ الربط.");
        var path = Public(root, "school-connection.public.json");
        var bridge = Path.Combine(root, "artifacts", "LocalHost435", school, "bridge", "school-connection.public.json");
        RejectLink(path);
        RejectLink(bridge);
        // A stopped setup can have the school's paired public profile but
        // no published copy. Never fall back from an invalid public file.
        // Existing public copies are available during pending approval as
        // before. A non-published fallback requires the approved host.
        if (!File.Exists(path) && File.Exists(bridge))
        {
            try { SchoolInstallationProof476.AssertRuntimeSchool(root, school); }
            catch (Exception ex) when (ex is IOException or InvalidDataException or SchoolHostOwnershipException476)
            { throw new IOException("لم يُنشر ملف الربط بعد. أكمل اعتماد الجهاز وتهيئة المدرسة برمزها الحالي ثم أعد النسخ.", ex); }
            return ReadProfile(root, school);
        }
        var paired = File.Exists(bridge) ? ReadProfile(root, school) : null;
        var profile = File.Exists(path)
            ? SchoolRouteAttestation449.CanonicalProfileJson(Utf8.GetString(Read(path)).TrimStart('\uFEFF'))
            : throw new IOException("لا يوجد ملف ربط شبكي. في وضع التشغيل المحلي فقط لا تتوفر خدمة أجهزة أخرى. لربطها اختر شبكة المدرسة وتابع التهيئة برمز المدرسة الحالي.");
        if (paired != null && !string.Equals(profile, paired, StringComparison.Ordinal))
            throw new IOException("ملف الربط المنشور يختلف عن ملف الخدمة. تابع تهيئة المدرسة الحالية ثم افحص الاتصال قبل النسخ.");
        if (Text(Parse(Utf8.GetBytes(profile)), "schoolId") != school) throw new IOException("ملف الاتصال لا يطابق المدرسة المحددة.");
        return profile;
    }

    internal static Task<LocalReadiness> CheckLocalReady488(string root, string school, CancellationToken cancellation)
    {
        AssertRuntimeOwnership(root, school);
        return ProbeLocalAsync(ReadProfile(root, school), cancellation);
    }
    private static async Task<LocalReadiness> ProbeLocalAsync(string profileJson, CancellationToken cancellation)
    {
        var profile = Parse(Utf8.GetBytes(profileJson)); var school = Text(profile, "schoolId"); var pin = Text(profile, "certificateSha256");
        var endpoint = new Uri(Text(profile, "localEndpoint"));
        using var handler = new HttpClientHandler { AllowAutoRedirect = false, UseProxy = false };
        handler.ServerCertificateCustomValidationCallback = (_, certificate, _, _) => certificate is not null &&
            DateTime.UtcNow >= certificate.NotBefore.ToUniversalTime() && DateTime.UtcNow <= certificate.NotAfter.ToUniversalTime() &&
            Fingerprint(certificate.RawData) == pin;
        using var client = new HttpClient(handler) { Timeout = TimeSpan.FromSeconds(8) };
        var primary = "https://127.0.0.1:" + endpoint.Port;
        using var identityResponse = await client.GetAsync(primary + "/hybrid435/identity", HttpCompletionOption.ResponseHeadersRead, cancellation);
        if (!identityResponse.IsSuccessStatusCode) throw new IOException("تعذر التحقق من هوية خدمة المدرسة المحلية.");
        var identity = Parse(await BoundedResponse(identityResponse, cancellation));
        if (!identity.GetProperty("ok").GetBoolean() || Number(identity, "hybridProtocol") != 435 || Text(identity, "schoolId") != school || Text(identity, "authorityId") != Text(profile, "authorityId") || Text(identity, "role") != "local" || !identity.GetProperty("backendReady").GetBoolean() || identity.GetProperty("cloudReplicaReady").ValueKind != JsonValueKind.False || Text(identity, "cloudEndpoint") != Text(profile, "cloudEndpoint"))
            throw new IOException("هوية خادم المدرسة لا تطابق ملف التهيئة؛ لم تُنشر.");
        var expectedPrivate = profile.TryGetProperty("privateEndpoint", out var configuredPrivate) ? configuredPrivate.GetString() ?? "" : "";
        var actualPrivate = identity.TryGetProperty("privateEndpoint", out var advertisedPrivate) ? advertisedPrivate.GetString() ?? "" : "";
        if (expectedPrivate != actualPrivate) throw new IOException("مسار VPN الجاري في البوابة لا يطابق ملف الربط الحالي؛ لم يُنشر المسار بعد.");
        using var routeRequest = new HttpRequestMessage(HttpMethod.Post, primary + "/api/sync") { Content = new StringContent(JsonSerializer.Serialize(new { action = "account_route", schoolId = school }), Encoding.UTF8, "application/json") };
        using var routeResponse = await client.SendAsync(routeRequest, HttpCompletionOption.ResponseHeadersRead, cancellation);
        var route = Parse(await BoundedResponse(routeResponse, cancellation));
        if (!routeResponse.IsSuccessStatusCode) { if (route.TryGetProperty("code", out var code) && code.GetString() == "SCHOOL_NOT_REGISTERED") return new(false, false); throw new IOException("تعذر التأكد من تسجيل حسابات المدرسة."); }
        if (!route.GetProperty("ok").GetBoolean() || Number(route, "directoryVersion") != 1 || Text(route, "schoolId") != school)
            throw new IOException("إجابة تسجيل المدرسة لا تطابق الخادم المحلي الموثوق.");
        return new(true, route.TryGetProperty("accountLoginReady", out var ready) && ready.ValueKind == JsonValueKind.True);
    }
    internal static byte[] Envelope(byte[] payload, RSA owner)
    {
        if (payload.Length > 12288) throw new IOException("طلب ربط المدرسة أكبر من الحد.");
        var signed = new byte[SignatureDomain.Length + payload.Length]; SignatureDomain.CopyTo(signed, 0); payload.CopyTo(signed, SignatureDomain.Length);
        var bytes = JsonSerializer.SerializeToUtf8Bytes(new { payload = Base64(payload), signature = Base64(owner.SignData(signed, HashAlgorithmName.SHA256, RSASignaturePadding.Pss)) });
        if (bytes.Length > 16384) throw new IOException("طلب ربط المدرسة أكبر من الحد.");
        return bytes;
    }
    private static JsonElement ValidateOwnedEnvelope(byte[] envelope, RSA key, string purpose, string? school)
    {
        if (envelope.Length > 16384) throw new IOException("حجم الطلب المحفوظ تجاوز الحد.");
        var value = Parse(envelope); Members(value, "payload", "signature");
        var payload = Unbase64(Text(value, "payload")); var signature = Unbase64(Text(value, "signature"));
        if (payload.Length > 12288 || signature.Length != 384) throw new IOException("حجم إثبات الطلب غير صالح.");
        var signed = new byte[SignatureDomain.Length + payload.Length]; SignatureDomain.CopyTo(signed, 0); payload.CopyTo(signed, SignatureDomain.Length);
        if (!key.VerifyData(signed, signature, HashAlgorithmName.SHA256, RSASignaturePadding.Pss)) throw new IOException("الطلب المحفوظ لا يطابق مفتاح التثبيت؛ لم تُنشأ هوية بديلة.");
        var body = Parse(payload);
        if (purpose == "reserve") Members(body, "protocol", "purpose", "requestId", "ownerPublicKey");
        else if (body.TryGetProperty("hostAttestation503", out _)) Members(body, "protocol", "purpose", "requestId", "schoolId", "expectedRevision", "profile", "ownerPublicKey", "hostAttestation503");
        else Members(body, "protocol", "purpose", "requestId", "schoolId", "expectedRevision", "profile");
        if (Number(body, "protocol") != 1 || Text(body, "purpose") != purpose || !Guid.TryParseExact(Text(body, "requestId"), "D", out var id) || id.ToString("D") != Text(body, "requestId") || school is not null && Text(body, "schoolId") != school)
            throw new IOException("هوية الطلب المحفوظ غير مطابقة.");
        if (purpose == "reserve" && Text(body, "ownerPublicKey") != Base64(key.ExportSubjectPublicKeyInfo())) throw new IOException("الطلب المحفوظ يخص مفتاحًا آخر.");
        if (purpose == "publish")
        {
            _ = Number(body, "expectedRevision"); var profile = SchoolRouteAttestation449.ParseProfile(body.GetProperty("profile"), school!);
            if (body.TryGetProperty("hostAttestation503", out var proof))
            {
                var verified = SchoolHostRoute492.VerifyHistorical(proof.GetString()!, school!);
                if (Text(body, "ownerPublicKey") != Base64(key.ExportSubjectPublicKeyInfo()) ||
                    verified.OwnerFingerprint != Fingerprint(key.ExportSubjectPublicKeyInfo()) || verified.Route.ProfileHash != profile.ProfileHash)
                    throw new IOException("إثبات ملكية المدرسة لا يطابق طلب النشر المحفوظ.");
            }
        }
        return body;
    }
    private static async Task<JsonElement> SendAsync(string action, byte[] request, CancellationToken cancellation, HttpClient? testTransport)
    {
        using var owned = testTransport is null ? new HttpClient(new HttpClientHandler { AllowAutoRedirect = false }) { Timeout = TimeSpan.FromSeconds(15) } : null;
        var client = testTransport ?? owned!;
        var address = testTransport is null ? DirectoryBase : testTransport.BaseAddress?.AbsoluteUri ?? "https://directory.invalid/";
        if (address.Length == 0) throw new IOException("الدليل المركزي غير مهيأ؛ استخدم بطاقة اتصال المدرسة.");
        using var message = new HttpRequestMessage(HttpMethod.Post, address + action) { Content = new ByteArrayContent(request) };
        message.Content.Headers.ContentType = new("application/json");
        using var response = await client.SendAsync(message, HttpCompletionOption.ResponseHeadersRead, cancellation);
        var bytes = await BoundedResponse(response, cancellation);
        JsonElement result;
        try { result = Parse(bytes); } catch (Exception e) when (e is JsonException or DecoderFallbackException) { throw new DirectoryFailure("SCHOOL_DIRECTORY_UNAVAILABLE"); }
        if (!response.IsSuccessStatusCode || result.TryGetProperty("ok", out var ok) && ok.ValueKind == JsonValueKind.False)
        {
            var code = result.TryGetProperty("code", out var c) && c.ValueKind == JsonValueKind.String ? c.GetString() ?? "" : "";
            throw new DirectoryFailure(code is "SCHOOL_ROUTE_NOT_FOUND" or "SCHOOL_ROUTE_REVISION_CONFLICT" or "SCHOOL_ROUTE_MIGRATION_REQUIRED" or "INVALID_OWNER_PROOF" or "RATE_LIMITED" ? code : "SCHOOL_DIRECTORY_UNAVAILABLE");
        }
        return result;
    }
    private static async Task<byte[]> BoundedResponse(HttpResponseMessage response, CancellationToken cancellation)
    {
        if (response.Content.Headers.ContentLength > 32768) throw new IOException("استجابة دليل المدارس أكبر من الحد.");
        using var stream = await response.Content.ReadAsStreamAsync(cancellation); using var output = new MemoryStream(); var buffer = new byte[4096]; int count;
        while ((count = await stream.ReadAsync(buffer, cancellation)) != 0) { if (output.Length + count > 32768) throw new IOException("استجابة دليل المدارس أكبر من الحد."); output.Write(buffer, 0, count); }
        return output.ToArray();
    }
    internal static JsonElement Parse(byte[] bytes)
    {
        if (bytes.Length is < 2 or > 32768) throw new IOException("حجم وصف التهيئة غير صالح.");
        using var document = JsonDocument.Parse(Utf8.GetString(bytes), new JsonDocumentOptions { MaxDepth = 12 });
        void Unique(JsonElement e) { if (e.ValueKind == JsonValueKind.Object) { var names = new HashSet<string>(StringComparer.Ordinal); foreach (var p in e.EnumerateObject()) { if (!names.Add(p.Name)) throw new IOException("حقول مكررة في وصف التهيئة."); Unique(p.Value); } } else if (e.ValueKind == JsonValueKind.Array) foreach (var item in e.EnumerateArray()) Unique(item); }
        Unique(document.RootElement); return document.RootElement.Clone();
    }
    private static void Members(JsonElement value, params string[] names)
    {
        if (value.ValueKind != JsonValueKind.Object || value.EnumerateObject().Count() != names.Length || value.EnumerateObject().Any(p => !names.Contains(p.Name, StringComparer.Ordinal))) throw new IOException("حقول استجابة دليل المدارس غير مطابقة.");
    }
    private static string Text(JsonElement value, string name) => value.GetProperty(name).ValueKind == JsonValueKind.String ? value.GetProperty(name).GetString()! : throw new IOException("حقل نصي غير صالح في وصف التهيئة.");
    private static long Number(JsonElement value, string name) => value.GetProperty(name).TryGetInt64(out var n) && n >= 0 && n <= 9007199254740991 ? n : throw new IOException("رقم غير صالح في وصف التهيئة.");
    private static string Base64(byte[] bytes) => Convert.ToBase64String(bytes).TrimEnd('=').Replace('+', '-').Replace('/', '_');
    private static byte[] Unbase64(string text) { if (!System.Text.RegularExpressions.Regex.IsMatch(text, "\\A[A-Za-z0-9_-]+\\z")) throw new IOException("ترميز الطلب غير صالح."); var bytes = Convert.FromBase64String(text.Replace('-', '+').Replace('_', '/') + new string('=', (4 - text.Length % 4) % 4)); if (Base64(bytes) != text) throw new IOException("ترميز الطلب غير قانوني."); return bytes; }
    private static string Fingerprint(byte[] bytes) => Convert.ToHexString(SHA256.HashData(bytes)).ToLowerInvariant();
    private static RSA LoadKey(string root)
    {
        VerifyPrivateDirectory(root);
        var file = State(root, "owner.dpapi"); if (!File.Exists(file)) throw new IOException("مفتاح ملكية التثبيت مفقود. استعد النسخة الخاصة؛ لم يُنشأ مفتاح أو رمز مدرسة بديل.");
        VerifyPrivateFile(root, file);
        var bytes = MachineProtection449.Unprotect(Read(file));
        try { var key = RSA.Create(); key.ImportPkcs8PrivateKey(bytes, out var consumed); if (consumed != bytes.Length || key.KeySize != 3072) { key.Dispose(); throw new IOException("مفتاح ملكية التثبيت غير صالح."); } return key; }
        finally { CryptographicOperations.ZeroMemory(bytes); }
    }
    private static FileStream Lease(string root) { VerifyPrivateDirectory(root); return new(State(root, "operation.lock"), FileMode.OpenOrCreate, FileAccess.ReadWrite, FileShare.None); }
    private static void SecureDirectory(string path)
    {
        RejectLink(path);
        if (Directory.Exists(path)) throw new IOException("توجد تهيئة خاصة سابقة؛ لم تُستبدل.");
        var creator = WindowsIdentity.GetCurrent().User!.Value;
        var security = new DirectorySecurity(); security.SetAccessRuleProtection(true, false);
        var expected = PrivatePrincipals(creator);
        foreach (var sid in expected)
            security.AddAccessRule(new FileSystemAccessRule(new SecurityIdentifier(sid), FileSystemRights.FullControl, InheritanceFlags.ContainerInherit | InheritanceFlags.ObjectInherit, PropagationFlags.None, AccessControlType.Allow));
        var directory = new DirectoryInfo(path); directory.Create(security);
        var actual = directory.GetAccessControl(AccessControlSections.Access);
        CheckAcl(actual, expected, true);
        // Public-safe metadata: the private key and its DPAPI ciphertext are never logged.
        AtomicBytes(Path.Combine(path, "owner-acl.json"), JsonSerializer.SerializeToUtf8Bytes(new { protocol = 1, protection = "DPAPI-LocalMachine", creatorSid = creator, inheritanceProtected = actual.AreAccessRulesProtected, principals = actual.GetAccessRules(true, true, typeof(SecurityIdentifier)).Cast<FileSystemAccessRule>().Select(rule => new { sid = rule.IdentityReference.Value, rights = rule.FileSystemRights.ToString(), inherited = rule.IsInherited }).ToArray(), checkedAtUtc = DateTimeOffset.UtcNow.ToString("O") }), false);
    }
    private static string[] PrivatePrincipals(string creator) => new[] { "S-1-5-18", "S-1-5-32-544", "S-1-5-19", creator }.Distinct(StringComparer.Ordinal).OrderBy(s => s, StringComparer.Ordinal).ToArray();
    private static string[] ExpectedPrincipals(string root)
    {
        var metadata = Parse(Read(State(root, "owner-acl.json")));
        Members(metadata, "protocol", "protection", "creatorSid", "inheritanceProtected", "principals", "checkedAtUtc");
        if (Number(metadata, "protocol") != 1 || Text(metadata, "protection") != "DPAPI-LocalMachine" || !metadata.GetProperty("inheritanceProtected").GetBoolean()) throw new IOException("إيصال حماية مفتاح التثبيت غير صالح.");
        var sid = new SecurityIdentifier(Text(metadata, "creatorSid"));
        var expected = PrivatePrincipals(sid.Value);
        var recorded = metadata.GetProperty("principals").EnumerateArray().Select(p => Text(p, "sid")).OrderBy(s => s, StringComparer.Ordinal).ToArray();
        if (!expected.SequenceEqual(recorded, StringComparer.Ordinal)) throw new IOException("قائمة صلاحيات مفتاح التثبيت تغيرت.");
        return expected;
    }
    private static void VerifyPrivateDirectory(string root)
    {
        var path = StatePath(root); RejectLink(path);
        CheckAcl(new DirectoryInfo(path).GetAccessControl(AccessControlSections.Access), ExpectedPrincipals(root), true);
    }
    private static void VerifyPrivateFile(string root, string path) => CheckAcl(new FileInfo(path).GetAccessControl(AccessControlSections.Access), ExpectedPrincipals(root), false);
    private static void CheckAcl(FileSystemSecurity security, string[] expected, bool directory)
    {
        var rules = security.GetAccessRules(true, true, typeof(SecurityIdentifier)).Cast<FileSystemAccessRule>().ToArray();
        if (directory && !security.AreAccessRulesProtected || rules.Length != expected.Length ||
            !rules.Select(r => r.IdentityReference.Value).OrderBy(s => s, StringComparer.Ordinal).SequenceEqual(expected, StringComparer.Ordinal) ||
            rules.Any(r => r.AccessControlType != AccessControlType.Allow || r.FileSystemRights != FileSystemRights.FullControl ||
                directory && (r.IsInherited || r.InheritanceFlags != (InheritanceFlags.ContainerInherit | InheritanceFlags.ObjectInherit) || r.PropagationFlags != PropagationFlags.None)))
            throw new IOException("صلاحيات مفتاح التثبيت لا تطابق الحماية المطلوبة؛ لم يُستخدم أو يُستبدل المفتاح.");
    }
    private static byte[] Read(string path)
    {
        RejectLink(path); var info = new FileInfo(path); if (!info.Exists || info.Length is < 2 or > 32768) throw new IOException("ملف التهيئة مفقود أو تجاوز الحد: " + Path.GetFileName(path));
        return File.ReadAllBytes(path);
    }
    private static void RejectLink(string path)
    {
        if (Directory.Exists(path) && new DirectoryInfo(path).Attributes.HasFlag(FileAttributes.ReparsePoint)) throw new IOException("رابط مجلد غير مسموح في التهيئة.");
        var current = new FileInfo(Path.GetFullPath(path)); if (current.Exists && current.Attributes.HasFlag(FileAttributes.ReparsePoint)) throw new IOException("رابط ملفات غير مسموح في التهيئة.");
        for (var directory = current.Directory; directory is not null; directory = directory.Parent) if (directory.Exists && directory.Attributes.HasFlag(FileAttributes.ReparsePoint)) throw new IOException("مسار التهيئة يمر برابط غير مسموح.");
    }
    internal static void AtomicBytes(string path, byte[] bytes, bool replace = true)
    {
        RejectLink(path); Directory.CreateDirectory(Path.GetDirectoryName(path)!); var temporary = path + "." + Guid.NewGuid().ToString("N") + ".tmp";
        try { using (var file = new FileStream(temporary, FileMode.CreateNew, FileAccess.Write, FileShare.None, 4096, FileOptions.WriteThrough)) { file.Write(bytes); file.Flush(true); } File.Move(temporary, path, replace); }
        finally { if (File.Exists(temporary)) File.Delete(temporary); }
    }
}

internal static class MachineProtection449
{
    [StructLayout(LayoutKind.Sequential)] private struct Blob { public int Length; public IntPtr Data; }
    [DllImport("crypt32.dll", SetLastError = true, CharSet = CharSet.Unicode)] private static extern bool CryptProtectData(ref Blob input, string description, IntPtr entropy, IntPtr reserved, IntPtr prompt, int flags, out Blob output);
    [DllImport("crypt32.dll", SetLastError = true)] private static extern bool CryptUnprotectData(ref Blob input, IntPtr description, IntPtr entropy, IntPtr reserved, IntPtr prompt, int flags, out Blob output);
    [DllImport("kernel32.dll")] private static extern IntPtr LocalFree(IntPtr memory);
    internal static byte[] Protect(byte[] clear) => Transform(clear, true);
    internal static byte[] Unprotect(byte[] encrypted) => Transform(encrypted, false);
    private static byte[] Transform(byte[] bytes, bool protect)
    {
        if (!OperatingSystem.IsWindows()) throw new PlatformNotSupportedException("SchoolSetup requires Windows DPAPI.");
        var input = new Blob { Length = bytes.Length, Data = Marshal.AllocHGlobal(bytes.Length) }; Blob output = default;
        try { Marshal.Copy(bytes, 0, input.Data, bytes.Length); var ok = protect ? CryptProtectData(ref input, "SchoolDirectory449 owner", IntPtr.Zero, IntPtr.Zero, IntPtr.Zero, 5, out output) : CryptUnprotectData(ref input, IntPtr.Zero, IntPtr.Zero, IntPtr.Zero, IntPtr.Zero, 1, out output); if (!ok) throw new System.ComponentModel.Win32Exception(Marshal.GetLastWin32Error(), "تعذر حماية أو فتح مفتاح ملكية التثبيت."); var result = new byte[output.Length]; Marshal.Copy(output.Data, result, 0, result.Length); return result; }
        finally { for (var i = 0; i < input.Length; i++) Marshal.WriteByte(input.Data, i, 0); Marshal.FreeHGlobal(input.Data); if (output.Data != IntPtr.Zero) { for (var i = 0; i < output.Length; i++) Marshal.WriteByte(output.Data, i, 0); LocalFree(output.Data); } }
    }
}
