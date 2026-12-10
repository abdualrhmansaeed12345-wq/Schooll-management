using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.IO.Compression;
using System.Linq;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using System.Text.RegularExpressions;
using Microsoft.Data.Sqlite;

namespace SchoolManagement.Mobile;

// Read-only business projection. It never changes a source record, balance,
// outbox identity or snapshot. Changed compressed pages alone refresh the index.
internal static class SchoolSqliteQuery326
{
    private const int PartSize = 128;
    private const string ProjectionVersion = "326.3";
    private static readonly JsonSerializerOptions JsonOptions = new() { Encoder = System.Text.Encodings.Web.JavaScriptEncoder.UnsafeRelaxedJsonEscaping };
    private static readonly HashSet<string> MasterCollections = new(StringComparer.Ordinal)
        { "students", "guardians", "staff", "users", "suppliers", "accounts", "financialAccounts", "books", "inventoryItems", "classes", "branches", "years", "cashBoxes", "banks" };
    private static string Text(JsonNode? node) => node is JsonValue value ? value.ToString() : "";
    private static string Value(JsonNode? node, params string[] keys)
    {
        if (node is not JsonObject obj) return "";
        foreach (var key in keys) { var value = Text(obj[key]); if (!string.IsNullOrWhiteSpace(value)) return value; }
        return "";
    }
    // Display-only suppression; it does not grant or revoke any account permission.
    private static bool SystemNotificationAdministrator326(JsonNode? user)
    {
        if (user is not JsonObject account || Value(account,"active")=="false" || Value(account,"deletedAt")!="" || Value(account,"accountStatus")=="deleted") return false;
        var role=Regex.Replace(Value(account,"role"), @"[\s_-]", "").ToLowerInvariant();
        return account["isFullAdmin"] is JsonValue full && full.TryGetValue<bool>(out var granted) && granted ||
            Value(account,"username").Trim().Equals("admin",StringComparison.OrdinalIgnoreCase) ||
            new[]{"admin","administrator","systemadmin","systemadministrator","مدير","مديرالنظام"}.Contains(role);
    }

    private static string Normalize(string text)
    {
        var result = new StringBuilder();
        foreach (var ch in text.Normalize(NormalizationForm.FormKC).ToLowerInvariant())
        {
            if (ch is >= '\u064b' and <= '\u065f' || ch is '\u0670' or '\u0640') continue;
            result.Append(ch is 'أ' or 'إ' or 'آ' ? 'ا' : ch == 'ى' ? 'ي' : ch is >= '٠' and <= '٩' ? (char)('0' + ch - '٠') : ch is >= '۰' and <= '۹' ? (char)('0' + ch - '۰') : ch);
        }
        return result.ToString().Trim();
    }
    private static string StudentStatus(string value)
    {
        var raw = Regex.Replace(value.Trim(), @"\s+", " ");
        return raw.ToLowerInvariant() switch
        {
            "نشط" or "active" or "enrolled" => "active",
            "مسجل" or "registered" => "registered",
            "بانتظار التسجيل" or "pending_registration" => "pending_registration",
            "ناجح" or "passed" or "pass" or "promoted" => "passed",
            "راسب" or "failed" or "fail" or "repeat" => "failed",
            "منقول" or "transferred" or "transfer" => "transferred",
            "منقول إلى المدرسة" or "transferred_in" => "transferred_in",
            "منقول من المدرسة" or "transferred_out" => "transferred_out",
            "منسحب" or "withdrawn" or "stopped" or "متوقف" => "withdrawn",
            "موقوف" or "suspended" or "blocked" => "suspended",
            "متخرج" or "graduated" or "graduate" => "graduated",
            "متوفى" or "deceased" => "deceased",
            "مؤرشف" or "archived" or "deleted" => "archived",
            _ => raw == "" ? "active" : raw
        };
    }
    private static string Hash(byte[] bytes)
    {
        if (bytes.Length <= 64 * 1024) return Convert.ToHexString(SHA256.HashData(bytes)).ToLowerInvariant();
        using var source = new MemoryStream(bytes, writable: false);
        return Convert.ToHexString(SHA256.HashData(source)).ToLowerInvariant();
    }
    private static JsonNode? Collection(JsonNode database, string name)
    {
        var parts = name.Split('.');
        return parts.Length == 1 ? database[name] : database[parts[0]]?[parts[1]];
    }
    private static SqliteCommand Command(SqliteConnection db, SqliteTransaction tx, string sql, params (string, object?)[] parameters)
    {
        var command = db.CreateCommand(); command.Transaction = tx; command.CommandText = sql;
        foreach (var (name, value) in parameters) command.Parameters.AddWithValue(name, value ?? DBNull.Value);
        return command;
    }
    private static void Schema(SqliteConnection db)
    {
        using var command = db.CreateCommand();
        command.CommandText = @"
CREATE TABLE IF NOT EXISTS query_records326(
 record_no INTEGER PRIMARY KEY, school_id TEXT NOT NULL, collection TEXT NOT NULL, position INTEGER NOT NULL, part_no INTEGER NOT NULL,
 entity_id TEXT NOT NULL, year_id TEXT NOT NULL, branch_id TEXT NOT NULL, student_id TEXT NOT NULL, guardian_id TEXT NOT NULL,
 teacher_id TEXT NOT NULL, class_id TEXT NOT NULL, invoice_id TEXT NOT NULL, supplier_id TEXT NOT NULL, account_id TEXT NOT NULL,
 updated_at TEXT NOT NULL, server_revision INTEGER NOT NULL, sync_status TEXT NOT NULL, operation_id TEXT NOT NULL,
 is_active INTEGER NOT NULL, is_deleted INTEGER NOT NULL, status TEXT NOT NULL, term TEXT NOT NULL, document_date TEXT NOT NULL,
 search_text TEXT NOT NULL, sort_name TEXT NOT NULL, sort_number TEXT NOT NULL, sort_numeric INTEGER NOT NULL, payload_json TEXT NOT NULL,
 UNIQUE(school_id,collection,position));
CREATE TABLE IF NOT EXISTS query_parts326(school_id TEXT NOT NULL,collection TEXT NOT NULL,part_no INTEGER NOT NULL,sha256 TEXT NOT NULL,PRIMARY KEY(school_id,collection,part_no));
CREATE TABLE IF NOT EXISTS query_collections326(school_id TEXT NOT NULL,collection TEXT NOT NULL,signature TEXT NOT NULL,PRIMARY KEY(school_id,collection));
CREATE INDEX IF NOT EXISTS ix_query326_scope ON query_records326(school_id,collection,year_id,branch_id,sort_name,position);
CREATE INDEX IF NOT EXISTS ix_query326_branch ON query_records326(school_id,collection,branch_id,year_id);
CREATE INDEX IF NOT EXISTS ix_query326_entity ON query_records326(school_id,collection,entity_id);
CREATE INDEX IF NOT EXISTS ix_query326_part ON query_records326(school_id,collection,part_no);
CREATE INDEX IF NOT EXISTS ix_query326_student ON query_records326(school_id,collection,student_id,year_id);
CREATE INDEX IF NOT EXISTS ix_query326_enrollment ON query_records326(school_id,collection,student_id,year_id,is_active,position DESC,class_id,term);
CREATE INDEX IF NOT EXISTS ix_query326_guardian ON query_records326(school_id,collection,guardian_id,year_id);
CREATE INDEX IF NOT EXISTS ix_query326_teacher ON query_records326(school_id,collection,teacher_id,year_id);
CREATE INDEX IF NOT EXISTS ix_query326_class ON query_records326(school_id,collection,class_id,year_id);
CREATE INDEX IF NOT EXISTS ix_query326_class_period ON query_records326(school_id,collection,year_id,class_id,term,document_date DESC,position DESC);
CREATE INDEX IF NOT EXISTS ix_query326_invoice ON query_records326(school_id,collection,invoice_id,year_id);
CREATE INDEX IF NOT EXISTS ix_query326_supplier ON query_records326(school_id,collection,supplier_id,year_id);
CREATE INDEX IF NOT EXISTS ix_query326_account ON query_records326(school_id,collection,account_id,year_id);
CREATE INDEX IF NOT EXISTS ix_query326_updated ON query_records326(school_id,collection,updated_at);
CREATE INDEX IF NOT EXISTS ix_query326_revision ON query_records326(school_id,server_revision);
CREATE INDEX IF NOT EXISTS ix_query326_status ON query_records326(school_id,collection,sync_status);
CREATE INDEX IF NOT EXISTS ix_query326_operation ON query_records326(school_id,operation_id);
CREATE INDEX IF NOT EXISTS ix_query326_history ON query_records326(school_id,collection,year_id,document_date DESC,class_id,status);
CREATE INDEX IF NOT EXISTS ix_query326_notice_read ON query_records326(school_id,collection,CAST(json_extract(payload_json,'$.notificationId') AS TEXT));
CREATE INDEX IF NOT EXISTS ix_query326_notice_key ON query_records326(school_id,collection,json_extract(payload_json,'$.noticeKey'));
CREATE INDEX IF NOT EXISTS ix_query326_notice_user ON query_records326(school_id,collection,CAST(json_extract(payload_json,'$.userId') AS TEXT),json_extract(payload_json,'$.noticeKey'));";
        command.ExecuteNonQuery();
        // Existing projections are disposable derived data, but source snapshots
        // and compressed business pages are never migrated or rewritten here.
        var columns = new HashSet<string>(StringComparer.Ordinal);
        command.CommandText = "PRAGMA table_info(query_records326)";
        using (var reader = command.ExecuteReader()) while (reader.Read()) columns.Add(reader.GetString(1));
        foreach (var column in new[] { "document_type", "created_by", "student_status", "journal_id" })
            if (!columns.Contains(column)) { command.CommandText = "ALTER TABLE query_records326 ADD COLUMN " + column + " TEXT NOT NULL DEFAULT ''"; command.ExecuteNonQuery(); }
        command.CommandText = "CREATE INDEX IF NOT EXISTS ix_query326_type ON query_records326(school_id,collection,year_id,document_type,created_by); CREATE INDEX IF NOT EXISTS ix_query326_student_status ON query_records326(school_id,collection,student_status); CREATE INDEX IF NOT EXISTS ix_query326_journal ON query_records326(school_id,collection,journal_id);";
        command.ExecuteNonQuery();
    }
    private static JsonNode ReadNodePart326(SqliteConnection db, SqliteTransaction tx, string sha)
    {
        using var command = Command(db, tx, "SELECT data_gzip,bytes FROM workspace_parts311 WHERE sha256=$sha", ("$sha", sha));
        using var reader = command.ExecuteReader();
        if (!reader.Read()) throw new InvalidDataException("تعذر قراءة جزء محفوظ من البيانات.");
        var compressed = (byte[])reader[0]; var expectedLength = reader.GetInt64(1); reader.Close();
        using var source = new MemoryStream(compressed); using var gzip = new GZipStream(source, CompressionMode.Decompress);
        using var target = new MemoryStream(); var buffer = new byte[65536]; int count;
        while ((count = gzip.Read(buffer, 0, buffer.Length)) > 0)
        {
            if (target.Length + count > expectedLength) throw new InvalidDataException("حجم جزء البيانات غير مطابق.");
            target.Write(buffer, 0, count);
        }
        var bytes = target.ToArray();
        if (bytes.LongLength != expectedLength || Hash(bytes) != sha) throw new InvalidDataException("فشل التحقق من سلامة جزء البيانات.");
        return JsonNode.Parse(bytes) ?? throw new InvalidDataException("جزء البيانات غير صالح.");
    }
    private static JsonArray ReadPart(SqliteConnection db, SqliteTransaction tx, string sha) => ReadNodePart326(db,tx,sha) as JsonArray ?? throw new InvalidDataException("جزء القائمة غير صالح.");
    // Resolve only the requested small context object, never all historical arrays.
    private static JsonNode? ContextPart326(SqliteConnection db, SqliteTransaction tx, JsonNode? node)
    {
        if(node is JsonObject marker && marker["$schoolPart311"] is JsonValue part)
            return ReadNodePart326(db,tx,Text(part));
        return node;
    }
    private static int IndexCollection(SqliteConnection db, SqliteTransaction tx, JsonNode database, string school, string collection)
    {
        var node = Collection(database, collection);
        var financial=new[]{"invoices","financialVouchers","payments","expenses","salaryTransactions","bookPurchases","openingBalances","v12.journalEntries"}.Contains(collection);
        var yearsNode=Collection(database,"years");
        var projectionContext=ProjectionVersion+"|"+(financial?yearsNode?.ToJsonString(JsonOptions)??"[]":"");
        var signature = Hash(Encoding.UTF8.GetBytes(projectionContext + "|" + (node?.ToJsonString(JsonOptions) ?? "[]")));
        using (var check = Command(db, tx, "SELECT signature FROM query_collections326 WHERE school_id=$s AND collection=$c", ("$s", school), ("$c", collection)))
            if (Convert.ToString(check.ExecuteScalar()) == signature) return 0;
        var yearBounds=new List<(string Id,string Start,string End)>();
        if(financial)
        {
            var years=new JsonArray();
            if(yearsNode is JsonArray inlineYears)foreach(var item in inlineYears)years.Add(item?.DeepClone());
            else if(yearsNode is JsonObject yearsMarker&&yearsMarker["$schoolArray311"] is JsonArray yearParts)
                foreach(var sha in yearParts)foreach(var item in ReadPart(db,tx,Text(sha)))years.Add(item?.DeepClone());
            foreach(var y in years){string start=Value(y,"start"),end=Value(y,"end"),id=Value(y,"id");if(start!=""&&end!=""&&id!="")yearBounds.Add((id,start,end));}
        }
        var previous = new Dictionary<int, string>();
        using (var read = Command(db, tx, "SELECT part_no,sha256 FROM query_parts326 WHERE school_id=$s AND collection=$c", ("$s", school), ("$c", collection)))
        { using var reader = read.ExecuteReader(); while (reader.Read()) previous[reader.GetInt32(0)] = reader.GetString(1); }
        var compressedIds = node is JsonObject marker ? marker["$schoolArray311"] as JsonArray : null;
        var inline = node as JsonArray ?? new JsonArray();
        var parts = compressedIds?.Count ?? (inline.Count + PartSize - 1) / PartSize; var changed = 0;
        for (var part = 0; part < parts; part++)
        {
            JsonArray? values = null; string sha;
            if (compressedIds != null) sha = Text(compressedIds[part]);
            else { values = new JsonArray(); for (var i = part * PartSize; i < Math.Min(inline.Count, (part + 1) * PartSize); i++) values.Add(inline[i]?.DeepClone()); sha = Hash(Encoding.UTF8.GetBytes(values.ToJsonString(JsonOptions))); }
            var projectionHash = Hash(Encoding.UTF8.GetBytes(projectionContext)) + "|" + sha;
            if (previous.TryGetValue(part, out var old) && old == projectionHash) continue;
            values ??= ReadPart(db, tx, sha);
            if (values.Count > PartSize) throw new InvalidDataException("حجم صفحة البيانات غير صالح.");
            using (var remove = Command(db, tx, "DELETE FROM query_records326 WHERE school_id=$s AND collection=$c AND part_no=$p", ("$s", school), ("$c", collection), ("$p", part))) remove.ExecuteNonQuery();
            using var insert = db.CreateCommand(); insert.Transaction = tx;
            var fields = new[] { "school_id","collection","position","part_no","entity_id","year_id","branch_id","student_id","guardian_id","teacher_id","class_id","invoice_id","supplier_id","account_id","updated_at","server_revision","sync_status","operation_id","is_active","is_deleted","status","term","document_date","search_text","sort_name","sort_number","sort_numeric","payload_json","document_type","created_by","student_status","journal_id" };
            insert.CommandText = "INSERT INTO query_records326(" + string.Join(",", fields) + ") VALUES(" + string.Join(",", fields.Select((_, i) => "$p" + i)) + ")";
            for (var i = 0; i < fields.Length; i++) insert.Parameters.AddWithValue("$p" + i, "");
            insert.Prepare();
            for (var offset = 0; offset < values.Count; offset++)
            {
                if (values[offset] is not JsonObject row) continue;
                var status = Value(row, "status"); var date = Value(row, "date","createdAt","at");
                var year = Value(row, "yearId","academicYearId","AcademicYearId","toAcademicYearId","toYearId");
                if(year=="")year=Value(row["after"],"yearId","academicYearId");
                if(year=="")year=Value(row["before"],"yearId","academicYearId");
                if(financial&&year=="")
                {
                    var day=date.Length>10?date[..10]:date;
                    var matches=yearBounds.Where(y=>day!=""&&string.CompareOrdinal(day,y.Start)>=0&&string.CompareOrdinal(day,y.End)<=0).ToArray();
                    if(matches.Length==1)year=matches[0].Id;
                }
                var name = Normalize(Value(row,"fullName","name","title","username","description"));
                var number = Normalize(Value(row,"studentNo","employeeNo","number","code","username","id"));
                var numeric = Regex.Match(number, @"\d+");
                long.TryParse(numeric.Value, NumberStyles.None, CultureInfo.InvariantCulture, out var sortNumber);
                long.TryParse(Value(row,"serverRevision","ServerRevision","revision"), out var revision);
                var deleted = Value(row,"deletedAt","deleted_at") != "" || Text(row["deleted"]) == "true";
                var active = Text(row["active"]) != "false" && !deleted && !new[] {"withdrawn","inactive","cancelled","notCopied","منسحب","غير منسوخ"}.Contains(status);
                var search = Normalize(string.Join(" ", new[] {"fullName","name","title","description","username","studentNo","employeeNo","number","code","registrationNo","enrollmentNo","recordNo","admissionNo","phone","mobile","section","sectionName","note","partyName","studentName","staffName","category","date","reference","nationalId","guardianPhone","userId","userName","table","action","operationId","email","address","relation","jobTitle","specialization"}.Select(key=>Value(row,key))));
                object[] data = { school,collection,part*PartSize+offset,part,Value(row,"id","Id"),year,Value(row,"branchId","BranchId"),Value(row,"studentId","StudentId"),Value(row,"guardianId","GuardianId"),Value(row,"staffId","teacherId","TeacherId"),Value(row,"classId","ClassId"),Value(row,"invoiceId","InvoiceId"),Value(row,"supplierId","SupplierId"),Value(row,"accountId","AccountId"),Value(row,"updatedAt","UpdatedAt","createdAt"),revision,Value(row,"syncStatus","SyncStatus"),Value(row,"operationId","OperationId"),active?1:0,deleted?1:0,status,Value(row,"term"),date,search,name,number,sortNumber,row.ToJsonString(JsonOptions),Value(row,"type","kind"),Value(row,"createdBy"),StudentStatus(status),Value(row,"journalId","entryId") };
                for (var i=0;i<data.Length;i++) insert.Parameters[i].Value=data[i];
                insert.ExecuteNonQuery();
            }
            using var upsert = Command(db,tx,"INSERT INTO query_parts326(school_id,collection,part_no,sha256) VALUES($s,$c,$p,$h) ON CONFLICT(school_id,collection,part_no) DO UPDATE SET sha256=$h",("$s",school),("$c",collection),("$p",part),("$h",projectionHash)); upsert.ExecuteNonQuery(); changed++;
        }
        foreach(var table in new[]{"query_records326","query_parts326"})
        { using var trim = Command(db,tx,"DELETE FROM "+table+" WHERE school_id=$s AND collection=$c AND part_no >= $n",("$s",school),("$c",collection),("$n",parts)); trim.ExecuteNonQuery(); }
        using var finish = Command(db,tx,"INSERT INTO query_collections326(school_id,collection,signature) VALUES($s,$c,$h) ON CONFLICT(school_id,collection) DO UPDATE SET signature=$h",("$s",school),("$c",collection),("$h",signature)); finish.ExecuteNonQuery();
        return changed;
    }

