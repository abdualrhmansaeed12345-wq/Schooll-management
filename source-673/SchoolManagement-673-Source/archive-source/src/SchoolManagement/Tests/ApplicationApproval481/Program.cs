using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using SchoolManagement.Mobile;

internal static class ApplicationApprovalTests481
{
    private static readonly List<string> Passed = [];
    private static void Check(bool condition, string name)
    {
        if (!condition) throw new InvalidOperationException("Assertion failed: " + name);
        Passed.Add(name); Console.WriteLine("PASS " + name);
    }
    private static bool Expected(Exception error) => error is IOException or InvalidDataException or CryptographicException
        or SchoolHostOwnershipException476 or SchoolDeviceApprovalRequired476 or SchoolDeviceBindingException476
        or JsonException or FormatException or ArgumentException or UnauthorizedAccessException or System.ComponentModel.Win32Exception;
    private static void Reject(Action action, string name)
    {
        try { action(); }
        catch (Exception error) when (Expected(error)) { Check(true, name); return; }
        throw new InvalidOperationException("Did not reject: " + name);
    }
    private static async Task RejectAsync(Func<Task> action, string name)
    {
        try { await action(); }
        catch (Exception error) when (Expected(error)) { Check(true, name); return; }
        throw new InvalidOperationException("Did not reject: " + name);
    }
    private static string Encode(byte[] bytes) => Convert.ToBase64String(bytes).TrimEnd('=').Replace('+', '-').Replace('/', '_');
    private static byte[] Decode(string text) => Convert.FromBase64String(text.Replace('-', '+').Replace('_', '/') + new string('=', (4 - text.Length % 4) % 4));
    private static string ChangeEnvelope(string text, Action<JsonObject> change)
    {
        var parts = text.Split('.');
        if (parts.Length != 2) throw new InvalidOperationException("Unexpected bundle fixture format.");
        var body = JsonNode.Parse(Decode(parts[1]))!.AsObject(); change(body);
        return parts[0] + "." + Encode(JsonSerializer.SerializeToUtf8Bytes(body));
    }
    private static string BreakSignature(string code)
    {
        var parts = code.Split('.'); var signature = Decode(parts[2]); signature[0] ^= 1;
        return parts[0] + "." + parts[1] + "." + Encode(signature);
    }
    private static void GuardFixture(string home)
    {
        string? current = Path.GetFullPath(home);
        while (current is not null)
        {
            if (Path.GetFileName(current).StartsWith("License481-", StringComparison.Ordinal)
                && File.Exists(Path.Combine(current, "synthetic-approval481.marker"))) return;
            current = Path.GetDirectoryName(current);
        }
        throw new InvalidOperationException("This operation requires a synthetic application-approval fixture.");
    }
    private static SchoolApplicationAuthorization481.Context Request(Fixture481 f, bool hostRequired = true)
    {
        var hostRequest = hostRequired ? f.HostRequest().Request : "";
        return SchoolApplicationAuthorization481.Create(f.Root, f.Data, f.DeviceHome, f.SchoolId, hostRequest);
    }
    private static Task CommitHost(Fixture481 f, string request, string code)
    {
        var parsed = SchoolAppApproval481.ParseRequest(request);
        var grant = SchoolAppApproval481.Verify(code, request);
        if (!parsed.RequiresHost)
        {
            SchoolInstallationProof476.AssertRuntimeSchool(f.Root, f.SchoolId);
            return Task.CompletedTask;
        }
        var host = SchoolInstallationProof476.ReadHostRequest476(f.Root, parsed.HostRequest);
        SchoolInstallationProof476.ValidateHostAuthorization476(f.Root, host, grant.HostCode);
        SchoolInstallationProof476.ApplyHostAuthorization476(f.Root, host, grant.HostCode);
        return Task.CompletedTask;
    }
    private static async Task Apply(Fixture481 f, SchoolApplicationAuthorization481.Context context, string code)
        => await SchoolApplicationAuthorization481.ApplyForCurrentUser481(context, code, (request, grant) => CommitHost(f, request, grant));

