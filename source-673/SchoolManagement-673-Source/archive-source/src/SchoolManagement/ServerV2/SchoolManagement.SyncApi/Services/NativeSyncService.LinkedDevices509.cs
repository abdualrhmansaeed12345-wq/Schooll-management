using System.Data;
using System.Globalization;
using System.Text;
using System.Text.Json.Nodes;
using System.Text.RegularExpressions;
using Npgsql;
using SchoolManagement.SyncApi.Infrastructure;

namespace SchoolManagement.SyncApi.Services;

internal sealed partial class NativeSyncService
{
    private static string DeviceInstallation509(JsonObject request)
    {
        var installation = Text(request,"installationId");
        if (installation.Length == 0) installation = Text(request,"deviceId");
        if (installation.Length is < 12 or > 256)
            throw new ApiProblemException(400,"INSTALLATION_ID_REQUIRED","معرف تثبيت الجهاز مطلوب للتحقق من صلاحية هذا الجهاز.");
        return installation;
    }
    private static bool DeviceRevoked509(JsonObject binding,string hash) =>
        binding["deviceRevocations509"] is JsonObject revoked && revoked[hash] is JsonObject;
    private static bool DevicePrimaryActive509(JsonObject binding) =>
        Text(binding,"deviceHash").Length == 64 && !DeviceRevoked509(binding,Text(binding,"deviceHash")) &&
        !Yes(binding,"resetPending360") && (!binding.ContainsKey("active") || Yes(binding,"active"));
    private static long DeviceRevision509(JsonObject binding) => Math.Max(0,Number(binding,"bindingRevision509"));
    private static long BumpDeviceRevision509(JsonObject binding)
    {
        var revision = DeviceRevision509(binding);
        if (revision >= 9007199254740990L) throw new InvalidDataException("Device revision exhausted.");
        binding["bindingRevision509"] = revision + 1; return revision + 1;
    }
    private static string DeviceReference509(string school,string user,string hash) =>
        "D509-"+Hashing.Sha256Hex(new JsonArray("device509",school,user,hash).ToJsonString())[..32];
    private static string DeviceLabel509(JsonObject request)
    {
        var label = Regex.Replace(Text(request,"deviceLabel509"),"[\\p{Cc}\\p{Cf}]","").Trim();
        return label.Length <= 80 ? label : label[..80];
    }
    private static string DeviceGeneration509(JsonObject binding,string hash) =>
        Text((binding["deviceMetadata509"] as JsonObject)?[hash],"authorizationGeneration509");
    private static void CheckDeviceSize509(JsonObject binding)
    {
        if (Encoding.UTF8.GetByteCount(binding.ToJsonString()) > 1024 * 1024)
            throw new ApiProblemException(409,"DEVICE_SESSION_LIMIT","سجل الأجهزة بلغ الحد الآمن؛ لم تُحذف الأجهزة أو قراراتها السابقة.");
    }
    private static IEnumerable<(string Hash,JsonObject Row,bool Primary)> DeviceRecords509(JsonObject binding)
    {
        var primary = Text(binding,"deviceHash");
        var seen = new HashSet<string>(StringComparer.Ordinal);
        if (Regex.IsMatch(primary,"^[a-f0-9]{64}$")) { seen.Add(primary); yield return (primary,binding,true); }
        foreach (var row in (binding["additionalDevices"] as JsonArray ?? []).OfType<JsonObject>())
        {
            var hash=Text(row,"deviceHash");
            if (Regex.IsMatch(hash,"^[a-f0-9]{64}$") && seen.Add(hash)) yield return (hash,row,false);
        }
    }
    private static long ActiveDeviceCount509(JsonObject binding) =>
        !Yes(binding,"resetPending360") && (!binding.ContainsKey("active") || Yes(binding,"active"))
        ? DeviceRecords509(binding).Count(d=>!DeviceRevoked509(binding,d.Hash) &&
            (d.Primary || !d.Row.ContainsKey("active") || Yes(d.Row,"active"))) : 0;
    private static JsonArray DeviceList509(string school,string user,JsonObject binding,string currentHash,bool canManage)
    {
        var rows = new JsonArray(); var metadata = binding["deviceMetadata509"] as JsonObject;
        var approved=DeviceApprovals471(binding).Where(a=>a.Device is not null).Select(a=>Text(a.Device,"deviceHash")).ToHashSet(StringComparer.Ordinal);
        foreach (var device in DeviceRecords509(binding))
        {
            var meta=metadata?[device.Hash] as JsonObject;
            var active=(device.Primary || approved.Contains(device.Hash)) && !Yes(binding,"resetPending360") && (!binding.ContainsKey("active") || Yes(binding,"active")) &&
                !DeviceRevoked509(binding,device.Hash) && (device.Primary || !device.Row.ContainsKey("active") || Yes(device.Row,"active"));
            rows.Add(new JsonObject {
                ["deviceRef509"]=DeviceReference509(school,user,device.Hash),
                ["label"]=Text(meta,"label") is { Length: > 0 } label ? label : device.Primary ? "الجهاز الأول" : "جهاز إضافي",
                ["primary"]=device.Primary,["current"]=device.Hash==currentHash,["active"]=active,
                ["linkedAt"]=Text(meta,"linkedAt") is { Length: > 0 } linked ? linked : Text(device.Row,"boundAt"),
                ["lastSeenAt"]=Text(meta,"lastSeenAt"),
                ["revokedAt"]=Text((binding["deviceRevocations509"] as JsonObject)?[device.Hash],"revokedAt"),
                ["canRevoke"]=canManage && active && device.Hash!=currentHash
            });
        }
        return rows;
    }
    private static JsonObject DeviceRequestView509(JsonObject row,string school,string user)
    {
        var view=row.DeepClone().AsObject(); var hash=Text(view,"requestedDeviceHash509");
        view.Remove("requestedDeviceHash509"); view.Remove("claimedDeviceHash471");
        if (hash.Length==64) view["requestedDeviceRef509"]=DeviceReference509(school,user,hash);
        return view;
    }
    private static JsonArray DeviceRequests509(JsonObject binding,string school,string user) =>
        new((binding["requests357"] as JsonArray ?? []).OfType<JsonObject>()
            .Select(r=>(JsonNode?)DeviceRequestView509(r,school,user)).ToArray());

