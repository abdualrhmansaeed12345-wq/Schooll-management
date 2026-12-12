using System.Data;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using System.Text.RegularExpressions;
using Npgsql;
using SchoolManagement.SyncApi.Infrastructure;

namespace SchoolManagement.SyncApi.Services;

internal sealed partial class NativeSyncService(Database database, NativeRules rules, IConfiguration configuration)
{
    private sealed record Actor(string SchoolId, string SchoolName, long Revision, JsonObject User, bool Admin, string TokenHash)
    { internal string UserId => User["id"]!.ToString(); internal string CredentialVersion375 { get; init; } = ""; }
    // Device-local permission follows credential authentication; it never replaces
    // or reveals the school's shared token. Password/key changes revoke it.
    private static string ManagerCredential375(Actor actor, JsonObject request, bool legacyUsername = false)
    {
        var installation = Text(request,"installationId");
        if (!actor.Admin || installation.Length is < 12 or > 256 || actor.CredentialVersion375.Length == 0) return "";
        var payload = (legacyUsername
            ? new JsonArray("manager-device375",actor.SchoolId,actor.UserId,Text(actor.User,"username").Trim().ToLowerInvariant(),installation,actor.CredentialVersion375)
            : new JsonArray("manager-device720",actor.SchoolId,actor.UserId,installation,actor.CredentialVersion375)).ToJsonString();
        return "MG375-" + Convert.ToHexString(System.Security.Cryptography.HMACSHA256.HashData(
            Encoding.UTF8.GetBytes(actor.TokenHash),Encoding.UTF8.GetBytes(payload))).ToLowerInvariant();
    }
    private static bool ManagerCredentialValid375(Actor actor, JsonObject request)
    {
        var supplied = Text(request,"managerCredential375"); var expected = ManagerCredential375(actor,request);
        return expected.Length > 0 && supplied.Length == expected.Length &&
            (Hashing.FixedEqualsText(supplied,expected) || Hashing.FixedEqualsText(supplied,ManagerCredential375(actor,request,legacyUsername:true)));
    }
    private static string Text(JsonNode? node, string key) => node?[key]?.ToString() ?? "";
    private static long Number(JsonNode? node, string key, long fallback = 0) => long.TryParse(Text(node, key), out var n) ? n : fallback;
    private static bool Yes(JsonNode? node, string key) => Text(node, key).Equals("true", StringComparison.OrdinalIgnoreCase);
    private static JsonElement Element(JsonNode node) => JsonSerializer.SerializeToElement(node);
    private static NpgsqlCommand Command(NpgsqlConnection db, NpgsqlTransaction tx, string sql, params (string Name, object Value)[] args)
    {
        SyncPerformance425.Count("db_commands_created");
        var cmd = db.CreateCommand(); cmd.Transaction = tx; cmd.CommandText = sql;
        foreach (var (name, value) in args) cmd.Parameters.AddWithValue(name, value); return cmd;
    }
    private static bool IsAdmin(JsonObject user)
    {
        if(TailorRole568(user))return false;
        // A manager assigned to one branch cannot download the whole school.
        if (Text(user,"branchId").Length > 0 && !Yes(user,"isFullAdmin") && !Text(user,"username").Equals("admin",StringComparison.OrdinalIgnoreCase)) return false;
        var role = Regex.Replace(Text(user, "role").Replace('أ','ا').Replace('إ','ا').Replace('آ','ا').Replace('ة','ه'), "[\\s_-]", "").ToLowerInvariant();
        return Yes(user, "isFullAdmin") || new[] { "admin", "manager", "schoolmanager", "مدير", "مديرالنظام", "مديرالمدرسة", "مديرالمدرسه" }.Contains(role);
    }
    private static bool IsPortal(JsonObject user)
    {
        var role = Regex.Replace(Text(user, "role").Replace('أ','ا').Replace('إ','ا').Replace('آ','ا').Replace('ة','ه'), "[\\s_-]", "").ToLowerInvariant();
        return new[] { "parent", "guardian", "student", "teacher", "classhead", "driver", "سائق", "tailor", "خياط", "الخياط", "وليالامر", "وليامر", "طالب", "معلم", "مدرس", "رئيسالفصل", "رئيسفصل", "ريسالفصل", "ريسفصل" }.Contains(role);
    }
    private static bool PasswordMatches(string salt,string hash,string password) => Hashing.PasswordMatches(salt,hash,password);
    private async Task<Actor> AuthenticateAsync(NpgsqlConnection db, NpgsqlTransaction tx, JsonObject request, bool write, CancellationToken ct, bool requireToken = true)
    {
        using var authenticationTiming425=SyncPerformance425.Measure("auth");
        var schoolId = Text(request, "schoolId").Trim().ToUpperInvariant();
        var username = (Text(request,"adminUsername").Length>0?Text(request,"adminUsername"):Text(request,"username")).Trim().ToLowerInvariant();
        var password = Text(request,"adminPassword").Length>0?Text(request,"adminPassword"):Text(request,"password");
        if (schoolId.Length == 0 || username.Length == 0 || password.Length == 0 || password.Length > 1024)
            throw new ApiProblemException(403, "LOGIN_FAILED", "تحقق من رمز المدرسة وبيانات الحساب.");
        // Lock first, then read credentials in a new READ COMMITTED statement.
        // Joining before a blocking lock can retain an obsolete account snapshot.
        if (write)
        {
            using var lockTiming425=SyncPerformance425.Measure("school_lock");
            await using var schoolLock = Command(db,tx,"SELECT id FROM schools WHERE id=@school FOR UPDATE",("school",schoolId));
            await schoolLock.ExecuteScalarAsync(ct);
        }
        await using var cmd = Command(db, tx, "SELECT s.name,s.current_revision,s.token_hash,s.document_storage_version,a.password_salt,a.password_hash,a.payload::text FROM schools s JOIN school_accounts a ON a.school_id=s.id WHERE s.id=@school AND a.username_normalized=@username AND a.active=true", ("school", schoolId), ("username", username));
        Actor actor;
        await using (var reader = await cmd.ExecuteReaderAsync(ct))
        {
            if (!await reader.ReadAsync(ct)) throw new ApiProblemException(403, "LOGIN_FAILED", "تحقق من رمز المدرسة وبيانات الحساب.");
            var salt = reader.GetString(4); var hash = reader.GetString(5);
            bool matches425;using(SyncPerformance425.Measure("password"))matches425=PasswordMatches(salt,hash,password);
            if (!matches425)
                throw new ApiProblemException(403, "LOGIN_FAILED", "تحقق من رمز المدرسة وبيانات الحساب.");
            if (reader.GetInt32(3) != 1) throw new ApiProblemException(409, "ROW_STORAGE_NOT_MIGRATED", "يجب نقل المدرسة وإقراراتها إلى تخزين السجلات قبل المزامنة.");
            var user = JsonNode.Parse(reader.GetString(6)) as JsonObject ?? throw new InvalidDataException("Account payload invalid.");
            actor = new(schoolId, reader.GetString(0), reader.GetInt64(1), user, IsAdmin(user), reader.GetString(2))
            { CredentialVersion375 = Hashing.Sha256Hex(salt + "|" + hash + "|" + Text(user,"sessionVersion")) };
        }
        var expectedActor = Text(request,"expectedActorId720");
        if (expectedActor.Length > 0 && !string.Equals(expectedActor,actor.UserId,StringComparison.Ordinal))
            throw new ApiProblemException(403,"LOGIN_FAILED","لا تطابق بيانات الدخول الحساب المنفذ للعملية.");
        if (PersonalDevice680(actor.User))
            await RequirePersonalDevice680Async(db,tx,actor,request,ct);
        if (!actor.Admin) await RequireAnnualStaff594Async(db, tx, actor, ct);
        if (requireToken && actor.Admin && !SchoolSecurityKeyValid509(actor.TokenHash, Text(request, "token")) && (Yes(request,"verifySchoolKey425") || !ManagerCredentialValid375(actor,request)))
            throw new ApiProblemException(403, "SCHOOL_TOKEN_INVALID", "رمز أمان المدرسة غير صحيح.");
        return actor;
    }
    private static void RequireAdmin(Actor actor)
    { if (!actor.Admin) throw new ApiProblemException(403, "FULL_ADMIN_REQUIRED", "هذا المسار متاح لمدير المدرسة الكامل فقط."); }

