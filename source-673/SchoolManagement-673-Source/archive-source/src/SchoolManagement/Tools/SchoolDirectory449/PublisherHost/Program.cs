using Npgsql;
using SchoolManagement.SyncApi.Infrastructure;
using SchoolManagement.SyncApi.Services;

// Isolated publisher host. Does not expose or load the school business API,
// its account models/rules, customer SQL1-7, or any customer's database.
var builder = WebApplication.CreateBuilder(args);
builder.WebHost.ConfigureKestrel(options => options.Limits.MaxRequestBodySize = SchoolDirectory449Protocol.EnvelopeLimit);
builder.Services.AddSingleton<SchoolDirectory449Store>();
builder.Services.AddSingleton<SchoolDirectory449Service>();
var app = builder.Build();
app.Use(async (context, next) =>
{
    context.Response.Headers.CacheControl = "no-store";
    context.Response.Headers["X-Content-Type-Options"] = "nosniff";
    try { await next(); }
    catch (OperationCanceledException) when (context.RequestAborted.IsCancellationRequested) { context.Response.StatusCode = 499; }
    catch (Exception error)
    {
        var problem = error as ApiProblemException;
        if (problem is null)
        {
            problem = error is PostgresException pg && pg.SqlState is "42P01" or "3F000" or "42703" or "42501"
                ? SchoolDirectory449Signer.NotConfigured() : SchoolDirectory449Service.Unavailable();
            app.Logger.LogWarning("Publisher readiness unavailable ({FailureType})", error.GetType().Name);
        }
        context.Response.StatusCode = problem.Status;
        await context.Response.WriteAsJsonAsync(new { ok = false, code = problem.Code, message = problem.Message, httpStatus = problem.Status });
    }
});
SchoolDirectory449Routes.Map(app);
app.MapGet("/health", async (SchoolDirectory449Service service, CancellationToken ct) => Results.Ok(await service.HealthAsync(ct)));
app.Run();
