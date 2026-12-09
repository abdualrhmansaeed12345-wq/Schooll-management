using System.Text.Json;
using System.Text.Json.Nodes;
using Npgsql;
using SchoolManagement.SyncApi.Infrastructure;

namespace SchoolManagement.SyncApi.Services;

internal sealed partial class NativeSyncService
{
    private static readonly HashSet<string> CashTables445 = new(new[]{
        "financialPolicies292","financialCostCenters292","financialApprovals292","cashSessions292",
        "bankReconciliations292","financialTransfers292","financialAttachments292"
    },StringComparer.Ordinal);
    private static readonly Dictionary<string,string[]> CashFields445 = new(StringComparer.Ordinal) {
        ["financialVouchers"]=["id","number","date","createdAt","yearId","accountId","financialAccountId","type","accountAmount","amount","active","cancelled","deletedAt","status","studentId","staffId","partyId","invoiceId","voucherId"],
        ["payments"]=["id","number","date","createdAt","yearId","accountId","financialAccountId","type","accountAmount","amount","active","cancelled","deletedAt","status","studentId","staffId","partyId","invoiceId","voucherId"],
        ["expenses"]=["id","number","date","createdAt","yearId","accountId","financialAccountId","type","accountAmount","amount","active","cancelled","deletedAt","status","studentId","staffId","partyId","invoiceId","voucherId"],
        ["openingBalances"]=["id","accountId","financialAccountId","yearId","sourceYearId","amount","side","currency","date","createdAt","active","cancelled","deletedAt","status"],
        ["v12.journalEntries"]=["id","sourceType","sourceId","sourceDocumentId","reversesJournalId","status","date","createdAt","yearId","active","deleted","deletedAt","cancelled","cancelledAt","lines"],
        ["v12.journalLines"]=["id","journalId","entryId","accountId","financialAccountId","debit","credit","accountExchangeRate","accountAmount"],
        ["invoices"]=["id"],["bookPurchases"]=["id"],["salaryTransactions"]=["id"],
        ["purchaseReturns"]=["id"],["studentInvoiceReturns"]=["id"],["stockTransfers"]=["id"],
        ["stockAdjustments"]=["id"],["staffAttendance"]=["id"],["salaryPayments"]=["id"],["salaryDeductions"]=["id"],
        ["v12.installmentPlans"]=["id"],["v12.feeSettingsAudit292"]=["id"],["v12.studentCreditApplications326"]=["id"]
    };
    private static readonly HashSet<string> CashProjectedRoots445 = new(CashFields445.Keys.Select(p=>p.Split('.')[^1]),StringComparer.Ordinal);

    // A read selector only. Pure session replay never writes the histories below.
    // All original deltas and actor/account/year/policy/audit guards still run.
    private static bool CashSessionRead445(JsonArray changes)
    {
        static bool String445(JsonNode? value,out string text) {
            text="";return value is JsonValue v&&v.TryGetValue<string>(out text!)&&text.Length>0;
        }
        static bool Flag445(JsonObject c,string key,bool expected)=>c[key] is JsonValue v&&v.TryGetValue<bool>(out var flag)&&flag==expected;
        var target="";var session=false;var actions=new HashSet<string>(StringComparer.Ordinal);var paths=new HashSet<string>(StringComparer.Ordinal);
        if(changes.Count is <2 or >32)return false;
        foreach(var node in changes) {
            if(node is not JsonObject c||c["path"] is not JsonArray p||!paths.Add(p.ToJsonString()))return false;
            if(p.Count==1&&p[0] is JsonValue root&&root.TryGetValue<string>(out var table)&&CashTables445.Contains(table)&&
               Flag445(c,"beforeExists",false)&&Flag445(c,"afterExists",true)&&c["after"] is JsonArray {Count:0})continue;
            if(p.Count==2&&p[0]?.ToString()=="settings"&&p[1]?.ToString()=="financeManagement292"&&
               Flag445(c,"beforeExists",false)&&Flag445(c,"afterExists",true)&&c["after"] is JsonObject)continue;
            if(p.Count is 2 or 3&&p[0]?.ToString()=="cashSessions292"&&p[1] is JsonObject key&&String445(key["id"],out var id)&&
               Flag445(c,"afterExists",true)&&c["beforeExists"] is JsonValue beforeFlag&&beforeFlag.TryGetValue<bool>(out _)) {
                if(target.Length>0&&target!=id)return false;target=id;
                if(p.Count==2) {
                    if(c["after"] is not JsonObject row||!String445(row["id"],out var rid)||rid!=id)return false;
                } else if(!Flag445(c,"beforeExists",true)||p[2] is not JsonValue field||!field.TryGetValue<string>(out var name)||
                    name is not ("status" or "expectedClosing" or "countedClosing" or "difference" or "closeReason" or "closedBy" or "closedByName" or "closedAt" or "updatedAt"))return false;
                session=true;continue;
            }
            if(p.Count==3&&p[0]?.ToString()=="v12"&&p[1]?.ToString()=="operationLedger"&&p[2] is JsonObject auditKey&&
               String445(auditKey["id"],out var auditId)&&Flag445(c,"beforeExists",false)&&Flag445(c,"afterExists",true)&&c["after"] is JsonObject audit&&
               String445(audit["id"],out var own)&&own==auditId&&Text(audit,"kind")=="financialManagement292"&&Text(audit,"table")=="cashSessions292"&&
               Text(audit,"action") is "openCashSession" or "closeCashSession"&&actions.Add(Text(audit,"action"))&&
               String445(audit["recordId"],out var record)&&audit["after"] is JsonObject value&&String445(value["id"],out var valueId)&&record==valueId) {
                if(target.Length>0&&target!=record)return false;target=record;continue;
            }
            return false;
        }
        return session&&actions.Count>0;
    }

