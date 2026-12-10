using System;
using System.Buffers.Binary;
using System.Collections.Generic;
using System.IO;
using System.IO.Compression;
using System.Linq;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Threading;
using Microsoft.Data.Sqlite;

namespace SchoolManagement.Mobile;

// Native rescue works from committed files; it never depends on WebView, edits a source
// database, fabricates an operation ACK, or replaces a current school on restoration.
internal static class RecoveryArchive387
{
    private const int ChunkBytes = 1024 * 1024;
    private const int Iterations = 600000;
    private const string ManifestName = "RECOVERY-MANIFEST.json";
    private static readonly byte[] Magic = Encoding.ASCII.GetBytes("SMREC387");
    internal sealed record Item(string Path, long Bytes, string Sha256, string? SqliteIntegrity);
    internal sealed record Manifest(int Version, DateTimeOffset CreatedUtc, Item[] Files);
    internal sealed record Result(string Path, int Files, long Bytes);

    private static bool IsExcluded(string relative)
    {
        var parts = relative.Replace('\\', '/').Split('/');
        return parts.Any(p => p is "RecoverySpaces387" or "RecoveryBackups387" or "RecoveryWork387" or "webview")
            || relative.EndsWith("-wal", StringComparison.OrdinalIgnoreCase)
            || relative.EndsWith("-shm", StringComparison.OrdinalIgnoreCase);
    }
    private static string Relative(string root, string file)
    {
        var name = Path.GetRelativePath(root, file).Replace('\\', '/');
        ValidateName(name);
        return name;
    }
    internal static IEnumerable<string> SourceFiles(string root)
    {
        if ((File.GetAttributes(root) & FileAttributes.ReparsePoint) != 0)
            throw new InvalidDataException("مكان البيانات رابط؛ لم تُنسخ ملفات خارج مساحة المدرسة.");
        foreach (var path in Directory.EnumerateFileSystemEntries(root))
        {
            var attributes = File.GetAttributes(path);
            if (IsExcluded(Path.GetFileName(path))) continue;
            if ((attributes & FileAttributes.ReparsePoint) != 0)
                throw new InvalidDataException("مكان البيانات يحتوي رابطًا؛ لم تُنسخ ملفات خارج المدرسة.");
            if ((attributes & FileAttributes.Directory) != 0)
            { foreach (var child in SourceFiles(path)) yield return child; }
            else yield return path;
        }
    }
    private static void RemoveStaged(string parent, string child)
    {
        var root = Path.GetFullPath(parent).TrimEnd(Path.DirectorySeparatorChar) + Path.DirectorySeparatorChar;
        var target = Path.GetFullPath(child);
        if (!target.StartsWith(root, StringComparison.OrdinalIgnoreCase) || target == root.TrimEnd(Path.DirectorySeparatorChar))
            throw new IOException("مكان تنظيف النسخة المؤقتة خارج مساحة العمل.");
        if (Directory.Exists(target)) Directory.Delete(target, true);
    }
    private static void ValidateName(string name)
    {
        if (string.IsNullOrWhiteSpace(name) || name.Contains('\\') || name.Contains(':') || name.StartsWith('/')
            || name.Split('/').Any(p => p is "" or "." or "..") || name.Any(char.IsControl))
            throw new InvalidDataException("مسار داخل النسخة الاحتياطية غير صالح.");
    }
    private static void Password(string password)
    {
        if (password.Length < 12 || password.Length > 1024)
            throw new InvalidDataException("اختر كلمة مرور للنسخة من12 حرفًا على الأقل واحتفظ بها لاستعادتها.");
    }
    private static void UnlinkedDirectory(string path)
    {
        Directory.CreateDirectory(path);
        if ((File.GetAttributes(path) & FileAttributes.ReparsePoint) != 0) throw new InvalidDataException("مساحة عمل الاسترداد رابط غير مسموح.");
    }
    private static string Integrity(string file)
    {
        SQLitePCL.Batteries_V2.Init();
        using var db = new SqliteConnection(new SqliteConnectionStringBuilder { DataSource = file, Mode = SqliteOpenMode.ReadOnly, Pooling = false }.ToString());
        db.Open();
        using var command = db.CreateCommand(); command.CommandText = "PRAGMA quick_check";
        return Convert.ToString(command.ExecuteScalar()) == "ok" ? "ok" : "needs-review";
    }
    private static string Snapshot(string source, string target)
    {
        SQLitePCL.Batteries_V2.Init();
        using var db = new SqliteConnection(new SqliteConnectionStringBuilder { DataSource = source, Mode = SqliteOpenMode.ReadOnly, Pooling = false }.ToString());
        db.Open();
        using var output = new SqliteConnection(new SqliteConnectionStringBuilder { DataSource = target, Mode = SqliteOpenMode.ReadWriteCreate, Pooling = false }.ToString());
        output.Open(); db.BackupDatabase(output); output.Close();
        return Integrity(target);
    }
    internal static Result Create(string dataDirectory, string workDirectory, string destination, string password, CancellationToken token = default, bool allowCorruptRescue = true)
    {
        Password(password);
        var root = Path.GetFullPath(dataDirectory).TrimEnd(Path.DirectorySeparatorChar);
        if (!Directory.Exists(root)) throw new DirectoryNotFoundException("مكان بيانات المدرسة غير متاح؛ لم يُنشأ بديل فارغ.");
        var work = Path.Combine(workDirectory, "RecoveryWork387", Guid.NewGuid().ToString("N"));
        UnlinkedDirectory(Path.GetDirectoryName(work)!);
        Directory.CreateDirectory(work);
        var plain = Path.Combine(work, "data.zip"); var partial = destination + "." + Guid.NewGuid().ToString("N") + ".partial";
        var records = new List<Item>(); var names = new HashSet<string>(StringComparer.OrdinalIgnoreCase); long total = 0;
        try
        {
            var files = SourceFiles(root)
                .Where(p => !IsExcluded(Relative(root, p)) && Path.GetFullPath(p) != Path.GetFullPath(destination)).ToArray();
            using (var archive = ZipFile.Open(plain, ZipArchiveMode.Create))
            {
                foreach (var file in files)
                {
                    token.ThrowIfCancellationRequested();
                    var name = Relative(root, file);
                    if (name == ManifestName || (File.GetAttributes(file) & FileAttributes.ReparsePoint) != 0)
                        throw new InvalidDataException("لا تدعم نسخة الإنقاذ الملفات المرتبطة أو المتعارضة مع فهرسها.");
                    var readable = file; string? integrity = null;
                    if (file.EndsWith(".db3", StringComparison.OrdinalIgnoreCase) || file.EndsWith(".sqlite", StringComparison.OrdinalIgnoreCase))
                    {
                        readable = Path.Combine(work, "database-" + records.Count + ".db3");
                        try { integrity = Snapshot(file, readable); }
                        catch (Exception ex) when (ex is SqliteException or IOException or InvalidDataException)
                        {
                            // Preserve unreadable originals for rescue. Such an archive cannot be
                            // activated as a healthy restored workspace. Keep its WAL alongside it.
                            readable = file; integrity = "needs-review";
                            foreach (var suffix in new[] { "-wal", "-shm" })
                                if (File.Exists(file + suffix)) AddFile(archive, file + suffix, name + suffix, null);
                        }
                    }
                    if (!allowCorruptRescue && integrity == "needs-review") throw new InvalidDataException("لم تُدوّر نسخة الحماية لأن قاعدة المصدر تحتاج فحصًا.");
                    AddFile(archive, readable, name, integrity);
                }
                if (records.Count == 0) throw new InvalidDataException("لا توجد ملفات بيانات محفوظة لإنشاء نسخة إنقاذ؛ لم تُعتمد نسخة فارغة.");
                var entry = archive.CreateEntry(ManifestName, CompressionLevel.Optimal);
                using var output = entry.Open();
                JsonSerializer.Serialize(output, new Manifest(1, DateTimeOffset.UtcNow, records.ToArray()));
            }
            using (var input = File.OpenRead(plain))
            using (var output = new FileStream(partial, FileMode.CreateNew, FileAccess.Write, FileShare.None))
            { Encrypt(input, output, password, token); output.Flush(true); }
            File.Move(partial, destination, false);
            return new Result(destination, records.Count, total);
        }
        finally
        {
            if (File.Exists(partial)) File.Delete(partial);
            RemoveStaged(Path.Combine(workDirectory, "RecoveryWork387"), work);
        }
        void AddFile(ZipArchive archive, string file, string name, string? integrity)
        {
            token.ThrowIfCancellationRequested();
            if (!names.Add(name)) throw new InvalidDataException("تتعارض أسماء ملفات النسخة على جهاز آخر؛ لم تُعتمد نسخة غير قابلة للاستعادة.");
            var entry = archive.CreateEntry(name, CompressionLevel.Optimal);
            using var input = new FileStream(file, FileMode.Open, FileAccess.Read, FileShare.Read);
            using var output = entry.Open(); using var hash = IncrementalHash.CreateHash(HashAlgorithmName.SHA256);
            var buffer = new byte[ChunkBytes]; int count; long size = 0;
            while ((count = input.Read(buffer)) > 0) { token.ThrowIfCancellationRequested(); output.Write(buffer, 0, count); hash.AppendData(buffer, 0, count); size += count; }
            records.Add(new Item(name, size, Convert.ToHexString(hash.GetHashAndReset()), integrity)); total += size;
        }
    }
    internal static Result RestoreSeparate(string archivePath, string spacesDirectory, string password, CancellationToken token = default)
    {
        Password(password);
        var id = Guid.NewGuid().ToString("N"); var target = Path.Combine(spacesDirectory, id);
        UnlinkedDirectory(spacesDirectory);
        if (Directory.Exists(target)) throw new IOException("مساحة الاستعادة المختارة موجودة؛ لم تُستبدل.");
        var work = Path.Combine(spacesDirectory, ".work-" + id); Directory.CreateDirectory(work);
        var plain = Path.Combine(work, "data.zip"); long bytes = 0; int count = 0;
        try
        {
            using (var input = File.OpenRead(archivePath))
            using (var output = new FileStream(plain, FileMode.CreateNew, FileAccess.Write, FileShare.None))
            { Decrypt(input, output, password, token); output.Flush(true); }
            using (var zip = ZipFile.OpenRead(plain))
            {
                var entry = zip.GetEntry(ManifestName) ?? throw new InvalidDataException("فهرس النسخة الاحتياطية مفقود.");
                if (entry.Length > 32 * 1024 * 1024) throw new InvalidDataException("فهرس النسخة تجاوز الحد الآمن.");
                using var stream = entry.Open();
                var manifest = JsonSerializer.Deserialize<Manifest>(stream) ?? throw new InvalidDataException("فهرس النسخة غير صالح.");
                if (manifest.Version != 1 || manifest.Files.Length > 100000 || manifest.Files.Length == 0)
                    throw new InvalidDataException("صيغة النسخة أو عدد ملفاتها غير صالح.");
                var seen = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
                if (zip.Entries.Count != manifest.Files.Length + 1) throw new InvalidDataException("عدد ملفات النسخة لا يطابق فهرسها.");
                Directory.CreateDirectory(target);
                foreach (var file in manifest.Files)
                {
                    token.ThrowIfCancellationRequested(); ValidateName(file.Path);
                    if (!seen.Add(file.Path) || file.Bytes < 0 || file.Bytes > 100L * 1024 * 1024 * 1024 || file.SqliteIntegrity == "needs-review")
                        throw new InvalidDataException("النسخة تحتوي ملفات متعارضة أو قاعدة تحتاج فحصًا؛ لم تُفتح بدل المدرسة الحالية.");
                    var source = zip.GetEntry(file.Path) ?? throw new InvalidDataException("ملف من النسخة مفقود.");
                    if (source.Length != file.Bytes) throw new InvalidDataException("حجم ملف لا يطابق فهرس النسخة.");
                    var destination = Path.Combine(target, file.Path.Replace('/', Path.DirectorySeparatorChar));
                    Directory.CreateDirectory(Path.GetDirectoryName(destination)!);
                    using (var input = source.Open())
                    using (var output = new FileStream(destination, FileMode.CreateNew, FileAccess.Write, FileShare.None))
                    {
                        var buffer = new byte[ChunkBytes]; int length;
                        while ((length = input.Read(buffer)) > 0) { token.ThrowIfCancellationRequested(); output.Write(buffer, 0, length); }
                        output.Flush(true);
                    }
                    using (var input = File.OpenRead(destination))
                        if (!string.Equals(Convert.ToHexString(SHA256.HashData(input)), file.Sha256, StringComparison.OrdinalIgnoreCase))
                            throw new InvalidDataException("فشل التحقق من سلامة ملف داخل النسخة.");
                    if ((file.Path.EndsWith(".db3", StringComparison.OrdinalIgnoreCase) || file.Path.EndsWith(".sqlite", StringComparison.OrdinalIgnoreCase))
                        && (file.SqliteIntegrity != "ok" || Integrity(destination) != "ok")) throw new InvalidDataException("قاعدة النسخة غير سليمة.");
                    bytes += file.Bytes; count++;
                }
            }
            return new Result(target, count, bytes);
        }
        catch { RemoveStaged(spacesDirectory, target); throw; } // Newly staged copy only; never a current workspace.
        finally { RemoveStaged(spacesDirectory, work); }
    }
    private static byte[] Header(string password, out byte[] key)
    {
        var header = new byte[40]; Magic.CopyTo(header, 0); RandomNumberGenerator.Fill(header.AsSpan(8, 24));
        BinaryPrimitives.WriteInt32LittleEndian(header.AsSpan(32, 4), Iterations);
        BinaryPrimitives.WriteInt32LittleEndian(header.AsSpan(36, 4), ChunkBytes);
        key = Rfc2898DeriveBytes.Pbkdf2(password, header.AsSpan(8, 16), Iterations, HashAlgorithmName.SHA256, 32);
        return header;
    }
    private static byte[] Nonce(byte[] header, uint index)
    { var nonce = new byte[12]; header.AsSpan(24, 8).CopyTo(nonce); BinaryPrimitives.WriteUInt32BigEndian(nonce.AsSpan(8), index); return nonce; }
    private static byte[] Associated(byte[] header, uint index, int length)
    { var aad = new byte[48]; header.CopyTo(aad, 0); BinaryPrimitives.WriteUInt32LittleEndian(aad.AsSpan(40), index); BinaryPrimitives.WriteInt32LittleEndian(aad.AsSpan(44), length); return aad; }
    private static void Encrypt(Stream input, Stream output, string password, CancellationToken token)
    {
        var header = Header(password, out var key); output.Write(header);
        try
        {
            using var aes = new AesGcm(key, 16); var plain = new byte[ChunkBytes]; var cipher = new byte[ChunkBytes]; var tag = new byte[16];
            uint index = 0; Span<byte> size = stackalloc byte[4];
            while (true)
            {
                token.ThrowIfCancellationRequested(); var length = input.Read(plain);
                aes.Encrypt(Nonce(header, index), plain.AsSpan(0, length), cipher.AsSpan(0, length), tag, Associated(header, index, length));
                BinaryPrimitives.WriteInt32LittleEndian(size, length); output.Write(size); output.Write(cipher, 0, length); output.Write(tag);
                if (length == 0) break; index = checked(index + 1);
            }
        }
        finally { CryptographicOperations.ZeroMemory(key); }
    }
    private static void Decrypt(Stream input, Stream output, string password, CancellationToken token)
    {
        var header = new byte[40]; input.ReadExactly(header);
        var rounds = BinaryPrimitives.ReadInt32LittleEndian(header.AsSpan(32)); var chunk = BinaryPrimitives.ReadInt32LittleEndian(header.AsSpan(36));
        if (!header.AsSpan(0, 8).SequenceEqual(Magic) || rounds < 100000 || rounds > 1000000 || chunk != ChunkBytes)
            throw new InvalidDataException("صيغة نسخة الإنقاذ غير صالحة أو غير مدعومة.");
        var key = Rfc2898DeriveBytes.Pbkdf2(password, header.AsSpan(8, 16), rounds, HashAlgorithmName.SHA256, 32);
        try
        {
            using var aes = new AesGcm(key, 16); var cipher = new byte[chunk]; var plain = new byte[chunk]; var tag = new byte[16]; uint index = 0; Span<byte> size = stackalloc byte[4];
            while (true)
            {
                token.ThrowIfCancellationRequested(); input.ReadExactly(size); var length = BinaryPrimitives.ReadInt32LittleEndian(size);
                if (length < 0 || length > chunk) throw new InvalidDataException("جزء من النسخة غير صالح.");
                input.ReadExactly(cipher.AsSpan(0, length)); input.ReadExactly(tag);
                aes.Decrypt(Nonce(header, index), cipher.AsSpan(0, length), tag, plain.AsSpan(0, length), Associated(header, index, length));
                if (length == 0) { if (input.ReadByte() != -1) throw new InvalidDataException("بيانات إضافية بعد نهاية النسخة."); break; }
                output.Write(plain, 0, length); index = checked(index + 1);
            }
        }
        finally { CryptographicOperations.ZeroMemory(key); }
    }
}