    public static async Task<int> Main(string[] args)
    {
        Console.OutputEncoding = new UTF8Encoding(false);
        if (!OperatingSystem.IsWindows()) throw new PlatformNotSupportedException("Real Windows DPAPI is required.");
        if (args.Length == 2 && args[0] == "--school-identity624")
        {
            var home = Path.GetFullPath(args[1]);
            if (Directory.Exists(home) || !Path.GetFileName(home).StartsWith("License481-", StringComparison.Ordinal))
                throw new ArgumentException("Use a new synthetic fixture directory.");
            var fixture = new Fixture481(home);
            static void StageLocalSchool(Fixture481 school)
            {
                Directory.CreateDirectory(school.Client);
                var hostHome = Path.Combine(school.Root, "artifacts", "LocalHost435");
                Directory.CreateDirectory(hostHome);
                File.WriteAllText(Path.Combine(hostHome, "selected-school.json"), JsonSerializer.Serialize(new { schoolId = school.SchoolId }));
            }
            var fresh = new Fixture481(home + "-fresh");
            StageLocalSchool(fresh);
            var freshHost = fresh.HostRequest();
            var freshRequest = SchoolApplicationAuthorization481.Create(fresh.Root, fresh.Data, fresh.DeviceHome, fresh.SchoolId, freshHost.Request);
            if (!SchoolAppApproval481.ParseRequest(freshRequest.Request).RequiresHost)
                throw new Exception("The clean first installation did not ask for a host grant.");
            StageLocalSchool(fixture);
            var host = fixture.HostRequest();
            var previous = new Fixture481(home, Fixture481.OtherSchool);
            previous.WriteBusiness();
            var hashes = previous.BusinessHashes();
            var pendingForeign = SchoolApplicationAuthorization481.Create(fixture.Root, fixture.Data, fixture.DeviceHome, fixture.SchoolId, host.Request);
            var foreignEnvelope = SchoolAppApproval481.ParseRequest(pendingForeign.Request);
            if (!foreignEnvelope.RequiresHost || foreignEnvelope.SchoolId != fixture.SchoolId)
                throw new Exception("Missing pending host request with existing data.");
            try
            {
                SchoolDataBinding476.ValidateApproval481(pendingForeign.Data, foreignEnvelope.DataRequest, "");
                throw new Exception("Foreign data validation was skipped.");
            }
            catch (InvalidDataException error) when (error.Message.Contains("المدرسة الموجودة")) { }
            var separate = new Fixture481(home + "-admitted");
            StageLocalSchool(separate);
            var previousAdmitted = new Fixture481(separate.Home, Fixture481.OtherSchool);
            var data = SchoolDataBinding476.Ensure(separate.Data, separate.DeviceHome, null, separate.SchoolId);
            SchoolDataBinding476.AdmitHosted588(data, Fixture481.OtherSchool, "https://fixture.example.com/api/sync");
            previousAdmitted.WriteBusiness();
            var admittedHashes = previousAdmitted.BusinessHashes();
            var beforeHost = separate.HostRequest();
            try
            {
                SchoolDataBinding476.AssertAdmitted(SchoolDataBinding476.OpenApprovalContext481(separate.Data, separate.DeviceHome), separate.SchoolId);
                throw new Exception("Unverified original-host admission was accepted.");
            }
            catch (SchoolDeviceApprovalRequired476) { }
            var request = SchoolApplicationAuthorization481.Create(separate.Root, separate.Data, separate.DeviceHome, separate.SchoolId, beforeHost.Request);
            var parsed = SchoolAppApproval481.ParseRequest(request.Request);
            if (parsed.SchoolId != separate.SchoolId || !parsed.RequiresHost || parsed.HostRequest != beforeHost.Request)
                throw new Exception("The unified request did not bind the reserved school and host.");
            if (!Fixture481.Equal(hashes, previous.BusinessHashes()) || !Fixture481.Equal(admittedHashes, previousAdmitted.BusinessHashes()))
                throw new Exception("Creating a request changed existing school data.");
            Console.WriteLine("PASS Windows DPAPI: request generated before the original host grant was installed; unrelated unadmitted data rejected; both data sets unchanged.");
            return 0;
        }
        if (args.Length == 3 && args[0] == "--reopen") return await Reopen(args[1], args[2]);
        if (args.Length == 3 && args[0] == "--pending") return await FirstNativeLaunch(args[1], args[2]);
        if (args.Length == 3 && args[0] == "--retry") return await RetryPending(args[1], args[2]);
        if (args.Length != 1 || Directory.Exists(args[0]) || !Path.GetFileName(args[0]).StartsWith("License481-", StringComparison.Ordinal))
            throw new ArgumentException("Pass one new License481-* synthetic fixture directory.");
        var run = Path.GetFullPath(args[0]); Directory.CreateDirectory(run);
        File.WriteAllText(Path.Combine(run, "synthetic-approval481.marker"), "synthetic-only; no service control; no real directory network", new UTF8Encoding(false));
        var ownerBefore = OwnerFixtureSigner481.OwnerHashes();
        string? errorText = null; var ownerUnchanged = false;
        try
        {
            await FreshAndRestart(run);
            await BundleValidation(run);
            await InterruptedCommit(run);
            await InterruptedDataPair(run);
            await InterruptedRuntimeContinuation(run);
            await LegacyAndStaleLedger(run);
            await CopiedData(run);
            ClockRegression();
        }
        catch (Exception error) { errorText = error.ToString(); Console.Error.WriteLine(errorText); }
        finally
        {
            ownerUnchanged = Fixture481.Equal(ownerBefore, OwnerFixtureSigner481.OwnerHashes());
            if (!ownerUnchanged) errorText = (errorText ?? "") + " Owner key or registry files changed.";
            var result = new
            {
                ok = errorText is null && ownerUnchanged,
                assertions = Passed.Count, passed = Passed, error = errorText,
                ownerFilesUnchanged = ownerUnchanged, ownerFilesChecked = ownerBefore.Count,
                productionSchoolDataAccessed = false, realPublisherRequests = 0, actualScm = false,
                realWindowsDpapi = true, physicalSecondComputerTested = false,
                setupUserInterfaceTested = false, nativeStartupGateTested = true, nativeApprovalViewTested = false,
                subscriptionJavascriptSuiteIncluded = false,
                utc = DateTimeOffset.UtcNow
            };
            File.WriteAllText(Path.Combine(run, "application-approval481-result.json"), JsonSerializer.Serialize(result, new JsonSerializerOptions { WriteIndented = true }), new UTF8Encoding(false));
            Console.WriteLine(JsonSerializer.Serialize(new { result.ok, result.assertions, result.ownerFilesUnchanged, resultFile = Path.Combine(run, "application-approval481-result.json") }));
        }
        return errorText is null && ownerUnchanged ? 0 : 1;
    }