    // Administrative reports only. MainPage and query326.js keep their independent
    // full-school administrator gates; this purpose never authorizes a portal actor.
    private static string AdminListQuery326(SqliteConnection db, SqliteTransaction tx, JsonNode database, JsonObject request, string school, string sequence)
    {
        string purpose=Value(request,"purpose"), collection=Value(request,"collection");
        bool notice=purpose=="notificationAdmin326", period=collection=="attendancePeriods";
        if(notice?collection!="v12.notifications":purpose!="attendanceHistory326"||!new[]{"attendance","attendancePeriods"}.Contains(collection))
            throw new InvalidDataException("نوع قائمة التقرير غير صالح.");
        var changed=0;
        foreach(var key in new[]{collection,"years","classes","students","invoices"})changed+=IndexCollection(db,tx,database,school,key);
        if(notice)foreach(var key in new[]{"v12.readReceipts","users"})changed+=IndexCollection(db,tx,database,school,key);
        else foreach(var key in new[]{"subjects","v12.yearClosings"})changed+=IndexCollection(db,tx,database,school,key);
        const string explicitYear="COALESCE(NULLIF(CAST(json_extract(r.payload_json,'$.yearId') AS TEXT),''),NULLIF(CAST(json_extract(r.payload_json,'$.academicYearId') AS TEXT),''))";
        const string sourceType="CASE (CASE WHEN substr(COALESCE(json_extract(r.payload_json,'$.sourceType'),''),1,4)='v12.' THEN substr(json_extract(r.payload_json,'$.sourceType'),5) ELSE COALESCE(json_extract(r.payload_json,'$.sourceType'),'') END) WHEN 'invoice' THEN 'invoices' WHEN 'invoice250' THEN 'invoices' WHEN 'registrationPeriod' THEN 'registrationPeriods' WHEN 'installmentPlan250' THEN 'installmentPlans' WHEN 'installment250' THEN 'installmentPlans' WHEN 'evaluation250' THEN 'evaluations' ELSE (CASE WHEN substr(COALESCE(json_extract(r.payload_json,'$.sourceType'),''),1,4)='v12.' THEN substr(json_extract(r.payload_json,'$.sourceType'),5) ELSE COALESCE(json_extract(r.payload_json,'$.sourceType'),'') END) END";
        if(notice)
        {
            var sources=new List<string>();
            using(var types=Command(db,tx,"SELECT DISTINCT "+sourceType+" FROM query_records326 r WHERE r.school_id=$s AND r.collection='v12.notifications'",("$s",school)))
            {using var reader=types.ExecuteReader();while(reader.Read())sources.Add(reader.GetString(0));}
            foreach(var type in sources)
            {
                if(!Regex.IsMatch(type,@"^[A-Za-z][A-Za-z0-9]*$")||new[]{"notifications","readReceipts","operationLedger","announcements"}.Contains(type))continue;
                // Index a missing collection as empty as well: a source removed by
                // synchronization must not leave a prior derived year/branch behind.
                foreach(var key in new[]{type,"v12."+type})
                    changed+=IndexCollection(db,tx,database,school,key);
            }
        }
        string Scalar(string sql,params (string,object?)[] args){using var command=Command(db,tx,sql,args);return Convert.ToString(command.ExecuteScalar(),CultureInfo.InvariantCulture)??"";}
        var settings=database["settings"];
        var selected=Value(settings,"academicYearId");
        if(selected=="")selected=Scalar("SELECT entity_id FROM query_records326 WHERE school_id=$s AND collection='years' AND COALESCE(json_extract(payload_json,'$.active'),0)<>0 ORDER BY position LIMIT 1",("$s",school));
        if(!notice&&selected=="")selected=Scalar("SELECT entity_id FROM query_records326 WHERE school_id=$s AND collection='years' ORDER BY position LIMIT 1",("$s",school));
        if(selected==""||Value(request,"yearId")!=""&&Value(request,"yearId")!=selected)throw new InvalidDataException("تغيّرت السنة المختارة أثناء قراءة التقرير.");
        var yearJson=Scalar("SELECT payload_json FROM query_records326 WHERE school_id=$s AND collection='years' AND entity_id=$y ORDER BY position LIMIT 1",("$s",school),("$y",selected));
        var year=yearJson==""?null:JsonNode.Parse(yearJson);
        static bool Truth(JsonNode? n){if(n is null)return false;if(n is JsonValue v){if(v.TryGetValue<bool>(out var b))return b;if(v.TryGetValue<double>(out var d))return d!=0;if(v.TryGetValue<string>(out var t))return t!="";}return true;}
        var closed=Truth(year?["closed"])||Truth(year?["locked"])||Truth(year?["archived"])||(notice?new[]{"closed","archived"}:new[]{"closed","locked","archived","مقفلة","مغلق"}).Contains(Value(year,"status"));
        if(settings?["closedYearIds"] is JsonArray closedIds && closedIds.Any(x=>Text(x)==selected))closed=true;
        if(!notice&&Scalar("SELECT 1 FROM query_records326 WHERE school_id=$s AND collection='v12.yearClosings' AND json_extract(payload_json,'$.fromYearId')=$y AND status='posted' LIMIT 1",("$s",school),("$y",selected))!="")closed=true;
        var cycle=ContextPart326(db,tx,settings?["notificationCycle312"]);var cycleCurrent=Value(cycle,"yearId")==selected;
        var viewer=Value(request,"viewerId");if(notice&&viewer=="")throw new InvalidDataException("تعذر تحديد مستخدم سجل الإشعارات.");
        var notificationViewer=notice?Scalar("SELECT payload_json FROM query_records326 WHERE school_id=$s AND collection='users' AND entity_id=$u ORDER BY position LIMIT 1",("$s",school),("$u",viewer)):"";
        var hideGradePublications=notificationViewer!=""&&SystemNotificationAdministrator326(JsonNode.Parse(notificationViewer));
        var parameters=new List<(string,object?)>{("$school",school),("$collection",collection),("$year",selected),("$viewer",viewer),("$closed",closed?1:0),("$cycle",cycleCurrent?1:0),("$cycleAt",Value(cycle,"startedAt")),("$cutoff",Value(settings,"notificationClearedBefore312")),("$now",DateTimeOffset.UtcNow.ToUnixTimeMilliseconds())};
        string Field(string alias,string field)=>"COALESCE(CAST(json_extract("+alias+".payload_json,'$."+field+"') AS TEXT),'')";
        string Name(string table,string id,bool alive=false,string order="ASC")=>"(SELECT NULLIF(json_extract(n.payload_json,'$.name'),'') FROM query_records326 n WHERE n.school_id=r.school_id AND n.collection='"+table+"' AND n.entity_id="+id+(alive?" AND json_type(n.payload_json,'$.active') IS NOT 'false' AND COALESCE(json_extract(n.payload_json,'$.deletedAt'),'')=''":"")+" ORDER BY n.position "+order+" LIMIT 1)";
        var classId=notice?"r.class_id":"COALESCE(NULLIF(r.class_id,''),NULLIF(json_extract(r.payload_json,'$.classroomId'),''),'')";
        var clsYear="(SELECT COALESCE(NULLIF(CAST(json_extract(c.payload_json,'$.yearId') AS TEXT),''),NULLIF(CAST(json_extract(c.payload_json,'$.academicYearId') AS TEXT),'')) FROM query_records326 c WHERE c.school_id=r.school_id AND c.collection='classes' AND c.entity_id="+classId+" ORDER BY c.position "+(notice?"DESC":"ASC")+" LIMIT 1)";
        var invYear="(SELECT NULLIF(CAST(json_extract(i.payload_json,'$.yearId') AS TEXT),'') FROM query_records326 i WHERE i.school_id=r.school_id AND i.collection='invoices' AND i.entity_id=r.invoice_id ORDER BY i.position LIMIT 1)";
        var day=notice?"substr(COALESCE(NULLIF(json_extract(r.payload_json,'$.date'),''),json_extract(r.payload_json,'$.createdAt'),''),1,10)":"substr(COALESCE(NULLIF(json_extract(r.payload_json,'$.date'),''),json_extract(r.payload_json,'$.transactionDate'),''),1,10)";
        var dateYear="(SELECT y.entity_id FROM query_records326 y WHERE y.school_id=r.school_id AND y.collection='years' AND "+day+" GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]' AND COALESCE(json_extract(y.payload_json,'$.start'),'')<>'' AND COALESCE(json_extract(y.payload_json,'$.end'),'')<>'' AND json_extract(y.payload_json,'$.start')<="+day+" AND "+day+"<=json_extract(y.payload_json,'$.end') ORDER BY y.position LIMIT 1)";
        var sourceYear="(SELECT COALESCE(NULLIF(CAST(json_extract(s.payload_json,'$.yearId') AS TEXT),''),NULLIF(CAST(json_extract(s.payload_json,'$.academicYearId') AS TEXT),'')) FROM query_records326 s WHERE s.school_id=r.school_id AND (s.collection="+sourceType+" OR s.collection='v12.'||("+sourceType+")) AND "+sourceType+" NOT IN ('notifications','readReceipts','operationLedger','announcements') AND s.entity_id="+Field("r","sourceId")+" AND COALESCE(NULLIF(json_extract(s.payload_json,'$.yearId'),''),NULLIF(json_extract(s.payload_json,'$.academicYearId'),'')) IS NOT NULL ORDER BY CASE WHEN s.collection LIKE 'v12.%' THEN 1 ELSE 0 END DESC,s.position DESC LIMIT 1)";
        var created=Field("r","createdAt");
        var effectiveYear="COALESCE("+explicitYear+","+(notice?sourceYear+",":"")+clsYear+","+invYear+","+(notice?"CASE WHEN $cycle=1 AND "+created+"<>'' AND school_time326("+created+")>=school_time326($cycleAt) THEN $year END,":"")+dateYear+",'')";
        var sourceBranch="(SELECT NULLIF(s.branch_id,'') FROM query_records326 s WHERE s.school_id=r.school_id AND (s.collection="+sourceType+" OR s.collection='v12.'||("+sourceType+")) AND "+sourceType+" NOT IN ('notifications','readReceipts','operationLedger','announcements') AND s.entity_id="+Field("r","sourceId")+" ORDER BY CASE WHEN s.collection LIKE 'v12.%' THEN 1 ELSE 0 END DESC,s.position DESC LIMIT 1)";
        var effectiveBranch="COALESCE(NULLIF(r.branch_id,''),"+(notice?sourceBranch+",":"")+"(SELECT NULLIF(c.branch_id,'') FROM query_records326 c WHERE c.school_id=r.school_id AND c.collection='classes' AND c.entity_id="+classId+" ORDER BY c.position LIMIT 1),"+(notice?"(SELECT NULLIF(i.branch_id,'') FROM query_records326 i WHERE i.school_id=r.school_id AND i.collection='invoices' AND i.entity_id=r.invoice_id ORDER BY i.position LIMIT 1),":"")+"(SELECT NULLIF(s.branch_id,'') FROM query_records326 s WHERE s.school_id=r.school_id AND s.collection='students' AND s.entity_id=r.student_id ORDER BY s.position LIMIT 1),"+(notice?"(SELECT NULLIF(u.branch_id,'') FROM query_records326 u WHERE u.school_id=r.school_id AND u.collection='users' AND u.entity_id="+Field("r","userId")+" ORDER BY u.position LIMIT 1),":"")+"'')";
        var target="CASE "+Field("r","audience")+" WHEN 'all' THEN 'الجميع' WHEN 'parents' THEN 'أولياء الأمور' WHEN 'staff' THEN 'الموظفون' WHEN 'accountants' THEN 'المحاسبون' WHEN 'class' THEN 'فصل: '||COALESCE("+Name("classes","r.class_id")+",r.class_id) WHEN 'student' THEN 'طالب: '||COALESCE("+Name("students","r.student_id",true)+",r.student_id) WHEN 'user' THEN 'مستخدم: '||COALESCE("+Name("users",Field("r","userId"),true)+","+Field("r","userId")+") ELSE CAST(COALESCE(json_array_length(r.payload_json,'$.recipients'),0) AS TEXT)||' مستلم' END";
        var studentName="COALESCE((SELECT COALESCE(NULLIF(json_extract(s.payload_json,'$.fullName'),''),NULLIF(json_extract(s.payload_json,'$.name'),''),NULLIF(json_extract(s.payload_json,'$.username'),'')) FROM query_records326 s WHERE s.school_id=r.school_id AND s.collection='students' AND s.entity_id=r.student_id ORDER BY s.position LIMIT 1),'')";
        var className="COALESCE("+Name("classes",classId)+",'')";var subjectName="COALESCE("+Name("subjects",Field("r","subjectId"))+",'')";
        var conditions=new List<string>{"r.school_id=$school","r.collection=$collection"};
        if(notice)
        {
            conditions.Add("json_type(r.payload_json,'$.active') IS NOT 'false' AND COALESCE(json_extract(r.payload_json,'$.deletedAt'),'')='' AND COALESCE(json_extract(r.payload_json,'$.cancelledAt'),'')=''");
            conditions.Add("NOT EXISTS(SELECT 1 FROM query_records326 rr WHERE rr.school_id=r.school_id AND rr.collection='v12.readReceipts' AND CAST(json_extract(rr.payload_json,'$.userId') AS TEXT)=$viewer AND json_extract(rr.payload_json,'$.noticeKey')='n:'||r.entity_id AND COALESCE(json_extract(rr.payload_json,'$.dismissedAt'),'')<>'')");
            if(hideGradePublications)conditions.Add("NOT ("+Field("r","type")+"='grade_publication404' OR COALESCE(json_type(r.payload_json,'$.gradePublication427'),'')='true' OR ("+Field("r","workflowAction326")+"='publish' AND ("+Field("r","type")+"='grade_workflow' OR "+sourceType+"='gradeSubmissions')))");
            // Match the shared inbox predicate without hiding another administrator's
            // financial notices or historic records that have no recorded creator.
            if(hideGradePublications)conditions.Add("NOT ("+Field("r","createdBy")+"=$viewer AND (COALESCE(json_extract(r.payload_json,'$.invoiceId'),'') NOT IN ('',0) OR COALESCE(json_extract(r.payload_json,'$.sourceFinancialId'),'') NOT IN ('',0) OR "+Field("r","sourceType")+" IN ('invoice','invoices','invoice250','installmentPlan250','installment250','payments','financialVouchers') OR "+Field("r","type")+" IN ('invoice','installment','installmentDue','تحديث مالي')))");
        }
        else
        {
            conditions.Add("$closed=0 AND EXISTS(SELECT 1 FROM query_records326 s WHERE s.school_id=r.school_id AND s.collection='students' AND s.entity_id=r.student_id)");
            if(period)conditions.Add("COALESCE(json_extract(r.payload_json,'$.submitted'),0)<>0");
        }
        string projection=notice?target+" AS target_label,school_time326("+Field("r","scheduledAt")+")>$now AS scheduled,":studentName+" AS student_name,"+className+" AS class_name,"+subjectName+" AS subject_name,";
        var cte="WITH base AS (SELECT r.*,"+projection+effectiveYear+" AS effective_year,"+effectiveBranch+" AS effective_branch,"+day+" AS day FROM query_records326 r WHERE "+string.Join(" AND ",conditions)+"), scoped AS (SELECT * FROM base r WHERE ";
        var filters=new List<string>();
        if(notice)filters.Add("("+Field("r","sourceType")+"='systemUpdate250' OR "+Field("r","type")+"='appUpdate' OR ($closed=0 AND (effective_year='' OR effective_year=$year) AND ($cutoff='' OR ("+created+"<>'' AND school_time326("+created+")>school_time326($cutoff))) AND ($cycle=0 OR effective_year<>'' OR ("+created+"<>'' AND school_time326("+created+")>=school_time326($cycleAt)))))");
        else filters.Add("(effective_year='' OR effective_year=$year)");
        var branch=Value(request,"branchId");if(branch!=""&&branch!="*"){filters.Add(notice?"(effective_branch='' OR effective_branch=$branch)":"effective_branch=$branch");parameters.Add(("$branch",branch));}
        foreach(var (key,column) in new[]{("classId","class_id"),("studentId","student_id"),("status","status"),("term","term")})if(Value(request,key)!=""){filters.Add(column+"=$"+key);parameters.Add(("$"+key,Value(request,key)));}
        if(Value(request,"subjectId")!=""){filters.Add(Field("r","subjectId")+"=$subject");parameters.Add(("$subject",Value(request,"subjectId")));}
        if(Value(request,"period")!=""){if(!int.TryParse(Value(request,"period"),out var periodNumber)||periodNumber<1||periodNumber>100)throw new InvalidDataException("رقم الحصة غير صالح.");filters.Add("CAST(json_extract(r.payload_json,'$.period') AS INTEGER)=$period");parameters.Add(("$period",periodNumber));}
        foreach(var (key,sign) in new[]{("dateFrom",">="),("dateTo","<=")})if(Value(request,key)!=""){if(!DateOnly.TryParseExact(Value(request,key),"yyyy-MM-dd",CultureInfo.InvariantCulture,DateTimeStyles.None,out _))throw new InvalidDataException("تاريخ التصفية غير صالح.");filters.Add("day"+sign+"$"+key);parameters.Add(("$"+key,Value(request,key)));}
        var query=Normalize(Value(request,"query"));if(query!="")
        {
            var fields=notice?string.Join("||' '||",new[]{Field("r","title"),Field("r","body"),Field("r","message"),Field("r","type"),"target_label"}):"student_name||' '||class_name||' '||subject_name||' '||"+Field("r","note")+"||' '||status";
            filters.Add("instr(school_normalize326("+fields+"),$query)>0");parameters.Add(("$query",query));
        }
        cte+=string.Join(" AND ",filters)+") ";
        long total,scheduled=0;
        using(var count=Command(db,tx,cte+"SELECT count(*)"+(notice?",COALESCE(sum(scheduled),0)":"")+" FROM scoped",parameters.ToArray())){using var reader=count.ExecuteReader();reader.Read();total=reader.GetInt64(0);if(notice)scheduled=reader.GetInt64(1);}
        int.TryParse(Value(request,"limit"),out var limit);limit=Math.Clamp(limit==0?40:limit,1,200);int.TryParse(Value(request,"offset"),out var offset);offset=Math.Max(0,offset);if(total>0&&offset>=total)offset=(int)((total-1)/limit)*limit;
        parameters.Add(("$limit",limit));parameters.Add(("$offset",offset));
        var order=notice?(Value(request,"sort")=="name-asc"?"sort_name COLLATE SCHOOL_AR_NUM326 ASC":Value(request,"sort")=="name-desc"?"sort_name COLLATE SCHOOL_AR_NUM326 DESC":Field("r","createdAt")+" DESC"):"day DESC,CAST(json_extract(r.payload_json,'$.period') AS INTEGER),entity_id";
        var extras=notice?"target_label,(SELECT count(DISTINCT user_id) FROM (SELECT COALESCE(CAST(json_extract(rr.payload_json,'$.userId') AS TEXT),'undefined') AS user_id FROM query_records326 rr INDEXED BY ix_query326_notice_read WHERE rr.school_id=r.school_id AND rr.collection='v12.readReceipts' AND CAST(json_extract(rr.payload_json,'$.notificationId') AS TEXT)=r.entity_id UNION ALL SELECT COALESCE(CAST(json_extract(rr.payload_json,'$.userId') AS TEXT),'undefined') AS user_id FROM query_records326 rr INDEXED BY ix_query326_notice_key WHERE rr.school_id=r.school_id AND rr.collection='v12.readReceipts' AND json_extract(rr.payload_json,'$.noticeKey')='n:'||r.entity_id))":"student_name,class_name,subject_name";
        var result=new JsonArray();
        using(var rows=Command(db,tx,cte+"SELECT payload_json,"+extras+" FROM scoped r ORDER BY "+order+",position LIMIT $limit OFFSET $offset",parameters.ToArray()))
        {using var reader=rows.ExecuteReader();while(reader.Read()){var row=(JsonObject)JsonNode.Parse(reader.GetString(0))!;row["_query326"]=notice?new JsonObject{["targetLabel"]=reader.GetString(1),["readCount"]=reader.GetInt64(2)}:new JsonObject{["studentName"]=reader.GetString(1),["className"]=reader.GetString(2),["subjectName"]=reader.GetString(3)};result.Add(row);}}
        tx.Commit();
        return new JsonObject{["ok"]=true,["rows"]=result,["total"]=total,["activeTotal"]=total,["scheduledTotal"]=scheduled,["offset"]=offset,["limit"]=limit,["sequence"]=sequence,["schoolId"]=school,["yearId"]=selected,["indexedParts"]=changed,["source"]="sqlite326"}.ToJsonString(JsonOptions);
    }

