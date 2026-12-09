using System;
using System.IO;
using System.Linq;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;
using System.Text.RegularExpressions;

namespace SchoolManagement.Mobile;

// This is a distinct authority mode. It never turns a paired PC/relay into a
// hosted primary, and stores no invite, password, school token or server secret.
internal sealed record HostedSchoolProfile489
{
    [JsonPropertyName("version")] public int Version { get; init; } = 1;
    [JsonPropertyName("schoolId")] public string SchoolId { get; init; } = "";
    [JsonPropertyName("endpoint")] public string Endpoint { get; init; } = "";
    [JsonPropertyName("mode")] public string Mode { get; init; } = "hosted-primary489";
    internal static string Https(string text)
    {
        if (string.IsNullOrWhiteSpace(text) || text.Length > 1024 || text.Contains('\\') ||
            Regex.IsMatch(text, "[\\s\\u200b-\\u200f\\u202a-\\u202e\\u2066-\\u2069]") ||
            !Uri.TryCreate(text, UriKind.Absolute, out var uri) || uri.Scheme != "https" ||
            uri.HostNameType != UriHostNameType.Dns || !uri.Host.Contains('.') ||
            uri.Host.EndsWith(".local", StringComparison.OrdinalIgnoreCase) ||
            uri.Host.EndsWith(".localhost", StringComparison.OrdinalIgnoreCase) ||
            uri.UserInfo.Length != 0 || uri.Query.Length != 0 || uri.Fragment.Length != 0 ||
            !Regex.IsMatch(uri.AbsolutePath, "^/(?:[A-Za-z0-9_-]+/)*api/sync/?$"))
            throw new InvalidDataException("أدخل رابط HTTPS العام لخدمتك بمسار /api/sync، دون بيانات دخول أو معاملات.");
        return uri.AbsoluteUri.TrimEnd('/');
    }
    internal HostedSchoolProfile489 Validate()
    {
        if (Version != 1 || Mode != "hosted-primary489" || !WorkspacePolicy.ValidSchool(SchoolId) ||
            SchoolId != SchoolId.ToUpperInvariant() || Https(Endpoint) != Endpoint)
            throw new InvalidDataException("ملف الاستضافة لا يطابق هوية المدرسة أو عنوانها.");
        return this;
    }
    internal static HostedSchoolProfile489 From(string school, string endpoint) =>
        new HostedSchoolProfile489 { SchoolId = school.Trim().ToUpperInvariant(), Endpoint = Https(endpoint) }.Validate();
    // Recover only the previously authenticated workspace's public address.
    // The caller must still prove HTTPS health + this school's public route
    // before saving it. No username, password or token enters those probes.
    internal static HostedSchoolProfile489? FromWorkspace532(JsonElement data, string school)
    {
        if (WorkspacePolicy.School(data) != school || WorkspacePolicy.Demo(data) ||
            !data.TryGetProperty("settings", out var settings) || !settings.TryGetProperty("workspaceOfficialAuthenticated", out var authenticated) || authenticated.ValueKind != JsonValueKind.True ||
            !data.TryGetProperty("v12", out var extension) || !extension.TryGetProperty("tenant", out var tenant) ||
            !tenant.TryGetProperty("registered", out var registered) || registered.ValueKind != JsonValueKind.True ||
            settings.TryGetProperty("hybridLink435", out _) || settings.TryGetProperty("localWorkspace435", out _)) return null;
        var endpoint=WorkspacePolicy.Text(settings,"syncUrl");
        if(endpoint.Length==0)endpoint=WorkspacePolicy.Text(settings,"syncApiUrl");
        if(endpoint.Length==0)return null;
        var candidate=From(school,endpoint);
        foreach(var owner in new[]{settings,tenant})
            foreach(var field in new[]{"schoolCode","schoolId","fixedSchoolCode"})
                if(WorkspacePolicy.Text(owner,field) is {Length:>0} id && id!=school)throw new InvalidDataException("اتصال المساحة المحفوظة لا يطابق رمز المدرسة.");
        if(settings.TryGetProperty("syncV6",out var sync))
        {
            if(WorkspacePolicy.Text(sync,"schoolId") is {Length:>0} id && id!=school)throw new InvalidDataException("هوية مزامنة المساحة مختلفة.");
            if(WorkspacePolicy.Text(sync,"endpoint") is {Length:>0} address && Https(address)!=candidate.Endpoint)throw new InvalidDataException("عناوين المساحة المحفوظة مختلفة.");
        }
        foreach(var address in new[]{WorkspacePolicy.Text(settings,"syncApiUrl"),WorkspacePolicy.Text(tenant,"endpoint")})
            if(address.Length>0 && Https(address)!=candidate.Endpoint)throw new InvalidDataException("عناوين المساحة المحفوظة مختلفة.");
        return candidate;
    }
    internal static string DraftFile(string endpoint, string username)
    {
        endpoint = Https(endpoint); username = username.Trim().ToLowerInvariant();
        if (!Regex.IsMatch(username, "^[a-z][a-z0-9]{2,39}$"))
            throw new InvalidDataException("اسم مدير المدرسة غير صالح.");
        var digest = Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(endpoint + "\n" + username))).ToLowerInvariant();
        return "school-hosted-draft489-" + digest + ".json";
    }
    internal static void AssertDraft(JsonElement data, string endpoint, string username)
    {
        endpoint = Https(endpoint); username = username.Trim().ToLowerInvariant();
        var school = WorkspacePolicy.School(data);
        WorkspacePolicy.AssertSchoolAccount489(data, school, username);
        if (WorkspacePolicy.Official(data) || WorkspacePolicy.Demo(data) ||
            !data.TryGetProperty("settings", out var settings) ||
            !settings.TryGetProperty("hostedDraft489", out var draft) ||
            WorkspacePolicy.Text(draft, "endpoint") != endpoint ||
            WorkspacePolicy.Text(draft, "username") != username ||
            WorkspacePolicy.Text(draft, "schoolId") != school ||
            WorkspacePolicy.Text(settings, "syncUrl") != endpoint ||
            WorkspacePolicy.Text(settings, "syncApiUrl") != endpoint ||
            WorkspacePolicy.Text(settings, "schoolName").Length is < 3 or > 120 ||
            WorkspacePolicy.Text(settings, "syncToken").Length is < 10 or > 512)
            throw new InvalidDataException("مسودة إنشاء المدرسة غير مكتملة أو مرتبطة بمساحة قائمة.");
        if (WorkspacePolicy.Text(draft, "version") != "1" ||
            !data.TryGetProperty("v12", out var extension) || !extension.TryGetProperty("tenant", out var tenant) ||
            WorkspacePolicy.Text(tenant, "schoolId") != school || WorkspacePolicy.Text(tenant, "endpoint") != endpoint ||
            WorkspacePolicy.Text(tenant, "token") != WorkspacePolicy.Text(settings, "syncToken") ||
            WorkspacePolicy.Text(tenant, "revision") is { Length: > 0 } tenantRevision && tenantRevision != "0" ||
            !settings.TryGetProperty("syncV6", out var localSync) ||
            WorkspacePolicy.Text(localSync, "token") != WorkspacePolicy.Text(settings, "syncToken"))
            throw new InvalidDataException("هوية اتصال المسودة ورمزها لا يطابقان المدرسة الجديدة.");
        if (!data.TryGetProperty("users", out var users) || users.ValueKind != JsonValueKind.Array || users.GetArrayLength() != 1)
            throw new InvalidDataException("تهيئة الاستضافة تبدأ بحساب مدير واحد ومدرسة جديدة.");
        var owner = users[0];
        if (WorkspacePolicy.Text(owner, "username").ToLowerInvariant() != username ||
            WorkspacePolicy.Text(owner, "role") != "admin" ||
            WorkspacePolicy.Text(owner, "passwordChangedAt").Length == 0 ||
            !Regex.IsMatch(WorkspacePolicy.Text(owner, "passwordHash"), "^PBKDF2-SHA256\\$[1-9][0-9]{5,6}\\$[a-f0-9]{64}$") ||
            WorkspacePolicy.Text(owner, "passwordSalt").Length is < 16 or > 128 ||
            WorkspacePolicy.Text(owner, "password").Length != 0 ||
            WorkspacePolicy.Text(owner, "temporaryPassword").Length != 0)
            throw new InvalidDataException("احفظ حساب المدير بتجزئة آمنة، دون كلمة مرور صريحة.");
        foreach (var table in new[] { "students", "guardians", "staff", "invoices", "payments", "financialVouchers", "expenses", "grades", "attendance", "monthlyAssessments" })
            if (data.TryGetProperty(table, out var rows) && rows.ValueKind == JsonValueKind.Array && rows.GetArrayLength() > 0)
                throw new InvalidDataException("إنشاء الاستضافة لا ينقل بيانات مدرسة قائمة أو يستبدلها.");
        if (data.TryGetProperty("_localSyncAck317", out var ack) &&
            (ack.TryGetProperty("operations", out var ops) && ops.ValueKind == JsonValueKind.Array && ops.GetArrayLength() > 0 ||
             ack.TryGetProperty("groups", out var groups) && groups.ValueKind == JsonValueKind.Array && groups.GetArrayLength() > 0))
            throw new InvalidDataException("المسودة تحمل عمليات مدرسة قائمة؛ يلزم مسار النقل المتحقق.");
        if (data.TryGetProperty("_sync", out var sync) && WorkspacePolicy.Text(sync, "revision") is { Length: > 0 } revision && revision != "0")
            throw new InvalidDataException("المسودة تحمل مراجعة مدرسة قائمة.");
        // The only persisted authorization here is a password hash. Invite and
        // password are held in the submit call, never in this durable snapshot.
        if (settings.TryGetProperty("registrationInvite489", out _) || draft.TryGetProperty("registrationInvite489", out _) ||
            draft.TryGetProperty("password", out _) || draft.TryGetProperty("invite", out _) ||
            data.TryGetProperty("registrationInvite489", out _))
            throw new InvalidDataException("لا تُحفظ الدعوة أو كلمة المرور ضمن مسودة المدرسة.");
    }
}

