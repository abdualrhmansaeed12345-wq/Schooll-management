using System.Text.Json.Nodes;
namespace SchoolManagement.SyncApi.Infrastructure;
internal static class InventorySettingsShape463
{
    internal static readonly HashSet<string> Roots = new(new[] {"inventoryPolicies292","inventoryCategories292","inventoryUnits292","warehousePermissions292","schoolSupplies"},StringComparer.Ordinal);
    private static readonly HashSet<string> InventoryEmptyRoots463 = new(new[] {"inventoryPolicies292","inventoryCategories292","inventoryUnits292","warehousePermissions292","supplierItemPrices292","purchaseRequests292","purchaseOrders292","goodsReceipts292","inventoryMovements292","inventoryReservations292","inventoryCounts292","inventoryRequests292","studentItemDeliveries292","schoolBooks","schoolSupplies","schoolWarehouses","suppliers","bookPurchases","stockTransfers","stockAdjustments","bookDistributions","students","enrollments","invoices"},StringComparer.Ordinal);
    private static string Text(JsonObject value,string key)=>value[key]?.ToString()??"";
    // A shape selector only. The database before-image, actor and every effect
    // are independently replayed by SchoolNativeInventory463 before commit.
    internal static bool Matches(JsonArray changes)
    {
        if(changes.Count is <1 or >200)return false;
        bool domain=false,audit=false;
        static bool Selector(JsonNode? n)=>n is JsonObject {Count:1} o&&o["id"] is JsonValue v&&v.ToString().Length is >0 and <=200;
        foreach(var item in changes)
        {
            if(item is not JsonObject c||c["path"] is not JsonArray p||p.Count==0)return false;
            var root=p[0]?.ToString()??"";
            if(p.Count==1&&InventoryEmptyRoots463.Contains(root)&&c["beforeExists"]?.ToString()=="false"&&c["afterExists"]?.ToString()=="true"&&c["after"] is JsonArray {Count:0})continue;
            if(root=="warehousePermissions292"&&p.Count==4&&Selector(p[1])&&p[2]?.ToString()=="rights"&&(p[3]?.ToString() is "view" or "add" or "edit" or "approve" or "viewCost")){domain=true;continue;}
            if(Roots.Contains(root)&&p.Count is >=2 and <=3&&Selector(p[1])&&(p.Count==2||p[2] is JsonValue leaf&&leaf.TryGetValue<string>(out var field)&&field.Length>0)){domain=true;continue;}
            if(root=="settings"&&p.Count is >=2 and <=3&&p[1]?.ToString()=="inventoryManagement292"&&(p.Count==2||p[2] is JsonValue leafSetting&&leafSetting.TryGetValue<string>(out var setting)&&setting.Length>0)){domain=true;continue;}
            if(root=="v12"&&p.Count==3&&p[1]?.ToString()=="operationLedger"&&Selector(p[2])&&c["beforeExists"]?.ToString()=="false"&&c["afterExists"]?.ToString()=="true"&&c["after"] is JsonObject row&&Text(row,"kind")=="inventoryManagement292"&&Roots.Contains(Text(row,"table"))&&Text(row,"id")==p[2]?["id"]?.ToString()){audit=true;continue;}
            return false;
        }
        return domain&&audit;
    }
}

