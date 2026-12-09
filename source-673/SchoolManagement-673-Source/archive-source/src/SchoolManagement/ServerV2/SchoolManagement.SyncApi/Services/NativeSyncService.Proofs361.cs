using System.Text.Json.Nodes;
using System.Text.RegularExpressions;
using Npgsql;
using SchoolManagement.SyncApi.Infrastructure;

namespace SchoolManagement.SyncApi.Services;
internal sealed partial class NativeSyncService
{
    private static async Task<JsonArray> StoreRequestProofs362Async(NpgsqlConnection db,NpgsqlTransaction tx,Actor actor,JsonObject operation,CancellationToken ct)
    {
        var verified=new JsonArray();var payload=operation["payload"] as JsonObject;
        if(payload?["attachments"] is not JsonArray attachments)return verified;
        if(attachments.Count>5)throw new ApiProblemException(400,"REQUEST_PROOFS_INVALID","مرفقات الطلب بحد أقصى خمس وثائق.");
        foreach(var attachment in attachments)
        {
            if(attachment is not JsonObject item||Text(item,"kind") is not ("birthCertificate" or "guardianId" or "studentId" or "studentPhoto" or "other"))throw new ApiProblemException(400,"REQUEST_PROOFS_INVALID","نوع وثيقة الطلب غير صالح.");
            var proofOperation=new JsonObject{["payload"]=new JsonObject{["proofId"]=Text(item,"proofId"),["proofData"]=Text(item,"proofData")}};
            verified.Add(await StorePaymentProof361Async(db,tx,actor,proofOperation,ct));item.Remove("proofData");
        }
        return verified;
    }
    private static async Task<string> StorePaymentProof361Async(NpgsqlConnection db,NpgsqlTransaction tx,Actor actor,JsonObject operation,CancellationToken ct)
    {
        var payload=operation["payload"] as JsonObject ?? throw new ApiProblemException(400,"PAYMENT_PAYLOAD_REQUIRED","بيانات الدفعة مطلوبة.");
        var id=Text(payload,"proofId");var raw=Text(payload,"proofData");
        if(raw.Length>2800000)throw new ApiProblemException(400,"PAYMENT_PROOF_INVALID","إثبات التحويل يتجاوز 1.5 ميجابايت.");
        var match=Regex.Match(raw,"^data:(image/jpeg|image/png|application/pdf);base64,([A-Za-z0-9+/=]+)$",RegexOptions.CultureInvariant);
        if(!match.Success)throw new ApiProblemException(400,"PAYMENT_PROOF_INVALID","أرفق صورة JPEG/PNG أو PDF لإثبات التحويل.");
        byte[] bytes;try{bytes=Convert.FromBase64String(match.Groups[2].Value);}catch(FormatException){throw new ApiProblemException(400,"PAYMENT_PROOF_INVALID","محتوى إثبات التحويل غير صالح.");}
        var mime=match.Groups[1].Value;
        var valid=bytes.Length is >=16 and <=1500000 && (mime=="image/jpeg" && bytes.AsSpan().StartsWith(new byte[]{255,216,255}) || mime=="image/png" && bytes.AsSpan().StartsWith(new byte[]{137,80,78,71,13,10,26,10}) || mime=="application/pdf" && bytes.AsSpan().StartsWith("%PDF-"u8));
        if(!valid||id!="PROOF-"+Hashing.Sha256Hex(bytes))throw new ApiProblemException(400,"PAYMENT_PROOF_INVALID","بصمة أو نوع إثبات التحويل غير مطابق.");
        await using var insert=Command(db,tx,"INSERT INTO native_online_proofs(school_id,proof_id,mime,data,created_by) VALUES(@school,@id,@mime,@data,@user) ON CONFLICT DO NOTHING",("school",actor.SchoolId),("id",id),("mime",mime),("data",bytes),("user",actor.UserId));
        await insert.ExecuteNonQueryAsync(ct);
        await using var check=Command(db,tx,"SELECT mime,data FROM native_online_proofs WHERE school_id=@school AND proof_id=@id",("school",actor.SchoolId),("id",id));
        await using var reader=await check.ExecuteReaderAsync(ct);
        if(!await reader.ReadAsync(ct)||reader.GetString(0)!=mime||!reader.GetFieldValue<byte[]>(1).AsSpan().SequenceEqual(bytes))throw new ApiProblemException(409,"PAYMENT_PROOF_MISMATCH","إثبات محفوظ بمحتوى مختلف؛ لم تُقبل الدفعة.");
        payload.Remove("proofData");return id;
    }
    private async Task<object> ReadOnlineProof361Async(NpgsqlConnection db,NpgsqlTransaction tx,Actor actor,JsonObject request,CancellationToken ct)
    {
        if (!actor.Admin) await BindDeviceAsync(db,tx,actor,request,ct,false);
        var id=Text(request,"proofId");if(!Regex.IsMatch(id,"^PROOF-[a-f0-9]{64}$"))throw new ApiProblemException(400,"PAYMENT_PROOF_INVALID","معرف إثبات التحويل غير صالح.");
        // A verified attachment is visible only through an accepted, owned request.
        var linked=await ReadRowsAsync(db,tx,actor.SchoolId,"[\"v12\",\"onlinePaymentRequests\"]","payload->>'proofId'=@proof AND (@admin OR payload->>'userId'=@user)",ct,("proof",id),("admin",actor.Admin),("user",actor.UserId));
        if(linked.Count==0)linked=await ReadRowsAsync(db,tx,actor.SchoolId,"[\"v12\",\"dataChangeRequests\"]","payload->'attachments' @> @attachment::jsonb AND (@admin OR payload->>'userId'=@user)",ct,("attachment",new JsonArray(new JsonObject{["proofId"]=id}).ToJsonString()),("admin",actor.Admin),("user",actor.UserId));
        if(linked.Count==0)linked=await ReadRowsAsync(db,tx,actor.SchoolId,"[\"v12\",\"registrationRequests\"]","payload->>'proofId'=@proof AND (@admin OR payload->>'userId'=@user)",ct,("proof",id),("admin",actor.Admin),("user",actor.UserId));
        if(linked.Count==0)throw new ApiProblemException(403,"PAYMENT_PROOF_OUT_OF_SCOPE","الوثيقة خارج نطاق الحساب.");
        await using var cmd=Command(db,tx,"SELECT mime,data FROM native_online_proofs WHERE school_id=@school AND proof_id=@proof",("school",actor.SchoolId),("proof",id));
        await using var reader=await cmd.ExecuteReaderAsync(ct);if(!await reader.ReadAsync(ct))throw new ApiProblemException(404,"PAYMENT_PROOF_NOT_FOUND","إثبات التحويل غير موجود على هذا الخادم.");
        return new{ok=true,proofId=id,mime=reader.GetString(0),mimeType=reader.GetString(0),data="data:"+reader.GetString(0)+";base64,"+Convert.ToBase64String(reader.GetFieldValue<byte[]>(1))};
    }
}