    private static async Task<int> Reopen(string home, string school)
    {
        GuardFixture(home); var f = new Fixture481(home, school);
        SchoolStorage.ConfigureFixture481(home);
        var before = Fixture481.TreeHashes(home);
        await SchoolApplicationAuthorization481.EnsureCurrentAsync();
        f.AssertStrictlyAdmitted();
        var unchanged = Fixture481.Equal(before, Fixture481.TreeHashes(home));
        if (!unchanged) throw new InvalidOperationException("Restart verification unexpectedly wrote fixture files.");
        Console.WriteLine(JsonSerializer.Serialize(new { ok = true, processId = Environment.ProcessId, authorizationPrompts = 0, unchanged, dataKeyHash = Fixture481.Hash(f.DataKey) }));
        return 0;
    }

    private static async Task<int> FirstNativeLaunch(string home, string school)
    {
        GuardFixture(home); var f = new Fixture481(home, school); SchoolStorage.ConfigureFixture481(home);
        try { await SchoolApplicationAuthorization481.EnsureCurrentAsync(); }
        catch (SchoolApplicationApprovalRequired481 pending)
        {
            if (pending.Root != f.Root || pending.School != school || pending.SavedCode is not null)
                throw new InvalidDataException("Unexpected first native approval request.");
            Console.WriteLine(JsonSerializer.Serialize(new { ok = true, processId = Environment.ProcessId, applicationApprovalRequests = 1, setupApprovalRequests = 0 }));
            return 0;
        }
        throw new InvalidOperationException("An unapproved fresh installation did not reach the unified native application gate.");
    }

    private static async Task<int> RetryPending(string home, string school)
    {
        GuardFixture(home); var f = new Fixture481(home, school);
        SchoolStorage.ConfigureFixture481(home);
        var pending = ReadPending(f);
        await Apply(f, pending.Context, pending.Code);
        if (SchoolApplicationAuthorization481.ResumePending481(f.Root, f.Data, f.DeviceHome) is not null)
            throw new InvalidOperationException("Completed receipt remained pending.");
        await SchoolApplicationAuthorization481.EnsureCurrentAsync();
        f.AssertStrictlyAdmitted();
        Console.WriteLine(JsonSerializer.Serialize(new { ok = true, processId = Environment.ProcessId, reusedProtectedResponse = true, dataKeyHash = Fixture481.Hash(f.DataKey) }));
        return 0;
    }

    private static (SchoolApplicationAuthorization481.Context Context, string Code) ReadPending(Fixture481 fixture)
    {
        var pending = SchoolApplicationAuthorization481.ResumePending481(fixture.Root, fixture.Data, fixture.DeviceHome)
            ?? throw new InvalidOperationException("The production coordinator did not preserve a pending response.");
        return (pending.Context, pending.Code);
    }

