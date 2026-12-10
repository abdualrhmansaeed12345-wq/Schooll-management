using System;
using System.IO;
using System.Linq;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;

namespace SchoolManagement.Mobile;

internal static class LegacyRecovery387
{
    // Kept local so standalone recovery tools do not depend on the WebView
    // transport codec. MappedImport723 tests this ceiling against app policy.
    internal const long MaximumMappedBytes723 = 1536L * 1024 * 1024;
    internal static bool Recognizes(string file)
    {
        using var input = File.OpenRead(file); Span<byte> magic = stackalloc byte[8];
        return input.Read(magic) == 8 && BackupCodec.Recognizes(magic);
    }
    internal static RecoveryArchive387.Result RestoreSeparate(string file, string spaces, long maximum = 512L * 1024 * 1024, bool allowDemo = true, string? expectedSchool = null, string? expectedEndpoint = null, RecoveryCredentials576.Input? credentials576 = null)
    {
        using var input=File.OpenRead(file);
        return RestoreFromStream747(input,spaces,maximum,allowDemo,expectedSchool,expectedEndpoint,credentials576);
    }

    internal static RecoveryArchive387.Result RestoreFromStream747(Stream input,string spaces,long maximum,bool allowDemo,
        string? expectedSchool=null,string? expectedEndpoint=null,RecoveryCredentials576.Input? credentials576=null,
        string? pairedEndpoint=null,Action<string,long,long>? progress=null)
    {
        if(maximum<1||maximum>(Environment.Is64BitProcess?MaximumMappedBytes723:512L*1024*1024))
            throw new InvalidDataException("حجم النسخة خارج حد الاستعادة الآمن.");
        if(input.CanSeek&&(input.Length-input.Position<36||input.Length-input.Position>maximum+1024*1024))
            throw new InvalidDataException("حجم النسخة خارج حد الاستعادة الآمن.");
        const string reading="قراءة النسخة وفك تشفيرها";
        progress?.Invoke(reading,0,0);
        using var staged=SnapshotFile720.Create(Path.GetTempPath(),maximum,output=>
            BackupCodec.DecodeTo720(input,output,maximum,(done,total)=>progress?.Invoke(reading,done,total)));
        progress?.Invoke("التحقق من هوية المدرسة وسلامة السجلات",0,0);
        var plain = (ReadOnlyMemory<byte>)staged.Memory;
        {
        string school; bool demo; byte[] expectedHash;
        // Release the original JSON DOM before Save builds its bounded storage pages.
        // The complete normalized digest, not a subset of fields, proves round-trip equality.
        using (var json = JsonDocument.Parse(plain))
        {
        var root = json.RootElement;
        if (root.ValueKind != JsonValueKind.Object || !root.TryGetProperty("settings", out var settings) || settings.ValueKind != JsonValueKind.Object
            || !root.TryGetProperty("users", out var users) || users.ValueKind != JsonValueKind.Array || users.GetArrayLength() == 0)
            throw new InvalidDataException("النسخة لا تحتوي مساحة مدرسة وحساباتها. لم تُفتح بدل البيانات الحالية.");
        school = PortableRestoreIdentity461.Validate(root,expectedSchool,expectedEndpoint,pairedEndpoint); demo = WorkspacePolicy.Demo(root);
        if (credentials576 is not null && RecoveryCredentials576.Assert(root,credentials576).SchoolId != school) throw new UnauthorizedAccessException("هوية استعادة المدرسة لا تطابق النسخة.");
        if (!allowDemo && WorkspacePolicy.Demo(root)) throw new InvalidDataException("هذه نسخة تجريبية؛ لم تتغير مساحة المدرسة.");
        if (WorkspacePolicy.Official(root) && !WorkspacePolicy.ValidSchool(school)) throw new InvalidDataException("هوية المدرسة في النسخة ناقصة.");
        using var normalizedHash = SHA256.Create();
        using var normalized = new CryptoStream(Stream.Null, normalizedHash, CryptoStreamMode.Write, leaveOpen: true);
        using (var writer = new Utf8JsonWriter(normalized, new JsonWriterOptions { Encoder = System.Text.Encodings.Web.JavaScriptEncoder.UnsafeRelaxedJsonEscaping })) WriteNormalized(root, writer);
        normalized.FlushFinalBlock(); expectedHash = normalizedHash.Hash!;
        }
        spaces = Path.GetFullPath(spaces); Directory.CreateDirectory(spaces);
        if ((File.GetAttributes(spaces) & FileAttributes.ReparsePoint) != 0) throw new InvalidDataException("مساحة الاستعادة رابط غير مسموح.");
        var target = Path.Combine(spaces, Guid.NewGuid().ToString("N"));
        if (Directory.Exists(target)) throw new IOException("مساحة الاستعادة موجودة؛ لم تُستبدل.");
        Directory.CreateDirectory(target);
        try
        {
            var database = SchoolSqliteWorkspaceStore.DatabasePath(target, WorkspacePolicy.OfficialFile);
            progress?.Invoke("حفظ بيانات المدرسة في مساحة الاستعادة",0,0);
            SchoolSqliteWorkspaceStore.Save(database, plain, school, demo, "legacy-recovery387");
            progress?.Invoke("مطابقة البيانات المحفوظة مع النسخة",0,0);
            using var checksum = SHA256.Create();
            using var verification = new CryptoStream(Stream.Null,checksum,CryptoStreamMode.Write,true);
            SchoolSqliteWorkspaceStore.WriteVerified720(database,verification,maximum);
            verification.FlushFinalBlock();
            if (!CryptographicOperations.FixedTimeEquals(expectedHash,checksum.Hash!))
                throw new InvalidDataException("لم تثبت مطابقة بيانات النسخة القديمة بعد الاستعادة.");
            return new RecoveryArchive387.Result(target, 1, plain.Length);
        }
        catch
        {
            if (!string.Equals(Path.GetDirectoryName(Path.GetFullPath(target)), Path.GetFullPath(spaces), StringComparison.OrdinalIgnoreCase)) throw new IOException("مسار استعادة مؤقت غير صالح.");
            Directory.Delete(target, true); throw;
        }
        }
    }
    // Flush bounded portions to the digest stream as each table is visited.
    // JsonElement.WriteTo for the entire root buffers the full school in the writer.
    private static void WriteNormalized(JsonElement element, Utf8JsonWriter writer)
    {
        if (writer.BytesPending >= 64 * 1024) writer.Flush();
        if (element.ValueKind == JsonValueKind.Object)
        {
            writer.WriteStartObject();
            foreach (var property in element.EnumerateObject())
            {
                writer.WritePropertyName(property.Name);
                WriteNormalized(property.Value, writer);
            }
            writer.WriteEndObject();
        }
        else if (element.ValueKind == JsonValueKind.Array)
        {
            writer.WriteStartArray();
            foreach (var row in element.EnumerateArray()) WriteNormalized(row, writer);
            writer.WriteEndArray();
        }
        else element.WriteTo(writer);
    }
    // Explicit disaster recovery only. The original backup and the previous
    // workspace stay untouched. Never reinterpret the old school or its ACKs.
    // Existing same-school restore remains byte-for-byte unchanged.
    internal static string PrepareForReconnect574(string directory, long maximum)
    {
        var path = SchoolSqliteWorkspaceStore.DatabasePath(directory, WorkspacePolicy.OfficialFile);
        using var source = SnapshotFile720.Create(directory,maximum,s => SchoolSqliteWorkspaceStore.WriteVerified720(path,s,maximum));
        var bytes = (ReadOnlyMemory<byte>)source.Memory;
        {
            string school;
            bool packed575;
            using (var input = JsonDocument.Parse(bytes))
            {
                var root = input.RootElement;
                school = PortableRestoreIdentity461.Validate(root, null);
                if (!WorkspacePolicy.ValidSchool(school) || WorkspacePolicy.Demo(root) ||
                    !root.GetProperty("users").EnumerateArray().Any(u => WorkspacePolicy.Manager495(u) &&
                        (!u.TryGetProperty("active", out var active) || active.ValueKind != JsonValueKind.False)))
                    throw new InvalidDataException("النسخة لا تتضمن مدرسة فعلية ومديرًا فعالًا.");
                // A packed baseline fingerprints the entire business snapshot,
                // including settings. Leave its bytes exact until the JS reader
                // verifies and expands the patch. The receipt carries recovery intent.
                packed575 = (root.TryGetProperty("_localSync302", out var journal575) && journal575.ValueKind == JsonValueKind.Object && journal575.TryGetProperty("basePatch428", out _)) ||
                    root.GetProperty("settings").TryGetProperty("officeBaselinePatch447", out _);
            }
            if (!packed575)
            {
                using var prepared = SnapshotFile720.Create(directory,maximum,s => PrepareSettings574(bytes, maximum,s));
                SchoolSqliteWorkspaceStore.Save(path, prepared.Memory, school, false, "disaster-recovery574");
                using var checksum=SHA256.Create();
                using var sink=new CryptoStream(Stream.Null,checksum,CryptoStreamMode.Write,true);
                SchoolSqliteWorkspaceStore.WriteVerified720(path,sink,maximum);
                sink.FlushFinalBlock();
                if(!CryptographicOperations.FixedTimeEquals(SchoolSqliteWorkspaceStore.ComputeDigest720(prepared.Memory.Span),checksum.Hash!))
                    throw new InvalidDataException("النسخة المستعادة لا تطابق البيانات التي جرى التحقق منها.");
            }
            var receipt = Path.Combine(directory, "disaster-recovery574.json");
            if (File.Exists(receipt))
            {
                if (!string.Equals(ReconnectSchool574(directory), school, StringComparison.Ordinal))
                    throw new InvalidDataException("إيصال الاسترداد لا يطابق المدرسة.");
            }
            else
            {
                // Sidecar is only a local recovery intent, not a device, license
                // or server authorization. Created after the verified SQLite copy.
                using var stream = new FileStream(receipt, FileMode.CreateNew, FileAccess.Write, FileShare.None);
                JsonSerializer.Serialize(stream, new { protocol = 1, schoolId = school });
                stream.Flush(true);
            }
            if (packed575)
            {
                // This marker is consumed only after the first verified durable
                // save. A crash before that save repeats safe preparation.
                var pending575 = Path.Combine(directory, "deferred-recovery575");
                if (!File.Exists(pending575))
                {
                    using var stream = new FileStream(pending575, FileMode.CreateNew, FileAccess.Write, FileShare.None);
                    var marker = Encoding.UTF8.GetBytes(school);
                    stream.Write(marker); stream.Flush(true);
                }
            }
            return school;
        }
    }

