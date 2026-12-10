using System.Globalization;
using System.Text.Json.Nodes;
using SchoolManagement.SyncApi.Infrastructure;

namespace SchoolManagement.SyncApi.Services;

internal sealed partial class NativeSyncService
{
    // APK 503 initializes these legacy definitions after registration. This
    // proof does NOT accept arbitrary records, change a stored definition,
    // authorize opening balances, open an existing term, or alter a license.
    // It only removes a source-proven first-run seed from the old JS rule
    // input; the original wire, before/after images, SQL checks and ACK remain.
    private static readonly HashSet<string> FirstRunSeedWitnesses504 = new(StringComparer.Ordinal)
    {
        "financialAccounts","lessonPeriods","countries","governorates","directorates","uzlas","schoolCalendar",
        "years","students","staff","teachers","classes","classSubjects","timetable","grades","monthlyAssessments",
        "attendance","staffAttendance","termStates","terms","gradeSubmissions","gradeReopenGrants",
        "yearClosings","yearReopenings","yearSnapshots","yearTransitions","invoices","payments","expenses",
        "financialVouchers","salaryTransactions","salaryPayments","salaryDeductions","bookPurchases","purchaseReturns",
        "studentInvoiceReturns","openingBalances","journalEntries","journalLines","accounts","ledger250","operationLedger"
        ,"academicHistory","officialResultImports","historicalResultImports","gradeChangeLog","examResults",
        "attendanceLocks","attendancePeriodLocks"
    };

    private static readonly HashSet<string> EmptyRuleSeedRoots504 = new(StringComparer.Ordinal)
    {
        // Exact root arrays emitted by upgradeV2/V3/V4, schoolV6Ensure,
        // schoolV8Ensure, v11NormalizeSecurity and AcademicCore.init in 503.
        "countries","governorates","directorates","uzlas","schoolNotifications","permissionRequests","studentDocuments",
        "v6AuditLog","v6NotifiedAbsenceKeys","lessonPeriods","financialAccounts","financialVouchers","salaryTransactions",
        "gradeChangeLog","bellSchedule","lessonTimes","monthlyAssessments","termStates","homeworks","districts","uzlahs",
        "attendanceLocks","yearTransitions","yearSnapshots","historicalResultImports","permissionAudit","teacherAssignments",
        "staffYears","classCurricula","classFees","examSchedules","certificates","deletedYears","studentDiscounts"
    };

    private static bool FirstRunSeedOperation504(JsonArray changes) => changes.OfType<JsonObject>().Any(change =>
    {
        if(change["path"] is JsonArray {Count:2} gradePath && gradePath[0]?.ToString()=="v12" &&
            gradePath[1]?.ToString()=="gradeConfig" && !Yes(change,"beforeExists") && Yes(change,"afterExists") &&
            JsonNode.DeepEquals(change["after"],SeedLegacyGradeConfig504()))return true;
        if(change["path"] is not JsonArray {Count:2} path || !DefinitionSelector504(path[1],out _) ||
            change["after"] is not JsonObject row || Yes(change,"beforeExists") || !Yes(change,"afterExists"))return false;
        return path[0]?.ToString() switch
        {
            "financialAccounts" => Text(row,"id")=="1" && Text(row,"name")=="الصندوق الرئيسي" && Text(row,"type")=="cash",
            "lessonPeriods" => Integer504(row["id"],1,8,out _) && Integer504(row["duration"],40,40,out _),
            "countries" => Text(row,"id")=="1" && Text(row,"name")=="اليمن",
            "governorates" => SeedGovernorateNames504.Contains(Text(row,"name")) || Text(row,"name")=="سقطرى",
            "directorates" => SeedDirectorateNames504.Any(v=>v.Name==Text(row,"name")),
            "termStates" => Text(row,"term") is "الفصل الأول" or "الفصل الثاني" && Text(row,"updatedBy")=="system",
            _ => false
        };
    });