// A selector, never authorization. The original Books392/Financial346 replay
// and the exact Inventory495 receipt replay all run in the same transaction.
internal static class InventoryBookReceiptShape495
{
    internal static readonly HashSet<string> Roots = new(new[] {"studentItemDeliveries292","inventoryReservations292","inventoryRequests292"},StringComparer.Ordinal);
    private static readonly HashSet<string> EmptyRoots = new(new[] {"inventoryPolicies292","inventoryCategories292","inventoryUnits292","warehousePermissions292","supplierItemPrices292","purchaseRequests292","purchaseOrders292","goodsReceipts292","inventoryMovements292","inventoryReservations292","inventoryCounts292","inventoryRequests292","studentItemDeliveries292","schoolBooks","schoolSupplies","schoolWarehouses","suppliers","bookPurchases","stockTransfers","stockAdjustments","bookDistributions","students","enrollments","invoices"},StringComparer.Ordinal);
    private static bool Selector(JsonNode? value)=>value is JsonObject {Count:1} o&&o["id"] is JsonValue id&&id.ToString().Length is >0 and <=200;
    private static bool Leaf(JsonNode? value)=>value is JsonValue v&&v.TryGetValue<string>(out var text)&&text.Length>0;
    private static bool Empty(JsonObject c)=>c["beforeExists"]?.ToString()=="false"&&c["afterExists"]?.ToString()=="true"&&c["after"] is JsonArray {Count:0};
    internal static bool Matches(JsonArray changes)
    {
        if(changes.Count is <1 or >200)return false;
        bool receipt=false,distribution=false,audit=false;
        foreach(var value in changes)
        {
            if(value is not JsonObject c||c["path"] is not JsonArray {Count:>0} p||!Leaf(p[0]))return false;
            var root=p[0]!.ToString();
            if(p.Count==1&&(EmptyRoots.Contains(root)||root=="supplyMovements")&&Empty(c))continue;
            if((Roots.Contains(root)||root=="bookDistributions")&&p.Count is >=2 and <=3&&Selector(p[1])&&(p.Count==2||Leaf(p[2]))) {receipt|=root=="studentItemDeliveries292";distribution|=root=="bookDistributions";continue;}
            if(root=="settings"&&p.Count is >=2 and <=3&&p[1]?.ToString()=="inventoryManagement292"&&(p.Count==2||Leaf(p[2])))continue;
            if(root!="v12"||p.Count<2)return false;
            var table=p[1]?.ToString()??"";
            if(p.Count==2&&(table is "operationLedger" or "notifications" or "journalEntries" or "journalLines")&&Empty(c))continue;
            if(p.Count!=3||!Selector(p[2])||c["beforeExists"]?.ToString()!="false"||c["afterExists"]?.ToString()!="true"||c["after"] is not JsonObject row||row["id"]?.ToString()!=p[2]?["id"]?.ToString())return false;
            if(table=="operationLedger"&&row["kind"]?.ToString()=="inventoryManagement292"&&Roots.Contains(row["table"]?.ToString()??"")){audit|=row["table"]?.ToString()=="studentItemDeliveries292";continue;}
            if(table=="notifications"&&row["type"]?.ToString()=="inventory")continue;
            if(table is "journalEntries" or "journalLines")continue;
            return false;
        }
        return receipt&&distribution&&audit;
    }
}

 
// Scope selector only. JS replay of the original business operation is mandatory.
internal static class ProcurementShape583
{
    internal static readonly HashSet<string> Roots = new(new[]{"supplierItemPrices292","purchaseRequests292","purchaseOrders292","goodsReceipts292","inventoryMovements292","supplyMovements"},StringComparer.Ordinal);
    private static readonly HashSet<string> EmptyRoots = new(new[]{"inventoryPolicies292","inventoryCategories292","inventoryUnits292","warehousePermissions292","supplierItemPrices292","purchaseRequests292","purchaseOrders292","goodsReceipts292","inventoryMovements292","inventoryReservations292","inventoryCounts292","inventoryRequests292","studentItemDeliveries292","schoolBooks","schoolSupplies","schoolWarehouses","suppliers","bookPurchases","stockTransfers","stockAdjustments","bookDistributions","students","enrollments","invoices"},StringComparer.Ordinal);
    private static bool Selector(JsonNode? n)=>n is JsonObject {Count:1} o&&o["id"] is JsonValue v&&v.ToString().Length is >0 and <=200;
    private static bool Leaf(JsonNode? n)=>n is JsonValue v&&v.TryGetValue<string>(out var field)&&field.Length>0;
    private static bool Empty(JsonObject c)=>c["beforeExists"]?.ToString()=="false"&&c["afterExists"]?.ToString()=="true"&&c["after"] is JsonArray {Count:0};
    private static bool Append(JsonObject c,JsonNode? n)=>Selector(n)&&c["beforeExists"]?.ToString()=="false"&&c["afterExists"]?.ToString()=="true"&&c["after"] is JsonObject row&&row["id"]?.ToString()==n?["id"]?.ToString();
    internal static bool Matches(JsonArray changes)
    {
        if(changes.Count is <1 or >200)return false;
        bool domain=false,audit=false;
        foreach(var value in changes)
        {
            if(value is not JsonObject c||c["path"] is not JsonArray {Count:>0} p||!Leaf(p[0]))return false;
            var root=p[0]!.ToString();
            if(p.Count==1&&EmptyRoots.Contains(root)&&Empty(c))continue;
            if(Roots.Contains(root)&&p.Count is >=2 and <=3&&Selector(p[1])&&(p.Count==2||Leaf(p[2]))){domain=true;continue;}
            if(root=="settings"&&p.Count is >=2 and <=3&&p[1]?.ToString()=="inventoryManagement292"&&(p.Count==2||Leaf(p[2])))continue;
            if(root=="v6AuditLog"&&(p.Count==1&&Empty(c)||p.Count==2&&Append(c,p[1])))continue;
            if(root!="v12"||p.Count<2)return false;
            var table=p[1]?.ToString();
            if(table=="auditChain"&&(p.Count==2&&Empty(c)||p.Count==3&&Append(c,p[2])))continue;
            if((table is "operationLedger" or "journalEntries" or "journalLines")&&p.Count==2&&Empty(c))continue;
            if((table is "journalEntries" or "journalLines")&&p.Count==3&&Append(c,p[2])&&(c["after"]?["id"]?.ToString()??"").StartsWith("JF-uniformStock708-",StringComparison.Ordinal))continue;
            if(table=="operationLedger"&&p.Count==3&&Append(c,p[2])&&c["after"] is JsonObject row&&row["kind"]?.ToString()=="inventoryManagement292"&&Roots.Contains(row["table"]?.ToString()??"")){audit=true;continue;}
            return false;
        }
        return domain&&audit;
    }
}

