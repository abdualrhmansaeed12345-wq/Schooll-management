using System.Text.Json.Nodes;
using Npgsql;
using SchoolManagement.SyncApi.Infrastructure;
namespace SchoolManagement.SyncApi.Services;
internal sealed partial class NativeSyncService
{
    private static bool RegistrationEmptyInitializer445(JsonObject change) =>
        change["path"] is JsonArray {Count:2} p&&p[0]?.ToString()=="v12"&&
        p[1]?.ToString() is "registrationPeriods" or "registrationRequests" or "onlinePaymentRequests"&&
        change["beforeExists"]?.ToString()=="false"&&change["afterExists"]?.ToString()=="true"&&change["after"] is JsonArray {Count:0};
    private static bool FeeRegistration431(JsonArray changes,out string[] students,out string[] invoices,out string[] numbers) {
        students=[];invoices=[];numbers=[];
        if(!RegistrationAccountRead431(changes))return false;
        var requests=changes.OfType<JsonObject>().Where(c=>c["path"]?[0]?.ToString()=="v12"&&c["path"]?[1]?.ToString()=="registrationRequests"&&!RegistrationEmptyInitializer445(c)).ToArray();
        if(requests.Length==0||requests.Any(c=>c["path"] is not JsonArray {Count:3}||c["beforeExists"]?.ToString()!="false"||c["afterExists"]?.ToString()!="true"||c["after"] is not JsonObject r||Text(r,"source")!="management"||Text(r,"status")!="approved"||Text(r,"paidAmount")!="0"))return false;
        var invoiceRows=changes.OfType<JsonObject>().Where(c=>c["path"]?[0]?.ToString()=="invoices").ToArray();
        if(invoiceRows.Any(c=>c["after"]?["items"] is JsonArray lines&&lines.OfType<JsonObject>().Any(line=>Text(line,"type")!="fee"||Yes(line,"isTransport")||Text(line,"busId").Length>0||Text(line,"routeId").Length>0)))return false;
        var financial=new JsonArray(changes.OfType<JsonObject>().Where(c=>c["path"]?[0]?.ToString() is "invoices" or "v6AuditLog"||c["path"]?[0]?.ToString()=="v12"&&c["path"]?[1]?.ToString() is "journalEntries" or "journalLines" or "installmentPlans" or "notifications" or "operationLedger" or "auditChain" or "operationCount" or "schoolLicenseUsage").Select(c=>(JsonNode?)c.DeepClone()).ToArray());
        return FeeInvoiceCreate404(financial,out students,out invoices,out numbers);
    }
    // Strictly limited to fee-only invoice creation. Mixed payments, books,
    // changes to existing rows, or unknown side effects use the full validator.
    private static bool FeeInvoiceCreate404(JsonArray changes, out string[] students, out string[] invoices, out string[] numbers)
    {
        var studentIds=new HashSet<string>(StringComparer.Ordinal);
        var invoiceIds=new HashSet<string>(StringComparer.Ordinal);
        var invoiceNumbers=new HashSet<string>(StringComparer.Ordinal);
        var journalIds=new HashSet<string>(StringComparer.Ordinal);
        var planInvoices=new HashSet<string>(StringComparer.Ordinal);
        if(changes.Count is < 1 or > 2400 || changes.Any(node=>node is not JsonObject)) { students=[];invoices=[];numbers=[];return false; }
        bool ok=true;
        foreach(var item in changes.OfType<JsonObject>())
        {
            if(item["path"] is not JsonArray p || p.Count==0) {ok=false;break;}
            var table=p[0]?.ToString();
            if(p.Count is 1 or 2 && item["after"] is JsonArray arr && arr.Count==0 && !Yes(item,"beforeExists"))
            {
                if(table is "invoices" or "v6AuditLog" || table=="v12" && p.Count==2 && p[1]?.ToString() is "journalEntries" or "journalLines" or "installmentPlans" or "notifications" or "operationLedger" or "auditChain")continue;
            }
            if(p.Count==2 && table=="invoices" && p[1] is JsonObject key && item["after"] is JsonObject row && !Yes(item,"beforeExists") && Yes(item,"afterExists"))
            {
                string id=Text(row,"id"),sid=Text(row,"studentId"),classId=Text(row,"classId");
                if(id.Length==0 || sid.Length==0 || classId.Length==0 || id!=Text(key,"id") || !invoiceIds.Add(id)
                   || row["items"] is not JsonArray entries || entries.Count==0 || entries.OfType<JsonObject>().Count()!=entries.Count
                   || entries.OfType<JsonObject>().Any(line=>Text(line,"type")!="fee")) {ok=false;break;}
                studentIds.Add(sid); var number=Text(row,"number");if(number.Length>0)invoiceNumbers.Add(number);
                continue;
            }
            // Supporting records keep their independent infrastructure,
            // notification, installment and usage guards. Only fresh keyed
            // inserts qualify; a historical edit falls back to the full scope.
            if(p.Count==2 && table=="v6AuditLog" && p[1] is JsonObject auditKey && !Yes(item,"beforeExists") && Yes(item,"afterExists") && item["after"] is JsonObject audit && Text(auditKey,"id")==Text(audit,"id"))continue;
            if(table=="v12" && p.Count>=2 && p[1]?.ToString() is "operationCount" or "schoolLicenseUsage")continue;
            if(p.Count==3 && table=="v12" && p[2] is JsonObject key2 && !Yes(item,"beforeExists") && Yes(item,"afterExists") && item["after"] is JsonObject line)
            {
                if(Text(key2,"id")!=Text(line,"id")) {ok=false;break;}
                if(p[1]?.ToString()=="journalEntries")
                {
                    if(Text(line,"sourceType")!="invoice"||Text(line,"sourceId").Length==0) {ok=false;break;}
                    journalIds.Add(Text(line,"sourceId"));continue;
                }
                if(p[1]?.ToString()=="journalLines" && Text(line,"journalId").StartsWith("JF-invoice-",StringComparison.Ordinal)){continue;}
                if(p[1]?.ToString()=="installmentPlans" && Text(line,"invoiceId").Length>0){planInvoices.Add(Text(line,"invoiceId"));continue;}
                if(p[1]?.ToString() is "notifications" or "operationLedger" or "auditChain")continue;
            }
            ok=false;break;
        }
        if(!ok || invoiceIds.Count==0 || !journalIds.IsSubsetOf(invoiceIds) || !planInvoices.IsSubsetOf(invoiceIds)){students=[];invoices=[];numbers=[];return false;}
        students=studentIds.ToArray();invoices=invoiceIds.ToArray();numbers=invoiceNumbers.ToArray();return true;
    }

