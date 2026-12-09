using System.Globalization;
using System.Text.Json.Nodes;
using SchoolManagement.SyncApi.Infrastructure;

namespace SchoolManagement.SyncApi.Services;

internal sealed partial class NativeSyncService
{
    private static bool ApprovalBoundAccount502(JsonObject user) => !IsAdmin(user) || PersonalDevice680(user);

    private sealed record DeviceApproval471(JsonObject Request, JsonObject? Device);
    private static List<DeviceApproval471> DeviceApprovals471(JsonObject binding)
    {
        var devices = (binding["additionalDevices"] as JsonArray ?? []).OfType<JsonObject>().ToArray();
        var used = new HashSet<string>(StringComparer.Ordinal);
        var approvals = new List<DeviceApproval471>();
        var approved = (binding["requests357"] as JsonArray ?? []).OfType<JsonObject>()
            .Where(r => Text(r,"status") == "approved" && Text(r,"id").Length > 0 && Text(r,"reviewedBy").Length > 0 &&
                !Yes(r,"reapprovedPrimary509") &&
                Number(r,"maxDevicesAfter") is 2 or 3 &&
                DateTimeOffset.TryParse(Text(r,"reviewedAt"),CultureInfo.InvariantCulture,DateTimeStyles.None,out _))
            .GroupBy(r => Text(r,"id"),StringComparer.Ordinal).Select(g => g.First())
            .OrderBy(r => Number(r,"maxDevicesAfter")).ThenBy(r => Text(r,"reviewedAt"),StringComparer.Ordinal).ToArray();
        // Keep the two historical grants exactly as before. New versioned
        // approvals may replace revoked devices without recycling old grants.
        var requests=approved.Where(r=>Number(r,"linkedDevices509Version")!=1 && Number(r,"deviceRecovery509Version")!=1).Take(2)
            .Concat(approved.Where(r=>Number(r,"linkedDevices509Version")==1 || Number(r,"deviceRecovery509Version")==1));
        foreach (var request in requests)
        {
            var id = Text(request,"id"); var claimed = Text(request,"claimedDeviceHash471");
            var reviewed = DateTimeOffset.Parse(Text(request,"reviewedAt"),CultureInfo.InvariantCulture);
            // A revoked or missing claimed device still consumes its permission.
            // Older approved bindings have no claim fields: retain the first device
            // bound after that approval, including an explicitly revoked device.
            var device = devices.FirstOrDefault(d => !used.Contains(Text(d,"deviceHash")) && Text(d,"deviceHash").Length == 64 &&
                (claimed.Length > 0
                    ? Text(d,"deviceHash") == claimed && Text(d,"approvalRequestId471") == id
                    : Text(d,"approvalRequestId471") == id || Text(d,"approvalRequestId471").Length == 0 && !Yes(d,"credentialAuthorized508") &&
                        DateTimeOffset.TryParse(Text(d,"boundAt"),CultureInfo.InvariantCulture,DateTimeStyles.None,out var bound) && bound >= reviewed));
            if (device is not null) used.Add(Text(device,"deviceHash"));
            approvals.Add(new(request,device));
        }
        return approvals;
    }
    private static long FamilyMaxDevices471(JsonObject binding) => Number(binding,"linkedDevices509Version")==1
        ? Math.Max(1,FamilyCapacity509(binding)) : 1 + DeviceApprovals471(binding).Count;
    private static bool DeviceMatchesRole471(JsonObject user,string primary,JsonObject binding,string installation)
    {
        if (!DeviceMatches357(primary,binding,installation)) return false;
        if (!ApprovalBoundAccount502(user)) return true;
        var hash = Hashing.Sha256Hex(installation);
        return primary == installation || primary == "sha256:"+hash || Text(binding,"deviceHash") == hash ||
            DeviceApprovals471(binding).Any(a => a.Device is not null && Text(a.Device,"deviceHash") == hash &&
                (!a.Device.ContainsKey("active") || Yes(a.Device,"active")));
    }
    private static void StampFamilyApprovals471(JsonObject binding)
    {
        binding["familyDevicePolicy471"] = 1;
        foreach (var approval in DeviceApprovals471(binding).Where(a => a.Device is not null))
        {
            approval.Request["claimedDeviceHash471"] = Text(approval.Device!,"deviceHash");
            approval.Device!["approvalRequestId471"] = Text(approval.Request,"id");
        }
        binding["maxDevices"] = FamilyMaxDevices471(binding);
    }
    private static bool ClaimFamilyDevice471(JsonObject binding,string hash)
    {
        StampFamilyApprovals471(binding);
        var approval = DeviceApprovals471(binding).FirstOrDefault(a => a.Device is null && Text(a.Request,"claimedDeviceHash471").Length == 0);
        if (approval is null) return false;
        var devices = binding["additionalDevices"] as JsonArray ?? new JsonArray();
        if (binding["additionalDevices"] is null) binding["additionalDevices"] = devices;
        var device = devices.OfType<JsonObject>().FirstOrDefault(d => Text(d,"deviceHash") == hash);
        if (device is null) { device = new JsonObject { ["deviceHash"]=hash,["active"]=true }; devices.Add(device); }
        if (device.ContainsKey("boundAt") && !device.ContainsKey("previousBoundAt471")) device["previousBoundAt471"] = Text(device,"boundAt");
        device["boundAt"] = DateTimeOffset.UtcNow.ToString("O");
        device["approvalRequestId471"] = Text(approval.Request,"id");
        approval.Request["claimedDeviceHash471"] = hash;
        approval.Request["claimedAt471"] = Text(device,"boundAt");
        return true;
    }
}