    // TryRead returns the verified, compact SQLite representation. Replace only
    // its settings object and keep every byte of all other tables in place.
    private static void PrepareSettings574(ReadOnlyMemory<byte> bytes, long maximum, Stream destination)
    {
        var reader = new Utf8JsonReader(bytes.Span);
        int first = -1, end = -1;
        if (!reader.Read() || reader.TokenType != JsonTokenType.StartObject) throw new InvalidDataException();
        while (reader.Read() && reader.TokenType == JsonTokenType.PropertyName)
        {
            bool isSettings = reader.ValueTextEquals("settings"u8);
            if (!reader.Read()) throw new InvalidDataException();
            int start = checked((int)reader.TokenStartIndex);
            reader.Skip();
            if (!isSettings) continue;
            if (first >= 0) throw new InvalidDataException("إعدادات الاستعادة مكررة.");
            first = start;
            end = checked((int)reader.BytesConsumed);
        }
        if (first < 0) throw new InvalidDataException("لم توجد إعدادات المدرسة.");
        var settings = System.Text.Json.Nodes.JsonNode.Parse(bytes.Span.Slice(first, end - first))!.AsObject();
        if (settings["localRestoreAwaitingSyncSetup"]?.ToJsonString() != "true")
            settings["localRestorePreviousAutoSync"] = settings["autoSync"]?.ToJsonString() != "false";
        settings["localRestoreAwaitingSyncSetup"] = true;
        settings["syncPolicyConfigured"] = true;
        settings["autoSync"] = false;
        settings["syncEnabled"] = false;
        settings.Remove("syncValidatedAt");
        settings.Remove("syncValidatedEndpoint");
        if (settings["syncV6"] is System.Text.Json.Nodes.JsonObject sync)
        {
            sync["enabled"] = false;
            sync["autoAfterSave"] = false;
            sync["autoOnLogin"] = false;
        }
        byte[] patch;
        using (var output = new MemoryStream())
        {
            using (var writer = new Utf8JsonWriter(output, new JsonWriterOptions { Encoder = System.Text.Encodings.Web.JavaScriptEncoder.UnsafeRelaxedJsonEscaping }))
                settings.WriteTo(writer);
            patch = output.ToArray();
        }
        try
        {
            long size = bytes.Length - (end - first) + patch.Length;
            if (size > maximum) throw new InvalidDataException("النسخة تتجاوز حد الاستعادة الآمن.");
            destination.Write(bytes.Span[..first]);
            destination.Write(patch);
            destination.Write(bytes.Span[end..]);
        }
        finally { CryptographicOperations.ZeroMemory(patch); }
    }

