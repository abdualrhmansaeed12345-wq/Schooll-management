using System.Globalization;
using System.Text.Json;
using SchoolManagement.Mobile;

internal static class UiSaveSession
{
    internal static string Workspace(string root, string school)
    {
        using var marker = JsonDocument.Parse(File.ReadAllBytes(Path.Combine(root, "recovery-context.json")));
        string? scope = marker.RootElement.GetProperty("scope").GetString();
        if (scope is not { Length: 32 } || !scope.All(char.IsAsciiHexDigit)) throw new InvalidDataException("Invalid recovery scope.");
        var path = Path.Combine(root, "qa-native-store", scope);
        if (LegacyRecovery387.ReconnectSchool574(path) != school) throw new InvalidDataException("Expected the recovered test school.");
        return path;
    }

    internal static async Task WriteStartup(string workspace, string school, string output, long limit)
    {
        var db = SchoolSqliteWorkspaceStore.DatabasePath(workspace, WorkspacePolicy.OfficialFile);
        var startup = SchoolSqliteWorkspaceStore.TryReadForUi447(db, limit) ?? throw new InvalidDataException("Cannot reopen restored workspace.");
        await File.WriteAllTextAsync(Path.Combine(output, "recovery-context.json"), JsonSerializer.Serialize(new {
            schoolId = school, scope = Path.GetFileName(workspace), deferredRecovery = LegacyRecovery387.DeferredRecovery575(workspace)
        }));
        if (startup.Seed is { } seed)
            await File.WriteAllTextAsync(Path.Combine(output, "startup-seed.json"), JsonSerializer.Serialize(seed));
        await File.WriteAllBytesAsync(Path.Combine(output, "restored-for-ui.json"), startup.JsonBytes);
    }

    internal static async Task<string> Commit(string workspace, string school, string sequence, long limit)
    {
        if (!int.TryParse(sequence, NumberStyles.None, CultureInfo.InvariantCulture, out var n) || n < 1)
            throw new InvalidDataException("Invalid native write sequence.");
        string payload = await Console.In.ReadToEndAsync();
        if (payload.Length > limit / 3 * 4 + 16) throw new InvalidDataException("Oversized test packet.");
        bool parts = payload.StartsWith("PARTS403:", StringComparison.Ordinal);
        var bytes = SchoolNativeSaveCodec335.Decode(parts ? payload[9..] : payload, limit);
        using var packet = JsonDocument.Parse(bytes);
        bool IsSchool(JsonElement data) => !WorkspacePolicy.Demo(data) && WorkspacePolicy.School(data) == school;
        bool matches = parts
            ? packet.RootElement.GetProperty("schoolId").GetString() == school && !packet.RootElement.GetProperty("isDemo").GetBoolean()
            : IsSchool(packet.RootElement);
        if (!matches) throw new InvalidDataException("Expected the synthetic school.");
        var db = SchoolSqliteWorkspaceStore.DatabasePath(workspace, WorkspacePolicy.OfficialFile);
        string sha = parts
            ? SchoolSqliteWorkspaceStore.SaveParts403(db, bytes, school, false, sequence, IsSchool).Sha
            : SchoolSqliteWorkspaceStore.Save(db, bytes, school, false, sequence);
        return JsonSerializer.Serialize(new {sha, sequence, schoolId = school, isDemo = false});
    }
}
