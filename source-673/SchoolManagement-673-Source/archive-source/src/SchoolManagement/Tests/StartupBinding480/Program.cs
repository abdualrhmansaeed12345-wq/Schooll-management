using System.Diagnostics;
using System.Reflection;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using SchoolManagement.Mobile;

internal static class Program480
{
    const string School = "SCH-QAREOPENAAA", Other = "SCH-QAOTHERAAA";
    static string Hash(string path) => Convert.ToHexString(SHA256.HashData(File.ReadAllBytes(path)));
    static void Check(bool condition, string reason) { if (!condition) throw new Exception(reason); Console.WriteLine("PASS " + reason); }
    static async Task<int> Main(string[] args)
    {
        Console.OutputEncoding = new UTF8Encoding(false);
        if (args.Length != 2 || args[0] is not ("parent" or "child")) throw new ArgumentException("An isolated QA directory and mode are required.");
        var root = Path.GetFullPath(args[1]);
        if (!root.StartsWith(Path.GetFullPath(Path.GetTempPath()), StringComparison.OrdinalIgnoreCase) || !Path.GetFileName(root).StartsWith("BindingBom480-", StringComparison.Ordinal)) throw new InvalidOperationException("Not an isolated temporary fixture.");
        var data = Path.Combine(root, "data"); var home = Path.Combine(root, "device"); var lockPath = Path.Combine(data, "school-official-workspace.lock");
        if (args[0] == "child")
        {
            if (!Directory.Exists(data) || !File.Exists(lockPath)) throw new InvalidOperationException("Parent fixture is required.");
            try { var ctx = SchoolDataBinding476.Ensure(data, home, null, School); SchoolDataBinding476.AssertAdmitted(ctx, School); Console.WriteLine("CHILD_REOPEN_ACCEPTED"); return 0; }
            catch (Exception error) { Console.WriteLine(JsonSerializer.Serialize(new { childRejected = true, type = error.GetType().Name, error = error.Message })); return 23; }
        }
        if (Directory.Exists(root)) throw new InvalidOperationException("A fresh fixture is required; preserve previous attempts.");
        Directory.CreateDirectory(data);
        var dataPath = Path.Combine(data, "school-management-v1393.json");
        await File.WriteAllBytesAsync(dataPath, JsonSerializer.SerializeToUtf8Bytes(new { settings = new { schoolCode = School, workspaceOfficialAuthenticated = true }, v12 = new { tenant = new { schoolId = School, registered = true } }, students = new[] { new { id = "SYNTHETIC-480", name = "No real customer data" } } }));
        var before = Hash(dataPath); var context = SchoolDataBinding476.Ensure(data, home, null, School); SchoolDataBinding476.AssertAdmitted(context, School);
        Check(Hash(dataPath) == before, "First admission preserves data bytes");
        var stamp = Hash(Path.Combine(data, SchoolDataBinding476.StampName)); var privateKey = Hash(Path.Combine(home, "device-key476.dpapi"));
        var temp = lockPath + ".tmp";
        await File.WriteAllTextAsync(temp, JsonSerializer.Serialize(new { schoolId = School, lockedAt = DateTimeOffset.UtcNow }), Encoding.UTF8);
        File.Move(temp, lockPath, true);
        var lockBytes = File.ReadAllBytes(lockPath); Check(lockBytes.AsSpan().StartsWith(new byte[] { 0xef, 0xbb, 0xbf }), "Exact WorkspaceHost writer emits UTF8 BOM");
        var start = new ProcessStartInfo(Environment.ProcessPath!) { RedirectStandardOutput = true, RedirectStandardError = true, UseShellExecute = false };
        if (Path.GetFileNameWithoutExtension(Environment.ProcessPath!).Equals("dotnet", StringComparison.OrdinalIgnoreCase)) start.ArgumentList.Add(Assembly.GetExecutingAssembly().Location);
        start.ArgumentList.Add("child"); start.ArgumentList.Add(root);
        using var child = Process.Start(start)!; var output = await child.StandardOutput.ReadToEndAsync(); var errorText = await child.StandardError.ReadToEndAsync(); await child.WaitForExitAsync();
        Console.Write(output); Console.Write(errorText);
        Check(Hash(dataPath) == before && Hash(lockPath) == Convert.ToHexString(SHA256.HashData(lockBytes)), "Restart inspection leaves school data and lock bytes unchanged");
        Check(Hash(Path.Combine(data, SchoolDataBinding476.StampName)) == stamp && Hash(Path.Combine(home, "device-key476.dpapi")) == privateKey, "Restart inspection retains stamp and existing private key");
        if (child.ExitCode != 0) { Console.WriteLine("REPRODUCED_BOM_STARTUP_FAILURE"); return 23; }
        var copy = Path.Combine(root, "copied"); Directory.CreateDirectory(copy); foreach (var f in Directory.EnumerateFiles(data)) File.Copy(f, Path.Combine(copy, Path.GetFileName(f)));
        var refused = false;
        try { SchoolDataBinding476.Ensure(copy, Path.Combine(root, "different-device"), null); } catch (SchoolDeviceApprovalRequired476) { refused = true; }
        Check(refused, "Copy to another device identity remains refused after BOM compatibility repair");
        refused = false; try { SchoolDataBinding476.AssertAdmitted(context, Other); } catch (SchoolDeviceApprovalRequired476) { refused = true; }
        Check(refused, "Another school remains unauthorized");
        await File.WriteAllTextAsync(lockPath, JsonSerializer.Serialize(new { schoolId = School }), new UTF8Encoding(false));
        SchoolDataBinding476.Ensure(data, home, null, School); Check(true, "UTF8 without BOM remains accepted");
        foreach (var bad in new[] { new byte[] { 0xef, 0xbb, 0xbf }, new byte[] { 0xef, 0xbb, 0xbf, 0xef, 0xbb, 0xbf, 0x7b, 0x7d }, Encoding.UTF8.GetBytes("{malformed}"), new byte[] { 0xff, 0xfe, 0x7b, 0, 0x7d, 0 } })
        {
            await File.WriteAllBytesAsync(lockPath, bad); refused = false;
            try { SchoolDataBinding476.Ensure(data, home, null, School); } catch (Exception ex) when (ex is JsonException or InvalidDataException) { refused = true; }
            Check(refused, "Malformed/empty/doubled BOM or unsupported encoding is rejected");
            Check(Hash(dataPath) == before && Hash(Path.Combine(data, SchoolDataBinding476.StampName)) == stamp, "Malformed lock refusal preserves data and approval");
        }
        await File.WriteAllBytesAsync(lockPath, lockBytes);
        SchoolDataBinding476.Ensure(data, home, null, School); Check(true, "Existing BOM-bearing lock reopens again without rewriting");
        Console.WriteLine("BINDING_BOM480_PASS"); return 0;
    }
}