    internal static string ReconnectSchool574(string directory)
    {
        var receipt = Path.Combine(directory, "disaster-recovery574.json");
        if (!File.Exists(receipt)) return "";
        try
        {
            if ((File.GetAttributes(receipt) & FileAttributes.ReparsePoint) != 0 || new FileInfo(receipt).Length > 512) return "";
            using var data = JsonDocument.Parse(File.ReadAllBytes(receipt));
            var root = data.RootElement;
            if (root.ValueKind != JsonValueKind.Object || root.EnumerateObject().Count() != 2 ||
                !root.TryGetProperty("protocol", out var protocol) || !protocol.TryGetInt32(out var version) || version != 1) return "";
            var school = WorkspacePolicy.Text(root, "schoolId");
            return WorkspacePolicy.ValidSchool(school) ? school.ToUpperInvariant() : "";
        }
        catch (Exception error) when (error is IOException or JsonException or InvalidOperationException or UnauthorizedAccessException) { return ""; }
    }

    internal static string DeferredRecovery575(string directory)
    {
        var file = Path.Combine(directory, "deferred-recovery575");
        if (!File.Exists(file)) return "";
        if ((File.GetAttributes(file) & FileAttributes.ReparsePoint) != 0 || new FileInfo(file).Length > 64)
            throw new InvalidDataException("علامة استعادة محلية غير صالحة.");
        var school = File.ReadAllText(file, Encoding.UTF8);
        if (!WorkspacePolicy.ValidSchool(school) || school != ReconnectSchool574(directory))
            throw new InvalidDataException("علامة الاستعادة لا تطابق مدرسة النسخة.");
        return school;
    }

