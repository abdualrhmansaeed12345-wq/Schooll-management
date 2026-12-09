using System.Diagnostics;
using System.IO.Compression;
using System.Reflection.Metadata;
using System.Reflection.PortableExecutable;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using SchoolManagement.CompatibleUpdate512;

internal static class Tests512
{
    private static readonly List<object> Results = [];
    private static readonly JsonSerializerOptions Json = new() { PropertyNamingPolicy = JsonNamingPolicy.CamelCase, WriteIndented = true };
    private static string root = "";

    private static async Task<int> Main(string[] args)
    {
        if (args.Length == 3 && args[0] == "--verify-kit")
        {
            var kit = CompatibleKit512.Verify(Path.GetFullPath(args[1]), ReadPinnedManifest(args[1]));
            CompatibleKit512.WriteNew(Path.GetFullPath(args[2]), JsonSerializer.SerializeToUtf8Bytes(new
            {
                format = 512, sealedInventoryVerified = true, files = kit.Manifest.Files.Length,
                launcherManifestReadWithoutExecuting = true, installedSchoolRead = false, builderExecuted = false,
                manifestSha256 = Convert.ToHexString(SHA256.HashData(kit.ManifestBytes)).ToLowerInvariant()
            }, Json));
            return 0;
        }
        if (args.Length == 5 && args[0] == "--actual-build")
        {
            var kit = CompatibleKit512.Verify(Path.GetFullPath(args[1]), ReadPinnedManifest(args[1]));
            var frameworkConfig = Path.ChangeExtension(typeof(Tests512).Assembly.Location, ".runtimeconfig.json");
            var frameworkDeps = Path.ChangeExtension(typeof(Tests512).Assembly.Location, ".deps.json");
            var result = await CompatibleKit512.Build(kit, Path.GetFullPath(args[2]), Console.WriteLine, async command =>
            {
                // Run the exact packaged managed builder with this Linux/host
                // test runtime. No Windows EXE or old installer is executed.
                var portable = new ProcessStartInfo(Path.GetFullPath(args[3]))
                {
                    WorkingDirectory = command.WorkingDirectory, UseShellExecute = false,
                    RedirectStandardOutput = true, RedirectStandardError = true
                };
                foreach (var value in new[] { "exec", "--runtimeconfig", frameworkConfig, "--depsfile", frameworkDeps,
                    Path.ChangeExtension(command.FileName, ".dll") }.Concat(command.ArgumentList))
                    portable.ArgumentList.Add(value);
                using var process = Process.Start(portable) ?? throw new IOException("Real managed builder did not start.");
                var stdout = process.StandardOutput.ReadToEndAsync();
                var stderr = process.StandardError.ReadToEndAsync();
                await process.WaitForExitAsync();
                CompatibleKit512.WriteNew(Path.Combine(command.WorkingDirectory, "builder-output512.txt"),
                    Encoding.UTF8.GetBytes(await stdout + Environment.NewLine + await stderr));
                return process.ExitCode;
            });
            CompatibleKit512.WriteNew(Path.GetFullPath(args[4]), JsonSerializer.SerializeToUtf8Bytes(new
            {
                format = 512, actualArchivePackaging = true, exactPackagedBuilderManagedAssemblyExecuted = true,
                portableTestHost = true, windowsExeExecuted = false, windowsGuiExecuted = false,
                originalInstallerExecuted = false, installedSchoolRead = false, servicesTouched = false,
                result.Installer, result.Sha256, result.WorkDirectory
            }, Json));
            return 0;
        }
        if (args.Length != 1 || File.Exists(args[0])) throw new IOException("New report path required.");
        root = Path.Combine(Path.GetTempPath(), "synthetic-compatible-update512-" + Guid.NewGuid().ToString("N"));
        CompatibleKit512.CreateNewDirectory(root);
        Check("complete critical inventory validates without reading an installed school", () =>
        {
            var (path, bytes) = Kit("valid");
            var kit = CompatibleKit512.Verify(path, bytes);
            Assert(kit.Manifest.ReleaseNumber == 512 && !Directory.Exists(Path.Combine(path, "Work")));
        });
        Check("modified critical helper rejected", () =>
        {
            var (path, bytes) = Kit("modified");
            File.AppendAllText(Path.Combine(path, "Payload", CompatibleKit512.Helpers[0]), "changed");
            Reject(() => CompatibleKit512.Verify(path, bytes));
        });
        Check("missing builder runtime rejected", () =>
        {
            var (path, bytes) = Kit("missing");
            File.Delete(Path.Combine(path, "Builder", "coreclr.dll"));
            Reject(() => CompatibleKit512.Verify(path, bytes));
        });
        Check("unlisted executable rejected", () =>
        {
            var (path, bytes) = Kit("extra");
            File.WriteAllText(Path.Combine(path, "Builder", "unexpected.exe"), "SYNTHETIC512");
            Reject(() => CompatibleKit512.Verify(path, bytes));
        });
        Check("external manifest cannot replace embedded inventory", () =>
        {
            var (path, bytes) = Kit("manifest");
            File.AppendAllText(Path.Combine(path, CompatibleKit512.ManifestName), "\n");
            Reject(() => CompatibleKit512.Verify(path, bytes));
        });
        Check("duplicate JSON field rejected", () =>
        {
            var (_, bytes) = Kit("duplicate-json");
            var changed = Encoding.UTF8.GetBytes(Encoding.UTF8.GetString(bytes).Replace("\"format\": 512", "\"format\": 512, \"format\": 512"));
            Reject(() => CompatibleKit512.ParseManifest(changed));
        });
        Check("case-colliding manifest paths rejected", () =>
        {
            var (_, bytes) = Kit("duplicate-path");
            var doc = JsonNode.Parse(bytes)!.AsObject();
            var files = doc["files"]!.AsArray();
            var duplicate = files[0]!.DeepClone(); duplicate["path"] = duplicate["path"]!.GetValue<string>().ToUpperInvariant();
            files.Add(duplicate);
            Reject(() => CompatibleKit512.ParseManifest(Encoding.UTF8.GetBytes(doc.ToJsonString())));
        });
        Check("traversal and school-private manifest paths rejected", () =>
        {
            foreach (var path in new[] { "Payload/../outside.exe", "Payload/SchoolData/data.json", "Payload/secrets.private", "Builder/a\\b.dll", "Payload/school-connection.public.json" })
                Reject(() => CompatibleKit512.ValidateRelative(path));
        });
        Check("linked kit input rejected", () =>
        {
            var (path, bytes) = Kit("linked");
            var file = Path.Combine(path, "Builder", "coreclr.dll");
            File.Delete(file);
            File.WriteAllText(Path.Combine(root, "owned-synthetic-runtime.bin"), "SYNTHETIC512");
            File.CreateSymbolicLink(file, Path.Combine(root, "owned-synthetic-runtime.bin"));
            Reject(() => CompatibleKit512.Verify(path, bytes));
        });
        Check("existing work directory and files cannot be overwritten", () =>
        {
            var path = Path.Combine(root, "existing");
            CompatibleKit512.CreateNewDirectory(path);
            var file = Path.Combine(path, "kept.txt");
            CompatibleKit512.WriteNew(file, Encoding.UTF8.GetBytes("KEEP512"));
            Reject(() => CompatibleKit512.CreateNewDirectory(path));
            Reject(() => CompatibleKit512.WriteNew(file, Encoding.UTF8.GetBytes("CHANGED")));
            Assert(File.ReadAllText(file) == "KEEP512");
        });
        Check("incomplete original executable rejected", () =>
        {
            var path = Path.Combine(root, "not-complete.exe");
            File.WriteAllText(path, "SYNTHETIC-MZ-HEADER-ONLY");
            using var input = File.OpenRead(path);
            Reject(() => CompatibleKit512.ReadLayout(input));
        });
        Check("footer payload cannot escape original file", () =>
        {
            var path = Path.Combine(root, "bad-length.exe");
            using (var output = File.Create(path))
            {
                output.Write(Encoding.UTF8.GetBytes("SYNTHETIC512"));
                output.Write(BitConverter.GetBytes(long.MaxValue));
                output.Write(Encoding.ASCII.GetBytes("SCHOOLSETUP_PAYLOAD_V1"));
            }
            using var input = File.OpenRead(path);
            Reject(() => CompatibleKit512.ReadLayout(input));
        });
        Check("bounded appended ZIP reader preserves exact prerequisite SQL and wizard bytes", () =>
        {
            var files = ArchiveFiles(1);
            var old = Package("old-complete", files, Encoding.UTF8.GetBytes("SYNTHETIC-OLD-HEADER512"));
            var wizard = Path.Combine(root, "final-wizard.exe"); File.WriteAllText(wizard, "SYNTHETIC-FINAL-HEADER512");
            var next = ArchiveFiles(512); next["Client/sample-1.bin"] = Encoding.UTF8.GetBytes("NEW-SYNTHETIC-CLIENT512");
            var output = Package("new-complete", next, File.ReadAllBytes(wizard));
            var hash = CompatibleKit512.DigestFile(old);
            CompatibleKit512.VerifyOutcome(old, output, wizard);
            Assert(CompatibleKit512.DigestFile(old) == hash);
        });
        foreach (var component in new[] { "Dependencies/runtime.bin", "artifacts/Build435/Runtime/Backend/Sql/init.sql" })
            Check("different " + component + " refused despite valid new manifest hashes", () =>
            {
                var old = Package("old-" + Results.Count, ArchiveFiles(1), Encoding.UTF8.GetBytes("SYNTHETIC-OLD512"));
                var wizard = Path.Combine(root, "wizard-" + Results.Count + ".exe"); File.WriteAllText(wizard, "SYNTHETIC-WIZARD512");
                var next = ArchiveFiles(512); next[component] = Encoding.UTF8.GetBytes("CHANGED512");
                var output = Package("changed-" + Results.Count, next, File.ReadAllBytes(wizard));
                Reject(() => CompatibleKit512.VerifyOutcome(old, output, wizard));
            });
        Check("oversized compressed manifest rejected before unbounded JSON allocation", () =>
        {
            using var memory = new MemoryStream();
            using (var zip = new ZipArchive(memory, ZipArchiveMode.Create, true))
            {
                using var output = zip.CreateEntry("large.json", CompressionLevel.Optimal).Open();
                var block = new byte[64 * 1024];
                for (var i = 0; i < 145; i++) output.Write(block);
            }
            memory.Position = 0;
            using var read = new ZipArchive(memory, ZipArchiveMode.Read);
            Reject(() => CompatibleKit512.ReadEntryBounded(read.GetEntry("large.json")!, 8 * 1024 * 1024));
        });
        Check("oversized release JSON rejected", () =>
        {
            var old = Package("old-long-release", ArchiveFiles(1), Encoding.UTF8.GetBytes("SYNTHETIC-OLD512"));
            var wizard = Path.Combine(root, "long-release-wizard.exe"); File.WriteAllText(wizard, "SYNTHETIC-WIZARD512");
            var next = ArchiveFiles(512); next["school-release.json"] = Encoding.UTF8.GetBytes("{\"padding\":\"" + new string('x', 65536) + "\"}");
            var output = Package("new-long-release", next, File.ReadAllBytes(wizard));
            Reject(() => CompatibleKit512.VerifyOutcome(old, output, wizard));
        });
        await CheckAsync("failed kit verification occurs before old-file access or work creation", async () =>
        {
            var (path, bytes) = Kit("fail-before-old");
            var kit = CompatibleKit512.Verify(path, bytes);
            File.AppendAllText(Path.Combine(path, "Builder", "BundleRefresh.dll"), "changed");
            await RejectAsync(() => CompatibleKit512.Build(kit, Path.Combine(root, "MISSING-OLD.exe"), _ => { }));
            Assert(!Directory.Exists(Path.Combine(path, "Work")));
        });
        await CheckAsync("builder boundary uses safe argument list and only its new verified executable", async () =>
        {
            var (path, bytes) = Kit("arguments");
            var original = Package("trusted old & quoted 512", ArchiveFiles(1), Encoding.UTF8.GetBytes("SYNTHETIC-OLD512"));
            var digest = CompatibleKit512.DigestFile(original);
            ProcessStartInfo? observed = null;
            await RejectAsync(() => CompatibleKit512.Build(CompatibleKit512.Verify(path, bytes), original, _ => { }, command =>
            {
                observed = command;
                Assert(command.UseShellExecute == false && command.ArgumentList.Count == 9 &&
                    command.ArgumentList[0] == "--full" && command.ArgumentList[7] == "512" &&
                    command.Arguments.Length == 0 && command.FileName.EndsWith(Path.Combine("Builder", "BundleRefresh.exe")) &&
                    command.FileName.StartsWith(Path.Combine(path, "Work") + Path.DirectorySeparatorChar, StringComparison.Ordinal) &&
                    command.FileName != original && command.ArgumentList[2] != original);
                Assert(CompatibleKit512.DigestFile(command.ArgumentList[2]) == digest);
                return Task.FromResult(19); // explicit boundary: no executable is launched in this synthetic test
            }));
            Assert(observed is not null && CompatibleKit512.DigestFile(original) == digest);
        });
        var failures = Results.Count(result => JsonSerializer.SerializeToElement(result).GetProperty("passed").GetBoolean() == false);
        var report = new
        {
            format = 512, syntheticOnly = true, installedSchoolRead = false, servicesTouched = false,
            originalInstallerExecuted = false, builderExecuted = false, windowsGuiExecuted = false,
            passed = Results.Count - failures, failures, checks = Results
        };
        var bytesOut = JsonSerializer.SerializeToUtf8Bytes(report, Json);
        CompatibleKit512.WriteNew(Path.GetFullPath(args[0]), bytesOut);
        Console.WriteLine(Encoding.UTF8.GetString(bytesOut));
        return failures == 0 ? 0 : 1;
    }

