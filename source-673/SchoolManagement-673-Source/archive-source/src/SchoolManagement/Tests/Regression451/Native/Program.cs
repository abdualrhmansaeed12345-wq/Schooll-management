using System.Diagnostics;
using System.Reflection;
using System.Text.Json;
using System.Text.Json.Nodes;

if (args.Length < 1) throw new Exception("Usage: Backend451 <synthetic-backend451.json> [report.json]");
var fixtures = JsonNode.Parse(File.ReadAllBytes(args[0]))!.AsObject();
if (fixtures["format"]?.ToString() != "synthetic-backend451") throw new Exception("Synthetic fixtures required");
var assembly = Assembly.Load("SchoolManagement.SyncApi");
var service = assembly.GetType("SchoolManagement.SyncApi.Services.NativeSyncService", true)!;
var rulesType = assembly.GetType("SchoolManagement.SyncApi.Infrastructure.NativeRules", true)!;
var rules = Activator.CreateInstance(rulesType, true)!;
var validate = rulesType.GetMethod("RunAsync", BindingFlags.Instance | BindingFlags.NonPublic)!;
var selector = service.GetMethod("OrdinaryReceipt445", BindingFlags.Static | BindingFlags.NonPublic)!;
var financial = service.GetMethod("ValidateFinancial", BindingFlags.Static | BindingFlags.NonPublic)!;
var checks = new JsonArray(); var failures = 0;
void Check(string name, bool ok, string? details = null)
{
    checks.Add(new JsonObject { ["name"] = name, ["ok"] = ok, ["details"] = details });
    Console.WriteLine((ok ? "PASS " : "FAIL ") + name); if (!ok) failures++;
}
bool Eligible(JsonObject input) => (bool)selector.Invoke(null, new object?[] { input["changes"], null, null, null, null, null })!;
void Financial(JsonObject input) => financial.Invoke(null, new object[] { input["before"]!, input["after"]!, input["changes"]!, false, false });
async Task<JsonObject> Validate(JsonObject input) => await (Task<JsonObject>)validate.Invoke(rules, new object[] { "validate", input, CancellationToken.None })!;
foreach (var (name, value) in fixtures["cases"]!.AsObject())
{
    var input = value!.DeepClone().AsObject(); var clock = Stopwatch.StartNew();
    try { Financial(input); var result = await Validate(input); Check("compiled domain + complete Jint " + name, result["canonicalChanges350"] is JsonArray, clock.Elapsed.TotalMilliseconds + "ms"); }
    catch (Exception error) { Check("compiled domain + complete Jint " + name, false, (error.InnerException ?? error).Message); }
}
var receipt = fixtures["receipt"]!["input"]!.AsObject(); var explicitTime = fixtures["receipt"]!["explicit"]!.AsObject();
Check("actual manual invoice classification enters bounded receipt scope", Eligible(receipt));
Check("actual bulk payment keeps independent receipt groups with blank classification",fixtures["bulk"]!["groups"]!.AsArray().Count==2&&fixtures["bulk"]!["groups"]!.AsArray().OfType<JsonObject>().All(Eligible)&&fixtures["bulk"]!["receiptKinds"]!.AsArray().All(v=>v?.ToString()==""));
Check("explicit invoice timestamp compatibility enters bounded receipt scope", Eligible(explicitTime));
Check("current wire intentionally omits volatile invoice timestamp", receipt["changes"]!.AsArray().OfType<JsonObject>().All(c => c["path"]!.AsArray().LastOrDefault()?.ToString() != "updatedAt"));
Check("fixture contains genuinely different old/new timestamp", explicitTime["changes"]!.AsArray().OfType<JsonObject>().Any(c => c["path"]!.AsArray().LastOrDefault()?.ToString() == "updatedAt" && c["before"]?.ToString() != c["after"]?.ToString()));
foreach (var input in new[] { receipt, explicitTime })
{
    try { Financial(input); await Validate(input.DeepClone().AsObject()); Check("full original financial guards accept " + (ReferenceEquals(input, receipt) ? "manual UI receipt" : "explicit timestamp receipt"), true); }
    catch (Exception error) { Check("full original financial receipt guards", false, (error.InnerException ?? error).Message); }
}
JsonObject Insert(JsonObject input, string table) => input["changes"]!.AsArray().OfType<JsonObject>().Single(c => c["path"] is JsonArray { Count: 2 } p && p[0]?.ToString() == table)["after"]!.AsObject();
void Negative(string name, Action<JsonObject> mutate)
{
    var sample = receipt.DeepClone().AsObject(); mutate(sample); var original = sample.ToJsonString();
    Check(name, !Eligible(sample) && sample.ToJsonString() == original);
}
Negative("unknown receipt classification remains full scope", x => { Insert(x,"financialVouchers")["receiptKind"]="other"; Insert(x,"payments")["receiptKind"]="other"; });
Negative("staff repayment never enters student invoice scope", x => Insert(x,"financialVouchers")["receiptKind"]="staffRepayment");
Negative("voucher/mirror classifications must match", x => Insert(x,"payments")["receiptKind"]="");
Negative("allocation receipt still retains complete dependency scope", x => Insert(x,"financialVouchers")["allocations"]=new JsonArray());
Negative("purchase target cannot use ordinary receipt scope", x => Insert(x,"financialVouchers")["purchaseId"]="OTHER");
Negative("foreign source cannot use ordinary receipt scope", x => Insert(x,"financialVouchers")["journalSourceId"]="OTHER");
Negative("financial origin alterations cannot use receipt scope", x => x["changes"]!.AsArray().Add(new JsonObject { ["path"]=new JsonArray("invoices",new JsonObject{["id"]="I1"},"total"),["beforeExists"]=true,["before"]=10,["afterExists"]=true,["after"]=100 }));
foreach (var badTime in new[] { "bad-time", "2026-10-20T00:00:00.000Z" })
{
    var sample = explicitTime.DeepClone().AsObject(); sample["changes"]!.AsArray().OfType<JsonObject>().Single(c=>c["path"]!.AsArray().LastOrDefault()?.ToString()=="updatedAt")["after"]=badTime;
    Check("timestamp must be valid and match voucher " + badTime, !Eligible(sample));
}
foreach (var type in new[] { "unbalanced", "closed-year" })
{
    var input = receipt.DeepClone().AsObject();
    if (type == "unbalanced") input["after"]!["v12"]!["journalLines"]!.AsArray().OfType<JsonObject>().First(r=>r["journalId"]?.ToString()=="JF-payment-P-R451")["debit"]=5;
    else { input["before"]!["years"]![0]!["closed"]=true; input["after"]!["years"]![0]!["closed"]=true; }
    try { Financial(input); Check("compiled financial rejection " + type, false); }
    catch (TargetInvocationException error) { var code=error.InnerException?.GetType().GetProperty("Code",BindingFlags.Public|BindingFlags.NonPublic|BindingFlags.Instance)?.GetValue(error.InnerException)?.ToString(); Check("compiled financial rejection " + type, code==(type=="unbalanced"?"JOURNAL_UNBALANCED":"FINANCIAL_YEAR_CLOSED"), code); }
}
var report = new JsonObject { ["ok"]=failures==0,["passed"]=checks.Count-failures,["failed"]=failures,["compiledNativeRules"]=true,["syntheticOnly"]=true,["productionTouched"]=false,["checks"]=checks };
if (args.Length>1) { Directory.CreateDirectory(Path.GetDirectoryName(Path.GetFullPath(args[1]))!); File.WriteAllText(args[1],report.ToJsonString(new JsonSerializerOptions { WriteIndented=true })); }
Console.WriteLine(report.ToJsonString()); Environment.ExitCode=failures==0?0:1;
