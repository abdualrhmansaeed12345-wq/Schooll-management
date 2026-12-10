using System.Text.Json;
using System.Security.Cryptography;
using Microsoft.Data.Sqlite;
using SchoolManagement.Mobile;

// Explicit read-only diagnostic. No Save, archive, restore, identity output or
// filesystem creation against the supplied production directory.
if(args.Length!=1)throw new ArgumentException("One existing data directory is required.");
var files=Directory.GetFiles(Path.GetFullPath(args[0]),"*.db3");
var results=new List<object>();
for(int index=0;index<files.Length;index++)
{
 byte[]? bytes=null;
 try
 {
  SQLitePCL.Batteries_V2.Init();
  using var db=new SqliteConnection(new SqliteConnectionStringBuilder{DataSource=files[index],Mode=SqliteOpenMode.ReadOnly,Pooling=false}.ToString());db.Open();
  using var q=db.CreateCommand();q.CommandText="SELECT school_id FROM workspace_snapshot WHERE slot=1";
  if(q.ExecuteScalar() is not string school)continue;
  bytes=SchoolSqliteWorkspaceStore.ReadCommittedBackup403(files[index],school,512L*1024*1024).Bytes;
  using var doc=JsonDocument.Parse(bytes);var root=doc.RootElement;
  var settings=root.GetProperty("settings");var endpoint=WorkspacePolicy.Text(settings,"syncUrl");
  PortableRestoreIdentity461.Validate(root,school,endpoint);
  var users=root.GetProperty("users");
  results.Add(new{fileIndex=index,ok=true,portableBytes=bytes.Length,usersPresent=users.ValueKind==JsonValueKind.Array&&users.GetArrayLength()>0});
 }
 catch(Exception e){results.Add(new{fileIndex=index,ok=false,errorType=e.GetType().Name,message=e.Message});}
 finally{if(bytes!=null)CryptographicOperations.ZeroMemory(bytes);}
}
Console.WriteLine(JsonSerializer.Serialize(new{readOnly=true,results},new JsonSerializerOptions{WriteIndented=true}));