    private static bool FirstRunSeedCompactRoute504(JsonArray changes) =>
        HistoricalCommands452(changes) is not null || YearCreationGraph389(changes) || StudentAttachmentOperation454(changes) ||
        changes.OfType<JsonObject>().Any(c=>!EmptyInitialization(c) &&
            (c["path"]?[0]?.ToString() is "classes" or "gradeLevels292" or "academicStages292" or "years" or "financialYears" or "yearSnapshots" or "yearTransitions" ||
             c["path"]?[0]?.ToString()=="v12" && c["path"]?[1]?.ToString() is "yearClosings" or "yearReopenings" or "yearClosingReports"));

    private static bool SeedEmptyProperty504(JsonObject image, string name)
    {
        static bool Empty(JsonObject parent, string key) => !parent.TryGetPropertyValue(key, out var value) || value is JsonArray { Count: 0 };
        return Empty(image, name) && (!image.ContainsKey("v12") || image["v12"] is JsonObject extension && Empty(extension,name));
    }

    private static bool SeedNoRows504(JsonObject before, JsonObject after, params string[] names) =>
        names.All(name => SeedEmptyProperty504(before,name) && SeedEmptyProperty504(after,name));

    private static bool SeedClock504(JsonNode? node) => String504(node,out var value) &&
        value.Length is >= 20 and <= 35 && value.Contains('T') &&
        DateTimeOffset.TryParse(value,CultureInfo.InvariantCulture,DateTimeStyles.RoundtripKind,out _);

    private static bool SeedFullAdmin504(Actor actor, JsonObject before) => actor.Admin &&
        actor.User["active"]?.ToJsonString() != "false" && Text(actor.User,"deletedAt").Length == 0 &&
        before["settings"]?["branchScoped"]?.ToJsonString() != "true" &&
        (Text(actor.User,"branchId").Length == 0 || Yes(actor.User,"isFullAdmin"));

    private static bool SeedOriginalCreates504(JsonArray changes, JsonObject before, JsonObject after, string table)
    {
        if (!SeedEmptyProperty504(before,table) || after[table] is not JsonArray rows) return false;
        var selected = changes.OfType<JsonObject>().Where(c=>c["path"]?[0]?.ToString()==table).ToArray();
        if(selected.Length==0)return false;
        var records=0;
        foreach(var change in selected)
        {
            if(change["path"] is not JsonArray path || Yes(change,"beforeExists") || !Yes(change,"afterExists"))return false;
            if(path.Count==1 && change["after"] is JsonArray {Count:0} && Yes(change,"ensureCollection"))continue;
            if(path.Count!=2 || !DefinitionSelector504(path[1],out var id) || change["after"] is not JsonObject row ||
                !DefinitionId504(row["id"],out var rowId) || id!=rowId ||
                rows.OfType<JsonObject>().Count(r=>Text(r,"id")==id)!=1 ||
                !JsonNode.DeepEquals(row,rows.OfType<JsonObject>().Single(r=>Text(r,"id")==id)))return false;
            records++;
        }
        return records==rows.Count;
    }

    private static bool SeedEmptyRuleChange504(JsonObject before, JsonObject after, JsonObject change)
    {
        if(change["path"] is not JsonArray {Count:>0} path || path.Count>2 || path.Any(p=>p is not JsonValue) ||
            Yes(change,"beforeExists") || !Yes(change,"afterExists") || change["after"] is not JsonArray {Count:0})return false;
        var approved=EmptyInitialization(change) || path.Count==1 && EmptyRuleSeedRoots504.Contains(path[0]!.ToString());
        if(!approved)return false;
        var priorParent=path.Count==1?before:before[path[0]!.ToString()] as JsonObject;
        var nextParent=path.Count==1?after:after[path[0]!.ToString()] as JsonObject;
        var key=path[^1]!.ToString();
        // Existing arrays are not erased by a forged absent->empty initializer.
        return (priorParent is null || !priorParent.ContainsKey(key)) && nextParent?[key] is JsonArray {Count:0};
    }

