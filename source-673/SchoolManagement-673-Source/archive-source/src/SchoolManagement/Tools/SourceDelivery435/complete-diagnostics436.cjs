'use strict';
const fs=require('node:fs');
const file='HybridHttpTransport435.cs';let s=fs.readFileSync(file,'utf8');const at='    internal static Task VerifyLocalAsync(HybridProfile435 p, CancellationToken ct)';
if(!s.includes(at))throw Error('Transport changed');
s=s.replace(at,`    // Credential-free registration check, only over the already pinned authority.
    internal static async Task<string> CheckSchoolAsync(HybridProfile435 p, CancellationToken ct)
    {
        var json = JsonSerializer.Serialize(new { action = "account_route", schoolId = p.SchoolId });
        using var content = new StringContent(json, System.Text.Encoding.UTF8, "application/json");
        using var response = await SendAsync(p, content, ct).ConfigureAwait(false);
        await using var source = await response.Content.ReadAsStreamAsync(ct).ConfigureAwait(false);
        using var memory = new MemoryStream(); var buffer = new byte[2048];
        for (;;) { var n = await source.ReadAsync(buffer, ct).ConfigureAwait(false); if (n == 0) break; if (memory.Length + n > 16384) throw new InvalidDataException("رد فحص المدرسة أكبر من الحد الآمن."); memory.Write(buffer, 0, n); }
        using var document = JsonDocument.Parse(memory.ToArray()); var value = document.RootElement;
        var code = value.TryGetProperty("code", out var errorCode) ? errorCode.GetString() : "";
        if (code == "SCHOOL_NOT_REGISTERED") throw new HybridConnectionProblem436("SCHOOL_NOT_REGISTERED", "وصلنا إلى خدمة الكمبيوتر، لكن مساحة المدرسة لم تُسجل فيها. أكمل إنشاء المساحة من جهاز المدير؛ لا تنشئ مدرسة ثانية.");
        if (!response.IsSuccessStatusCode || !value.TryGetProperty("ok", out var ok) || ok.ValueKind != JsonValueKind.True ||
            !value.TryGetProperty("schoolId", out var school) || school.GetString() != p.SchoolId)
            throw new HybridConnectionProblem436("HYBRID_SCHOOL_CHECK_FAILED", "الخادم متاح، لكنه لم يؤكد تسجيل المدرسة المطلوبة. راجع رمز المدرسة وإعداد خادمها؛ لم تُرسل كلمة مرور.");
        return LastRoute;
    }
`+at);fs.writeFileSync(file,s);
const page='MainPage.Hybrid435.cs';s=fs.readFileSync(page,'utf8');const old='var checkedRoute = await HybridHttpTransport435.VerifyAsync(profile, deadline.Token);';if(!s.includes(old))throw Error('Check source changed');fs.writeFileSync(page,s.replace(old,'var checkedRoute = await HybridHttpTransport435.CheckSchoolAsync(profile, deadline.Token);'));
const project='Tests/LocalLogin435/Native/LocalLogin435.Native.csproj';s=fs.readFileSync(project,'utf8');const backup='artifacts/Maintenance435/TeacherSync4353/Before/'+project;fs.mkdirSync(require('node:path').dirname(backup),{recursive:true});if(!fs.existsSync(backup))fs.copyFileSync(project,backup);fs.writeFileSync(project,s.replace('    <Compile Include="../../../HybridHttpTransport435.cs"','    <Compile Include="../../../HybridConnectionProblem436.cs" Link="HybridConnectionProblem436.cs" />\n    <Compile Include="../../../HybridHttpTransport435.cs"'));
console.log('Connection check verifies registration without account credentials.');
