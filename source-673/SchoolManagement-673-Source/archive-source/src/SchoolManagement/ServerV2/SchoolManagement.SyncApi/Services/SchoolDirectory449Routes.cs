using System.Net;
using System.Text;
using Npgsql;
using SchoolManagement.SyncApi.Infrastructure;

namespace SchoolManagement.SyncApi.Services;

internal static class SchoolDirectory449Routes
{
    internal const string Prefix = "/api/school-directory/v1";
    internal static void Map(WebApplication app)
    {
        // Customer school APIs have no publisher endpoints unless explicitly
        // configured. No migration, registration or signing happens at startup.
        if (!app.Configuration.GetValue("SchoolDirectory:Enabled", false)) return;
        var limiter = new Limits(app.Configuration);
        foreach (var action in new[] { "reserve", "publish", "resolve" })
        {
            var operation = action;
            app.MapPost(Prefix + "/" + operation, async (HttpContext context, SchoolDirectory449Service service, CancellationToken ct) =>
            {
                context.Response.Headers.CacheControl = "no-store";
                context.Response.Headers["X-Content-Type-Options"] = "nosniff";
                try
                {
                    limiter.Check(context, operation);
                    var media = (context.Request.ContentType ?? "").Split(';')[0].Trim();
                    if (media is not ("application/json" or "text/plain")) throw SchoolDirectory449Protocol.Invalid();
                    var body = await ReadAsync(context.Request, operation == "resolve" ? 256 : SchoolDirectory449Protocol.EnvelopeLimit, ct);
                    var result = operation switch
                    {
                        "reserve" => await service.ReserveAsync(body, ct),
                        "publish" => await service.PublishAsync(body, ct),
                        _ => await service.ResolveAsync(body, ct)
                    };
                    return Results.Text(result, "application/json; charset=utf-8", Encoding.UTF8, StatusCodes.Status200OK);
                }
                catch (ApiProblemException e) { return Problem(e); }
                catch (OperationCanceledException) when (ct.IsCancellationRequested) { return Results.StatusCode(499); }
                catch (PostgresException e) when (e.SqlState is "42P01" or "3F000" or "42703" or "42501")
                { return Problem(SchoolDirectory449Signer.NotConfigured()); }
                catch (Exception e) when (e is NpgsqlException or IOException or InvalidOperationException or System.Text.Json.JsonException or FormatException or OverflowException)
                {
                    // Never log credentials, request bodies, private-key contents,
                    // connection strings, or full exception messages here.
                    app.Logger.LogWarning("School directory {Operation} unavailable ({FailureType})", operation, e.GetType().Name);
                    return Problem(SchoolDirectory449Service.Unavailable());
                }
            });
        }
    }
    private static IResult Problem(ApiProblemException e) => Results.Json(new { ok = false, code = e.Code, message = e.Message, httpStatus = e.Status }, statusCode: e.Status);
    private static async Task<byte[]> ReadAsync(HttpRequest request, int maximum, CancellationToken ct)
    {
        if (request.ContentLength > maximum) throw SchoolDirectory449Protocol.Invalid();
        using var memory = new MemoryStream();
        var buffer = new byte[2048];
        for (;;)
        {
            var count = await request.Body.ReadAsync(buffer, ct);
            if (count == 0) break;
            if (memory.Length + count > maximum) throw SchoolDirectory449Protocol.Invalid();
            memory.Write(buffer, 0, count);
        }
        return memory.ToArray();
    }
    private sealed class Limits(IConfiguration configuration)
    {
        private sealed class Window(long started, int period) { internal long Started = started; internal int Period = period; internal int Count; }
        private readonly object gate = new();
        private readonly Dictionary<string, Window> windows = new(StringComparer.Ordinal);
        internal void Check(HttpContext context, string action)
        {
            var address = context.Connection.RemoteIpAddress;
            // Only a separately configured loopback reverse proxy can provide
            // X-Real-IP. The deployment must overwrite that header, never append.
            if (configuration.GetValue("SchoolDirectory:TrustLoopbackRealIp", false) && address is not null && IPAddress.IsLoopback(address))
            {
                var header = context.Request.Headers["X-Real-IP"];
                if (header.Count == 1 && header[0]?.Length <= 64 && IPAddress.TryParse(header[0], out var forwarded)) address = forwarded;
            }
            var id = address?.ToString() ?? "unknown";
            var period = action == "reserve" ? 3600 : 60;
            var limit = action == "reserve" ? Math.Clamp(configuration.GetValue("SchoolDirectory:ReservationsPerAddressHour", 24), 1, 240) : action == "publish" ? 120 : 240;
            var globalLimit = action == "reserve" ? Math.Clamp(configuration.GetValue("SchoolDirectory:ReservationsGlobalHour", 600), 1, 3600) : action == "publish" ? 1200 : 10000;
            var now = Environment.TickCount64 / 1000;
            lock (gate)
            {
                if (windows.Count >= 4096)
                    foreach (var key in windows.Where(x => now - x.Value.Started >= x.Value.Period).Select(x => x.Key).ToArray()) windows.Remove(key);
                var keys = new[] { action + "|global", action + "|" + id };
                if (windows.Count + keys.Count(x => !windows.ContainsKey(x)) > 8192) throw Limited();
                var selected = keys.Select(key =>
                {
                    if (!windows.TryGetValue(key, out var window) || now - window.Started >= period) windows[key] = window = new(now, period);
                    return window;
                }).ToArray();
                if (selected[0].Count >= globalLimit || selected[1].Count >= limit) throw Limited();
                foreach (var window in selected) window.Count++;
            }
        }
        private static ApiProblemException Limited() => new(429, "RATE_LIMITED", "طلبات دليل المدارس كثيرة الآن؛ احتفظ بطلب الإعداد الأصلي وأعد المحاولة لاحقًا.");
    }
}
