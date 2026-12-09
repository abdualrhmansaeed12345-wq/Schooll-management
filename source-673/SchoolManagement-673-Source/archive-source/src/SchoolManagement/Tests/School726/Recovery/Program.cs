using System.Diagnostics;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using SchoolManagement.SyncApi.Infrastructure;
using SchoolManagement.SyncApi.Services;

bool large = args.Contains("--five-gib");
var count = large ? 81920 : 29;
var collection = large ? "studentDocuments" : "studentAttachments292";
using var fixture = new Archive(count, collection);
using var projection = new RecoveryRows726();
using var json = projection.Read(fixture, CancellationToken.None);
var root = json.RootElement;
if (root.GetProperty("users")[0].GetProperty("role").GetString() != "admin" ||
    root.GetProperty(collection).GetArrayLength() != count) throw new Exception("Identity or count changed.");
long expanded = 0;
foreach (var item in root.GetProperty(collection).EnumerateArray())
{
    var row = projection.Resolve(item);
    if (row.GetProperty("id").GetInt32() != expanded || row.GetProperty("data").GetString() != Archive.Body((int)expanded))
        throw new Exception("Original attachment differs.");
    var stored = projection.Expand(JsonNode.Parse(item.GetRawText()));
    if (!JsonNode.DeepEquals(stored,JsonNode.Parse(row.GetRawText()))) throw new Exception("PostgreSQL import image differs.");
    expanded++;
}
RecoveryBaseline579.Verify(root,CancellationToken.None,fixture.Position,projection.Resolve);
if (large && fixture.Position <= 5L*1024*1024*1024) throw new Exception("Fixture smaller than five GiB.");
Console.WriteLine(JsonSerializer.Serialize(new { passed=true, rows=count, bytes=fixture.Position,
    metadataBytes=Encoding.UTF8.GetByteCount(root.GetRawText()), peakBytes=Process.GetCurrentProcess().PeakWorkingSet64 }));

sealed class Archive(int count, string collection) : Stream
{
    private byte[] _block = Encoding.UTF8.GetBytes("{\"users\":[{\"id\":\"u\",\"role\":\"admin\"}],\"" + collection + "\":[");
    private int _offset, _row;
    private long _read;
    internal static string Body(int row) => "data:application/octet-stream;base64," + new string((char)('A'+row%26),65536);
    public override int Read(byte[] buffer,int offset,int size)
    {
        if (_offset == _block.Length)
        {
            if (_row > count) return 0;
            _block = _row==count ? "]}"u8.ToArray() : Encoding.UTF8.GetBytes((_row==0?"":",")+JsonSerializer.Serialize(new { id=_row, data=Body(_row) }));
            _row++; _offset=0;
        }
        int length=Math.Min(size,_block.Length-_offset);
        _block.AsSpan(_offset,length).CopyTo(buffer.AsSpan(offset)); _offset+=length;_read+=length;return length;
    }
    public override bool CanRead=>true;public override bool CanSeek=>false;public override bool CanWrite=>false;
    public override long Length=>throw new NotSupportedException();public override long Position{get=>_read;set=>throw new NotSupportedException();}
    public override void Flush(){}public override long Seek(long a,SeekOrigin b)=>throw new NotSupportedException();
    public override void SetLength(long a)=>throw new NotSupportedException();public override void Write(byte[] a,int b,int c)=>throw new NotSupportedException();
}
