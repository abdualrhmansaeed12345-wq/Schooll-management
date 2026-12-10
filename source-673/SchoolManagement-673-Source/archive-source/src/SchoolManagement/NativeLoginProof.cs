using System;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
namespace SchoolManagement.Mobile;
// Records proof only from successful native HTTPS responses. Browser claims are not accepted.
internal sealed class NativeLoginProof
{
    // Called only after the native HTTPS proof has accepted the exact manifest
    // or page. A durable sink must commit before the proof advances its cursor.
    // The owner and returned receipt are opaque native objects, never JS flags.
    internal interface IPagedStage724
    {
        object? Begin(string request,string response,string endpoint,string epoch,object owner);
        object? Page(string request,string response,string endpoint,string epoch,object owner);
        object? Complete(string request,string response,string endpoint,string epoch,object owner);
        void Cancel(object owner);
        void Reset();
    }
    internal IPagedStage724? PagedStage724 { get; set; }
    // PHP transfer_read and ReliableSync.collect use at most 256 KiB of raw bytes.
    // Base64 needs four characters per three bytes, including final padding.
    private const int MaxTransferChunkBytes326 = 256 * 1024;
    private const int MaxTransferChunkBase64Chars326 = 4 * ((MaxTransferChunkBytes326 + 2) / 3);
    private Pending? _pending;
    public bool VerifiedManager495 { get; private set; }
    private sealed class Pending
    {
        internal string Endpoint="", Epoch="", Id="", Secret="", Sha="", School="", Request="", RequestHash="";
        internal byte[] Bytes=Array.Empty<byte>(); internal int Next;
        internal DateTimeOffset Expires=DateTimeOffset.UtcNow.AddMinutes(10);
    }
    private static string Text(JsonElement x,string key)=>WorkspacePolicy.Text(x,key);
    private static bool Hex(string x){if(x.Length!=64)return false;foreach(var c in x)if(!Uri.IsHexDigit(c))return false;return true;}
    private static bool Number(JsonElement x,string key,out int n){n=0;return x.TryGetProperty(key,out var v)&&v.ValueKind==JsonValueKind.Number&&v.TryGetInt32(out n);}
    public (string Username,string School) Observe(string request,string response,string endpoint,string epoch)
        => ObserveCore(request,response,endpoint,epoch);
    private (string Username,string School) ObserveCore(string request,string response,string endpoint,string epoch,RequestScope? requestScope724=null)
    {
        ExpirePending(epoch);
        using var qdoc=JsonDocument.Parse(request);using var rdoc=JsonDocument.Parse(response);
        var q=qdoc.RootElement;var r=rdoc.RootElement;
        if(r.ValueKind!=JsonValueKind.Object||!r.TryGetProperty("ok",out var ok)||ok.ValueKind!=JsonValueKind.True)return ("","");
        var action=Text(q,"action");
        if(action=="account_login"||action=="bootstrap")
        {
            _pending=null;_paged=null;VerifiedManager495=false;var direct=WorkspacePolicy.AuthenticationProof495(request,response);
            if(direct.Username.Length>0){VerifiedManager495=direct.Administrative;return (direct.Username,direct.School);}
            if(r.TryGetProperty("pagedBootstrap",out _))
            {
                try
                {
                    StartPaged(request,q,r,endpoint,epoch);
                    if(_paged is { } pending724)
                    {
                        if(requestScope724 is not null)requestScope724.Owner=pending724;
                        var receipt724=PagedStage724?.Begin(request,response,endpoint,epoch,pending724);
                        if(requestScope724 is not null)requestScope724.StageReceipt724=receipt724;
                    }
                }
                catch(JsonException) { _paged=null; }
                catch(InvalidOperationException) { _paged=null; }
                return ("","");
            }
            if(!r.TryGetProperty("transfer",out var t)||t.ValueKind!=JsonValueKind.Object)return ("","");
            var name=Text(q,"username").Trim();var school=Text(t,"schoolId");if(school.Length==0)school=Text(r,"schoolId");
            var expected=Text(q,"schoolId");var id=Text(t,"id");var secret=Text(t,"secret");var sha=Text(t,"sha256");
            if(name.Length==0||school.Length==0||expected.Length>0&&expected!=school||!Hex(id)||!Hex(secret)||!Hex(sha)||!Number(t,"bytes",out var size)||size<1||size>64*1024*1024)return ("","");
            _pending=new Pending{Endpoint=endpoint,Epoch=epoch,School=school,Id=id,Secret=secret,Sha=sha,Bytes=new byte[size],RequestHash=Digest(request),Request=JsonSerializer.Serialize(new{action,username=name,schoolId=school})};
            return ("","");
        }
        if(action is "admin_bootstrap_page" or "admin_bootstrap_check")
        {
            try { return ObservePaged(q,r,response,endpoint,epoch,requestScope724); }
            catch(JsonException) { _paged=null;return ("",""); }
            catch(InvalidOperationException) { _paged=null;return ("",""); }
        }
        var p=_pending;if(p==null||action!="transfer_read"||p.Endpoint!=endpoint||p.Epoch!=epoch||Text(q,"transferId")!=p.Id||Text(q,"transferSecret")!=p.Secret)return ("","");
        if(Text(q,"schoolId").Length>0&&Text(q,"schoolId")!=p.School)return ("","");
        if(!Number(q,"offset",out var offset)||!Number(r,"offset",out var echoed)||!Number(r,"nextOffset",out var next)||offset!=echoed||offset<0||offset>p.Next||next<=offset||next>p.Bytes.Length){_pending=null;return ("","");}
        var encoded=Text(r,"data");if(encoded.Length>MaxTransferChunkBase64Chars326){_pending=null;return ("","");}
        byte[] chunk;try{chunk=Convert.FromBase64String(encoded);}catch(FormatException){_pending=null;return ("","");}
        if(chunk.Length>MaxTransferChunkBytes326||chunk.Length!=next-offset){_pending=null;return ("","");}
        if(offset<p.Next){if(next>p.Next||!p.Bytes.AsSpan(offset,chunk.Length).SequenceEqual(chunk))_pending=null;return ("","");}
        chunk.CopyTo(p.Bytes,offset);p.Next=next;
        if(next!=p.Bytes.Length)return ("","");
        _pending=null;
        if(!CryptographicOperations.FixedTimeEquals(SHA256.HashData(p.Bytes),Convert.FromHexString(p.Sha)))return ("","");
        try
        {
            var final=new UTF8Encoding(false,true).GetString(p.Bytes);
            var proof=WorkspacePolicy.AuthenticationProof495(p.Request,final);
            if(proof.School!=p.School)return ("","");
            VerifiedManager495=proof.Administrative;return (proof.Username,proof.School);
        }
        catch(DecoderFallbackException){return ("","");}
        catch(JsonException){return ("","");}
    }
    // Only small cursor/witness state is retained: at most 4096 collections,
    // 2 million records counted, 1 MiB of path characters, and a ten-minute lease.
    // The downloaded database remains in the existing client/storage pipeline.
    private PagedPending? _paged;
    private long _requestGeneration;
    private sealed class RequestScope
    {
        internal long Generation;
        internal string Action="", Hash="", Endpoint="", Epoch="";
        internal object? Owner;
        internal object? StageReceipt724;
        internal bool Cancelled, Observed;
    }
    // Starting credentials supersedes only temporary native proof. It never
    // removes the official local database, durable session, or workspace lock.
    public object? BeginRequest(string request,string endpoint,string epoch)
    {
        using var document=JsonDocument.Parse(request);var action=Text(document.RootElement,"action");
        if(action is "account_login" or "login" or "bootstrap")
        {
            PagedStage724?.Reset();
            _pending=null;_paged=null;VerifiedManager495=false;_requestGeneration++;
            return new RequestScope {Generation=_requestGeneration,Action=action,Hash=Digest(request),Endpoint=endpoint,Epoch=epoch};
        }
        if(action is not ("admin_bootstrap_page" or "admin_bootstrap_check" or "transfer_read"))return null;
        return new RequestScope {Generation=_requestGeneration,Action=action,Hash=Digest(request),Endpoint=endpoint,Epoch=epoch,Owner=CapturePending(request,endpoint,epoch)};
    }
    public bool IsLatestAttempt(object? captured)
        =>captured is not RequestScope scope||scope.Generation==_requestGeneration;
    public bool IsPendingResponse(object? captured)
        =>captured is not RequestScope scope||scope.Generation==_requestGeneration&&!scope.Cancelled&&!scope.Observed;
    internal object? PagedReceipt724(object? captured)
        =>captured is RequestScope scope&&scope.Generation==_requestGeneration&&scope.Observed&&!scope.Cancelled?scope.StageReceipt724:null;
    public (string Username,string School) Observe(string request,string response,string endpoint,string epoch,object? captured)
    {
        if(captured is null)return ObserveCore(request,response,endpoint,epoch);
        if(captured is not RequestScope scope||!IsPendingResponse(scope)||scope.Endpoint!=endpoint||scope.Epoch!=epoch||scope.Hash!=Digest(request))return ("","");
        scope.Observed=true;
        if(scope.Action is "admin_bootstrap_page" or "admin_bootstrap_check")
        {
            if(scope.Owner is not PagedPending||!ReferenceEquals(scope.Owner,_paged))return ("","");
        }
        else if(scope.Action=="transfer_read"&&(scope.Owner is not Pending||!ReferenceEquals(scope.Owner,_pending)))return ("","");
        var proof=ObserveCore(request,response,endpoint,epoch,scope);
        if(scope.Action is "account_login" or "bootstrap")scope.Owner=(object?)_paged??_pending;
        return proof;
    }

