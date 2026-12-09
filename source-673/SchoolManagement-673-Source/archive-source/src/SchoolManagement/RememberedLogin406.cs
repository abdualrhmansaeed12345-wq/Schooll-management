using System;
using System.IO;
using System.Security.Cryptography;
using System.Text;

namespace SchoolManagement.Mobile;

internal sealed record RememberedLoginCredential406(string Username, string UserId, string SchoolId, string Stamp, string Password);
internal static class RememberedLogin406
{
    internal static string Key(string directory, string workspaceFile, string schoolId)
    {
        var path=Path.GetFullPath(Path.Combine(directory,workspaceFile));
        if (OperatingSystem.IsWindows()) path=path.ToUpperInvariant();
        var identity=path+"\n"+schoolId;
        return "school.remembered-login.v406."+Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(identity)));
    }
    internal static bool Matches(RememberedLoginCredential406? saved,string username,string userId,string schoolId,string stamp) =>
        saved is not null && saved.Password is { Length: > 0 and <= 4096 } && saved.UserId==userId && saved.SchoolId==schoolId &&
        saved.Stamp==stamp && string.Equals(saved.Username?.Trim(),username.Trim(),StringComparison.OrdinalIgnoreCase);
}
