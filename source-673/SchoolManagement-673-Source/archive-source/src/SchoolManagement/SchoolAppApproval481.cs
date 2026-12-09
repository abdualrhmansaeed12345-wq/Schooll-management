using System;
using System.IO;
using System.Linq;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;

namespace SchoolManagement.Mobile;

// One user-visible exchange carries the existing, independently signed grants.
// The envelope is transport only: it never grants authority by itself and never
// changes the meaning of a legacy host, data, clock or subscription permit.
internal static class SchoolAppApproval481
{
    internal const string AppId = "com.alhumairi.schoolmanagement";
    internal const string Purpose = "school-app-approval";
    internal const int MaxRequestLength = 65536, MaxGrantLength = 98304;
    private const string HostScope = "school-host-device", DataScope = "school-data-device";

    internal sealed record Request(string HostRequest, string DataRequest, SchoolDeviceGrant476.Request? Host, SchoolDeviceGrant476.Request Data)
    {
        internal string SchoolId => Data.SchoolId;
        internal bool RequiresHost => Host is not null;
    }
    internal sealed record Grant(string HostCode, string DataCode);

    internal static string HostDigest(string school, string fingerprint)
    {
        if (!SchoolDeviceGrant476.ValidSchool(school) || !Regex.IsMatch(fingerprint, @"\A[a-f0-9]{64}\z"))
            throw new InvalidDataException("هوية طلب الخادم غير صالحة.");
        return Convert.ToHexString(SHA256.HashData(JsonSerializer.SerializeToUtf8Bytes(new
        {
            version = 1, purpose = HostScope, schoolId = school, ownerKeyFingerprint = fingerprint
        }))).ToLowerInvariant();
    }

    internal static string CreateRequest(string? hostRequest, string dataRequest)
    {
        var request = ValidatePair((hostRequest ?? "").Trim(), (dataRequest ?? "").Trim());
        return Encode("SAPP481", new
        {
            version = 1, appId = AppId, purpose = Purpose,
            hostRequest = request.HostRequest, dataRequest = request.DataRequest
        }, MaxRequestLength);
    }

    internal static Request ParseRequest(string text)
    {
        using var document = ReadEnvelope(text, "SAPP481", MaxRequestLength,
            "version", "appId", "purpose", "hostRequest", "dataRequest");
        var value = document.RootElement;
        return ValidatePair(Text(value, "hostRequest").Trim(), Text(value, "dataRequest").Trim());
    }

    private static Request ValidatePair(string hostText, string dataText)
    {
        if (dataText.Length == 0 || dataText.Length > 30000 || hostText.Length > 30000)
            throw new InvalidDataException("طلب اعتماد بيانات المدرسة مفقود أو أكبر من الحد المسموح.");
        var data = SchoolDeviceGrant476.ParseRequest(dataText);
        if (data.Scope != DataScope) throw new InvalidDataException("الطلب الموحّد يجب أن يتضمن اعتماد بيانات البرنامج.");
        SchoolDeviceGrant476.Request? host = null;
        if (hostText.Length > 0)
        {
            host = SchoolDeviceGrant476.ParseRequest(hostText);
            if (host.Scope != HostScope || host.SchoolId != data.SchoolId ||
                host.DataDigest != HostDigest(host.SchoolId, host.DeviceFingerprint))
                throw new InvalidDataException("طلب الخادم لا يطابق المدرسة أو نطاق اعتمادها.");
        }
        return new(hostText, dataText, host, data);
    }

    internal static string Issue(string requestText, RSA owner, DateTimeOffset? clock = null)
    {
        var request = ParseRequest(requestText);
        var now = clock ?? DateTimeOffset.UtcNow;
        var hostCode = request.RequiresHost ? SchoolDeviceGrant476.Issue(request.HostRequest, owner, now) : "";
        var dataCode = SchoolDeviceGrant476.Issue(request.DataRequest, owner, now);
        var code = Encode("SCHAPP481", new
        {
            version = 1, appId = AppId, purpose = Purpose, hostCode, dataCode
        }, MaxGrantLength);
        _ = Verify(code, requestText, now);
        return code;
    }

