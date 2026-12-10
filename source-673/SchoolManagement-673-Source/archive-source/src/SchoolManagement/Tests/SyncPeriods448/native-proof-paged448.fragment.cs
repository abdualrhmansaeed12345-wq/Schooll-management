
    // Only small cursor/witness state is retained: at most 4096 collections,
    // 2 million records counted, 1 MiB of path characters, and a ten-minute lease.
    // The downloaded database remains in the existing client/storage pipeline.
    private PagedPending? _paged;
    private sealed class PagedPending
    {
        internal string Endpoint="", Epoch="", School="", Username="", UserId="", Installation="", Device="", RequestHash="";
        internal long Revision;
        internal bool UserSeen;
        internal readonly System.Collections.Generic.Dictionary<string,PagedCollection> Collections=new(StringComparer.Ordinal);
        internal readonly DateTimeOffset Expires=DateTimeOffset.UtcNow.AddMinutes(10);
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
        var pending=new PagedPending {Endpoint=endpoint,Epoch=epoch,School=school,Username=name,UserId=userId,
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
        ExpirePending(epoch);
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
        if(captured is null)return;
        if(ReferenceEquals(_paged,captured))_paged=null;
        if(ReferenceEquals(_pending,captured))_pending=null;
    }
    private void ExpirePending(string epoch)
    {
        if(_pending!=null&&(_pending.Epoch!=epoch||_pending.Expires<DateTimeOffset.UtcNow))_pending=null;
        if(_paged!=null&&(_paged.Epoch!=epoch||_paged.Expires<DateTimeOffset.UtcNow))_paged=null;
    }
    private (string Username,string School) ObservePaged(JsonElement q,JsonElement r,string response,string endpoint,string epoch)
    {
        var p=_paged;if(p==null)return ("","");
        if(!MatchesPaged(p,q,endpoint,epoch)||!Same(Text(r,"schoolId"),p.School)||
           !Integer(q,"expectedRevision",out var expected)||expected!=p.Revision||
           !Integer(r,"revision",out var revision)||revision!=p.Revision){_paged=null;return ("","");}
        if(Text(q,"action")=="admin_bootstrap_check")
        {
            _paged=null;
            if(!True(r,"bootstrapComplete")||!p.UserSeen)return ("","");
            foreach(var collection in p.Collections.Values)if(collection.Received!=collection.Expected)return ("","");
            return (p.Username,p.School);
        }
        if(!PagePath(q,"path",out var path,out _)||!PagePath(r,"path",out var echoedPath,out _)||path!=echoedPath||
           !p.Collections.TryGetValue(path,out var c)||!Integer(q,"afterPosition",out var after)||
           !Integer(r,"nextPosition",out var next)||!r.TryGetProperty("hasMore",out var more)||more.ValueKind is not (JsonValueKind.True or JsonValueKind.False)||
           !r.TryGetProperty("records",out var records)||records.ValueKind!=JsonValueKind.Array||records.GetArrayLength() is <1 or >200)
        {_paged=null;return ("","");}
        var replyHash=Digest(response);
        if(after==c.Previous&&next==c.Position&&c.ReplyHash==replyHash)return ("","");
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
                userSeen=true;
            }
            position=at;
        }
        var received=c.Received+records.GetArrayLength();
        if(next!=position||more.GetBoolean()!=(received<c.Expected)){_paged=null;return ("","");}
        c.Previous=after;c.Position=position;c.Received=received;c.ReplyHash=replyHash;p.UserSeen=userSeen;
        return ("","");
    }
