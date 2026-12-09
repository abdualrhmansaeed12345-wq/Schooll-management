using System.IO.Compression;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using SchoolManagement.Mobile;

internal static class LargeWorkspace720
{
    internal static void Run(string? prepareAndroid = null)
    {
        const long limit=512L*1024*1024;
        const string code="SCH-LARGEQA", name="qa-manager";
        var area=prepareAndroid is null?Directory.CreateTempSubdirectory("school-720-").FullName:Directory.CreateDirectory(prepareAndroid).FullName;
        try
        {
            var password=Convert.ToHexString(RandomNumberGenerator.GetBytes(20));
            var token=Convert.ToHexString(RandomNumberGenerator.GetBytes(24));
            var salt=Convert.ToHexString(RandomNumberGenerator.GetBytes(16));
            var hash=Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(salt+"|"+password))).ToLowerInvariant();
            var user=new {id="first-720",username=name,name="QA",role="admin",isFullAdmin=true,active=true,passwordSalt=salt,passwordHash=hash};
            var plain=Path.Combine(area,"school.json");
            using(var file=File.Create(plain))
            using(var writer=new Utf8JsonWriter(file))
            {
                writer.WriteStartObject();
                writer.WritePropertyName("settings");JsonSerializer.Serialize(writer,new { schoolCode=code,fixedSecurityCode=token,workspaceOfficialAuthenticated=true });
                writer.WritePropertyName("users");JsonSerializer.Serialize(writer,new[]{user});
                writer.WritePropertyName("studentAttachments292");writer.WriteStartArray();
                var data="data:application/octet-stream;base64,"+new string('Q',128*1024);
                for(int i=0;i<4000;i++){writer.WriteStartObject();writer.WriteString("id","QA-"+i);writer.WriteString("data",data);writer.WriteEndObject();writer.Flush();}
                writer.WriteEndArray();writer.WriteEndObject();
            }
            var credentials=new RecoveryCredentials576.Input(name,password,token);
            var archive=Path.Combine(area,"large.smedb");
            WriteArchive(plain,archive);
            var size=new FileInfo(archive).Length;
            if(size<500L*1024*1024||size>limit)throw new Exception("Wrong fixture size.");
            if(prepareAndroid!=null)
            {
                File.WriteAllText(Path.Combine(area,"generated-credentials.json"),JsonSerializer.Serialize(credentials));
                File.Delete(plain);return;
            }
            var restored=LegacyRecovery387.RestoreSeparate(archive,area,limit,false,code,credentials576:credentials);
            var db=SchoolSqliteWorkspaceStore.DatabasePath(restored.Path,WorkspacePolicy.OfficialFile);
            if(LegacyRecovery387.PrepareForReconnect574(restored.Path,limit)!=code)throw new Exception("Recovery identity changed.");
            using(var read=SnapshotFile720.Create(area,limit,s=>SchoolSqliteWorkspaceStore.WriteVerified720(db,s,limit)))
            using(var json=JsonDocument.Parse(read.Memory))
            {
                var info=RecoveryCredentials576.Assert(json.RootElement,credentials);
                if(info.SchoolId!=code||json.RootElement.GetProperty("studentAttachments292").GetArrayLength()!=4000)throw new Exception("School or attachments changed.");
                try{RecoveryCredentials576.Assert(json.RootElement,credentials with {Password=Guid.NewGuid().ToString()});throw new Exception("Wrong credentials accepted.");}catch(UnauthorizedAccessException){}
            }
            var compressed=Path.Combine(area,"save.gz");
            using(var incoming=File.OpenRead(plain))
            using(var file=File.Create(compressed))
            using(var gzip=new GZipStream(file,CompressionLevel.Fastest))incoming.CopyTo(gzip);
            var packet="GZ335:"+Convert.ToBase64String(File.ReadAllBytes(compressed));
            if(!SchoolNativeSaveCodec335.Stage720(packet,96L*1024*1024))throw new Exception("Oversized data did not take the disk path.");
            using(var staged=SnapshotFile720.Create(area,limit,s=>SchoolNativeSaveCodec335.DecodeTo720(packet,area,s,limit)))
            {
                using var original=File.OpenRead(plain);
                if(!SHA256.HashData(original).SequenceEqual(SchoolSqliteWorkspaceStore.ComputeDigest720(staged.Memory.Span)))throw new Exception("GZ335 data mismatch.");
                var local=SchoolSqliteWorkspaceStore.DatabasePath(area,"local.json");
                SchoolSqliteWorkspaceStore.Save(local,staged.Memory,code,false,"normal-save");
                using var check=SnapshotFile720.Create(area,limit,s=>SchoolSqliteWorkspaceStore.WriteVerified720(local,s,limit));
                using var image=JsonDocument.Parse(check.Memory);
                if(RecoveryCredentials576.Assert(image.RootElement,credentials).SchoolId!=code)throw new Exception("Cold open failed.");
            }
            var count=Directory.GetDirectories(area).Length;
            using(var corrupt=new FileStream(archive,FileMode.Open,FileAccess.ReadWrite)){corrupt.SetLength(size-1);}
            try{LegacyRecovery387.RestoreSeparate(archive,area,limit,false,code,credentials576:credentials);throw new Exception("Truncated backup accepted.");}
            catch(Exception error) when(error is EndOfStreamException or InvalidDataException){}
            if(Directory.GetDirectories(area).Length!=count||!File.Exists(db))throw new Exception("A failed restore changed committed workspaces.");
            Console.WriteLine($"PASS {size} encrypted bytes, 4000 attachments; restore, administrator credential, GZ335 save, cold SQLite reopen and truncated EOF");
        }
        finally{if(prepareAndroid==null)Directory.Delete(area,true);}
    }
    private static void WriteArchive(string plain,string archive)
    {
        var bytes=File.ReadAllBytes(plain);
        File.WriteAllBytes(archive,BackupCodec.Encode(bytes));
    }
}
