using System.Runtime.InteropServices;
using System.Security.Cryptography;
using SchoolSetup;

if (!OperatingSystem.IsWindows()) throw new PlatformNotSupportedException("SCM regression must run on Windows with administrator rights.");
var id = "SCH-QATEST" + Convert.ToHexString(RandomNumberGenerator.GetBytes(7)).Replace('0', 'G').Replace('1', 'H');
var name = "IntegratedSchool-" + id;
var directory = Path.Combine(Path.GetTempPath(), "School Setup 722 QA " + Guid.NewGuid().ToString("N"));
var executable = Path.Combine(directory, "SchoolSetup.exe");
var expectedCommand = '"' + executable + "\" --service " + id;
bool created = false;
int assertions = 0;
void Check(bool valid, string reason) { if (!valid) throw new Exception(reason); assertions++; }
try
{
    foreach (var invalid in new[] { "Spooler", "IntegratedSchool-SCH-ABCDEF'", "IntegratedSchool-SCH-ABCDEF\n", "*", "IntegratedSchool-SCH-ABC001" })
    {
        try { SetupHostCompatibility722.ServiceInfo(invalid); throw new Exception("An invalid or unrelated service was admitted."); }
        catch (ArgumentException) { assertions++; }
    }
    Check(!SetupHostCompatibility722.ServiceInfo(name).Exists, "Disposable QA service unexpectedly exists.");
    Directory.CreateDirectory(directory);
    // This file is never launched. The pending service stays stopped throughout
    // the test; it contains no school, database, key or registration credentials.
    File.Copy(Environment.ProcessPath!, executable);
    var service = SetupHostCompatibility722.CreateSchoolService(directory, id, pendingApproval: true);
    created = true;
    Check(service.Exists && service.Name == name, "The native SCM did not confirm the created service.");
    Check(service.PathName == expectedCommand, "The path containing spaces was not quoted exactly.");
    Check(service.StartName is "NT AUTHORITY\\LocalService" or "NT AUTHORITY\\Local Service", "The service did not retain LocalService.");
    Check(service.StartType == 3 && service.State == "Stopped", "Pending service can start automatically.");
    Check(SetupHostCompatibility722.SchoolServices().Any(item => item.Name == name && item.PathName == expectedCommand), "Native enumeration omitted the school service.");
    try { SetupHostCompatibility722.CreateSchoolService(directory, id, pendingApproval: true); throw new Exception("Duplicate service creation was accepted."); }
    catch (InvalidOperationException) { assertions++; }
    Check(SetupHostCompatibility722.ServiceInfo(name) == service, "A duplicate attempt changed the service configuration.");
    Console.WriteLine($"PASS {assertions} native SCM assertions: exact quoted path, restricted account, manual stopped service, enumeration and duplicate protection.");
}
finally
{
    // Delete only the unique fixture whose exact command and account we own.
    // Never stop a running service or remove an unrelated fixture on failure.
    var service = SetupHostCompatibility722.ServiceInfo(name);
    if (service.Exists)
    {
        if (service.PathName != expectedCommand || service.State != "Stopped" ||
            service.StartName is not ("NT AUTHORITY\\LocalService" or "NT AUTHORITY\\Local Service"))
            throw new Exception("QA cleanup refused an unexpected service; inspect the disposable fixture manually.");
        var manager = Native.OpenSCManager(null, null, 1);
        if (manager == IntPtr.Zero) throw new Exception("QA cleanup could not open SCM.");
        try
        {
            var handle = Native.OpenService(manager, name, 0x10000);
            if (handle == IntPtr.Zero) throw new Exception("QA cleanup could not open its service.");
            try { if (!Native.DeleteService(handle)) throw new Exception("QA cleanup could not delete its stopped service."); }
            finally { Native.CloseServiceHandle(handle); }
        }
        finally { Native.CloseServiceHandle(manager); }
    }
    if (created) Check(!SetupHostCompatibility722.ServiceInfo(name).Exists, "QA service survived deletion.");
    if (Directory.Exists(directory)) Directory.Delete(directory, recursive: true);
}

internal static class Native
{
    [DllImport("advapi32.dll", EntryPoint="OpenSCManagerW", CharSet=CharSet.Unicode, SetLastError=true)]
    internal static extern IntPtr OpenSCManager(string? machine, string? database, uint access);
    [DllImport("advapi32.dll", EntryPoint="OpenServiceW", CharSet=CharSet.Unicode, SetLastError=true)]
    internal static extern IntPtr OpenService(IntPtr manager, string name, uint access);
    [DllImport("advapi32.dll", SetLastError=true)]
    [return:MarshalAs(UnmanagedType.Bool)] internal static extern bool DeleteService(IntPtr service);
    [DllImport("advapi32.dll")]
    [return:MarshalAs(UnmanagedType.Bool)] internal static extern bool CloseServiceHandle(IntPtr handle);
}