    internal static void CompleteDeferredRecovery575(string directory, string databasePath, long maximum)
    {
        var school = DeferredRecovery575(directory);
        if (school.Length == 0) return;
        using var saved = SnapshotFile720.Create(directory,maximum,s => SchoolSqliteWorkspaceStore.WriteVerified720(databasePath,s,maximum));
        {
            using var doc = JsonDocument.Parse(saved.Memory);
            var root = doc.RootElement;
            var settings = root.GetProperty("settings");
            if (WorkspacePolicy.School(root) != school ||
                !settings.TryGetProperty("localRestoreAwaitingSyncSetup", out var pending) || pending.ValueKind != JsonValueKind.True ||
                !settings.TryGetProperty("autoSync", out var auto) || auto.ValueKind != JsonValueKind.False ||
                !settings.TryGetProperty("syncEnabled", out var enabled) || enabled.ValueKind != JsonValueKind.False)
                throw new InvalidDataException("لم يثبت إيقاف المزامنة في النسخة المستعادة؛ لم يُعتمد الحفظ.");
            File.Delete(Path.Combine(directory, "deferred-recovery575"));
        }
    }

}

// This mapping is read-only. A live lease owns the view until all JSON readers finish.
// Temporary contents stay in the private workspace and never become a selected school.
internal sealed unsafe class SnapshotFile720 : System.Buffers.MemoryManager<byte>
{
    private readonly FileStream file;
    private readonly System.IO.MemoryMappedFiles.MemoryMappedFile mapping;
    private readonly System.IO.MemoryMappedFiles.MemoryMappedViewAccessor view;
    private readonly int length;
    private byte* start;
    private bool disposed;

