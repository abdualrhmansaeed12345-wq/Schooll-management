using System;
using System.Security.Cryptography;
using System.Text;
using System.Text.Encodings.Web;
using System.Text.Json;
using System.Text.Json.Nodes;
using SchoolManagement.Mobile;

internal static class LazyWorkspaceFixture723
{
    internal const string School="SCH-LAZY723";
    internal sealed record Admin(string Username,string Password,string SecurityCode);
    internal static Admin NewAdmin()=>new("qa-manager723",Convert.ToHexString(RandomNumberGenerator.GetBytes(20)),Convert.ToHexString(RandomNumberGenerator.GetBytes(24)));
    internal static long Create(string path,int totalRows,int binaryBytes,Action<int,long>? progress=null,Admin? admin=null)
    {
        if(totalRows<256||totalRows%128!=0||binaryBytes<1||binaryBytes>48*1024)throw new ArgumentOutOfRangeException();
        admin??=NewAdmin();
        var salt=Convert.ToHexString(RandomNumberGenerator.GetBytes(16));
        var options=new JsonSerializerOptions{Encoder=JavaScriptEncoder.UnsafeRelaxedJsonEscaping};
        byte[] Bytes(JsonNode value)=>Encoding.UTF8.GetBytes(value.ToJsonString(options));
        var data=new JsonObject{
            ["settings"]=new JsonObject{["schoolCode"]=School,["counter"]=0,["fixedSecurityCode"]=admin.SecurityCode,["workspaceOfficialAuthenticated"]=true},
            ["users"]=new JsonArray(new JsonObject{["id"]="LAZY723-MANAGER",["username"]=admin.Username,["name"]="مدير اختبار اصطناعي",["role"]="admin",["isFullAdmin"]=true,["active"]=true,["passwordSalt"]=salt,["passwordHash"]=Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(salt+"|"+admin.Password))).ToLowerInvariant()}),
            ["students"]=new JsonArray(new JsonObject{["id"]="S1",["name"]="طالب تجريبي"}),
            ["studentAttachments292"]=new JsonArray(),["v12"]=new JsonObject{["operationLedger"]=new JsonArray()},
            ["_localSync302"]=new JsonObject{["schoolId"]=School,["endpoint"]="https://127.0.0.1:7463/api/sync",["revision"]=0,["changes"]=new JsonArray(),["baseDatabase"]=new JsonObject{["settings"]=new JsonObject{["schoolCode"]=School}}},
            ["_localSyncAck317"]=new JsonObject{["version"]=1,["schoolId"]=School,["endpoint"]="https://127.0.0.1:7463/api/sync",["operations"]=new JsonArray(),["groups"]=new JsonArray(),["history"]=new JsonArray()}
        };
        var sha=SchoolSqliteWorkspaceStore.Save(path,Bytes(data),School,false,"1");long bodyBytes=0;
        // Every attachment has distinct actual bytes. One bounded 128-row page
        // goes through the production writer; neither a 1 GiB nor a 5 GiB JSON
        // object is assembled to prepare the on-disk school fixture.
        for(var start=0;start<totalRows;start+=128)
        {
            var page=new JsonArray();
            for(var i=start;i<start+128;i++)
            {
                var body="data:application/octet-stream;base64,"+Convert.ToBase64String(RandomNumberGenerator.GetBytes(binaryBytes));
                bodyBytes+=Encoding.UTF8.GetByteCount(body);
                page.Add(new JsonObject{["id"]="ATT-"+i,["studentId"]="S1",["status"]="pending_review",["data"]=body});
            }
            var change=new JsonObject{["path"]=new JsonArray("studentAttachments292"),["kind"]="array",["beforeCount"]=start,["count"]=start+128,["pages"]=new JsonArray(new JsonObject{["index"]=start/128,["json"]=page.ToJsonString(options)})};
            var request=new JsonObject{["version"]=1,["requestId"]="LAZY723-SEED-"+Guid.NewGuid().ToString("N"),["baseSha"]=sha,["schoolId"]=School,["isDemo"]=false,["changes"]=new JsonArray(change)};
            sha=SchoolSqliteWorkspaceStore.SaveParts403(path,Bytes(request),School,false,(start/128+2).ToString(),e=>e.GetProperty("settings").GetProperty("schoolCode").GetString()==School).Sha;
            progress?.Invoke(start+128,bodyBytes);
        }
        return bodyBytes;
    }
}
