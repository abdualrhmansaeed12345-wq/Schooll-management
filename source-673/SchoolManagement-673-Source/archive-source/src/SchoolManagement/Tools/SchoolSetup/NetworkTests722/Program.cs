using SchoolSetup;

var passed = 0;
void Check(bool value, string label)
{
    if (!value) throw new Exception("FAIL: " + label);
    passed++;
    Console.WriteLine("PASS: " + label);
}
void Reject(string value, SetupConnectionMode722 mode)
{
    try { SetupNetwork722.ValidateAddress(value, mode); }
    catch (IOException) { Check(true, "reject " + mode + " " + value); return; }
    throw new Exception("Unexpectedly accepted " + mode + " " + value);
}

foreach (var address in new[] { "10.23.4.5", "172.16.0.1", "172.31.255.254", "192.168.8.42" })
    Check(SetupNetwork722.ValidateAddress(address, SetupConnectionMode722.Lan) == address, "private LAN accepted " + address);
foreach (var address in new[] { "", "127.0.0.1", "0.0.0.0", "8.8.8.8", "172.15.1.1", "172.32.1.1", "169.254.3.4", "224.0.0.1", "255.255.255.255", "::1", "::ffff:192.168.1.1", "192.168.1.256", "192.168.1", "0xC0.168.1.1", "192.168.001.1", "3232235777", "192.168.1.2:80", "https://192.168.1.2", "192.168.1.2;whoami", "192.168.1.2\nignored" })
    Reject(address, SetupConnectionMode722.Lan);
Check(SetupNetwork722.ValidateAddress(" 192.168.1.2 ", SetupConnectionMode722.Lan) == "192.168.1.2", "trim surrounding whitespace");
Check(SetupNetwork722.ValidateAddress("127.0.0.1", SetupConnectionMode722.LocalOnly) == "127.0.0.1", "explicit loopback mode");
Reject("127.1", SetupConnectionMode722.LocalOnly);
Reject("127.0.0.2", SetupConnectionMode722.LocalOnly);
Reject("192.168.1.2", SetupConnectionMode722.LocalOnly);
Check(SetupNetwork722.ValidateAddress("", SetupConnectionMode722.External) == "", "external mode without adapter");
Reject("192.168.1.2", SetupConnectionMode722.External);

var fixture = """
Windows IP Configuration

Ethernet adapter eth0:
   Connection-specific DNS Suffix . : school.local
   IPv4 Address. . . . . . . . . . . : 192.168.88.21(Preferred)
   Subnet Mask . . . . . . . . . . . : 255.255.255.0
   Default Gateway . . . . . . . . . : 192.168.88.1
   DNS Servers . . . . . . . . . . . : 192.168.88.53

Ethernet adapter eth0-copy:
   IP Address. . . . . . . . . . . . : 192.168.88.21

محول الشبكة اللاسلكية Wi-Fi:
   عنوان IPv4. . . . . . . . . . . . : ‏10.12.3.8(مفضل)
   البوابة الافتراضية . . . . . . . : 10.12.3.1
   خادم IPv4 DNS . . . . . . . . . . : 10.12.3.53

Carte Ethernet virtuelle:
   Adresse IPv4. . . . . . . . . . . : 172.20.10.4(préféré)

Unknown adapter:
   IPv4 Address . . . . . . . . . . : 169.254.1.2
   IPv4 Address . . . . . . . . . . : 192.168.1.256
   IPv4 Address . . . . . . . . . . : 192.168.1.2 attacker
   IPv6 Address . . . . . . . . . . : fe80::1
   Default Gateway IPv4 . . . . . . : 10.1.1.1
   IPv4 DNS . . . . . . . . . . . . : 10.1.1.53
   Subnet Mask IPv4 . . . . . . . . : 10.0.0.0
""";
var parsed = SetupNetwork722.ParseIpConfig(fixture);
Check(parsed.Count == 3, "ipconfig returns only three owned addresses and deduplicates");
Check(parsed.Select(item => item.Address).SequenceEqual(new[] { "192.168.88.21", "10.12.3.8", "172.20.10.4" }), "English Wine, Arabic and French IPv4 labels");
Check(parsed[0].Adapter.Contains("eth0"), "eth0 adapter label retained");
Check(parsed.All(item => item.Source == "ipconfig"), "fallback provenance retained");
Check(SetupNetwork722.ParseIpConfig("Default Gateway: 192.168.1.1\nDNS Servers: 192.168.1.53\nSubnet Mask: 255.255.255.0").Count == 0, "never infer own address from gateway, DNS or mask");
Check(SetupNetwork722.ParseIpConfig("Passerelle IPv4: 192.168.1.1\nعنوان بوابة IPv4: 192.168.1.1\nIPv4 DNS Address: 192.168.1.53").Count == 0, "unknown IPv4 label is not treated as an owned address");
Check(SetupNetwork722.ParseIpConfig("").Count == 0, "empty ipconfig output is safe");

await SetupNetwork722.VerifyBindableAsync("127.0.0.1", SetupConnectionMode722.LocalOnly);
Check(true, "real TCP bind/connect/nonce exchange on loopback");
await SetupNetwork722.VerifyBindableAsync("", SetupConnectionMode722.External);
Check(true, "external mode does not need a local socket");
using (var cancelled = new CancellationTokenSource())
{
    cancelled.Cancel();
    try { await SetupNetwork722.VerifyBindableAsync("127.0.0.1", SetupConnectionMode722.LocalOnly, cancelled.Token); throw new Exception("Expected cancellation"); }
    catch (OperationCanceledException) { Check(true, "socket probe respects caller cancellation"); }
}
using (var timeout = new CancellationTokenSource(TimeSpan.FromSeconds(15)))
{
    var report = await SetupNetwork722.DiscoverAsync(true, timeout.Token);
    Check(report.Candidates.Select(item => item.Address).Distinct().Count() == report.Candidates.Count, "real discovery produces no duplicate addresses");
    foreach (var candidate in report.Candidates)
        Check(SetupNetwork722.ValidateAddress(candidate.Address, SetupConnectionMode722.Lan) == candidate.Address, "real discovery candidate is a valid private IPv4");
    Console.WriteLine("Native discovery candidates: " + report.Candidates.Count + "; diagnostics: " + report.Diagnostics.Count);
}
Check(SetupNetwork722.CanOfferAddress744(new("127.0.0.1", "loopback", "test")), "owned loopback is bindable");
Check(!SetupNetwork722.CanOfferAddress744(new("invalid", "stale", "test")), "malformed discovery candidate excluded");
Check(!SetupNetwork722.CanOfferAddress744(new("192.0.2.249", "unassigned fixture", "test")), "unassigned address excluded before selection");
if (args.Contains("--require-lan"))
{
    var live = await SetupNetwork722.DiscoverAsync(true);
    if (live.Candidates.Count == 0) throw new IOException("Windows runner has no private LAN interface to test.");
    await SetupNetwork722.VerifyBindableAsync(live.Candidates[0].Address, SetupConnectionMode722.Lan);
    Check(true, "real TCP bind, connect and nonce exchange on a discovered private LAN address");
}
Console.WriteLine("NETWORK_TESTS722_PASSED=" + passed);
