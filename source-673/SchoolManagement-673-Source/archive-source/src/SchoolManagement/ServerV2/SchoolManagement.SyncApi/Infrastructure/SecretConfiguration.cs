namespace SchoolManagement.SyncApi.Infrastructure;

internal static class SecretConfiguration
{
    internal static string? Read(string name)
    {
        var direct = Environment.GetEnvironmentVariable(name);
        var file = Environment.GetEnvironmentVariable(name + "_FILE");
        if (!string.IsNullOrEmpty(direct) && !string.IsNullOrEmpty(file)) throw new InvalidOperationException(name + " and its _FILE setting cannot both be supplied.");
        if (string.IsNullOrEmpty(file)) return direct;
        if (!Path.IsPathRooted(file) || new FileInfo(file).Length is < 1 or > 4096) throw new InvalidOperationException(name + " secret file is invalid.");
        return File.ReadAllText(file).Trim();
    }
}
