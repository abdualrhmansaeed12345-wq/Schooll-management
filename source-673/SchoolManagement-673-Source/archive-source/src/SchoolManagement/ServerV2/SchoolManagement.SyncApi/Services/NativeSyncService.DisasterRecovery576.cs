using System.Globalization;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using Jint;
using Jint.Constraints;
using SchoolManagement.Mobile;
using SchoolManagement.SyncApi.Infrastructure;

namespace SchoolManagement.SyncApi.Services;

internal sealed partial class NativeSyncService
{
    // Local operator command only, NEVER added to ExecuteAsync or HTTP routes.
    // Legacy client backups are not server exports and contain no authoritative
    // server ACK table. Recover the reviewed committed local snapshot into a
    // new generation; archive the complete original backup, do not replay it.
    internal async Task RunDisasterRecovery576Async(string file,string archiveDirectory,bool apply,CancellationToken ct)
    {
        if(!OperatingSystem.IsLinux()||Console.IsInputRedirected||Console.IsOutputRedirected)
            throw new InvalidOperationException("استعادة المدرسة تتطلب طرفية Linux محلية لمسؤول الاستضافة.");
        const long maximum=64L*1024*1024;
        byte[] encoded;
        await using(var input=File.OpenRead(file))encoded=await BackupCodec.ReadAsync(input,maximum,ct);
        byte[]? plain=null;
        try
        {
            plain=BackupCodec.Decode(encoded,maximum);
            using var parsed=JsonDocument.Parse(plain);
            Console.Write("اسم مستخدم مدير المدرسة الأصلي: ");var username=Console.ReadLine()??"";
            var password=ReadRecoverySecret576("كلمة المرور الأصلية: ");
            var oldToken=ReadRecoverySecret576("رمز الأمان الأصلي: ");
            var proof=RecoveryCredentials576.Assert(parsed.RootElement,new(username,password,oldToken));
            var source=JsonNode.Parse(plain) as JsonObject??throw new InvalidDataException("النسخة لا تحتوي قاعدة كاملة.");
            var school=proof.SchoolId;
            var prior=source["v12"]?["tenant"];
            var oldRevision=Math.Max(Number(prior,"revision"),Number(source["_sync"],"revision"));
            if(!Yes(prior,"registered")&&oldRevision<=0)throw new InvalidDataException("هذه ليست نسخة مدرسة مرتبطة سابقاً.");
            // Packed journal must match the exact source BEFORE changing any
            // connection setting. Bound verification separately from import.
            if(source["_localSync302"]?["basePatch428"] is not null || source["settings"]?["officeBaselinePatch447"] is not null)
            {
                var engine=new Engine(o=>o.LimitMemory(320L*1024*1024).TimeoutInterval(TimeSpan.FromSeconds(30)).MaxStatements(12_000_000).LimitRecursion(256).CancellationToken(ct));
                engine.Execute(File.ReadAllText(Path.Combine(AppContext.BaseDirectory,"BusinessRules","local-baseline428.js")));
                engine.SetValue("__recoveryInput576",Encoding.UTF8.GetString(plain));
                if(!engine.Evaluate("!!SchoolLocalBaseline428.restore(JSON.parse(__recoveryInput576))").AsBoolean())
                    throw new InvalidDataException("تعذر التحقق من أساس النسخة.");
            }
            var journal=source["_localSyncAck317"];
            var operations=journal?["operations"] as JsonArray??new JsonArray();
            var pending=operations.OfType<JsonObject>().Count(o=>Text(o,"status") is not ("Acknowledged" or "Skipped"));
            foreach(var operation in operations.OfType<JsonObject>())
                oldRevision=Math.Max(oldRevision,Math.Max(Number(operation,"baseRevision"),Number(operation,"serverRevision")));
            if(oldRevision<0||oldRevision>=9007199254740990L)throw new InvalidDataException("رقم مراجعة النسخة غير صالح.");
            var revision=oldRevision+1;
            var backupHash=Hashing.Sha256Hex(encoded);
            var snapshot=(JsonObject)source.DeepClone();
            SnapshotValidator.ValidateHistorical452(snapshot,new[]{"users","years","financialYears","classes","classSubjects","subjects","students","guardians","studentGuardians292","academicHistory"},snapshot);
            var owner=Rows(snapshot,"users").Single(u=>Text(u,"id")==proof.UserId);
            if(!IsAdmin(owner)||Text(owner,"branchId").Length>0||!PasswordMatches(Text(owner,"passwordSalt"),Text(owner,"passwordHash"),password))
                throw new UnauthorizedAccessException("لم يثبت حساب الإدارة الكامل.");
            if(Rows(snapshot,"users").Any(u=>Text(u,"password").Length>0||Text(u,"temporaryPassword").Length>0))
                throw new InvalidDataException("توجد كلمات مرور صريحة في النسخة؛ يلزم فحصها قبل الاستعادة.");
            var name=Text(snapshot["settings"],"schoolName").Trim();
            if(name.Length is <3 or >120||name.Any(char.IsControl))throw new InvalidDataException("اسم المدرسة غير صالح.");
            await database.VerifySchemaAsync(ct);
            await using(var db=await database.OpenAsync(ct))
            await using(var check=db.CreateCommand())
            {
                check.CommandText="SELECT 1 FROM schools WHERE id=@school";check.Parameters.AddWithValue("school",school);
                if(await check.ExecuteScalarAsync(ct) is not null)throw new InvalidOperationException("توجد مدرسة بهذا الرمز؛ لا تستبدلها الاستعادة.");
            }
            Console.WriteLine(JsonSerializer.Serialize(new{schoolId=school,schoolName=name,backupSha256=backupHash,priorRevision=oldRevision,recoveryRevision=revision,students=Rows(snapshot,"students").Count(),staff=Rows(snapshot,"staff").Count(),invoices=Rows(snapshot,"invoices").Count(),payments=Rows(snapshot,"payments").Count(),pendingLocalOperations=pending,archivedLocalOperations=operations.Count,serverAcknowledgementsReconstructed=0,previewOnly=!apply}));
            Console.WriteLine("تنبيه: الاستعادة تعتمد صورة البيانات المحلية فقط. لا تثبت تنفيذ أي عملية على الخادم المفقود. تبقى كل العمليات في ملف النسخة الأصلي، ولا يعاد إرسالها أو اعتمادها تلقائياً.");
            if(!apply)return;
            Console.Write("للتأكيد أن الخادم القديم مفقود نهائياً وأنك راجعت محتوى النسخة، اكتب رمز المدرسة: ");
            if(!string.Equals(Console.ReadLine()?.Trim(),school,StringComparison.Ordinal))throw new OperationCanceledException("لم يؤكد المشغّل الاستعادة.");
            var token=ReadRecoverySecret576("رمز أمان جديد عشوائي (10 خانات فأكثر): ");
            var again=ReadRecoverySecret576("أعد إدخال رمز الأمان الجديد: ");
            if(token.Length is <10 or >128||!System.Text.RegularExpressions.Regex.IsMatch(token,@"\A[A-Za-z0-9_-]+\z")||
                !Hashing.FixedEqualsText(token,again)||Hashing.FixedEqualsText(token,oldToken))
                throw new InvalidDataException("يلزم رمز أمان جديد مطابق، مختلف عن القديم.");
            // Keep original bytes in an independently protected archive BEFORE
            // any DB write. The receipt contains only the digest, never secrets.
            var archive=Path.GetFullPath(archiveDirectory);
            Directory.CreateDirectory(archive,UnixFileMode.UserRead|UnixFileMode.UserWrite|UnixFileMode.UserExecute);
            if((File.GetAttributes(archive)&FileAttributes.ReparsePoint)!=0||
               (File.GetUnixFileMode(archive)&(UnixFileMode.GroupRead|UnixFileMode.GroupWrite|UnixFileMode.GroupExecute|UnixFileMode.OtherRead|UnixFileMode.OtherWrite|UnixFileMode.OtherExecute))!=0)
                throw new InvalidDataException("مجلد أرشيف الاستعادة يجب أن يكون خاصاً بالمشغّل (0700).");
            var saved=Path.Combine(archive,school+"-"+backupHash+".smedb");
            if(!File.Exists(saved))
            {
                await using var output=new FileStream(saved,new FileStreamOptions{Mode=FileMode.CreateNew,Access=FileAccess.Write,Share=FileShare.None,UnixCreateMode=UnixFileMode.UserRead|UnixFileMode.UserWrite});
                await output.WriteAsync(encoded,ct);output.Flush(true);
            }
            if((File.GetAttributes(saved)&FileAttributes.ReparsePoint)!=0||(File.GetUnixFileMode(saved)&(UnixFileMode.GroupRead|UnixFileMode.GroupWrite|UnixFileMode.GroupExecute|UnixFileMode.OtherRead|UnixFileMode.OtherWrite|UnixFileMode.OtherExecute))!=0)throw new InvalidDataException("مسار الأرشيف غير صالح.");
            using(var verify=File.OpenRead(saved))
                if(!Hashing.FixedEqualsHex(backupHash,Convert.ToHexString(SHA256.HashData(verify))))throw new InvalidDataException("أرشيف النسخة لا يطابق المصدر؛ لم تبدأ الكتابة.");
            CleanRegistrationLocalData489(snapshot);
            var settings=snapshot["settings"]!.AsObject();
            foreach(var key in new[]{"hybridLink435","localWorkspace435","officeBaselinePatch447","isScopedDevice","officeScoped"})settings.Remove(key);
            settings["schoolCode"]=school;settings["schoolName"]=name;settings["loginOtpEnabled"]=false;settings["deviceBindingEnabled"]=true;
            var extensions=snapshot["v12"]!.AsObject();extensions["tenant"]=new JsonObject{["schoolId"]=school};
            // This local queue is archived in the original, not imported as
            // accepted server work. No business transaction is re-executed.
            extensions.Remove("portalQueue");
            var oldIdentity=Text(snapshot,"_serverSchoolIdentity527");
            snapshot["_serverSchoolIdentity527"]=Guid.NewGuid().ToString("N");
            var digest=Hashing.Sha256Hex(CanonicalJson(snapshot));
            var restoredAt=DateTime.UtcNow.ToString("yyyy-MM-ddTHH:mm:ss.fffZ",CultureInfo.InvariantCulture);
            var metadata=new JsonObject{["disasterRecovery576"]=true,["backupSha256"]=backupHash,["priorServerIdentity"]=oldIdentity,
                ["priorRevision"]=oldRevision,["recoveryRevision576"]=revision,["recoveryAt576"]=restoredAt,
                ["archivedLocalOperations"]=operations.Count,["pendingLocalOperations"]=pending,
                ["yearResetRevision"]=revision,["yearResetAt"]=restoredAt};
            await using var target=await database.OpenAsync(ct);
            await using var tx=await target.BeginTransactionAsync(ct);
            await using(var gate=Command(target,tx,"SELECT pg_advisory_xact_lock(338001)"))await gate.ExecuteNonQueryAsync(ct);
            await using(var gate=Command(target,tx,"SELECT pg_advisory_xact_lock(hashtextextended(@school,337))",("school",school)))await gate.ExecuteNonQueryAsync(ct);
            await using(var exists=Command(target,tx,"SELECT 1 FROM schools WHERE id=@school",("school",school)))
                if(await exists.ExecuteScalarAsync(ct) is not null)throw new InvalidOperationException("توجد مدرسة بهذا الرمز؛ لم تُستبدل بياناتها.");
            await using(var quota=Command(target,tx,"SELECT count(*) FROM native_registrations"))
                if(Convert.ToInt64(await quota.ExecuteScalarAsync(ct))>=Math.Clamp(configuration.GetValue("NativeApi:MaxRegisteredSchools",100),1,10000))throw new InvalidOperationException("بلغ الخادم حد عدد المدارس.");
            await using(var insert=Command(target,tx,"INSERT INTO schools(id,name,token_hash,current_revision,snapshot) VALUES(@school,@name,@token,@revision,@snapshot::jsonb)",("school",school),("name",name),("token",Hashing.Sha256Hex(token)),("revision",revision),("snapshot",snapshot.ToJsonString())))await insert.ExecuteNonQueryAsync(ct);
            var store=await SchoolDocumentStore.InitializeAsync(target,tx,school,snapshot,revision,ct);
            await SyncService.SyncAccountsAsync(target,tx,school,snapshot,ct);
            if(!JsonNode.DeepEquals(snapshot,await store.ReadAsync(null,ct)))throw new InvalidDataException("قراءة قاعدة الاستعادة لا تطابق الصورة المحفوظة.");
            await using(var row=Command(target,tx,"INSERT INTO native_legacy_state(school_id,metadata,device_commands) VALUES(@school,@meta::jsonb,'[]'::jsonb)",("school",school),("meta",metadata.ToJsonString())))await row.ExecuteNonQueryAsync(ct);
            await using(var row=Command(target,tx,"INSERT INTO native_registrations(school_id,owner_id,device_id,initial_digest) VALUES(@school,@owner,@device,@digest)",("school",school),("owner",proof.UserId),("device","disaster-recovery576-console"),("digest",digest)))await row.ExecuteNonQueryAsync(ct);
            // No synthetic native_operations or device bindings. Old cursor
            // and old operation timestamps are fenced by the reset barrier.
            await tx.CommitAsync(ct);
            Console.WriteLine(JsonSerializer.Serialize(new{ok=true,schoolId=school,revision,backupSha256=backupHash,roundtripVerified=true,oldAcknowledgementsImported=false,requiresFreshDeviceLogin=true}));
        }
        finally{CryptographicOperations.ZeroMemory(encoded);if(plain is not null)CryptographicOperations.ZeroMemory(plain);}
    }
    private static string ReadRecoverySecret576(string prompt)
    {
        Console.Write(prompt);
        var buffer=new StringBuilder();
        while(true)
        {
            var key=Console.ReadKey(intercept:true);
            if(key.Key==ConsoleKey.Enter){Console.WriteLine();return buffer.ToString();}
            if(key.Key==ConsoleKey.Escape)throw new OperationCanceledException();
            if(key.Key==ConsoleKey.Backspace){if(buffer.Length>0)buffer.Length--;continue;}
            if(!char.IsControl(key.KeyChar)&&buffer.Length<1024)buffer.Append(key.KeyChar);
        }
    }
}
