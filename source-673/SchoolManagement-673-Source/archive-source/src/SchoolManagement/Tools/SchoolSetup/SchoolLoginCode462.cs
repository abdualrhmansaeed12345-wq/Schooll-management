using System.Net;
using System.Net.Sockets;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;

namespace SchoolSetup;

// A public, school-wide connection code using the existing SCH1 wire format.
// The school's historical SCH- identity and every user's credentials stay separate.
internal static class SchoolLoginCode462
{
    internal static string Create(string publicProfileJson, string expectedSchoolId, string schoolName = "")
    {
        if (publicProfileJson.Length > 32768) throw new IOException("ملف الربط العام أكبر من الحد المسموح.");
        using var document = JsonDocument.Parse(publicProfileJson);
        var root = document.RootElement;
        if (root.ValueKind != JsonValueKind.Object ||
            root.EnumerateObject().Select(x => x.Name).Distinct(StringComparer.Ordinal).Count() != root.EnumerateObject().Count())
            throw new IOException("ملف الربط العام غير صالح أو يحتوي حقولًا مكررة.");
        string Text(string name, bool optional = false)
        {
            if (!root.TryGetProperty(name, out var value)) return optional ? "" : throw new IOException("حقل الربط العام مفقود: " + name);
            if (value.ValueKind == JsonValueKind.Null && optional) return "";
            if (value.ValueKind != JsonValueKind.String) throw new IOException("نوع حقل الربط العام غير صالح: " + name);
            return value.GetString() ?? "";
        }
        var school = Text("schoolId");
        if (!SetupInput.ValidSchool(school) || !string.Equals(school, SetupInput.Normalize(expectedSchoolId), StringComparison.Ordinal))
            throw new IOException("ملف الربط لا يطابق رمز المدرسة المحدد.");
        if (!root.TryGetProperty("version", out var version) || !version.TryGetInt32(out var number) || number != 1 ||
            Text("mode") != "local-relay") throw new IOException("صيغة الربط العام غير مدعومة.");
        var authority = Text("authorityId");
        var pin = Text("certificateSha256");
        if (!Regex.IsMatch(authority, @"\ALAN435-[a-f0-9]{32}\z") || !Regex.IsMatch(pin, @"\A[a-f0-9]{64}\z"))
            throw new IOException("هوية الخادم أو بصمة شهادته غير صالحة.");
        var local = Endpoint(Text("localEndpoint"), 0);
        var remoteText = Text("privateEndpoint", true);
        Uri? remote = remoteText.Length == 0 ? null : Endpoint(remoteText, 1);
        if (remote != null && remote.Port != local.Port) throw new IOException("منفذ VPN مختلف عن منفذ المدرسة.");
        var cloudText = Text("cloudEndpoint", true);
        Uri? cloud = cloudText.Length == 0 ? null : Endpoint(cloudText, 2, school);
        if (schoolName.Length > 120 || schoolName.Any(char.IsControl))
            throw new IOException("اسم المدرسة في رمز الدخول غير صالح.");
        var profile = new Dictionary<string, object>(StringComparer.Ordinal)
        {
            ["version"] = 1, ["schoolId"] = school, ["authorityId"] = authority,
            ["localEndpoint"] = local.AbsoluteUri, ["cloudEndpoint"] = cloud?.AbsoluteUri ?? "",
            ["certificateSha256"] = pin, ["mode"] = "local-relay"
        };
        if (remote != null) profile["privateEndpoint"] = remote.AbsoluteUri;
        // Never serialize the input wholesale: unknown properties can contain private material.
        var bytes = JsonSerializer.SerializeToUtf8Bytes(new { v = 1, e = local.AbsoluteUri, s = school, n = schoolName, u = "", h = profile });
        var code = "SCH1." + Convert.ToBase64String(bytes).TrimEnd('=').Replace('+', '-').Replace('/', '_');
        if (code.Length > 6000) throw new IOException("رمز دخول المدرسة أكبر من الحد المسموح.");
        return code;
    }
    private static Uri Endpoint(string text, int route, string school = "")
    {
        if (!Uri.TryCreate(text, UriKind.Absolute, out var uri) || uri.Scheme != "https" || uri.AbsolutePath != (route == 2 ? "/hybrid435/" + school + "/api/sync" : "/api/sync") ||
            uri.UserInfo.Length != 0 || uri.Query.Length != 0 || uri.Fragment.Length != 0 || uri.Port < 1 || uri.Port > 65535)
            throw new IOException("عنوان اتصال المدرسة غير صالح.");
        var isIp = IPAddress.TryParse(uri.Host, out var ip);
        var bytes = isIp ? ip!.GetAddressBytes() : [];
        var v4 = isIp && ip!.AddressFamily == AddressFamily.InterNetwork;
        var local = v4 && (bytes[0] == 10 || bytes[0] == 172 && bytes[1] >= 16 && bytes[1] <= 31 || bytes[0] == 192 && bytes[1] == 168);
        var vpn = v4 && bytes[0] == 100 && bytes[1] >= 64 && bytes[1] <= 127;
        if (route == 0 && (!local || uri.Port < 1024) || route == 1 && (!(local || vpn) || uri.Port < 1024 || uri.IsDefaultPort) ||
            route == 2 && (uri.HostNameType != UriHostNameType.Dns || !uri.Host.Contains('.') ||
                uri.Host.EndsWith(".local", StringComparison.OrdinalIgnoreCase) || uri.IsLoopback || local || vpn || uri.Host.Equals("localhost", StringComparison.OrdinalIgnoreCase)))
            throw new IOException("عنوان الاتصال لا يطابق نوع المسار المحلي أو VPN أو البعيد.");
        return uri;
    }
}
