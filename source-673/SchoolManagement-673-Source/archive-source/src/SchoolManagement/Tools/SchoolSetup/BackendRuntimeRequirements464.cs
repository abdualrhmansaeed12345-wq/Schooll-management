using System;
using System.Collections.Generic;
using System.IO;
using System.IO.Compression;
using System.Linq;
using System.Reflection.PortableExecutable;
using System.Text.Json;
using System.Runtime.InteropServices;

namespace SchoolSetup;

internal static class BackendRuntimeRequirements464
{
    internal static string WindowsArchitecture => RuntimeInformation.ProcessArchitecture switch
    {
        Architecture.X86 => "x86",
        Architecture.X64 => "x64",
        _ => throw new PlatformNotSupportedException("معمارية معالج الإعداد غير مدعومة.")
    };

    private const string BackendApp = "SchoolManagement.SyncApi";
    private static readonly string[] BackendFrameworks = { "Microsoft.NETCore.App", "Microsoft.AspNetCore.App" };
    private static readonly string[] NativeRuntime = { "coreclr.dll", "clrjit.dll", "hostfxr.dll", "hostpolicy.dll" };

    internal static void ValidateDirectory(string backendDirectory) =>
        ValidateSelfContainedDirectory(backendDirectory, BackendApp, BackendFrameworks);

    internal static void ValidateArchive(ZipArchive archive, string prefix) =>
        ValidateSelfContainedArchive(archive, prefix, BackendApp, BackendFrameworks);

    internal static void ValidateSelfContainedDirectory(string directory, string applicationName, IEnumerable<string> requiredFrameworks)
    {
        var root = Path.GetFullPath(directory);
        if (!Directory.Exists(root)) throw Failure("publish folder is missing");
        Validate(relative => {
            var file = Path.Combine(root, Relative(relative).Replace('/', Path.DirectorySeparatorChar));
            return File.Exists(file) ? File.OpenRead(file) : null;
        }, applicationName, requiredFrameworks);
    }

    internal static void ValidateSelfContainedArchive(ZipArchive archive, string prefix, string applicationName, IEnumerable<string> requiredFrameworks)
    {
        ArgumentNullException.ThrowIfNull(archive);
        var normalized = (prefix ?? "").Replace('\\', '/').Trim('/');
        if (normalized.Length > 0) normalized = Relative(normalized) + "/";
        var entries = new Dictionary<string, ZipArchiveEntry>(StringComparer.OrdinalIgnoreCase);
        foreach (var entry in archive.Entries)
        {
            if (!entry.FullName.StartsWith(normalized, StringComparison.OrdinalIgnoreCase) ||
                entry.FullName.EndsWith("/", StringComparison.Ordinal)) continue;
            var relative = Relative(entry.FullName.Substring(normalized.Length));
            if (!entries.TryAdd(relative, entry)) throw Failure("duplicate archive runtime path: " + relative);
        }
        Validate(relative => entries.TryGetValue(Relative(relative), out var entry) ? entry.Open() : null,
            applicationName, requiredFrameworks);
    }

