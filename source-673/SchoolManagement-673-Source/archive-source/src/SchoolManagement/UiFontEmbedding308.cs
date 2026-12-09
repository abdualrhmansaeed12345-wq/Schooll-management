using System;
using System.Collections.Generic;
using System.IO;
using System.Text.RegularExpressions;
using System.Threading.Tasks;

namespace SchoolManagement.Mobile;
internal static class UiFontEmbedding308
{
    private static readonly Regex FontUrl = new("url\\([\"']?(fonts/[A-Za-z0-9_.-]+\\.ttf)[\"']?\\)", RegexOptions.CultureInvariant);
    internal static async Task<string> InlineAsync(string css, Func<string, Task<Stream>> open)
    {
        var fonts = new Dictionary<string, string>(StringComparer.Ordinal);
        foreach (Match match in FontUrl.Matches(css))
        {
            var name = match.Groups[1].Value;
            if (fonts.ContainsKey(name)) continue;
            await using var input = await open(name);
            using var bytes = new MemoryStream();
            await input.CopyToAsync(bytes);
            if (bytes.Length < 4 || bytes.Length > 500000) throw new InvalidDataException("Invalid bundled font size.");
            fonts[name] = "url(\"data:font/ttf;base64," + Convert.ToBase64String(bytes.ToArray()) + "\")";
        }
        return FontUrl.Replace(css, match => fonts[match.Groups[1].Value]);
    }
}
