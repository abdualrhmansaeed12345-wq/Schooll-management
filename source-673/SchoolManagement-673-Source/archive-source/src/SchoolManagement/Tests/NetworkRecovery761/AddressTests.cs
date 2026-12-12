#if WINDOWS
using System;
using System.Linq;
using System.Net.NetworkInformation;
using System.Runtime.CompilerServices;
using SchoolManagement.Mobile;

internal static class AddressTests
{
    [ModuleInitializer]
    internal static void Verify()
    {
        var none = SchoolLanNetwork435.ReadAddresses761<int>(
            () => throw new NetworkInformationException(), _ => throw new Exception("No adapter expected"));
        if (none.Addresses.Length != 0 || !none.Partial) throw new Exception("Discovery was not isolated");
        var some = SchoolLanNetwork435.ReadAddresses761(() => new[] { 1, 2, 3 }, n => n switch {
            1 => new[] { "192.168.1.8", "192.168.1.8" },
            2 => throw new UnauthorizedAccessException(),
            _ => new[] { "10.2.1.3", "127.0.0.1", "203.0.113.5" }
        });
        if (!some.Partial || !some.Addresses.SequenceEqual(new[] { "192.168.1.8", "10.2.1.3" }))
            throw new Exception("Lost healthy adapter, duplicate or non-private address");
        var recovered = SchoolLanNetwork435.ReadAddresses761(() => new[] { 1 }, _ => new[] { "10.0.0.4" });
        if (recovered.Partial || recovered.Addresses.Single() != "10.0.0.4") throw new Exception("Stale adapter state");
        try
        {
            SchoolLanNetwork435.ReadAddresses761<int>(() => new[] { 1 }, _ => throw new FormatException());
            throw new Exception("Unexpected errors must propagate");
        }
        catch (FormatException) { }
    }
}
#endif
