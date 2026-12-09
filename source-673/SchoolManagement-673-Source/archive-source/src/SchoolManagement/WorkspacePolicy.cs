using System;
using System.Text.Json;
using System.IO;
using System.Linq;
namespace SchoolManagement.Mobile;
internal static class WorkspacePolicy
{
    public const string OfficialFile = "school-management-v1393.json";
    public static bool ValidSchool(string value) => System.Text.RegularExpressions.Regex.IsMatch(value ?? "", "^SCH-[A-Z2-9]{6,24}$", System.Text.RegularExpressions.RegexOptions.IgnoreCase);
    public static string SchoolFile(string school) { if(!ValidSchool(school))throw new InvalidOperationException("رمز المدرسة غير صالح.");return "school-workspace-"+school.ToUpperInvariant()+".json"; }
    public static string AccountName495(string username) => (username ?? "").Trim().ToLowerInvariant();
    public static string AccountFile495(string school, string username)
    {
        var name = AccountName495(username);
        if (!ValidSchool(school) || name.Length is < 1 or > 160) throw new InvalidDataException("هوية مساحة الحساب غير صالحة.");
        var hash = Convert.ToHexString(System.Security.Cryptography.SHA256.HashData(System.Text.Encoding.UTF8.GetBytes(name))).ToLowerInvariant();
        return "school-account495-" + school.ToUpperInvariant() + "-" + hash + ".json";
    }
    public static string SelectedAccount495(string directory, string school, string username)
    {
        if (!ValidSchool(school) || AccountName495(username).Length is < 1 or > 160) return "";
        var file = Path.Combine(directory, AccountFile495(school, username));
        return File.Exists(file) || File.Exists(Path.ChangeExtension(file, ".db3")) ? AccountName495(username) : "";
    }
    public static string ManagerFile720(string school, string userId)
    {
        if (!ValidSchool(school) || string.IsNullOrWhiteSpace(userId) || userId.Length > 180)
            throw new InvalidDataException("هوية مساحة المدير غير صالحة.");
        var hash = Convert.ToHexString(System.Security.Cryptography.SHA256.HashData(System.Text.Encoding.UTF8.GetBytes(userId))).ToLowerInvariant();
        return "school-manager720-" + school.ToUpperInvariant() + "-" + hash + ".json";
    }
    public static string ManagerId720(JsonElement data, string username)
    {
        if (!ManagementAccount495(data, username)) return "";
        foreach (var user in data.GetProperty("users").EnumerateArray())
            if (user.TryGetProperty("username", out var name) && string.Equals(name.ToString(), username, StringComparison.OrdinalIgnoreCase) &&
                user.TryGetProperty("id", out var id)) return id.ToString();
        return "";
    }
    public static string ManagerOwner720(JsonElement data)
    {
        if (data.TryGetProperty("_localSyncAck317", out var journal) && journal.ValueKind == JsonValueKind.Object &&
            journal.TryGetProperty("userId", out var actor) && journal.TryGetProperty("groups", out var groups) &&
            groups.ValueKind == JsonValueKind.Array && groups.EnumerateArray().Any(g => !g.TryGetProperty("completed", out var completed) || completed.ValueKind != JsonValueKind.True))
            return actor.ToString();
        if (data.TryGetProperty("_localSync302", out var local) && local.ValueKind == JsonValueKind.Object &&
            local.TryGetProperty("changes", out var changes) && changes.ValueKind == JsonValueKind.Array)
            foreach (var change in changes.EnumerateArray())
                if (change.TryGetProperty("path", out var path) && path.ValueKind == JsonValueKind.Array && path.GetArrayLength() >= 2 &&
                    (path[0].ToString() == "v6AuditLog" || path[0].ToString() == "v12" && path[1].ToString() == "auditChain") &&
                    change.TryGetProperty("after", out var row) && row.ValueKind == JsonValueKind.Object &&
                    row.TryGetProperty("userId", out var oldOwner) && oldOwner.ToString().Length > 0) return oldOwner.ToString();
        if(data.TryGetProperty("_localSyncV2",out var state) && state.ValueKind==JsonValueKind.Object &&
            state.TryGetProperty("workspaceManagerId720",out var localOwner) && localOwner.ToString().Length>0) return localOwner.ToString();
        if (data.TryGetProperty("settings", out var settings) && settings.ValueKind == JsonValueKind.Object)
            foreach (var key in new[] { "managerCredential375", "offlineAccount" })
                if (settings.TryGetProperty(key, out var grant) && grant.ValueKind == JsonValueKind.Object &&
                    grant.TryGetProperty("userId", out var owner) && owner.ToString().Length > 0) return owner.ToString();
        return "";
    }
    public static string SelectedSchool495(string directory, string school, string username, bool windows = true)
        => SelectedAccount495(directory, school, username).Length > 0 ? school.ToUpperInvariant() : Selected427(directory, school, windows);
    public static bool Manager495(JsonElement user)
    {
        var full = user.TryGetProperty("isFullAdmin", out var value) && value.ValueKind == JsonValueKind.True;
        if (Text(user, "branchId").Length > 0 && !full && !Text(user, "username").Equals("admin", StringComparison.OrdinalIgnoreCase)) return false;
        var role = System.Text.RegularExpressions.Regex.Replace(Text(user, "role").Replace('أ','ا').Replace('إ','ا').Replace('آ','ا').Replace('ة','ه'), "[\\s_-]", "").ToLowerInvariant();
        return full || role is "admin" or "manager" or "schoolmanager" or "مدير" or "مديرالنظام" or "مديرالمدرسه";
    }
    public static bool ManagementAccount495(JsonElement data, string username)
        => Account489(data, username) && data.GetProperty("users").EnumerateArray().Any(u => AccountName495(Text(u, "username")) == AccountName495(username) && Manager495(u));
    public static bool UnclaimedSetup495(JsonElement data)
    {
        if (data.ValueKind != JsonValueKind.Object || Official(data) || Demo(data) ||
            !data.TryGetProperty("settings", out var settings) || !data.TryGetProperty("users", out var users) || users.ValueKind != JsonValueKind.Array || users.GetArrayLength() > 1) return false;
        foreach (var key in new[] { "offlineAccount", "localSetupOwnerId", "localSetupPending", "localWorkspace435", "setupRegistration323", "setupRegistrationReceipt", "officePending", "managerCredential375" })
            if (settings.TryGetProperty(key, out var value) && value.ValueKind is not (JsonValueKind.Null or JsonValueKind.False)) return false;
        if (Text(settings, "schoolName") is not ("" or "نظام إدارة المدارس المتكامل")) return false;
        if (settings.TryGetProperty("schoolProfile", out var profile) && profile.TryGetProperty("configured", out var configured) && configured.ValueKind == JsonValueKind.True) return false;
        foreach (var key in new[] { "_localSync302", "_localSyncAck317", "_localSyncV2", "_localDeviceCommands326" })
            if (data.TryGetProperty(key, out var journal) && journal.ValueKind != JsonValueKind.Null) return false;
        var school = School(data);
        if (!ValidSchool(school) || !data.TryGetProperty("v12", out var version)) return false;
        bool SameSchool(JsonElement owner, string key) => Text(owner, key) is not { Length: > 0 } code || string.Equals(code, school, StringComparison.OrdinalIgnoreCase);
        if (!SameSchool(settings, "fixedSchoolCode") || settings.TryGetProperty("syncV6", out var sync) && !SameSchool(sync, "schoolId") ||
            version.TryGetProperty("tenant", out var tenant) && !SameSchool(tenant, "schoolId") ||
            version.TryGetProperty("schoolLicenseUsage", out var usage) && !SameSchool(usage, "schoolId")) return false;
        // Full startup-state fingerprint, not a whitelist of tables that may
        // contain user definitions or balances. The fixture is generated by
        // inspect-empty.cjs --native with all index.html controllers loaded.
        // Unknown or changed defaults fail closed and retain the original.
        return StartupFingerprint305(data) == "E7722240E830438BD422BCD8DB5683D7828618972C8708AA5BE35B1B94160921";
    }
    internal static string StartupFingerprint305(JsonElement data)
    {
        var text = data.GetRawText();
        if (text.Length > 256 * 1024) return "";
        var root = System.Text.Json.Nodes.JsonNode.Parse(text) as System.Text.Json.Nodes.JsonObject;
        if (root is null) return "";
        void Remove(System.Text.Json.Nodes.JsonNode? node, params string[] keys)
        {
            if (node is System.Text.Json.Nodes.JsonObject obj) foreach (var key in keys) obj.Remove(key);
        }
        bool GeneratedIds(System.Text.Json.Nodes.JsonNode? node, int first, int count)
        {
            if (node is not System.Text.Json.Nodes.JsonArray rows || rows.Count != count) return false;
            var seen = new System.Collections.Generic.HashSet<long>();
            for (var i = first; i < count; i++)
            {
                if (rows[i] is not System.Text.Json.Nodes.JsonObject row || row["id"] is not System.Text.Json.Nodes.JsonValue id ||
                    !id.TryGetValue<long>(out var number) || number < (1L << 40) || number > 9007199254740991L || !seen.Add(number)) return false;
                row["id"] = "generated-startup-row-" + i;
            }
            return true;
        }
        // Exact paths only: IDs in classes, money, relationships and records
        // are never removed. These three lists have generated starter IDs;
        // their full rows and all references elsewhere still enter the hash.
        if (!GeneratedIds(root["subjects"], 4, 15) || !GeneratedIds(root["termStates"], 0, 2) || !GeneratedIds(root["governorates"], 22, 23)) return "";
        if (root["years"] is not System.Text.Json.Nodes.JsonArray years || years.Count != 1 || years[0] is not System.Text.Json.Nodes.JsonObject year) return "";
        var name = year["name"]?.ToString() ?? "";
        var match = System.Text.RegularExpressions.Regex.Match(name, @"\A(\d{4}) / (\d{4})\z");
        if (!match.Success || !int.TryParse(match.Groups[1].Value, out var start) || !int.TryParse(match.Groups[2].Value, out var end) || end != start + 1 ||
            year["start"]?.ToString() != start + "-09-01" || year["end"]?.ToString() != end + "-06-30") return "";
        // defaultDb uses the device's local getFullYear at creation. An edited
        // year is not an untouched startup, even when its dates are consistent.
        var createdAt = root["v12"]?["createdAt"]?.ToString() ?? "";
        if (!DateTimeOffset.TryParseExact(createdAt, new[] { "yyyy-MM-dd'T'HH:mm:ss.FFFFFFF'Z'", "yyyy-MM-dd'T'HH:mm:ss'Z'" },
            System.Globalization.CultureInfo.InvariantCulture, System.Globalization.DateTimeStyles.AssumeUniversal, out var created) || start != created.LocalDateTime.Year) return "";
        year["name"] = "startup-year"; year["start"] = "startup-year-09-01"; year["end"] = "startup-year-06-30";
        var settings = root["settings"]; var v12 = root["v12"];
        Remove(settings, "schoolCode", "fixedSchoolCode", "syncUrl", "syncApiUrl", "syncToken", "fixedSecurityCode", "appVersion", "appBuild", "v11InstalledAt");
        Remove(settings?["syncV6"], "endpoint", "schoolId", "token"); Remove(settings?["v8"], "lastMigrationAt");
        Remove(v12, "createdAt", "accountingReconciledAt");
        Remove(v12?["tenant"], "schoolId", "endpoint", "token", "lastSyncAt", "status");
        Remove(v12?["schoolLicenseUsage"], "schoolId", "updatedAt");
        if (root["users"] is not System.Text.Json.Nodes.JsonArray accounts || accounts.Count != 1 || accounts[0] is not System.Text.Json.Nodes.JsonObject account) return "";
        using (var user = JsonDocument.Parse(account.ToJsonString())) if (!Manager495(user.RootElement)) return "";
        account["role"] = "admin"; Remove(account, "createdAt", "mustChangePassword");
        foreach (var item in root["termStates"]!.AsArray()) Remove(item, "openedAt", "updatedAt");
        if (root["audit"] is System.Text.Json.Nodes.JsonArray audit) foreach (var item in audit) Remove(item, "id", "time");
        if (root["financialAccounts"] is System.Text.Json.Nodes.JsonArray finance) foreach (var item in finance) Remove(item, "createdAt");
        void Write(Utf8JsonWriter writer, System.Text.Json.Nodes.JsonNode? value)
        {
            if (value is System.Text.Json.Nodes.JsonObject obj) { writer.WriteStartObject(); foreach (var pair in obj.OrderBy(p => p.Key, StringComparer.Ordinal)) { writer.WritePropertyName(pair.Key); Write(writer, pair.Value); } writer.WriteEndObject(); }
            else if (value is System.Text.Json.Nodes.JsonArray rows) { writer.WriteStartArray(); foreach (var row in rows) Write(writer, row); writer.WriteEndArray(); }
            else if (value is null) writer.WriteNullValue(); else value.WriteTo(writer);
        }
        using var stream = new MemoryStream();
        using (var writer = new Utf8JsonWriter(stream, new JsonWriterOptions { Encoder = System.Text.Encodings.Web.JavaScriptEncoder.UnsafeRelaxedJsonEscaping })) Write(writer, root);
        return Convert.ToHexString(System.Security.Cryptography.SHA256.HashData(stream.ToArray()));
    }
    public static bool AccountBinding495(JsonElement data, string school, string username)
        => School(data) == school.ToUpperInvariant() && data.TryGetProperty("settings", out var settings) &&
            settings.TryGetProperty("offlineAccount", out var binding) && Text(binding, "schoolId").ToUpperInvariant() == school.ToUpperInvariant() &&
            AccountName495(Text(binding, "username")) == AccountName495(username) && Text(binding, "userId").Length > 0 && Text(binding, "installationId").Length > 0;
    public static bool AccountCache495(JsonElement data, string school, string username)
    {
        if (!AccountBinding495(data, school, username) || !data.TryGetProperty("users", out var users) || users.ValueKind != JsonValueKind.Array || users.GetArrayLength() != 1 ||
            AccountName495(Text(users[0], "username")) != AccountName495(username) || Manager495(users[0]) ||
            data.TryGetProperty("_localSync302", out var adminBase) && adminBase.ValueKind != JsonValueKind.Null) return false;
        var settings = data.GetProperty("settings"); var user = data.GetProperty("users")[0];
        if (Text(settings.GetProperty("offlineAccount"), "userId") != Text(user, "id")) return false;
        var scoped = settings.TryGetProperty("officeScoped", out var office) && office.ValueKind == JsonValueKind.True ||
            data.TryGetProperty("v12", out var version) && version.TryGetProperty("scopedBootstrap", out var flag) && flag.ValueKind == JsonValueKind.True;
        if (!scoped) return false;
        if (data.TryGetProperty("_localSyncAck317", out var journal) && journal.ValueKind == JsonValueKind.Object)
        {
            if (journal.TryGetProperty("operations", out var operations) && operations.ValueKind == JsonValueKind.Array && operations.EnumerateArray().Any(o => Text(o, "status") is not ("Acknowledged" or "Skipped"))) return false;
            if (journal.TryGetProperty("groups", out var groups) && groups.ValueKind == JsonValueKind.Array && groups.EnumerateArray().Any(g => !g.TryGetProperty("completed", out var done) || done.ValueKind != JsonValueKind.True)) return false;
        }
        return true;
    }
    // Windows copies have independent SchoolData but MAUI preferences are shared.
    // A foreign folder's cached selection/lock must not turn an empty copy into
    // a remotely linked school. Actual files and authenticated data remain locked.
    public static bool Locked427(bool windows, bool authenticated, bool preference, bool file)
        => authenticated || file || !windows && preference;
    public static string Selected427(string directory, string candidate, bool windows = true)
    {
        if (!windows) return candidate;
        if (!ValidSchool(candidate)) return "";
        var file = System.IO.Path.Combine(directory, SchoolFile(candidate));
        return System.IO.File.Exists(file) || System.IO.File.Exists(System.IO.Path.ChangeExtension(file, ".db3")) ? candidate : "";
    }
    public const string DemoFile = "school-demo-local-233.json";
    public const string LockKey = "school.workspace.official-locked.v1";
    public static bool Demo(JsonElement data) => data.ValueKind == JsonValueKind.Object && data.TryGetProperty("settings", out var s) && s.TryGetProperty("demoOffline", out var v) && v.ValueKind == JsonValueKind.True;
    public static bool Official(JsonElement data)
    {
        if (data.ValueKind != JsonValueKind.Object || Demo(data)) return false;
        if (data.TryGetProperty("settings", out var s)) {
            if (s.TryGetProperty("workspaceOfficialAuthenticated", out var a) && a.ValueKind == JsonValueKind.True) return true;
            if (s.TryGetProperty("offlineAccount", out var o) && o.ValueKind == JsonValueKind.Object && Text(o,"username").Length > 0 && Text(o,"schoolId").Length > 0) return true;
        }
        return data.TryGetProperty("v12", out var v12) && v12.TryGetProperty("tenant", out var t) && t.TryGetProperty("registered", out var r) && r.ValueKind == JsonValueKind.True && Text(t,"schoolId").Length > 0;
    }
    public static string School(JsonElement data)
    {
        var code=data.TryGetProperty("settings",out var s)?Text(s,"schoolCode"):"";
        if(code.Length==0&&data.TryGetProperty("v12",out var v)&&v.TryGetProperty("tenant",out var t))code=Text(t,"schoolId");
        return code.ToUpperInvariant();
    }
    public static bool ParentAccount(JsonElement data,string username)
    {
        if(!data.TryGetProperty("users",out var users)||users.ValueKind!=JsonValueKind.Array)return false;
        foreach(var u in users.EnumerateArray())if(string.Equals(Text(u,"username"),username,StringComparison.OrdinalIgnoreCase)&&!(u.TryGetProperty("active",out var a)&&a.ValueKind==JsonValueKind.False)&&Text(u,"deletedAt").Length==0&&Text(u,"accountStatus").ToLowerInvariant() is not ("disabled" or "deleted")){
            var role=Text(u,"role").Replace(" ","").ToLowerInvariant();return role=="parent"||role=="guardian"||role=="وليأمر";
        }
        return false;
    }
    // The multi-school path preserves an existing target file byte-for-byte.
    // Roles and permissions are still validated by the normal login/controller.
    public static bool Account489(JsonElement data, string username)
    {
        if (data.ValueKind != JsonValueKind.Object || Demo(data) || string.IsNullOrWhiteSpace(username) ||
            !data.TryGetProperty("users", out var users) || users.ValueKind != JsonValueKind.Array) return false;
        foreach (var user in users.EnumerateArray())
            if (string.Equals(Text(user, "username").Trim(), username.Trim(), StringComparison.OrdinalIgnoreCase) &&
                Text(user, "id").Length > 0 && Text(user, "role").Length > 0 &&
                !(user.TryGetProperty("active", out var active) && active.ValueKind == JsonValueKind.False) &&
                Text(user, "deletedAt").Length == 0 &&
                Text(user, "accountStatus").ToLowerInvariant() is not ("disabled" or "deleted")) return true;
        return false;
    }
    public static void AssertSchoolAccount489(JsonElement data, string school, string username)
    {
        if (!ValidSchool(school) || School(data) != school.ToUpperInvariant() || !Account489(data, username))
            throw new InvalidDataException("الحساب أو بيانات المدرسة لا تطابق المساحة المطلوبة.");
        if (data.TryGetProperty("settings", out var settings) && Text(settings, "schoolCode") is { Length: > 0 } first &&
            !string.Equals(first, school, StringComparison.OrdinalIgnoreCase) ||
            data.TryGetProperty("v12", out var version) && version.TryGetProperty("tenant", out var tenant) &&
            Text(tenant, "schoolId") is { Length: > 0 } second && !string.Equals(second, school, StringComparison.OrdinalIgnoreCase))
            throw new InvalidDataException("تعارضت هوية قاعدة المدرسة؛ لم تُفتح مساحة أخرى فوقها.");
    }
    public static void AssertParentReplacement487(JsonElement prior, JsonElement incoming, string username)
    {
        if(School(prior)!=School(incoming)||!ParentAccount(prior,username)||!ParentAccount(incoming,username))
            throw new InvalidOperationException("لا تطابق النسخة الجديدة حساب ولي الأمر والمدرسة المحفوظة.");
        if(prior.TryGetProperty("v12",out var v)&&v.TryGetProperty("portalQueue",out var queue)&&queue.ValueKind==JsonValueKind.Array&&queue.GetArrayLength()>0)
        {
            if(!incoming.TryGetProperty("v12",out var next)||!next.TryGetProperty("portalQueue",out var retained)||!JsonElement.DeepEquals(queue,retained))
                throw new InvalidOperationException("لم تُحفظ العمليات المعلقة للمدرسة المطلوبة؛ لم تُستبدل نسختها.");
        }
        if(prior.TryGetProperty("_localSyncAck317",out var journal))
        {
            if(journal.TryGetProperty("operations",out var operations)&&operations.ValueKind==JsonValueKind.Array)
                foreach(var operation in operations.EnumerateArray())if(Text(operation,"status") is not ("Acknowledged" or "Skipped"))
                    throw new InvalidOperationException("توجد عمليات إدارية غير محسومة في النسخة المطلوبة.");
            if(journal.TryGetProperty("groups",out var groups)&&groups.ValueKind==JsonValueKind.Array)
                foreach(var group in groups.EnumerateArray())if(!group.TryGetProperty("completed",out var done)||done.ValueKind!=JsonValueKind.True)
                    throw new InvalidOperationException("توجد معاملة إدارية غير مكتملة في النسخة المطلوبة.");
        }
        if(prior.TryGetProperty("_localSync302",out var legacy)&&legacy.TryGetProperty("changes",out var pending)&&pending.ValueKind==JsonValueKind.Array&&pending.GetArrayLength()>0)
            throw new InvalidOperationException("توجد تغييرات محلية غير محسومة في النسخة المطلوبة.");
    }
    public static string Text(JsonElement e, string key) => e.ValueKind == JsonValueKind.Object && e.TryGetProperty(key,out var v) ? v.ValueKind == JsonValueKind.String ? v.GetString() ?? "" : v.ValueKind == JsonValueKind.Number ? v.GetRawText() : "" : "";
    public static (string Username, string School) AuthenticationProof(string request, string response)
    {
        var proof = AuthenticationProof495(request, response); return (proof.Username, proof.School);
    }
    public static (string Username, string School, bool Administrative) AuthenticationProof495(string request, string response)
    {
        using var req=JsonDocument.Parse(request); using var res=JsonDocument.Parse(response); var q=req.RootElement; var r=res.RootElement;
        var action=Text(q,"action"); var name=Text(q,"username").Trim();
        if ((action!="account_login" && action!="bootstrap") || name.Length==0 || !r.TryGetProperty("ok",out var ok) || ok.ValueKind!=JsonValueKind.True || !r.TryGetProperty("database",out var db) || Demo(db) || !db.TryGetProperty("users",out var users) || users.ValueKind!=JsonValueKind.Array) return ("","",false);
        var school=Text(r,"schoolId"); if(school.Length==0)school=Text(q,"schoolId"); if(school.Length==0)return ("","",false);
        var requested=Text(q,"schoolId");var dataSchool=School(db);if(requested.Length>0&&!string.Equals(requested,school,StringComparison.OrdinalIgnoreCase)||dataSchool.Length>0&&!string.Equals(dataSchool,school,StringComparison.OrdinalIgnoreCase))return ("","",false);
        foreach(var u in users.EnumerateArray())if(string.Equals(Text(u,"username").Trim(),name,StringComparison.OrdinalIgnoreCase) && !(u.TryGetProperty("active",out var active) && active.ValueKind==JsonValueKind.False))return (name,school,ManagementAccount495(db,name)&&!(r.TryGetProperty("scoped",out var scoped)&&scoped.ValueKind==JsonValueKind.True));
        return ("","",false);
    }
}