    private static async Task FreshAndRestart(string run)
    {
        var f = new Fixture481(Path.Combine(run, "fresh-blank")); await f.ReserveAsync();
        var ownerFile = Path.Combine(f.Root, "Provisioning449", "owner.dpapi"); var ownerHash = Fixture481.Hash(ownerFile);
        Check(!Directory.Exists(Path.Combine(f.Root, "HostAuthorization476")), "Fresh reservation and continuation require no administrator signature or synthetic host admission.");
        Reject(() => SchoolInstallationProof476.AssertRuntimeSchool(f.Root, f.SchoolId), "Preparation alone still cannot start an unapproved service.");
        Reject(() => SchoolInstallationProof476.AssertClientOwnership(f.Client), "Preparation alone cannot open managed business data.");
        var first = await Fixture481.ChildAsync("--pending", f.Home, f.SchoolId);
        Check(first.GetProperty("applicationApprovalRequests").GetInt32() == 1, "The production native startup gate requests one application approval on first launch.");
        var context = Request(f); var parsed = SchoolAppApproval481.ParseRequest(context.Request);
        Check(parsed.RequiresHost && parsed.Host is not null && parsed.SchoolId == f.SchoolId, "First app request carries one school and both existing authorization scopes.");
        Check(parsed.Host!.Scope == "school-host-device" && parsed.Data.Scope == "school-data-device", "Combined request preserves independently enforced host and data scopes.");
        Reject(() => SchoolDataBinding476.AssertAdmitted(context.Data, f.SchoolId), "Empty freshly prepared data is not implicitly admitted before the app response.");
        var requestAgain = Request(f); var parsedAgain = SchoolAppApproval481.ParseRequest(requestAgain.Request);
        Check(parsedAgain.HostRequest == parsed.HostRequest && parsedAgain.DataRequest == parsed.DataRequest, "Retrying the initial request reuses both protected private identities.");
        var dataHash = Fixture481.Hash(f.DataKey); var code = OwnerFixtureSigner481.SignApplication(context.Request);
        await Apply(f, context, code); f.AssertStrictlyAdmitted();
        var installed = SchoolDataBinding476.Ensure(f.Data, f.DeviceHome, null, f.SchoolId);
        SchoolDataBinding476.RequireHostedDraft693(installed, f.Root, Fixture481.OtherSchool);
        Reject(() => SchoolDataBinding476.AssertAdmitted(installed, Fixture481.OtherSchool), "Draft access cannot mount a school.");
        var recovered = Path.Combine(f.Home, "verified-archive693");
        Directory.CreateDirectory(recovered);
        File.WriteAllText(Path.Combine(recovered, "school-management-v1393.json"),
            JsonSerializer.Serialize(new { settings = new { schoolCode = Fixture481.OtherSchool } }));
        SchoolDataBinding476.BindVerifiedArchive693(installed, f.Root, recovered, Fixture481.OtherSchool);
        var resumed = SchoolDataBinding476.Ensure(recovered, f.DeviceHome, null, f.SchoolId);
        SchoolDataBinding476.AssertAdmitted(resumed, Fixture481.OtherSchool);
        SchoolDataBinding476.AssertAdmitted(resumed, f.SchoolId);
        Check(true, "Verified archive resumes the same SAPP installation without a second approval.");
        Check(Fixture481.Hash(ownerFile) == ownerHash && Fixture481.Hash(f.DataKey) == dataHash, "One successful app response preserves reservation owner and data private key bytes.");
        await Apply(f, context, code);
        Check(Fixture481.Hash(ownerFile) == ownerHash && Fixture481.Hash(f.DataKey) == dataHash, "Reapplying an accepted response before data changes remains safe and preserves both keys.");
        var child = await Fixture481.ChildAsync("--reopen", f.Home, f.SchoolId);
        Check(child.GetProperty("ok").GetBoolean() && child.GetProperty("processId").GetInt32() != Environment.ProcessId, "A second process reopens the newly approved empty installation with no new authorization.");
        f.WriteBusiness(includeLock: true, bom: true); var business = f.BusinessHashes();
        child = await Fixture481.ChildAsync("--reopen", f.Home, f.SchoolId);
        Check(child.GetProperty("authorizationPrompts").GetInt32() == 0 && Fixture481.Equal(business, f.BusinessHashes()), "Creating official business data and its historical UTF-8 BOM lock does not re-request approval on restart.");
        f.WriteLock(bom: false); business = f.BusinessHashes();
        child = await Fixture481.ChildAsync("--reopen", f.Home, f.SchoolId);
        Check(child.GetProperty("unchanged").GetBoolean() && Fixture481.Equal(business, f.BusinessHashes()), "BOM-free official lock and existing signed admission remain stable in a fresh process.");
    }

