using System;
using System.IO;
using System.Net.Http;
using System.Net.Http.Headers;
using System.Text;
using System.Threading;
using System.Threading.Tasks;

namespace SchoolManagement.Mobile;

internal static class StaffDeviceGateway406
{
    internal const int MaximumBytes = 5 * 1024 * 1024;
    internal static Uri Endpoint(string value)
    {
        if (!Uri.TryCreate(value, UriKind.Absolute, out var uri) || uri.Scheme != "https" ||
            uri.UserInfo.Length != 0 || uri.Query.Length != 0 || uri.Fragment.Length != 0)
            throw new InvalidDataException("استخدم رابط بوابة HTTPS دون بيانات دخول أو معاملات.");
        return uri;
    }
    internal static async Task<string> FetchAsync(HttpClient client, string endpoint, string token, CancellationToken cancellation)
    {
        if (token.Length > 4096 || token.Contains('\r') || token.Contains('\n'))
            throw new InvalidDataException("رمز الوصول غير صالح.");
        using var request = new HttpRequestMessage(HttpMethod.Get, Endpoint(endpoint));
        request.Headers.Accept.Add(new MediaTypeWithQualityHeaderValue("application/json"));
        if (token.Length > 0) request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
        using var response = await client.SendAsync(request, HttpCompletionOption.ResponseHeadersRead, cancellation);
        if (!response.IsSuccessStatusCode) throw new InvalidDataException("بوابة الجهاز رفضت الطلب: " + (int)response.StatusCode);
        if (response.Content.Headers.ContentLength > MaximumBytes) throw new InvalidDataException("استجابة الجهاز أكبر من 5 ميجابايت.");
        var media = response.Content.Headers.ContentType?.MediaType;
        if (media is not ("application/json" or "application/vnd.school.attendance+json"))
            throw new InvalidDataException("البوابة لم تُرجع ملف JSON مطابقًا لعقد الحضور.");
        await using var input = await response.Content.ReadAsStreamAsync(cancellation);
        using var output = new MemoryStream();var buffer = new byte[32768];
        while (true)
        {
            var count = await input.ReadAsync(buffer, cancellation);if (count == 0) break;
            if (output.Length + count > MaximumBytes) throw new InvalidDataException("استجابة الجهاز أكبر من 5 ميجابايت.");
            await output.WriteAsync(buffer.AsMemory(0,count), cancellation);
        }
        return new UTF8Encoding(false, true).GetString(output.GetBuffer(), 0, (int)output.Length);
    }
}