    private static bool SeedNoBusiness504(JsonObject before,JsonObject after) => SeedNoRows504(before,after,
        "students","staff","teachers","classes","classSubjects","timetable","grades","monthlyAssessments","attendance",
        "staffAttendance","gradeSubmissions","gradeReopenGrants","yearClosings","yearReopenings","yearSnapshots","yearTransitions",
        "invoices","payments","expenses","financialVouchers","salaryTransactions","salaryPayments","salaryDeductions",
        "bookPurchases","purchaseReturns","studentInvoiceReturns","openingBalances","journalEntries","journalLines",
        "academicHistory","officialResultImports","historicalResultImports","gradeChangeLog","examResults","attendanceLocks","attendancePeriodLocks");

    private static bool SeedMainCash504(JsonObject before,JsonObject after,JsonArray changes)
    {
        if(!SeedOriginalCreates504(changes,before,after,"financialAccounts") || !SeedNoBusiness504(before,after) ||
            after["financialAccounts"] is not JsonArray {Count:1} funds || funds[0] is not JsonObject fund)return false;
        var expected=new JsonObject {
            ["id"]=1,["name"]="الصندوق الرئيسي",["type"]="cash",["bankName"]="",["accountNo"]="",
            ["openingBalance"]=0,["active"]=true,["isDefault"]=true,["createdAt"]=fund["createdAt"]?.DeepClone()
        };
        if(fund.ContainsKey("glAccountId"))
        {
            if(!SeedFirstCashGlLink506(before,after,fund))return false;
            expected["glAccountId"]="1101-CASH";
        }
        if(!SeedClock504(fund["createdAt"]) || !JsonNode.DeepEquals(fund,expected))return false;
        // No old bank edit or account transaction may be concealed by the
        // absence of the cash list. Initial chart definitions are permitted;
        // journal lines, balances and bankSettings audit rows are not.
        foreach(var image in new[]{before,after})
        {
            if(NestedRows(image,"operationLedger").Any(r=>Text(r,"kind")=="bankSettings"))return false;
            if(image["v12"]?["ledger250"] is JsonObject ledger)
                foreach(var name in new[]{"periods","partners","contributions","distributions","adminSupplies","analytics"})
                    if(ledger[name] is JsonArray {Count:>0})return false;
        }
        return true;
    }

    private static JsonObject SeedCountry504(bool withCodes) => withCodes
        ? new JsonObject { ["id"]=1,["name"]="اليمن",["code"]="YE",["dialCode"]="967",["active"]=true }
        : new JsonObject { ["id"]=1,["name"]="اليمن",["active"]=true };

    private static readonly string[] SeedGovernorateNames504 =
        ["أمانة العاصمة","صنعاء","عدن","تعز","الحديدة","إب","ذمار","حضرموت","لحج","أبين","شبوة","مأرب","الجوف","صعدة","عمران","المحويت","حجة","البيضاء","الضالع","ريمة","المهرة","أرخبيل سقطرى"];

    private static readonly (string Name,int Governorate)[] SeedDirectorateNames504 =
        [("مدينة مأرب",12),("مأرب الوادي",12),("صرواح",12),("الجوبة",12),("حريب",12),("رحبة",12),
         ("المظفر",4),("القاهرة",4),("صالة",4),("مقبنة",4),("جبل حبشي",4),("الشمايتين",4),("المواسط",4),
         ("سنحان وبني بهلول",2),("بني حشيش",2),("الوحدة",1),("السبعين",1),("شعوب",1),("المنصورة",3),("الشيخ عثمان",3),("خور مكسر",3)];

    private static bool SeedGeographyRow504(JsonObject row,string table)
    {
        if(table=="governorates")
        {
            if(Integer504(row["id"],1,SeedGovernorateNames504.Length,out var number))
                return JsonNode.DeepEquals(row,new JsonObject {
                    ["id"]=number,["countryId"]=1,["name"]=SeedGovernorateNames504[(int)number-1],["active"]=true
                });
            // The second original geography initializer adds this one alias
            // with a generated numeric ID. It is not a general extra row.
            return Integer504(row["id"],23,9007199254740991L,out var extraId) &&
                JsonNode.DeepEquals(row,new JsonObject {
                    ["id"]=extraId,["countryId"]=1,["name"]="سقطرى",["code"]="YE32",["active"]=true
                });
        }
        if(table!="directorates" || !Integer504(row["id"],1,SeedDirectorateNames504.Length,out var id))return false;
        var value=SeedDirectorateNames504[(int)id-1];
        return JsonNode.DeepEquals(row,new JsonObject {
            ["id"]=id,["governorateId"]=value.Governorate,["name"]=value.Name,["active"]=true
        });
    }

