using System.Diagnostics;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Microsoft.Maui.Storage;
using SchoolManagement.Mobile;

if(args.Any(x=>x!="--over-600mib"))throw new ArgumentException("Supported option: --over-600mib");
var passed=new List<string>();var failed=new List<string>();
async Task Case(string name,Func<Task> run)
{
    try{await run();passed.Add(name);Console.WriteLine("PASS "+name);}
    catch(Exception error){failed.Add(name+": "+error);Console.Error.WriteLine("FAIL "+name+": "+error.Message);}
}
void Check(bool value,string message){if(!value)throw new InvalidOperationException(message);}
async Task Refuse<T>(Func<Task> run)where T:Exception
{
    try{await run();}catch(Exception error)when(error is T){return;}
    throw new InvalidOperationException("Expected "+typeof(T).Name);
}
var plain=Fixture731.Plain();
var legacy=BackupCodec.Encode(plain);
byte[] framed;
using(var input=new MemoryStream(plain,false))using(var output=new MemoryStream())
{
    BackupCodec.EncodeTo723(input,output,plain.LongLength,plain.LongLength);framed=output.ToArray();
}
async Task AssertProvider(byte[] archive,long maximum,RecoveryCredentials576.Input? credentials=null)
{
    using var provider=new ProviderStream731(new MemoryStream(archive,false),3);
    var proof=await RecoveryCredentials576.AssertArchive676Async(provider,maximum,credentials??Fixture731.Credentials);
    Check(proof==new RecoveryCredentials576.Verified(Fixture731.School,Fixture731.User),"Original school/actor identity changed.");
    Check(!provider.Disposed,"The verifier closed a stream owned by its caller.");
    Check(provider.BytesRead==archive.LongLength,"The verifier did not consume the authenticated archive exactly.");
}
await Case("local disk decode accepts nonseekable archives and withholds completion on a corrupt final tag",async()=>{
    foreach(var archive in new[]{legacy,framed})
    {
        using var provider=new ProviderStream731(new MemoryStream(archive,false),3);
        using var output=new MemoryStream();long reported=0;
        BackupCodec.DecodeTo720(provider,output,plain.Length,(done,total)=>{Check(total==plain.Length&&done>=reported,"Invalid read progress");reported=done;});
        Check(reported==plain.Length&&plain.SequenceEqual(output.ToArray())&&!provider.Disposed,"Incomplete restore");
    }
    var broken=(byte[])framed.Clone();broken[^1]^=0x20;bool complete=false;
    using var bad=new ProviderStream731(new MemoryStream(broken,false),3);
    await Refuse<CryptographicException>(()=>Task.Run(()=>BackupCodec.DecodeTo720(bad,Stream.Null,plain.Length,(done,total)=>complete|=done==total)));
    Check(!complete,"Corrupt EOF signaled a complete read");
});
await Case("legacy archive accepts a short nonseekable provider without owning its lifetime",()=>AssertProvider(legacy,plain.Length));
await Case("framed archive accepts a short nonseekable provider with the exact identity",()=>AssertProvider(framed,plain.Length));
await Case("a legacy stream begins at the caller's current position",async()=>
{
    using var input=new MemoryStream(new byte[]{11,22,33}.Concat(legacy).ToArray(),false);input.Position=3;
    var proof=await RecoveryCredentials576.AssertArchive676Async(input,plain.Length,Fixture731.Credentials);
    Check(proof.SchoolId==Fixture731.School&&input.Position==input.Length,"The archive was rewound outside its selected range.");
});
await Case("legacy plaintext byte limit includes the replayed prefix",async()=>
{
    using var input=new ProviderStream731(new MemoryStream(legacy,false),5);
    await Refuse<System.IO.InvalidDataException>(()=>RecoveryCredentials576.AssertArchive676Async(input,plain.Length-1,Fixture731.Credentials));
    Check(!input.Disposed,"Rejected source was closed by the verifier.");
});
await Case("wrong original password cannot admit a legacy provider archive",()=>Refuse<UnauthorizedAccessException>(()=>AssertProvider(legacy,plain.Length,Fixture731.Credentials with{Password="wrong"})));
await Case("wrong original security token cannot admit a framed archive",()=>Refuse<UnauthorizedAccessException>(()=>AssertProvider(framed,plain.Length,Fixture731.Credentials with{SecurityCode="wrong-token-731"})));
await Case("changed legacy authentication tag remains rejected",()=>
{
    var changed=(byte[])legacy.Clone();changed[20]^=0x80;
    return Refuse<CryptographicException>(()=>AssertProvider(changed,plain.Length));
});
await Case("changed framed body remains rejected",()=>
{
    var changed=(byte[])framed.Clone();changed[52]^=0x80;
    return Refuse<CryptographicException>(()=>AssertProvider(changed,plain.Length));
});
await Case("truncated framed authenticated EOF remains rejected",()=>Refuse<EndOfStreamException>(()=>AssertProvider(framed[..^7],plain.Length)));
await Case("trailing framed bytes remain rejected",()=>Refuse<System.IO.InvalidDataException>(()=>AssertProvider(framed.Concat(new byte[]{1}).ToArray(),plain.Length)));
await Case("the hosted eight-GiB framing limit still rejects an oversized declaration",()=>
{
    var oversized=(byte[])framed.Clone();System.Buffers.Binary.BinaryPrimitives.WriteInt64LittleEndian(oversized.AsSpan(36),BackupCodec.HostedMaximumBytes726+1);
    return Refuse<System.IO.InvalidDataException>(()=>AssertProvider(oversized,BackupCodec.HostedMaximumBytes726));
});
await Case("unknown archive format remains rejected",()=>Refuse<System.IO.InvalidDataException>(()=>AssertProvider(Encoding.ASCII.GetBytes("UNKNOWN!extra"),plain.Length)));
await Case("provider cancellation propagates without closing the caller's stream",async()=>
{
    using var input=new ProviderStream731(new MemoryStream(legacy,false),8){ReadLimit=8};
    await Refuse<OperationCanceledException>(()=>RecoveryCredentials576.AssertArchive676Async(input,plain.Length,Fixture731.Credentials));
    Check(!input.Disposed,"Cancellation closed the caller-owned provider.");
});
await Case("actual logged-out hosted entry accepts a legacy nonseekable selection",async()=>
{
    var page=new MainPage();
    await page.RunHosted731(new FileResult("synthetic-legacy.smedb",()=>new ProviderStream731(new MemoryStream(legacy,false),7)));
    Check(page.Handoffs731==1&&page.Identity731?.SchoolId==Fixture731.School&&page.Identity731.UserId==Fixture731.User,"The real entry did not hand off the authenticated school: "+page.LastError731);
    Check(page.LocalWorkspaceWrites731==0,"Hosted preflight wrote a local workspace.");
});
await Case("actual hosted entry rechecks session after provider verification",async()=>
{
    var page=new MainPage();bool changed=false;
    await page.RunHosted731(new FileResult("synthetic-framed.smedb",()=>new ProviderStream731(new MemoryStream(framed,false),7,()=>{if(!changed){changed=true;page.ChangeSession731();}})));
    Check(page.Handoffs731==0&&page.LocalWorkspaceWrites731==0,"A stale session handed off the school or changed the workspace.");
});

