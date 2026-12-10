using System.Text;
using System.Text.Json.Nodes;
using Npgsql;
using SchoolManagement.SyncApi.Infrastructure;

namespace SchoolManagement.SyncApi.Services;

// Read-only bootstrap pages use the existing account + school-token checks.
// A changed revision invalidates the entire candidate, never a saved workspace.
internal sealed partial class NativeSyncService
{
    private static readonly System.Text.Json.JsonSerializerOptions BootstrapPayloadOptions = new()
    {
        Encoder=System.Text.Encodings.Web.JavaScriptEncoder.UnsafeRelaxedJsonEscaping
    };
    private const int BootstrapPageBytes373 = 2 * 1024 * 1024;
    private static async Task<JsonObject> BootstrapManifest373Async(NpgsqlConnection db,NpgsqlTransaction tx,Actor actor,CancellationToken ct)
    {
        RequireAdmin(actor);
        await using var metadata = Command(db,tx,"SELECT metadata::text FROM school_documents WHERE school_id=@school",("school",actor.SchoolId));
        var json=(string?)await metadata.ExecuteScalarAsync(ct) ?? throw new InvalidDataException("Document metadata missing.");
        if(Encoding.UTF8.GetByteCount(json)>4*1024*1024)throw new ApiProblemException(413,"METADATA_TOO_LARGE","بيانات التعريف غير المفهرسة تحتاج معالجة قبل التنزيل.");
        var collections=new JsonArray();
        await using var cmd=Command(db,tx,"SELECT collection_path,record_count,export_budget_bytes FROM school_collections WHERE school_id=@school ORDER BY collection_path",("school",actor.SchoolId));
        await using var reader=await cmd.ExecuteReaderAsync(ct);
        while(await reader.ReadAsync(ct))
        {
            var path=SchoolDocumentStore.Path(reader.GetString(0));
            if(path.Length is <1 or >20 || path.Any(p=>p.Length==0 || p is "__proto__" or "constructor" or "prototype"))throw new ApiProblemException(409,"BOOTSTRAP_PATH_INVALID","مسار مجموعة قديمة غير صالح للتنزيل المقسم؛ البيانات محفوظة.");
            if(collections.Count>=4096)throw new ApiProblemException(413,"BOOTSTRAP_MANIFEST_TOO_LARGE","قائمة مجموعات المدرسة تتجاوز ميزانية التعريف.");
            // Stored export budgets include escaped Unicode/JSON formatting.
            // They are not compact page sizes. Use the existing unknown-size
            // representation; clients still enforce their actual byte limit
            // on every hashed page before returning a candidate workspace.
            collections.Add(new JsonObject { ["path"]=new JsonArray(path.Select(p=>(JsonNode?)JsonValue.Create(p)).ToArray()),["count"]=reader.GetInt64(1),["bytes"]=reader.GetInt64(1)==0?JsonValue.Create(0):null });
        }
        return new JsonObject { ["version"]=1,["revision"]=actor.Revision,["metadata"]=JsonNode.Parse(json),["collections"]=collections,["maxPageRecords"]=200,["maxPageBytes"]=BootstrapPageBytes373 };
    }
    private static async Task<object> ReadBootstrapPage373Async(NpgsqlConnection db,NpgsqlTransaction tx,Actor actor,JsonObject request,CancellationToken ct)
    {
        RequireAdmin(actor);
        if(Number(request,"expectedRevision",-1)!=actor.Revision)throw new ApiProblemException(409,"PAGE_REVISION_CHANGED","تغيرت بيانات المدرسة أثناء التنزيل؛ أعد الدخول لاستقبال مراجعة واحدة متناسقة. بيانات الجهاز لم تتغير.");
        if(Text(request,"action")=="admin_bootstrap_check")return new {ok=true,schoolId=actor.SchoolId,revision=actor.Revision,bootstrapComplete=true};
        var path=request["path"] as JsonArray;
        if(path is null || path.Count is <1 or >20 || path.Any(p=>p is not JsonValue value || !value.TryGetValue<string>(out var s) || s.Length is <1 or >512 || s is "__proto__" or "prototype" or "constructor"))throw new ApiProblemException(400,"PAGE_PATH_INVALID","مسار صفحة البيانات غير صالح.");
        var key=SchoolDocumentStore.Key(path.Select(p=>p!.GetValue<string>()));
        var after=Number(request,"afterPosition",-2);
        if(after< -1)throw new ApiProblemException(400,"PAGE_CURSOR_INVALID","مؤشر صفحة البيانات غير صالح.");
        // Only paged native clients opt in to a larger, still bounded reply.
        // A 5 MiB file plus base64/JSON no longer has to fit a 2 MiB page.
        bool nativePage=Number(request,"nativePageVersion726")==1;
        var pageBudget=nativePage ? 8*1024*1024 : BootstrapPageBytes373;
        int rowLimit=nativePage&&Number(request,"desktopPageVersion747")==1 ? 600 : 200;
        var records=new JsonArray();long last=after,bytes=0;var hasMore=false;
        // Probe one extra size, never an extra large payload, to establish the next cursor.
        long through=after,estimate=0;
        int estimatedRows=0;
        await using(var sizes=Command(db,tx,"SELECT position,export_budget_bytes FROM school_records WHERE school_id=@school AND collection_path=@path AND position>@after ORDER BY position LIMIT @scan",("school",actor.SchoolId),("path",key),("after",after),("scan",rowLimit+1)))
        await using(var sizesReader=await sizes.ExecuteReaderAsync(ct))
        while(await sizesReader.ReadAsync(ct))
        {
            var cost=sizesReader.IsDBNull(1)?BootstrapPageBytes373:Math.Max(1,sizesReader.GetInt64(1))+192;
            if(estimatedRows==rowLimit || (estimatedRows>0 && estimate+cost>pageBudget-8192)){hasMore=true;break;}
            through=sizesReader.GetInt64(0);
            estimatedRows++;estimate+=cost;
        }
        if(estimatedRows==0)
        {
            await using(var exists=Command(db,tx,"SELECT 1 FROM school_collections WHERE school_id=@school AND collection_path=@path",("school",actor.SchoolId),("path",key)))
                if(await exists.ExecuteScalarAsync(ct) is null)throw new ApiProblemException(404,"COLLECTION_NOT_INDEXED","مجموعة الصفحة غير موجودة.");
        }
        await using(var cmd=Command(db,tx,"SELECT position,payload::text FROM school_records WHERE school_id=@school AND collection_path=@path AND position>@after AND position<=@through ORDER BY position",("school",actor.SchoolId),("path",key),("after",after),("through",through)))
        await using(var reader=await cmd.ExecuteReaderAsync(ct))
        while(await reader.ReadAsync(ct))
        {
            var payload=JsonNode.Parse(reader.GetString(1))!.ToJsonString(BootstrapPayloadOptions);
            // Wire encoding escapes this string. Count its serialized size, not
            // only PostgreSQL text bytes, so the response is bounded as well.
            var size=System.Text.Json.JsonSerializer.SerializeToUtf8Bytes(payload).LongLength+192;
            if(size>pageBudget-8192)throw new ApiProblemException(413,"PAGE_RECORD_TOO_LARGE","السجل المفرد يتجاوز ميزانية الصفحة؛ يلزم فصل مرفقاته دون حذف البيانات.");
            if(bytes+size>pageBudget-8192){hasMore=true;break;}
            last=reader.GetInt64(0);bytes+=size;
            records.Add(new JsonObject { ["position"]=last,["json"]=payload,["sha256"]=Hashing.Sha256Hex(payload) });
        }
        return new {ok=true,schoolId=actor.SchoolId,revision=actor.Revision,path,records,hasMore,nextPosition=last};
    }
}
