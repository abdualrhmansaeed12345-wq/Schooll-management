using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using SchoolManagement.Mobile;

var root=Path.GetFullPath(args[0]);
if(root!=Path.GetFullPath("C:/SchoolManagement_Build503_QA_R1/Disaster503R1")||Directory.Exists(root))throw new Exception("Fresh owned fixture required");
Directory.CreateDirectory(root);
SchoolStorage.AppDataDirectory=Path.Combine(root,"NewDeviceEmpty");Directory.CreateDirectory(SchoolStorage.AppDataDirectory);
var external=Path.Combine(root,"ExternalCopy");Directory.CreateDirectory(external);var checks=new List<string>();
void Check(bool value,string name){if(!value)throw new Exception(name);checks.Add(name);Console.WriteLine("PASS "+name);}
Check(!Directory.EnumerateFileSystemEntries(SchoolStorage.AppDataDirectory).Any(),"New device begins without school database, preferences or original-device key");
foreach(var name in new[]{"School_Backup.smedb","chunked.smedb"}){
 var copy=Path.Combine(external,name);File.Copy(Path.Combine("C:/SchoolManagement_Build503_QA_R1/Backup22Synthetic",name),copy,false);
 var hash=SHA256.HashData(File.ReadAllBytes(copy));
 var restored=LegacyRecovery387.RestoreSeparate(copy,Path.Combine(root,"Restored"),32L*1024*1024,false);
 var data=JsonNode.Parse(SchoolSqliteWorkspaceStore.TryRead(SchoolSqliteWorkspaceStore.DatabasePath(restored.Path,WorkspacePolicy.OfficialFile))!)!;
 Check(data["settings"]!["schoolCode"]!.ToString()=="SCH-BACKUPAB"&&data["settings"]!["schoolName"]!.ToString()=="Synthetic backup school",name+" restores the original school identity from only the external portable copy");
 Check(data["invoices"]![0]!["total"]!.GetValue<int>()==100&&data["invoices"]![0]!["paid"]!.GetValue<int>()==40&&data["payments"]![0]!["amount"]!.GetValue<int>()==40,name+" preserves invoice and payment without replay");
 var operations=data["_localSyncAck317"]!["operations"]!.AsArray();Check(operations.Count==2&&operations[0]!["operationId"]!.ToString()=="OP-461-PENDING"&&operations[0]!["status"]!.ToString()=="Pending"&&operations[1]!["operationId"]!.ToString()=="OP-461-OLD-ACK"&&operations[1]!["status"]!.ToString()=="Acknowledged",name+" retains pending and acknowledged original operations");
 Check(operations.All(o=>Convert.ToHexStringLower(SHA256.HashData(Encoding.UTF8.GetBytes(o!["payloadJson"]!.ToString())))==o!["payloadHash"]!.ToString()),name+" retains immutable payload hashes");
 Check(SHA256.HashData(File.ReadAllBytes(copy)).SequenceEqual(hash)&&!Directory.EnumerateFileSystemEntries(SchoolStorage.AppDataDirectory).Any(),name+" leaves the external file and empty device directory intact");
 if(name=="chunked.smedb")Check(data["attachment"]!.ToString().Length==9*1024*1024,"Large attachment survives independent recovery");
}
File.WriteAllText(Path.Combine(root,"RESULT.json"),JsonSerializer.Serialize(new{ok=true,passed=checks.Count,checks,originalDeviceDatabaseRead=false,originalDeviceKeyUsed=false,physicalDeviceTested=false,googleDriveServiceTested=false},new JsonSerializerOptions{WriteIndented=true}));
Console.WriteLine("PORTABLE_DISASTER_503_PASS "+checks.Count);
