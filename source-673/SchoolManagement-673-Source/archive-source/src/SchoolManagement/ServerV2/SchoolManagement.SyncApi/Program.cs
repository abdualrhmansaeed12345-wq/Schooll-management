using System.Text.Json;
using Npgsql;
using SchoolManagement.SyncApi.Contracts;
using SchoolManagement.SyncApi.Infrastructure;
using SchoolManagement.SyncApi.Services;
using Microsoft.AspNetCore.ResponseCompression;
using System.Text.Json.Nodes;

var builder = WebApplication.CreateBuilder(args);
// The same binary can run as an actual SCM service on Windows or a console/systemd process.
if (OperatingSystem.IsWindows()) builder.Host.UseWindowsService(options =>
    options.ServiceName = builder.Configuration["HostedService:Name"] ?? "SchoolHostedSync508");
builder.WebHost.ConfigureKestrel(options => options.Limits.MaxRequestBodySize = 64L * 1024L * 1024L);
builder.Services.AddSingleton<Database>();
builder.Services.AddSingleton<SyncService>();
builder.Services.AddSingleton<NativeRules>();
builder.Services.AddSingleton<NativeSyncService>();
builder.Services.AddSingleton<SchoolDirectory449Store>();
builder.Services.AddSingleton<SchoolDirectory449Service>();
builder.Services.AddResponseCompression(options => { options.EnableForHttps = true; options.Providers.Add<GzipCompressionProvider>(); });
builder.Services.ConfigureHttpJsonOptions(options =>
{
    options.SerializerOptions.PropertyNamingPolicy = JsonNamingPolicy.CamelCase;
    options.SerializerOptions.PropertyNameCaseInsensitive = true;
});
var app = builder.Build();
// Operator-only command. Never starts Kestrel or reads credentials from arguments.
if (args is ["--school-restore767=true"])
{
    await app.Services.GetRequiredService<NativeSyncService>().RunComputerRestore767Async();
    return;
}
if (app.Configuration.GetValue("HostedInvitation489:Issue", false))
{
    await HostedSchoolInvitations489.IssueAsync(app.Services.GetRequiredService<Database>(), app.Configuration, CancellationToken.None);
    return;
}
if (app.Configuration["DisasterRecovery576:File"] is {Length:>0} recoveryFile576)
{
    try
    {
        var archive576=app.Configuration["DisasterRecovery576:ArchiveDirectory"]??throw new InvalidOperationException("حدد مجلد أرشيف الاستعادة الخاص.");
        await app.Services.GetRequiredService<NativeSyncService>().RunDisasterRecovery576Async(recoveryFile576,archive576,app.Configuration.GetValue("DisasterRecovery576:Apply",false),CancellationToken.None);
    }
    catch(Exception error)
    {
        // Never log request/backup bodies, passwords or key material.
        Console.Error.WriteLine(error is InvalidDataException or UnauthorizedAccessException or InvalidOperationException or ApiProblemException or OperationCanceledException
            ? error.Message : "تعذر استرداد المدرسة؛ لم يثبت اعتماد الاستعادة. راجع حالة الهدف قبل إعادة المحاولة.");
        Environment.ExitCode=1;
    }
    return;
}
app.UseResponseCompression();
app.Use(async(context,next)=>
{
    if(context.Request.Headers["X-School-Performance425"]=="1")
    {
        var performance=SyncPerformance425.Begin();
        context.Response.OnStarting(()=>{context.Response.Headers["Server-Timing"]=performance.Header();return Task.CompletedTask;});
    }
    await next(context);
});

app.Use(async (context, next) =>
{
    try { await next(); }
    catch (ApiProblemException ex)
    {
        context.Response.StatusCode = ex.Status;
        context.Response.ContentType = "application/json; charset=utf-8";
        await context.Response.WriteAsJsonAsync(new { ok = false, code = ex.Code, message = ex.Message, httpStatus = ex.Status });
    }
    catch (PostgresException ex) when (ex.SqlState == "P5080")
    {
        context.Response.StatusCode = 503;
        await context.Response.WriteAsJsonAsync(new { ok = false, code = "SERVER_RELOCATION_FENCED508", message = "الخادم مجمّد أو متقاعد أثناء النقل؛ أعد المحاولة دون حذف العمليات المحلية.", retryable = true, httpStatus = 503 });
    }
    catch (PostgresException ex)
    {
        app.Logger.LogError(ex, "PostgreSQL error {SqlState}", ex.SqlState);
        context.Response.StatusCode = 500;
        await context.Response.WriteAsJsonAsync(new { ok = false, code = "DATABASE_ERROR", message = "تعذر اعتماد العملية في قاعدة الخادم.", httpStatus = 500 });
    }
    catch (Exception ex)
    {
        app.Logger.LogError(ex, "Unhandled Sync V2 error");
        context.Response.StatusCode = 500;
        await context.Response.WriteAsJsonAsync(new { ok = false, code = "SERVER_ERROR", message = "حدث خطأ غير متوقع في خدمة Sync V2.", httpStatus = 500 });
    }
});

