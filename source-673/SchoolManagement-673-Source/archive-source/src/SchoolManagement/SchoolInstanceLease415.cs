using System;
using System.IO;
using System.Security.Cryptography;
using System.Text;
using System.Threading;

namespace SchoolManagement.Mobile;

// Retain this handle for the process lifetime. A second writer in the same
// installation is refused before opening SchoolData; independent folders work.
internal static class SchoolInstanceLease415
{
    internal static string Name(string directory)
    {
        var canonical = Path.TrimEndingDirectorySeparator(Path.GetFullPath(directory)).ToUpperInvariant();
        return "Local\\SchoolManagement415_" + Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(canonical)));
    }
    internal static bool TryAcquire(string directory, out Mutex? lease)
    {
        lease = new Mutex(initiallyOwned: true, name: Name(directory), createdNew: out var created);
        if (created) return true;
        lease.Dispose(); lease = null;
        return false;
    }
}