    private static JsonArray ProjectCashRows445(JsonArray rows,string[] fields)
    {
        var result=new JsonArray();
        foreach(var node in rows) {
            if(node is not JsonObject row){result.Add(node?.DeepClone());continue;}
            var projected=new JsonObject();
            foreach(var field in fields)if(row.TryGetPropertyValue(field,out var value))projected[field]=value?.DeepClone();
            result.Add(projected);
        }
        return result;
    }

    private static async Task<JsonObject?> ReadCashSessionScope445Async(NpgsqlConnection db,NpgsqlTransaction tx,
        Actor actor,SchoolDocumentStore store,JsonArray changes,CancellationToken ct)
    {
        if(!CashSessionRead445(changes))return null;
        var metadata=store.IdentityMetadata424();var result=new JsonObject();var stored=new Dictionary<string,string[]>(StringComparer.Ordinal);
        foreach(var (name,fields) in CashFields445) {
            var path=name.Split('.');var parent=path.Length==1?metadata:metadata["v12"] as JsonObject;
            if(parent is null||!parent.TryGetPropertyValue(path[^1],out var value))continue;
            // Explicit null/non-array legacy values retain their original shape.
            // Inline arrays are projected locally; keyed arrays are read in order.
            if(value is not JsonArray rows){CashPut445(result,path,value?.DeepClone());continue;}
            if(rows.Count>0){CashPut445(result,path,ProjectCashRows445(rows,fields));continue;}
            CashPut445(result,path,new JsonArray());
            if(store.HasStoredPath361(path))stored[SchoolDocumentStore.Key(path)]=fields;
        }
        if(stored.Count==0)return result;
        // No year/account/active predicate: even inactive or other-account vouchers
        // can suppress legacy mirrors, and reversal ancestry needs every header.
        const string sql="SELECT collection_path,(CASE WHEN jsonb_typeof(payload)='object' THEN COALESCE((SELECT jsonb_object_agg(f.key,f.value) FROM jsonb_each(payload) f WHERE f.key IN (SELECT jsonb_array_elements_text(CAST(@fields AS jsonb)->collection_path))),'{}'::jsonb) ELSE payload END)::text FROM school_records WHERE school_id=@school AND collection_path=ANY(@paths) ORDER BY collection_path,position";
        await using var cmd=Command(db,tx,sql,("school",actor.SchoolId),("paths",stored.Keys.ToArray()),("fields",JsonSerializer.Serialize(stored)));
        long bytes=0;await using var reader=await cmd.ExecuteReaderAsync(ct);
        while(await reader.ReadAsync(ct)) {
            var path=SchoolDocumentStore.Path(reader.GetString(0));var text=reader.GetString(1);bytes+=System.Text.Encoding.UTF8.GetByteCount(text);
            if(bytes>48L*1024*1024)throw new ApiProblemException(413,"VALIDATION_SCOPE_TOO_LARGE","قراءة رصيد الجلسة تتجاوز ميزانية التحقق؛ لم يُعتمد رصيد ناقص.");
            var parent=path.Length==1?result:result["v12"]!.AsObject();parent[path[^1]]!.AsArray().Add(JsonNode.Parse(text));
        }
        return result;
    }

    private static void CashPut445(JsonObject data,string[] path,JsonNode? value)
    {
        var parent=data;if(path.Length==2){data["v12"]??=new JsonObject();parent=data["v12"]!.AsObject();}parent[path[^1]]=value;
    }
    private static void ApplyCashSessionScope445(JsonObject data,JsonObject scope)
    {
        foreach(var (key,value) in scope.ToArray()) {
            scope.Remove(key);
            if(key=="v12"&&value is JsonObject nested) {
                data["v12"]??=new JsonObject();foreach(var (name,rows) in nested.ToArray()){nested.Remove(name);data["v12"]![name]=rows;}
            } else data[key]=value;
        }
    }
}