    private static bool SeedGeographyRows504(JsonArray rows,string table)
    {
        var maximum=table=="governorates"?SeedGovernorateNames504.Length+1:SeedDirectorateNames504.Length;
        if(rows.Count>maximum)return false;
        var ids=new HashSet<string>(StringComparer.Ordinal);
        var names=new HashSet<string>(StringComparer.Ordinal);
        foreach(var item in rows)
            if(item is not JsonObject row || !SeedGeographyRow504(row,table) ||
                !ids.Add(Text(row,"id")) || !names.Add(Text(row,"name")))return false;
        return true;
    }

    // APK createJournal uses a batch size of TWENTY, not the planner's default
    // 200. Governorates arrive as 20+3 and directorates as 20+1. Selectors carry
    // string IDs; prove exact row identities without assuming numeric ordering.
    // Accept only append-only chunks of the exact source-defined seed rows.
    // Every previously stored row and its array position remain unchanged;
    // no existing update, delete, collision or unknown row gains an exemption.
    private static bool SeedGeographyChunk504(JsonObject before,JsonObject after,JsonArray changes,string table)
    {
        if(before.TryGetPropertyValue(table,out var prior) && prior is not JsonArray ||
            after[table] is not JsonArray rows)return false;
        var previous=prior as JsonArray ?? new JsonArray();
        if(!SeedGeographyRows504(previous,table) || !SeedGeographyRows504(rows,table) || rows.Count<=previous.Count)return false;
        foreach(var image in new[]{before,after})
            if(image.TryGetPropertyValue("v12",out var extension) &&
                (extension is not JsonObject nested || nested.TryGetPropertyValue(table,out var shadow) &&
                    shadow is not JsonArray {Count:0}))return false;
        for(var i=0;i<previous.Count;i++)
            if(!JsonNode.DeepEquals(previous[i],rows[i]))return false;
        var existing=previous.OfType<JsonObject>().Select(row=>Text(row,"id")).ToHashSet(StringComparer.Ordinal);
        var additions=rows.OfType<JsonObject>().Skip(previous.Count)
            .ToDictionary(row=>Text(row,"id"),StringComparer.Ordinal);
        var declared=new HashSet<string>(StringComparer.Ordinal);var initialized=false;
        foreach(var change in changes.OfType<JsonObject>().Where(c=>c["path"]?[0]?.ToString()==table))
        {
            if(change["path"] is not JsonArray path || change["beforeExists"]?.ToJsonString()!="false" ||
                change["afterExists"]?.ToJsonString()!="true")return false;
            if(path.Count==1 && !before.ContainsKey(table) && !initialized &&
                change["after"] is JsonArray {Count:0} && Yes(change,"ensureCollection"))
            {initialized=true;continue;}
            if(path.Count!=2 || !DefinitionSelector504(path[1],out var id) || existing.Contains(id) ||
                !declared.Add(id) || change["after"] is not JsonObject row || !SeedGeographyRow504(row,table) ||
                Text(row,"id")!=id || !additions.TryGetValue(id,out var appended) ||
                !JsonNode.DeepEquals(row,appended))return false;
        }
        return declared.Count>0 && declared.Count==additions.Count;
    }

