using SchoolManagement.Mobile;
using System.Diagnostics;

var credentials=new RecoveryCredentials576.Input("qaadmin","SyntheticOwnerPassword576!","SyntheticOldRecoveryToken576-12345");
using var file=File.OpenRead(args[0]);
var proof=await RecoveryCredentials576.AssertArchive676Async(file,600L<<20,credentials);
if(proof.SchoolId!="SCH-BACKUPAB" || proof.UserId!="admin")throw new InvalidDataException();
Console.WriteLine($"Client archive {file.Length} bytes, peak working set {Process.GetCurrentProcess().PeakWorkingSet64} bytes");
