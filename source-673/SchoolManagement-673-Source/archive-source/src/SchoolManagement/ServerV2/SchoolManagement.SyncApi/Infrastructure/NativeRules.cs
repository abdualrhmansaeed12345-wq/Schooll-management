using System.Text.Json.Nodes;
using Jint;
using Jint.Constraints;

namespace SchoolManagement.SyncApi.Infrastructure;

// Only trusted, versioned repository source is executed. CLR access is never enabled.
// A fresh engine per call prevents data leaking from one school to another.
internal sealed partial class NativeRules
{
    private readonly Prepared<Acornima.Ast.Script>[] _sources = new[] {
        "grade-approval-notice416-core", "branches250-guard415", "academic-core", "exam-grid-core", "academic-structure292-core", "attendance-core", "grade-policy-core", "role-permissions292-core",
        "erp-core", "financial-year326-core", "finance-core", "transport-management292-core", "v60-core", "notification-year312-core",
        "portal-core", "grade-workflow-core", "operation-delta250", "student-attachments292-core", "accounting-v56-core", "ledger250-core", "financial-management292-core", "native-api445-financial-management",
        "fee-settings292-core", "fee-policy250-core", "installments250-core", "payroll-v57-core", "staff-attendance-v56-core", "staff-day-actions", "operations-safety-core", "request-decision406-core", "native-api406-staff",
        "inventory-management292-core", "school-uniform555-core", "academic-year-scope326", "close-readiness268", "year-closing292-core",
        "certificate-core", "release257-gender", "online-registration-core", "year-registration292", "native-api337-registration", "data-requests", "teacher-publishing-core", "teacher-homework-scores", "curriculum-books-core389", "student-import-geography528-core", "geography-catalog534", "geography534-core", "native-api362-portal", "native-api337-administration451", "native-api361-payments", "native-api337-transport", "native-api337-inventory463", "audit-log527-core", "book-pricing527-core", "recurring-expenses534-core", "native-api534-recurring", "native-api538-exams", "native-api337-infrastructure", "native-api337-financial", "native-api337-books", "native-api337-metadata", "student-consistency", "native-api337-years", "native-api337-year-create", "native-api337-gender", "historical-results-v72", "guardian-provision292", "historical-import452-core", "native-api337-historical452", "native-api337-attachments454", "native-api337-rules", "native-api337-office"
    }.Select(name => Engine.PrepareScript(File.ReadAllText(Path.Combine(AppContext.BaseDirectory, "BusinessRules", name + ".js"), System.Text.Encoding.UTF8), name+".js")).ToArray();
    // The trusted syntax is reusable; every call still executes it in a fresh
    // bounded engine. No account data, JS globals, policies or ACKs are shared.
    // Each trusted validation step keeps the 320 MiB allocation / 12 second
    // limits. A host-owned deadline also bounds the complete staged operation;
    // no transport receipt or SQL effect is committed between steps.
    // Large historic multipart inputs retain their originals; validation emits
    // only canonical corrections rather than serializing a second full image.
    private readonly SemaphoreSlim _workers = new(1);

