using System.Text.Json.Nodes;
using Npgsql;
using SchoolManagement.SyncApi.Infrastructure;

namespace SchoolManagement.SyncApi.Services;

internal sealed partial class NativeSyncService
{
    private static bool SystemAdministrator720(JsonObject user) =>
        IsAdmin(user) && (Yes(user,"isFullAdmin") || Text(user,"username").Equals("admin",StringComparison.OrdinalIgnoreCase) || Text(user,"role").Trim().ToLowerInvariant() is "admin" or "مدير النظام" or "مدير");
    private static bool PersonalDevice680(JsonObject user) =>
        Yes(user,"schoolKeyFirstDevice720") && SystemAdministrator720(user) || Text(user,"deviceKeyHash680").Length>0 || Text(user,"role").Trim().ToLowerInvariant() is "teacher" or "معلم" or "مدرس";

    private async Task RequirePersonalDevice680Async(NpgsqlConnection db,NpgsqlTransaction tx,Actor actor,JsonObject request,CancellationToken ct)
    {
        var action=Text(request,"action");
        var install=DeviceInstallation509(request);
        var digest=Hashing.Sha256Hex(install);
        var login=action is "login" or "account_login";
        await using var cmd=Command(db,tx,"SELECT installation_id,binding_payload::text FROM native_devices WHERE school_id=@school AND user_id=@user",("school",actor.SchoolId),("user",actor.UserId));
        string primary="";JsonObject binding=new();
        await using(var reader=await cmd.ExecuteReaderAsync(ct))
            if(await reader.ReadAsync(ct)){primary=reader.GetString(0);binding=JsonNode.Parse(reader.GetString(1))!.AsObject();}
        if(primary.Length>0 && !Yes(binding,"resetPending360")){
            if((action is "device_access_recovery509" or "device_access_list509") && (Text(request,"targetUserId") is "" || Text(request,"targetUserId")==actor.UserId))return;
            if(DeviceMatchesRecorded508(actor,primary,binding,install)&&!DeviceRevoked509(binding,digest)&&(!binding.ContainsKey("active")||Yes(binding,"active")))return;
            throw new ApiProblemException(403,"ACCOUNT_DEVICE_ALREADY_BOUND","الحساب مرتبط بجهاز؛ أرسل طلب اعتماد هذا الجهاز إلى الإدارة.");
        }
        // A protected system administrator authenticates a new installation with the
        // school key in ExecuteAsync. Existing device decisions above are authoritative.
        if (SystemAdministrator720(actor.User))
        {
            if (!login) throw new ApiProblemException(403,"SCHOOL_TOKEN_INVALID","اعتمد هذا الجهاز برمز أمان المدرسة أولاً.");
            return;
        }
        // A legacy teacher with a recorded device has already returned above. An unclaimed
        // account needs an issued personal code before its first device can be bound.
        if(Text(actor.User,"deviceKeyHash680").Length==0)
            throw new ApiProblemException(403,"TEACHER_DEVICE_KEY_NOT_ISSUED","اطلب من إدارة المدرسة إصدار رمز اعتماد أول جهاز للمعلم من حسابات المدرسة ثم مزامنته.");
        if(!login || !Hashing.FixedEqualsHex(Text(actor.User,"deviceKeyHash680"),Hashing.Sha256Hex(Text(request,"deviceKey680"))))
            throw new ApiProblemException(403,"PERSONAL_DEVICE_KEY_REQUIRED","أدخل رمز اعتماد أول جهاز الذي سلّمته لك إدارة المدرسة.");
        // BindDeviceAsync serializes concurrent first claims and preserves reset/revocation history.
        await BindDeviceAsync(db,tx,actor,request,ct,true);
    }