    internal async Task<object> ExecuteAsync(JsonObject request, CancellationToken ct)
    {
        if (!configuration.GetValue("NativeApi:Enabled", false)) throw new ApiProblemException(503, "NATIVE_API_NOT_ENABLED", "خدمة ASP.NET الجديدة لم تفعل بعد اكتمال النقل.");
        var action = Text(request, "action");
        if (action == "register_school") return await RegisterSchoolAsync(request,ct);
        if (action == "hosted_register489") return await RegisterHostedSchool489Async(request,ct);
        if (action == "hosted_recovery577") return await HostedDisasterRecovery577Async(request,ct);
        if (action is "reset_device_binding" or "device_access_request" or "device_access_mine" or "device_access_review" or "device_access_decide")
            return await DeviceAccess357Async(request, ct);
        if (action is "device_access_list509" or "device_access_revoke509" or "device_access_recovery509")
            return await LinkedDevices509Async(request, ct);
        if (action == "account_route") return await AccountRouteAsync(request,ct);
        if (action is "recovery_begin678" or "recovery_finish678") return await RecoverAccount678Async(request,ct);
        if (action == "change_password") return await ChangePassword387Async(request,ct);
        if (action is "recovery_email_begin621" or "recovery_email_verify621") return await RecoveryEmail621Async(request,ct);
        if (action is "change_school_id" or "change_school_token") return await ChangeIdentity424Async(request,ct);
        if (action == "security_settings") return await SecurityPolicyAsync(request,ct);
        if (action == "device_binding_status") return await DevicePolicy508Async(request,ct);
        if (action is "license_get417" or "license_install417") return await SchoolLicense499Async(request,ct);
        if (action is "health" or "status")
        {
            await database.VerifySchemaAsync(ct);
            await using var healthDb = await database.OpenAsync(ct);
            await using var check = healthDb.CreateCommand();
            check.CommandText = "SELECT NOT pg_is_in_recovery() AND current_setting('transaction_read_only')='off' AND bool_and(has_table_privilege(current_user,name,'INSERT') AND has_table_privilege(current_user,name,'UPDATE') AND has_table_privilege(current_user,name,'DELETE')) FROM unnest(ARRAY['schools','school_accounts','school_documents','school_records','school_collections','native_operations','native_changes','native_parts','native_transactions','native_devices','native_registrations']) AS tables(name)";
            var writable = await check.ExecuteScalarAsync(ct) is true;
            if (!writable) throw new ApiProblemException(503,"STORAGE_NOT_WRITABLE","قاعدة المزامنة لا تسمح بالكتابة؛ لم تُرسل بيانات المدرسة.");
            var hostedEndpoint489 = HostedSchoolInvitations489.ConfiguredEndpoint(configuration,false);
            var registrationEnabled = configuration.GetValue("NativeApi:HostedRegistration489Enabled",false);
            var hostedRegistration489Enabled = registrationEnabled && hostedEndpoint489.Length>0 && await HostedSchoolInvitations489.SchemaWritableAsync(healthDb,ct);
            var dedicated = configuration.GetValue("NativeApi:MaxRegisteredSchools",100)==1 && !configuration.GetValue("SchoolDirectory:Enabled",false);
            var hostedRecovery679Reason = !registrationEnabled ? "registration" : hostedEndpoint489.Length==0 ? "endpoint" :
                !hostedRegistration489Enabled ? "database" : !dedicated ? "scope" : "";
            return new { ok = true, apiVersion = "ASP-338", runtime = "ASP.NET Core", storage = "PostgreSQL", operationDeltaVersion = 1, syncAckVersion = 317, syncPayloadFragmentVersion = 1,
                status = "READY", actorBinding720Version = 1, multiTenant = true, storageWritable = writable, registrationReplay709Version = 1, uniformReplay710Version = 1, gradeInputReplayVersion = 1, hostedPrimary489Version = 1, hostedRegistration489Enabled, hostedEndpoint489, hostedRecovery578Version = 1, hostedRecoveryTransfer676Version = 1, hostedRecoveryLarge726Version=1, hostedRecoveryNative579Version = 1, branchDelete580Version = 1, hostedRecovery679Reason, hostedRecovery679MinTokenLength = 10, hostedRecovery578Ready = hostedRecovery679Reason.Length==0, credentialFirstLogin508Version = 1, credentialFirstLogin508Enabled = CredentialFirstLogin508Enabled(Text(request,"schoolId")), definitionScope452Version = 1, yearProtectedRoleAlias448Version = 1, portalFamilyScope431Version = 1, gradeImportPartition431Version = 1, financialDocument431Version = 1, admissionIdentity431Version = 1, yearReplay431Version = 1, financialReplay431Version = 1, encodedBookIdentity431Version = 1, portalActorScope429Version = 1, bookDistributionIdentity429Version = 1, feeInvoiceBatch429Version = 1, managerCredential375Version = 1, passwordKdf387Version = 1, managerImportedGrade387Version = 1,
                syncUsageMetadataVersion = 1, signedLicenseMirror421Version = 1, syncPerformance419Version = 1, financialRecordScope423Version = 1, financialPaymentScope424Version = 1, managerFirstDeviceKey424Version = 1, explicitManagerKey425Version = 1, pendingTokenRotation426Version = 1, identityFieldUpdates426Version = 1, compactBootstrap426Version = 1, paymentDuplicate427Version = 1, publicationNotice427Version = 1, invoiceMirrorReplay426Version = 1, gradePublicationScope425Version = 1, performanceTimings425Version = 1, schoolIdentity424Version = 1, teacherRequestNotice424Version = 1, gradeWorkflow326 = 1, gradeBatch336 = 1, gradePolicyScopes326 = 1, recordStorageVersion = 1,
                schoolRegistrationVersion = 1, accountAccessVersion = 2, syncDeviceCommandVersion = 1, deviceReset360Version = 1, portalBanks360Version = 1, gradeBatchScopes360Version = 1, gradeBatchMemory364Version = 1, gradeApprovalMemory365Version = 1, deviceAccess357Version = 1, firstLoginBinding357Version = 1, stockDerived358Version = 1, emptyGradeAudit358Version = 1, fundAudit359Version = 1,
                portalPayment361Version = 1, portalPayroll361Version = 1, portalOperations362Version = 1, pagedBootstrap373Version = 1, yearCreationScope389Version = 1, portalCapability367Version = 1, gradeSubmitMemory371Version = 1, portalAckOnly371Version = 1, portalConditional403Version = 1, gradeWorkflowReplay369Version = 1, gradeAuditMemory369Version = 1, gradeDecisionCompact374Version = 1, branchContracts415Version = 1, gradeApprovalNotice416Version = 1, schoolRegistrationEnabled = configuration.GetValue("NativeApi:AllowSchoolRegistration",false), staffImportMirrorVersion = 1,
                academicIdentity526Version = 1, academicAssignmentVersion = 1, financialAccountDefinitionsVersion = 1, rejectedGuardRecoveryVersion = 1, financialContracts346Version = 1, emptyLicenseBinding514Version = 1, currencyMutation514Version = 1, schoolSecurityKey517Version = 1, financialDateBounds517Version = 1, financialReversalBookkeeping517Version = 1, schoolMetadata347Version = 1, atomicAuditCohort348Version = 1, atomicAttendanceCohort492Version = 1, preparedAuditCohort455Version = 1, scopedDelta349Version = 1, yearClose349Version = 1, managementRegistration392Version = 1, partnerDistribution392Version = 1, freeBookDelivery392Version = 1, inventoryCatalog495Version = 1, inventoryBookReceipt495Version = 1, paymentExtra393Version = 1, gradeImportScope393Version = 1, termImportRead394Version = 1, yearComparison394Version = 1, registrationReplay395Version = 1, registrationUpdate396Version = 1, registrationRevision397Version = 1, registrationEcho398Version = 1, registrationPortal399Version = 1, academicScope401Version = 1, legacyPeriodTimes401Version = 1, financialPeriod401Version = 1, yearLifecycleScope391Version = 1, registrationPeriod391Version = 1, yearCreation388Version = 1, academicGradeMigration349Version = 1, recordGuardRecovery349Version = 1, academicDefinitions349Version = 1, portalScope350Version = 1, operationRecovery350Version = 1, portalFinance355Version = 1,
                legacyPeriodTimes402Version = 1, registrationBatch402Version = 1, accountScope460Version = 1, guardianContactScope460Version = 1, studentDocumentDecision717Version = 1, rejectedRepair461Version = 1, schoolManagerRepair472Version = 1, passwordOnlyLogin461Version = 1, officeOperations403Version = 1, officeConditional403Version = 1,
                staffDayWitness532Version = 1, genderPolicy404Version = 1, salaryAdvance404Version = 1, requestedUpdate404Version = 1, notifications404Version = 1, notificationsConditional404Version = 1, invoiceFeeScope405Version = 1, emptyBranchInit405Version = 1, staffAttendance406Version = 1, portalLocalReplay406Version = 1, syncPerformance407Version = 1,
                signedSchoolGrant499Version = 1, linkedDevices509Version = 1, managerSecurityKey509Version = 1,
                apk503BootstrapCompatibilityVersion = 5,
                apk503PlannerBatch20Version = 1,
                apk503ModuleInitializationVersion = 1,
                apk503SeedPacketBoundaryVersion = 1,
                bootstrapDefinition504Version = 1,
                supportedBootstrapDefinitions504 = BootstrapDefinitionExtensions504.Order().ToArray(),
                supportedEmptyInitializations = EmptyInitializationPaths.Order().ToArray(), supportedNativeRoots = SupportedNativeRoots.Order().ToArray(),
                supportedNativeExtensions = SupportedNativeExtensions.Order().ToArray(), serverTime = DateTimeOffset.UtcNow };
        }
        if (action == "sync_retire461") return await RetireFailed461Async(request,ct);
        if (action == "sync_repair_status461") return await ReadRepair461Async(request,ct);
        if (action == "sync_push") return Yes(request,"atomicAuditCohort348") || Yes(request,"atomicAttendanceCohort492") ? await PushAuditCohortAsync(request,ct) : await PushAsync(request, ct);
        if (action == "portal_sync") return await PortalSyncAsync(request, ct);
        if (action == "office_sync") return await OfficeSync403Async(request, ct);
        if (action == "notifications_subscribe") return await SubscribeNotifications404Async(request, ct);
        if (action == "notifications_poll") return await PollNotifications404Async(request, ct);
        await using var db = await database.OpenAsync(ct);
        var login = action is "account_login" or "login";
        await using var tx = await db.BeginTransactionAsync(login ? IsolationLevel.ReadCommitted : IsolationLevel.RepeatableRead, ct);
        if (action == "ping") {
            await using var exists = Command(db,tx,"SELECT 1 FROM schools WHERE id=@school",("school",Text(request,"schoolId").Trim().ToUpperInvariant()));
            if (await exists.ExecuteScalarAsync(ct) is null) throw new ApiProblemException(404,"SCHOOL_NOT_REGISTERED","المدرسة غير مسجلة على هذا الخادم. أنشئ المساحة أولاً.");
        }
        // Proving an administrator key/grant is read-only and must not queue
        // behind a financial writer. Device binding still locks and rereads
        // credentials under READ COMMITTED before any non-admin write.
        var authorizationRead435 = login && Yes(request,"authorizationOnly");
        var actor = await AuthenticateAsync(db, tx, request, login && !authorizationRead435, ct,requireToken:!login);
        if(authorizationRead435 && (!actor.Admin || SystemAdministrator720(actor.User) && PersonalDevice680(actor.User) && Text(request,"token").Length>0))
            actor = await AuthenticateAsync(db, tx, request, true, ct,requireToken:false);
        // Current login authorizes a device after real password authentication.
        // The grant remains bound to school/account/installation/credential version.
        var passwordOnlyLogin461 = login && PasswordOnlyLogin461(request);
        if (passwordOnlyLogin461) RequireLoginInstallation461(request);
        var managerFirstDeviceKey499Version = login && Number(request,"managerFirstDeviceKey499Version") == 1 ? 1 : 0;
        var credentialFirstLogin508Version = 1;
        var credentialFirstLogin508Enabled = CredentialFirstLogin508Enabled(actor.SchoolId);
        var managerCredential375 = login && actor.Admin && Number(request,"managerCredential375Version") == 1
            && (SchoolSecurityKeyValid509(actor.TokenHash,Text(request,"token")) || !Yes(request,"verifySchoolKey425") && ManagerCredentialValid375(actor,request))
            ? ManagerCredential375(actor,request) : "";
        if (login && actor.Admin) {
            var key = Text(request,"token");
            if (managerCredential375.Length == 0 && (key.Length == 0 || !SchoolSecurityKeyValid509(actor.TokenHash,key))) {
                if (key.Length > 0) throw new ApiProblemException(403,"SCHOOL_ADMIN_KEY_INVALID","رمز أمان المدرسة غير صحيح. بيانات الحساب لم تتغير.");
                await tx.CommitAsync(ct);
                return new { ok=true,schoolId=actor.SchoolId,schoolName=actor.SchoolName,user=actor.User,
                    accountAuthenticated=true,syncAuthorized=false,access="admin-account-only",managerFirstDeviceKey499Version,credentialFirstLogin508Version,credentialFirstLogin508Enabled,adminAccessVersion=2,apiVersion="ASP-337" };
            }
            if (SystemAdministrator720(actor.User) && PersonalDevice680(actor.User))
            {
                // A current grant may reopen an already approved installation. A first
                // binding or a post-reset claim requires the school's original key.
                if (SchoolSecurityKeyValid509(actor.TokenHash,key))
                    await BindDeviceAsync(db,tx,actor,request,ct,true);
                else
                {
                    var (primary,binding)=await ReadDevice357Async(db,tx,actor.SchoolId,actor.UserId,ct);
                    if (Yes(binding,"resetPending360") || !DeviceMatchesRecorded508(actor,primary,binding,DeviceInstallation509(request)))
                        throw new ApiProblemException(403,"SCHOOL_ADMIN_KEY_REQUIRED","أدخل رمز أمان المدرسة لاعتماد هذا الجهاز.");
                }
            }
            if (Yes(request,"authorizationOnly")) {
                await tx.CommitAsync(ct);
                return new { ok=true,schoolId=actor.SchoolId,schoolName=actor.SchoolName,user=actor.User,revision=actor.Revision,
                    accountAuthenticated=true,adminKeyVerified=true,syncAuthorized=true,authorizationOnly=true,actorBinding720Version=1,passwordOnlyLogin461Version=passwordOnlyLogin461?1:0,managerFirstDeviceKey499Version,credentialFirstLogin508Version,credentialFirstLogin508Enabled,managerCredential375Version=1,managerCredential375,adminAccessVersion=2,apiVersion="ASP-337" };
            }
        }
        object result;
        if (action is "admin_bootstrap_page" or "admin_bootstrap_check") { RequireAdmin(actor); result = await ReadBootstrapPage373Async(db,tx,actor,request,ct); }
        else if (action == "online_proof_read") result = await ReadOnlineProof361Async(db,tx,actor,request,ct);
        else if (action == "sync_status") { RequireAdmin(actor); result = await StatusAsync(db, tx, actor, request, ct); }
        else if (action is "sync_pull" or "admin_delta") { RequireAdmin(actor); result = await PullChangesAsync(db, tx, actor, request, ct); }
        else if (action == "ping") { RequireAdmin(actor); result = new { ok = true, schoolId = actor.SchoolId, revision = actor.Revision, serverRevision = actor.Revision, apiVersion = "ASP-337" }; }
        else if (action is "pull" or "download" or "account_login" or "login" or "bootstrap")
        {
            var store = await SchoolDocumentStore.OpenAsync(db, tx, actor.SchoolId, ct);
            JsonObject snapshot;
            JsonNode? responseUser = actor.User;
            JsonObject? deviceBinding = null;
            if (actor.Admin)
            {
                // A capable first-login client can page at the same revision.
                // Keep the authentication reply small instead of making its
                // short deadline include a multi-megabyte school download.
                // Existing non-paged clients retain their 40 MiB contract.
                var exportBudget434 = login && Number(request,"pagedBootstrap373Version") == 1 ? 4L * 1024 * 1024 : 40L * 1024 * 1024;
                try { await store.EnsureExportBudgetAsync(exportBudget434, ct); }
                catch (ApiProblemException problem) when (problem.Code == "PAGED_BOOTSTRAP_REQUIRED" && Number(request,"pagedBootstrap373Version") == 1)
                {
                    var manifest = await BootstrapManifest373Async(db,tx,actor,ct);
                    await tx.CommitAsync(ct);
                    return new { ok=true,schoolId=actor.SchoolId,schoolName=actor.SchoolName,revision=actor.Revision,user=actor.User,
                        accountAuthenticated=true,adminKeyVerified=true,syncAuthorized=true,managerCredential375Version=1,managerCredential375,passwordOnlyLogin461Version=passwordOnlyLogin461?1:0,managerFirstDeviceKey499Version,credentialFirstLogin508Version,credentialFirstLogin508Enabled,adminAccessVersion=2,scoped=false,pagedBootstrap=manifest };
                }
                snapshot = await store.ReadAsync(null, ct);
            }
            else
            {
                if (!IsPortal(actor.User) && !IsOffice403(actor.User)) throw new ApiProblemException(403, "ACCOUNT_SCOPE_NOT_PORTED", "نطاق هذا الدور يجب استكماله قبل تحويل حسابه.");
                // A family account keeps its first device; only an explicit login
                // may claim the primary binding after a manager's reset.
                deviceBinding = await BindDeviceAsync(db, tx, actor, request, ct,login || !ApprovalBoundAccount502(actor.User));
                if (IsPortal(actor.User))
                {
                    var scoped = await ReadPortalAsync(db, tx, actor, ct, profilePhotos598: true);
                    var projected = await rules.RunAsync("project", new() { ["database"] = scoped, ["actor"] = actor.User.DeepClone() }, ct);
                    snapshot = projected["database"]!.AsObject();
                    var sharedFiles=await FamilyFiles701Async(db,tx,actor,projected,"",ct);
                    if(sharedFiles.Count>0)snapshot["studentAttachments292"]=sharedFiles;
                    snapshot["v12"]!["offlineAttendanceLease"]=AttendanceLease362(actor,request);
                    responseUser = projected["user"];
                }
                else
                {
                    RequireOffice403(actor);
                    var projected = await ReadOffice403Async(db, tx, actor, ct);
                    snapshot = projected["database"]!.AsObject();
                    responseUser = projected["user"];
                }
            }
            result = new { ok = true, schoolId = actor.SchoolId, schoolName = actor.SchoolName, revision = actor.Revision, database = snapshot, user = responseUser,
                accountAuthenticated = true, adminKeyVerified = actor.Admin, syncAuthorized = true, adminAccessVersion = 2, passwordOnlyLogin461Version=passwordOnlyLogin461?1:0, managerFirstDeviceKey499Version,credentialFirstLogin508Version,credentialFirstLogin508Enabled,managerCredential375Version=1,managerCredential375,
                officeOperations403Version = IsOffice403(actor.User) ? 1 : 0, officeConditional403Version = IsOffice403(actor.User) ? 1 : 0,
                gradeWorkflow326 = 1, gradeBatch336 = 1, apiVersion = "ASP-337", scoped = !actor.Admin, deviceBinding };
        }
        else throw new ApiProblemException(409, "ACTION_NOT_PORTED", "هذه العملية تحتاج حارسًا متوافقًا قبل تحويلها للخادم الجديد: " + action);
        await tx.CommitAsync(ct); return result;
    }