    private static byte[] ReadPinnedManifest(string kitRoot)
    {
        var path = Path.Combine(Path.GetFullPath(kitRoot), CompatibleKit512.LauncherAssembly);
        CompatibleKit512.RejectLinks(path);
        using var stream = File.OpenRead(path);
        using var pe = new PEReader(stream);
        var directory = pe.PEHeaders.CorHeader?.ResourcesDirectory ?? throw new IOException("Managed launcher required.");
        var metadata = pe.GetMetadataReader();
        var matches = metadata.ManifestResources.Select(metadata.GetManifestResource)
            .Where(r => metadata.GetString(r.Name) == "CompatibleUpdate512.Manifest").ToArray();
        if (matches.Length != 1 || !matches[0].Implementation.IsNil) throw new IOException("Embedded sealed inventory missing.");
        var resource = matches[0];
        if ((long)resource.Offset + 4 > directory.Size) throw new IOException("Embedded resource offset outside directory.");
        var section = pe.GetSectionData(directory.RelativeVirtualAddress);
        var length = System.Buffers.Binary.BinaryPrimitives.ReadInt32LittleEndian(section.GetContent((int)resource.Offset, 4).AsSpan());
        if (length is < 100 or > 8 * 1024 * 1024 || (long)resource.Offset + 4 + length > directory.Size)
            throw new IOException("Embedded inventory length outside bounds.");
        return section.GetContent((int)resource.Offset + 4, length).ToArray();
    }

