using System;
using System.IO;
using System.Reflection;
using System.Threading.Tasks;
using Microsoft.Maui.Storage;
namespace SchoolManagement.Mobile;
internal static class EmbeddedUiAssets
{
    internal static async Task<Stream> OpenAsync(string name)
    {
#if WINDOWS
        var safe = name.Replace('\\', '/').TrimStart('/');
        if (safe.Contains("..", StringComparison.Ordinal) || safe.Contains(':')) throw new InvalidDataException("Invalid UI asset name.");
        return Assembly.GetExecutingAssembly().GetManifestResourceStream("SchoolEmbedded/" + safe.Replace('/', '\\'))
            ?? Assembly.GetExecutingAssembly().GetManifestResourceStream("SchoolEmbedded/" + safe)
            ?? throw new FileNotFoundException("Embedded UI asset missing: " + safe);
#else
        return await FileSystem.Current.OpenAppPackageFileAsync(name);
#endif
    }
    internal static async Task<byte[]> ReadBytesAsync(string name)
    {
        await using var stream = await OpenAsync(name);
        using var memory = new MemoryStream();
        await stream.CopyToAsync(memory);
        return memory.ToArray();
    }
}