    private static bool SeedGeography504(JsonObject before,JsonObject after,JsonArray changes,string table)
    {
        if(!SeedNoBusiness504(before,after) || after[table] is not JsonArray rows)return false;
        if(table=="countries")return SeedOriginalCreates504(changes,before,after,table) && rows.Count==1 &&
            (JsonNode.DeepEquals(rows[0],SeedCountry504(true)) || JsonNode.DeepEquals(rows[0],SeedCountry504(false)));
        if(table is not ("governorates" or "directorates") ||
            after["countries"] is not JsonArray {Count:1} country ||
            !(JsonNode.DeepEquals(country[0],SeedCountry504(true)) || JsonNode.DeepEquals(country[0],SeedCountry504(false))) ||
            !SeedGeographyChunk504(before,after,changes,table))return false;
        if(table=="governorates")return true;
        if(after["governorates"] is not JsonArray parents || !SeedGeographyRows504(parents,"governorates"))return false;
        foreach(var row in rows.OfType<JsonObject>())
            if(parents.OfType<JsonObject>().Count(parent=>Text(parent,"id")==Text(row,"governorateId"))!=1)return false;
        return true;
    }

    private static readonly string[] SeedPeriodSettingKeys504 =
        ["lessonDurationMinutes","periodDuration","classDuration","schoolDayStart","lessonCount","breakAfterPeriod","breakMinutes"];

    private static JsonObject SeedCalendar504() => JsonNode.Parse("""
        {"weekStart":"sunday","weekDays":["الأحد","الاثنين","الثلاثاء","الأربعاء","الخميس"],"weekend":["الجمعة","السبت"],"dayStart":"07:30","lessonMinutes":40,"breakAfter":3,"breakMinutes":20,"lessonsPerDay":8}
        """)!.AsObject();

    private static bool SeedLessonPeriods504(JsonObject before,JsonObject after,JsonArray changes)
    {
        if(!SeedOriginalCreates504(changes,before,after,"lessonPeriods") || !SeedNoBusiness504(before,after) ||
            after["lessonPeriods"] is not JsonArray {Count:8} periods || after["settings"] is not JsonObject settings ||
            before["v12"] is JsonObject oldV12 && oldV12.ContainsKey("schoolCalendar") ||
            !JsonNode.DeepEquals(after["v12"]?["schoolCalendar"],SeedCalendar504()))return false;
        var expectedSettings=new JsonObject {
            ["lessonDurationMinutes"]=40,["periodDuration"]=40,["classDuration"]=40,["schoolDayStart"]="07:30",
            ["lessonCount"]=8,["breakAfterPeriod"]=4,["breakMinutes"]=20
        };
        foreach(var key in SeedPeriodSettingKeys504)
            if(!JsonNode.DeepEquals(settings[key],expectedSettings[key]) ||
                before["settings"] is JsonObject oldSettings && oldSettings.ContainsKey(key) && !JsonNode.DeepEquals(oldSettings[key],expectedSettings[key]))return false;
        var cursor=450;
        static string Clock(int minutes)=>$"{minutes/60:00}:{minutes%60:00}";
        for(var i=0;i<8;i++)
        {
            var expected=new JsonObject { ["id"]=i+1,["number"]=i+1,["start"]=Clock(cursor),["end"]=Clock(cursor+40),["duration"]=40 };
            if(!JsonNode.DeepEquals(periods[i],expected))return false;
            cursor+=40;if(i==3)cursor+=20;
        }
        // These inconsistent break defaults are present in the ORIGINAL APK:
        // V6 periods use after4; V12 calendar uses after3. Compatibility is
        // limited to exact first seeds, never an edit to an existing schedule.
        foreach(var change in changes.OfType<JsonObject>().Where(SeedPeriodSettingChange504))
        {
            if(Yes(change,"beforeExists") || !Yes(change,"afterExists"))return false;
            var path=change["path"]!.AsArray();
            if(path[0]!.ToString()=="settings")
            { if(path.Count!=2 || !JsonNode.DeepEquals(change["after"],expectedSettings[path[1]!.ToString()]))return false; }
            else if(path.Count!=2 || !JsonNode.DeepEquals(change["after"],SeedCalendar504()))return false;
        }
        return true;
    }

