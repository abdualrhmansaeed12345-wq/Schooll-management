using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using Npgsql;
using SchoolManagement.SyncApi.Infrastructure;

namespace SchoolManagement.SyncApi.Services;

internal sealed partial class NativeSyncService
{
    // Called ONLY after the complete archive and original administrator were verified.
    // A never-synced school has no old server revision. Do not invent a prior ACK.
    private static long PortableSourceRevision767(JsonObject source,string school)
    {
        if(!source.ContainsKey("v12"))source["v12"]=new JsonObject();
        if(source["v12"] is not JsonObject extensions || source["settings"] is not JsonObject settings)
            throw new InvalidDataException("بنية نسخة الإدارة غير صالحة.");
        foreach(var link in new[]{extensions["tenant"],source["_sync"],settings["localWorkspace435"],settings["hybridLink435"]})
        {
            if(link is null)continue;
            if(link is not JsonObject || (Text(link,"schoolId") is {Length:>0} id && !string.Equals(school,id,StringComparison.OrdinalIgnoreCase)))
                throw new InvalidDataException("هوية المدرسة في النسخة غير متطابقة.");
        }
        var prior=Number(extensions["tenant"],"revision",extensions["tenant"]?["revision"]==null ? 0 : -1);
        var sync=Number(source["_sync"],"revision",source["_sync"]?["revision"]==null ? 0 : -1);
        if(prior<0||sync<0)throw new InvalidDataException("رقم مراجعة النسخة غير صالح.");
        return Math.Max(prior,sync);
    }

    private static async Task<bool> LocalReceiptMatches767Async(NpgsqlConnection db,NpgsqlTransaction tx,
        string school,string device,string digest,CancellationToken ct)
    {
        await using var cmd=Command(db,tx,"SELECT 1 FROM native_registrations r JOIN native_legacy_state s USING(school_id) WHERE r.school_id=@school AND r.device_id=@device AND r.initial_digest=@digest AND s.metadata->>'computerRecovery767'='true'",
            ("school",school),("device",device),("digest",digest));
        return await cmd.ExecuteScalarAsync(ct)!=null;
    }

    // Local operator process, no socket. The caller has the approved installation's
    // machine-private database file. Credentials are read only from its input pipe.
    internal async Task RunComputerRestore767Async()
    {
        Console.InputEncoding=new UTF8Encoding(false);
        Console.OutputEncoding=new UTF8Encoding(false);
        static void Reply(object result)=>Console.WriteLine("RESTORE767 "+JsonSerializer.Serialize(result));
        try
        {
            if(!Console.IsInputRedirected||!Console.IsOutputRedirected||
                configuration.GetValue("NativeApi:HostedRegistration489Enabled",false)||
                configuration.GetValue("SchoolDirectory:Enabled",false)||configuration.GetValue("Supabase:Enabled",false)||
                string.IsNullOrEmpty(Environment.GetEnvironmentVariable("SCHOOL_DB_CONNECTION_FILE")))
                throw new InvalidOperationException();
            var db=new NpgsqlConnectionStringBuilder(SecretConfiguration.Read("SCHOOL_DB_CONNECTION"));
            var input=await Console.In.ReadLineAsync();
            if(input is null||input.Length>65536||JsonNode.Parse(input) is not JsonObject request||
                db.Host!="127.0.0.1"||db.Database!="school_local435"||db.Username!="school_runtime435"||
                db.Port!=Number(request,"databasePort")||request.ContainsKey("transfer676"))throw new InvalidOperationException();
            var home=Path.GetDirectoryName(Path.GetFullPath(Environment.GetEnvironmentVariable("SCHOOL_DB_CONNECTION_FILE")!))!;
            var host=JsonNode.Parse(await File.ReadAllTextAsync(Path.Combine(home,"host.json")))!;
            var school=Text(request,"schoolId");
            if(school.Length==0||school!=Text(host,"schoolId")||db.Port!=Number(host,"databasePort")||
               !string.Equals(home,Text(host,"home"),StringComparison.OrdinalIgnoreCase))
                throw new ApiProblemException(409,"RECOVERY_HOST_ID","تحقق من رمز المدرسة ومسار خادم الكمبيوتر.");
            var file=Text(request,"file");
            if(!Path.IsPathFullyQualified(file)||!file.EndsWith(".smedb",StringComparison.OrdinalIgnoreCase)||
                (File.GetAttributes(file)&FileAttributes.ReparsePoint)!=0)throw new InvalidDataException();
            await using var archive=new FileStream(file,FileMode.Open,FileAccess.Read,FileShare.Read,131072,FileOptions.SequentialScan);
            if(archive.Length is <8 or >MaxRecovery676)throw new ApiProblemException(413,"RECOVERY_SIZE","حجم ملف النسخة غير مدعوم.");
            request["deviceId"]="computer-restore767-"+school;
            using var deadline=new CancellationTokenSource(TimeSpan.FromMinutes(45));
            var endpoint="local767/"+school+"/"+db.Port+"/"+Hashing.Sha256Hex(home);
            Reply(await RestorePortable767Async(request,deadline.Token,endpoint,null,archive));
        }
        catch(Exception e)
        {
            // Return only bounded, non-sensitive diagnostics, never archive content or DB errors.
            var code=(e as ApiProblemException)?.Code??"RECOVERY_COMPUTER_FAILED";
            var message=code switch
            {
                "RECOVERY_CREDENTIALS_INVALID" or "RECOVERY_TARGET_NOT_EMPTY" or "RECOVERY_INPUT_INVALID" or
                "RECOVERY_SCHOOL_MISMATCH" or "RECOVERY_PREVIEW_REQUIRED" or "RECOVERY_BASELINE_INVALID" or
                "RECOVERY_HOST_ID" or "RECOVERY_SIZE" or "RECOVERY_SERVER_STORAGE726" => e.Message,
                "RECOVERY_BACKUP_INVALID" or "RECOVERY_VALIDATION_FAILED" => "تعذر التحقق من سلامة النسخة وهوية المدرسة. اختر نسخة إدارة كاملة.",
                _ => "لم يتأكد الاسترداد. افحص الخدمة والمساحة ثم أعد فحص الملف نفسه بنفس الرموز."
            };
            Reply(new{ok=false,code,message});
            Environment.ExitCode=1;
        }
    }
}