    private static (string, byte[]) Kit(string label)
    {
        var path = Path.Combine(root, label);
        Directory.CreateDirectory(path);
        var names = CompatibleKit512.RequiredFiles.Concat(new[] { "Builder/runtime-extra1.dll", "Builder/runtime-extra2.dll", "Builder/runtime-extra3.dll", "Builder/runtime-extra4.dll", "Builder/runtime-extra5.dll" }).Distinct().ToArray();
        var files = new List<KitFile512>();
        foreach (var name in names)
        {
            var target = Path.Combine(path, name);
            Directory.CreateDirectory(Path.GetDirectoryName(target)!);
            var content = name == "Payload/SchoolManagement.Mobile.csproj"
                ? "<Project><PropertyGroup><ApplicationDisplayVersion>13.10.320</ApplicationDisplayVersion></PropertyGroup></Project>"
                : "PUBLIC-SYNTHETIC512:" + name;
            File.WriteAllText(target, content);
            files.Add(new(name, new FileInfo(target).Length, CompatibleKit512.DigestFile(target)));
        }
        File.WriteAllText(Path.Combine(path, CompatibleKit512.LauncherAssembly), "SYNTHETIC-SELF-ASSEMBLY512");
        var bytes = JsonSerializer.SerializeToUtf8Bytes(new KitManifest512(512, "school-compatible-update-kit512", 512, "13.10.320", files.ToArray()), Json);
        File.WriteAllBytes(Path.Combine(path, CompatibleKit512.ManifestName), bytes);
        return (path, bytes);
    }

