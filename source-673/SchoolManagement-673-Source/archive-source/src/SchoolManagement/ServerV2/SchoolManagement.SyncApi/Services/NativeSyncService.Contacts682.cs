using System.Text.Json.Nodes;
using System.Text.RegularExpressions;
using Npgsql;
using SchoolManagement.SyncApi.Infrastructure;

namespace SchoolManagement.SyncApi.Services;

internal sealed partial class NativeSyncService
{
    private static readonly string[] ContactTables682 = ["users","guardians","staff","teachers","students"];
    private static readonly string[] ContactFields682 = ["email","phone","mobile"];
    private sealed record ContactOwner682(string Table, JsonObject Row);
    private static string ContactKey682(string field,string value)
    {
        if(field=="email"){
            var address=value.Trim().ToLowerInvariant();
            if(address.Length==0)return "";
            var match=Regex.Match(address,@"^([^@]+)@(gmail|googlemail)\.com$");
            return "email:"+(match.Success?match.Groups[1].Value.Split('+')[0].Replace(".","")+"@gmail.com":address);
        }
        var digits=string.Concat(value.Select(c=>c is >= '٠' and <= '٩'?(char)('0'+c-'٠'):c is >= '۰' and <= '۹'?(char)('0'+c-'۰'):c).Where(char.IsAsciiDigit));
        if(digits.All(c=>c=='0'))return "";
        if(digits.StartsWith("00"))digits=digits[2..];
        if(digits.Length==9&&digits[0]=='7')digits="967"+digits;
        return digits.Length==0?"":"phone:"+digits;
    }
    private static bool SameContactOwner682(ContactOwner682 a,ContactOwner682 b)
    {
        if(a.Table==b.Table)return Text(a.Row,"id")==Text(b.Row,"id");
        if ((a.Table=="staff" && b.Table=="teachers") || (a.Table=="teachers" && b.Table=="staff"))
            return Text(a.Row,"id").Length>0 && Text(a.Row,"id")==Text(b.Row,"id");
        if(b.Table=="users")(a,b)=(b,a);
        if(a.Table!="users")return false;
        string[] fields=b.Table switch{"guardians"=>["guardianId"],"staff"=>["staffId","employeeId","teacherId"],"teachers"=>["staffId","employeeId","teacherId"],"students"=>["studentId"],_=>[]};
        return fields.Any(f=>Text(a.Row,f)==Text(b.Row,"id")&&Text(a.Row,f).Length>0);
    }
    private static async Task CheckContactOwners682Async(NpgsqlConnection db,NpgsqlTransaction tx,string school,Dictionary<string,List<ContactOwner682>> candidates,CancellationToken ct)
    {
        if(candidates.Count==0)return;
        var paths=ContactTables682.ToDictionary(t=>SchoolDocumentStore.Key([t]));
        void Check(string key,ContactOwner682 owner){
            if(candidates.TryGetValue(key,out var touched)&&touched.Any(t=>!SameContactOwner682(t,owner)))
                throw new ApiProblemException(409,"SCHOOL_CONTACT_IN_USE",key.StartsWith("email:")?"البريد الإلكتروني مستخدم لشخص آخر في المدرسة.":"رقم الهاتف مستخدم لشخص آخر في المدرسة.");
        }
        foreach(var (key,owners) in candidates)
            foreach(var owner in owners)Check(key,owner);
        // Project identity/contact columns only. Documents and portraits stay in storage.
        await using(var cmd=Command(db,tx,"SELECT collection_path,jsonb_build_object('id',entity_id,'staffId',payload->>'staffId','employeeId',payload->>'employeeId','teacherId',payload->>'teacherId','guardianId',payload->>'guardianId','studentId',payload->>'studentId','email',payload->>'email','phone',payload->>'phone','mobile',payload->>'mobile')::text FROM school_records WHERE school_id=@school AND collection_path=ANY(@paths) AND(payload ?| ARRAY['email','phone','mobile'])",("school",school),("paths",paths.Keys.ToArray())))
        await using(var r=await cmd.ExecuteReaderAsync(ct)){
            while(await r.ReadAsync(ct)){
                var owner=new ContactOwner682(paths[r.GetString(0)],JsonNode.Parse(r.GetString(1))!.AsObject());
                foreach(var field in ContactFields682)Check(ContactKey682(field,Text(owner.Row,field)),owner);
            }
        }
        if(!candidates.Keys.Any(k=>k.StartsWith("email:")))return;
        await using(var exists=Command(db,tx,"SELECT to_regclass('recovery_email621') IS NOT NULL"))
            if(await exists.ExecuteScalarAsync(ct) is not true)return;
        await using var verified=Command(db,tx,"SELECT e.email,a.payload->>'guardianId',a.payload->>'staffId',a.payload->>'employeeId',a.payload->>'teacherId',a.payload->>'studentId',e.user_id FROM recovery_email621 e LEFT JOIN school_accounts a USING(school_id,user_id) WHERE e.school_id=@school",("school",school));
        await using var reader=await verified.ExecuteReaderAsync(ct);
        while(await reader.ReadAsync(ct)){
            var row=new JsonObject{["id"]=reader.GetString(6)};
            string[] links=["guardianId","staffId","employeeId","teacherId","studentId"];
            for(var i=0;i<links.Length;i++)if(!reader.IsDBNull(i+1))row[links[i]]=reader.GetString(i+1);
            Check(ContactKey682("email",reader.GetString(0)),new("users",row));
        }
    }
    private static Task CheckEnrollmentAddress682Async(NpgsqlConnection db,NpgsqlTransaction tx,Actor actor,string email,CancellationToken ct) =>
        CheckContactOwners682Async(db,tx,actor.SchoolId,new(){[ContactKey682("email",email)]=[new("users",actor.User)]},ct);