    private static void Validate(Func<string, Stream?> open, string app, IEnumerable<string> requiredFrameworks)
    {
        if (string.IsNullOrWhiteSpace(app) || app.Contains('/') || app.Contains('\\')) throw Failure("invalid application name");
        Relative(app);
        ArgumentNullException.ThrowIfNull(requiredFrameworks);
        var requiredNames = requiredFrameworks.Distinct(StringComparer.Ordinal).ToArray();
        if (!requiredNames.Contains("Microsoft.NETCore.App", StringComparer.Ordinal)) throw Failure("NETCore framework requirement is missing");
        var requiredFiles = new[] { app + ".exe", app + ".dll", app + ".deps.json", app + ".runtimeconfig.json", "System.Private.CoreLib.dll" }.Concat(NativeRuntime).ToArray();
        foreach (var file in requiredFiles)
        {
            using var stream = Open(open, file);
            if (stream.ReadByte() < 0) throw Failure("empty required file: " + file);
        }

        using var configBytes = Read(open, app + ".runtimeconfig.json", 16 * 1024 * 1024);
        using var config = Json(configBytes, "runtimeconfig");
        if (config.RootElement.ValueKind != JsonValueKind.Object ||
            !config.RootElement.TryGetProperty("runtimeOptions", out var options) || options.ValueKind != JsonValueKind.Object ||
            options.TryGetProperty("framework", out _) || options.TryGetProperty("frameworks", out _) ||
            !options.TryGetProperty("includedFrameworks", out var included) || included.ValueKind != JsonValueKind.Array)
            throw Failure("runtimeconfig must contain includedFrameworks and no framework/frameworks");
        var frameworks = new Dictionary<string, string>(StringComparer.Ordinal);
        foreach (var item in included.EnumerateArray())
        {
            if (item.ValueKind != JsonValueKind.Object ||
                !item.TryGetProperty("name", out var name) || name.ValueKind != JsonValueKind.String ||
                !item.TryGetProperty("version", out var version) || version.ValueKind != JsonValueKind.String ||
                string.IsNullOrWhiteSpace(name.GetString()) || string.IsNullOrWhiteSpace(version.GetString()) ||
                !frameworks.TryAdd(name.GetString()!, version.GetString()!))
                throw Failure("invalid or duplicate includedFrameworks entry");
        }
        foreach (var name in requiredNames)
            if (!frameworks.ContainsKey(name)) throw Failure("missing included framework: " + name);

        var architecture = WindowsArchitecture;
        var rid = "win-" + architecture;
        var machine = architecture == "x86" ? Machine.I386 : Machine.Amd64;
        var magic = architecture == "x86" ? PEMagic.PE32 : PEMagic.PE32Plus;
        foreach (var file in new[] { app + ".exe" }.Concat(NativeRuntime))
        {
            using var bytes = Read(open, file, 64 * 1024 * 1024);
            try
            {
                using var pe = new PEReader(bytes);
                if (pe.PEHeaders.CoffHeader.Machine != machine ||
                    pe.PEHeaders.PEHeader?.Magic != magic || pe.PEHeaders.CorHeader != null)
                    throw Failure($"apphost/native runtime must be unmanaged {architecture} PE: {file}");
            }
            catch (BadImageFormatException error) { throw Failure("invalid native PE: " + file, error); }
        }

        using var depsBytes = Read(open, app + ".deps.json", 16 * 1024 * 1024);
        using var deps = Json(depsBytes, "deps");
        var document = deps.RootElement;
        if (document.ValueKind != JsonValueKind.Object ||
            !document.TryGetProperty("runtimeTarget", out var runtimeTarget) || runtimeTarget.ValueKind != JsonValueKind.Object ||
            !runtimeTarget.TryGetProperty("name", out var targetName) || targetName.ValueKind != JsonValueKind.String ||
            !(targetName.GetString() ?? "").EndsWith("/" + rid, StringComparison.OrdinalIgnoreCase) ||
            !document.TryGetProperty("targets", out var targets) || targets.ValueKind != JsonValueKind.Object ||
            !targets.TryGetProperty(targetName.GetString()!, out var target) || target.ValueKind != JsonValueKind.Object)
            throw Failure($"deps runtimeTarget must identify a {rid} target");

        var activeRids = new HashSet<string>(StringComparer.OrdinalIgnoreCase) { rid, "win", "any" };
        if (document.TryGetProperty("runtimes", out var ridGraph) && ridGraph.ValueKind == JsonValueKind.Object)
        {
            var queue = new Queue<string>(activeRids);
            while (queue.Count > 0)
            {
                if (!ridGraph.TryGetProperty(queue.Dequeue(), out var node)) continue;
                if (node.ValueKind == JsonValueKind.Object && node.TryGetProperty("#import", out var imports)) node = imports;
                if (node.ValueKind != JsonValueKind.Array) continue;
                foreach (var value in node.EnumerateArray())
                    if (value.ValueKind == JsonValueKind.String && activeRids.Add(value.GetString()!)) queue.Enqueue(value.GetString()!);
            }
        }

        var packNames = new HashSet<string>(StringComparer.Ordinal);
        var assetCount = 0;
        foreach (var library in target.EnumerateObject())
        {
            if (library.Value.ValueKind != JsonValueKind.Object) throw Failure("invalid deps library: " + library.Name);
            foreach (var name in requiredNames)
                if (library.Name.Contains(name + ".Runtime." + rid + "/", StringComparison.OrdinalIgnoreCase)) packNames.Add(name);
            foreach (var groupName in new[] { "runtime", "native", "runtimeTargets" })
            {
                if (!library.Value.TryGetProperty(groupName, out var group)) continue;
                if (group.ValueKind != JsonValueKind.Object) throw Failure("invalid deps asset group: " + groupName);
                foreach (var asset in group.EnumerateObject())
                {
                    var relative = Relative(asset.Name);
                    if (Path.GetFileName(relative) == "_._") continue;
                    if (groupName == "runtimeTargets")
                    {
                        if (asset.Value.ValueKind != JsonValueKind.Object ||
                            !asset.Value.TryGetProperty("rid", out var assetRid) || assetRid.ValueKind != JsonValueKind.String)
                            throw Failure("runtimeTargets asset is missing its RID: " + relative);
                        if (!activeRids.Contains(assetRid.GetString()!)) continue;
                        if (!asset.Value.TryGetProperty("assetType", out var kind) || kind.ValueKind != JsonValueKind.String)
                            throw Failure("runtimeTargets asset is missing its type: " + relative);
                        if (kind.GetString() is not ("runtime" or "native")) continue;
                    }
                    using var content = open(relative) ?? open(Path.GetFileName(relative));
                    if (content == null || content.ReadByte() < 0) throw Failure("declared runtime asset is missing or empty: " + relative);
                    assetCount++;
                }
            }
        }
        if (requiredNames.Any(name => !packNames.Contains(name)) || assetCount < requiredFiles.Length)
            throw Failure("deps must describe every required framework runtime pack and its assets");
    }

    private static string Relative(string value)
    {
        var safe = value.Replace('\\', '/');
        if (safe.Length == 0 || safe.StartsWith("/", StringComparison.Ordinal) || safe.Contains(':') ||
            safe.Split('/').Any(p => p is "" or "." or "..")) throw Failure("unsafe runtime asset path: " + value);
        return safe;
    }

    private static Stream Open(Func<string, Stream?> open, string file) =>
        open(Relative(file)) ?? throw Failure("required runtime file is missing: " + file);

    private static MemoryStream Read(Func<string, Stream?> open, string file, int limit)
    {
        using var input = Open(open, file);
        var output = new MemoryStream(); var buffer = new byte[64 * 1024]; int count;
        while ((count = input.Read(buffer, 0, buffer.Length)) > 0)
        {
            if (output.Length + count > limit) { output.Dispose(); throw Failure("runtime metadata/file exceeds limit: " + file); }
            output.Write(buffer, 0, count);
        }
        output.Position = 0; return output;
    }

    private static JsonDocument Json(Stream stream, string name)
    {
        try { return JsonDocument.Parse(stream); }
        catch (JsonException error) { throw Failure("invalid " + name + " JSON", error); }
    }

    private static IOException Failure(string message, Exception? inner = null) =>
        new IOException("Incomplete self-contained runtime publish: " + message, inner);
}