    // Retain exact records for the affected pupils, matching global invoice
    // numbers, and any conflicting journal sources. This is an internal read.
    private static async Task LoadFeeInvoiceHistory404(
        NpgsqlConnection db,NpgsqlTransaction tx,Actor actor,JsonObject data,
        string[] students,string[] invoiceIds,string[] numbers,CancellationToken ct)
    {
        var scoped=await ReadRowsAsync(db,tx,actor.SchoolId,SchoolDocumentStore.Key(["invoices"]),
            "student_id=ANY(@students) OR entity_id=ANY(@ids) OR payload->>'number'=ANY(@numbers)",ct,
            ("students",students),("ids",invoiceIds),("numbers",numbers));
        if(scoped.Count>15000)throw new ApiProblemException(413,"INVOICE_STUDENT_HISTORY_TOO_LARGE",
            "سجل فواتير الطالب كبير ويحتاج تحققًا مجزأً؛ لم تُرفض الفاتورة أو تُحذف.");
        data["invoices"]=scoped;
        data["v12"] ??=new JsonObject();
        var entries=await ReadRowsAsync(db,tx,actor.SchoolId,SchoolDocumentStore.Key(["v12","journalEntries"]),
            "payload->>'sourceType'='invoice' AND payload->>'sourceId'=ANY(@ids)",ct,("ids",invoiceIds));
        data["v12"]!["journalEntries"]=entries;
        var ids=entries.OfType<JsonObject>().Select(j=>Text(j,"id")).ToArray();
        data["v12"]!["journalLines"]=ids.Length==0?new JsonArray():await ReadRowsAsync(db,tx,actor.SchoolId,
            SchoolDocumentStore.Key(["v12","journalLines"]),"payload->>'journalId'=ANY(@ids)",ct,("ids",ids));
        // Unchanged document/movement collections are intentionally absent,
        // never deleted: only changed paths are committed by the delta writer.
        foreach(var name in new[]{"financialVouchers","payments","expenses","salaryTransactions",
            "bookPurchases","purchaseReturns","studentInvoiceReturns","stockTransfers","stockAdjustments",
            "staffAttendance","salaryPayments","salaryDeductions"})
            data[name]=new JsonArray();
        data["v12"]!["feeSettingsAudit292"]=new JsonArray();
        data["v12"]!["installmentPlans"]=await ReadRowsAsync(db,tx,actor.SchoolId,
            SchoolDocumentStore.Key(["v12","installmentPlans"]),"payload->>'invoiceId'=ANY(@ids)",ct,("ids",invoiceIds));
    }
}