    // All signatures and request bindings are checked before a caller receives
    // either grant. Callers must still prove their current private keys and data
    // snapshot before committing the existing host/data authorization stores.
    internal static Grant Verify(string grantText, string requestText, DateTimeOffset? clock = null)
    {
        var request = ParseRequest(requestText);
        using var document = ReadEnvelope(grantText, "SCHAPP481", MaxGrantLength,
            "version", "appId", "purpose", "hostCode", "dataCode");
        var value = document.RootElement;
        var hostCode = Text(value, "hostCode");
        var dataCode = Text(value, "dataCode");
        if (hostCode.Length > 30000 || dataCode.Length is 0 or > 30000)
            throw new InvalidDataException("التصريح الموحّد غير مكتمل أو أكبر من الحد المسموح.");
        var now = clock ?? DateTimeOffset.UtcNow;
        if (request.Host is not null)
        {
            if (string.IsNullOrWhiteSpace(hostCode)) throw new InvalidDataException("تصريح جهاز الخادم مفقود من الاعتماد الموحّد.");
            SchoolDeviceGrant476.Verify(hostCode, request.Host, now);
        }
        else if (hostCode.Length != 0)
            throw new InvalidDataException("يتضمن الاعتماد تصريح خادم لم يطلبه هذا الجهاز.");
        SchoolDeviceGrant476.Verify(dataCode, request.Data, now);
        return new(hostCode, dataCode);
    }

    private static string Encode(string prefix, object value, int maximum)
    {
        var encoded = Convert.ToBase64String(JsonSerializer.SerializeToUtf8Bytes(value)).TrimEnd('=').Replace('+', '-').Replace('/', '_');
        var text = prefix + "." + encoded;
        if (text.Length > maximum) throw new InvalidDataException("حجم طلب أو تصريح الاعتماد الموحّد غير صالح.");
        return text;
    }

    private static JsonDocument ReadEnvelope(string text, string prefix, int maximum, params string[] fields)
    {
        if (string.IsNullOrWhiteSpace(text) || text.Length > maximum)
            throw new InvalidDataException("طلب أو تصريح الاعتماد الموحّد مفقود أو أكبر من الحد المسموح.");
        var compact = Regex.Replace(text, @"\s+", "");
        var parts = compact.Split('.');
        if (parts.Length != 2 || parts[0] != prefix || !Regex.IsMatch(parts[1], @"\A[A-Za-z0-9_-]+\z"))
            throw new InvalidDataException("ألصق الاعتماد الموحّد الذي يبدأ " + prefix + ".");
        byte[] bytes;
        try
        {
            var encoded = parts[1].Replace('-', '+').Replace('_', '/');
            bytes = Convert.FromBase64String(encoded + new string('=', (4 - encoded.Length % 4) % 4));
        }
        catch (FormatException error) { throw new InvalidDataException("ترميز الاعتماد الموحّد غير صالح.", error); }
        var document = JsonDocument.Parse(new UTF8Encoding(false, true).GetString(bytes), new JsonDocumentOptions { MaxDepth = 4 });
        try
        {
            var value = document.RootElement;
            if (value.ValueKind != JsonValueKind.Object) throw new InvalidDataException("حقول الاعتماد الموحّد غير صالحة.");
            var actual = value.EnumerateObject().ToArray();
            if (actual.Length != fields.Length || actual.Select(p => p.Name).Distinct(StringComparer.Ordinal).Count() != actual.Length ||
                actual.Any(p => !fields.Contains(p.Name, StringComparer.Ordinal)))
                throw new InvalidDataException("حقول الاعتماد الموحّد غير مكتملة أو مكررة.");
            if (!value.GetProperty("version").TryGetInt32(out var version) || version != 1 ||
                Text(value, "appId") != AppId || Text(value, "purpose") != Purpose)
                throw new InvalidDataException("غرض الاعتماد الموحّد أو إصداره غير معتمد.");
            return document;
        }
        catch { document.Dispose(); throw; }
    }

    private static string Text(JsonElement value, string name) => value.GetProperty(name).ValueKind == JsonValueKind.String
        ? value.GetProperty(name).GetString()! : throw new InvalidDataException("حقل الاعتماد الموحّد غير صالح.");
}