    private static async Task BundleValidation(string run)
    {
        var f = new Fixture481(Path.Combine(run, "invalid-bundles")); await f.ReserveAsync(); f.WriteBusiness();
        var context = Request(f); var code = OwnerFixtureSigner481.SignApplication(context.Request);
        var request = SchoolAppApproval481.ParseRequest(context.Request); var grant = SchoolAppApproval481.Verify(code, context.Request);
        var before = Fixture481.TreeHashes(f.Home); var callbacks = 0;
        Task UnexpectedHost(string r, string g) { callbacks++; throw new InvalidOperationException("Host callback must not run for invalid input."); }
        foreach (var item in new[]
        {
            ("An invalid data signature cannot commit a valid host component.", ChangeEnvelope(code, o => o["dataCode"] = BreakSignature(grant.DataCode))),
            ("An invalid host signature cannot commit a valid data component.", ChangeEnvelope(code, o => o["hostCode"] = BreakSignature(grant.HostCode))),
            ("Swapped valid signed components cannot exchange authorization scopes.", ChangeEnvelope(code, o => { o["hostCode"] = grant.DataCode; o["dataCode"] = grant.HostCode; })),
            ("A school subscription cannot replace either device permit.", ChangeEnvelope(code, o => o["dataCode"] = "SCHL1.public-school-subscription")),
            ("A malformed response cannot commit either authorization.", "SCHAPP481.not-valid-encoded-json")
        })
        {
            await RejectAsync(() => SchoolApplicationAuthorization481.ApplyForCurrentUser481(context, item.Item2, UnexpectedHost), item.Item1);
            Check(callbacks == 0 && Fixture481.Equal(before, Fixture481.TreeHashes(f.Home)), "Rejected response leaves protected state and all school files byte-identical: " + item.Item1);
        }
        Reject(() => SchoolAppApproval481.ParseRequest(ChangeEnvelope(context.Request, o => o["version"] = 999)), "Unknown request-wrapper version is rejected.");
        Reject(() => SchoolAppApproval481.ParseRequest(ChangeEnvelope(context.Request, o => o["purpose"] = "school-host-device")), "A wrapper cannot impersonate a lower-level permit purpose.");
        Reject(() => SchoolAppApproval481.ParseRequest(ChangeEnvelope(context.Request, o => o["extra"] = true)), "Unexpected request-wrapper fields are rejected.");
        var requestParts = context.Request.Split('.'); var raw = Encoding.UTF8.GetString(Decode(requestParts[1]));
        var duplicate = requestParts[0] + "." + Encode(Encoding.UTF8.GetBytes(raw[..^1] + ",\"version\":1}"));
        Reject(() => SchoolAppApproval481.ParseRequest(duplicate), "Duplicate wrapper fields are rejected.");
        Reject(() => SchoolAppApproval481.ParseRequest("SAPP481." + new string('A', 100000)), "Oversized request envelopes are rejected before fixture signing.");
        var otherData = SchoolDeviceGrant476.CreateRequest(Fixture481.OtherSchool, request.Data.DeviceFingerprint, request.Data.DataDigest);
        Reject(() => SchoolAppApproval481.CreateRequest(request.HostRequest, otherData), "Host and data requests cannot name different schools.");
        var fakeHostDigest = SchoolDeviceGrant476.CreateRequest(f.SchoolId, request.Host!.DeviceFingerprint, new string('b', 64), "school-host-device");
        Reject(() => SchoolAppApproval481.CreateRequest(fakeHostDigest, request.DataRequest), "A noncanonical host digest cannot become a combined request.");
        var host = f.HostRequest();
        Reject(() => SchoolInstallationProof476.ApplyHostAuthorization476(f.Root, host, grant.DataCode), "An existing data permit still cannot approve a host outside the wrapper.");
        Reject(() => SchoolDataBinding476.Apply(context.Data, request.DataRequest, grant.HostCode), "An existing host permit still cannot admit a data directory.");
        var clockCode = OwnerFixtureSigner481.SignDevice(SchoolDeviceGrant476.CreateRequest(f.SchoolId, request.Data.DeviceFingerprint, request.Data.DataDigest, "school-license-clock"));
        Reject(() => SchoolAppApproval481.Verify(ChangeEnvelope(code, o => o["dataCode"] = clockCode), context.Request), "Clock-repair permission cannot substitute for data permission.");
        var old = File.ReadAllBytes(f.Business); File.AppendAllText(f.Business, " "); var changed = f.BusinessHashes();
        await RejectAsync(() => Apply(f, context, code), "Business data changed after review invalidates the original response.");
        Check(Fixture481.Equal(changed, f.BusinessHashes()), "Rejected stale request preserves the newer business data.");
        File.WriteAllBytes(f.Business, old);
        await Apply(f, context, code); f.AssertStrictlyAdmitted();
        Check(true, "The unchanged reviewed response succeeds after the exact fixture data is restored.");
    }