    private static async Task<object> StatusAsync(NpgsqlConnection db, NpgsqlTransaction tx, Actor actor, JsonObject request, CancellationToken ct)
    {
        if (request["operationIds"] is not JsonArray ids || ids.Count > 50) throw new ApiProblemException(400, "INVALID_STATUS_BATCH", "التحقق محدود بخمسين عملية.");
        var candidateDevices = (request["candidateDevices678"] as JsonArray)?.OfType<JsonValue>()
            .Select(v=>v.TryGetValue<string>(out var id)?id:"").Where(id=>id.Length is >0 and <=200).Take(4).ToHashSet(StringComparer.Ordinal);
        var stored = new Dictionary<string, JsonObject>(StringComparer.Ordinal);
        await using var cmd = Command(db, tx, "SELECT operation_id,status,result_revision,payload_hash,error_code,error_message,retryable,device_id FROM native_operations WHERE school_id=@school AND user_id=@user AND operation_id=ANY(@ids)", ("school", actor.SchoolId), ("user", actor.UserId), ("ids", ids.Select(i => i?.ToString() ?? "").ToArray()));
        await using (var reader = await cmd.ExecuteReaderAsync(ct)) while (await reader.ReadAsync(ct)) stored[reader.GetString(0)] = new() {
            ["operationId"] = reader.GetString(0), ["status"] = reader.GetString(1) == "Prepared" ? "Applied" : reader.GetString(1), ["phase"] = reader.GetString(1), ["revision"] = reader.GetInt64(2), ["payloadHash"] = reader.GetString(3),
            ["errorCode"] = reader.IsDBNull(4) ? null : reader.GetString(4), ["message"] = reader.IsDBNull(5) ? null : reader.GetString(5), ["retryable"] = reader.GetBoolean(6), ["originalDevice678"] = reader.GetString(1)=="Failed" && candidateDevices?.Contains(reader.GetString(7))==true ? reader.GetString(7) : null };
        // The failed final multipart payload was rolled back and is not retained.
        // This is a capability hint only: no generic retry flag or ACK. A new
        // client must prove every original part/hash and the strict definition
        // graph, then durably record its one-shot recovery before any resend.
        foreach(var row in stored.Values.Where(r=>Text(r,"phase")=="Failed"&&Number(r,"revision")==0&&Text(r,"errorCode")=="VALIDATION_SCOPE_TOO_LARGE"&&Text(r,"message")=="نطاق التحقق يحتاج ترحيل حارسه إلى استعلامات سجلات قبل هذه العملية؛ لم تُعتمد تغييرات ناقصة أو يُحمّل الأرشيف كاملًا."))
            row["definitionScope452Version"]=1;
        // Recheck old failed initials/year comparisons using the same ID/hash.
        // The full guards still run; this capability never grants an ACK.
        foreach(var row in stored.Values.Where(YearEmptyInitializationReceipt486))
            { row["retryable"]=true;row["guardRetryVersion346"]=1;row["yearEmptyInitialization486Version"]=1; }
        // Retry the original user/ID/hash through the deterministic stage guard.
        foreach(var row in stored.Values.Where(AcademicStageUnsupportedReceipt463))
            { row["retryable"]=true;row["guardRetryVersion346"]=1;row["academicStageInitialization463Version"]=1; }
        foreach(var row in stored.Values.Where(InventorySettingsUnsupportedReceipt463))
            { row["retryable"]=true;row["guardRetryVersion346"]=1;row["inventorySettings463Version"]=1; }
        // A former unported catalog record may retry its original ID/hash only.
        // The strict shape, actor, audit replay and original business rules run
        // again; this hint neither splits old groups nor treats them as applied.
        // Retry the exact old audit-log append once through the newly ported guard.
        // A resulting business rejection is terminal and is never stamped here.
        foreach(var row in stored.Values.Where(r=>Text(r,"phase")=="Failed"&&Text(r,"status")=="Failed"&&Number(r,"revision")==0&&Text(r,"errorCode")=="DOMAIN_GUARD_NOT_PORTED"&&
            (Text(r,"message")=="حارس هذا النوع من السجلات لم يكتمل بعد؛ العملية المحلية محفوظة: auditLog."||Text(r,"message")=="حارس هذا النوع من السجلات لم يكتمل بعد؛ العملية المحلية محفوظة: v12.auditLog")))
            { row["retryable"]=true;row["guardRetryVersion346"]=1;row["accountLifecycle527Version"]=1; }
        // Only the exact old supplier-witness refusal may be rechecked; the
        // original ID, account, hash and current supplier are verified again.
        foreach(var row in stored.Values.Where(r=>Text(r,"phase")=="Failed"&&Text(r,"status")=="Failed"&&Number(r,"revision")==0&&Text(r,"errorCode")=="BUSINESS_RULE_REJECTED"&&Text(r,"message")=="خياط الزي المدرسي يجب أن يكون مورداً فعالاً مثبتاً في المدرسة."))
            { row["retryable"]=true;row["guardRetryVersion346"]=1;row["uniformSupplierWitness569Version"]=1; }
        // This is a bounded retry hint, never an Applied receipt. The client
        // proves every original part/hash and retries once as the original user.
        // The authoritative replay still rejects altered identities or history.
        foreach(var row in stored.Values.Where(r=>Text(r,"phase")=="Failed"&&Text(r,"status")=="Failed"&&Number(r,"revision")==0&&Text(r,"errorCode")=="BUSINESS_RULE_REJECTED"&&
            (Text(r,"message")=="للطالب قيد أو طلب تسجيل قائم."||Text(r,"message")=="سجل التدقيق لا يطابق هوية المنفذ أو بنيته.")))
            { row["retryable"]=true;row["registrationReplay709Version"]=1; }
        foreach(var row in stored.Values.Where(r=>Text(r,"phase")=="Failed"&&Text(r,"status")=="Failed"&&Number(r,"revision")==0&&
            (Text(r,"errorCode")=="BUSINESS_RULE_REJECTED"&&Text(r,"message")=="طريقة التوفير تخص صنف زي مخزنيًا مستقلاً."||
             Text(r,"errorCode")=="DOMAIN_GUARD_NOT_PORTED"&&Text(r,"message").StartsWith("حارس هذا النوع من السجلات لم يكتمل بعد؛ العملية المحلية محفوظة: inventoryMovements292.",StringComparison.Ordinal))))
            { row["retryable"]=true;row["uniformReplay710Version"]=1; }
        // The original final part was rolled back. Only the owner can
        // prove the entire grade transaction locally. Never advertise
        // this as a general retry or change the stored receipt.
        foreach(var row in stored.Values.Where(r=>Text(r,"phase")=="Failed" && Text(r,"status")=="Failed" &&
            Number(r,"revision",-1)==0 && Text(r,"errorCode")=="RULE_WORK_BUDGET_EXCEEDED" &&
            Text(r,"message")=="تجاوز التحقق حد العمل الآمن؛ العملية محفوظة ولم تُعتمد. مرحلة التحقق: input"))
            row["gradeInputReplayVersion"]=1;
        foreach(var row in stored.Values.Where(InventoryCatalogUnsupportedReceipt495))
            { row["retryable"]=true;row["guardRetryVersion346"]=1;row["inventoryCatalog495Version"]=1; }
        foreach(var row in stored.Values.Where(AttachmentUnsupportedReceipt454))
            { row["retryable"]=true;row["guardRetryVersion346"]=1;row["attachmentGuard454Version"]=1; }
        foreach(var row in stored.Values.Where(ActivityUnsupportedReceipt475))
            { row["retryable"]=true;row["guardRetryVersion346"]=1;row["activityGuard475Version"]=1; }
        foreach(var row in stored.Values.Where(FeeMutationReceipt470))
            { row["retryable"]=true;row["guardRetryVersion346"]=1;row["feeMutation470Version"]=1; }
        foreach(var row in stored.Values.Where(r=>Text(r,"phase")=="Failed"&&Text(r,"status")=="Failed"&&Number(r,"revision")==0&&Text(r,"errorCode")=="BUSINESS_RULE_REJECTED"&&Text(r,"message")=="تعريف الصف يحتاج تدقيقه؛ التهيئة تقبل الصف المشتق المطابق فقط."))
            { row["retryable"]=true;row["guardRetryVersion346"]=1;row["academicIdentity526Version"]=1; }
        foreach(var row in stored.Values.Where(r=>Text(r,"phase")=="Failed"&&Text(r,"status")=="Failed"&&Number(r,"revision")==0&&
            (Text(r,"errorCode")=="BUSINESS_RULE_REJECTED"&&Text(r,"message")=="أثر الحافظة أو الخصم لا يطابق الحساب المتحقق: staffAttendance"||
             Text(r,"errorCode")=="DOMAIN_GUARD_NOT_PORTED"&&Text(r,"message").StartsWith("حارس هذا النوع من السجلات لم يكتمل بعد؛ العملية المحلية محفوظة: examSeats.",StringComparison.Ordinal))))
            { row["retryable"]=true;row["schoolGuard692Version"]=1; }
        foreach(var row in stored.Values.Where(StaffDayWitnessReceipt532))
            { row["retryable"]=true;row["guardRetryVersion346"]=1;row["staffDayWitness532Version"]=1; }
        foreach(var row in stored.Values.Where(YearCurriculumReceipt510))
            { row["retryable"]=true;row["guardRetryVersion346"]=1;row["yearCurriculum510Version"]=1; }
        // An obsolete validation receipt is not an ACK. Ask the existing client
        // to retry the same saved ID/hash/payload through today's full guard.
        // Only these exact errors from repaired guards qualify; authentication,
        // accounting, locks, conflicts and unknown domains remain terminal.
        foreach(var row in stored.Values.Where(r=>Text(r,"phase")=="Failed"&&Number(r,"revision")==0&&Text(r,"errorCode")=="DOMAIN_GUARD_NOT_PORTED"&&Text(r,"message")=="حارس هذا النوع من السجلات لم يكتمل بعد؛ العملية المحلية محفوظة: branches."))
            { row["retryable"]=true;row["emptyBranchInit405Version"]=1; }
        foreach(var row in stored.Values.Where(r=>Text(r,"phase")=="Failed"&&Number(r,"revision")==0&&Text(r,"errorCode")=="PAGED_BOOTSTRAP_REQUIRED"))
            if(Text(row,"message")=="نسخة المدرسة أكبر من ميزانية التنزيل الكامل أو حجمها غير مثبت. يلزم عميل تنزيل السجلات على صفحات؛ لم تُحذف البيانات.")
            { row["retryable"]=true;row["yearCreationScope389Version"]=1;row["yearLifecycleScope391Version"]=1; }
        foreach(var row in stored.Values.Where(r=>Text(r,"phase")=="Failed"&&Number(r,"revision")==0&&Text(r,"errorCode")=="RULE_MEMORY_BUDGET_EXCEEDED"))
            if(new[]{"initialization","year-create-copy","year-create-readiness","year-create-results","year-create-replay","year-create-compare","year-create-structure","year-create-notifications","year-close-readiness","year-close-copy","year-close-replay","year-close-aliases","year-close-compare","year-close-preview","year-close-balances","year-close-inventory","year-close-preview-balances","year-close-preview-inventory","year-close-snapshot","year-close-valuations","year-close-engine","year-close-opening-links","year-close-journal","year-close-activate","year-close-structure"}.Any(phase=>Text(row,"message")=="تجاوزت قراءة بيانات الحساب أو التحقق ميزانية الذاكرة الآمنة؛ لم تُعتمد عملية. مرحلة التحقق: "+phase))
            { row["retryable"]=true;row["yearReplay431Version"]=1; }
        // Only the obsolete property-order rejection can use the existing retry path.
        // New genuine schedule mismatches have a distinct message and remain terminal.
        // Retrying preserves the original id/hash and runs the full business validator.
        foreach(var row in stored.Values.Where(r=>Text(r,"phase")=="Failed"&&Number(r,"revision")==0&&Text(r,"errorCode")=="BUSINESS_RULE_REJECTED"&&Text(r,"message")=="الأقساط الإضافية لا تطابق سياسة الطالب المعتمدة."))
            { row["retryable"]=true;row["guardRetryVersion345"]=1;row["installmentOrder502Version"]=1; }
        foreach(var row in stored.Values.Where(r=>Text(r,"phase")=="Failed"&&Number(r,"revision")==0&&Text(r,"errorCode")=="BUSINESS_RULE_REJECTED"&&Text(r,"message")=="حدد جنس الطالب قبل توزيعه حسب سياسة الطلاب."))
            { row["retryable"]=true;row["admissionIdentity431Version"]=1; }
        // This capability is not the generic guard retry flag or an ACK. A new
        // client must prove the complete saved year transaction and its single
        // protected-role alias, then persist its one-shot recovery marker.
        foreach(var row in stored.Values.Where(r=>Text(r,"phase")=="Failed"&&Number(r,"revision")==0&&Text(r,"errorCode")=="BUSINESS_RULE_REJECTED"&&Text(r,"message")=="إنشاء السنة لا يغير الدرجات أو قرارات اعتمادها أو هوياتها التاريخية."))
            { row["retryable"]=true;row["yearProtectedRoleAlias448Version"]=1; }
        foreach(var row in stored.Values.Where(r=>Text(r,"phase")=="Failed"&&Number(r,"revision")==0&&Text(r,"errorCode")=="DOMAIN_GUARD_NOT_PORTED"))
            if(new[]{"purchaseReturns","studentInvoiceReturns","stockTransfers"}.Any(table=>Text(row,"message")=="حارس هذا النوع من السجلات لم يكتمل بعد؛ العملية المحلية محفوظة: "+table+"."))
            { row["retryable"]=true;row["financialDocument431Version"]=1; }
        foreach(var row in stored.Values.Where(r=>Text(r,"phase")=="Failed"&&Number(r,"revision")==0&&Text(r,"errorCode")=="RULE_MEMORY_BUDGET_EXCEEDED"&&Text(r,"message")=="تجاوزت قراءة بيانات الحساب أو التحقق ميزانية الذاكرة الآمنة؛ لم تُعتمد عملية. مرحلة التحقق: grades"))
            { row["retryable"]=true;row["gradeImportPartition431Version"]=1; }
        foreach(var row in stored.Values.Where(r=>Text(r,"phase")=="Failed"&&Number(r,"revision")==0&&Text(r,"errorCode")=="BUSINESS_RULE_REJECTED"&&Text(r,"message")=="منفذ أو هوية توزيع الكتاب غير صالح."))
            { row["retryable"]=true;row["bookDistributionIdentity429Version"]=1;row["encodedBookIdentity431Version"]=1; }
        foreach(var row in stored.Values.Where(r=>Text(r,"phase")=="Failed"&&Number(r,"revision")==0))
            if(Text(row,"errorCode")=="RULE_MEMORY_BUDGET_EXCEEDED"&&Text(row,"message")=="تجاوزت قراءة بيانات الحساب أو التحقق ميزانية الذاكرة الآمنة؛ لم تُعتمد عملية. مرحلة التحقق: infrastructure" || Text(row,"errorCode")=="BUSINESS_RULE_REJECTED"&&Text(row,"message")=="قيد الشريك لا يطابق العملية: yearId")
            { row["retryable"]=true;row["financialReplay431Version"]=1; }
        foreach(var row in stored.Values.Where(r=>Text(r,"phase")=="Failed"&&Text(r,"errorCode")=="BUSINESS_RULE_REJECTED"))
            if(Number(row,"revision")==0 && Text(row,"message")=="انتقال دورة الدرجات غير صالح؛ اتبع التدقيق ثم الاعتماد ثم النشر.")
            { row["retryable"]=true;row["gradeWorkflowReplay369Version"]=1; }
        foreach(var row in stored.Values.Where(r=>Text(r,"phase")=="Failed"&&Number(r,"revision")==0&&Text(r,"errorCode")=="RULE_MEMORY_BUDGET_EXCEEDED"))
            if(Text(row,"message") is "تجاوزت قراءة بيانات الحساب أو التحقق ميزانية الذاكرة الآمنة؛ لم تُعتمد عملية. مرحلة التحقق: infrastructure" or "تجاوزت قراءة بيانات الحساب أو التحقق ميزانية الذاكرة الآمنة؛ لم تُعتمد عملية. مرحلة التحقق: financial")
            { row["retryable"]=true;row["gradeAuditMemory369Version"]=1; }
        foreach(var row in stored.Values.Where(r=>Text(r,"phase")=="Failed"&&Number(r,"revision")==0&&Text(r,"errorCode")=="RULE_MEMORY_BUDGET_EXCEEDED"&&Text(r,"message")=="تجاوزت قراءة بيانات الحساب أو التحقق ميزانية الذاكرة الآمنة؛ لم تُعتمد عملية. مرحلة التحقق: financial"))
            { row["retryable"]=true;row["invoiceFeeScope405Version"]=1;row["financialRecordScope423Version"]=1;row["financialPaymentScope424Version"]=1; }
        foreach(var row in stored.Values.Where(r=>Text(r,"phase")=="Failed"&&Text(r,"errorCode")=="BUSINESS_RULE_REJECTED"))
            if(Text(row,"message") is "لا يمكن تعديل رصيد أو تعريف الصندوق ضمن تهيئة الدليل." or "نسخة إعدادات الدرجات لا تطابق سياسة التقييم المحفوظة." or "بصمة سجل التدقيق أو مرجعه غير صحيح." or "تدقيق الصندوق الجديد يحتاج عملية تعريف مطابقة في الدفعة نفسها." or "تعريف الصندوق أو البنك يحتاج تدقيقًا جديدًا مطابقًا للمنفذ والقيمة السابقة والجديدة." or "أصل العملية المالية ثابت: stockCheckedAt" or "أصل العملية المالية ثابت: stockShortages" or "أصل العملية المالية ثابت: stockPending" or "أصل العملية المالية ثابت: fulfillmentStatus" or "أصل العملية المالية ثابت: stockNote")
            { row["retryable"]=true;row["guardRetryVersion345"]=1; }
        foreach(var row in stored.Values.Where(r=>Text(r,"phase")=="Failed"&&Number(r,"revision")==0&&Text(r,"errorCode")=="BUSINESS_RULE_REJECTED"))
            if(Text(row,"message")=="توقيت أثر فترة التسجيل غير مطابق.")
            { row["retryable"]=true;row["guardRetryVersion346"]=1;row["registrationUpdate396Version"]=1; }
        foreach(var row in stored.Values.Where(r=>Text(r,"phase")=="Failed"&&Number(r,"revision")==0&&Text(r,"errorCode")=="BUSINESS_RULE_REJECTED"))
            if(Text(row,"message")=="فترة التسجيل أو صلاحيات المراجعين أو الرسوم أو إشعارها لا يطابق المحرك المعتمد.")
            { row["retryable"]=true;row["guardRetryVersion346"]=1;row["registrationRevision397Version"]=1; }
        foreach(var row in stored.Values.Where(r=>Text(r,"phase")=="Failed"&&Number(r,"revision")==0&&Text(r,"errorCode")=="BUSINESS_RULE_REJECTED"))
            if(Text(row,"message")=="حفظ فترة التسجيل يعدل فترة موجودة أو ينشئ فترة واحدة دون حذف التاريخ.")
            { row["retryable"]=true;row["guardRetryVersion346"]=1;row["registrationEcho398Version"]=1; }
        foreach(var row in stored.Values.Where(r=>Text(r,"phase")=="Failed"&&Number(r,"revision")==0&&Text(r,"errorCode")=="BUSINESS_RULE_REJECTED"))
            if(Text(row,"message")=="تعريف رسم الفاتورة غير موجود.")
            { row["retryable"]=true;row["paymentExtra393Version"]=1; }
        foreach(var row in stored.Values.Where(r=>Text(r,"phase")=="Failed"&&Number(r,"revision")==0&&Text(r,"errorCode")=="BUSINESS_RULE_REJECTED"))
            if(Text(row,"message")=="إقفال الفترات والمساهمات والتوزيعات تحتاج حراسها المعتمدة.")
            { row["retryable"]=true;row["guardRetryVersion346"]=1;row["partnerDistribution392Version"]=1; }
        foreach(var row in stored.Values.Where(r=>Text(r,"phase")=="Failed"&&Number(r,"revision")==0&&Text(r,"errorCode")=="BUSINESS_RULE_REJECTED"))
            if(Text(row,"message")=="إقفال الفترات يحتاج حارسه المعتمد.")
            { row["retryable"]=true;row["guardRetryVersion346"]=1;row["financialPeriod401Version"]=1; }
        foreach(var row in stored.Values.Where(r=>Text(r,"phase")=="Failed"&&Number(r,"revision")==0&&Text(r,"errorCode")=="BUSINESS_RULE_REJECTED"))
            if(Text(row,"message")=="تحويل أوقات الحصص القديم يجب أن يحافظ على جميع الحصص والأوقات دون تعديل.")
            { row["retryable"]=true;row["guardRetryVersion346"]=1;row["legacyPeriodTimes402Version"]=1; }
        // 503b: an already rejected first-school initializer must be offered a
        // same-operation ID/hash recheck *after* the corresponding guard fix.
        // This is only a status capability; it never changes stored receipts,
        // grants an ACK, changes the actor, or bypasses payload validation.
        // Populated schedules, deletions, and other domain guards still fail.
        const string emptyBootstrapPrefix503 = "حارس هذا النوع من السجلات لم يكتمل بعد؛ العملية المحلية محفوظة: ";
        var recheckEmptyPaths503 = new HashSet<string>(EmptyInitializationPaths, StringComparer.Ordinal);
        recheckEmptyPaths503.UnionWith(BootstrapDefinitionExtensions504.Select(key => "v12." + key));
        recheckEmptyPaths503.UnionWith(BootstrapMetadataExtensions504.Select(key => "v12." + key));
        recheckEmptyPaths503.UnionWith(new[] { "bellSchedule", "lessonTimes", "version" });
        bool BootstrapRecheck504(string message)
        {
            if(!message.StartsWith(emptyBootstrapPrefix503,StringComparison.Ordinal))return false;
            var path=message[emptyBootstrapPrefix503.Length..];
            return recheckEmptyPaths503.Contains(path) || path.EndsWith(".",StringComparison.Ordinal) && recheckEmptyPaths503.Contains(path[..^1]) ||
                path=="feeCategories" || path.StartsWith("feeCategories.",StringComparison.Ordinal);
        }
        foreach (var row in stored.Values.Where(r =>
            Text(r,"phase")=="Failed" && Number(r,"revision")==0 &&
            Text(r,"errorCode")=="DOMAIN_GUARD_NOT_PORTED" &&
            BootstrapRecheck504(Text(r,"message")))) {
            row["retryable"]=true;
            row["guardRetryVersion346"]=1;
            row["emptyBootstrapRecheck503Version"]=2;
            row["bootstrapDefinition504Version"]=1;
            row["apk503ModuleInitializationVersion"]=1;
        }
        // Only administrators may request rechecking the exact original
        // failed first-license-usage operation. No grant or epoch is created
        // by this status response: ZeroUsageBootstrap503 and license guards
        // decide acceptance when the saved operation is actually retried.
        if (actor.Admin) foreach (var row in stored.Values.Where(r =>
            Text(r,"phase")=="Failed" && Number(r,"revision")==0 &&
            Text(r,"errorCode")=="LICENSE_EPOCH_GUARD_REQUIRED" &&
            Text(r,"message")=="تغيير هوية فترة الترخيص يحتاج خدمة التفعيل المعتمدة؛ لم يدمج مع عدادات مدرسة أخرى.")) {
            row["retryable"]=true;
            row["guardRetryVersion346"]=1;
            row["zeroUsageRecheck503Version"]=1;
            row["emptyLicenseBinding514Version"]=1;
        }
        // Revalidate the original currency mutation against the audited 514
        // guard; never mark the original applied or change its payload/hash.
        if (actor.Admin) foreach (var row in stored.Values.Where(r =>
            Text(r,"phase")=="Failed" && Number(r,"revision")==0 &&
            Text(r,"errorCode")=="BUSINESS_RULE_REJECTED" &&
            Text(r,"message")=="تعريف أو تغيير سعر العملة يحتاج حارس إعداداته؛ التهيئة الافتراضية فقط متاحة هنا.")) {
            row["retryable"]=true;
            row["guardRetryVersion346"]=1;
            row["currencyMutation514Version"]=1;
        }
        // The first geographic catalogs are sent as 20+3 and 20+1, not as
        // one whole list. Recheck the saved rejection after the chunk-safe
        // proof is deployed; do not mark it Applied or rewrite its payload.
        if (actor.Admin) foreach (var row in stored.Values.Where(GeographySeedRecheck505))
        {
            row["retryable"]=true;
            row["guardRetryVersion346"]=1;
            row["apk503PlannerBatch20Version"]=1;
        }
        foreach(var row in stored.Values.Where(r=>Text(r,"phase")=="Failed"&&Text(r,"errorCode")=="DOMAIN_GUARD_NOT_PORTED")) {
            const string prefix="حارس هذا النوع من السجلات لم يكتمل بعد؛ العملية المحلية محفوظة: ";
            var message=Text(row,"message");
            if(Number(row,"revision")==0&&new[]{"v12.registrationRequests","v12.studentStatusHistory"}.Any(key=>message==prefix+key))
            { row["retryable"]=true;row["guardRetryVersion346"]=1;row["managementRegistration392Version"]=1; }
            if(Number(row,"revision")==0&&message==prefix+"v12.registrationPeriods")
            { row["retryable"]=true;row["guardRetryVersion346"]=1;row["registrationPeriod391Version"]=1; }
            if(Number(row,"revision")==0&&message.StartsWith(prefix,StringComparison.Ordinal)&&new[]{"yearSnapshots.","yearTransitions.","classFees."}.Any(root=>message[prefix.Length..].StartsWith(root,StringComparison.Ordinal)))
            { row["retryable"]=true;row["guardRetryVersion346"]=1;row["yearCreation388Version"]=1; }
            if(message==prefix+"gradeChangeLog.") { row["retryable"]=true;row["guardRetryVersion346"]=1;row["guardRetryVersion358"]=1; }
            if(message.StartsWith(prefix,StringComparison.Ordinal)&&new[]{"schoolAssets.","lessonPeriods.","gradeLevels292."}.Any(root=>message[prefix.Length..].StartsWith(root,StringComparison.Ordinal)))
            { row["retryable"]=true;row["guardRetryVersion346"]=1;row["guardRetryVersion349"]=1; }
            if(message.StartsWith(prefix,StringComparison.Ordinal)&&new[]{"v12.journalLines","v12.journalEntries","v12.feeSettingsAudit292","v12.feePolicies250","v12.installmentPlans","v12.schoolProfile","v12.schoolCalendar","v12.academicStructureAudit292","terms.","schoolAssets.","lessonPeriods.","periodTimes.","invoices.","financialVouchers.","payments.","expenses.","salaryTransactions.","bookPurchases.","schoolBooks.","schoolWarehouses.","suppliers.","feePlans.","feeRangePlans."}.Contains(message[prefix.Length..],StringComparer.Ordinal))
            { row["retryable"]=true;row["guardRetryVersion346"]=1; }
        }
        foreach(var row in stored.Values.Where(r=>Text(r,"phase")=="Failed" && Number(r,"revision")==0 && Text(r,"errorCode")=="RULE_MEMORY_BUDGET_EXCEEDED"))
            if(Text(row,"message")=="تجاوزت قراءة بيانات الحساب أو التحقق ميزانية الذاكرة الآمنة؛ لم تُعتمد عملية. مرحلة التحقق: grades")
            { row["retryable"]=true;row["gradeApprovalMemory365Version"]=1;row["gradeImportScope393Version"]=1; }
        foreach(var row in stored.Values.Where(r=>Text(r,"phase")=="Failed" && Number(r,"revision")==0 && Text(r,"errorCode")=="RULE_MEMORY_BUDGET_EXCEEDED"))
            if(new[]{"initialization","infrastructure","financial","grades","output"}.Any(phase=>Text(row,"message")=="تجاوزت قراءة بيانات الحساب أو التحقق ميزانية الذاكرة الآمنة؛ لم تُعتمد عملية. مرحلة التحقق: "+phase))
            { row["retryable"]=true;row["gradeDecisionCompact374Version"]=1;row["gradePublicationScope425Version"]=1; }
        foreach(var row in stored.Values.Where(r=>Text(r,"phase")=="Failed"&&Number(r,"revision")==0&&Text(r,"errorCode")=="RULE_MEMORY_BUDGET_EXCEEDED"))
            if(Text(row,"message")=="تجاوزت قراءة بيانات الحساب أو التحقق ميزانية الذاكرة الآمنة؛ لم تُعتمد عملية. مرحلة التحقق: initialization")
            { row["retryable"]=true;row["registrationReplay395Version"]=1;row["academicScope401Version"]=1;row["registrationBatch402Version"]=1; }
        // A capability for the client's hash-bound, one-shot account retry.
        // It is not approval; the original operation still runs all guards.
        foreach (var row in stored.Values.Where(r => Text(r,"phase") == "Failed" &&
            Number(r,"revision") == 0 && Text(r,"errorCode") == "RULE_MEMORY_BUDGET_EXCEEDED" &&
            Text(r,"message") == "تجاوزت قراءة بيانات الحساب أو التحقق ميزانية الذاكرة الآمنة؛ لم تُعتمد عملية. مرحلة التحقق: initialization"))
            { row["accountScope460Version"] = 1; row["guardianContactScope460Version"] = 1; }
        foreach(var row in stored.Values.Where(r=>Text(r,"status")=="Failed" && Text(r,"phase")=="Failed" && Number(r,"revision")==0 &&
            Text(r,"errorCode")=="RULE_MEMORY_BUDGET_EXCEEDED" && Text(r,"message")=="تجاوزت قراءة بيانات الحساب أو التحقق ميزانية الذاكرة الآمنة؛ لم تُعتمد عملية. مرحلة التحقق: input"))
            row["studentDocumentDecision717Version"]=1;
        return new { ok = true, schoolId = actor.SchoolId, operations = ids.Select(id => stored.GetValueOrDefault(id!.ToString()) ?? new JsonObject { ["operationId"] = id!.ToString(), ["status"] = "NotFound" }), serverRevision = actor.Revision };
    }
    private static async Task<object> PullChangesAsync(NpgsqlConnection db, NpgsqlTransaction tx, Actor actor, JsonObject request, CancellationToken ct)
    {
        var after = Number(request, "after", Number(request, "revision"));
        if (after < 0 || after > actor.Revision) throw new ApiProblemException(409, "SYNC_CURSOR_AHEAD", "أساس الجهاز متقدم على الخادم؛ بقيت العمليات المحلية محفوظة.");
        var changes = new JsonArray(); var revision = after; long responseBytes = 0;
        await using var cmd = Command(db, tx, "SELECT revision,changes::text FROM native_changes WHERE school_id=@school AND revision>@after ORDER BY revision LIMIT 50", ("school", actor.SchoolId), ("after", after));
        await using (var reader = await cmd.ExecuteReaderAsync(ct)) while (await reader.ReadAsync(ct))
        {
            var next = reader.GetInt64(0);
            if (next != revision + 1) throw new ApiProblemException(409, "DELTA_BASE_UNAVAILABLE", "الفروق القديمة غير مكتملة؛ يلزم أساس متحقق دون حذف Outbox.");
            var text = reader.GetString(1); var bytes = Encoding.UTF8.GetByteCount(text);
            if (responseBytes + bytes > 40 * 1024 * 1024 && revision > after) break;
            if (bytes > 40 * 1024 * 1024) throw new ApiProblemException(413, "DELTA_TOO_LARGE", "حجم هذه المعاملة يحتاج نقلًا مقسمًا.");
            foreach (var change in JsonNode.Parse(text)!.AsArray()) changes.Add(change?.DeepClone());
            revision = next; responseBytes += bytes;
        }
        if (revision == after && after < actor.Revision) throw new ApiProblemException(409, "DELTA_BASE_UNAVAILABLE", "أساس الفروق غير متاح؛ لا تمسح العمليات المحلية.");
        // Only the complete current snapshot has a persisted server update time.
        // Older delta pages must not be labelled with a newer revision's date.
        DateTime? snapshotUpdatedAt489 = null;
        if (revision == actor.Revision)
        {
            await using var stamp = Command(db, tx, "SELECT updated_at FROM schools WHERE id=@school AND current_revision=@revision", ("school", actor.SchoolId), ("revision", revision));
            if (await stamp.ExecuteScalarAsync(ct) is DateTime updated) snapshotUpdatedAt489 = updated;
        }
        return new { ok = true, schoolId = actor.SchoolId, deltaFrom = after, changes, revision, serverRevision = actor.Revision,
            hasMore = revision < actor.Revision, snapshotUpdatedAt489, snapshotVerifiedAt489 = DateTimeOffset.UtcNow };
    }
}
