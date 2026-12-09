#if DESKTOP_QA
using System;
using System.IO;
using System.Net;
using System.Net.Http;
using System.Text.Json;
using System.Threading;
using System.Threading.Tasks;

namespace SchoolManagement.Mobile;

// Compiled only in the isolated QA binaries. Real replies still pass through
// MainPage, NativeLoginProof, the coordinator and durable native save callbacks.
internal static class SchoolQaHttpRelay326
{
    internal const string School = "SCH-QANATIVE326";
    internal const string Host = "qa326.invalid";
    private static readonly HttpClient Client = new(new SocketsHttpHandler
    {
        AllowAutoRedirect = false,
        UseProxy = false,
        UseCookies = false,
        ConnectTimeout = TimeSpan.FromSeconds(5),
        AutomaticDecompression = DecompressionMethods.GZip | DecompressionMethods.Deflate
    }) { Timeout = TimeSpan.FromSeconds(85) };

    internal static bool IsCandidate(Uri endpoint) =>
        string.Equals(endpoint.IdnHost, Host, StringComparison.OrdinalIgnoreCase);

    private static string CurrentIdentity()
    {
#if ANDROID
        return Android.App.Application.Context.PackageName ?? "";
#elif WINDOWS
        return System.Reflection.Assembly.GetEntryAssembly()?.GetName().Name ?? "";
#else
        return "";
#endif
    }

    private static string Text(JsonElement value, string name) =>
        value.TryGetProperty(name, out var found) && found.ValueKind == JsonValueKind.String ? found.GetString() ?? "" : "";

    private static bool Hex64(string value)
    {
        if (value.Length != 64) return false;
        foreach (var character in value)
            if (!(character >= '0' && character <= '9' || character >= 'a' && character <= 'f')) return false;
        return true;
    }

    private static long Number(JsonElement body, string name, long minimum, long maximum)
    {
        if (!body.TryGetProperty(name, out var value) || value.ValueKind != JsonValueKind.Number ||
            !value.TryGetInt64(out var number) || number < minimum || number > maximum)
            throw new InvalidDataException("QA326 transfer number is outside the bounded fixture contract.");
        return number;
    }

    private static void ValidateTransfer(JsonElement body, string action)
    {
        if (!Hex64(Text(body, "transferId")) || !Hex64(Text(body, "transferSecret")))
            throw new InvalidDataException("QA326 transfer requires exact hexadecimal identifiers and secrets.");
        if (action == "transfer_open")
        {
            Number(body, "bytes", 1, 40L * 1024 * 1024);
            if (!Hex64(Text(body, "sha256")))
                throw new InvalidDataException("QA326 upload requires a valid payload SHA-256.");
            if (body.TryGetProperty("initialRegistration", out var initial) && initial.ValueKind is not (JsonValueKind.True or JsonValueKind.False))
                throw new InvalidDataException("QA326 registration-transfer flag must be boolean.");
        }
        else if (action == "transfer_chunk")
        {
            var offset = Number(body, "offset", 0, 40L * 1024 * 1024);
            var chunk = Text(body, "chunk");
            if (chunk.Length == 0 || chunk.Length > ((65536 + 2) / 3) * 4)
                throw new InvalidDataException("QA326 upload chunk is outside the 64 KiB bound.");
            byte[] decoded;
            try { decoded = Convert.FromBase64String(chunk); }
            catch (FormatException error) { throw new InvalidDataException("QA326 upload chunk is not valid Base64.", error); }
            if (decoded.Length == 0 || decoded.Length > 65536 || offset + decoded.Length > 40L * 1024 * 1024 || Convert.ToBase64String(decoded) != chunk)
                throw new InvalidDataException("QA326 upload chunk exceeds its bounded canonical contract.");
        }
        else if (action == "transfer_read")
        {
            Number(body, "offset", 0, 64L * 1024 * 1024);
            if (body.TryGetProperty("limit", out _)) Number(body, "limit", 1, 262144);
        }
    }