internal static class InventorySaleShape694
{
    internal static bool Matches(JsonArray changes)
    {
        if(changes.Count is < 5 or > 200)return false;
        int invoices=0,reservations=0;
        foreach(var item in changes){
            if(item is not JsonObject c||c["path"] is not JsonArray {Count:>0} path)return false;
            var root=path[0]?.ToString();
            if(path.Count==1&&c["beforeExists"]?.ToString()=="false"&&c["after"] is JsonArray {Count:0})continue;
            var nested=root=="v12";
            if(path.Count!=(nested?3:2)||path[^1] is not JsonObject {Count:1} key||key["id"] is null||c["beforeExists"]?.ToString()!="false"||c["afterExists"]?.ToString()!="true"||c["after"] is not JsonObject row||key["id"]?.ToString()!=row["id"]?.ToString())return false;
            if(root=="invoices"&&row["source"]?.ToString()=="inventory292"&&row["items"] is JsonArray {Count:1} lines){
                var itemType=lines[0]?["type"]?.ToString();
                // Book sales use the same atomic invoice/reservation contract,
                // with their frozen cost and both journals replayed by JS.
                var book737=itemType=="book"&&row["accountingVersion737"] is JsonValue marker&&marker.TryGetValue<int>(out var version)&&version==737;
                if(itemType=="inventory"||book737){invoices++;continue;}
            }
            if(root=="inventoryReservations292"){reservations++;continue;}
            if(root=="v6AuditLog"||nested&&(path[1]?.ToString() is "auditChain" or "operationLedger" or "journalEntries" or "journalLines"))continue;
            return false;
        }
        return invoices==1&&reservations==1;
    }
}

// Selects one append-only uniform delivery/return and its inventory witnesses.
// Stock, entitlement, permissions and every generated effect are replayed in JS.
internal static class InventoryStockReceiptShape708
{
    internal static readonly HashSet<string> Roots = new(new[]{"studentItemDeliveries292","inventoryReservations292","inventoryRequests292","inventoryMovements292"},StringComparer.Ordinal);
    private static bool Selector(JsonNode? n)=>n is JsonObject {Count:1} o&&o["id"] is JsonValue v&&v.ToString().Length is >0 and <=200;
    private static bool Empty(JsonObject c)=>c["beforeExists"]?.ToString()=="false"&&c["afterExists"]?.ToString()=="true"&&c["after"] is JsonArray {Count:0};
    internal static bool Matches(JsonArray changes)
    {
        if(changes.Count is <3 or >200)return false;
        int main=0;bool receipt=false,movement=false;
        foreach(var value in changes)
        {
            if(value is not JsonObject c||c["path"] is not JsonArray {Count:>0} p)return false;
            var root=p[0]?.ToString()??"";
            if(p.Count==1&&Empty(c))continue;
            if(Roots.Contains(root)&&p.Count is >=2 and <=3&&Selector(p[1])&&(p.Count==2||p[2] is JsonValue)) {receipt|=root=="studentItemDeliveries292";movement|=root=="inventoryMovements292";continue;}
            if(root=="settings"&&p.Count is >=2 and <=3&&p[1]?.ToString()=="inventoryManagement292")continue;
            if(root=="v6AuditLog"&&p.Count==2&&Selector(p[1])&&c["beforeExists"]?.ToString()=="false"&&c["afterExists"]?.ToString()=="true")continue;
            if(root!="v12"||p.Count<2)return false;
            var table=p[1]?.ToString();
            if(p.Count==2&&(table is "operationLedger" or "notifications" or "auditChain" or "journalEntries" or "journalLines")&&Empty(c))continue;
            if(p.Count!=3||!Selector(p[2])||c["beforeExists"]?.ToString()!="false"||c["afterExists"]?.ToString()!="true"||c["after"] is not JsonObject row||row["id"]?.ToString()!=p[2]?["id"]?.ToString())return false;
            if(table=="auditChain")continue;
            if((table is "journalEntries" or "journalLines")&&(row["id"]?.ToString()??"").StartsWith("JF-uniformStock708-",StringComparison.Ordinal))continue;
            if(table=="notifications"&&row["type"]?.ToString()=="inventory")continue;
            if(table=="operationLedger"&&row["kind"]?.ToString()=="inventoryManagement292"&&Roots.Contains(row["table"]?.ToString()??"")) {
                if(row["table"]?.ToString()=="studentItemDeliveries292"){
                    if(row["action"]?.ToString() is not ("deliver" or "return")||row["after"]?["itemType"]?.ToString()!="supply"||row["after"]?["deliveryType"]?.ToString()!="normal")return false;
                    main++;
                }
                continue;
            }
            return false;
        }
        return receipt&&movement&&main==1;
    }
}
