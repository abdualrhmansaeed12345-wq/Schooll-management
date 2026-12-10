using Android.App;
using Android.OS;
using System.IO.Compression;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using SchoolManagement.Mobile;

namespace SchoolStorageTest;

[Activity(Name="com.schoolqa.storage720.StorageActivity",MainLauncher=true,Exported=true)]
public sealed class StorageActivity : Activity
{
    protected override void OnCreate(Bundle? state)
    {
        base.OnCreate(state);
        var directory=FilesDir!.AbsolutePath;
        _=Task.Run(()=>{
            try { Run(directory); File.WriteAllText(Path.Combine(directory,"result"),"PASS"); }
            catch(Exception e) { File.WriteAllText(Path.Combine(directory,"result"),e.ToString()); }
        });
    }
    private static void Run(string directory)
    {
        const long maximum=SchoolNativeSaveCodec335.LogicalLimit720;
        const string code="SCH-LARGEQA";
        var archive=Path.Combine(directory,"large.smedb");
        var credentials=JsonSerializer.Deserialize<RecoveryCredentials576.Input>(File.ReadAllText(Path.Combine(directory,"generated-credentials.json")))!;
        using var checks=File.CreateText(Path.Combine(directory,"checks"));
        void Checked(string value){checks.WriteLine(value);checks.Flush();}
        if(new FileInfo(archive).Length<500L*1024*1024)throw new InvalidDataException("Small fixture.");
        var selected=LegacyRecovery387.RestoreSeparate(archive,directory,maximum,false,code,credentials576:credentials);
        Checked("Authenticated the entire archive and verified the separate Android SQLite snapshot");
        var db=SchoolSqliteWorkspaceStore.DatabasePath(selected.Path,WorkspacePolicy.OfficialFile);
        if(LegacyRecovery387.PrepareForReconnect574(selected.Path,maximum)!=code)throw new InvalidDataException("School identity changed.");
        Checked("Restored and verified a 500 MiB encrypted school into a separate Android SQLite workspace");
        var packetFile=Path.Combine(directory,"save.gz");
        using(var file=File.Create(packetFile))
        using(var zip=new GZipStream(file,CompressionLevel.Fastest)) SchoolSqliteWorkspaceStore.WriteVerified720(db,zip,maximum);
        var packet="GZ335:"+Convert.ToBase64String(File.ReadAllBytes(packetFile));
        if(!SchoolNativeSaveCodec335.Stage720(packet,96L*1024*1024))throw new InvalidDataException("Wrong save path.");
        using(var write=SnapshotFile720.Create(directory,maximum,s=>SchoolNativeSaveCodec335.DecodeTo720(packet,directory,s,maximum)))
            SchoolSqliteWorkspaceStore.Save(db,write.Memory,code,false,"android-720-save");
        Checked("GZ335 save above 96 MiB committed on Android");
        var cold=SnapshotFile720.Create(directory,maximum,s=>SchoolSqliteWorkspaceStore.WriteVerified720(db,s,maximum));
        try
        {
            using(var data=JsonDocument.Parse(cold.Memory))
            {
                if(RecoveryCredentials576.Assert(data.RootElement,credentials).SchoolId!=code ||
                    data.RootElement.GetProperty("studentAttachments292").GetArrayLength()!=4000)throw new InvalidDataException("Lost credentials or attachments.");
            }
            var bridge=new UiStartupChunks403();
            var token=Guid.NewGuid().ToString("N");var length=Encoding.UTF8.GetCharCount(cold.Memory.Span);
            var expected=SchoolSqliteWorkspaceStore.ComputeDigest720(cold.Memory.Span);
            using var digest=IncrementalHash.CreateHash(HashAlgorithmName.SHA256);
            bridge.PrepareReader720(token,length,cold.Reader720(),cold);
            try
            {
                for(int at=0;at<length;){int size=Math.Min(UiStartupChunks403.ChunkCharacters,length-at);var slice=bridge.Read(token,at,size);
                    if(slice.Length!=size)throw new InvalidDataException("Startup chunk incomplete.");
                    digest.AppendData(Encoding.UTF8.GetBytes(slice));at+=size;}
                if(!bridge.Complete(token,length)||!expected.SequenceEqual(digest.GetHashAndReset()))throw new InvalidDataException("Startup changed.");
            }
            finally{bridge.Clear();}
        }
        finally{((IDisposable)cold).Dispose();}
        Checked("Cold Android startup supplied every byte to the WebView transport and verified the manager and all 4000 attachments");
        using(var stream=new FileStream(archive,FileMode.Open,FileAccess.Write))stream.SetLength(stream.Length-1);
        try{LegacyRecovery387.RestoreSeparate(archive,directory,maximum,false,code,credentials576:credentials);throw new Exception("Accepted a truncated file.");}
        catch(Exception error) when(error is EndOfStreamException or InvalidDataException){}
        if(!File.Exists(db))throw new InvalidDataException("Previous database unavailable.");
        Checked("Rejected truncated SMEDB and retained the restored school");
    }
}