    private sealed class PagedPending
    {
        internal string Endpoint="", Epoch="", School="", Username="", UserId="", Installation="", Device="", RequestHash="";
        internal long Revision;
        internal bool UserSeen, Manager495, Completed724;
        internal readonly System.Collections.Generic.Dictionary<string,PagedCollection> Collections=new(StringComparer.Ordinal);
        internal DateTimeOffset Expires=DateTimeOffset.UtcNow.AddMinutes(10);
    }
    private sealed class PagedCollection
    {
        internal int Expected, Received;
        internal long Position=-1, Previous=-2;
        internal string ReplyHash="";
        internal bool Users;
    }
    private static bool True(JsonElement x,string key)=>x.ValueKind==JsonValueKind.Object&&x.TryGetProperty(key,out var value)&&value.ValueKind==JsonValueKind.True;
    private static bool Integer(JsonElement x,string key,out long value)
    {
        value=0;
        return x.ValueKind==JsonValueKind.Object&&x.TryGetProperty(key,out var node)&&node.ValueKind==JsonValueKind.Number&&node.TryGetInt64(out value)&&value>=-9007199254740991L&&value<=9007199254740991L;
    }
    private static string Digest(string value)=>Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(value)));
    private static bool Same(string left,string right)=>string.Equals(left,right,StringComparison.OrdinalIgnoreCase);
    private static bool PagePath(JsonElement parent,string field,out string key,out string[] segments)
    {
        key="";segments=Array.Empty<string>();
        if(parent.ValueKind!=JsonValueKind.Object||!parent.TryGetProperty(field,out var array)||array.ValueKind!=JsonValueKind.Array||array.GetArrayLength() is <1 or >20)return false;
        var parts=new System.Collections.Generic.List<string>();
        foreach(var item in array.EnumerateArray())
        {
            if(item.ValueKind!=JsonValueKind.String)return false;
            var part=item.GetString()??"";
            if(part.Length is <1 or >512||part is "__proto__" or "prototype" or "constructor")return false;
            parts.Add(part);
        }
        segments=parts.ToArray();key=JsonSerializer.Serialize(segments);return true;
    }
    private static bool EmptyMetadataCollection(JsonElement metadata,string[] path)
    {
        var node=metadata;
        foreach(var segment in path)
            if(node.ValueKind!=JsonValueKind.Object||!node.TryGetProperty(segment,out node))return false;
        return node.ValueKind==JsonValueKind.Array&&node.GetArrayLength()==0;
    }
    private void StartPaged(string request,JsonElement q,JsonElement r,string endpoint,string epoch)
    {
        if(!True(r,"accountAuthenticated")||!True(r,"adminKeyVerified")||!True(r,"syncAuthorized")||
           !r.TryGetProperty("scoped",out var scoped)||scoped.ValueKind!=JsonValueKind.False||
           !r.TryGetProperty("user",out var user)||user.ValueKind!=JsonValueKind.Object||
           !r.TryGetProperty("pagedBootstrap",out var manifest)||manifest.ValueKind!=JsonValueKind.Object)return;
        var name=Text(q,"username").Trim();var school=Text(r,"schoolId").Trim().ToUpperInvariant();
        var requested=Text(q,"schoolId").Trim();var userId=Text(user,"id");
        if(name.Length==0||school.Length==0||requested.Length==0||!Same(requested,school)||userId.Length==0||
           !Same(name,Text(user,"username").Trim())||Text(user,"deletedAt").Length>0||True(user,"deleted")||
           user.TryGetProperty("active",out var active)&&active.ValueKind==JsonValueKind.False)return;
        if(!Integer(r,"revision",out var revision)||revision<0||!Integer(manifest,"revision",out var manifestRevision)||manifestRevision!=revision||
           !Integer(manifest,"version",out var version)||version!=1||
           !manifest.TryGetProperty("metadata",out var metadata)||metadata.ValueKind!=JsonValueKind.Object||WorkspacePolicy.Demo(metadata)||
           !Same(WorkspacePolicy.School(metadata),school)||Encoding.UTF8.GetByteCount(metadata.GetRawText())>4*1024*1024||
           !manifest.TryGetProperty("collections",out var collections)||collections.ValueKind!=JsonValueKind.Array||collections.GetArrayLength()>4096)return;
        if(!WorkspacePolicy.Manager495(user))return;
        var pending=new PagedPending {Endpoint=endpoint,Epoch=epoch,School=school,Username=name,UserId=userId,Manager495=true,
            Installation=Text(q,"installationId"),Device=Text(q,"deviceId"),Revision=revision,RequestHash=Digest(request)};
        long total=0,pathCharacters=0;var hasUsers=false;
        foreach(var collection in collections.EnumerateArray())
        {
            if(!PagePath(collection,"path",out var key,out var segments)||!Integer(collection,"count",out var count)||count<0||count>2000000||
               !EmptyMetadataCollection(metadata,segments)||pending.Collections.ContainsKey(key))return;
            total+=count;pathCharacters+=key.Length;
            if(total>2000000||pathCharacters>1024*1024)return;
            var users=segments.Length==1&&segments[0]=="users";hasUsers|=users&&count>0;
            pending.Collections.Add(key,new PagedCollection {Expected=(int)count,Users=users});
        }
        if(hasUsers)_paged=pending;
    }
    private static bool MatchesPaged(PagedPending p,JsonElement q,string endpoint,string epoch)
        =>p.Endpoint==endpoint&&p.Epoch==epoch&&Same(Text(q,"schoolId").Trim(),p.School)&&
          Same(Text(q,"username").Trim(),p.Username)&&Text(q,"installationId")==p.Installation&&Text(q,"deviceId")==p.Device;
    // Capture an opaque instance before awaiting transport. An old failure can
    // clear only that instance, even if a newer login uses identical credentials.
    public object? CapturePending(string request,string endpoint,string epoch)
    {
        if(_pending!=null&&_pending.Expires<DateTimeOffset.UtcNow)_pending=null;
        if(_paged!=null&&_paged.Expires<DateTimeOffset.UtcNow)_paged=null;
        using var document=JsonDocument.Parse(request);var q=document.RootElement;var action=Text(q,"action");
        if(_paged is { } page&&MatchesPaged(page,q,endpoint,epoch))
        {
            if(action is "account_login" or "bootstrap")
                return Digest(request)==page.RequestHash?page:null;
            if(action is "admin_bootstrap_page" or "admin_bootstrap_check")
                return Integer(q,"expectedRevision",out var revision)&&revision==page.Revision?page:null;
        }
        if(_pending is { } transfer&&transfer.Endpoint==endpoint&&transfer.Epoch==epoch)
        {
            if(action is "account_login" or "bootstrap")return Digest(request)==transfer.RequestHash?transfer:null;
            if(action=="transfer_read"&&Text(q,"transferId")==transfer.Id&&Text(q,"transferSecret")==transfer.Secret&&
               (Text(q,"schoolId").Length==0||Text(q,"schoolId")==transfer.School))return transfer;
        }
        return null;
    }
    public void CancelPending(object? captured)
    {
        if(captured is RequestScope request){request.Cancelled=true;captured=request.Owner;}
        if(captured is null)return;
        PagedStage724?.Cancel(captured);
        if(ReferenceEquals(_paged,captured))_paged=null;
        if(ReferenceEquals(_pending,captured))_pending=null;
    }
    private void ExpirePending(string epoch)
    {
        if(_pending!=null&&(_pending.Epoch!=epoch||_pending.Expires<DateTimeOffset.UtcNow))_pending=null;
        if(_paged!=null&&(_paged.Epoch!=epoch||_paged.Expires<DateTimeOffset.UtcNow))_paged=null;
    }
    private (string Username,string School) ObservePaged(JsonElement q,JsonElement r,string response,string endpoint,string epoch,RequestScope? requestScope724=null)
    {
        var p=_paged;if(p==null)return ("","");
        if(!MatchesPaged(p,q,endpoint,epoch)||!Same(Text(r,"schoolId"),p.School)||
           !Integer(q,"expectedRevision",out var expected)||expected!=p.Revision||
           !Integer(r,"revision",out var revision)||revision!=p.Revision){_paged=null;return ("","");}
        if(Text(q,"action")=="admin_bootstrap_check")
        {
            if(!True(r,"bootstrapComplete")||!p.UserSeen){_paged=null;return ("","");}
            foreach(var collection in p.Collections.Values)if(collection.Received!=collection.Expected){_paged=null;return ("","");}
            var receipt724=PagedStage724?.Complete(q.GetRawText(),response,endpoint,epoch,p);
            if(requestScope724 is not null)requestScope724.StageReceipt724=receipt724;
            // Only a staged import keeps its completed native witness long
            // enough to replay a lost final response. Ordinary proof behavior
            // and the original lease remain unchanged.
            p.Completed724=receipt724 is not null;
            _paged=p.Completed724?p:null;
            VerifiedManager495=p.Manager495;return (p.Username,p.School);
        }
        if(p.Completed724){_paged=null;return ("","");}
        int rowLimit=Text(q,"nativeBootstrap724Token").Length==64&&Integer(q,"nativePageVersion726",out var nativePage)&&nativePage==1&&
            Integer(q,"desktopPageVersion747",out var desktopPage)&&desktopPage==1 ? 600 : 200;
        if(!PagePath(q,"path",out var path,out _)||!PagePath(r,"path",out var echoedPath,out _)||path!=echoedPath||
           !p.Collections.TryGetValue(path,out var c)||!Integer(q,"afterPosition",out var after)||
           !Integer(r,"nextPosition",out var next)||!r.TryGetProperty("hasMore",out var more)||more.ValueKind is not (JsonValueKind.True or JsonValueKind.False)||
           !r.TryGetProperty("records",out var records)||records.ValueKind!=JsonValueKind.Array||records.GetArrayLength()<1||records.GetArrayLength()>rowLimit)
        {_paged=null;return ("","");}
        var replyHash=Digest(response);
        if(after==c.Previous&&next==c.Position&&c.ReplyHash==replyHash)
        {
            var replay724=PagedStage724?.Page(q.GetRawText(),response,endpoint,epoch,p);
            if(requestScope724 is not null)requestScope724.StageReceipt724=replay724;
            return ("","");
        }
        if(after!=c.Position||c.Received+records.GetArrayLength()>c.Expected){_paged=null;return ("","");}
        var position=c.Position;var userSeen=p.UserSeen;
        foreach(var record in records.EnumerateArray())
        {
            if(!Integer(record,"position",out var at)||at<=position||record.ValueKind!=JsonValueKind.Object||
               !record.TryGetProperty("json",out var jsonNode)||jsonNode.ValueKind!=JsonValueKind.String)
            {_paged=null;return ("","");}
            var json=jsonNode.GetString()!;var hash=Text(record,"sha256");
            if(!Hex(hash)||Encoding.UTF8.GetByteCount(json)>2*1024*1024||!Same(Digest(json),hash)){_paged=null;return ("","");}
            using var rowDocument=JsonDocument.Parse(json);var row=rowDocument.RootElement;
            if(row.ValueKind!=JsonValueKind.Object||!row.TryGetProperty("id",out var id)||id.ValueKind is not (JsonValueKind.String or JsonValueKind.Number)||
               id.ValueKind==JsonValueKind.Number&&(!id.TryGetInt64(out var numericId)||numericId is < -9007199254740991L or >9007199254740991L))
            {_paged=null;return ("","");}
            if(c.Users&&Text(row,"id")==p.UserId&&Same(Text(row,"username").Trim(),p.Username))
            {
                if(Text(row,"deletedAt").Length>0||True(row,"deleted")||row.TryGetProperty("active",out var rowActive)&&rowActive.ValueKind==JsonValueKind.False)
                {_paged=null;return ("","");}
                if(!WorkspacePolicy.Manager495(row)){_paged=null;return ("","");}
                userSeen=true;
            }
            position=at;
        }
        var received=c.Received+records.GetArrayLength();
        if(next!=position||more.GetBoolean()!=(received<c.Expected)){_paged=null;return ("","");}
        var pageReceipt724=PagedStage724?.Page(q.GetRawText(),response,endpoint,epoch,p);
        if(requestScope724 is not null)requestScope724.StageReceipt724=pageReceipt724;
        c.Previous=after;c.Position=position;c.Received=received;c.ReplyHash=replyHash;
        // Independent collection responses can finish concurrently. A page
        // that started before the users page must never undo its witness.
        if(userSeen)p.UserSeen=true;
        p.Expires=DateTimeOffset.UtcNow.AddMinutes(10); // Extend only after a new verified page advances this cursor.
        return ("","");
    }

}
