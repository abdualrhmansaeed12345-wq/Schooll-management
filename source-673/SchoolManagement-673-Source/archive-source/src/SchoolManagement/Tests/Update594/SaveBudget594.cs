using SchoolManagement.Mobile;
using System.IO.Compression;
const long MB=1024L*1024;
void Check(bool ok){if(!ok)throw new Exception("Budget or codec verification failed");}
Check(SchoolNativeSaveCodec335.SnapshotBudget594(true,false,768,8L*1024*MB,false)==96*MB);
Check(SchoolNativeSaveCodec335.SnapshotBudget594(true,true,768,8L*1024*MB,true)==96*MB);
Check(SchoolNativeSaveCodec335.SnapshotBudget594(true,true,384,4L*1024*MB,false)==128*MB);
Check(SchoolNativeSaveCodec335.SnapshotBudget594(true,true,768,8L*1024*MB,false)==192*MB);
Check(SchoolNativeSaveCodec335.SnapshotBudget594(false,true,0,0,false)==512*MB);
byte[] input=new byte[65537];using var output=new MemoryStream();using(var gzip=new GZipStream(output,CompressionMode.Compress,true))gzip.Write(input);
var packet="GZ335:"+Convert.ToBase64String(output.ToArray());Check(SchoolNativeSaveCodec335.Decode(packet,input.Length).SequenceEqual(input));
bool rejected=false;try{SchoolNativeSaveCodec335.Decode(packet,input.Length-1);}catch(InvalidDataException){rejected=true;}Check(rejected);
Console.WriteLine("bounded memory policy and gzip limit tests passed");

// A falsely small trailer must not bypass the streaming decompression bound.
byte[] lied=output.ToArray();System.Buffers.Binary.BinaryPrimitives.WriteUInt32LittleEndian(lied.AsSpan(lied.Length-4),1);
bool lyingRejected=false;try{SchoolNativeSaveCodec335.Decode("GZ335:"+Convert.ToBase64String(lied),input.Length-1);}catch(InvalidDataException){lyingRejected=true;}Check(lyingRejected);


// 655: a bounded gzip decode must preserve exact bytes, reject false
// trailer sizes in both directions, and retain the 96 MiB Android limit.
void RejectPacket655(byte[] data,long limit)
{
    bool rejected655=false;
    try { SchoolNativeSaveCodec335.Decode("GZ335:"+Convert.ToBase64String(data),limit); }
    catch(InvalidDataException) { rejected655=true; }
    Check(rejected655);
}
byte[] larger655=output.ToArray();
System.Buffers.Binary.BinaryPrimitives.WriteUInt32LittleEndian(larger655.AsSpan(larger655.Length-4),(uint)input.Length+1);
RejectPacket655(larger655,input.Length+1);
byte[] smaller655=output.ToArray();
System.Buffers.Binary.BinaryPrimitives.WriteUInt32LittleEndian(smaller655.AsSpan(smaller655.Length-4),(uint)input.Length-1);
RejectPacket655(smaller655,input.Length+1);
byte[] empty655;
using(var emptyStream655=new MemoryStream())
{
    using(var z=new GZipStream(emptyStream655,CompressionMode.Compress,true)) z.Write(Array.Empty<byte>());
    empty655=emptyStream655.ToArray();
}
RejectPacket655(empty655,MB);
void Boundary655()
{
    byte[] block=new byte[65536];
    block[0]=17;block[^1]=83;
    using var encoded655=new MemoryStream();
    using(var z=new GZipStream(encoded655,CompressionLevel.Fastest,true))
        for(int i=0;i<96*1024*1024/block.Length;i++) z.Write(block);
    byte[] compressed655=encoded655.ToArray();
    RejectPacket655(compressed655,96*MB-1);
    byte[] decoded655=SchoolNativeSaveCodec335.Decode("GZ335:"+Convert.ToBase64String(compressed655),96*MB);
    Check(decoded655.LongLength==96*MB);
    for(int at=0;at<decoded655.Length;at+=block.Length)
        Check(decoded655.AsSpan(at,block.Length).SequenceEqual(block));
}
Boundary655();
Console.WriteLine("655 exact gzip bytes, false trailers and 96 MiB boundary verified");
