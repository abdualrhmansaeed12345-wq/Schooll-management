using System;
using System.IO;
using System.Threading;
public static class FakeVpn441
{
    public static int Main(string[] arguments)
    {
        if (arguments.Length != 2 || arguments[0] != "ip" || arguments[1] != "-4") return 99;
        var mode = Environment.GetEnvironmentVariable("SCHOOL_FAKE_VPN441_MODE");
        var pidFile = Environment.GetEnvironmentVariable("SCHOOL_FAKE_VPN441_PIDFILE");
        if (!string.IsNullOrEmpty(pidFile)) File.WriteAllText(pidFile, System.Diagnostics.Process.GetCurrentProcess().Id.ToString());
        if (mode == "timeout") { Thread.Sleep(30000); return 0; }
        if (mode == "failure") { Console.Error.WriteLine("Synthetic VPN not signed in"); return 56; }
        if (mode == "empty") return 0;
        Console.WriteLine(" 100.64.0.2 ");
        return 0;
    }
}