if(args.Contains("--over-600mib"))await Case("actual hosted entry authenticates a streamed 601MiB archive before handoff",async()=>
{
    // Valid synthetic JSON followed by whitespace exercises the actual byte
    // budget and authenticated streaming frames without a huge JSON DOM or
    // pretending to be a large-school business/runtime acceptance fixture.
    const long size=601L*1024*1024;
    var path=Path.Combine(Path.GetTempPath(),"school-restore731-"+Guid.NewGuid().ToString("N")+".smedb");
    try
    {
        using(var input=new PaddedJson731(plain,size))
        using(var output=new FileStream(path,FileMode.CreateNew,FileAccess.Write,FileShare.None))
            BackupCodec.EncodeTo723(input,output,size,BackupCodec.MaximumStreamBytes723);
        Check(new FileInfo(path).Length>600L*1024*1024,"The large archive did not cross the original entry limit.");
        var page=new MainPage();
        await page.RunHosted731(new FileResult(path,()=>new ProviderStream731(File.OpenRead(path),65536)));
        Check(page.Handoffs731==1&&page.Identity731?.SchoolId==Fixture731.School,"Supported streamed archive rejected at the real entry: "+page.LastError731);
        Check(page.LocalWorkspaceWrites731==0,"A hosted preflight changed the local workspace.");
    }
    finally{if(File.Exists(path))File.Delete(path);}
});

