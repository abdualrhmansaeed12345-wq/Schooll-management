using System.Text.Json.Nodes;
using Npgsql;
using SchoolManagement.SyncApi.Infrastructure;

namespace SchoolManagement.SyncApi.Services;

internal sealed partial class NativeSyncService
{
    private static readonly HashSet<string> ReceiptOmitted445 = new(new[] {
        "invoices","financialVouchers","payments","expenses","salaryTransactions","bookPurchases",
        "purchaseReturns","studentInvoiceReturns","stockTransfers","stockAdjustments","openingBalances",
        "staffAttendance","salaryPayments","salaryDeductions","journalEntries","journalLines",
        "studentCreditApplications326","feeSettingsAudit292","installmentPlans"
    },StringComparer.Ordinal);
    private const string ReceiptNonStringId445="COALESCE(jsonb_typeof(payload->'id'),'null')<>'string'";
    private static bool ReceiptStringIdentities445(JsonArray rows)=>rows.All(n=>n is JsonObject row&&
        row["id"] is JsonValue id&&id.TryGetValue<string>(out var value)&&value.Length>0);

    // This is a read selector, not an authorization or monetary validator. Every
    // original delta and existing Native/Core/storage guard still runs unchanged.
    private static bool OrdinaryReceipt445(JsonArray changes,out string invoiceId,out string voucherId,
        out string paymentId,out string journalId,out string number)
    {
        invoiceId=voucherId=paymentId=journalId=number="";
        JsonObject? voucher=null,payment=null,journal=null;
        var invoiceKeys=new HashSet<string>(StringComparer.Ordinal);
        var fields=new HashSet<string>(StringComparer.Ordinal);
        var lines=new List<JsonObject>();var fresh=new HashSet<string>(StringComparer.Ordinal);
        static bool String445(JsonNode? value,out string text) {
            text="";return value is JsonValue v&&v.TryGetValue<string>(out text!)&&text.Length>0;
        }
        // Finance.post emits numeric foreign references for imported pupils and funds.
        // Only compare canonical positive integers representable exactly by JS. Keep
        // strict string keys for every SQL lookup and all document and ledger IDs.
        static bool Reference739(JsonNode? value,out string text)
        {
            if (String445(value,out text)) return true;
            if (value is not JsonValue v || !v.TryGetValue<long>(out var n) ||
                n is < 1 or > 9007199254740991L) return false;
            text = n.ToString(System.Globalization.CultureInfo.InvariantCulture);
            return v.ToJsonString() == text;
        }
        static bool Fresh445(JsonObject c,JsonArray p,out JsonObject row) {
            row=null!;return p[^1] is JsonObject key&&c["beforeExists"]?.ToString()=="false"&&
                c["afterExists"]?.ToString()=="true"&&c["after"] is JsonObject r&&
                String445(key["id"],out var id)&&String445(r["id"],out var rid)&&id==rid&&(row=r) is not null;
        }
        if(changes.Count is < 5 or > 32)return false;
        foreach(var node in changes) {
            if(node is not JsonObject c||c["path"] is not JsonArray p)return false;
            if(p.Count==3&&p[0]?.ToString()=="invoices"&&p[1] is JsonObject key&&
               String445(key["id"],out var iid)&&p[2]?.ToString() is "paid" or "paidCash" or "paidBank" or "remaining" or "paymentStatus" or "updatedAt"&&
               c["beforeExists"]?.ToString() is "true" or "false"&&c["afterExists"]?.ToString()=="true"&&c["after"] is JsonValue) {
                invoiceKeys.Add(iid);if(!fields.Add(p[2]!.ToString()))return false;continue;
            }
            if(p.Count==2&&p[0]?.ToString() is "financialVouchers" or "payments"&&Fresh445(c,p,out var row)) {
                if(!fresh.Add(p[0]+"|"+Text(row,"id")))return false;
                if(p[0]!.ToString()=="financialVouchers"){if(voucher is not null)return false;voucher=row;}
                else {if(payment is not null)return false;payment=row;}continue;
            }
            if(p.Count==3&&p[0]?.ToString()=="v12"&&p[1]?.ToString() is "journalEntries" or "journalLines"&&Fresh445(c,p,out var entry)) {
                if(!fresh.Add(p[1]+"|"+Text(entry,"id")))return false;
                if(p[1]!.ToString()=="journalEntries"){if(journal is not null)return false;journal=entry;}
                else lines.Add(entry);continue;
            }
            return false;
        }
        if(voucher is null||payment is null||journal is null||lines.Count<2||invoiceKeys.Count!=1||!fields.Contains("paid")||
           Text(voucher,"type")!="receipt"||Text(voucher,"status")!="posted"||Text(voucher,"partyType")!="student"||
           !String445(voucher["id"],out voucherId)||!String445(voucher["invoiceId"],out invoiceId)||
           !Reference739(voucher["studentId"],out var student)||!Reference739(voucher["accountId"],out var account)||
           Text(voucher,"financialAccountId")!=account||Text(voucher,"partyId")!=student||!invoiceKeys.Contains(invoiceId)||
           !String445(voucher["number"],out number)||number!=number.Trim()||number.Any(c=>c<' '||c>'~'))return false;
        foreach(var row in new[]{voucher,payment})
            if(row.ContainsKey("allocations")||row.ContainsKey("allocationPolicy")||row.ContainsKey("allocationRequest326")||
               new[]{"purchaseId","staffId","supplierId"}.Any(k=>Text(row,k).Length>0)||
               Text(row,"receiptKind") is not ("" or "invoice"))return false;
        // The active receipt UI classifies invoice collections explicitly and
        // explicit legacy payloads may also carry their invoice timestamp. Neither
        // field expands the monetary graph; original delta/guards still run.
        if(Text(voucher,"receiptKind")!=Text(payment,"receiptKind"))return false;
        foreach(var c in changes.OfType<JsonObject>().Where(c=>c["path"]?[0]?.ToString()=="invoices"&&c["path"]?.AsArray().LastOrDefault()?.ToString()=="updatedAt"))
            if(c["after"] is not JsonValue value||!value.TryGetValue<string>(out var at)||
               at!=Text(voucher,"updatedAt")||!DateTimeOffset.TryParse(at,System.Globalization.CultureInfo.InvariantCulture,System.Globalization.DateTimeStyles.RoundtripKind,out _))return false;
        paymentId="P-"+voucherId;journalId=Text(journal,"id");var expectedJournal=journalId;
        if(Text(payment,"id")!=paymentId||Text(payment,"voucherId")!=voucherId||Text(payment,"type")!="receipt"||
           Text(payment,"invoiceId")!=invoiceId||Text(payment,"studentId")!=student||
           Text(voucher,"journalSourceType")!="payment"||Text(voucher,"journalSourceId")!=paymentId||
           Text(journal,"sourceType")!="payment"||Text(journal,"sourceId")!=paymentId||Text(journal,"status")!="posted"||
           journal.ContainsKey("sourceDocumentId")||lines.Any(l=>l.ContainsKey("entryId")||Text(l,"journalId")!=expectedJournal))return false;
        return true;
    }