    private SnapshotFile720(FileStream file)
    {
        this.file=file;
        length=checked((int)file.Length);
        mapping=System.IO.MemoryMappedFiles.MemoryMappedFile.CreateFromFile(file,null,0,System.IO.MemoryMappedFiles.MemoryMappedFileAccess.Read,
            System.IO.HandleInheritability.None,true);
        try
        {
            view=mapping.CreateViewAccessor(0,length,System.IO.MemoryMappedFiles.MemoryMappedFileAccess.Read);
            byte* pointer=null;
            view.SafeMemoryMappedViewHandle.AcquirePointer(ref pointer);
            start=pointer+view.PointerOffset;
        }
        catch {mapping.Dispose();throw;}
    }

    internal static SnapshotFile720 Create(string directory,long maximum,Action<Stream> write)
    {
        var file=OpenStaging721(directory);
        try
        {
            write(file);
            return MapStaging721(file,maximum);
        }
        catch{file.Dispose();throw;}
    }
    internal static FileStream OpenStaging721(string directory)
    {
        Directory.CreateDirectory(directory);
        var path=Path.Combine(directory,"snapshot-"+Guid.NewGuid().ToString("N")+".tmp");
        var options=new FileStreamOptions {Mode=FileMode.CreateNew,Access=FileAccess.ReadWrite,Share=FileShare.Delete,Options=FileOptions.DeleteOnClose};
        if(!OperatingSystem.IsWindows()) options.UnixCreateMode=UnixFileMode.UserRead|UnixFileMode.UserWrite;
        var file=new FileStream(path,options);
        try
        {
            if(!OperatingSystem.IsWindows())File.Delete(path);
            return file;
        }
        catch{file.Dispose();throw;}
    }
    internal static SnapshotFile720 MapStaging721(FileStream file,long maximum)
    {
        file.Flush();
        if(file.Length<=0||file.Length>maximum||file.Length>int.MaxValue)throw new InvalidDataException("حجم بيانات المدرسة خارج حد القراءة الآمنة.");
        file.Position=0;
        return new SnapshotFile720(file);
    }
    internal Stream OpenReadStream()
    {
        ObjectDisposedException.ThrowIf(disposed, this);
        return mapping.CreateViewStream(0, length, System.IO.MemoryMappedFiles.MemoryMappedFileAccess.Read);
    }
    internal TextReader Reader720()
    {
        ObjectDisposedException.ThrowIf(disposed,this);file.Position=0;
        return new StreamReader(file,new UTF8Encoding(false,true),false,65536,true);
    }
    public override Span<byte> GetSpan()
    {
        ObjectDisposedException.ThrowIf(disposed,this);
        return new Span<byte>(start,length);
    }
    public override System.Buffers.MemoryHandle Pin(int elementIndex=0)
    {
        ObjectDisposedException.ThrowIf(disposed,this);
        if((uint)elementIndex>(uint)length)throw new ArgumentOutOfRangeException(nameof(elementIndex));
        return new System.Buffers.MemoryHandle(start+elementIndex);
    }
    public override void Unpin() { }
    protected override void Dispose(bool disposing)
    {
        if(disposed)return;
        disposed=true;
        view.SafeMemoryMappedViewHandle.ReleasePointer();start=null;
        view.Dispose();mapping.Dispose();file.Dispose();
    }
}