    private static Dictionary<string, byte[]> ArchiveFiles(int release)
    {
        var files = Enumerable.Range(0, 101).ToDictionary(i => "Client/sample-" + i + ".bin", i => Encoding.UTF8.GetBytes("PUBLIC-SYNTHETIC512-" + i));
        files.Add("Dependencies/runtime.bin", Encoding.UTF8.GetBytes("UNCHANGED-SYNTHETIC-PREREQUISITE512"));
        files.Add("artifacts/Build435/Runtime/Backend/Sql/init.sql", Encoding.UTF8.GetBytes("-- SYNTHETIC UNCHANGED SQL512"));
        files.Add("ServerV2/SchoolManagement.SyncApi/Sql/init.sql", Encoding.UTF8.GetBytes("-- SYNTHETIC UNCHANGED SQL512"));
        files.Add("school-release.json", JsonSerializer.SerializeToUtf8Bytes(new
        {
            Format = 1, Compatibility = 1,
            Components = new Dictionary<string, object>
            {
                ["Client"] = new { Number = release, Version = release == 512 ? "13.10.320" : "synthetic-old" },
                ["Sync"] = new { Number = release, Version = "release-" + release },
                ["Setup"] = new { Number = release, Version = "release-" + release }
            }
        }));
        return files;
    }

