using System.Security.Cryptography;
using System.Text.Json;
using SchoolManagement.Mobile;
internal static class BindingProgram489 {
 const string A="SCH-AAAAAA",B="SCH-BBBBBB",C="SCH-CCCCCC";static int checks;
 static void Check(bool ok,string why){if(!ok)throw new Exception(why);checks++;}
 static void Reject(Action action,string why){try{action();}catch(Exception){checks++;return;}throw new Exception(why);}
 static SchoolDeviceApprovalRequired476 Needs(Action action){try{action();}catch(SchoolDeviceApprovalRequired476 p){checks++;return p;}throw new Exception("Signed approval was not required");}
 static string Hash(string p)=>Convert.ToHexString(SHA256.HashData(File.ReadAllBytes(p)));
 static void Data(string p,string school)=>File.WriteAllText(p,JsonSerializer.Serialize(new{settings=new{schoolCode=school},v12=new{tenant=new{schoolId=school,registered=true}},_localSyncAck317=new{operations=new[]{new{operationId="IMMUTABLE",payloadHash="KEEP",status="Pending"}}}}));
 public static int Main(string[] args){
  if(args.Length!=1||Directory.Exists(args[0]))throw new Exception("Fresh isolated root required");var root=Path.GetFullPath(args[0]);Directory.CreateDirectory(root);string dir=Path.Combine(root,"data"),device=Path.Combine(root,"device");Directory.CreateDirectory(dir);var file=Path.Combine(dir,"school-management-v1393.json");Data(file,A);var before=Hash(file);
  try{
   var original=SchoolDataBinding476.Ensure(dir,device,null,A);SchoolDataBinding476.AssertAdmitted(original,A);checks++;
   var pending=Needs(()=>SchoolDataBinding476.RequireWorkspaceSchool489(original,B));Check(pending.Context.AdditionalSchool489==B,"Additional context exact school");Check(pending.Context.HostSchool==A,"Original host preserved");
   Reject(()=>SchoolDataBinding476.CreateRequest(original,B),"Ordinary context cannot add a school");Reject(()=>SchoolDataBinding476.CreateRequest(pending.Context,C),"Another new school rejected");
   var sqlite=Path.Combine(dir,"school-management-v1393.db3");File.WriteAllBytes(sqlite,[]);
   var wal=sqlite+"-wal";File.WriteAllBytes(wal,[]);
   var request=SchoolDataBinding476.CreateRequest(pending.Context,B);var parsed=SchoolDeviceGrant476.ParseRequest(request);Check(parsed.SchoolId==B&&parsed.Scope=="school-data-device","Only data-school scope");
   var grant=SchoolDeviceGrant476.IssueTest(request);
   Reject(()=>SchoolDataBinding476.Apply(original,request,grant),"Signed additional grant requires additional context");
   var wrongRequest=SchoolDeviceGrant476.CreateRequest(A,parsed.DeviceFingerprint,parsed.DataDigest);Reject(()=>SchoolDataBinding476.Apply(pending.Context,request,SchoolDeviceGrant476.IssueTest(wrongRequest)),"Other school grant rejected");
   var hostRequest=SchoolDeviceGrant476.CreateRequest(B,parsed.DeviceFingerprint,parsed.DataDigest,"school-host-device");Reject(()=>SchoolDataBinding476.Apply(pending.Context,hostRequest,SchoolDeviceGrant476.IssueTest(hostRequest)),"Host grant cannot admit data");
   Reject(()=>SchoolDataBinding476.Apply(pending.Context,request,"TEST489.invalid.invalid"),"Malformed grant rejected");Check(Hash(file)==before,"All failed grants preserve business data");
   File.WriteAllBytes(wal,[1,2,3]);
   Reject(()=>SchoolDataBinding476.Apply(pending.Context,request,grant),"A changed nonempty WAL must invalidate the signed request");
   File.Delete(wal);
   SchoolDataBinding476.Apply(pending.Context,request,grant);SchoolDataBinding476.AssertAdmitted(original,A);SchoolDataBinding476.AssertAdmitted(original,B);checks+=2;Check(Hash(file)==before,"Successful added admission preserves original pending queue");
   SchoolDataBinding476.RequireWorkspaceSchool489(original,B);checks++;
   Data(Path.Combine(dir,"school-workspace-"+B+".json"),B);var reopened=SchoolDataBinding476.Ensure(dir,device,null,A);SchoolDataBinding476.AssertAdmitted(reopened,A);SchoolDataBinding476.AssertAdmitted(reopened,B);checks+=2;
   var third=Needs(()=>SchoolDataBinding476.RequireWorkspaceSchool489(reopened,C));var thirdRequest=SchoolDataBinding476.CreateRequest(third.Context,C);var thirdGrant=SchoolDeviceGrant476.IssueTest(thirdRequest);File.AppendAllText(file," ");Reject(()=>SchoolDataBinding476.Apply(third.Context,thirdRequest,thirdGrant),"Dataset changed after request");Data(file,A);
   Reject(()=>SchoolDataBinding476.CreateRequest(third.Context with {Fingerprint=new string('f',64)},C),"Foreign device context rejected");
   var copy=Path.Combine(root,"copied");Directory.CreateDirectory(copy);foreach(var f in Directory.EnumerateFiles(dir))File.Copy(f,Path.Combine(copy,Path.GetFileName(f)));Needs(()=>SchoolDataBinding476.Ensure(copy,Path.Combine(root,"other-device"),null,A));
   // A remote login can only admit a genuinely clean target on this machine.
   var remoteFile=Path.Combine(dir,"school-workspace-"+C+".json");
   Data(remoteFile,C);Check(!SchoolDataBinding476.MayAuthenticateHosted588(reopened,C),"Copied remote school is never admitted by credentials");
   var copiedBefore=Hash(remoteFile);Reject(()=>SchoolDataBinding476.AdmitHosted588(reopened,C,"https://host.fixture.invalid/api/sync"),"Existing unadmitted local data cannot become remotely admitted");
   Check(Hash(remoteFile)==copiedBefore,"Unadmitted data unchanged");File.Delete(remoteFile);
   Check(SchoolDataBinding476.MayAuthenticateHosted588(reopened,C),"New hosted target eligible for native authentication");
   Reject(()=>SchoolDataBinding476.AdmitHosted588(reopened,C,"http://host.fixture.invalid/api/sync"),"Insecure route refused");
   Needs(()=>SchoolDataBinding476.AssertAdmitted(reopened,C));
   SchoolDataBinding476.AdmitHosted588(reopened,C,"https://host.fixture.invalid/api/sync");
   SchoolDataBinding476.AssertAdmitted(reopened,A);SchoolDataBinding476.AssertAdmitted(reopened,B);SchoolDataBinding476.AssertAdmitted(reopened,C);checks+=3;
   Data(remoteFile,C);var remoteReopen=SchoolDataBinding476.Ensure(dir,device,null,A);
   SchoolDataBinding476.AssertAdmitted(remoteReopen,C);checks++;
   Check(!SchoolDataBinding476.MayAuthenticateHosted588(remoteReopen,C),"Previously admitted school has no second admission");
   Check(Hash(file)==before,"Final original data unchanged");
   const string newSchool="SCH-DDDDDD";
   var reinstall=reopened with {HostSchool="",AdditionalSchool489=newSchool};
   string RequestForNewSchool()=>SchoolDeviceGrant476.CreateRequest(newSchool,reinstall.Fingerprint,SchoolDataBinding476.DataDigest(dir));
   var blocked=RequestForNewSchool();
   Reject(()=>SchoolDataBinding476.Apply(reinstall,blocked,SchoolDeviceGrant476.IssueTest(blocked)),"Retained old school data requires its own proof");
   File.Delete(file); // Simulate removing only the old school from this isolated fixture.
   var previousB=Hash(Path.Combine(dir,"school-workspace-"+B+".json"));
   var previousC=Hash(remoteFile);
   var replacement=RequestForNewSchool();
   SchoolDataBinding476.Apply(reinstall,replacement,SchoolDeviceGrant476.IssueTest(replacement));
   var after=SchoolDataBinding476.Ensure(dir,device,null,newSchool);
   foreach(var admitted in new[]{B,C,newSchool})SchoolDataBinding476.AssertAdmitted(after,admitted);
   Needs(()=>SchoolDataBinding476.AssertAdmitted(after,A));
   Check(Hash(Path.Combine(dir,"school-workspace-"+B+".json"))==previousB && Hash(remoteFile)==previousC,"Reinstall preserves other admitted school files");
   File.WriteAllText(Path.Combine(root,"result.json"),JsonSerializer.Serialize(new{ok=true,checks,productionBindingSource=true,actualWindowsDpapi=true,syntheticEphemeralIssuer=true,noProductionKeysOrData=true},new JsonSerializerOptions{WriteIndented=true}));Console.WriteLine(JsonSerializer.Serialize(new{ok=true,checks}));return 0;
  }catch(Exception e){File.WriteAllText(Path.Combine(root,"failure.txt"),e.ToString());Console.Error.WriteLine(e);return 1;}
 }
}