// Token-only experimental V2 mutations would bypass account/device guards.
// Production native mode exposes the compatible authenticated dispatcher instead.
app.Use(async (context,next) => {
    if (app.Configuration.GetValue("NativeApi:Enabled",false) && new[] { "/api/v2/sync/push","/api/v2/sync/pull","/api/v2/year-close" }.Contains(context.Request.Path.Value))
        throw new ApiProblemException(403,"USE_AUTHENTICATED_NATIVE_API","استخدم مسار المزامنة المعتمد مع حساب المستخدم.");
    await next();
});
// The existing Windows/Android bridge sends JSON as text/plain. Parse both
// supported media types without redirects or a different wire protocol.
app.MapPost("/api/sync", async (HttpRequest http, NativeSyncService sync, CancellationToken ct) => {
    var mediaType = (http.ContentType ?? "").Split(';')[0].Trim();
    if (mediaType is not ("application/json" or "text/plain"))
        throw new ApiProblemException(415,"JSON_CONTENT_REQUIRED","أرسل طلب JSON عبر application/json أو text/plain.");
    JsonObject request;
    try { request = await JsonNode.ParseAsync(http.Body,cancellationToken:ct) as JsonObject
        ?? throw new ApiProblemException(400,"INVALID_REQUEST","الطلب يجب أن يكون كائن JSON."); }
    catch (JsonException) { throw new ApiProblemException(400,"INVALID_REQUEST","تنسيق طلب JSON غير صالح."); }
    return Results.Ok(await sync.ExecuteAsync(request,ct));
});
// Imported school records preserve distinct JSON keys such as username and userName.
app.MapPost("/api/internal/native-import", async (HttpRequest http, NativeSyncService sync, CancellationToken ct) => {
    if (!http.HasJsonContentType())
        throw new ApiProblemException(415,"JSON_CONTENT_REQUIRED","أرسل ملف نقل الخادم بصيغة application/json.");
    JsonObject source;
    try { source = await JsonNode.ParseAsync(http.Body, nodeOptions:new JsonNodeOptions { PropertyNameCaseInsensitive = false }, cancellationToken:ct) as JsonObject
        ?? throw new ApiProblemException(400,"IMPORT_FORMAT_INVALID","ملف نقل الخادم يجب أن يكون كائن JSON."); }
    catch (JsonException) { throw new ApiProblemException(400,"IMPORT_FORMAT_INVALID","تنسيق ملف نقل الخادم غير صالح."); }
    return Results.Ok(await sync.ImportAsync(source,http,ct));
});

app.MapGet("/health", async (Database database, CancellationToken ct) =>
{
    await database.VerifySchemaAsync(ct);
    return Results.Ok(new HealthResponse(true, "READY", "2.0", "READY", DateTimeOffset.UtcNow));
});
app.MapPost("/api/v2/health", async (Database database, CancellationToken ct) =>
{
    await database.VerifySchemaAsync(ct);
    return Results.Ok(new { ok = true, status = "READY", apiVersion = "2.0", database = "READY", schemaVersion = 4, recordStorageVersion = 1,
        rowStorageEnabled = app.Configuration.GetValue("SyncV2:RowStorageEnabled", false), maxRecordPageSize = 200, maxRecordPageBytes = 4 * 1024 * 1024, serverTime = DateTimeOffset.UtcNow });
});
app.MapPost("/api/v2/activation/validate", async (ActivationRequest request, SyncService sync, CancellationToken ct) => Results.Ok(await sync.ActivateAsync(request, ct)));
app.MapPost("/api/v2/bootstrap/register", async (BootstrapRequest request, HttpRequest http, SyncService sync, CancellationToken ct) => Results.Ok(await sync.BootstrapAsync(request, http, ct)));
app.MapPost("/api/v2/sync/push", async (SyncPushRequest request, SyncService sync, CancellationToken ct) => Results.Ok(await sync.PushAsync(request, ct)));
app.MapPost("/api/v2/sync/pull", async (SyncPullRequest request, SyncService sync, CancellationToken ct) => Results.Ok(await sync.PullAsync(request, ct)));
app.MapPost("/api/v2/year-close", async (YearCloseRequest request, SyncService sync, CancellationToken ct) => Results.Ok(await sync.YearCloseAsync(request, ct)));
app.MapPost("/api/v2/account/login", async (AccountLoginRequest request, SyncService sync, CancellationToken ct) => Results.Ok(await sync.AdminLoginAsync(request, ct)));
app.MapPost("/api/v2/admin/storage/migrate", async (StorageMigrationRequest request, SyncService sync, CancellationToken ct) => Results.Ok(await sync.MigrateStorageAsync(request, ct)));
app.MapPost("/api/v2/admin/records/page", async (RecordPageRequest request, SyncService sync, CancellationToken ct) => Results.Ok(await sync.ReadRecordPageAsync(request, ct)));
app.MapPost("/api/v2/admin/storage/manifest", async (StorageManifestRequest request, SyncService sync, CancellationToken ct) => Results.Ok(await sync.ReadStorageManifestAsync(request, ct)));

SchoolDirectory449Routes.Map(app);

app.Run();