    internal async Task<JsonObject> RunAsync(string method, JsonObject input, CancellationToken ct)
    {
        if (method is not ("yearDefinitionPrelude453" or "gradeNotices427" or "project" or "portal" or "officePlan403" or "officeProject403" or "officeValidate403" or "registrarAdmission718" or "notificationAccess404" or "notificationProject404" or "validate" or "yearEvidence389" or "yearCloseEvidence391" or "yearReplay394" or "yearVerify394" or "yearAliases431" or "yearCompare431" or "yearAudit431" or "yearCloseReplay431" or "yearCloseCompare431" or "yearCloseAliases432" or "yearCloseValues432" or "canonicalDiff432")) throw new ArgumentOutOfRangeException(nameof(method));
        if (method == "validate")
        {
            if (input["yearCreationAfter389"] is JsonObject || input["yearLifecycleAfter391"] is JsonObject) StudentAttachmentFileValidation454.RejectCompactRoute(input);
            StudentAttachmentFileValidation454.Validate(input);
        }
        if (method == "validate" && input["yearCreationAfter389"] is JsonObject)
        {
            // Keep replay and exact comparison in independent bounded engines.
            // No database effect or approval exists until both stages succeed;
            // the plan is produced here, never accepted from a wire request.
            // Replay derives every canonical effect from the full before image
            // and actual manifest. It reads changes only to recognize the year
            // graph. Original preconditions already ran on the full SQL image;
            // independent audit validation below retains its original changes.
            var replayInput432=input.DeepClone().AsObject();
            replayInput432["changes"]=new JsonArray(input["changes"]!.AsArray().OfType<JsonObject>().Where(c=>(c["path"]?[0]?.ToString() is "yearSnapshots" or "yearTransitions")&&!(c["beforeExists"]?.ToString()=="false"&&c["after"] is JsonArray{Count:0})).Take(1).Select(c=>(JsonNode?)c.DeepClone()).ToArray());
            var plan = await RunAsync("yearReplay394", replayInput432, ct);
            var comparison = (JsonObject)input.DeepClone();
            // The first engine proved these immutable tables were the same
            // object in before/replay/after. Do not parse thousands of shared
            // projected grade identities again merely to discard them in JS.
            foreach (var key in (plan["shared"] as JsonArray ?? []).Select(node => node?.ToString()))
            {
                if (key is "grades" or "monthlyAssessments") comparison["before"]!.AsObject().Remove(key);
                else if (key == "v12.gradeSubmissions") comparison["before"]!["v12"]!.AsObject().Remove("gradeSubmissions");
                else throw new InvalidDataException("Unexpected shared year comparison scope.");
            }
            var prior = comparison["before"]!.AsObject();
            var actual = (JsonObject)prior.DeepClone();
            foreach (var field in comparison["yearCreationAfter389"]!["fields"]!.AsArray().OfType<JsonObject>())
            {
                var path = field["path"]!.AsArray();
                var parent = path.Count == 1 ? actual : actual["v12"]!.AsObject();
                var key = path[^1]!.ToString();
                if (field["exists"]!.GetValue<bool>()) parent[key] = field["value"]?.DeepClone(); else parent.Remove(key);
            }
            var unchanged = new JsonArray();
            void TrimIdentical(JsonObject expected, JsonObject old, JsonObject current, string? parent)
            {
                foreach (var (key, value) in expected.ToArray())
                {
                    if (parent is null && key == "v12" && value is JsonObject extension && old[key] is JsonObject oldExtension && current[key] is JsonObject newExtension)
                    { TrimIdentical(extension, oldExtension, newExtension, "v12"); continue; }
                    if (!old.ContainsKey(key) || !current.ContainsKey(key) || !JsonNode.DeepEquals(value, old[key]) || !JsonNode.DeepEquals(value, current[key])) continue;
                    unchanged.Add(parent is null ? new JsonArray(key) : new JsonArray(parent, key)); expected.Remove(key);
                }
            }
            TrimIdentical(plan["expected"]!.AsObject(), prior, actual, null);
            // Equality above is a host-side proof over all three original
            // images. Do not deserialize those same unchanged branches again
            // merely so the second JS engine can discard them after parsing.
            var snapshotAudit431=comparison["changes"]!.AsArray().Any(c=>c?["path"]?[0]?.ToString()=="v6StudentClassSnapshot");
            bool AuditInput431(string? parent,string key) => parent is null && (key is "users" or "v6AuditLog" or "v6StudentClassSnapshot" || snapshotAudit431&&key is "students" or "classes") || parent=="v12"&&key=="auditChain";
            foreach(var path in unchanged.OfType<JsonArray>()) {
                var parent=path.Count==2?"v12":null;var key=path[^1]!.ToString();if(AuditInput431(parent,key))continue;
                (parent is null?prior:prior[parent]!.AsObject()).Remove(key);
                (parent is null?actual:actual[parent]!.AsObject()).Remove(key);
            }
            void TrimRows431(JsonObject expected,JsonObject old,JsonObject current,string? parent)
            {
                foreach(var (key,value) in expected.ToArray()) {
                    if(parent is null&&key=="v12"&&value is JsonObject nested&&old[key] is JsonObject oldNested&&current[key] is JsonObject newNested){TrimRows431(nested,oldNested,newNested,"v12");continue;}
                    if(AuditInput431(parent,key)||value is not JsonArray er||old[key] is not JsonArray br||current[key] is not JsonArray ar)continue;
                    Dictionary<string,JsonNode> Index(JsonArray rows){var map=new Dictionary<string,JsonNode>(StringComparer.Ordinal);foreach(var row in rows){if(row is not JsonObject r||r["id"] is null||!map.TryAdd(r["id"]!.ToString(),r))return []; }return map;}
                    var ei=Index(er);var bi=Index(br);var ai=Index(ar);if(ei.Count!=er.Count||bi.Count!=br.Count||ai.Count!=ar.Count)continue;
                    var same=ei.Where(p=>bi.TryGetValue(p.Key,out var b)&&ai.TryGetValue(p.Key,out var a)&&JsonNode.DeepEquals(p.Value,b)&&JsonNode.DeepEquals(p.Value,a)).Select(p=>p.Key).ToHashSet(StringComparer.Ordinal);
                    // A historic notice/enrollment often changes only its year
                    // decision fields. Prove its large immutable text/recipient
                    // bodies here; keep all ID/alias-bearing branches in JS so
                    // generated reference matching retains its original guard.
                    static bool AliasFree431(JsonNode? node,string field) {
                        if(field is "id" or "operationId" or "recordId" or "termId" or "termIds" or "classId" or "gradeLevelId" or "entryId" or "journalId" or "curriculumId" or "subjectId")return false;
                        if(node is JsonObject obj)return obj.All(p=>AliasFree431(p.Value,p.Key));
                        if(node is JsonArray array)return array.All(v=>AliasFree431(v,field));
                        return true;
                    }
                    foreach(var (id,node) in ei)if(!same.Contains(id)&&bi.TryGetValue(id,out var oldRow)&&ai.TryGetValue(id,out var actualRow)) {
                        var e=node.AsObject();var b=oldRow.AsObject();var a=actualRow.AsObject();
                        foreach(var field in e.ToArray())if(b.ContainsKey(field.Key)&&a.ContainsKey(field.Key)&&AliasFree431(field.Value,field.Key)&&JsonNode.DeepEquals(field.Value,b[field.Key])&&JsonNode.DeepEquals(field.Value,a[field.Key])){e.Remove(field.Key);b.Remove(field.Key);a.Remove(field.Key);}
                    }
                    foreach(var list in new[]{er,br,ar})for(var i=list.Count-1;i>=0;i--)if(same.Contains(list[i]!["id"]!.ToString()))list.RemoveAt(i);
                }
            }
            TrimRows431(plan["expected"]!.AsObject(),prior,actual,null);
            var fields431=comparison["yearCreationAfter389"]!["fields"]!.AsArray();
            for(var i=fields431.Count-1;i>=0;i--) {
                var field=fields431[i]!.AsObject();var path=field["path"]!.AsArray();var parent=path.Count==1?actual:actual["v12"]!.AsObject();var key=path[^1]!.ToString();
                if(parent.ContainsKey(key)){field["exists"]=true;field["value"]=parent[key]?.DeepClone();}
                else if((path.Count==1?prior:prior["v12"]!.AsObject()).ContainsKey(key)){field["exists"]=false;field.Remove("value");}
                else fields431.RemoveAt(i);
            }
            // The replay already consumed every original change. This stage
            // compares its result to the complete actual manifest; only these
            // independent audit guards need the original change bodies again.
            comparison["changes"]=new JsonArray(comparison["changes"]!.AsArray().OfType<JsonObject>().Where(c=>c["path"]?[0]?.ToString() is "v6AuditLog" or "v6StudentClassSnapshot"||c["path"]?[0]?.ToString()=="v12"&&c["path"]?[1]?.ToString()=="auditChain").Select(c=>(JsonNode?)c.DeepClone()).ToArray());
            plan["unchanged394"] = unchanged;
            return await VerifyYearParts431Async(comparison,plan,actual,ct);
        }
        if(method=="validate"&&input["yearLifecycleAfter391"] is JsonObject)return await VerifyYearClose431Async(input,ct);
        if (method == "validate" && GradeImports393(input) is { } imports393)
        {
            StudentAttachmentFileValidation454.RejectCompactRoute(input);
            return await ValidateGradeImports393Async(input, imports393, ct);
        }
        if (method == "validate" && GradePublications425(input) is { } publications425)
        {
            StudentAttachmentFileValidation454.RejectCompactRoute(input);
            return await ValidateGradePublications425Async(input,publications425,ct);
        }
        if (method == "validate") input = NotificationClearScope461(OperationalAccountScope461(GuardianContactScope460(AccountScope460(FinancialAccounts423(RegistrationScope402(AcademicScope401(RegistrationReplay395(input))))))));
        var profileMedia535 = method == "validate" ? ProfileMediaScope535(input) : null;
        if (profileMedia535 is not null) input = profileMedia535.Input;
        using(SyncPerformance425.Measure("rules_queue"))await _workers.WaitAsync(ct);
        var phase = method == "project" ? "account-projection" : method=="officePlan403"?"office-read-plan":method=="officeProject403"?"office-read-projection":method=="officeValidate403"?"office-write-validation":method=="yearCloseEvidence391"?"year-close-readiness":"initialization";
        try
        {
            return await Task.Run(() => {
                using var ruleTiming425=SyncPerformance425.Measure("rules");
                IDisposable? phaseTiming499 = SyncPerformance425.Measure("rules_initialization");
                void Phase499(string name) { phaseTiming499?.Dispose(); phaseTiming499=SyncPerformance425.Measure("rules_"+name); }
                var deadline484 = new OperationDeadlineConstraint();
                var engine = new Engine(options => options.Constraint(deadline484).LimitMemory(320L * 1024 * 1024)
                    .TimeoutInterval(TimeSpan.FromSeconds(12)).MaxStatements(12_000_000)
                    .LimitRecursion(100).CancellationToken(ct));
                engine.Execute("globalThis.window=globalThis;");
                engine.SetValue("__nativeRulePhase350", new Action<string>(value => {
                    if (value.StartsWith("year-close-",StringComparison.Ordinal) || value is "metadata" or "infrastructure" or "financial" or "transport" or "grades" or "output" or "grade-submit-index" or "grade-submit-entries" or "grade-submit-output" or "year-create-copy" or "year-create-readiness" or "year-create-results" or "year-create-replay" or "year-create-compare" or "year-create-structure" or "year-create-notifications" or "year-close-copy" or "year-close-replay" or "year-close-aliases" or "year-close-compare" or "historical-import-replay") { phase=value; Phase499(value); }
                }));
                // Pure core cache cleanup normally runs at the end of a JS turn.
                // Jint has no browser event loop; drain it within this fresh engine.
                engine.Execute("globalThis.__nativeMicrotasks346=[];globalThis.queueMicrotask=function(callback){__nativeMicrotasks346.push(callback);};");
                // Snapshots are JSON documents. The browser core's clone API
                // therefore needs only its JSON data subset in this sandbox.
                engine.Execute("globalThis.structuredClone=function(value){return value===undefined?undefined:JSON.parse(JSON.stringify(value));};");
                foreach (var source in _sources) engine.Execute(source);
                string json425;using(SyncPerformance425.Measure("rules_json"))json425=input.ToJsonString(new System.Text.Json.JsonSerializerOptions { Encoder=System.Text.Encodings.Web.JavaScriptEncoder.UnsafeRelaxedJsonEscaping });
                engine.SetValue("__nativeInput337", json425);
                phase = "input"; Phase499("input");
                // Parsing and replay are separate bounded entries. Jint's memory
                // constraint counts cumulative temporary allocation, not retained
                // heap; repeatedly scanning a whole history must not spend the
                // next document's budget. Only repository generators choose a
                // checkpoint. Wire data cannot choose phases, skip a guard or
                // supply a partial result. All SQL/ACK work still follows success.
                deadline484.Begin(TimeSpan.FromSeconds(method == "validate" ? 60 : 12),ct);
                try {
                    string text;
                    if (method == "validate") {
                        engine.Execute("globalThis.__nativeIterator484=SchoolNativeApi337.validateSteps484(JSON.parse(__nativeInput337));__nativeInput337=undefined;");
                        string? completed484=null;
                        var ordinarySteps635=0;
                        for(var step484=0;step484<4096;step484++) {
                            ct.ThrowIfCancellationRequested();
                            var value=engine.Evaluate("var __nativeStep484=__nativeIterator484.next();__nativeStep484.done?JSON.stringify(__nativeStep484.value):null;");
                            if(!value.IsNull()) { completed484=value.AsString();break; }
                            var checkpoint=engine.Evaluate("__nativeStep484.value").AsString();
                            if(checkpoint is "registration-history700" or "registration-work700" or "registration-pupil700" or "historical-request635" or "historical-prepare635" or "historical-pupils635" or "historical-family635" or "historical-effects635" or "historical-receipt635" or "historical-apply635" or "historical-compare635") { phase=checkpoint; continue; }
                            if(++ordinarySteps635>=512)throw new ApiProblemException(413,"RULE_WORK_BUDGET_EXCEEDED","تجاوز التحقق عدد مراحل العمل الآمن؛ لم تعتمد العملية.");
                            if(checkpoint is not ("infrastructure-start618" or "infrastructure-audit618" or "infrastructure-services618" or "infrastructure-finish618" or "geography-finish534" or "financial-read" or "financial-invoices" or "financial-purchases" or "financial-vouchers" or "financial-compare" or "financial-stock" or "financial-finish"))
                                throw new InvalidDataException("Unexpected validation checkpoint.");
                            phase=checkpoint;
                        }
                        text=completed484??throw new ApiProblemException(413,"RULE_WORK_BUDGET_EXCEEDED","تجاوز التحقق عدد مراحل العمل الآمن؛ لم تعتمد العملية.");
                    } else if (method == "officeProject403") {
                        engine.Execute("globalThis.__officeIterator575=SchoolNativeApi337.officeProjectSteps575(JSON.parse(__nativeInput337));__nativeInput337=undefined;");
                        string? completed575=null;
                        for(var step575=0;step575<4096;step575++){
                            ct.ThrowIfCancellationRequested();
                            var value=engine.Evaluate("var __officeStep575=__officeIterator575.next();__officeStep575.done?JSON.stringify(__officeStep575.value):null;");
                            if(!value.IsNull()){completed575=value.AsString();break;}
                            if(engine.Evaluate("__officeStep575.value").AsString()!="office-read575")throw new InvalidDataException("Unexpected office checkpoint.");
                            phase="office-read575";
                        }
                        text=completed575??throw new ApiProblemException(413,"RULE_WORK_BUDGET_EXCEEDED","تجاوز عرض الحساب مراحل القراءة الآمنة؛ لم تتغير البيانات.");
                    } else {
                        text=engine.Evaluate("JSON.stringify(SchoolNativeApi337." + method + "(JSON.parse(__nativeInput337)))").AsString();
                    }
                    engine.Execute("while(__nativeMicrotasks346.length)__nativeMicrotasks346.shift()();");
                    var result535 = JsonNode.Parse(text) as JsonObject ?? throw new InvalidDataException("Business rule output is invalid.");
                    profileMedia535?.AssertOutput(result535);
                    return result535;
                } finally { phaseTiming499?.Dispose(); deadline484.End(); }
            }, ct);
        }
        catch (Jint.Runtime.JavaScriptException ex)
        { throw new ApiProblemException(409, "BUSINESS_RULE_REJECTED", ex.Message); }
        catch (Jint.Runtime.MemoryLimitExceededException)
        { throw new ApiProblemException(413, "RULE_MEMORY_BUDGET_EXCEEDED", "تجاوزت قراءة بيانات الحساب أو التحقق ميزانية الذاكرة الآمنة؛ لم تُعتمد عملية. مرحلة التحقق: " + phase); }
        catch (Jint.Runtime.StatementsCountOverflowException)
        { throw new ApiProblemException(413, "RULE_WORK_BUDGET_EXCEEDED", "تجاوز التحقق حد العمل الآمن؛ العملية محفوظة ولم تُعتمد. مرحلة التحقق: " + phase); }
        catch (TimeoutException)
        { throw new ApiProblemException(503, "RULE_TIME_BUDGET_EXCEEDED", "انتهت مهلة التحقق الآمنة؛ العملية محفوظة وستُعاد بنفس معرفها. مرحلة التحقق: " + phase); }
        finally { _workers.Release(); }
    }
}
