using System.Text.Json.Nodes;
using Jint;

namespace SchoolManagement.SyncApi.Infrastructure;

internal sealed partial class NativeRules
{
    private static readonly Lazy<Prepared<Acornima.Ast.Script>> HistoricalCoreScope452 = new(() =>
        Engine.PrepareScript(File.ReadAllText(Path.Combine(AppContext.BaseDirectory,"BusinessRules","historical-import452-core.js"),System.Text.Encoding.UTF8),"historical-import452-core.js"));

    // Select names with the exact same trusted normalizer as client/server
    // replay. An approximate SQL/.NET transliteration could miss a duplicate
    // Arabic/Unicode name and incorrectly invent a new pupil. This engine sees
    // only the compact identity index; it cannot read CLR, credentials or SQL.
    internal static string[] HistoricalStudents452(JsonArray students,JsonArray requests,CancellationToken ct)
    {
        var identities=new JsonArray(students.OfType<JsonObject>().Select(row=>(JsonNode)new JsonObject {
            ["id"]=row["id"]?.DeepClone(),["name"]=row["name"]?.DeepClone(),["fullName"]=row["fullName"]?.DeepClone(),["deletedAt"]=row["deletedAt"]?.DeepClone()
        }).ToArray());
        var names=new JsonArray(requests.OfType<JsonObject>().SelectMany(request=>(request["sheets"] as JsonArray??[]).OfType<JsonObject>())
            .SelectMany(sheet=>(sheet["students"] as JsonArray??[]).OfType<JsonObject>()).Select(student=>student["name"]?.DeepClone()).ToArray());
        var input=new JsonObject{["students"]=identities,["names"]=names};
        try
        {
            var engine=new Engine(options=>options.LimitMemory(32L*1024*1024).TimeoutInterval(TimeSpan.FromSeconds(3)).MaxStatements(2_000_000).LimitRecursion(32).CancellationToken(ct));
            engine.Execute("globalThis.window=globalThis;");engine.Execute(HistoricalCoreScope452.Value);
            engine.SetValue("__historicalNames452",input.ToJsonString(new System.Text.Json.JsonSerializerOptions{Encoder=System.Text.Encodings.Web.JavaScriptEncoder.UnsafeRelaxedJsonEscaping}));
            var result=engine.Evaluate("(()=>{const x=JSON.parse(__historicalNames452),normalize=SchoolHistoricalImport452Core.normalizeName,names=new Set(x.names.map(normalize));return JSON.stringify(x.students.filter(s=>!s.deletedAt&&names.has(normalize(s.fullName||s.name))).map(s=>String(s.id)));})()").AsString();
            return JsonNode.Parse(result)!.AsArray().Select(value=>value!.ToString()).Distinct(StringComparer.Ordinal).ToArray();
        }
        catch(Jint.Runtime.MemoryLimitExceededException)
        {throw new ApiProblemException(413,"HISTORICAL_IDENTITY_SCOPE_TOO_LARGE","فهرس أسماء الطلاب يتجاوز نطاق المطابقة الآمن؛ لم تُعتمد بيانات ناقصة.");}
        catch(Jint.Runtime.StatementsCountOverflowException)
        {throw new ApiProblemException(413,"HISTORICAL_IDENTITY_SCOPE_TOO_LARGE","مطابقة أسماء الطلاب تجاوزت حد العمل الآمن؛ لم يُنشأ طالب بديل.");}
        catch(TimeoutException)
        {throw new ApiProblemException(503,"RULE_TIME_BUDGET_EXCEEDED","انتهت مهلة مطابقة أسماء الطلاب؛ العملية محفوظة لإعادة المحاولة.");}
    }
}