    private static bool SeedPeriodSettingChange504(JsonObject change) => change["path"] is JsonArray {Count:>=2} path &&
        (path[0]?.ToString()=="settings" && SeedPeriodSettingKeys504.Contains(path[1]?.ToString()) ||
         path[0]?.ToString()=="v12" && path[1]?.ToString()=="schoolCalendar");

    private static bool SeedTermStates504(JsonObject before,JsonObject after,JsonArray changes)
    {
        if(!SeedOriginalCreates504(changes,before,after,"termStates") || !SeedNoBusiness504(before,after) ||
            !SeedNoRows504(before,after,"terms") || after["termStates"] is not JsonArray {Count:2} states ||
            before["years"] is not JsonArray {Count:1} years || years[0] is not JsonObject year ||
            !DefinitionId504(year["id"],out var yearId) || !Yes(year,"active") || Yes(year,"archived") || Yes(year,"closed") || Yes(year,"locked") ||
            Text(year,"closedAt").Length>0 || Text(year,"lockedAt").Length>0 || Text(year,"archivedAt").Length>0 ||
            Text(year,"deletedAt").Length>0 || Text(year,"status").ToLowerInvariant() is "closed" or "locked" or "archived" or "مغلق" or "مغلقة" or "مقفل" or "مقفلة" or "مؤرشف" ||
            !JsonNode.DeepEquals(before["years"],after["years"]))return false;
        if(Text(before["settings"],"academicYearId")!=yearId ||
            (before["settings"]?["closedYearIds"] as JsonArray ?? []).Any(id=>id?.ToString()==yearId) ||
            (after["settings"]?["closedYearIds"] as JsonArray ?? []).Any(id=>id?.ToString()==yearId))return false;
        var ids=new HashSet<string>(StringComparer.Ordinal);
        foreach(var term in new[]{"الفصل الأول","الفصل الثاني"})
        {
            var candidates=states.OfType<JsonObject>().Where(r=>Text(r,"term")==term).ToArray();
            if(candidates.Length!=1)return false;var row=candidates[0];
            if(!DefinitionId504(row["id"],out var id) || !ids.Add(id) || Text(row,"yearId")!=yearId ||
                !SeedClock504(row["openedAt"]) || !SeedClock504(row["updatedAt"]))return false;
            var expected=new JsonObject {
                ["id"]=row["id"]!.DeepClone(),["yearId"]=year["id"]!.DeepClone(),["term"]=term,["status"]="open",
                ["openedAt"]=row["openedAt"]!.DeepClone(),["closedAt"]="",["updatedAt"]=row["updatedAt"]!.DeepClone(),["updatedBy"]="system"
            };
            if(!JsonNode.DeepEquals(row,expected))return false;
        }
        return true;
    }

    private static JsonObject SeedLegacyGradeConfig504() => new()
    {
        ["homework"]=10,["attendance"]=5,["behavior"]=5,["monthlyTests"]=10,["finalExam"]=20,["total"]=50
    };

    private static bool SeedLegacyGradeMirror504(JsonObject before,JsonObject after,JsonArray changes)
    {
        if(!SeedNoBusiness504(before,after) || before["v12"] is JsonObject old && old.ContainsKey("gradeConfig") ||
            !JsonNode.DeepEquals(after["v12"]?["gradeConfig"],SeedLegacyGradeConfig504()) ||
            before["years"] is not JsonArray {Count:1} years || years[0] is not JsonObject year ||
            year["gradePolicy"]?["assessmentPolicy"] is not JsonObject policy || policy.Count==0 ||
            !JsonNode.DeepEquals(before["years"],after["years"]))return false;
        var selected=changes.OfType<JsonObject>().Where(c=>c["path"]?[0]?.ToString()=="v12" && c["path"]?[1]?.ToString()=="gradeConfig").ToArray();
        return selected.Length==1 && selected[0]["path"] is JsonArray {Count:2} &&
            !Yes(selected[0],"beforeExists") && Yes(selected[0],"afterExists") &&
            JsonNode.DeepEquals(selected[0]["after"],SeedLegacyGradeConfig504());
    }