    private static async Task InterruptedCommit(string run)
    {
        var f = new Fixture481(Path.Combine(run, "partial-commit")); await f.ReserveAsync(); f.WriteBusiness();
        var context = Request(f); var code = OwnerFixtureSigner481.SignApplication(context.Request);
        var dataKey = Fixture481.Hash(f.DataKey); var business = f.BusinessHashes(); var called = 0;
        await RejectAsync(() => SchoolApplicationAuthorization481.ApplyForCurrentUser481(context, code, (request, grant) =>
        {
            called++;
            SchoolDataBinding476.AssertAdmitted(context.Data, f.SchoolId);
            throw new IOException("Synthetic interruption after protected data commit and before host commit.");
        }), "An interrupted host completion is reported without discarding the authorized data component.");
        Check(called == 1 && File.Exists(f.Stamp) && File.Exists(f.Ledger), "The production coordinator invokes host completion only after its data pair is committed.");
        Reject(() => SchoolInstallationProof476.AssertRuntimeSchool(f.Root, f.SchoolId), "Partial data commit never activates the unapproved host.");
        Reject(() => SchoolInstallationProof476.AssertClientOwnership(f.Client), "Partial data commit cannot open the managed application.");
        Check(Fixture481.Hash(f.DataKey) == dataKey && Fixture481.Equal(business, f.BusinessHashes()), "Interrupted admission preserves school, outbox, clock and device-key bytes.");
        var pendingPath = Directory.EnumerateFiles(Path.Combine(f.DeviceHome, "application-approvals481"), "*.dpapi").Single();
        var receipt = File.ReadAllBytes(pendingPath); var damaged = receipt.ToArray(); damaged[damaged.Length / 2] ^= 1;
        File.WriteAllBytes(pendingPath, damaged);
        Reject(() => SchoolApplicationAuthorization481.ResumePending481(f.Root, f.Data, f.DeviceHome), "A damaged protected pending response is refused without inventing a replacement authorization.");
        Check(Fixture481.Equal(business, f.BusinessHashes()), "An unreadable pending response never rewrites school or outbox data.");
        File.WriteAllBytes(pendingPath, receipt);
        var child = await Fixture481.ChildAsync("--retry", f.Home, f.SchoolId);
        Check(child.GetProperty("ok").GetBoolean() && child.GetProperty("reusedProtectedResponse").GetBoolean(), "Another process completes the protected pending response without a second administrator code.");
        f.AssertStrictlyAdmitted();
        Check(Fixture481.Hash(f.DataKey) == dataKey && Fixture481.Equal(business, f.BusinessHashes()), "Partial-commit recovery keeps the original private identity and business data.");
    }

    private static async Task InterruptedDataPair(string run)
    {
        var f = new Fixture481(Path.Combine(run, "interrupted-data-pair")); await f.ReserveAsync(); f.WriteBusiness();
        var context = Request(f); var code = OwnerFixtureSigner481.SignApplication(context.Request);
        var business = f.BusinessHashes(); var dataKey = Fixture481.Hash(f.DataKey); var called = 0;
        // This empty synthetic directory makes the production atomic stamp
        // rename fail after its external ledger is written. No ACL, service or
        // real school directory is modified to inject the interrupted write.
        Directory.CreateDirectory(f.Stamp);
        await RejectAsync(() => SchoolApplicationAuthorization481.ApplyForCurrentUser481(context, code, (r, g) =>
        { called++; return CommitHost(f, r, g); }), "Failure between the two data metadata writes leaves a recoverable pending response.");
        Check(called == 0 && File.Exists(f.Ledger) && !File.Exists(f.Stamp), "An incomplete data pair cannot invoke host activation.");
        Reject(() => SchoolInstallationProof476.AssertRuntimeSchool(f.Root, f.SchoolId), "An interrupted data-pair commit leaves the service authorization closed.");
        Check(Fixture481.Equal(business, f.BusinessHashes()) && Fixture481.Hash(f.DataKey) == dataKey, "An interrupted stamp write preserves business and private identity bytes.");
        Directory.Delete(f.Stamp, recursive: false);
        var child = await Fixture481.ChildAsync("--retry", f.Home, f.SchoolId);
        Check(child.GetProperty("ok").GetBoolean(), "A fresh process repairs the incomplete data pair using the already protected response.");
        f.AssertStrictlyAdmitted();
        Check(Fixture481.Equal(business, f.BusinessHashes()) && Fixture481.Hash(f.DataKey) == dataKey, "Data-pair retry requires no reset, new key, data deletion or second owner issuance.");
    }

