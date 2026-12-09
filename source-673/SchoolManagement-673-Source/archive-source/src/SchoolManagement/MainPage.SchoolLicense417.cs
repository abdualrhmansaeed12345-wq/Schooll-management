using System;
using System.IO;
using System.Threading;
using System.Threading.Tasks;
using System.Text.Json;
using System.Security.Cryptography;
using Microsoft.Maui.Storage;

namespace SchoolManagement.Mobile;

public sealed partial class MainPage
{
    private readonly SemaphoreSlim _licenseGate417=new(1,1);
    private static async Task<string> ClockDeviceFingerprint476Async()
    {
        const string key="school.license.clock.device476";
        var secret=await SecureStorage.Default.GetAsync(key);
        if(string.IsNullOrEmpty(secret))
        {
            var bytes=RandomNumberGenerator.GetBytes(32);
            try{secret=Convert.ToBase64String(bytes);}finally{CryptographicOperations.ZeroMemory(bytes);}
            await SecureStorage.Default.SetAsync(key,secret);
            if(await SecureStorage.Default.GetAsync(key)!=secret)throw new IOException("لم يتأكد حفظ هوية جهاز التفعيل.");
        }
        return SchoolLicenseClockRepair476.DeviceFingerprint(secret);
    }
    private async Task HandleSchoolLicense417Async(string url)
    {
        var id=GetQueryValue(url,"id");var epoch=_workspaceEpoch;var view=_webView;var file=WorkspaceFileName;var generation=_documentReadiness313.Generation;
        bool Current()=>view==_webView&&epoch==_workspaceEpoch&&file==WorkspaceFileName&&_documentReadiness313.IsCurrent(generation);
        if(id.Length is <1 or >100||GetQueryValue(url,"epoch")!=epoch||_demoWorkspace)return;
        await _licenseGate417.WaitAsync();
        string? clockText=null;
        bool? hasStoredGrant=null;
        async Task Reply(object value){if(Current())await view.EvaluateJavaScriptAsync("window.SchoolLocalGrant417?.receive("+JsonSerializer.Serialize(id)+","+JsonSerializer.Serialize(value)+");'';");}
        try
        {
            if(!Current())return;
            var text=await ReadUtf8JavaScriptAsync("(function(){const id="+JsonSerializer.Serialize(id)+",r=window.__schoolLicenseRequests417?.[id];if(window.__schoolLicenseRequests417)delete window.__schoolLicenseRequests417[id];return JSON.stringify(r||null);})()");
            if(text.Length>20000)throw new InvalidDataException("طلب التفعيل أكبر من الحد الآمن.");
            using var request=JsonDocument.Parse(text);var q=request.RootElement;var action=WorkspacePolicy.Text(q,"action");var school=WorkspacePolicy.Text(q,"schoolId");
            if(action is not ("read" or "install" or "cache" or "clock-request" or "clock-repair"))throw new InvalidDataException("طلب تفعيل غير معروف.");
            var stateJson=await ReadUtf8JavaScriptAsync("JSON.stringify({school:window.schoolV9ScopedSchoolId?.()||'',canInstall:!!window.schoolV9ActivationManager?.(window.currentUser)&&!!window.currentUser&&window.currentUser.active!==false&&!window.currentUser.deletedAt,demo:window.db?.settings?.demoOffline===true})");
            using var state=JsonDocument.Parse(stateJson);var current=state.RootElement;
            if(!Current()||WorkspacePolicy.Text(current,"school")!=school||current.GetProperty("demo").GetBoolean())throw new InvalidOperationException("تغيرت مساحة المدرسة؛ لم يعتمد كود لجلسة أخرى.");
            if(action is "install" or "clock-request" or "clock-repair")
                if(!current.GetProperty("canInstall").GetBoolean())throw new InvalidOperationException("إدخال كود التفعيل وتصحيح وقته متاحان لمدير المدرسة فقط.");
            var key=SchoolSignedGrant417.StorageKey(school);
            var clockKey=key+".observed-utc476";
            var protectedClock=SchoolLicenseClockRepair476.Read(await SecureStorage.Default.GetAsync(clockKey));
            if(!Current())return;
            if(action is "clock-request" or "clock-repair")
            {
                var fingerprint=await ClockDeviceFingerprint476Async();if(!Current())return;
                if(action=="clock-request")
                {
                    // Persist the challenge without lowering or advancing its watermark.
                    var serialized=SchoolLicenseClockRepair476.Serialize(protectedClock);
                    await SecureStorage.Default.SetAsync(clockKey,serialized);
                    if(await SecureStorage.Default.GetAsync(clockKey)!=serialized)throw new IOException("لم يتأكد حفظ طلب تصحيح الوقت.");
                    await Reply(new{ok=true,schoolId=school,clockRepairRequest=SchoolLicenseClockRepair476.Request(protectedClock,school,fingerprint)});return;
                }
                var repaired=SchoolLicenseClockRepair476.Repair(WorkspacePolicy.Text(q,"code"),protectedClock,school,fingerprint,DateTimeOffset.UtcNow);
                if(!Current())return;
                var saved=SchoolLicenseClockRepair476.Serialize(repaired);
                await SecureStorage.Default.SetAsync(clockKey,saved);
                if(await SecureStorage.Default.GetAsync(clockKey)!=saved)throw new IOException("لم يتأكد حفظ تصحيح الوقت.");
                await Reply(new{ok=true,schoolId=school,clockRepaired=true,checkedAtUtc=repaired.ObservedUtc});return;
            }
            var previousCode=await SecureStorage.Default.GetAsync(key)??"";
            hasStoredGrant=previousCode.Length>0;
            if(!Current())return;
            // An empty grant cannot poison this device's clock on first startup.
            if(action=="read"&&previousCode.Length==0){await Reply(new{ok=true,schoolId=school,code="",hasStoredGrant=false});return;}
            var checkedAt=SchoolLicenseClock476.Effective(protectedClock.ObservedUtc,DateTimeOffset.UtcNow);
            // Validate proposed subscriptions before changing the protected clock.
            var code=action is "install" or "cache"?SchoolSignedGrant417.PreferNewest(WorkspacePolicy.Text(q,"code"),previousCode,school,checkedAt):previousCode;
            clockText=checkedAt.ToString("O",System.Globalization.CultureInfo.InvariantCulture);
            if(!Current())return;
            // An already stored grant still records an expired read, so rolling the
            // clock backwards cannot revive a subscription after observed expiry.
            var clockState=SchoolLicenseClockRepair476.Serialize(SchoolLicenseClockRepair476.Observe(protectedClock,checkedAt));
            await SecureStorage.Default.SetAsync(clockKey,clockState);
            if(await SecureStorage.Default.GetAsync(clockKey)!=clockState)throw new IOException("لم يتأكد حفظ وقت التحقق المحمي للتفعيل.");
            if(!Current())return;
            if(action is "install" or "cache")
            {
                await SecureStorage.Default.SetAsync(key,code);
                if(await SecureStorage.Default.GetAsync(key)!=code)throw new IOException("لم يتأكد حفظ كود التفعيل على الجهاز.");
                hasStoredGrant=true;
            }
            else code=SchoolSignedGrant417.Verify(code,school,checkedAt);
            await Reply(new{ok=true,schoolId=school,code,checkedAtUtc=clockText,hasStoredGrant});
        }
        catch(Exception error)
        {
            await Reply(new{ok=false,checkedAtUtc=clockText,hasStoredGrant,code=error is SchoolLicenseClockException476?"LICENSE_CLOCK_ROLLBACK":"LICENSE_SAVE_REJECTED",message=error is InvalidDataException or InvalidOperationException?error.Message:"تعذر تأكيد حفظ التفعيل الآمن. لم تتغير بيانات المدرسة أو إقراراتها."});
        }
        finally{_licenseGate417.Release();}
    }
}