    private static bool DeviceMatches357(string primary, JsonObject binding, string installation)
    {
        var hash = Hashing.Sha256Hex(installation);
        if (DeviceRevoked509(binding,hash)) return false;
        return primary == installation || primary == "sha256:" + hash || Text(binding,"deviceHash") == hash ||
            (binding["additionalDevices"] as JsonArray ?? []).OfType<JsonObject>()
                .Any(d => (!d.ContainsKey("active") || Yes(d,"active")) && Text(d,"deviceHash") == hash);
    }
    private static JsonObject DeviceSummary357(JsonObject binding, bool first = false) => new() {
        ["limited"]=true,["bound"]=true,["firstDevice"]=first,["boundAt"]=Text(binding,"boundAt"),
        ["maxDevices"]=Number(binding,"familyDevicePolicy471")==1?FamilyMaxDevices471(binding):Math.Clamp(Number(binding,"maxDevices",1),1,3),
        ["activeDevices"]=Number(binding,"linkedDevices509Version")==1
            ? Number(binding,"familyDevicePolicy471")==1?FamilyActiveCount509(binding):ActiveDeviceCount509(binding)
            : 1+(Number(binding,"familyDevicePolicy471")==1
            ? DeviceApprovals471(binding).Count(a=>a.Device is not null&&(!a.Device.ContainsKey("active")||Yes(a.Device,"active")))
            : (binding["additionalDevices"] as JsonArray ?? []).OfType<JsonObject>().Count(d=>!d.ContainsKey("active")||Yes(d,"active"))),
        ["requiresDeviceApproval"]=true
    };
    private static async Task<(string Primary,JsonObject Binding)> ReadDevice357Async(NpgsqlConnection db,NpgsqlTransaction tx,string school,string user,CancellationToken ct)
    {
        await using var cmd=Command(db,tx,"SELECT installation_id,binding_payload::text FROM native_devices WHERE school_id=@school AND user_id=@user FOR UPDATE",("school",school),("user",user));
        await using var reader=await cmd.ExecuteReaderAsync(ct);
        if(!await reader.ReadAsync(ct))throw new ApiProblemException(409,"DEVICE_NOT_BOUND","سجّل الدخول على الجهاز الأول قبل طلب الجهاز الإضافي.");
        return (reader.GetString(0),JsonNode.Parse(reader.GetString(1))!.AsObject());
    }
    private static async Task SaveDevice357Async(NpgsqlConnection db,NpgsqlTransaction tx,string school,string user,JsonObject binding,CancellationToken ct)
    {
        await using var cmd=Command(db,tx,"UPDATE native_devices SET binding_payload=@payload::jsonb WHERE school_id=@school AND user_id=@user",("school",school),("user",user),("payload",binding.ToJsonString()));
        if(await cmd.ExecuteNonQueryAsync(ct)!=1)throw new ApiProblemException(409,"DEVICE_CHANGED","تغير ارتباط الجهاز أثناء حفظ الطلب؛ أعد المحاولة.");
    }
    private async Task<object> DeviceAccess357Async(JsonObject request,CancellationToken ct)
    {
        await using var db=await database.OpenAsync(ct);
        await using var tx=await db.BeginTransactionAsync(System.Data.IsolationLevel.ReadCommitted,ct);
        var actor=await AuthenticateAsync(db,tx,request,true,ct);
        var action=Text(request,"action");object result;
        if(action=="reset_device_binding")
        {
            RequireAdmin(actor);
            var command = Text(request,"commandId"); var target = Text(request,"targetUserId"); var reason = Text(request,"reason");
            if (!System.Text.RegularExpressions.Regex.IsMatch(command,"^DC-[a-f0-9]{32}$") || target.Length is < 1 or > 180 || reason.Trim().Length is < 5 or > 1000)
                throw new ApiProblemException(400,"INVALID_DEVICE_COMMAND","حدد الحساب وسبب فك الارتباط ومعرف الأمر المحفوظ.");
            var hash = Hashing.Sha256Hex(CanonicalJson(new JsonArray("reset_device_binding",target,reason)));
            // School lock in AuthenticateAsync serializes commands and first logins.
            // Keep receipts in the existing private binding payload across rebinds.
            await using (var previous = Command(db,tx,"SELECT binding_payload::text FROM native_devices WHERE school_id=@school AND binding_payload->'commands360' @> @command::jsonb",
                ("school",actor.SchoolId),("command",new JsonArray(new JsonObject{["commandId"]=command}).ToJsonString())))
            {
                await using var reader = await previous.ExecuteReaderAsync(ct);
                if (await reader.ReadAsync(ct))
                {
                    var saved = (JsonNode.Parse(reader.GetString(0))!["commands360"] as JsonArray)!.OfType<JsonObject>().Single(c=>Text(c,"commandId")==command);
                    if (Text(saved,"actorId")!=actor.UserId || Text(saved,"payloadHash")!=hash)
                        throw new ApiProblemException(409,"DEVICE_COMMAND_ID_REUSED","معرف أمر الجهاز مستخدم بطلب آخر.");
                    var receipt=saved["receipt"]!.DeepClone().AsObject(); receipt["alreadyApplied"]=true;
                    await reader.DisposeAsync(); await tx.CommitAsync(ct); return receipt;
                }
            }
            await using (var account = Command(db,tx,"SELECT payload::text FROM school_accounts WHERE school_id=@school AND user_id=@user",("school",actor.SchoolId),("user",target)))
            {
                var payload=await account.ExecuteScalarAsync(ct) as string;
                if (payload is null) throw new ApiProblemException(404,"DEVICE_TARGET_NOT_FOUND","الحساب المطلوب غير موجود في هذه المدرسة.");
                if (IsAdmin(JsonNode.Parse(payload)!.AsObject())) throw new ApiProblemException(403,"DEVICE_ADMIN_PROTECTED","حساب الإدارة غير مقيد بجهاز واحد.");
            }
            await using (var ensure = Command(db,tx,"INSERT INTO native_devices(school_id,user_id,installation_id,binding_payload) VALUES(@school,@user,'','{}'::jsonb) ON CONFLICT DO NOTHING",("school",actor.SchoolId),("user",target)))
                await ensure.ExecuteNonQueryAsync(ct);
            var (primary,binding)=await ReadDevice357Async(db,tx,actor.SchoolId,target,ct);
            var receipt360=new JsonObject{["ok"]=true,["schoolId"]=actor.SchoolId,["commandId"]=command,["userId"]=target,
                ["alreadyApplied"]=false,["wasBound"]=primary.Length>0&&!Yes(binding,"resetPending360"),["appliedAt"]=DateTimeOffset.UtcNow.ToString("O"),
                ["message"]="اعتمد الخادم فك الارتباط. أول جهاز يسجل دخولاً صحيحاً بعد ذلك يصبح الجهاز المعتمد."};
            var history=binding["commands360"] as JsonArray ?? new JsonArray();
            if (binding["commands360"] is null) binding["commands360"]=history;
            history.Add(new JsonObject{["commandId"]=command,["actorId"]=actor.UserId,["payloadHash"]=hash,["receipt"]=receipt360.DeepClone()});
            if (System.Text.Encoding.UTF8.GetByteCount(binding.ToJsonString())>1024*1024)
                throw new ApiProblemException(409,"DEVICE_COMMAND_HISTORY_LIMIT","سجل أوامر الجهاز يحتاج أرشفة متحققة؛ بقي الأمر محفوظاً دون حذف الإقرارات السابقة.");
            binding["resetPending360"]=true;binding["active"]=false;binding["maxDevices"]=1;
            binding["additionalDevices"]=new JsonArray();binding["requests357"]=new JsonArray();binding.Remove("deviceHash");
            await using var reset=Command(db,tx,"UPDATE native_devices SET installation_id='',binding_payload=@payload::jsonb WHERE school_id=@school AND user_id=@user",
                ("payload",binding.ToJsonString()),("school",actor.SchoolId),("user",target));
            await reset.ExecuteNonQueryAsync(ct);result=receipt360;
        }
        else if(action=="device_access_review")
        {
            RequireAdmin(actor);var requests=new JsonArray();
            await using var cmd=Command(db,tx,"SELECT user_id,binding_payload::text FROM native_devices WHERE school_id=@school ORDER BY user_id",("school",actor.SchoolId));
            await using(var reader=await cmd.ExecuteReaderAsync(ct))while(await reader.ReadAsync(ct))
            {
                var user=reader.GetString(0);var binding=JsonNode.Parse(reader.GetString(1))!.AsObject();
                foreach(var item in (binding["requests357"] as JsonArray ?? []).OfType<JsonObject>())
                {
                    var view=DeviceRequestView509(item,actor.SchoolId,user);
                    view["devices509"]=DeviceList509(actor.SchoolId,user,binding,"",true);
                    view["bindingRevision509"]=DeviceRevision509(binding);requests.Add(view);
                }
            }
            result=new {ok=true,linkedDevices509Version=1,schoolId=actor.SchoolId,requests};
        }
        else if(action=="device_access_decide")
        {
            RequireAdmin(actor);var id=Text(request,"requestId");var decision=Text(request,"decision");
            if(id.Length is < 8 or > 100 || decision is not ("approved" or "rejected"))throw new ApiProblemException(400,"INVALID_DEVICE_DECISION","حدد الطلب وقرار الموافقة أو الرفض.");
            string? target=null;
            await using(var find=Command(db,tx,"SELECT user_id FROM native_devices WHERE school_id=@school AND binding_payload->'requests357' @> @request::jsonb",("school",actor.SchoolId),("request",new JsonArray(new JsonObject{["id"]=id}).ToJsonString())))
                target=await find.ExecuteScalarAsync(ct) as string;
            if(target is null)throw new ApiProblemException(404,"DEVICE_REQUEST_NOT_FOUND","طلب الجهاز غير موجود في هذه المدرسة.");
            JsonObject targetUser;
            await using(var account=Command(db,tx,"SELECT payload::text FROM school_accounts WHERE school_id=@school AND user_id=@user AND active=true",("school",actor.SchoolId),("user",target)))
            {
                var text=await account.ExecuteScalarAsync(ct) as string;
                if(text is null || IsAdmin(JsonNode.Parse(text)!.AsObject()) && !PersonalDevice680(JsonNode.Parse(text)!.AsObject()))throw new ApiProblemException(403,"DEVICE_TARGET_UNAVAILABLE","الحساب المطلوب موقوف أو غير متاح.");
                targetUser=JsonNode.Parse(text)!.AsObject();
            }
            var (_,binding)=await ReadDevice357Async(db,tx,actor.SchoolId,target,ct);
            if(target==actor.UserId && PersonalDevice680(targetUser))throw new ApiProblemException(403,"DEVICE_REVIEWER_REQUIRED","اعتماد جهاز إضافي لحسابك يتطلب مديراً آخر.");
            if(ApprovalBoundAccount502(targetUser))StampFamilyApprovals471(binding);
            var row=(binding["requests357"] as JsonArray ?? []).OfType<JsonObject>().Single(r=>Text(r,"id")==id);
            if(Text(row,"status")!="pending")
            {
                if(Text(row,"status")!=decision)throw new ApiProblemException(409,"DEVICE_REQUEST_DECIDED","سبق اعتماد قرار مختلف لهذا الطلب.");
            }
            else
            {
                if(binding.ContainsKey("active")&&!Yes(binding,"active"))throw new ApiProblemException(409,"DEVICE_BINDING_REVOKED","أعد اعتماد ارتباط الحساب قبل مراجعة الجهاز الإضافي.");
                if(decision=="approved" && Number(row,"deviceRecovery509Version")==1)
                    ApproveDeviceRecovery509(binding,row,actor.SchoolId,targetUser);
                else if(decision=="approved")
                {
                    var max=Number(binding,"linkedDevices509Version")==1
                        ? DeviceCapacity509(binding,ApprovalBoundAccount502(targetUser)) : Math.Clamp(Number(binding,"maxDevices",1),1,3);
                    if(max>=3)throw new ApiProblemException(409,"DEVICE_LIMIT_REACHED","بلغ الحساب حد الأجهزة المعتمدة.");
                    binding["maxDevices"]=Math.Clamp(max+1,2,3);row["linkedDevices509Version"]=1;
                    BumpDeviceRevision509(binding);
                }
                row["status"]=decision;row["reviewedBy"]=actor.UserId;row["reviewedAt"]=DateTimeOffset.UtcNow.ToString("O");
                if(Number(row,"deviceRecovery509Version")!=1)row["maxDevicesAfter"]=Math.Clamp(Number(binding,"maxDevices",1),1,3);
                CheckDeviceSize509(binding);
                await SaveDevice357Async(db,tx,actor.SchoolId,target,binding,ct);
            }
            result=new {ok=true,linkedDevices509Version=1,schoolId=actor.SchoolId,userId=target,requestId=id,status=decision,
                bindingRevision509=DeviceRevision509(binding),maxDevices=Math.Clamp(Number(binding,"maxDevices",1),1,3),message=decision=="approved"?"تم اعتماد جهاز إضافي؛ يمكن الدخول عليه باسم المستخدم وكلمة المرور.":"تم رفض طلب الجهاز الإضافي."};
        }
        else
        {
            if(!IsPortal(actor.User))throw new ApiProblemException(403,"PORTAL_ACCOUNT_REQUIRED","طلب الجهاز الإضافي متاح لحساب المعلم أو ولي الأمر أو الطالب.");
            var (primary,binding)=await ReadDevice357Async(db,tx,actor.SchoolId,actor.UserId,ct);
            if(ApprovalBoundAccount502(actor.User))StampFamilyApprovals471(binding);
            var installation=Text(request,"installationId");
            if(installation.Length==0)installation=Text(request,"deviceId");
            if(installation.Length is < 12 or > 256 || !DeviceMatchesRecorded508(actor,primary,binding,installation) || binding.ContainsKey("active")&&!Yes(binding,"active"))
                throw new ApiProblemException(403,"ACCOUNT_DEVICE_ALREADY_BOUND","أرسل الطلب من جهازك المعتمد؛ لا يعتمد جهاز ثانٍ دون تصريح الإدارة.");
            var requests=binding["requests357"] as JsonArray ?? new JsonArray();
            if(action=="device_access_mine")result=new {ok=true,linkedDevices509Version=1,schoolId=actor.SchoolId,userId=actor.UserId,
                bindingRevision509=DeviceRevision509(binding),currentDeviceApproved509=true,canRevoke509=true,
                devices509=DeviceList509(actor.SchoolId,actor.UserId,binding,Hashing.Sha256Hex(installation),true),
                binding=DeviceSummary357(binding),requests=DeviceRequests509(binding,actor.SchoolId,actor.UserId)};
            else
            {
                var reason=Text(request,"reason").Trim();
                if(reason.Length is < 3 or > 1500)throw new ApiProblemException(400,"DEVICE_REASON_REQUIRED","اكتب سبب طلب الجهاز الإضافي من3 إلى1500 حرف.");
                var row=requests.OfType<JsonObject>().FirstOrDefault(r=>Text(r,"status")=="pending");
                if(row is null)
                {
                    var capacity=Number(binding,"linkedDevices509Version")==1?DeviceCapacity509(binding,ApprovalBoundAccount502(actor.User)):Number(binding,"maxDevices",1);
                    if(capacity>=3)throw new ApiProblemException(409,"DEVICE_LIMIT_REACHED","بلغ الحساب حد الأجهزة المعتمدة.");
                    row=new JsonObject{["id"]=Guid.NewGuid().ToString("N"),["userId"]=actor.UserId,["username"]=Text(actor.User,"username"),["name"]=Text(actor.User,"name"),["role"]=Text(actor.User,"role"),["reason"]=reason,["status"]="pending",["createdAt"]=DateTimeOffset.UtcNow.ToString("O")};
                    requests.Add(row);if(binding["requests357"] is null)binding["requests357"]=requests;
                    await SaveDevice357Async(db,tx,actor.SchoolId,actor.UserId,binding,ct);
                }
                result=new {ok=true,linkedDevices509Version=1,schoolId=actor.SchoolId,userId=actor.UserId,
                    bindingRevision509=DeviceRevision509(binding),devices509=DeviceList509(actor.SchoolId,actor.UserId,binding,Hashing.Sha256Hex(installation),true),
                    requestId=Text(row,"id"),status="pending",message="حُفظ طلب الجهاز الإضافي؛ بانتظار موافقة الإدارة."};
            }
        }
        await tx.CommitAsync(ct);return result;
    }
}
