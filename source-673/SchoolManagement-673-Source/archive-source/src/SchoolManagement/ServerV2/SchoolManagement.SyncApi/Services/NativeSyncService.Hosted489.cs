using System.Text.Json.Nodes;
using Npgsql;
using SchoolManagement.SyncApi.Infrastructure;

namespace SchoolManagement.SyncApi.Services;

internal sealed partial class NativeSyncService
{
    private sealed record HostedRegistration489(string InvitationHash, string Endpoint);
    private sealed record HostedInvitationState489(bool Consumed, string RequestDigest);

    private Task<object> RegisterHostedSchool489Async(JsonObject request, CancellationToken ct)
    {
        if (!configuration.GetValue("NativeApi:HostedRegistration489Enabled", false))
            throw new ApiProblemException(403, "HOSTED_REGISTRATION_DISABLED", "إنشاء المدارس على هذه الاستضافة غير مفعل من مسؤولها.");
        var endpoint = HostedSchoolInvitations489.ConfiguredEndpoint(configuration, true);
        if (HostedSchoolInvitations489.CanonicalEndpoint(Text(request, "hostedEndpoint489")) != endpoint)
            throw new ApiProblemException(409, "HOSTED_ENDPOINT_MISMATCH", "الرابط المختار لا يطابق رابط هذه الاستضافة؛ لم تنشأ المدرسة.");
        var invitation = Text(request, "registrationInvite489");
        if (!HostedSchoolInvitations489.ValidInvitation(invitation))
            throw new ApiProblemException(403, "HOSTED_INVITATION_INVALID", "دعوة إنشاء المدرسة غير صالحة.");
        return RegisterSchoolAsync(request, ct, new HostedRegistration489(Hashing.Sha256Hex(invitation), endpoint));
    }

    private static string HostedRequestDigest489(JsonObject source, string school, string name, string username,
        string device, string token, string endpoint)
    {
        var snapshot = (JsonObject)source.DeepClone();
        CleanRegistrationLocalData489(snapshot);
        var settings = snapshot["settings"] as JsonObject ?? new JsonObject(); snapshot["settings"] ??= settings;
        settings["schoolCode"] = school; settings["schoolName"] = name;
        settings["loginOtpEnabled"] = false; settings["deviceBindingEnabled"] = true;
        if (snapshot["v12"] is JsonObject extensions) extensions["tenant"] = new JsonObject { ["schoolId"] = school };
        return Hashing.Sha256Hex(CanonicalJson(new JsonObject
        {
            ["version"] = 1, ["schoolId"] = school, ["schoolName"] = name,
            ["username"] = username, ["device"] = device, ["tokenHash"] = Hashing.Sha256Hex(token),
            ["endpoint"] = endpoint, ["database"] = snapshot
        }));
    }

    private static void CleanRegistrationLocalData489(JsonObject snapshot)
    {
        foreach (var key in new[] { "_sync", "_localSync302", "_localSyncV2", "_localSyncAck317", "_localDeviceCommands326" }) snapshot.Remove(key);
        if (snapshot["settings"] is not JsonObject settings) return;
        foreach (var key in new[] { "syncV6", "syncUrl", "syncApiUrl", "syncToken", "managerCredential375", "fixedSecurityCode", "fixedSchoolCode", "schoolConnectionSchoolId", "syncEnabled", "autoSync", "syncPolicyConfigured", "syncValidatedAt", "syncValidatedEndpoint", "syncOriginalUrl", "syncRoutePending", "localSetupPending", "localSetupOwnerId", "offlineAccount", "officeBaseline", "officePending", "localRestoreAwaitingSyncSetup", "localRestorePreviousAutoSync", "workspaceOfficialAuthenticated", "setupRegistrationReceipt", "setupRegistration323", "hostedPrimary489", "hostedDraft489" }) settings.Remove(key);
    }

    private static async Task<HostedInvitationState489> LockHostedInvitation489Async(NpgsqlConnection db, NpgsqlTransaction tx,
        HostedRegistration489 hosted, string school, string device, string digest, CancellationToken ct)
    {
        // Both the invitation and school creation are held in the same transaction.
        // Exact retries remain valid after expiry; an unspent expired invitation cannot create a school.
        await using var command = Command(db, tx,
            "SELECT consumed_at IS NOT NULL,expires_at>clock_timestamp(),coalesce(consumed_school_id,''),coalesce(consumed_device_id,''),coalesce(request_digest,'') FROM native_hosted_invites489 WHERE invite_hash=@hash FOR UPDATE",
            ("hash", hosted.InvitationHash));
        await using var row = await command.ExecuteReaderAsync(ct);
        if (!await row.ReadAsync(ct)) throw new ApiProblemException(403, "HOSTED_INVITATION_INVALID", "دعوة إنشاء المدرسة غير صالحة.");
        var consumed = row.GetBoolean(0);
        if (consumed && (row.GetString(2) != school || row.GetString(3) != device || !Hashing.FixedEqualsHex(row.GetString(4), digest)))
            throw new ApiProblemException(409, "HOSTED_INVITATION_USED", "استُخدمت الدعوة لإنشاء مساحة أخرى أو لطلب مختلف. افتح المساحة الأصلية أو اطلب دعوة جديدة.");
        if (!consumed && !row.GetBoolean(1)) throw new ApiProblemException(403, "HOSTED_INVITATION_EXPIRED", "انتهت صلاحية دعوة إنشاء المدرسة. اطلب دعوة جديدة من مسؤول الاستضافة.");
        return new HostedInvitationState489(consumed, digest);
    }

    private static async Task ConsumeHostedInvitation489Async(NpgsqlConnection db, NpgsqlTransaction tx, HostedRegistration489 hosted,
        string school, string device, HostedInvitationState489 invitation, CancellationToken ct)
    {
        await using var consume = Command(db, tx,
            "UPDATE native_hosted_invites489 SET consumed_at=clock_timestamp(),consumed_school_id=@school,consumed_device_id=@device,request_digest=@digest WHERE invite_hash=@hash AND consumed_at IS NULL AND expires_at>clock_timestamp()",
            ("hash", hosted.InvitationHash), ("school", school), ("device", device), ("digest", invitation.RequestDigest));
        if (await consume.ExecuteNonQueryAsync(ct) != 1)
            throw new ApiProblemException(409, "HOSTED_INVITATION_NOT_COMMITTED", "لم تعتمد الدعوة؛ أُلغي إنشاء المدرسة دون تغيير البيانات.");
    }

    private static object HostedRegistrationReceipt489(string school, long revision, bool alreadyRegistered, HostedRegistration489 hosted) => new
    {
        ok = true, schoolId = school, revision, alreadyRegistered, roundtripVerified = true,
        hostedPrimary489Version = 1, endpoint = hosted.Endpoint,
        message = alreadyRegistered ? "مساحة المدرسة موجودة وتم التحقق من طلب إنشائها السابق؛ لم تستبدل بياناتها." : "تم إنشاء مدرسة مستقلة على الاستضافة المختارة والتحقق من حفظها."
    };
}
