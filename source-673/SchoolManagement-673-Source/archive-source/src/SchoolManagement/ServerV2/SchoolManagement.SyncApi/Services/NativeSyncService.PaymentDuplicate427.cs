using System.Text.Json.Nodes;
using SchoolManagement.SyncApi.Infrastructure;

namespace SchoolManagement.SyncApi.Services;

internal sealed partial class NativeSyncService
{
    // Older merge keys switched from id to operationId during approval. Accept
    // only the exact old list followed by one approved copy of its pending row.
    // Convert private validation input; never rewrite the signed wire or receipt.
    private static JsonArray PaymentDuplicate427(JsonArray changes)
    {
        var result = new JsonArray();
        foreach (var node in changes)
        {
            if (node is not JsonObject change || change["path"] is not JsonArray { Count: 2 } path ||
                path[0]?.ToString() != "v12" || path[1]?.ToString() != "onlinePaymentRequests" ||
                change["before"] is not JsonArray old || change["after"] is not JsonArray next || next.Count != old.Count + 1)
            { result.Add(node?.DeepClone()); continue; }
            var ids = new HashSet<string>(StringComparer.Ordinal);
            var exact = old.OfType<JsonObject>().Count() == old.Count;
            for (var i = 0; i < old.Count && exact; i++)
                exact = Text(old[i], "id").Length > 0 && ids.Add(Text(old[i], "id")) && JsonNode.DeepEquals(old[i], next[i]);
            var appended = next.LastOrDefault() as JsonObject;
            var prior = old.OfType<JsonObject>().FirstOrDefault(r => Text(r, "id") == Text(appended, "id"));
            if (!exact || appended is null || prior is null || Text(prior, "status") != "pending" || Text(appended, "status") != "approved")
            { result.Add(change.DeepClone()); continue; }
            // A full record precondition must match the authoritative pending
            // request, including fields unchanged in the client's two copies.
            // A field-only diff could lose that precondition for a forged amount.
            result.Add(new JsonObject {
                ["path"]=new JsonArray("v12","onlinePaymentRequests",new JsonObject{["id"]=Text(prior,"id")}),
                ["beforeExists"]=true,["before"]=prior.DeepClone(),
                ["afterExists"]=true,["after"]=appended.DeepClone() });
        }
        return result;
    }
}
