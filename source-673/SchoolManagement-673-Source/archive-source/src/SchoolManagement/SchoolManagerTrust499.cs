using System;
using System.IO;
using System.Threading.Tasks;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json.Nodes;
using System.Text.RegularExpressions;

namespace SchoolManagement.Mobile;

// The caller supplies the OS-protected store, not SchoolData or a web database.
// The server still checks the password, token version and installation on every use.
internal static class SchoolManagerTrust499
{
    private static string Text(JsonObject node, string name) => node[name] is JsonValue value && value.TryGetValue<string>(out var text) ? text : "";
    private static bool Yes(JsonObject node, string name) => node[name] is JsonValue value && value.TryGetValue<bool>(out var flag) && flag;
    private static bool Version(JsonObject node) => node["managerFirstDeviceKey499Version"] is JsonValue value && value.TryGetValue<int>(out var version) && version == 1;
    private static bool Credential(string value) => Regex.IsMatch(value, "\\AMG375-[a-f0-9]{64}\\z");
    private static string Key(JsonObject request, Uri endpoint, string installation)
    {
        if (Text(request,"action") is not ("account_login" or "login") || !Version(request) ||
            installation.Length is <12 or >256 || Text(request,"installationId") != installation ||
            !Regex.IsMatch(Text(request,"schoolId"), "\\ASCH-[A-Z2-9]{6,24}\\z") ||
            Text(request,"username").Trim().Length is <1 or >256 || endpoint.UserInfo.Length > 0 || endpoint.Fragment.Length > 0)
            return "";
        var identity = new[] { endpoint.AbsoluteUri, Text(request,"schoolId"), Text(request,"username").Trim().ToLowerInvariant(), installation };
        return "school.manager-trust499." + Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(System.Text.Json.JsonSerializer.Serialize(identity))));
    }

    internal static async Task<string> RestoreAsync(string body, Uri endpoint, string installation, Func<string, Task<string?>> read)
    {
        var request = JsonNode.Parse(body) as JsonObject ?? throw new InvalidDataException("طلب الدخول غير صالح.");
        var key = Key(request, endpoint, installation);
        if (key.Length == 0 || Text(request,"token").Length > 0 || Text(request,"managerCredential375").Length > 0 || Yes(request,"verifySchoolKey425")) return body;
        var credential = await read(key) ?? "";
        if (credential.Length == 0) return body;
        if (!Credential(credential)) throw new InvalidDataException("تعذر قراءة اعتماد الجهاز المحفوظ. أعد اعتماد رمز أمان المدرسة.");
        request["managerCredential375"] = credential;
        return request.ToJsonString();
    }

    internal static async Task RememberAsync(string body, string response, Uri endpoint, string installation,
        Func<string, Task<string?>> read, Func<string, string, Task> write, Func<bool> current)
    {
        var request = JsonNode.Parse(body) as JsonObject ?? throw new InvalidDataException("طلب الدخول غير صالح.");
        var key = Key(request, endpoint, installation);
        if (key.Length == 0 || !current()) return;
        var result = JsonNode.Parse(response) as JsonObject;
        if (result is null || !Yes(result,"ok") || !Yes(result,"accountAuthenticated") || !Yes(result,"adminKeyVerified") ||
            !Yes(result,"syncAuthorized") || !Version(result) || Text(result,"schoolId") != Text(request,"schoolId") ||
            result["user"] is not JsonObject user || Text(user,"id").Length == 0 ||
            !string.Equals(Text(user,"username").Trim(),Text(request,"username").Trim(),StringComparison.OrdinalIgnoreCase) ||
            user["active"]?.ToString() == "false" || !Credential(Text(result,"managerCredential375"))) return;
        // A password-only reply from an older server cannot create this record.
        if (Text(request,"token").Length < 10 && !Credential(Text(request,"managerCredential375"))) return;
        var credential = Text(result,"managerCredential375");
        if (!current()) return;
        await write(key,credential);
        if (await read(key) != credential) throw new IOException("لم يتأكد حفظ اعتماد رمز أمان المزامنة لهذا الجهاز. أعد المحاولة.");
    }
}
