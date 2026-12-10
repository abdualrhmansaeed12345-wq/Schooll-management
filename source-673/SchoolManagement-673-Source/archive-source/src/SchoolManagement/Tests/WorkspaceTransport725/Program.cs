using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using SchoolManagement.Mobile;

var area = Path.Combine(Path.GetTempPath(), "school-transport725-" + Guid.NewGuid().ToString("N"));
Directory.CreateDirectory(area);
var path = Path.Combine(area, "school.db3");
var checks = new List<string>();
void Check(bool value, string label) { if (!value) throw new Exception(label); checks.Add(label); }
void Reject(Action run, string label)
{
    try { run(); } catch (Exception error) when (error is InvalidDataException or IOException or DecoderFallbackException)
    { checks.Add(label); return; }
    throw new Exception("Expected rejection: " + label);
}
var session = new UiLazyBlobSession723();
try
{
    LazyWorkspaceFixture723.Create(path, 512, 1024);
    var read = SchoolSqliteWorkspaceStore.TryReadForUi447(path, 8L * 1024 * 1024, true, projectArrays725: true)!;
    var generation = Guid.NewGuid().ToString("N");
    session.Prepare(generation, path, read);
    var page = read.LazyArrays725!.Keys.First();
    var blob = read.LazyBlobs723!.Keys.First();
    var emptyStage = new NativeWorkspaceResource725.Stage(null, null, null, null);
    NativeWorkspaceResource725.Response Get(string route, string extra = "", string method = "GET", Stream? body = null,
        string? origin = "https://school.local", string? activeGeneration = null, NativeWorkspaceResource725.Stage? stage = null) =>
        NativeWorkspaceResource725.Read(new Uri("https://school.local/" + route + "?generation=" + (activeGeneration ?? generation) + extra),
            method, origin, body, session, stage ?? emptyStage);
    string Text(NativeWorkspaceResource725.Response response) { Check(response.Status == 200, "successful local response"); return Encoding.UTF8.GetString(response.Body); }

    Check(Text(Get("__school_page725", "&sha=" + page)) == session.ReadPage725(generation, page), "desktop record response preserves verified page bytes");
    Check(Text(Get("__school_blob723", "&sha=" + blob)) == session.Read(generation, blob), "desktop media response preserves verified body bytes");
    using (var proof = JsonDocument.Parse(Get("__school_blob_signatures723", "&after=0&count=2").Body))
        Check(proof.RootElement.GetProperty("items").GetArrayLength() == 2, "desktop proof batches use actual verified session summaries");
    using (var compact = new MemoryStream(read.JsonBytes, writable: false))
        Check(Text(Get("__school_hash723", method: "POST", body: compact)) == session.Hash(generation, Encoding.UTF8.GetString(read.JsonBytes)),
            "desktop compact native hash equals the session streaming hash");
    Reject(() => Get("__school_page725", "&sha=" + page, activeGeneration: Guid.NewGuid().ToString("N")), "stale generation cannot read a record page");
    Reject(() => Get("__school_page725", "&sha=" + new string('0', 64)), "unlisted page digest cannot read storage");
    Reject(() => Get("__school_blob723", "&sha=" + blob, origin: "https://external.invalid"), "cross-origin resource request is denied");
    Reject(() => Get("__school_blob723", "&sha=" + blob + "&sha=" + blob), "duplicate capability parameters are rejected");
    Reject(() => Get("__school_blob723", "&sha=" + blob + "&path=school.db3"), "unexpected file-path parameters are rejected");
    Reject(() => Get("__school_hash723"), "native hash route requires POST");
    Reject(() => Get("__school_page725", "&sha=" + page, "POST"), "record route rejects writes");
    Reject(() => Get("__school_blob_signatures723", "&count=513"), "proof batch remains bounded");
    Reject(() => Get("__school_blob_signatures723", "&after=-1"), "negative proof position is rejected");
    Reject(() => Get("__school_hash723", method: "POST"), "native hash rejects a missing body");
    var beginCanonical = JsonSerializer.Serialize(new { action = "begin", characters = 24 });
    using (var pending = JsonDocument.Parse(Get("__school_canonical725", "&request=" + Uri.EscapeDataString(beginCanonical)).Body))
    {
        var upload = pending.RootElement.GetProperty("upload").GetString();
        var cancelCanonical = JsonSerializer.Serialize(new { action = "cancel", upload });
        using var cancelled = JsonDocument.Parse(Get("__school_canonical725", "&request=" + Uri.EscapeDataString(cancelCanonical)).Body);
        Check(cancelled.RootElement.GetProperty("version").GetInt32() == 1,
            "canonical upload commands use the same bounded native session route");
    }
    Reject(() => Get("__school_canonical725", "&request=" + Uri.EscapeDataString(beginCanonical), "POST"),
        "canonical transport accepts only the local GET contract");
    Reject(() => Get("__school_canonical725", "&request=" + Uri.EscapeDataString(beginCanonical), origin: "https://external.invalid"),
        "canonical command cannot cross an origin boundary");
    Reject(() => Get("__school_canonical725", "&request=" + Uri.EscapeDataString(beginCanonical), activeGeneration: new string('0', 32)),
        "canonical upload rejects a stale document generation");
    Reject(() => Get("__school_canonical725", "&request=" + new string('x', 65537)),
        "canonical request body stays below64KiB");
    Reject(() => Get("__school_canonical725", "&request=%7B%7D&request=%7B%7D"),
        "duplicate canonical commands cannot change interpretation");
    using (var oversized = new RepeatingStream(NativeWorkspaceResource725.MaximumHashBytes + 1L))
        Reject(() => Get("__school_hash723", method: "POST", body: oversized), "unseekable oversized compact input is rejected before unbounded buffering");
    using (var invalid = new MemoryStream(new byte[] { 0xc3, 0x28 }))
        Reject(() => Get("__school_hash723", method: "POST", body: invalid), "malformed UTF8 compact input is rejected");
    foreach (var address in new[] { "http://school.local", "https://school.local:444", "https://other.invalid", "https://user@school.local" })
        Reject(() => NativeWorkspaceResource725.Read(new Uri(address + "/__school_page725?generation=" + generation + "&sha=" + page),
            "GET", null, null, session, emptyStage), "nonlocal endpoint is denied: " + address);

    var token = Convert.ToHexString(RandomNumberGenerator.GetBytes(32)).ToLowerInvariant();
    var calls = 0;
    byte[] Snapshot(string supplied, string gen)
    { if (supplied != token || gen != generation) throw new InvalidDataException("Stale stage"); calls++; return read.JsonBytes; }
    var stage = new NativeWorkspaceResource725.Stage(Snapshot, null, null, null);
    Check(Get("__school_bootstrap724", "&token=" + token, stage: stage).Body.SequenceEqual(read.JsonBytes) && calls == 1,
        "staged snapshot keeps its separate capability callback");
    Reject(() => Get("__school_bootstrap724", "&token=" + new string('0', 64), stage: stage), "wrong staged capability is not replaced by current workspace access");
    Reject(() => Get("__school_bootstrap_page725", "&token=" + token + "&sha=" + page), "unavailable staged reader does not fall back to current-school pages");
    var stagedCommand = JsonSerializer.Serialize(new { action = "begin", characters = 24 });
    var stagedCanonical = new NativeWorkspaceResource725.Stage(null, null, null, null,
        (supplied, gen, command) =>
        {
            if (supplied != token || gen != generation || command != stagedCommand) throw new InvalidDataException("Wrong staged canonical request");
            return "{\"version\":1,\"supported\":false}";
        });
    using (var canonical = JsonDocument.Parse(Get("__school_bootstrap_canonical725",
        "&token=" + token + "&request=" + Uri.EscapeDataString(stagedCommand), stage: stagedCanonical).Body))
        Check(canonical.RootElement.GetProperty("supported").GetBoolean() == false,
            "staged canonical transport uses only its isolated stage callback");
    Reject(() => Get("__school_bootstrap_canonical725", "&token=" + token + "&request=" + Uri.EscapeDataString(stagedCommand)),
        "unavailable staged canonical reader never falls back to an active school");

    string? androidCors = null;
    NativeWorkspaceResource725.Response Android(string route, string command, string extra = "", string method = "GET",
        string? origin = "null", bool appOwnedHtml = true, string? activeGeneration = null, NativeWorkspaceResource725.Stage? reader = null,
        string address = "https://school.local") =>
        NativeWorkspaceResource725.ReadAndroidCanonical(new Uri(address + "/" + route + "?generation=" + (activeGeneration ?? generation) +
            "&request=" + Uri.EscapeDataString(command) + extra), method, origin, appOwnedHtml, session, reader ?? emptyStage, out androidCors);
    using var projected = JsonDocument.Parse(read.JsonBytes);
    var descriptor = projected.RootElement.GetProperty("studentAttachments292");
    var openOpaque = JsonSerializer.Serialize(new { action = "open", descriptor });
    using (var opened = JsonDocument.Parse(Android("__school_canonical725", openOpaque).Body))
    {
        Check(androidCors == "null" && opened.RootElement.GetProperty("supported").GetBoolean() && opened.RootElement.GetProperty("count").GetInt32() == 512,
            "opaque Android worker gets matching noncredential CORS and an actual verified canonical view");
        var view = opened.RootElement.GetProperty("token").GetString();
        using var rows = JsonDocument.Parse(Android("__school_canonical725", JsonSerializer.Serialize(new { action = "read", token = view, after = 0, count = 3 })).Body);
        Check(rows.RootElement.GetProperty("rows").EnumerateArray().Select(row => row.GetProperty("id").GetString()).SequenceEqual(new[] { "ATT-0", "ATT-1", "ATT-10" }),
            "opaque active canonical route returns original SQLite rows in the production order");
        Android("__school_canonical725", JsonSerializer.Serialize(new { action = "close", token = view }));
    }
    foreach (var origin in new string?[] { null, "", "https://school.local" })
    {
        using var begun = JsonDocument.Parse(Android("__school_canonical725", beginCanonical, origin: origin).Body);
        Check(androidCors == "https://school.local", "existing Android origin or absent-origin transport retains its exact local CORS value");
        Android("__school_canonical725", JsonSerializer.Serialize(new { action = "cancel", upload = begun.RootElement.GetProperty("upload").GetString() }), origin: origin);
    }
    foreach (var origin in new[] { "https://external.invalid", "https://school.local.evil", "https://school.local/", "file://", "NULL", "null " })
    {
        Reject(() => Android("__school_canonical725", beginCanonical, origin: origin), "Android canonical adapter rejects external or ambiguous origin: " + origin);
        Check(androidCors == "", "an unapproved origin receives no reflected CORS allowance");
    }
    Reject(() => Android("__school_canonical725", beginCanonical, appOwnedHtml: false), "opaque origin alone never authorizes a non-app HTML context");
    Check(androidCors == "", "unowned HTML context receives no CORS allowance");
    foreach (var route in new[] { "__school_page725", "__school_blob723", "__school_hash723", "__school_bootstrap724", "index.html" })
        Reject(() => Android(route, beginCanonical), "Android opaque adapter cannot broaden a noncanonical route: " + route);
    foreach (var address in new[] { "http://school.local", "https://school.local:444", "https://other.invalid", "https://user@school.local" })
        Reject(() => Android("__school_canonical725", beginCanonical, address: address), "Android opaque transport retains the exact HTTPS endpoint guard: " + address);
    foreach (var method in new[] { "POST", "HEAD", "OPTIONS" })
        Reject(() => Android("__school_canonical725", beginCanonical, method: method), "Android opaque transport never broadens the GET method contract: " + method);
    Reject(() => Android("__school_canonical725", beginCanonical, activeGeneration: Guid.NewGuid().ToString("N")), "opaque Android origin cannot revive a stale native generation");
    Check(androidCors == "null", "legitimate opaque transport can read a rejected capability status without receiving data");
    Reject(() => Android("__school_canonical725", beginCanonical, activeGeneration: "not-a-generation"), "opaque Android origin does not bypass generation syntax");
    Reject(() => Android("__school_canonical725", beginCanonical, extra: "&request=%7B%7D"), "opaque Android origin does not permit duplicate commands");
    Reject(() => Android("__school_canonical725", beginCanonical, extra: "&generation=" + generation), "opaque Android origin does not permit duplicate generations");
    Reject(() => Android("__school_canonical725", beginCanonical, extra: "&path=school.db3"), "opaque Android origin cannot name a file path");
    Reject(() => Android("__school_canonical725", beginCanonical, extra: "#fragment"), "opaque Android origin does not permit URL fragments");
    Reject(() => Android("__school_canonical725", new string('x', 65537)), "opaque canonical request retains the64KiB transport limit");
    var forgedDescriptor = JsonNode.Parse(descriptor.GetRawText())!.AsObject();forgedDescriptor["parts"]![0] = new string('0', 64);
    Reject(() => Android("__school_canonical725", JsonSerializer.Serialize(new { action = "open", descriptor = forgedDescriptor })),
        "opaque canonical transport rejects an unlisted source page capability");
    Reject(() => Android("__school_canonical725", JsonSerializer.Serialize(new { action = "read", token = new string('0', 64), after = 0, count = 1 })),
        "opaque canonical transport rejects a forged view capability");
    Reject(() => Get("__school_canonical725", "&request=" + Uri.EscapeDataString(beginCanonical), origin: "null"),
        "desktop canonical policy still rejects the literal opaque origin");
    Reject(() => Get("__school_page725", "&sha=" + page, origin: "null"), "desktop page policy is unchanged for opaque origins");

    var stageSession = new UiLazyBlobSession723();var stageGeneration = Guid.NewGuid().ToString("N");var stageCalls = 0;
    try
    {
        stageSession.Prepare(stageGeneration, path, read);
        var actualStage = new NativeWorkspaceResource725.Stage(null, null, null, null, (supplied, gen, command) =>
        {
            if (supplied != token || gen != stageGeneration) throw new InvalidDataException("Wrong staged capability");
            stageCalls++;return stageSession.Canonical725(gen, command);
        });
        using var opened = JsonDocument.Parse(Android("__school_bootstrap_canonical725", openOpaque, "&token=" + token,
            activeGeneration: stageGeneration, reader: actualStage).Body);
        var view = opened.RootElement.GetProperty("token").GetString();
        Check(androidCors == "null" && opened.RootElement.GetProperty("count").GetInt32() == 512 && stageCalls == 1,
            "opaque bootstrap route retains its independent stage token and actual native session");
        using var rows = JsonDocument.Parse(Android("__school_bootstrap_canonical725", JsonSerializer.Serialize(new { action = "read", token = view, after = 0, count = 1 }),
            "&token=" + token, activeGeneration: stageGeneration, reader: actualStage).Body);
        Check(rows.RootElement.GetProperty("rows")[0].GetProperty("id").GetString() == "ATT-0" && stageCalls == 2,
            "opaque bootstrap request reads the isolated stage through the unchanged canonical guard");
        Android("__school_bootstrap_canonical725", JsonSerializer.Serialize(new { action = "close", token = view }), "&token=" + token,
            activeGeneration: stageGeneration, reader: actualStage);
        Reject(() => Android("__school_bootstrap_canonical725", openOpaque, activeGeneration: stageGeneration, reader: actualStage), "opaque bootstrap still requires its stage capability");
        Reject(() => Android("__school_bootstrap_canonical725", openOpaque, "&token=" + new string('0', 64), activeGeneration: stageGeneration, reader: actualStage),
            "opaque bootstrap rejects a forged stage token without falling back to the active school");
        Reject(() => Android("__school_bootstrap_canonical725", openOpaque, "&token=" + token, reader: actualStage), "opaque bootstrap cannot substitute the active document generation");
        Reject(() => Android("__school_bootstrap_canonical725", openOpaque, "&token=" + token + "&token=" + token, activeGeneration: stageGeneration, reader: actualStage),
            "opaque bootstrap rejects duplicate stage tokens");
        Reject(() => Android("__school_bootstrap_canonical725", openOpaque, "&token=" + token, activeGeneration: stageGeneration), "opaque bootstrap never falls back when the stage callback is unavailable");
        stageSession.Clear();
        Reject(() => Android("__school_bootstrap_canonical725", openOpaque, "&token=" + token, activeGeneration: stageGeneration, reader: actualStage), "a revoked stage stays inaccessible through the opaque transport");
    }
    finally { stageSession.Clear(); }
    await NativeHashQueue730Tests.Run(Check,session,generation,path,read);
    session.Clear();
    Reject(() => Get("__school_page725", "&sha=" + page), "revoking the document invalidates desktop reads");
    Reject(() => Android("__school_canonical725", openOpaque), "revoking the document also invalidates opaque Android canonical reads");
    Console.WriteLine(JsonSerializer.Serialize(new { passed = true, checks = checks.Count, actualSqlite = true, actualWebView2 = false, labels = checks }));
}
finally
{
    session.Clear();
    Microsoft.Data.Sqlite.SqliteConnection.ClearAllPools();
    Directory.Delete(area, recursive: true);
}

sealed class RepeatingStream(long size) : Stream
{
    private long position;
    public override bool CanRead => true;
    public override bool CanSeek => false;
    public override bool CanWrite => false;
    public override long Length => throw new NotSupportedException();
    public override long Position { get => position; set => throw new NotSupportedException(); }
    public override int Read(byte[] buffer, int offset, int count)
    { var n = (int)Math.Min(count, size - position); Array.Fill(buffer, (byte)' ', offset, n); position += n; return n; }
    public override void Flush() { }
    public override long Seek(long offset, SeekOrigin origin) => throw new NotSupportedException();
    public override void SetLength(long value) => throw new NotSupportedException();
    public override void Write(byte[] buffer, int offset, int count) => throw new NotSupportedException();
}