    // Catalog masters and operational stock have separate definitions. In particular,
    // physical books include receipts; sellable books deduct max(invoice,delivery)
    // per student/year, whereas the inventory screen deducts explicit reservations.
    private static string InventoryCatalogQuery326(SqliteConnection db, SqliteTransaction tx, JsonNode database, JsonObject request, string school, string sequence)
    {
        bool books=Value(request,"purpose")=="bookCatalog326";
        if(Value(request,"collection")!="schoolBooks")throw new InvalidDataException("نوع كتالوج المخزون غير صالح.");
        string kind=Value(request,"itemType");
        if(kind!=""&&!new[]{"book","supply"}.Contains(kind)||books&&kind=="supply")throw new InvalidDataException("نوع الصنف غير صالح.");
        var deps=new[]{"schoolBooks","schoolSupplies","schoolWarehouses","classes","subjects","inventoryPolicies292","bookPurchases","stockTransfers","stockAdjustments","inventoryMovements292","invoices","bookDistributions","supplyMovements","inventoryReservations292"};
        var changed=0;foreach(var key in deps)changed+=IndexCollection(db,tx,database,school,key);
        var settings=database["settings"];
        var current=Value(settings,"academicYearId");
        var cfg=ContextPart326(db,tx,settings?["inventoryManagement292"]);
        double reorder=5; if(double.TryParse(Value(cfg,"defaultReorderLevel"),NumberStyles.Any,CultureInfo.InvariantCulture,out var configured))reorder=configured;
        using(var policy=Command(db,tx,"SELECT payload_json FROM query_records326 WHERE school_id=$s AND collection='inventoryPolicies292' AND entity_id='INV-POLICY-292' AND COALESCE(json_extract(payload_json,'$.active'),1)<>0 ORDER BY position LIMIT 1",("$s",school)))
        {
            if(policy.ExecuteScalar() is string text){var saved=JsonNode.Parse(text);if(string.CompareOrdinal(Value(saved,"updatedAt"),Value(cfg,"updatedAt"))>0 && double.TryParse(Value(saved,"defaultReorderLevel"),NumberStyles.Any,CultureInfo.InvariantCulture,out var amount))reorder=amount;}
        }
        string E(string a)=>$"COALESCE(json_extract({a}.payload_json,'$.active'),1)<>0 AND COALESCE(json_extract({a}.payload_json,'$.deletedAt'),'')='' AND COALESCE(json_extract({a}.payload_json,'$.cancelled'),0)=0 AND COALESCE(json_extract({a}.payload_json,'$.status'),'')<>'cancelled'";
        string I(string a)=>$"COALESCE(json_extract({a}.payload_json,'$.active'),1)<>0 AND COALESCE(json_extract({a}.payload_json,'$.deletedAt'),'')='' AND COALESCE(json_extract({a}.payload_json,'$.cancelledAt'),'')='' AND lower(COALESCE(json_extract({a}.payload_json,'$.status'),'')) NOT IN ('cancelled','deleted','rejected','void')";
        string J(string a,string key)=>$"json_extract({a}.payload_json,'$.{key}')";
        string T(string a,string key)=>$"COALESCE(CAST({J(a,key)} AS TEXT),'')";
        string N(string a,string key)=>$"COALESCE(CAST({J(a,key)} AS REAL),0)";
        // Cache a derived balance projection. It is invalidated by every input page
        // signature, including removed collections and the legacy year fallback.
        using(var schema=Command(db,tx,@"CREATE TABLE IF NOT EXISTS query_inventory326(school_id TEXT NOT NULL,item_type TEXT NOT NULL,item_id TEXT NOT NULL,warehouse_id TEXT NOT NULL,physical REAL NOT NULL,book_available REAL NOT NULL,reserved REAL NOT NULL,PRIMARY KEY(school_id,item_type,item_id,warehouse_id)); CREATE TABLE IF NOT EXISTS query_inventory_signature326(school_id TEXT PRIMARY KEY,signature TEXT NOT NULL);"))schema.ExecuteNonQuery();
        var signatures=new StringBuilder("stock-v2-id-text|").Append(current);
        using(var sig=Command(db,tx,"SELECT collection,signature FROM query_collections326 WHERE school_id=$s AND collection IN ('bookPurchases','stockTransfers','stockAdjustments','inventoryMovements292','invoices','bookDistributions','supplyMovements','inventoryReservations292') ORDER BY collection",("$s",school)))
        {using var reader=sig.ExecuteReader();while(reader.Read())signatures.Append('|').Append(reader.GetString(0)).Append(':').Append(reader.GetString(1));}
        var signature=Hash(Encoding.UTF8.GetBytes(signatures.ToString()));string oldSignature;
        using(var old=Command(db,tx,"SELECT signature FROM query_inventory_signature326 WHERE school_id=$s",("$s",school)))oldSignature=Convert.ToString(old.ExecuteScalar())??"";
        if(oldSignature!=signature)
        {
            var transferBook=$"COALESCE(NULLIF({T("r","bookId")},''),CASE WHEN {T("r","itemType")}='book' THEN {T("r","itemId")} ELSE '' END)";
            string transferAllowed=$"{E("r")} AND lower({T("r","status")}) NOT IN ('draft','requested','pending','approved','rejected') AND {transferBook}<>''";
            string supplyAllowed=$"{I("r")} AND {T("r","itemType")}='supply' AND lower({T("r","status")}) NOT IN ('draft','requested','pending','approved','rejected','cancelled','canceled')";
            string year=$"COALESCE(CAST({J("r","yearId")} AS TEXT),$year)";
            // bucket: 0 physical book receipts; 1 supply legacy; 2 supply posted;
            // 3 inventory reservation; 4 sellable book adjustment.
            var sql=$@"WITH base AS MATERIALIZED(SELECT * FROM query_records326 WHERE school_id=$s),
 deliveries AS(SELECT {T("r","bookId")} item,{T("r","warehouseId")} wh,{year} yr,{T("r","studentId")} student,0 reserved,1 received FROM base r WHERE r.collection='bookDistributions' AND COALESCE({J("r","deletedAt")},'')='' AND {J("r","received")}=1
 UNION ALL SELECT COALESCE(CAST(json_extract(l.value,'$.bookId') AS TEXT),''),COALESCE(CAST(json_extract(l.value,'$.warehouseId') AS TEXT),''),{year},{T("r","studentId")},COALESCE(CAST(json_extract(l.value,'$.quantity') AS REAL),0),0 FROM base r,json_each(r.payload_json,'$.items') l WHERE r.collection='invoices' AND {E("r")} AND json_extract(l.value,'$.type')='book'),
 delivery_totals AS(SELECT item,wh,yr,student,sum(reserved) reserved,sum(received) received FROM deliveries GROUP BY item,wh,yr,student),
 events AS(
 SELECT 'book' kind,COALESCE(CAST(json_extract(l.value,'$.bookId') AS TEXT),'') item,{T("r","warehouseId")} wh,0 bucket,COALESCE(CAST(json_extract(l.value,'$.quantity') AS REAL),0) qty FROM base r,json_each(r.payload_json,'$.lines') l WHERE r.collection='bookPurchases' AND {E("r")} AND {T("r","inventorySource")}<>'goodsReceipt'
 UNION ALL SELECT 'book',{transferBook},{T("r","fromId")},0,-{N("r","quantity")} FROM base r WHERE r.collection='stockTransfers' AND {transferAllowed}
 UNION ALL SELECT 'book',{transferBook},{T("r","toId")},0,{N("r","quantity")} FROM base r WHERE r.collection='stockTransfers' AND {transferAllowed} AND lower({T("r","status")}) NOT IN ('in_transit','sent','بالطريق')
 UNION ALL SELECT 'book',{T("r","bookId")},{T("r","warehouseId")},0,{N("r","quantity")} FROM base r WHERE r.collection='stockAdjustments' AND {E("r")}
 UNION ALL SELECT 'book',{T("r","itemId")},{T("r","warehouseId")},0,{N("r","signedQuantity")} FROM base r WHERE r.collection='inventoryMovements292' AND {E("r")} AND {T("r","status")}='posted' AND {T("r","itemType")}='book'
 UNION ALL SELECT 'book',item,wh,0,-received FROM delivery_totals
 UNION ALL SELECT 'book',item,wh,4,received-max(reserved,received) FROM delivery_totals
 UNION ALL SELECT 'supply',COALESCE(NULLIF({T("r","itemId")},''),{T("r","supplyId")}),COALESCE(NULLIF({T("r","warehouseId")},''),{T("r","storeId")}),1,COALESCE(CAST({J("r","signedQuantity")} AS REAL),{N("r","quantity")}) FROM base r WHERE r.collection='supplyMovements' AND {I("r")}
 UNION ALL SELECT 'supply',COALESCE(NULLIF({T("r","itemId")},''),{T("r","supplyId")}),{T("r","fromId")},1,-{N("r","quantity")} FROM base r WHERE r.collection='stockTransfers' AND {supplyAllowed}
 UNION ALL SELECT 'supply',COALESCE(NULLIF({T("r","itemId")},''),{T("r","supplyId")}),{T("r","toId")},1,{N("r","quantity")} FROM base r WHERE r.collection='stockTransfers' AND {supplyAllowed} AND {T("r","fromId")}<>{T("r","toId")} AND lower({T("r","status")}) NOT IN ('in_transit','sent','بالطريق')
 UNION ALL SELECT 'supply',COALESCE(NULLIF({T("r","itemId")},''),{T("r","supplyId")}),{T("r","warehouseId")},2,{N("r","signedQuantity")} FROM base r WHERE r.collection='inventoryMovements292' AND {I("r")} AND {T("r","status")}='posted' AND {T("r","itemType")}='supply'
 UNION ALL SELECT {T("r","itemType")},{T("r","itemId")},{T("r","warehouseId")},3,{N("r","quantity")}-{N("r","consumedQuantity")} FROM base r WHERE r.collection='inventoryReservations292' AND {I("r")} AND {T("r","status")} IN ('active','approved')
 ), totals AS(SELECT kind,item,wh,sum(CASE WHEN bucket=0 THEN qty ELSE 0 END) book,sum(CASE WHEN bucket=1 THEN qty ELSE 0 END) legacy,sum(CASE WHEN bucket=2 THEN qty ELSE 0 END) movement,sum(CASE WHEN bucket=3 THEN qty ELSE 0 END) held,sum(CASE WHEN bucket=4 THEN qty ELSE 0 END) sell FROM events GROUP BY kind,item,wh)
 INSERT INTO query_inventory326 SELECT $s,kind,item,wh,CASE WHEN kind='book' THEN book ELSE school_round326(school_round326(legacy)+school_round326(movement)) END,book+sell,school_round326(held) FROM totals";
            using(var clear=Command(db,tx,"DELETE FROM query_inventory326 WHERE school_id=$s",("$s",school)))clear.ExecuteNonQuery();
            using(var populate=Command(db,tx,sql,("$s",school),("$year",current)))populate.ExecuteNonQuery();
            using(var remember=Command(db,tx,"INSERT INTO query_inventory_signature326 VALUES($s,$h) ON CONFLICT(school_id) DO UPDATE SET signature=$h",("$s",school),("$h",signature)))remember.ExecuteNonQuery();
        }
        string warehouse=Value(request,"warehouseId"),branch=Value(request,"branchId"),query=Value(request,"query");
        var args=new List<(string,object?)>{("$s",school),("$warehouse",warehouse),("$branch",branch),("$q",query),("$class",Value(request,"classId")),("$subject",Value(request,"subjectId")),("$category",Value(request,"categoryId")),("$kind",kind),("$reorder",reorder)};
        var predicate=books?E("r"):I("r");
        var warehousePredicate=books?E("w"):I("w");
        // A ready-uniform grade policy is a fee description, not a selectable SKU.
        // Keep policies with projected stock/reservation history visible for audit,
        // including a zero balance after a return. Use the indexed projection rather
        // than scanning the movement ledger for every catalog page.
        const string uniformPolicyCatalog735 = @" AND (r.collection<>'schoolSupplies'
 OR COALESCE(json_extract(r.payload_json,'$.type'),'')<>'uniform'
 OR COALESCE(CAST(json_extract(r.payload_json,'$.uniformGradeId571') AS TEXT),'')=''
 OR COALESCE(json_extract(r.payload_json,'$.uniformSupplyMode671'),'')<>'readyPurchase'
 OR COALESCE(json_type(r.payload_json,'$.uniformComponents734'),'')<>'array'
 OR EXISTS(SELECT 1 FROM query_inventory326 history735 WHERE history735.school_id=$s AND history735.item_type='supply' AND history735.item_id=r.entity_id))";
        if(!books)predicate+=uniformPolicyCatalog735;
        var cte=$@"WITH warehouses AS(SELECT entity_id FROM query_records326 w WHERE w.school_id=$s AND w.collection='schoolWarehouses' AND {warehousePredicate} AND ($warehouse='' OR w.entity_id=$warehouse) "+(books?"":$"AND ($warehouse<>'' OR $branch='' OR {T("w","branchId")}='' OR {T("w","branchId")}=$branch)")+$@"),
 balances AS(SELECT b.item_type,b.item_id,sum("+(books?"b.physical":"school_round326(b.physical)")+@") physical,sum(b.book_available) sellable,sum(b.reserved) reserved FROM query_inventory326 b JOIN warehouses w ON w.entity_id=b.warehouse_id WHERE b.school_id=$s GROUP BY b.item_type,b.item_id),
 catalog AS(SELECT r.*,CASE WHEN collection='schoolBooks' THEN 'book' ELSE 'supply' END item_type FROM query_records326 r WHERE r.school_id=$s AND r.collection IN "+(books?"('schoolBooks')":"('schoolBooks','schoolSupplies')")+$@" AND {predicate} AND ($class='' OR r.class_id=$class) AND ($subject='' OR {T("r","subjectId")}=$subject) AND ($category='' OR {T("r","categoryId")}=$category)),
 scoped AS(SELECT r.*,COALESCE(b.physical,0) physical,COALESCE(b.sellable,0) sellable,COALESCE(b.reserved,0) reserved FROM catalog r LEFT JOIN balances b ON b.item_type=r.item_type AND b.item_id=r.entity_id WHERE ($kind='' OR r.item_type=$kind) AND ($q='' OR instr(school_inventory_normalize326(COALESCE(NULLIF({T("r","name")},''),NULLIF({T("r","title")},''),r.entity_id)||' '||COALESCE(NULLIF({T("r","sku")},''),{T("r","code")})||' '||{T("r","barcode")}||' '||{T("r","size")}||' '||{T("r","color")}),school_inventory_normalize326($q))>0)) ";
        long total;double physicalTotal,availableTotal;using(var count=Command(db,tx,cte+"SELECT count(*),COALESCE(sum(physical),0),COALESCE(sum("+(books?"sellable":"physical-reserved")+"),0) FROM scoped",args.ToArray())){using var reader=count.ExecuteReader();reader.Read();total=reader.GetInt64(0);physicalTotal=reader.GetDouble(1);availableTotal=reader.GetDouble(2);}
        long lowStock=0,warehouseCount=0;double.TryParse(Value(settings,"stockLowThreshold"),NumberStyles.Any,CultureInfo.InvariantCulture,out var threshold);threshold=Math.Max(0,threshold);
        if(books){args.Add(("$low",threshold));using(var metrics=Command(db,tx,cte+"SELECT (SELECT count(*) FROM warehouses),(SELECT count(*) FROM scoped r CROSS JOIN warehouses w LEFT JOIN query_inventory326 b ON b.school_id=$s AND b.item_type='book' AND b.item_id=r.entity_id AND b.warehouse_id=w.entity_id WHERE COALESCE(b.book_available,0)<=$low)",args.ToArray())){using var r=metrics.ExecuteReader();r.Read();warehouseCount=r.GetInt64(0);lowStock=r.GetInt64(1);}}
        int.TryParse(Value(request,"limit"),out var limit);limit=Math.Clamp(limit==0?40:limit,1,200);int.TryParse(Value(request,"offset"),out var offset);offset=Math.Max(0,offset);if(total>0&&offset>=total)offset=(int)((total-1)/limit)*limit;
        args.Add(("$limit",limit));args.Add(("$offset",offset));var result=new JsonArray();
        using(var command=Command(db,tx,cte+"SELECT payload_json,item_type,physical,sellable,reserved FROM scoped ORDER BY CASE WHEN item_type='book' THEN 0 ELSE 1 END,position LIMIT $limit OFFSET $offset",args.ToArray()))
        {using var reader=command.ExecuteReader();while(reader.Read()){var row=(JsonObject)JsonNode.Parse(reader.GetString(0))!;row["_query326"]=new JsonObject{["itemType"]=reader.GetString(1),["physical"]=reader.GetDouble(2),["bookAvailable"]=reader.GetDouble(3),["reserved"]=reader.GetDouble(4),["defaultReorderLevel"]=reorder};result.Add(row);}}
        tx.Commit();return new JsonObject{["ok"]=true,["rows"]=result,["total"]=total,["physicalTotal"]=physicalTotal,["availableTotal"]=availableTotal,["warehouseTotal"]=warehouseCount,["lowStockCount"]=lowStock,["lowStockThreshold"]=threshold,["offset"]=offset,["limit"]=limit,["sequence"]=sequence,["schoolId"]=school,["yearId"]=Value(request,"yearId"),["indexedParts"]=changed,["balanceCacheReused"]=oldSignature==signature,["source"]="sqlite326"}.ToJsonString(JsonOptions);
    }
    // The current administrative home has legacy whole-school counters. Preserve
    // its year/null and status rules exactly; registration/promotion remains with
    // its policy-aware core until a separate verified aggregate contract exists.
    // Dashboard uses the same per-invoice outstanding calculation as the
    // browser's SchoolFinanceCore. Read the committed indexed records, not
    // unallocated receipts; currency conversion follows accounting-v56-core.
    private static JsonObject DashboardReceivables575(SqliteConnection db, SqliteTransaction tx, JsonNode database, string school, string year)
    {
        static double Num(JsonNode? node)
        {
            if (node is JsonValue v && v.TryGetValue<bool>(out var yes)) return yes ? 1 : 0;
            return double.TryParse(Text(node), NumberStyles.Float, CultureInfo.InvariantCulture, out var number) && double.IsFinite(number) ? number : 0;
        }
        static double Round(double value) => Math.Floor(value * 100 + 0.5) / 100;
        static bool Flag(JsonNode? node, bool expected) => node is JsonValue v && v.TryGetValue<bool>(out var yes) && yes == expected;
        var rates = new Dictionary<string,double>(StringComparer.OrdinalIgnoreCase);
        using (var command = Command(db,tx,"SELECT payload_json FROM query_records326 WHERE school_id=$s AND collection='currencies' ORDER BY position",("$s",school)))
        using (var reader = command.ExecuteReader())
            while (reader.Read())
            {
                var row = JsonNode.Parse(reader.GetString(0));
                var code = Value(row,"code","id"); var rate = Num(row?["rate"]);
                if (rate == 0) rate = (Num(row?["buyRate"]) + Num(row?["sellRate"])) / 2;
                if (code.Length > 0) rates.TryAdd(code, rate == 0 ? 1 : rate);
            }
        var baseCurrency = Value(database["settings"],"baseCurrency"); if (baseCurrency.Length == 0) baseCurrency = "YER";
        double Rate(string code) => rates.TryGetValue(code, out var rate) ? rate : 1;
        double Base(JsonNode row, double amount)
        {
            var currency = Value(row,"currency");
            if (currency.Length == 0 || currency.Equals(baseCurrency,StringComparison.OrdinalIgnoreCase)) return Round(amount);
            var fixedRate = Num(row["baseExchangeRate"] ?? row["exchangeRate"]);
            return Round(fixedRate > 0 ? amount * fixedRate : amount * Rate(currency) / Rate(baseCurrency));
        }
        double billed = 0, invoicePaid = 0, due = 0;
        using (var command = Command(db,tx,"SELECT payload_json FROM query_records326 WHERE school_id=$s AND collection='invoices' ORDER BY position",("$s",school)))
        using (var reader = command.ExecuteReader())
            while (reader.Read())
            {
                var row = JsonNode.Parse(reader.GetString(0));
                if (row is not JsonObject || Flag(row["active"],false) || Flag(row["cancelled"],true) ||
                    Value(row,"deletedAt","cancelledAt","canceledAt").Length != 0 ||
                    new[]{"cancelled","canceled","voided","deleted","ملغى","ملغي","ملغاة","محذوف"}.Contains(Value(row,"status").Trim().ToLowerInvariant()) ||
                    year.Length > 0 && row["yearId"] is not null && Text(row["yearId"]) != year) continue;
                var total = Num(row["total"] ?? row["grandTotal"] ?? row["netTotal"] ?? row["net"] ?? row["amount"]);
                var paid = Num(row["paid"]);
                billed += Base(row,total); invoicePaid += Base(row,paid);
                due += Base(row,Math.Max(0,Round(total-paid)));
            }
        return new JsonObject { ["billed"]=Round(billed), ["invoicePaid"]=Round(invoicePaid), ["due"]=Round(due) };
    }

    private static string DashboardHomeQuery326(SqliteConnection db, SqliteTransaction tx, JsonNode database, JsonObject request, string school, string sequence)
    {
        if(Value(request,"collection")!="students")throw new InvalidDataException("نوع ملخص الإدارة غير صالح.");
        var today=Value(request,"today");if(!Regex.IsMatch(today,@"^\d{4}-\d{2}-\d{2}$"))throw new InvalidDataException("تاريخ الملخص غير صالح.");
        var year=Value(request,"yearId");if(year=="*")throw new InvalidDataException("حدد سنة الملخص.");
        var changed=0;foreach(var key in new[]{"staff","users","grades","attendance","schoolBooks","schoolSupplies","buses","invoices","payments","currencies"})changed+=IndexCollection(db,tx,database,school,key);
        const string alive="COALESCE(json_extract(payload_json,'$.deletedAt'),'')=''";
        const string active=alive+" AND COALESCE(json_extract(payload_json,'$.active'),1)<>0";
        const string inYear="($year='' OR json_extract(payload_json,'$.yearId') IS NULL OR CAST(json_extract(payload_json,'$.yearId') AS TEXT)=$year)";
        string Count(string collections,string filter)=>$"(SELECT count(*) FROM query_records326 WHERE school_id=$s AND collection IN ({collections}) AND {filter})";
        string Sum(string collection,string fields)=>$"(SELECT COALESCE(sum(CAST(COALESCE({fields},0) AS REAL)),0) FROM query_records326 WHERE school_id=$s AND collection='{collection}' AND {alive} AND {inYear})";
        var sql="SELECT "+string.Join(",",new[]{Count("'staff'",active),Count("'users'",active),Count("'grades'",alive+" AND "+inYear),Count("'attendance'",alive+" AND json_extract(payload_json,'$.date')=$today"),Count("'attendance'",alive+" AND json_extract(payload_json,'$.date')=$today AND json_extract(payload_json,'$.status') IN ('حاضر','متأخر')"),Count("'schoolBooks','schoolSupplies'",active),Count("'buses'",alive),Sum("invoices","json_extract(payload_json,'$.total'),json_extract(payload_json,'$.net'),json_extract(payload_json,'$.amount'),json_extract(payload_json,'$.grandTotal')"),Sum("payments","json_extract(payload_json,'$.amount'),json_extract(payload_json,'$.paid'),json_extract(payload_json,'$.value')")});
        var metrics=new JsonObject();using(var command=Command(db,tx,sql,("$s",school),("$year",year),("$today",today))){using var r=command.ExecuteReader();r.Read();var names=new[]{"staff","users","grades","attendance","present","inventory","buses"};for(var i=0;i<names.Length;i++)metrics[names[i]]=r.GetInt64(i);metrics["finance"]=new JsonObject{["paid"]=r.GetDouble(8)};}
        var receivables575=DashboardReceivables575(db,tx,database,school,year);
        receivables575["paid"]=metrics["finance"]!["paid"]!.DeepClone();metrics["finance"]=receivables575;
        tx.Commit();return new JsonObject{["ok"]=true,["rows"]=new JsonArray(),["total"]=0,["metrics"]=metrics,["sequence"]=sequence,["schoolId"]=school,["yearId"]=year,["today"]=today,["scope"]="school",["source"]="sqlite326",["indexedParts"]=changed}.ToJsonString(JsonOptions);
    }

    internal static string Query(string databasePath, string requestJson)
    {
        var request=JsonNode.Parse(requestJson) as JsonObject ?? throw new InvalidDataException("طلب البحث غير صالح.");
        var collection=Value(request,"collection");
        if(!Regex.IsMatch(collection,@"^[A-Za-z][A-Za-z0-9]*(?:\.[A-Za-z][A-Za-z0-9]*)?$") || collection.StartsWith("settings.",StringComparison.Ordinal) || collection.StartsWith("v12.",StringComparison.Ordinal) && collection.Split('.').Length!=2)
            throw new InvalidDataException("قائمة البحث غير صالحة.");
        if(!File.Exists(databasePath))throw new InvalidDataException("لا توجد نسخة محلية محفوظة للبحث.");
        SQLitePCL.Batteries_V2.Init();
        using var db=new SqliteConnection(new SqliteConnectionStringBuilder { DataSource=Path.GetFullPath(databasePath), Mode=SqliteOpenMode.ReadWrite, Pooling=false, DefaultTimeout=10 }.ToString()); db.Open();
        db.CreateCollation("SCHOOL_AR326",(a,b)=>CultureInfo.GetCultureInfo("ar").CompareInfo.Compare(a,b,CompareOptions.IgnoreCase|CompareOptions.IgnoreNonSpace));
        db.CreateCollation("SCHOOL_AR_NUM326",(a,b)=>
        {
            var left=Regex.Matches(Normalize(a??""),@"\d+|\D+").Cast<Match>().Select(m=>m.Value).ToArray();
            var right=Regex.Matches(Normalize(b??""),@"\d+|\D+").Cast<Match>().Select(m=>m.Value).ToArray();
            for(var i=0;i<Math.Min(left.Length,right.Length);i++)
            {
                int result;
                if(char.IsDigit(left[i][0])&&char.IsDigit(right[i][0])){var x=left[i].TrimStart('0');var y=right[i].TrimStart('0');result=x.Length.CompareTo(y.Length);if(result==0)result=string.CompareOrdinal(x,y);}
                else result=CultureInfo.GetCultureInfo("ar").CompareInfo.Compare(left[i],right[i],CompareOptions.IgnoreCase|CompareOptions.IgnoreNonSpace);
                if(result!=0)return result;
            }
            return left.Length.CompareTo(right.Length);
        });
        db.CreateFunction<string,string>("school_normalize326",Normalize,isDeterministic:true);
        db.CreateFunction<double,double>("school_round326",value=>Math.Floor(value*100+0.5)/100,isDeterministic:true);
        db.CreateFunction<string,string>("school_inventory_normalize326",value=>Regex.Replace(Regex.Replace((value??"").Normalize(NormalizationForm.FormKD).ToLowerInvariant(),@"[\u064b-\u065f\u0670\u0640]","").Replace('ة','ه').Replace('ى','ي'),@"\s+"," ").Trim(),isDeterministic:true);
        db.CreateFunction<string,long>("school_time326",value=>DateTimeOffset.TryParse(value,CultureInfo.InvariantCulture,DateTimeStyles.AssumeUniversal,out var parsed)?parsed.ToUnixTimeMilliseconds():0,isDeterministic:true);
        Schema(db);
        using var tx=db.BeginTransaction();
        JsonNode database; string school,sequence; 
        using(var snapshot=Command(db,tx,"SELECT school_id,sequence,payload_json,sha256 FROM workspace_snapshot WHERE slot=1"))
        {
            using var reader=snapshot.ExecuteReader();if(!reader.Read())throw new InvalidDataException("لا توجد بيانات محفوظة للبحث.");
            school=reader.GetString(0);sequence=reader.GetString(1);var bytes=(byte[])reader[2];
            if(Hash(bytes)!=reader.GetString(3))throw new InvalidDataException("فشل التحقق من النسخة المحلية؛ لم ينفذ البحث.");
            var root=JsonNode.Parse(bytes)!;database=root["$schoolSnapshot303"]!=null?root["database"]!:root;
        }
        if(Value(request,"schoolId")!=""&&Value(request,"schoolId")!=school)throw new InvalidDataException("تغيّرت المدرسة أثناء البحث.");
        if(Value(request,"purpose")=="dashboardHome326")return DashboardHomeQuery326(db,tx,database,request,school,sequence);
        if(new[]{"inventoryCatalog326","bookCatalog326"}.Contains(Value(request,"purpose")))return InventoryCatalogQuery326(db,tx,database,request,school,sequence);
        if(Value(request,"purpose")!="")return AdminListQuery326(db,tx,database,request,school,sequence);
        var year=Value(request,"yearId");if(year=="")year=Value(database["settings"],"academicYearId","currentYearId");
        var branch=Value(request,"branchId"); var query=Normalize(Value(request,"query"));
        var enrollment=Value(request,"enrollment");
        if(enrollment!="" && !new[]{"enrolled","not_enrolled","archived"}.Contains(enrollment))throw new InvalidDataException("حالة القيد غير صالحة.");
        var changed=IndexCollection(db,tx,database,school,collection);
        var student=collection=="students";
        var invoice=collection=="invoices";
        var journal=collection=="v12.journalEntries";
        if(invoice)foreach(var dependency in new[]{"students","enrollments","classes"})changed+=IndexCollection(db,tx,database,school,dependency);
        if(journal)changed+=IndexCollection(db,tx,database,school,"v12.journalLines");
        if(student)foreach(var dependency in new[]{"enrollments","guardians","classes"})changed+=IndexCollection(db,tx,database,school,dependency);
        var staffYear532=Value(request,"staffYear532")=="true";
        if(staffYear532&&(collection!="staff"||year==""||year=="*"))throw new InvalidDataException("اختر سنة محددة لقائمة الكوادر.");
        if(staffYear532)changed+=IndexCollection(db,tx,database,school,"staffYears");
        var conditions=new List<string>{"r.school_id=$school","r.collection=$collection","r.is_deleted=0"};
        var parameters=new List<(string,object?)>{("$school",school),("$collection",collection),("$year",year),("$term",Value(request,"term"))};
        if(staffYear532)
        {
            // Read membership before LIMIT/OFFSET so page totals and later
            // pages contain only the selected annual cadre. No record changes.
            const string live532="{0}.is_active=1 AND COALESCE(json_extract({0}.payload_json,'$.cancelled'),0)=0 AND COALESCE(json_extract({0}.payload_json,'$.active'),1)<>0 AND COALESCE(json_extract({0}.payload_json,'$.deleted'),0)=0 AND COALESCE(json_extract({0}.payload_json,'$.deletedAt'),'')='' AND COALESCE(json_extract({0}.payload_json,'$.archived'),0)=0 AND COALESCE(json_extract({0}.payload_json,'$.cancelledAt'),'')='' AND lower(COALESCE(json_extract({0}.payload_json,'$.status'),'')) NOT IN ('archived','deleted','cancelled','stopped','مؤرشف','محذوف','موقوف','withdrawn','inactive','notcopied','منسحب','غير منسوخ')";
            conditions.Add(string.Format(live532,"r"));
            using var selected532=Command(db,tx,"SELECT 1 FROM query_records326 WHERE school_id=$s AND collection='staffYears' AND year_id=$y LIMIT 1",("$s",school),("$y",year));
            if((Collection(database,"staffYears") is JsonArray || Collection(database,"staffYears") is JsonObject marker532 && marker532["$schoolArray311"] is JsonArray) && (Value(database["settings"],"academicBoundariesVersion")!=""||selected532.ExecuteScalar()!=null))
                conditions.Add("EXISTS(SELECT 1 FROM query_records326 s WHERE s.school_id=r.school_id AND s.collection='staffYears' AND s.year_id=$year AND s.teacher_id=r.entity_id AND "+string.Format(live532,"s")+")");
        }
        var enrollmentScope="e.school_id=r.school_id AND e.collection='enrollments' AND e.student_id=r.entity_id AND e.year_id=$year AND e.is_active=1 AND ($term='' OR e.term='' OR e.term=$term)";
        var enrollmentOrder="CASE WHEN $term<>'' AND e.term=$term THEN 0 ELSE 1 END,e.position DESC";
        var membership="EXISTS(SELECT 1 FROM query_records326 e INDEXED BY ix_query326_enrollment WHERE "+enrollmentScope+")";
        var classExpression=student&&year!=""&&year!="*"?"COALESCE((SELECT NULLIF(e.class_id,'') FROM query_records326 e INDEXED BY ix_query326_enrollment WHERE "+enrollmentScope+" ORDER BY "+enrollmentOrder+" LIMIT 1),r.class_id)":"r.class_id";
        var invoiceClass="COALESCE(NULLIF(r.class_id,''),(SELECT NULLIF(e.class_id,'') FROM query_records326 e INDEXED BY ix_query326_enrollment WHERE e.school_id=r.school_id AND e.collection='enrollments' AND e.student_id=r.student_id AND e.year_id=COALESCE(NULLIF(r.year_id,''),$year) AND e.is_active=1 ORDER BY e.position DESC LIMIT 1),(SELECT NULLIF(s.class_id,'') FROM query_records326 s WHERE s.school_id=r.school_id AND s.collection='students' AND s.entity_id=r.student_id LIMIT 1),'')";
        if(invoice)classExpression=invoiceClass;
        var enrollmentBranch=student&&year!=""&&year!="*"?"(SELECT NULLIF(e.branch_id,'') FROM query_records326 e INDEXED BY ix_query326_enrollment WHERE "+enrollmentScope+" ORDER BY "+enrollmentOrder+" LIMIT 1)":"NULL";
        var studentBranch="COALESCE(NULLIF(r.branch_id,''),"+enrollmentBranch+",(SELECT NULLIF(c.branch_id,'') FROM query_records326 c WHERE c.school_id=r.school_id AND c.collection='classes' AND c.entity_id="+classExpression+" AND c.is_deleted=0 LIMIT 1),'')";
        // The document's historical class/enrollment precedes the student's current branch.
        var invoiceBranch="COALESCE(NULLIF(r.branch_id,''),(SELECT NULLIF(c.branch_id,'') FROM query_records326 c WHERE c.school_id=r.school_id AND c.collection='classes' AND c.entity_id="+invoiceClass+" AND c.is_deleted=0 LIMIT 1),(SELECT NULLIF(e.branch_id,'') FROM query_records326 e INDEXED BY ix_query326_enrollment WHERE e.school_id=r.school_id AND e.collection='enrollments' AND e.student_id=r.student_id AND e.year_id=COALESCE(NULLIF(r.year_id,''),$year) AND e.is_active=1 ORDER BY e.position DESC LIMIT 1),(SELECT NULLIF(s.branch_id,'') FROM query_records326 s WHERE s.school_id=r.school_id AND s.collection='students' AND s.entity_id=r.student_id AND s.is_deleted=0 LIMIT 1),'')";
        void Filter(string column,string name){var value=Value(request,name);if(value!=""){conditions.Add("r."+column+"=$"+name);parameters.Add(("$"+name,value));}}
        if(branch!=""&&branch!="*"){conditions.Add(student?studentBranch+"=$branch":invoice?invoiceBranch+"=$branch":"(r.branch_id=$branch OR r.branch_id='')");parameters.Add(("$branch",branch));}
        if(student)
        {
            if(enrollment=="archived")conditions.Add("(r.student_status='archived' OR COALESCE(json_extract(r.payload_json,'$.archivedAt'),'')<>'')");
            else if(enrollment=="not_enrolled")conditions.Add("NOT "+membership);
            else if(year!="*"&&year!="")
            {
                using var enrollCount=Command(db,tx,"SELECT 1 FROM query_records326 WHERE school_id=$s AND collection='enrollments' LIMIT 1",("$s",school));
                var bounded=enrollment=="enrolled"||enrollCount.ExecuteScalar()!=null||Value(database["settings"],"academicBoundariesVersion")!="";
                if(bounded)conditions.Add(membership);
            }
            var studentStatus=Value(request,"studentStatus");if(studentStatus!=""){conditions.Add("r.student_status=$studentStatus");parameters.Add(("$studentStatus",StudentStatus(studentStatus)));}
        }
        else if(year!="*"&&year!=""&&!MasterCollections.Contains(collection)){conditions.Add("r.year_id=$year");}
        Filter("journal_id","journalId");
        Filter("entity_id","entityId");Filter("student_id","studentId");Filter("guardian_id","guardianId");Filter("teacher_id","teacherId");Filter("invoice_id","invoiceId");Filter("supplier_id","supplierId");Filter("account_id","accountId");Filter("sync_status","syncStatus");Filter("document_type","type");Filter("created_by","createdBy");
        var classId=Value(request,"classId");
        if(classId!="")
        {
            parameters.Add(("$class",classId));
            conditions.Add((student||invoice?classExpression:"r.class_id")+"=$class");
        }
        if(journal)conditions.Add("r.status<>'deleted'");
        const string invoiceAlive="COALESCE(json_extract(r.payload_json,'$.active'),1)<>0 AND COALESCE(json_extract(r.payload_json,'$.cancelledAt'),'')='' AND COALESCE(json_extract(r.payload_json,'$.canceledAt'),'')='' AND lower(r.status) NOT IN ('deleted','cancelled','canceled','ملغى','ملغاة','محذوف')";
        const string invoiceTotal="CAST(COALESCE(json_extract(r.payload_json,'$.total'),json_extract(r.payload_json,'$.amount'),0) AS REAL)";
        const string invoicePaid="CAST(COALESCE(json_extract(r.payload_json,'$.paid'),0) AS REAL)";
        var invoiceRemaining="max(0,"+invoiceTotal+"-"+invoicePaid+")";
        var invoiceToday=Value(request,"today");if(invoiceToday=="")invoiceToday=DateTime.UtcNow.ToString("yyyy-MM-dd",CultureInfo.InvariantCulture);
        if(invoice){if(!Regex.IsMatch(invoiceToday,@"^\d{4}-\d{2}-\d{2}$"))throw new InvalidDataException("تاريخ تصفية الفاتورة غير صالح.");parameters.Add(("$invoiceToday",invoiceToday));}
        const string invoiceOverdue="json_extract(r.payload_json,'$.dueDate') GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]' AND json_extract(r.payload_json,'$.dueDate')<$invoiceToday";
        if(invoice)
        {
            var invoiceTerm=Value(request,"term");
            if(invoiceTerm!="")conditions.Add("(r.term=$term OR r.term='السنة كاملة')");
            var category=Value(request,"invoiceCategory");
            if(category!="")
            {
                if(!new[]{"books","transport","activities","tuition"}.Contains(category))throw new InvalidDataException("تصنيف الفاتورة غير صالح.");
                var categoryCondition=category switch
                {
                    "books" => "json_extract(item.value,'$.type')='book'",
                    "transport" => "(json_extract(item.value,'$.name') LIKE '%نقل%' OR json_extract(item.value,'$.name') LIKE '%مواصلات%')",
                    "activities" => "(json_extract(item.value,'$.name') LIKE '%نشاط%' OR json_extract(item.value,'$.name') LIKE '%أنشطة%' OR json_extract(item.value,'$.name') LIKE '%انشطة%')",
                    _ => "(json_extract(item.value,'$.name') LIKE '%دراسي%' OR json_extract(item.value,'$.name') LIKE '%تعليم%' OR json_extract(item.value,'$.name') LIKE '%رسوم الفصل%')"
                };
                conditions.Add("EXISTS(SELECT 1 FROM json_each(CASE WHEN json_type(r.payload_json,'$.items')='array' THEN json_extract(r.payload_json,'$.items') ELSE json_array(json_object('name',json_extract(r.payload_json,'$.description'))) END) item WHERE "+categoryCondition+")");
            }
            var invoiceState=Value(request,"invoiceState");
            if(invoiceState!="")
            {
                if(!new[]{"paid","partial","pending","overdue","cancelled"}.Contains(invoiceState))throw new InvalidDataException("حالة الفاتورة غير صالحة.");
                parameters.Add(("$invoiceState",invoiceState));
                conditions.Add("(CASE WHEN NOT ("+invoiceAlive+") THEN 'cancelled' WHEN "+invoiceRemaining+"<=0 THEN 'paid' WHEN "+invoiceOverdue+" THEN 'overdue' WHEN "+invoicePaid+">0 THEN 'partial' ELSE 'pending' END)=$invoiceState");
            }
        }
        var status=Value(request,"status");
        if(status is "active" or "inactive"){conditions.Add("r.is_active=$active");parameters.Add(("$active",status=="active"?1:0));}
        else if(status!=""){conditions.Add("r.status=$status");parameters.Add(("$status",status));}
        foreach(var (key,sign) in new[]{("dateFrom",">="),("dateTo","<=")})if(Value(request,key)!=""){conditions.Add("substr(r.document_date,1,10)"+sign+"$"+key);parameters.Add(("$"+key,Value(request,key)));}
        if(query!="")
        {
            parameters.Add(("$query","%"+query.Replace(@"\",@"\\").Replace("%",@"\%").Replace("_",@"\_")+"%"));
            conditions.Add(student
                ? @"(r.search_text LIKE $query ESCAPE '\' OR EXISTS(SELECT 1 FROM query_records326 g WHERE g.school_id=r.school_id AND g.collection='guardians' AND g.entity_id=r.guardian_id AND g.is_deleted=0 AND g.search_text LIKE $query ESCAPE '\') OR EXISTS(SELECT 1 FROM query_records326 c WHERE c.school_id=r.school_id AND c.collection='classes' AND c.is_deleted=0 AND c.entity_id="+classExpression+@" AND c.search_text LIKE $query ESCAPE '\'))"
                : invoice ? @"(r.search_text LIKE $query ESCAPE '\' OR EXISTS(SELECT 1 FROM query_records326 s WHERE s.school_id=r.school_id AND s.collection='students' AND s.entity_id=r.student_id AND s.search_text LIKE $query ESCAPE '\'))"
                : @"r.search_text LIKE $query ESCAPE '\'");
            if(student&&!parameters.Any(p=>p.Item1=="$year"))parameters.Add(("$year",year));
        }
        int.TryParse(Value(request,"limit"),out var limit);limit=Math.Clamp(limit==0?50:limit,1,200);
        int.TryParse(Value(request,"offset"),out var offset);offset=Math.Max(0,offset);
        var where=string.Join(" AND ",conditions);long total,activeTotal,classTotal,teacherTotal;
        using(var count=Command(db,tx,"SELECT count(*),COALESCE(sum(r.is_active),0),count(DISTINCT NULLIF("+classExpression+",'')),COALESCE(sum(CASE WHEN json_extract(r.payload_json,'$.type')='معلم' THEN 1 ELSE 0 END),0) FROM query_records326 r WHERE "+where,parameters.ToArray())){using var reader=count.ExecuteReader();reader.Read();total=reader.GetInt64(0);activeTotal=reader.GetInt64(1);classTotal=reader.GetInt64(2);teacherTotal=reader.GetInt64(3);}
        var moneyGroups=new JsonArray();
        if(invoice)
        {
            var defaultCurrency=Value(database["settings"],"legacyCurrency","baseCurrency");if(defaultCurrency=="")defaultCurrency="YER";
            parameters.Add(("$invoiceCurrency",defaultCurrency));
            var currency="COALESCE(NULLIF(json_extract(r.payload_json,'$.currency'),''),NULLIF(json_extract(r.payload_json,'$.currencyCode'),''),$invoiceCurrency)";
            using var sum=Command(db,tx,"SELECT "+currency+",round(sum("+invoiceTotal+"),2),round(sum("+invoicePaid+"),2),round(sum("+invoiceRemaining+"),2),round(sum(CASE WHEN "+invoiceOverdue+" THEN "+invoiceRemaining+" ELSE 0 END),2),count(*) FROM query_records326 r WHERE "+where+" AND "+invoiceAlive+" GROUP BY "+currency+" ORDER BY min(r.position)",parameters.ToArray());
            using var reader=sum.ExecuteReader();while(reader.Read())moneyGroups.Add(new JsonObject{["currency"]=reader.GetString(0),["total"]=reader.GetDouble(1),["paid"]=reader.GetDouble(2),["remaining"]=reader.GetDouble(3),["overdue"]=reader.GetDouble(4),["count"]=reader.GetInt64(5)});
        }
        if(offset>=total&&total>0)offset=(int)((total-1)/limit)*limit;
        var sort=Value(request,"sort"); var desc=sort.EndsWith("-desc",StringComparison.Ordinal)?" DESC":" ASC";
        var order=sort.StartsWith("number-",StringComparison.Ordinal)?"r.sort_numeric"+desc+",r.sort_number"+desc:sort.StartsWith("date-",StringComparison.Ordinal)?"r.document_date"+desc:"r.sort_name COLLATE SCHOOL_AR326"+desc;
        parameters.Add(("$limit",limit));parameters.Add(("$offset",offset));
        var result=new JsonArray();
        using(var rows=Command(db,tx,"SELECT r.payload_json FROM query_records326 r WHERE "+where+" ORDER BY "+order+",r.entity_id,r.position LIMIT $limit OFFSET $offset",parameters.ToArray()))
        {using var reader=rows.ExecuteReader();while(reader.Read())result.Add(JsonNode.Parse(reader.GetString(0)));}
        if(student)
        {
            foreach(var item in result)
            {
                if(item is not JsonObject row)continue;
                var classIdForRow=Value(row,"classId");var enrolled=year=="*";
                if(year!=""&&year!="*")
                {
                    using var lookup=Command(db,tx,"SELECT class_id FROM query_records326 WHERE school_id=$s AND collection='enrollments' AND student_id=$id AND year_id=$y AND is_active=1 AND ($term='' OR term='' OR term=$term) ORDER BY CASE WHEN $term<>'' AND term=$term THEN 0 ELSE 1 END,position DESC LIMIT 1",("$s",school),("$id",Value(row,"id")),("$y",year),("$term",Value(request,"term")));
                    if(lookup.ExecuteScalar() is string found){classIdForRow=found;enrolled=true;}
                }
                string Name(string table,string id)
                {
                    if(id=="")return "";
                    using var lookup=Command(db,tx,"SELECT payload_json FROM query_records326 WHERE school_id=$s AND collection=$c AND entity_id=$id AND is_deleted=0 LIMIT 1",("$s",school),("$c",table),("$id",id));
                    var json=Convert.ToString(lookup.ExecuteScalar());return string.IsNullOrEmpty(json)?"":Value(JsonNode.Parse(json),"fullName","name");
                }
                row["_query326"]=new JsonObject{["classId"]=classIdForRow,["className"]=Name("classes",classIdForRow),["guardianName"]=Name("guardians",Value(row,"guardianId")),["inYear"]=enrolled};
            }
        }
        if(invoice)
        {
            foreach(var item in result)
            {
                if(item is not JsonObject row)continue;
                var rowClass=Value(row,"classId");
                if(rowClass=="")
                {
                    using var lookup=Command(db,tx,"SELECT "+invoiceClass+" FROM query_records326 r WHERE r.school_id=$s AND r.collection='invoices' AND r.entity_id=$id LIMIT 1",("$s",school),("$id",Value(row,"id")),("$year",year));
                    rowClass=Convert.ToString(lookup.ExecuteScalar())??"";
                }
                string Name(string table,string id)
                {
                    if(id=="")return "";
                    using var lookup=Command(db,tx,"SELECT payload_json FROM query_records326 WHERE school_id=$s AND collection=$c AND entity_id=$id LIMIT 1",("$s",school),("$c",table),("$id",id));
                    var json=Convert.ToString(lookup.ExecuteScalar());return string.IsNullOrEmpty(json)?"":Value(JsonNode.Parse(json),"fullName","name");
                }
                row["_query326"]=new JsonObject{["classId"]=rowClass,["className"]=Name("classes",rowClass),["studentName"]=Name("students",Value(row,"studentId"))};
            }
        }
        if(journal)
        {
            foreach(var item in result)
            {
                if(item is not JsonObject row)continue;
                using var totals=Command(db,tx,"SELECT COALESCE(sum(CAST(json_extract(payload_json,'$.debit') AS REAL)),0),COALESCE(sum(CAST(json_extract(payload_json,'$.credit') AS REAL)),0) FROM query_records326 WHERE school_id=$s AND collection='v12.journalLines' AND journal_id=$id AND is_deleted=0",("$s",school),("$id",Value(row,"id")));
                using var reader=totals.ExecuteReader();reader.Read();row["_query326"]=new JsonObject{["debit"]=reader.GetDouble(0),["credit"]=reader.GetDouble(1)};
            }
        }
        tx.Commit();
        return new JsonObject{["ok"]=true,["rows"]=result,["total"]=total,["activeTotal"]=activeTotal,["classTotal"]=classTotal,["teacherTotal"]=teacherTotal,["offset"]=offset,["limit"]=limit,["sequence"]=sequence,["schoolId"]=school,["yearId"]=year,["indexedParts"]=changed,["source"]="sqlite326",["moneyGroups"]=invoice?moneyGroups:null}.ToJsonString(JsonOptions);
    }
}