    private static async Task InterruptedRuntimeContinuation(string run)
    {
        var f = new Fixture481(Path.Combine(run, "runtime-continuation")); await f.ReserveAsync(); f.WriteBusiness();
        var context = Request(f); var code = OwnerFixtureSigner481.SignApplication(context.Request);
        await RejectAsync(() => SchoolApplicationAuthorization481.ApplyForCurrentUser481(context, code, async (request, grant) =>
        {
            await CommitHost(f, request, grant);
            throw new IOException("Synthetic runtime continuation failure after the host permit committed.");
        }), "A post-host runtime-continuation failure remains pending even though both grants are valid.");
        f.AssertStrictlyAdmitted();
        Check(SchoolApplicationAuthorization481.ResumePending481(f.Root, f.Data, f.DeviceHome) is not null, "The completed host grant does not erase an unfinished runtime continuation.");
        // Simulate an independently updated but legitimate reviewed data file:
        // a new data-only request must not lose the earlier runtime obligation.
        File.AppendAllText(f.Business, " "); var business = f.BusinessHashes();
        var dataOnly = Request(f, hostRequired: false); var dataCode = OwnerFixtureSigner481.SignApplication(dataOnly.Request);
        var callbacks = 0;
        await RejectAsync(() => SchoolApplicationAuthorization481.ApplyForCurrentUser481(dataOnly, dataCode, (_, _) =>
        {
            callbacks++;
            throw new IOException("Synthetic runtime retry still unavailable.");
        }), "A newer data-only response retains and retries the unfinished host/runtime continuation.");
        Check(callbacks == 1 && SchoolApplicationAuthorization481.ResumePending481(f.Root, f.Data, f.DeviceHome) is not null,
            "Runtime continuation is invoked and remains pending after another failed retry.");
        var child = await Fixture481.ChildAsync("--retry", f.Home, f.SchoolId);
        Check(child.GetProperty("ok").GetBoolean() && Fixture481.Equal(business, f.BusinessHashes()),
            "A fresh process finishes the preserved runtime continuation using the saved data-only response.");
    }

    private static async Task LegacyAndStaleLedger(string run)
    {
        var f = new Fixture481(Path.Combine(run, "legacy-pair")); await f.ReserveAsync(); f.WriteBusiness();
        var host = f.HostRequest(); SchoolInstallationProof476.ApplyHostAuthorization476(f.Root, host, OwnerFixtureSigner481.SignDevice(host.Request));
        var old = SchoolDataBinding476.Ensure(f.Data, f.DeviceHome, null, f.SchoolId); SchoolDataBinding476.AssertAdmitted(old, f.SchoolId);
        Fixture481.PrepareChildRuntime(f.Home);
        var before = Fixture481.TreeHashes(f.Home);
        var child = await Fixture481.ChildAsync("--reopen", f.Home, f.SchoolId);
        Check(child.GetProperty("ok").GetBoolean() && Fixture481.Equal(before, Fixture481.TreeHashes(f.Home)), "A valid 476-480 original-host admission and host grant reopen unchanged.");
        var dataOnly = Request(f, hostRequired: false); var dataOnlyCode = OwnerFixtureSigner481.SignApplication(dataOnly.Request);
        Check(!SchoolAppApproval481.ParseRequest(dataOnly.Request).RequiresHost, "An already approved host can request only the missing data authorization in one app workflow.");
        var grant = SchoolAppApproval481.Verify(dataOnlyCode, dataOnly.Request);
        var hostCode = OwnerFixtureSigner481.SignDevice(host.Request);
        Reject(() => SchoolAppApproval481.Verify(ChangeEnvelope(dataOnlyCode, o => o["hostCode"] = hostCode), dataOnly.Request), "A data-only request cannot silently introduce an unrequested host permit.");
        var hostCallbacks = 0;
        await SchoolApplicationAuthorization481.ApplyForCurrentUser481(dataOnly, dataOnlyCode, (_, _) => { hostCallbacks++; return Task.CompletedTask; });
        Check(hostCallbacks == 0, "A data-only admission does not invoke host completion or require a second host permit.");
        var ledgerBytes = File.ReadAllBytes(f.Ledger); var oldData = f.Data + "-previous-synthetic-copy";
        Directory.Move(f.Data, oldData); f.WriteBusiness(); var business = f.BusinessHashes();
        Reject(() => SchoolDataBinding476.Ensure(f.Data, f.DeviceHome, null, f.SchoolId), "A reused path with an old external ledger and missing stamp is not silently admitted.");
        Check(File.Exists(f.Ledger) && File.ReadAllBytes(f.Ledger).SequenceEqual(ledgerBytes) && Fixture481.Equal(business, f.BusinessHashes()), "Stale path-ledger refusal preserves all existing data and evidence.");
        var repair = Request(f, hostRequired: false); var repairCode = OwnerFixtureSigner481.SignApplication(repair.Request);
        await Apply(f, repair, repairCode); f.AssertStrictlyAdmitted();
        Check(Directory.EnumerateFiles(Path.GetDirectoryName(f.Ledger)!, Path.GetFileName(f.Ledger) + ".before-*").Any(p => File.ReadAllBytes(p).SequenceEqual(ledgerBytes)), "Explicit same-path repair preserves the previous external ledger backup.");
        child = await Fixture481.ChildAsync("--reopen", f.Home, f.SchoolId);
        Check(child.GetProperty("ok").GetBoolean() && Fixture481.Equal(business, f.BusinessHashes()) && Directory.Exists(oldData), "Same-path reinstall opens after one app grant without deleting either business-data copy.");
    }