    private static JsonArray PrepareFirstRunSeedChanges504(JsonObject before,JsonObject after,JsonArray changes,Actor actor)
    {
        // These normal specialized routes carry compact server projections.
        // An omitted witness is not evidence of an empty school. Leave those
        // routes completely unchanged and let their original validators run.
        if(changes.Any(c=>c is not JsonObject) || !SeedFullAdmin504(actor,before) || FirstRunSeedCompactRoute504(changes))return changes;
        var proven=new HashSet<string>(StringComparer.Ordinal);
        if(SeedMainCash504(before,after,changes))proven.Add("financialAccounts");
        if(SeedLessonPeriods504(before,after,changes))proven.Add("lessonPeriods");
        if(SeedTermStates504(before,after,changes))proven.Add("termStates");
        var legacyGradeMirror=SeedLegacyGradeMirror504(before,after,changes);
        foreach(var table in new[]{"countries","governorates","directorates"})if(SeedGeography504(before,after,changes,table))proven.Add(table);
        return new JsonArray(changes.OfType<JsonObject>().Where(change=>
            !SeedEmptyRuleChange504(before,after,change) &&
            !proven.Contains(change["path"]?[0]?.ToString()??"") &&
            !(legacyGradeMirror && change["path"]?[0]?.ToString()=="v12" && change["path"]?[1]?.ToString()=="gradeConfig") &&
            !(proven.Contains("lessonPeriods") && SeedPeriodSettingChange504(change)))
            .Select(c=>(JsonNode?)c.DeepClone()).ToArray());
    }

    private static (bool Exists,JsonNode? Value) SeedImageValue504(JsonObject image,JsonArray path)
    {
        JsonNode? current=image;
        foreach(var segment in path)
        {
            if(segment is not JsonValue scalar || !scalar.TryGetValue<string>(out var key) ||
                current is not JsonObject parent || !parent.TryGetPropertyValue(key,out current))return (false,null);
        }
        return (true,current);
    }

    // Capture only exact values the C# proof removed from JS validation.
    // Original JS canonical corrections cannot silently change those values
    // after the proof. This is internal evidence, never accepted on the wire.
    private static JsonArray CaptureFirstRunSeedImage504(JsonObject before,JsonObject after,JsonArray changes,Actor actor)
    {
        var remaining=PrepareFirstRunSeedChanges504(before,after,changes,actor)
            .OfType<JsonObject>().Select(c=>c.ToJsonString()).ToHashSet(StringComparer.Ordinal);
        var captured=new JsonArray();var seen=new HashSet<string>(StringComparer.Ordinal);
        void Capture(JsonArray path)
        {
            if(!seen.Add(path.ToJsonString()))return;
            var value=SeedImageValue504(after,path);
            captured.Add(new JsonObject { ["path"]=path.DeepClone(),["exists"]=value.Exists,["value"]=value.Value?.DeepClone() });
        }
        foreach(var change in changes.OfType<JsonObject>())
        {
            if(remaining.Contains(change.ToJsonString()) || change["path"] is not JsonArray {Count:>0} path)continue;
            var root=path[0]!.ToString();
            var scope=root is "settings" or "v12" ? new JsonArray(root,path[1]!.ToString()) : new JsonArray(root);
            Capture(scope);
            if(root=="termStates" || root=="v12" && path[1]?.ToString()=="gradeConfig")Capture(new JsonArray("years"));
        }
        return captured;
    }

    private static void AssertFirstRunSeedImage504(JsonObject after,JsonArray captured)
    {
        foreach(var item in captured.OfType<JsonObject>())
        {
            var path=item["path"]!.AsArray();var current=SeedImageValue504(after,path);
            if(current.Exists!=Yes(item,"exists") || !JsonNode.DeepEquals(current.Value,item["value"]))
                throw new ApiProblemException(409,"BOOTSTRAP_CANONICAL_CHANGED",
                    "تغيرت قيمة تهيئة بعد التحقق منها؛ لم تعتمد العملية: "+string.Join('.',path.Select(p=>p!.ToString())));
        }
    }
}