    internal static Uri Resolve(Uri endpoint, string json, string applicationIdentity)
    {
        if (applicationIdentity != "SchoolManagement.DesktopQA326" && applicationIdentity != "com.alhumairi.schoolmanagement.qa326native")
            throw new InvalidDataException("QA326 relay requires the exact isolated application.");
        if (!IsCandidate(endpoint) || endpoint.Scheme != Uri.UriSchemeHttps || endpoint.Port < 1024 || endpoint.Port > 65535 ||
            endpoint.AbsolutePath != "/School_Sync_API_v13_9_3.php" || endpoint.UserInfo.Length != 0 || endpoint.Query.Length != 0 || endpoint.Fragment.Length != 0)
            throw new InvalidDataException("QA326 relay endpoint is outside the fixed fixture route.");
        using var document = JsonDocument.Parse(json);
        var body = document.RootElement;
        if (body.ValueKind != JsonValueKind.Object)
            throw new InvalidDataException("QA326 relay requires an object.");
        var action = Text(body, "action");
        // The real native health command sends exactly {action:health}, with no school records.
        // Permit only that anonymous public probe; other requests remain school-bound.
        var anonymousHealth = action == "health" && !body.TryGetProperty("schoolId", out _);
        if (anonymousHealth)
            foreach (var property in body.EnumerateObject())
                if (property.Name != "action") anonymousHealth = false;
        if (!anonymousHealth && Text(body, "schoolId") != School)
            throw new InvalidDataException("QA326 relay refuses a different school.");
        if (action is not ("health" or "ping" or "account_login" or "bootstrap" or "login" or "register_school" or "security_settings" or "change_password" or
            "portal_sync" or "office_sync" or "pull" or "sync_push" or "sync_pull" or "sync_status" or "transfer_open" or "transfer_chunk" or "transfer_read" or
            "notifications_poll" or "notifications_subscribe"))
            throw new InvalidDataException("QA326 relay action is outside the test contract.");
        var username = Text(body, "username");
        if (username.Length == 0) username = Text(body, "adminUsername");
        if (action is "transfer_open" or "transfer_chunk" or "transfer_read" || body.TryGetProperty("transferId", out _) || body.TryGetProperty("transferSecret", out _))
            ValidateTransfer(body, action);
        var anonymousRead = action is "health" or "ping" || action is "transfer_read" or "transfer_chunk" ||
            action == "notifications_poll" && Text(body, "notificationToken").Length >= 32;
        if (username != "qa326admin" && username != "qa326parent" && username != "qa326teacher" && !(username.Length == 0 && anonymousRead))
            throw new InvalidDataException("QA326 relay refuses a nonfixture account.");
        if (action == "change_password")
        {
            // The real first-use route reads username, not adminUsername. Keep
            // the QA grant scoped to its administrator; PHP validates the password.
            var password = Text(body, "password");
            var newPassword = Text(body, "newPassword");
            if (Text(body, "username") != "qa326admin" || string.IsNullOrWhiteSpace(password) || string.IsNullOrWhiteSpace(newPassword) ||
                password.Length > 256 || newPassword.Length > 256)
                throw new InvalidDataException("QA326 password change requires the fixture administrator and bounded password text.");
        }
        if (action == "transfer_open" && body.TryGetProperty("initialRegistration", out var initialRegistration) && initialRegistration.ValueKind == JsonValueKind.True && username != "qa326admin")
            throw new InvalidDataException("QA326 initial registration upload requires the exact fixture administrator.");
        if (body.TryGetProperty("database", out var database))
        {
            if (database.ValueKind != JsonValueKind.Object || !database.TryGetProperty("settings", out var settings) || Text(settings, "schoolCode") != School)
                throw new InvalidDataException("QA326 registration database has a different school.");
            if (!database.TryGetProperty("users", out var users) || users.ValueKind != JsonValueKind.Array || users.GetArrayLength() < 1)
                throw new InvalidDataException("QA326 registration requires explicit fixture accounts.");
            foreach (var user in users.EnumerateArray())
            {
                var expectedId = Text(user, "username") switch
                {
                    "qa326admin" => "QA326-A1",
                    "qa326parent" => "QA326-P1",
                    "qa326teacher" => "QA326-TUSER",
                    _ => ""
                };
                if (expectedId.Length == 0 || Text(user, "id") != expectedId)
                    throw new InvalidDataException("QA326 registration contains a nonfixture account.");
            }
        }
        return new Uri("http://127.0.0.1:" + endpoint.Port + "/School_Sync_API_v13_9_3.php");
    }

    internal static async Task<HttpResponseMessage> SendAsync(Uri endpoint, HttpContent content, CancellationToken cancellationToken)
    {
        var json = await content.ReadAsStringAsync(cancellationToken).ConfigureAwait(false);
        var destination = Resolve(endpoint, json, CurrentIdentity());
        using var request = new HttpRequestMessage(HttpMethod.Post, destination) { Content = content };
        // No TLS relaxation or fabricated result: localhost PHP supplies every
        // byte and status. Android reaches this listener only through adb reverse.
        return await Client.SendAsync(request, HttpCompletionOption.ResponseContentRead, cancellationToken).ConfigureAwait(false);
    }
}
#endif