    private static async Task CheckChangedContacts682Async(NpgsqlConnection db,NpgsqlTransaction tx,string school,JsonObject before,JsonObject after,JsonArray changes,CancellationToken ct)
    {
        var candidates=new Dictionary<string,List<ContactOwner682>>();
        var paths=changes.OfType<JsonObject>().Select(c=>c["path"] as JsonArray)
            .Where(p=>p is {Count:>0}&&ContactTables682.Contains(p[0]?.ToString())&&(p.Count<3||ContactFields682.Contains(p[2]?.ToString())));
        foreach(var group in paths.GroupBy(p=>p![0]!.ToString())){
            var ids=group.Select(p=>p!.Count>=2?Text(p[1],"id"):"").ToHashSet();
            var prior=Rows(before,group.Key).ToLookup(r=>Text(r,"id"));
            foreach(var row in Rows(after,group.Key)){
                var id=Text(row,"id");if(!ids.Contains("")&&!ids.Contains(id))continue;
                var old=prior[id].FirstOrDefault();
                foreach(var field in ContactFields682){
                    var key=ContactKey682(field,Text(row,field));
                    if(key.Length==0||key==ContactKey682(field,Text(old,field)))continue;
                    if(!candidates.TryGetValue(key,out var owners))candidates.Add(key,owners=[]);
                    owners.Add(new(group.Key,row));
                }
            }
        }
        await CheckContactOwners682Async(db,tx,school,candidates,ct);
    }
    private static async Task UpdateOwnField682Async(NpgsqlConnection db,NpgsqlTransaction tx,Actor actor,string field,string value,CancellationToken ct)
    {
        if(field is not ("email" or "deviceKeyHash680"))throw new ArgumentOutOfRangeException(nameof(field));
        var path=new JsonArray("users",new JsonObject{["id"]=actor.UserId},field);
        await using var read=Command(db,tx,"SELECT payload::text FROM school_records WHERE school_id=@school AND collection_path=@path AND entity_id=@id",("school",actor.SchoolId),("path",SchoolDocumentStore.Key(["users"])),("id",actor.UserId));
        var row=JsonNode.Parse(await read.ExecuteScalarAsync(ct) as string??throw new ApiProblemException(409,"ACCOUNT_CHANGED","تغير حساب المستخدم."))!.AsObject();
        var changes=new JsonArray(new JsonObject{["path"]=path,["beforeExists"]=row.ContainsKey(field),["before"]=row[field]?.DeepClone(),["afterExists"]=true,["after"]=value});
        var store=await SchoolDocumentStore.OpenAsync(db,tx,actor.SchoolId,ct);
        await store.ApplyManyAsync(changes,ct);
        await using var update=Command(db,tx,"UPDATE school_accounts SET payload=jsonb_set(payload,ARRAY[@field],to_jsonb(@value::text)) WHERE school_id=@school AND user_id=@id AND active",("field",field),("value",value),("school",actor.SchoolId),("id",actor.UserId));
        if(await update.ExecuteNonQueryAsync(ct)!=1)throw new ApiProblemException(409,"ACCOUNT_CHANGED","تغير حساب المستخدم.");
        await SaveChangesAsync(db,tx,actor.SchoolId,actor.Revision+1,changes,ct);
        await store.SaveAsync(actor.Revision+1,ct);
    }
}