    // Last seen is server time after authorization, never a phone-provided date.
    // A metadata refresh does not invalidate another device's approval or session.
    private async Task<JsonObject> FinishDeviceBinding509Async(NpgsqlConnection db,NpgsqlTransaction tx,
        Actor actor,JsonObject request,JsonObject binding,string hash,JsonObject summary,CancellationToken ct)
    {
        var metadata=binding["deviceMetadata509"] as JsonObject ?? new JsonObject();
        if (binding["deviceMetadata509"] is null) binding["deviceMetadata509"]=metadata;
        var meta=metadata[hash] as JsonObject; var changed=Number(binding,"linkedDevices509Version")!=1; var now=DateTimeOffset.UtcNow;
        binding["linkedDevices509Version"]=1;
        if (meta is null)
        {
            meta=new JsonObject { ["linkedAt"]=DeviceRecords509(binding).First(d=>d.Hash==hash).Row["boundAt"]?.DeepClone() ?? JsonValue.Create(now.ToString("O")) };
            metadata[hash]=meta; BumpDeviceRevision509(binding); changed=true;
        }
        var label=DeviceLabel509(request);
        if (label.Length>0 && Text(meta,"label")!=label) { meta["label"]=label; changed=true; }
        if (!DateTimeOffset.TryParse(Text(meta,"lastSeenAt"),CultureInfo.InvariantCulture,DateTimeStyles.None,out var seen) || now-seen>=TimeSpan.FromMinutes(1))
        { meta["lastSeenAt"]=now.ToString("O"); changed=true; }
        if (changed) { CheckDeviceSize509(binding); await SaveDevice357Async(db,tx,actor.SchoolId,actor.UserId,binding,ct); }
        summary["linkedDevices509Version"]=1; summary["bindingRevision509"]=DeviceRevision509(binding);
        summary["activeDevices"]=ApprovalBoundAccount502(actor.User) && !CredentialFirstLogin508Enabled(actor.SchoolId)
            ? FamilyActiveCount509(binding) : ActiveDeviceCount509(binding);
        return summary;
    }
    private static void ArchiveRevocation509(JsonObject binding,string hash,string authorizedBy)
    {
        if (binding["deviceRevocations509"] is not JsonObject revoked || revoked[hash] is not JsonObject old) return;
        var history=binding["deviceRevocationHistory509"] as JsonArray ?? new JsonArray();
        if (binding["deviceRevocationHistory509"] is null) binding["deviceRevocationHistory509"]=history;
        var copy=old.DeepClone().AsObject();copy["deviceHash"]=hash;copy["reapprovedBy509"]=authorizedBy;
        copy["reapprovedAt509"]=DateTimeOffset.UtcNow.ToString("O");history.Add(copy);revoked.Remove(hash);
    }
    private static void InvalidateDeviceNotifications509(JsonObject binding,string hash)
    {
        if (binding["notificationSessions404"] is JsonArray sessions)
            binding["notificationSessions404"]=new JsonArray(sessions.OfType<JsonObject>()
                .Where(s=>Text(s,"installationHash")!=hash).Select(s=>s.DeepClone()).ToArray());
    }
    private void ApproveDeviceRecovery509(JsonObject binding,JsonObject row,string school,JsonObject user)
    {
        var hash=Text(row,"requestedDeviceHash509");
        if (!Regex.IsMatch(hash,"^[a-f0-9]{64}$")) throw new InvalidDataException("Recovery device hash invalid.");
        var revoked=(binding["deviceRevocations509"] as JsonObject)?[hash];
        if (Number(row,"requestedRevocation509")!=Number(revoked,"revision"))
            throw new ApiProblemException(409,"DEVICE_RECOVERY_STALE","تغيّر قرار إلغاء هذا الجهاز؛ ارفض الطلب القديم ثم أرسل طلب اعتماد جديداً من الجهاز نفسه.");
        var primary=Text(binding,"deviceHash")==hash;
        var existing=DeviceRecords509(binding).FirstOrDefault(d=>d.Hash==hash);
        if (existing.Row is not null && !DeviceRevoked509(binding,hash) && (primary || DeviceApprovals471(binding).Any(a => a.Device is not null && Text(a.Device,"deviceHash")==hash && (!a.Device.ContainsKey("active") || Yes(a.Device,"active")))))
            throw new ApiProblemException(409,"DEVICE_ALREADY_APPROVED","هذا الجهاز معتمد بالفعل؛ حدّث حالة الأجهزة ثم أعد تسجيل الدخول.");
        if (!CredentialFirstLogin508Enabled(school) && DeviceCapacity509(binding,ApprovalBoundAccount502(user))>=3)
            throw new ApiProblemException(409,"DEVICE_LIMIT_REACHED","بلغ الحساب حد الأجهزة المعتمدة؛ ألغِ جهازاً محدداً قبل اعتماد بديله.");
        var now=DateTimeOffset.UtcNow.ToString("O");
        ArchiveRevocation509(binding,hash,Text(row,"id")); InvalidateDeviceNotifications509(binding,hash);
        var metadata=binding["deviceMetadata509"] as JsonObject ?? new JsonObject();
        if (binding["deviceMetadata509"] is null) binding["deviceMetadata509"]=metadata;
        var meta=metadata[hash] as JsonObject ?? new JsonObject { ["linkedAt"]=now };
        if (metadata[hash] is null) metadata[hash]=meta;
        meta["authorizationGeneration509"]=Guid.NewGuid().ToString("N");meta["reapprovedAt509"]=now;
        if (Text(row,"deviceLabel509").Length>0) meta["label"]=Text(row,"deviceLabel509");
        row["claimedDeviceHash471"]=hash;row["claimedAt471"]=now;
        if (primary) row["reapprovedPrimary509"]=true;
        else
        {
            var devices=binding["additionalDevices"] as JsonArray ?? new JsonArray();
            if (binding["additionalDevices"] is null) binding["additionalDevices"]=devices;
            var device=devices.OfType<JsonObject>().SingleOrDefault(d=>Text(d,"deviceHash")==hash);
            if (device is null) { device=new JsonObject { ["deviceHash"]=hash }; devices.Add(device); }
            if (device.ContainsKey("boundAt")) device["previousBoundAt509"]=device["boundAt"]!.DeepClone();
            device["active"]=true;device["boundAt"]=now;device["approvalRequestId471"]=Text(row,"id");
            device.Remove("credentialAuthorized508");device.Remove("credentialVersion508");device.Remove("bindingStamp508");
        }
        row["maxDevicesAfter"]=Math.Clamp(ActiveDeviceCount509(binding),2,3);
        binding["linkedDevices509Version"]=1;
        binding["maxDevices"]=Math.Clamp(DeviceCapacity509(binding,ApprovalBoundAccount502(user)),1,3);BumpDeviceRevision509(binding);CheckDeviceSize509(binding);
    }
    // Revoked permissions remain consumed. Only a fresh, reviewed request creates
    // capacity; past decisions and claimed hashes stay in the audit history.
    private static long FamilyActiveCount509(JsonObject binding) => (DevicePrimaryActive509(binding)?1:0) +
        DeviceApprovals471(binding).Count(a=>a.Device is not null && !DeviceRevoked509(binding,Text(a.Device,"deviceHash")) &&
            (!a.Device.ContainsKey("active") || Yes(a.Device,"active")));
    private static long FamilyCapacity509(JsonObject binding) => FamilyActiveCount509(binding) +
        DeviceApprovals471(binding).Count(a=>a.Device is null && Text(a.Request,"claimedDeviceHash471").Length==0);
    private static long DeviceCapacity509(JsonObject binding,bool approvedOnly=false) => approvedOnly ? FamilyCapacity509(binding) : ActiveDeviceCount509(binding) +
        DeviceApprovals471(binding).Count(a=>a.Device is null && Text(a.Request,"claimedDeviceHash471").Length==0);