Console.WriteLine(JsonSerializer.Serialize(new{suite="restore-connection731",passed=passed.Count,failed=failed.Count,cases=passed,failures=failed,
    actualProductionEntryAndCodec=true,uiAndDestinationSimulated=true,actualServerContact=false,actualVpnUsed=false,
    largeTransportFixture=args.Contains("--over-600mib"),peakBytes=Process.GetCurrentProcess().PeakWorkingSet64}));
return failed.Count==0?0:1;

internal static class Fixture731
{
    internal const string School="SCH-VPNRESTX",User="ADMIN-ORIGINAL-731";
    private const string Salt="SyntheticRestoreSalt731";
    internal static readonly RecoveryCredentials576.Input Credentials=new("original-admin","SyntheticRestorePassword731!","SyntheticOriginalToken731-12345");
    internal static byte[] Plain()=>JsonSerializer.SerializeToUtf8Bytes(new
    {
        settings=new{schoolCode=School,fixedSchoolCode=School,syncToken=Credentials.SecurityCode,fixedSecurityCode=Credentials.SecurityCode,
            syncUrl="https://original.synthetic.invalid/api/sync",syncV6=new{schoolId=School,token=Credentials.SecurityCode}},
        users=new[]{new{id=User,username=Credentials.Username,role="admin",active=true,passwordSalt=Salt,
            passwordHash=Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(Salt+"|"+Credentials.Password))).ToLowerInvariant()}},
        _localSyncAck317=new{endpoint="https://original.synthetic.invalid/api/sync",operations=new[]{new{id="OP-ORIGINAL-731",status="Pending",payload="original immutable payload"}}}
    });
}

internal sealed class ProviderStream731(Stream inner,int maximumRead,Action? onRead=null):Stream
{
    internal bool Disposed;internal long BytesRead;internal long ReadLimit=long.MaxValue;
    public override int Read(Span<byte> buffer)
    {
        ObjectDisposedException.ThrowIf(Disposed,this);
        if(BytesRead>=ReadLimit)throw new OperationCanceledException("Synthetic provider canceled its read.");
        onRead?.Invoke();int count=inner.Read(buffer[..Math.Min(buffer.Length,maximumRead)]);BytesRead+=count;return count;
    }
    public override int Read(byte[] buffer,int offset,int count)=>Read(buffer.AsSpan(offset,count));
    public override bool CanRead=>!Disposed;public override bool CanSeek=>false;public override bool CanWrite=>false;
    public override long Length=>throw new NotSupportedException();public override long Position{get=>throw new NotSupportedException();set=>throw new NotSupportedException();}
    public override long Seek(long offset,SeekOrigin origin)=>throw new NotSupportedException();public override void SetLength(long value)=>throw new NotSupportedException();
    public override void Write(byte[] buffer,int offset,int count)=>throw new NotSupportedException();public override void Flush(){}
    protected override void Dispose(bool disposing){Disposed=true;if(disposing)inner.Dispose();base.Dispose(disposing);}
}
internal sealed class PaddedJson731(byte[] json,long size):Stream
{
    private long position;
    public override int Read(Span<byte> buffer)
    {
        int count=(int)Math.Min(buffer.Length,size-position);if(count==0)return 0;
        buffer[..count].Fill(32);
        if(position<json.Length)json.AsSpan((int)position,Math.Min(count,json.Length-(int)position)).CopyTo(buffer);
        position+=count;return count;
    }
    public override int Read(byte[] buffer,int offset,int count)=>Read(buffer.AsSpan(offset,count));
    public override bool CanRead=>true;public override bool CanSeek=>false;public override bool CanWrite=>false;
    public override long Length=>size;public override long Position{get=>position;set=>throw new NotSupportedException();}
    public override long Seek(long offset,SeekOrigin origin)=>throw new NotSupportedException();public override void SetLength(long value)=>throw new NotSupportedException();
    public override void Write(byte[] buffer,int offset,int count)=>throw new NotSupportedException();public override void Flush(){}
}
