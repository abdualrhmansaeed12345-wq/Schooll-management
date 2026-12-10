using System.Security.Cryptography;
using System.Text.Json;
using SchoolManagement.Mobile;
using SchoolManagement.SyncApi.Services;
using SchoolManagement.SyncApi.Infrastructure;
using Npgsql;
var builder = WebApplication.CreateBuilder(args);
using var issuer = RSA.Create();
issuer.ImportFromPem(File.ReadAllText(Environment.GetEnvironmentVariable("QA503_ISSUER_PUBLIC_FILE")!));
builder.Services.AddSingleton<SchoolDirectory449Store>();
builder.Services.AddSingleton(provider => new SchoolDirectory449Service(provider.GetRequiredService<SchoolDirectory449Store>(),builder.Configuration) {
 ExistingHostVerifier503 = (proof,school) => {
  var payload=proof.Split('.')[1].Replace('-','+').Replace('_','/');
  using var d=JsonDocument.Parse(Convert.FromBase64String(payload+new string('=',(4-payload.Length%4)%4)));
  var issued=d.RootElement.GetProperty("issuedAtUnix").GetInt64();
  if(issued>DateTimeOffset.UtcNow.ToUnixTimeSeconds()+300)throw new InvalidDataException();
  return SchoolHostRoute492.VerifyWithKeyForTests(proof,school,issuer,DateTimeOffset.FromUnixTimeSeconds(issued));
 }
});
var app=builder.Build();
app.Use(async(context,next)=>{try{await next();}catch(Exception e){var p=e as ApiProblemException ?? (e is PostgresException pg && pg.SqlState is "42P01" or "3F000" ? SchoolDirectory449Signer.NotConfigured():SchoolDirectory449Service.Unavailable());context.Response.StatusCode=p.Status;await context.Response.WriteAsJsonAsync(new {ok=false,code=p.Code,message=p.Message,httpStatus=p.Status});}});
SchoolDirectory449Routes.Map(app);
app.MapGet("/health",async(SchoolDirectory449Service service,CancellationToken ct)=>Results.Ok(await service.HealthAsync(ct)));
app.Run();