    private static async Task<JsonObject?> ReadOrdinaryReceiptScope445Async(NpgsqlConnection db,NpgsqlTransaction tx,
        Actor actor,SchoolDocumentStore store,JsonArray changes,CancellationToken ct)
    {
        if(!OrdinaryReceipt445(changes,out var invoiceId,out var voucherId,out var paymentId,out var journalId,out var number))return null;
        var metadata=store.IdentityMetadata424();if(!Yes(metadata["settings"],"offlineSalesBackorder"))return null;
        // Non-keyed legacy arrays live inline instead of school_records. Never
        // replace one with a typed-row scope that could conceal its witnesses.
        foreach(var name in ReceiptOmitted445) {
            var value=name is "journalEntries" or "journalLines" or "studentCreditApplications326" or "feeSettingsAudit292" or "installmentPlans"?metadata["v12"]?[name]:metadata[name];
            if(value is not null&&value is not JsonArray {Count:0})return null;
        }
        // Native maps use JavaScript String(id), while SQL entity_id preserves
        // the original JSON spelling. A numeric legacy ID can round to a
        // different string; retain every unknown identity and fall back rather
        // than infer that it cannot alias this otherwise ordinary receipt.
        var invoice=await ReadRowsAsync(db,tx,actor.SchoolId,"[\"invoices\"]","entity_id=@invoice OR ("+ReceiptNonStringId445+")",ct,("invoice",invoiceId));
        if(invoice.Count!=1||invoice[0] is not JsonObject original||original["id"] is not JsonValue originalId||
           !originalId.TryGetValue<string>(out var storedId)||storedId!=invoiceId||
           Text(original,"studentId")!=Text(changes.OfType<JsonObject>().Single(c=>c["path"]?[0]?.ToString()=="financialVouchers")["after"],"studentId"))return null;
        if(original.ContainsKey("number")&&(original["number"] is not JsonValue invoiceNumberValue||!invoiceNumberValue.TryGetValue<string>(out _)))return null;
        // ASCII translate is independent of database collation. JSON numeric,
        // object and array numbers, and every non-ASCII string, remain full
        // conservative witnesses for JavaScript String(...).toLowerCase().
        const string numberWitness="translate(payload->>'number','ABCDEFGHIJKLMNOPQRSTUVWXYZ','abcdefghijklmnopqrstuvwxyz')=@number OR (jsonb_typeof(payload->'number')='string' AND octet_length(payload->>'number')<>length(payload->>'number')) OR (payload ? 'number' AND jsonb_typeof(payload->'number')<>'string')";
        const string nonStringInvoice="payload ? 'invoiceId' AND payload->'invoiceId'<>'null'::jsonb AND jsonb_typeof(payload->'invoiceId')<>'string'";
        var folded=number.ToLowerInvariant();
        var payments=await ReadRowsAsync(db,tx,actor.SchoolId,"[\"payments\"]","payload->>'invoiceId'=@invoice OR ("+nonStringInvoice+") OR entity_id=@payment OR ("+numberWitness+") OR ("+ReceiptNonStringId445+")",ct,("invoice",invoiceId),("payment",paymentId),("number",folded));
        if(!ReceiptStringIdentities445(payments))return null;
        var referenced=new HashSet<string>(StringComparer.Ordinal);
        foreach(var p in payments.OfType<JsonObject>()) {
            if(!p.ContainsKey("voucherId")){referenced.Add("undefined");continue;}
            if(p["voucherId"] is null){referenced.Add("null");continue;}
            if(p["voucherId"] is JsonValue v&&v.TryGetValue<string>(out var id)){referenced.Add(id);continue;}
            // Unknown JS number/object coercion cannot be inferred from ->>.
            return null;
        }
        const string allocationWitness="EXISTS (SELECT 1 FROM jsonb_array_elements(CASE WHEN jsonb_typeof(payload->'allocations')='array' THEN payload->'allocations' ELSE '[]'::jsonb END) allocation445 WHERE allocation445->>'targetType'='invoice' AND (allocation445->>'targetId'=@invoice OR allocation445 ? 'targetId' AND allocation445->'targetId'<>'null'::jsonb AND jsonb_typeof(allocation445->'targetId')<>'string'))";
        var vouchers=await ReadRowsAsync(db,tx,actor.SchoolId,"[\"financialVouchers\"]","payload->>'invoiceId'=@invoice OR ("+nonStringInvoice+") OR ("+allocationWitness+") OR entity_id=@voucher OR entity_id=ANY(@referenced) OR ("+ReceiptNonStringId445+") OR ("+numberWitness+")",ct,("invoice",invoiceId),("voucher",voucherId),("referenced",referenced.ToArray()),("number",folded));
        if(!ReceiptStringIdentities445(vouchers))return null;
        var expenses=await ReadRowsAsync(db,tx,actor.SchoolId,"[\"expenses\"]","("+numberWitness+") OR ("+ReceiptNonStringId445+")",ct,("number",folded));
        if(!ReceiptStringIdentities445(expenses))return null;
        var credits=await ReadRowsAsync(db,tx,actor.SchoolId,"[\"v12\",\"studentCreditApplications326\"]","payload->>'targetInvoiceId'=@invoice OR (payload ? 'targetInvoiceId' AND payload->'targetInvoiceId'<>'null'::jsonb AND jsonb_typeof(payload->'targetInvoiceId')<>'string') OR ("+ReceiptNonStringId445+")",ct,("invoice",invoiceId));
        if(!ReceiptStringIdentities445(credits))return null;
        var incomingLines=changes.OfType<JsonObject>().Where(c=>c["path"]?[0]?.ToString()=="v12"&&c["path"]?[1]?.ToString()=="journalLines").Select(c=>Text(c["after"],"id")).ToArray();
        var priorLines=await ReadRowsAsync(db,tx,actor.SchoolId,"[\"v12\",\"journalLines\"]","entity_id=ANY(@ids) OR ("+ReceiptNonStringId445+")",ct,("ids",incomingLines));
        static bool CanonicalLine445(JsonObject line)=>!line.ContainsKey("entryId")&&line["id"] is JsonValue id&&id.TryGetValue<string>(out var own)&&own.Length>0&&line["journalId"] is JsonValue parent&&parent.TryGetValue<string>(out var jid)&&jid.Length>0;
        if(!ReceiptStringIdentities445(priorLines)||priorLines.OfType<JsonObject>().Any(l=>!CanonicalLine445(l)))return null;
        var parents=priorLines.OfType<JsonObject>().SelectMany(l=>new[]{Text(l,"journalId"),Text(l,"entryId")}).Append(journalId).Distinct(StringComparer.Ordinal).ToArray();
        const string sourceWitness="((payload->>'sourceId'=@invoice OR payload->>'sourceDocumentId'=@invoice) AND payload->>'sourceType'='invoice') OR ((payload->>'sourceId'=@payment OR payload->>'sourceDocumentId'=@payment) AND payload->>'sourceType'='payment') OR (payload->>'sourceType' IN ('invoice','payment') AND ((payload ? 'sourceId' AND payload->'sourceId'<>'null'::jsonb AND jsonb_typeof(payload->'sourceId')<>'string') OR (payload ? 'sourceDocumentId' AND payload->'sourceDocumentId'<>'null'::jsonb AND jsonb_typeof(payload->'sourceDocumentId')<>'string')))";
        var entries=await ReadRowsAsync(db,tx,actor.SchoolId,"[\"v12\",\"journalEntries\"]","entity_id=ANY(@ids) OR ("+sourceWitness+") OR ("+ReceiptNonStringId445+")",ct,("ids",parents),("invoice",invoiceId),("payment",paymentId));
        if(!ReceiptStringIdentities445(entries))return null;
        if(!entries.OfType<JsonObject>().Any(j=>Text(j,"sourceType")=="invoice"&&j["sourceId"] is JsonValue sid&&sid.TryGetValue<string>(out var source)&&source==invoiceId&&Text(j,"status")=="posted"))return null;
        var entryIds=entries.OfType<JsonObject>().Select(j=>Text(j,"id")).Concat(parents).Distinct(StringComparer.Ordinal).ToArray();
        var lines=await ReadRowsAsync(db,tx,actor.SchoolId,"[\"v12\",\"journalLines\"]","entity_id=ANY(@own) OR payload->>'journalId'=ANY(@ids) OR payload->>'entryId'=ANY(@ids) OR ("+ReceiptNonStringId445+") OR (payload ? 'journalId' AND payload->'journalId'<>'null'::jsonb AND jsonb_typeof(payload->'journalId')<>'string') OR (payload ? 'entryId' AND payload->'entryId'<>'null'::jsonb AND jsonb_typeof(payload->'entryId')<>'string')",ct,("own",incomingLines),("ids",entryIds));
        var loadedParents=entries.OfType<JsonObject>().Select(j=>Text(j,"id")).ToHashSet(StringComparer.Ordinal);
        if(!ReceiptStringIdentities445(lines)||lines.OfType<JsonObject>().Any(l=>!CanonicalLine445(l)||!loadedParents.Contains(Text(l,"journalId"))))return null;
        var invoiceNumber=Text(original,"number");
        var invoices=await ReadRowsAsync(db,tx,actor.SchoolId,"[\"invoices\"]","entity_id=@invoice OR (@number<>'' AND payload->>'number'=@number) OR (payload ? 'number' AND jsonb_typeof(payload->'number')<>'string') OR ("+ReceiptNonStringId445+")",ct,("invoice",invoiceId),("number",invoiceNumber));
        if(!ReceiptStringIdentities445(invoices))return null;
        var result=new JsonObject{["invoices"]=invoices,["financialVouchers"]=vouchers,["payments"]=payments,["expenses"]=expenses,["v12"]=new JsonObject{["journalEntries"]=entries,["journalLines"]=lines,["studentCreditApplications326"]=credits}};
        foreach(var name in ReceiptOmitted445) {
            var parent=name is "journalEntries" or "journalLines" or "studentCreditApplications326" or "feeSettingsAudit292" or "installmentPlans"?result["v12"]!.AsObject():result;
            if(!parent.ContainsKey(name))parent[name]=new JsonArray();
        }
        return result;
    }

    private static void ApplyOrdinaryReceiptScope445(JsonObject data,JsonObject scope)
    {
        data["v12"]??=new JsonObject();
        foreach(var (key,value) in scope.ToArray()) {
            if(key=="v12"&&value is JsonObject nested) {
                foreach(var (name,rows) in nested.ToArray()){nested.Remove(name);data["v12"]![name]=rows;}
            } else {scope.Remove(key);data[key]=value;}
        }
    }
}
