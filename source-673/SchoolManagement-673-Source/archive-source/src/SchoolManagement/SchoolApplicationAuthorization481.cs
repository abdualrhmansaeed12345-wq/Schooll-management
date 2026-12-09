using System;
using System.IO;
using System.Security.Cryptography;
using System.Threading;
using System.Threading.Tasks;

namespace SchoolManagement.Mobile;

internal sealed class SchoolApplicationApprovalRequired481(string root, string school, string reason, SchoolApplicationAuthorization481.Context? context = null, string? savedCode = null) : InvalidOperationException(reason)
{
    internal string Root { get; } = root;
    internal string School { get; } = school;
    internal SchoolApplicationAuthorization481.Context? Context { get; } = context;
    internal string? SavedCode { get; } = savedCode;
}

// Both signed scopes are checked before either admission is written. The data
// admission stays under the real user's DPAPI key; only service work elevates.
internal static class SchoolApplicationAuthorization481
{
    internal enum Phase731 { VerifyingPermit, SavingDeviceApproval, StartingSchoolService, VerifyingLocalAdmission }
    internal sealed record Context(string Root, string School, SchoolDataBinding476.Context Data, string Request);
    internal sealed record PendingResume481(Context Context, string Code);
#if WINDOWS
    private static readonly SemaphoreSlim ApplyGate = new(1, 1);
    private static string OwnedSchool(string root)
    {
        try { return SchoolInstallationProof476.ReadOwnedSchool(Path.Combine(root, "Client")); }
        catch (SchoolHostOwnershipException476) { return ""; }
    }
    internal static Context Create(string root, string dataDirectory, string deviceHome, string school, string? hostRequest)
    {
        root = Path.GetFullPath(root);
        if (!SchoolDeviceGrant476.ValidSchool(school) || SchoolInstallationProof476.ReadSchoolIdentity476(root) != school)
            throw new InvalidDataException("رمز الطلب لا يطابق هوية المدرسة المثبتة؛ لم تتغير بياناتها.");
        var data = SchoolDataBinding476.OpenApprovalContext481(dataDirectory, deviceHome, OwnedSchool(root));
        data = data with { AdditionalSchool489 = school };
        // A pending host can request a signature before an admission exists.
        // ValidateApproval481 and Apply still verify ownership of the data before any write.
        var dataRequest = string.IsNullOrEmpty(hostRequest)
            ? SchoolDataBinding476.CreateRequest(data, school)
            : SchoolDeviceGrant476.CreateRequest(school, data.Fingerprint, SchoolDataBinding476.ApprovalDigest481(data));
        var request = SchoolAppApproval481.CreateRequest(hostRequest, dataRequest);
        if (SchoolAppApproval481.ParseRequest(request).SchoolId != school) throw new InvalidDataException("هوية طلب الاعتماد غير مطابقة.");
        return new(root, school, data, request);
    }
    internal static SchoolAppApproval481.Grant Validate(Context context, string code)
        => ValidateForApply731(context, code).Grant;
    private static (SchoolAppApproval481.Grant Grant, SchoolDataBinding476.PendingValidation731 Validation) ValidateForApply731(Context context, string code)
    {
        var parsed = SchoolAppApproval481.ParseRequest(context.Request);
        if (parsed.SchoolId != context.School || SchoolInstallationProof476.ReadSchoolIdentity476(context.Root) != context.School)
            throw new InvalidDataException("تغيرت هوية المدرسة منذ إنشاء الطلب؛ احتفظ بالملفات وراجع الإدارة.");
        var grant = SchoolAppApproval481.Verify(code, context.Request);
        var validation = SchoolDataBinding476.ValidatePendingApproval731(context.Data, context.Root, context.Request, code);
        if (parsed.RequiresHost)
        {
            var host = SchoolInstallationProof476.ReadHostRequest476(context.Root, parsed.HostRequest);
            SchoolInstallationProof476.ValidateHostAuthorization476(context.Root, host, grant.HostCode);
        }
        else SchoolInstallationProof476.AssertRuntimeSchool(context.Root, context.School);
        return (grant, validation);
    }
    private static void Progress731(Action<Phase731>? progress, Phase731 phase)
    {
        try { progress?.Invoke(phase); }
        catch (Exception error) { System.Diagnostics.Trace.WriteLine("Application approval progress unavailable: " + error.GetType().Name); }
    }
    internal static async Task ApplyForCurrentUser481(Context context, string code, Func<string, string, Task> completeHost, Action<Phase731>? progress = null)
    {
        await ApplyGate.WaitAsync().ConfigureAwait(false);
        try
        {
            var parsed = SchoolAppApproval481.ParseRequest(context.Request);
            var runtimePending = parsed.RequiresHost || SchoolDataBinding476.ReadPendingApplication481(context.Data, context.Root)?.RuntimePending == true;
            Progress731(progress, Phase731.VerifyingPermit);
            await Task.Run(() =>
            {
                var verified = ValidateForApply731(context, code);
                Progress731(progress, Phase731.SavingDeviceApproval);
                if (SchoolInstallationProof476.ReadSchoolIdentity476(context.Root) != context.School)
                    throw new InvalidDataException("تغيرت هوية المدرسة أثناء التحقق؛ لم يُحفظ اعتماد بديل.");
                SchoolDataBinding476.SavePendingApplication481(context.Data, context.Root, context.Request, code, verified.Validation);
                // Never apply authority from the pending receipt: this existing
                // final check rereads the exact files and their current inventory.
                SchoolDataBinding476.Apply(context.Data, parsed.DataRequest, verified.Grant.DataCode);
            }).ConfigureAwait(false);
            if (runtimePending)
            {
                Progress731(progress, Phase731.StartingSchoolService);
                await completeHost(context.Request, code).ConfigureAwait(false);
            }
            Progress731(progress, Phase731.VerifyingLocalAdmission);
            await Task.Run(() =>
            {
                SchoolInstallationProof476.AssertRuntimeSchool(context.Root, context.School);
                var verified = SchoolDataBinding476.Ensure(context.Data.DataDirectory, context.Data.DeviceHome, null, context.School);
                SchoolDataBinding476.AssertAdmitted(verified, context.School);
                SchoolDataBinding476.CompletePendingApplication481(verified, context.Root);
            }).ConfigureAwait(false);
        }
        finally { ApplyGate.Release(); }
    }
    internal static PendingResume481? ResumePending481(string root, string dataDirectory, string deviceHome)
    {
        root = Path.GetFullPath(root);
        var data = SchoolDataBinding476.OpenApprovalContext481(dataDirectory, deviceHome, OwnedSchool(root));
        var pending = SchoolDataBinding476.ReadPendingApplication481(data, root);
        if (pending is null) return null;
        var request = SchoolAppApproval481.ParseRequest(pending.Request);
        if (SchoolInstallationProof476.ReadSchoolIdentity476(root) != request.SchoolId) throw new CryptographicException("التصريح المحفوظ يخص مدرسة أخرى.");
        return new(new(root, request.SchoolId, data with { AdditionalSchool489 = request.SchoolId }, pending.Request), pending.Code);
    }
    internal static async Task<Context> CreateCurrentAsync(string root, string school)
    {
        var hostRequest = "";
        if (OwnedSchool(root).Length == 0)
        {
            try { hostRequest = await Task.Run(() => SchoolInstallationProof476.CreateHostRequest476(root, school).Request); }
            catch (UnauthorizedAccessException)
            { hostRequest = (await SchoolApplicationApprovalBridge481.InvokeAsync(root, school, "prepare", "", "")).HostRequest; }
        }
        return await Task.Run(() => Create(root, SchoolStorage.AppDataDirectory, SchoolDataBinding476.CurrentDeviceHome481, school, hostRequest));
    }
    internal static Task ApplyCurrentAsync(Context context, string code, Action<Phase731>? progress = null) => ApplyForCurrentUser481(context, code,
        async (request, grant) => { _ = await SchoolApplicationApprovalBridge481.InvokeAsync(context.Root, context.School, "apply", request, grant); }, progress);
    internal static async Task EnsureCurrentAsync()
    {
        try { await EnsureCurrentCoreAsync(); }
        catch (SchoolApplicationApprovalRequired481) { throw; }
        catch (SchoolDeviceApprovalRequired476) { throw; }
        catch (SchoolDeviceBindingException476) { throw; }
        catch (SchoolHostOwnershipException476) { throw; }
        catch (Exception error) { throw new SchoolDeviceBindingException476("تعذر إكمال التحقق من جهاز المدرسة. ملفات المدرسة محفوظة؛ أعد المحاولة أو راجع الإدارة بالتفاصيل: " + error.Message, error); }
    }
    private static async Task EnsureCurrentCoreAsync()
    {
        var root = SchoolInstallationProof476.FindManagedRoot(AppContext.BaseDirectory);
        if (root is null) { await SchoolDataBinding476.EnsureCurrentAsync(); return; }
        var school = SchoolInstallationProof476.ReadSchoolIdentity476(root);
        var reason = "أكمل تصريح إدارة البرنامج مرة واحدة لهذا الجهاز. تم تجهيز المدرسة، وسيبدأ تشغيلها بعد التحقق من التصريح.";
        var hostSchool = await Task.Run(() => OwnedSchool(root));
        PendingResume481? pending = null;
        if (hostSchool.Length > 0)
        {
            try
            {
                await SchoolDataBinding476.EnsureCurrentAsync();
                // The startup gate and the first authenticated request must
                // prove the same school, including an otherwise empty cache.
                SchoolDataBinding476.RequireCurrentSchool(school);
                pending = await Task.Run(() => ResumePending481(root, SchoolStorage.AppDataDirectory, SchoolDataBinding476.CurrentDeviceHome481));
                if (pending is null) return;
            }
            catch (SchoolDeviceApprovalRequired476 error) { reason = error.Message; }
        }
        pending ??= await Task.Run(() => ResumePending481(root, SchoolStorage.AppDataDirectory, SchoolDataBinding476.CurrentDeviceHome481));
        if (pending is not null)
        {
            try { await ApplyCurrentAsync(pending.Context, pending.Code); return; }
            catch (Exception error)
            { throw new SchoolApplicationApprovalRequired481(root, school, "التصريح محفوظ. لم تكتمل متابعة تشغيل المدرسة: " + error.Message, pending.Context, pending.Code); }
        }
        throw new SchoolApplicationApprovalRequired481(root, school, reason);
    }
#else
    internal static Task EnsureCurrentAsync() => SchoolDataBinding476.EnsureCurrentAsync();
    internal static Task<Context> CreateCurrentAsync(string root, string school) => throw new PlatformNotSupportedException();
    internal static Task ApplyCurrentAsync(Context context, string code, Action<Phase731>? progress = null) => throw new PlatformNotSupportedException();
#endif
}