internal static class HostedSchoolProfileStore489
{
    private static string DirectoryPath => Path.Combine(SchoolStorage.AppDataDirectory, "HostedSchoolProfiles489");
    private static string PathFor(string school)
    {
        if (!WorkspacePolicy.ValidSchool(school)) throw new InvalidDataException("رمز المدرسة غير صالح.");
        return Path.Combine(DirectoryPath, school.ToUpperInvariant() + ".json");
    }
    internal static HostedSchoolProfile489? Read(string school)
    {
        var file = PathFor(school); if (!File.Exists(file)) return null;
        if (new FileInfo(file).Length > 4096) throw new InvalidDataException("ملف الاستضافة المحفوظ غير صالح.");
        var profile = JsonSerializer.Deserialize<HostedSchoolProfile489>(File.ReadAllText(file))?.Validate()
            ?? throw new InvalidDataException("تعذر قراءة ملف الاستضافة.");
        if (profile.SchoolId != school.ToUpperInvariant()) throw new InvalidDataException("هوية ملف الاستضافة مختلفة.");
        return profile;
    }
    internal static void Save(HostedSchoolProfile489 profile)
    {
        profile.Validate(); var prior = Read(profile.SchoolId);
        if (prior is not null && prior != profile)
            throw new InvalidDataException("المدرسة مرتبطة باستضافة مختلفة؛ لم يتغير عنوانها.");
        Directory.CreateDirectory(DirectoryPath);
        if (prior is null && Directory.GetFiles(DirectoryPath, "*.json").Length >= 32)
            throw new InvalidDataException("بلغت ملفات المدارس المحفوظة الحد الآمن.");
        var path = PathFor(profile.SchoolId); var temp = path + "." + Guid.NewGuid().ToString("N") + ".tmp";
        try
        {
            using (var stream = new FileStream(temp, FileMode.CreateNew, FileAccess.Write, FileShare.None, 4096, FileOptions.WriteThrough))
            { stream.Write(JsonSerializer.SerializeToUtf8Bytes(profile)); stream.Flush(true); }
            if (prior is null) File.Move(temp, path, false); else File.Delete(temp);
            if (Read(profile.SchoolId) != profile) throw new IOException("لم يتأكد حفظ اتصال الاستضافة.");
        }
        finally { if (File.Exists(temp)) File.Delete(temp); }
    }
}
