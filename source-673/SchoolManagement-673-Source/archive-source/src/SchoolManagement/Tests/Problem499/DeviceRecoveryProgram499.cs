using System.Security.Cryptography;
using System.Text.Json;
using SchoolManagement.Mobile;

internal static class DeviceRecoveryProgram499
{
    private const string School = "SCH-TESTRECOVERY", Other = "SCH-OTHERRECOVERY";
    private static readonly List<object> Results = [];
    private static void Check(bool value, string message) { if (!value) throw new Exception(message); }
    private static string Hash(string file) => Convert.ToHexString(SHA256.HashData(File.ReadAllBytes(file)));
    private static void Refused(Action action)
    {
        try { action(); } catch (SchoolDeviceApprovalRequired476) { return; }
        throw new Exception("Unapproved recovery succeeded.");
    }
    public static int Main(string[] args)
    {
        if (!OperatingSystem.IsWindows() || args.Length != 1) throw new ArgumentException("Windows and a new synthetic fixture root are required.");
        var root = Path.GetFullPath(args[0]);
        if (!Path.GetFileName(root).StartsWith("DeviceRecovery499-", StringComparison.Ordinal) || Directory.Exists(root)) throw new ArgumentException("Fresh isolated fixture directory required.");
        Directory.CreateDirectory(root);
        void Run(string name, Action<string> action)
        {
            var area = Path.Combine(root, "case-" + Results.Count); Directory.CreateDirectory(area);
            try { action(area); Results.Add(new { name, ok = true }); }
            catch (Exception error) { Results.Add(new { name, ok = false, error = error.Message }); }
        }
        (string Data, string Home, string Stamp, string Ledger) Approved(string area, bool owner = false)
        {
            var data = Path.Combine(area, "SchoolData"); var home = Path.Combine(area, "DeviceHome");
            var context = SchoolDataBinding476.Ensure(data, home, null, owner ? "" : School);
            if (owner)
            {
                var request = SchoolDataBinding476.CreateRequest(context, School);
                SchoolDataBinding476.Apply(context, request, SchoolDeviceGrant476.IssueTest(request));
            }
            return (data, home, Path.Combine(data, SchoolDataBinding476.StampName), Directory.GetFiles(Path.Combine(home, "bindings"), "*.dpapi").Single());
        }
        foreach (var owner in new[] { false, true }) Run(owner ? "Same device retains signed school admission after folder loss" : "Original host retains approval after folder loss", area =>
        {
            var p = Approved(area, owner); var key = Hash(Path.Combine(p.Home, "device-key476.dpapi")); var ledger = Hash(p.Ledger); var stamp = Hash(p.Stamp);
            File.Delete(p.Stamp);
            foreach (var history in Directory.GetFiles(p.Data, SchoolDataBinding476.StampName + ".before-*")) File.Delete(history);
            Directory.Delete(p.Data, false);
            var recovered = SchoolDataBinding476.Ensure(p.Data, p.Home, null, owner ? "" : School);
            SchoolDataBinding476.AssertAdmitted(recovered, School);
            Check(Hash(p.Stamp) == stamp && Hash(p.Ledger) == ledger && Hash(Path.Combine(p.Home, "device-key476.dpapi")) == key, "Recovery changed the existing protected identity or admissions.");
            SchoolDataBinding476.Ensure(p.Data, p.Home, null, owner ? "" : School);
            Refused(() => SchoolDataBinding476.AssertAdmitted(recovered, Other));
        });
        Run("Missing stamp alongside business data remains rejected", area =>
        {
            var p = Approved(area); File.Delete(p.Stamp);
            var file = Path.Combine(p.Data, "school-management-v1393.json"); File.WriteAllText(file, JsonSerializer.Serialize(new { settings = new { schoolCode = School }, students = new[] { new { id = "SYNTHETIC499" } } }));
            var before = Hash(file); Refused(() => SchoolDataBinding476.Ensure(p.Data, p.Home, null, School));
            Check(Hash(file) == before && !File.Exists(p.Stamp), "Business data or missing stamp was replaced.");
        });
        Run("Unknown remaining files are not treated as a deleted folder", area =>
        {
            var p = Approved(area); File.Delete(p.Stamp); File.WriteAllText(Path.Combine(p.Data, "unrecognized.db"), "SYNTHETIC499");
            Refused(() => SchoolDataBinding476.Ensure(p.Data, p.Home, null, School)); Check(!File.Exists(p.Stamp), "Unexpected remaining data was admitted.");
        });
        Run("Ledger from another device identity cannot restore an empty folder", area =>
        {
            var a = Approved(Path.Combine(area, "first"), true); var b = Approved(Path.Combine(area, "second"), true);
            File.Copy(a.Ledger, b.Ledger, true); File.Delete(b.Stamp);
            Refused(() => SchoolDataBinding476.Ensure(b.Data, b.Home, null)); Check(!File.Exists(b.Stamp), "Foreign ledger restored a stamp.");
        });
        Run("Damaged protected ledger is retained and rejected", area =>
        {
            var p = Approved(area); File.Delete(p.Stamp); File.WriteAllText(p.Ledger, "SYNTHETIC-DAMAGED499"); var before = Hash(p.Ledger);
            Refused(() => SchoolDataBinding476.Ensure(p.Data, p.Home, null, School)); Check(Hash(p.Ledger) == before && !File.Exists(p.Stamp), "Corrupt authority was replaced.");
        });
        Run("Original-host admission still needs the same verified host school", area =>
        {
            var p = Approved(area); File.Delete(p.Stamp);
            Refused(() => SchoolDataBinding476.Ensure(p.Data, p.Home, null, Other)); Check(!File.Exists(p.Stamp), "Host school changed during recovery.");
        });
        Run("Empty unapproved client stays unapproved after stamp loss", area =>
        {
            var data = Path.Combine(area, "SchoolData"); var home = Path.Combine(area, "DeviceHome");
            SchoolDataBinding476.Ensure(data, home, null); File.Delete(Path.Combine(data, SchoolDataBinding476.StampName));
            var recovered = SchoolDataBinding476.Ensure(data, home, null); Refused(() => SchoolDataBinding476.AssertAdmitted(recovered, School));
        });
        var ok = Results.All(row => JsonSerializer.SerializeToElement(row).GetProperty("ok").GetBoolean());
        var output = JsonSerializer.Serialize(new { ok, checks = Results.Count, results = Results, realDataRead = false, issuer = "Ephemeral synthetic test issuer; production key untouched" }, new JsonSerializerOptions { WriteIndented = true });
        File.WriteAllText(Path.Combine(root, "result.json"), output); Console.WriteLine(output); return ok ? 0 : 1;
    }
}