    private static async Task CopiedData(string run)
    {
        var source = new Fixture481(Path.Combine(run, "copy-source")); await source.ReserveAsync(); source.WriteBusiness();
        var sourceContext = Request(source); var sourceCode = OwnerFixtureSigner481.SignApplication(sourceContext.Request);
        await Apply(source, sourceContext, sourceCode);
        var copy = new Fixture481(Path.Combine(run, "copy-new-identity")); await copy.ReserveAsync();
        Fixture481.CopyTree(source.Data, copy.Data); var business = copy.BusinessHashes();
        Reject(() => SchoolDataBinding476.Ensure(copy.Data, copy.DeviceHome, null), "Copied SchoolData and stamp are rejected for another protected device identity.");
        Reject(() => SchoolInstallationProof476.AssertRuntimeSchool(copy.Root, copy.SchoolId), "A new unapproved host does not inherit service authority from copied data.");
        var context = Request(copy);
        await RejectAsync(() => Apply(copy, context, sourceCode), "A previously approved app response cannot authorize new host or data fingerprints.");
        Check(Fixture481.Equal(business, copy.BusinessHashes()), "Rejected copied data retains every business and outbox byte.");
        var code = OwnerFixtureSigner481.SignApplication(context.Request); await Apply(copy, context, code);
        var child = await Fixture481.ChildAsync("--reopen", copy.Home, copy.SchoolId);
        Check(child.GetProperty("ok").GetBoolean() && Fixture481.Equal(business, copy.BusinessHashes()), "A new explicit combined owner response authorizes only the reviewed destination identity.");
        var other = new Fixture481(Path.Combine(run, "other-school"), Fixture481.OtherSchool); await other.ReserveAsync(); other.WriteBusiness();
        var otherContext = Request(other); var otherBefore = Fixture481.TreeHashes(other.Home);
        await RejectAsync(() => Apply(other, otherContext, code), "An approved response cannot be reused by another school.");
        Check(Fixture481.Equal(otherBefore, Fixture481.TreeHashes(other.Home)), "Another-school rejection does not write metadata or business files.");
    }

    private static void ClockRegression()
    {
        var now = DateTimeOffset.Parse("2026-11-02T12:00:00Z");
        Check(SchoolLicenseClock476.Effective(null, now) == now, "First protected license observation remains current UTC.");
        Check(SchoolLicenseClock476.Effective(now.ToString("O"), now.AddMinutes(1)) == now.AddMinutes(1), "License clock still advances normally.");
        Check(SchoolLicenseClock476.Effective(now.ToString("O"), now.AddMinutes(-4)) == now, "Minor time correction never lowers the observed subscription clock.");
        var rejected = false; try { SchoolLicenseClock476.Effective(now.ToString("O"), now.AddMinutes(-6)); } catch (SchoolLicenseClockException476) { rejected = true; }
        Check(rejected, "A rollback beyond five minutes remains rejected independently of app admission.");
    }
}
