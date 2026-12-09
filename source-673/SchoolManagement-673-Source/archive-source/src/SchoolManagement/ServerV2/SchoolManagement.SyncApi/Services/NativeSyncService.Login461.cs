using System.Text.Json.Nodes;
using SchoolManagement.SyncApi.Infrastructure;

namespace SchoolManagement.SyncApi.Services;

internal sealed partial class NativeSyncService
{
    // Only credential-authenticated login can issue a grant or add a device.
    private static bool PasswordOnlyLogin461(JsonObject request) =>
        (Text(request,"action") is "account_login" or "login") &&
        Number(request,"passwordOnlyLogin461Version") == 1;

    private static void RequireLoginInstallation461(JsonObject request)
    {
        var installation = Text(request,"installationId");
        if (installation.Length is < 12 or > 256 || Number(request,"managerCredential375Version") != 1)
            throw new ApiProblemException(400,"INSTALLATION_ID_REQUIRED","معرف تثبيت الجهاز مطلوب لاعتماد الجلسة بعد التحقق من الحساب.");
    }

    private static JsonObject LoginDeviceSummary461(JsonObject binding, bool first = false)
    {
        var summary = DeviceSummary357(binding,first);
        if (Yes(binding,"passwordAuthenticatedDevices461") && Number(binding,"familyDevicePolicy471") != 1)
        {
            summary["limited"] = false;
            summary["maxDevices"] = null;
            summary["requiresDeviceApproval"] = false;
            summary["passwordOnlyLogin461Version"] = 1;
        }
        return summary;
    }
}