    private async Task<object> LinkedDevices509Async(JsonObject request,CancellationToken ct)
    {
        await using var db=await database.OpenAsync(ct);
        await using var tx=await db.BeginTransactionAsync(IsolationLevel.ReadCommitted,ct);
        var ownLoginPreview = Text(request,"action")=="device_access_list509" && Text(request,"targetUserId").Length==0;
        var actor=await AuthenticateAsync(db,tx,request,true,ct,requireToken:!ownLoginPreview && Text(request,"action")!="device_access_recovery509");
        var installation=DeviceInstallation509(request);var currentHash=Hashing.Sha256Hex(installation);
        var target=Text(request,"targetUserId");if (target.Length==0) target=actor.UserId;
        if (target.Length>180 || !actor.Admin && target!=actor.UserId)
            throw new ApiProblemException(403,"DEVICE_TARGET_FORBIDDEN","يمكنك عرض أجهزة حسابك فقط.");
        JsonObject targetUser;
        await using (var account=Command(db,tx,"SELECT payload::text FROM school_accounts WHERE school_id=@school AND user_id=@user AND active=true",("school",actor.SchoolId),("user",target)))
        {
            var value=await account.ExecuteScalarAsync(ct) as string;
            if (value is null) throw new ApiProblemException(404,"DEVICE_TARGET_NOT_FOUND","الحساب غير متاح في هذه المدرسة.");
            targetUser=JsonNode.Parse(value)!.AsObject();
        }
        if (IsAdmin(targetUser) && !PersonalDevice680(targetUser)) throw new ApiProblemException(403,"DEVICE_ADMIN_PROTECTED","حساب الإدارة يعتمد مفتاح المدرسة لكل جهاز؛ هذه القائمة لأجهزة الحسابات المحدودة.");
        var (primary,binding)=await ReadDevice357Async(db,tx,actor.SchoolId,target,ct);
        var own=target==actor.UserId;var bound=own && DeviceMatchesRecorded508(actor,primary,binding,installation);
        var action=Text(request,"action");
        if (action=="device_access_revoke509")
        {
            if (!actor.Admin && !bound) throw new ApiProblemException(403,"DEVICE_APPROVAL_REQUIRED","يجب إرسال الإلغاء من جهاز حسابك المعتمد؛ كلمة المرور وحدها لا تمنح صلاحية إلغاء الأجهزة.");
            var command=Text(request,"commandId");var reference=Text(request,"deviceRef509");var reason=Text(request,"reason").Trim();
            var expected=Number(request,"expectedBindingRevision509",-1);
            if (!Regex.IsMatch(command,"^DV509-[a-f0-9]{32}$") || !Regex.IsMatch(reference,"^D509-[a-f0-9]{32}$") || reason.Length is < 3 or > 1000 || expected<0)
                throw new ApiProblemException(400,"INVALID_DEVICE_COMMAND","حدد الجهاز وسبب الإلغاء ونسخة القائمة ومعرف الطلب المحفوظ.");
            var payloadHash=Hashing.Sha256Hex(CanonicalJson(new JsonArray(action,target,reference,reason,expected)));
            var history=binding["deviceCommands509"] as JsonArray ?? new JsonArray();
            if (binding["deviceCommands509"] is null) binding["deviceCommands509"]=history;
            JsonObject? prior=null;
            await using(var previous=Command(db,tx,"SELECT binding_payload::text FROM native_devices WHERE school_id=@school AND binding_payload->'deviceCommands509' @> @command::jsonb LIMIT 2",
                ("school",actor.SchoolId),("command",new JsonArray(new JsonObject { ["commandId"]=command }).ToJsonString())))
            {
                await using var reader=await previous.ExecuteReaderAsync(ct);
                if(await reader.ReadAsync(ct))
                    prior=(JsonNode.Parse(reader.GetString(0))!["deviceCommands509"] as JsonArray)!.OfType<JsonObject>().Single(c=>Text(c,"commandId")==command);
                if(await reader.ReadAsync(ct))throw new InvalidDataException("Duplicate device command receipt.");
            }
            if (prior is not null)
            {
                if (Text(prior,"actorId")!=actor.UserId || Text(prior,"actorInstallationHash")!=currentHash || Text(prior,"payloadHash")!=payloadHash)
                    throw new ApiProblemException(409,"DEVICE_COMMAND_ID_REUSED","معرف الطلب مستخدم لقرار آخر؛ لم يتغير أي جهاز.");
                var replay=prior["receipt"]!.DeepClone().AsObject();replay["alreadyApplied"]=true;
                await tx.CommitAsync(ct);return replay;
            }
            if (DeviceRevision509(binding)!=expected) throw new ApiProblemException(409,"DEVICE_LIST_CHANGED","تغيرت قائمة الأجهزة؛ حدّثها قبل اعتماد إلغاء جديد.");
            var device=DeviceRecords509(binding).SingleOrDefault(d=>DeviceReference509(actor.SchoolId,target,d.Hash)==reference);
            if (device.Row is null) throw new ApiProblemException(404,"DEVICE_NOT_FOUND","الجهاز غير موجود في قائمة الحساب الحالية.");
            if (!actor.Admin && device.Hash==currentHash) throw new ApiProblemException(409,"DEVICE_CURRENT_PROTECTED","استخدم جهازاً آخر معتمداً أو اطلب من الإدارة إلغاء هذا الجهاز.");
            var alreadyRevoked=DeviceRevoked509(binding,device.Hash);var now=DateTimeOffset.UtcNow.ToString("O");
            if (!alreadyRevoked)
            {
                binding["linkedDevices509Version"]=1;
                var revoked=binding["deviceRevocations509"] as JsonObject ?? new JsonObject();
                if (binding["deviceRevocations509"] is null) binding["deviceRevocations509"]=revoked;
                var revision=BumpDeviceRevision509(binding);
                revoked[device.Hash]=new JsonObject { ["commandId"]=command,["revokedAt"]=now,["revision"]=revision,["actorId"]=actor.UserId,["reason"]=reason };
                if (!device.Primary) { device.Row["active"]=false;device.Row["revokedAt509"]=now; }
                InvalidateDeviceNotifications509(binding,device.Hash);
            }
            var receipt=new JsonObject { ["ok"]=true,["linkedDevices509Version"]=1,["schoolId"]=actor.SchoolId,["userId"]=target,
                ["commandId"]=command,["deviceRef509"]=reference,["expectedBindingRevision509"]=expected,
                ["bindingRevision509"]=DeviceRevision509(binding),["alreadyApplied"]=false,["alreadyRevoked"]=alreadyRevoked,
                ["revoked"]=true,["appliedAt"]=now,["message"]="أكد الخادم إلغاء هذا الجهاز. الأجهزة الأخرى بقيت معتمدة." };
            history.Add(new JsonObject { ["commandId"]=command,["actorId"]=actor.UserId,["actorInstallationHash"]=currentHash,["payloadHash"]=payloadHash,["receipt"]=receipt.DeepClone() });
            CheckDeviceSize509(binding);await SaveDevice357Async(db,tx,actor.SchoolId,target,binding,ct);
            await tx.CommitAsync(ct);return receipt;
        }
        if (action=="device_access_recovery509")
        {
            if (actor.Admin && !PersonalDevice680(actor.User) || !own) throw new ApiProblemException(403,"DEVICE_RECOVERY_ACCOUNT_REQUIRED","طلب الاعتماد يرسل من الجهاز المطلوب بحساب صاحبه.");
            if (bound) throw new ApiProblemException(409,"DEVICE_ALREADY_APPROVED","هذا الجهاز معتمد بالفعل؛ أعد تسجيل الدخول.");
            if (Yes(binding,"resetPending360") || binding.ContainsKey("active") && !Yes(binding,"active"))
                throw new ApiProblemException(409,"DEVICE_REBIND_LOGIN_REQUIRED","اعتمدت الإدارة إعادة ربط الحساب؛ أعد تسجيل الدخول أولاً.");
            var reason=Text(request,"reason").Trim();
            if (reason.Length is < 3 or > 1500) throw new ApiProblemException(400,"DEVICE_REASON_REQUIRED","اكتب سبب طلب اعتماد هذا الجهاز.");
            var requests=binding["requests357"] as JsonArray ?? new JsonArray();if (binding["requests357"] is null) binding["requests357"]=requests;
            var pending=requests.OfType<JsonObject>().FirstOrDefault(r=>Text(r,"status")=="pending" && Text(r,"requestedDeviceHash509")==currentHash);
            if (pending is null)
            {
                pending=new JsonObject { ["id"]=Guid.NewGuid().ToString("N"),["userId"]=actor.UserId,["username"]=Text(actor.User,"username"),
                    ["name"]=Text(actor.User,"name"),["role"]=Text(actor.User,"role"),["reason"]=reason,["status"]="pending",
                    ["createdAt"]=DateTimeOffset.UtcNow.ToString("O"),["deviceRecovery509Version"]=1,["requestedDeviceHash509"]=currentHash,
                    ["requestedRevocation509"]=Number((binding["deviceRevocations509"] as JsonObject)?[currentHash],"revision"),["deviceLabel509"]=DeviceLabel509(request) };
                requests.Add(pending);CheckDeviceSize509(binding);await SaveDevice357Async(db,tx,actor.SchoolId,target,binding,ct);
            }
            await tx.CommitAsync(ct);
            return new { ok=true,linkedDevices509Version=1,schoolId=actor.SchoolId,userId=target,request=DeviceRequestView509(pending,actor.SchoolId,target),
                message="حُفظ طلب اعتماد هذا الجهاز لدى المدرسة. بعد موافقة الإدارة أعد تسجيل الدخول؛ لم يُلغَ أي جهاز آخر." };
        }
        var canManage=own ? bound : actor.Admin;
        var devices=DeviceList509(actor.SchoolId,target,binding,own?currentHash:"",canManage);
        var response=new { ok=true,linkedDevices509Version=1,schoolId=actor.SchoolId,userId=target,username=Text(targetUser,"username"),
            bindingRevision509=DeviceRevision509(binding),currentDeviceApproved509=bound,canRevoke509=canManage,
            devices509=devices,requests=DeviceRequests509(binding,actor.SchoolId,target) };
        await tx.CommitAsync(ct);return response;
    }
}