    private static string Package(string label, Dictionary<string, byte[]> files, byte[] prefix)
    {
        var path = Path.Combine(root, label + ".exe");
        using var payload = new MemoryStream();
        using (var zip = new ZipArchive(payload, ZipArchiveMode.Create, true))
        {
            var manifest = new Dictionary<string, string>();
            foreach (var (name, bytes) in files)
            {
                using var entry = zip.CreateEntry(name).Open(); entry.Write(bytes);
                manifest.Add(name, Convert.ToHexString(SHA256.HashData(bytes)).ToLowerInvariant());
            }
            using var descriptor = zip.CreateEntry("payload-manifest.json").Open();
            descriptor.Write(JsonSerializer.SerializeToUtf8Bytes(manifest));
        }
        using var output = File.Create(path);
        output.Write(prefix); payload.Position = 0; payload.CopyTo(output);
        output.Write(BitConverter.GetBytes(payload.Length));
        output.Write(Encoding.ASCII.GetBytes("SCHOOLSETUP_PAYLOAD_V1"));
        return path;
    }

    private static void Check(string name, Action action)
    {
        try { action(); Results.Add(new { name, passed = true, error = (string?)null }); }
        catch (Exception error) { Results.Add(new { name, passed = false, error = error.ToString() }); }
    }
    private static async Task CheckAsync(string name, Func<Task> action)
    {
        try { await action(); Results.Add(new { name, passed = true, error = (string?)null }); }
        catch (Exception error) { Results.Add(new { name, passed = false, error = error.ToString() }); }
    }
    private static void Assert(bool condition) { if (!condition) throw new Exception("Synthetic check failed."); }
    private static void Reject(Action action)
    {
        try { action(); }
        catch (IOException) { return; }
        catch (JsonException) { return; }
        throw new Exception("Unsafe synthetic input was not rejected.");
    }
    private static async Task RejectAsync(Func<Task> action)
    {
        try { await action(); }
        catch (IOException) { return; }
        throw new Exception("Synthetic build should have refused.");
    }
}
