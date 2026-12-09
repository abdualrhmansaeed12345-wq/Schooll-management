using System;
using System.IO;

namespace SchoolManagement.Mobile;

// A document provider may return a content:// item with no extension or a
// generic .bin display name. The proof format follows the bounded bytes, not
// the provider's filename. No new image types or larger budgets are accepted.
internal static class ProofAttachmentFormat517
{
    internal static string FileName(string? supplied, ReadOnlySpan<byte> content)
    {
        if (content.Length < 16)
            throw new InvalidDataException("الملف فارغ أو غير مكتمل؛ اختر صورة JPEG/PNG/WebP أو PDF صالحًا.");
        string extension;
        if (content.StartsWith(new byte[] { 0xff, 0xd8, 0xff })) extension = ".jpg";
        else if (content.StartsWith(new byte[] { 137, 80, 78, 71, 13, 10, 26, 10 })) extension = ".png";
        else if (content[..4].SequenceEqual("RIFF"u8) && content.Slice(8, 4).SequenceEqual("WEBP"u8)) extension = ".webp";
        else if (content[..5].SequenceEqual("%PDF-"u8)) extension = ".pdf";
        else throw new InvalidDataException("محتوى الملف ليس JPEG/PNG/WebP أو PDF؛ حوّل HEIC إلى JPEG قبل إرفاقه.");
        var name = (supplied ?? string.Empty).Replace('\\', '/');
        name = name[(name.LastIndexOf('/') + 1)..];
        var dot = name.LastIndexOf('.');
        if (dot >= 0) name = name[..dot];
        if (name.Length > 100) name = name[..100];
        var characters = name.ToCharArray();
        for (var i = 0; i < characters.Length; i++)
            if (char.IsControl(characters[i]) || "<>:\"/\\|?*".Contains(characters[i])) characters[i] = '_';
        name = new string(characters).Trim(' ', '.');
        if (name.Length == 0) name = "school-proof";
        return name + extension;
    }
}
