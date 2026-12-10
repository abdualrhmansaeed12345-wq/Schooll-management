using System.Globalization;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Microsoft.Maui.Storage;
using SchoolManagement.Mobile;

internal static class ClockRepairProgram476
{
    private const string School="SCH-QALICENSE222", OtherSchool="SCH-QAOTHER222";
    private static readonly List<string> Passed=[];
    private static readonly MemorySecureStorage Store=SecureStorage.Default;
    private static void Check(bool value,string message){if(!value)throw new Exception(message);Passed.Add(message);}
    private static void Reject(Action action,string message)
    {
        try{action();}catch(Exception error)when(error is InvalidDataException or InvalidOperationException or CryptographicException or FormatException){Passed.Add(message);return;}
        throw new Exception(message+" was accepted.");
    }
    private static bool IsOk(JsonElement? value)=>value.HasValue&&value.Value.TryGetProperty("ok",out var ok)&&ok.ValueKind==JsonValueKind.True;
    private static bool IsRejected(JsonElement? value)=>value.HasValue&&value.Value.TryGetProperty("ok",out var ok)&&ok.ValueKind==JsonValueKind.False;
    private static string Text(JsonElement? value,string name)=>value.HasValue&&value.Value.TryGetProperty(name,out var item)&&item.ValueKind==JsonValueKind.String?item.GetString()??"":"";
    private static string B64(byte[] value)=>Convert.ToBase64String(value).TrimEnd('=').Replace('+','-').Replace('/','_');
    private static string? HashFile(string path)=>File.Exists(path)?Convert.ToHexString(SHA256.HashData(File.ReadAllBytes(path))):null;
    private static string SchoolCode(RSA owner,DateTimeOffset issued,DateTimeOffset expires,string keyId=SchoolSignedGrant417.KeyId,int version=3)
    {
        var payload=JsonSerializer.SerializeToUtf8Bytes(new{version,appId=SchoolDeviceGrant476.AppId,keyId,scope="school",schoolId=School,licenseId="LIC413-"+Guid.NewGuid().ToString("N"),issuedAt=issued.ToString("O",CultureInfo.InvariantCulture),expiresAt=expires.ToString("O",CultureInfo.InvariantCulture),maxOperations=0,plan="Synthetic QA 476"});
        return "SCHL1."+B64(payload)+"."+B64(owner.SignData(payload,HashAlgorithmName.SHA256,RSASignaturePadding.Pkcs1));
    }
    public static async Task<int> Main(string[] args)
    {
        Console.OutputEncoding=Encoding.UTF8;
        if(!OperatingSystem.IsWindows()||args.Length!=1||File.Exists(args[0]))throw new ArgumentException("Supply a new evidence JSON file on the owner computer.");
        var ownerDirectory=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"Alhumairi","SchoolActivationOwner413");
        string keyPath=Path.Combine(ownerDirectory,"issuer413.key.dpapi"),registryPath=Path.Combine(ownerDirectory,"issued-grants420.json");
        var keyBefore=HashFile(keyPath)??throw new InvalidOperationException("Existing owner key unavailable; no key will be created.");
        var registryBefore=HashFile(registryPath);
        try
        {
            using var owner=ReadOnlyOwnerKey476.Open();
            Check(Convert.ToHexString(SHA256.HashData(owner.ExportSubjectPublicKeyInfo())).ToLowerInvariant()==SchoolDeviceGrant476.OwnerFingerprint,"Actual read-only owner loader matches the original pinned key.");
            var now=DateTimeOffset.UtcNow;
            var fingerprint=SchoolLicenseClockRepair476.DeviceFingerprint(Convert.ToBase64String(RandomNumberGenerator.GetBytes(32)));
            var future=now.AddYears(30).ToString("O",CultureInfo.InvariantCulture);
            var clockState=SchoolLicenseClockRepair476.Read(future);
            var persisted=SchoolLicenseClockRepair476.Serialize(clockState);
            Check(SchoolLicenseClockRepair476.Read(persisted)==clockState,"Legacy watermark migration preserves the high-water mark and a persisted nonce.");
            var request=SchoolLicenseClockRepair476.Request(clockState,School,fingerprint);
            var expected=SchoolDeviceGrant476.ParseRequest(request);
            Check(expected.Scope==SchoolLicenseClockRepair476.Scope&&expected.SchoolId==School&&expected.DeviceFingerprint==fingerprint,"Clock request carries an explicit distinct scope, school, and device identity.");
            var clockCode=SchoolDeviceGrant476.Issue(request,owner,now);
            var repaired=SchoolLicenseClockRepair476.Repair(clockCode,clockState,School,fingerprint,now);
            Check(DateTimeOffset.Parse(repaired.ObservedUtc!,CultureInfo.InvariantCulture)==now&&repaired.RepairNonce!=clockState.RepairNonce,"Owner approval repairs to signed time and consumes its nonce in the same state.");
            Reject(()=>SchoolLicenseClockRepair476.Repair(clockCode,repaired,School,fingerprint,now),"A consumed clock repair cannot be replayed.");
            Reject(()=>SchoolLicenseClockRepair476.Repair(clockCode,clockState,OtherSchool,fingerprint,now),"Clock repair refuses another school.");
            Reject(()=>SchoolLicenseClockRepair476.Repair(clockCode,clockState,School,new string('a',64)==fingerprint?new string('b',64):new string('a',64),now),"Clock repair refuses another device.");
            Reject(()=>SchoolLicenseClockRepair476.Repair(clockCode,clockState with{ObservedUtc=now.AddYears(31).ToString("O")},School,fingerprint,now),"Clock repair refuses a changed protected watermark.");
            Reject(()=>SchoolLicenseClockRepair476.Repair(clockCode,clockState with{RepairNonce=new string('a',64)},School,fingerprint,now),"Clock repair refuses a changed challenge nonce.");
            Reject(()=>SchoolLicenseClockRepair476.Repair(clockCode,clockState,School,fingerprint,now.AddMinutes(5).AddTicks(1)),"Clock repair expires after the five-minute owner approval window.");
            Reject(()=>SchoolLicenseClockRepair476.Repair(clockCode,clockState,School,fingerprint,now.AddMinutes(-5).AddTicks(-1)),"Clock repair refuses a device clock more than five minutes behind the owner.");
            var dataExpected=expected with{Scope="school-data-device"};var hostExpected=expected with{Scope="school-host-device"};
            var dataCode=SchoolDeviceGrant476.Issue(SchoolDeviceGrant476.CreateRequest(School,fingerprint,expected.DataDigest,dataExpected.Scope),owner,now);
            var hostCode=SchoolDeviceGrant476.Issue(SchoolDeviceGrant476.CreateRequest(School,fingerprint,expected.DataDigest,hostExpected.Scope),owner,now);
            foreach(var pair in new[]{(Code:clockCode,Expected:expected),(Code:dataCode,Expected:dataExpected),(Code:hostCode,Expected:hostExpected)})
            {
                SchoolDeviceGrant476.Verify(pair.Code,pair.Expected,now);Passed.Add(pair.Expected.Scope+" verifies only for its own scope.");
                foreach(var other in new[]{expected,dataExpected,hostExpected}.Where(x=>x.Scope!=pair.Expected.Scope))
                    Reject(()=>SchoolDeviceGrant476.Verify(pair.Code,other,now),pair.Expected.Scope+" cannot authorize "+other.Scope+".");
            }
            Reject(()=>SchoolLicenseClockRepair476.Repair(dataCode,clockState,School,fingerprint,now),"A data approval cannot repair the license clock.");
            Reject(()=>SchoolLicenseClockRepair476.Repair(hostCode,clockState,School,fingerprint,now),"A host approval cannot repair the license clock.");
            var invalid=SchoolLicenseClockRepair476.Read("{\"version\":1,\"observedUtc\":null,\"repairNonce\":null}");
            Reject(()=>SchoolLicenseClock476.Effective(invalid.ObservedUtc,now),"Malformed protected clock state stays invalid instead of resetting the watermark.");
            var invalidRequest=SchoolLicenseClockRepair476.Request(invalid,School,fingerprint);
            var invalidCode=SchoolDeviceGrant476.Issue(invalidRequest,owner,now);
            Check(SchoolLicenseClockRepair476.Repair(invalidCode,invalid,School,fingerprint,now).ObservedUtc==now.ToString("O"),"An explicit owner approval can recover a malformed protected clock state.");
            var active=SchoolCode(owner,now.AddMinutes(-1),now.AddMonths(1));
            var expired=SchoolCode(owner,now.AddMonths(-2),now.AddMinutes(-1));
            Reject(()=>SchoolLicenseClockRepair476.Repair(active,clockState,School,fingerprint,now),"A subscription SCHL1 code cannot serve as clock repair approval.");
            Reject(()=>SchoolSignedGrant417.Verify(SchoolCode(owner,now.AddMinutes(-1),now.AddMonths(1),"LEGACY-PRE413"),School,now),"Native subscription verification rejects a legacy key identifier even with an owner signature.");
            Reject(()=>SchoolSignedGrant417.Verify(SchoolCode(owner,now.AddMinutes(-1),now.AddMonths(1),version:2),School,now),"Native subscription verification rejects legacy device-grant versions.");
            var key=SchoolSignedGrant417.StorageKey(School);var clockKey=key+".observed-utc476";
            Store.Reset();var page=new MainPage();
            var reply=await page.Run(new{action="read",schoolId=School});
            Check(IsOk(reply)&&Text(reply,"code")==""&&Store.Writes.Count==0&&Text(reply,"checkedAtUtc")=="","Empty native read does not create a watermark or publish a trusted clock.");
            Check(reply!.Value.GetProperty("hasStoredGrant").ValueKind==JsonValueKind.False,"Confirmed empty native read explicitly reports no stored subscription.");
            Store.Values[clockKey]=future;
            reply=await page.Run(new{action="read",schoolId=School});
            Check(IsOk(reply)&&Store.Values[clockKey]==future&&Store.Writes.Count==0,"An unlicensed school with an old bad future watermark is not advanced or cleared.");
            Store.Reset();
            reply=await page.Run(new{action="install",schoolId=School,code="invalid"});
            Check(IsRejected(reply)&&Store.Writes.Count==0&&Text(reply,"checkedAtUtc")=="","Invalid subscription proposals neither write nor publish a trusted clock observation.");
            reply=await page.Run(new{action="install",schoolId=School,code=active});
            Check(IsOk(reply)&&Store.Values[key]==active&&Store.Values.ContainsKey(clockKey),"Actual native installation confirms both the signed grant and protected clock state.");
            Check(Text(reply,"code")==active&&!string.IsNullOrEmpty(Text(reply,"checkedAtUtc")),"Successful installation returns only the durably confirmed grant and clock.");
            Check(reply!.Value.GetProperty("hasStoredGrant").ValueKind==JsonValueKind.True,"Successful native activation explicitly reports its stored subscription.");
            Store.Reset();Store.Values[key]=expired;Store.Values[clockKey]=now.AddMonths(-2).ToString("O");
            reply=await page.Run(new{action="read",schoolId=School});
            Check(IsRejected(reply)&&Store.Writes.Contains(clockKey)&&DateTimeOffset.Parse(Text(reply,"checkedAtUtc"),CultureInfo.InvariantCulture)>=now,"Expired stored-grant reads still advance the protected clock.");
            Check(Store.Values[key]==expired,"An expired read does not modify the original signed subscription bytes.");
            Check(reply!.Value.GetProperty("hasStoredGrant").ValueKind==JsonValueKind.True,"Expired native read preserves a known subscription signal instead of reviving a trial.");
            Store.Values[clockKey]=future;Store.Writes.Clear();
            reply=await page.Run(new{action="read",schoolId=School});
            Check(IsRejected(reply)&&Text(reply,"code")=="LICENSE_CLOCK_ROLLBACK"&&Store.Writes.Count==0,"Actual native handler rejects backward clock movement without erasing its watermark.");
            reply=await page.Run(new{action="install",schoolId=School,code=active});
            Check(IsRejected(reply)&&Store.Values[key]==expired&&Store.Values[clockKey]==future,"Renewing a subscription cannot reset a bad or rolled-back clock.");
            reply=await page.Run(new{action="clock-request",schoolId=School});
            var nativeRequest=Text(reply,"clockRepairRequest");var nativeExpected=SchoolDeviceGrant476.ParseRequest(nativeRequest);
            var beforeRepair=Store.Values[clockKey];var nativeState=SchoolLicenseClockRepair476.Read(beforeRepair);
            Check(IsOk(reply)&&nativeState.ObservedUtc==future&&nativeExpected==SchoolLicenseClockRepair476.Expected(nativeState,School,nativeExpected.DeviceFingerprint),"Native clock request durably saves its nonce without lowering the old watermark.");
            var nativeCode=SchoolDeviceGrant476.Issue(nativeRequest,owner);
            reply=await page.Run(new{action="clock-repair",schoolId=School,code=dataCode});
            Check(IsRejected(reply)&&Store.Values[clockKey]==beforeRepair,"Native handler refuses a data-scope code without mutating clock state.");
            reply=await page.Run(new{action="clock-repair",schoolId=School,code=nativeCode});
            Check(IsOk(reply)&&reply!.Value.GetProperty("clockRepaired").GetBoolean()&&Store.Values[key]==expired,"Native owner clock repair succeeds without renewing or changing the subscription.");
            var afterRepair=Store.Values[clockKey];
            reply=await page.Run(new{action="clock-repair",schoolId=School,code=nativeCode});
            Check(IsRejected(reply)&&Store.Values[clockKey]==afterRepair,"Native handler refuses replay after the repair record has been committed.");
            reply=await page.Run(new{action="read",schoolId=School});
            Check(IsRejected(reply)&&Store.Values[key]==expired,"A genuinely expired SCHL1 subscription stays expired after owner clock repair.");
            Store.Reset();page=new MainPage{Manager=false};
            reply=await page.Run(new{action="clock-request",schoolId=School});
            Check(IsRejected(reply)&&Store.Writes.Count==0,"A non-manager cannot request clock repair.");
            reply=await page.Run(new{action="clock-repair",schoolId=School,code=nativeCode});
            Check(IsRejected(reply)&&Store.Writes.Count==0,"A non-manager cannot apply clock repair.");
            reply=await page.Run(new{action="install",schoolId=School,code=active});
            Check(IsRejected(reply)&&Store.Writes.Count==0,"A non-manager cannot install a subscription.");
            page=new MainPage();page.NativeDemo(true);
            reply=await page.Run(new{action="clock-request",schoolId=School});
            Check(reply is null&&Store.Writes.Count==0,"Native demo workspace never enters the license handler.");
            page=new MainPage{DemoState=true};
            reply=await page.Run(new{action="clock-request",schoolId=School});
            Check(IsRejected(reply)&&Store.Writes.Count==0,"A demo state cannot request clock repair.");
            page=new MainPage{CurrentSchool=OtherSchool};
            reply=await page.Run(new{action="install",schoolId=School,code=active});
            Check(IsRejected(reply)&&Store.Writes.Count==0,"A changed school refuses activation before protected storage writes.");
            page=new MainPage();
            reply=await page.Run(new{action="install",schoolId=School,code=active},"stale-epoch");
            Check(reply is null&&Store.Writes.Count==0&&page.ScriptReads==0,"Stale workspace epoch cannot read or install a grant.");
            page=new MainPage();page.OnScriptRead=n=>{if(n==2)page.ChangeDocument();};
            reply=await page.Run(new{action="install",schoolId=School,code=active});
            Check(reply is null&&Store.Writes.Count==0,"A changed document cannot commit or receive an activation acknowledgment.");
            Store.Reset();Store.ThrowOnSet=clockKey;page=new MainPage();
            reply=await page.Run(new{action="install",schoolId=School,code=active});
            Check(IsRejected(reply)&&!Store.Values.ContainsKey(key),"Protected clock write failure produces no successful subscription acknowledgment.");
            Store.Reset();Store.DropOnSet=clockKey;page=new MainPage();
            reply=await page.Run(new{action="install",schoolId=School,code=active});
            Check(IsRejected(reply)&&!Store.Values.ContainsKey(key),"Read-back mismatch of protected clock produces no success acknowledgment.");
            Store.Reset();Store.ThrowOnSet=key;page=new MainPage();
            reply=await page.Run(new{action="install",schoolId=School,code=active});
            Check(IsRejected(reply)&&!Store.Values.ContainsKey(key),"Signed-grant write failure produces no success acknowledgment.");
            Store.Reset();Store.Values[key]=expired;Store.Values[clockKey]=future;page=new MainPage();
            reply=await page.Run(new{action="clock-request",schoolId=School});
            var failureRequest=Text(reply,"clockRepairRequest");var failureCode=SchoolDeviceGrant476.Issue(failureRequest,owner);var failureState=Store.Values[clockKey];
            Store.ThrowOnSet=clockKey;
            reply=await page.Run(new{action="clock-repair",schoolId=School,code=failureCode});
            Check(IsRejected(reply)&&Store.Values[clockKey]==failureState&&Store.Values[key]==expired,"Clock repair storage failure never acknowledges or renews a subscription.");
            Store.ThrowOnSet=null;Store.DropOnSet=clockKey;
            reply=await page.Run(new{action="clock-repair",schoolId=School,code=failureCode});
            Check(IsRejected(reply)&&Store.Values[clockKey]==failureState,"Clock repair read-back failure never acknowledges success.");
            Check(HashFile(keyPath)==keyBefore&&HashFile(registryPath)==registryBefore,"Production owner key and customer grant registry remain byte-identical.");
            var projectRoot=Path.GetFullPath(Path.Combine(AppContext.BaseDirectory,"../../../../../"));
            var sourceNames=new[]{"MainPage.SchoolLicense417.cs","SchoolSignedGrant417.cs","SchoolLicenseClock476.cs","SchoolLicenseClockRepair476.cs","SchoolDeviceGrant476.cs"};
            var sourceHashes=sourceNames.Where(x=>File.Exists(Path.Combine(projectRoot,x))).ToDictionary(x=>x,x=>HashFile(Path.Combine(projectRoot,x)));
            var evidence=new{ok=true,assertions=Passed.Count,passed=Passed,realHandlerLinked=true,secureStorage="in-memory test stub only",productionSecureStorageAccessed=false,productionSchoolDataAccessed=false,realCustomerRecordsWritten=0,grantsPersisted=false,sourceHashes};
            var json=JsonSerializer.Serialize(evidence,new JsonSerializerOptions{WriteIndented=true});Directory.CreateDirectory(Path.GetDirectoryName(Path.GetFullPath(args[0]))!);File.WriteAllText(args[0],json,new UTF8Encoding(false));Console.WriteLine(json);return 0;
        }
        finally
        {
            if(HashFile(keyPath)!=keyBefore||HashFile(registryPath)!=registryBefore)throw new InvalidOperationException("Owner file integrity check failed.");
            Store.Reset();
        }
    }
}
