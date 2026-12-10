using System.IO.Compression;
using System.Reflection;
using System.Text;
using System.Text.Json;
using System.Xml;
using SchoolManagement.Mobile;

internal static class Program
{
    private static readonly List<object> Results = new();
    private const string Ns = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
    private static void Check(bool condition, string message) { if (!condition) throw new Exception(message); }
    private static async Task Case(string name, Func<Task> run)
    {
        try { await run(); Results.Add(new { name, pass = true }); }
        catch (Exception e) { Results.Add(new { name, pass = false, error = e.GetType().Name + ": " + e.Message }); }
    }
    private static Task Sync(Action action) { action(); return Task.CompletedTask; }
    private static T Throws<T>(Action action, string? contains = null) where T : Exception
    {
        try { action(); }
        catch (T e) { Check(contains is null || e.Message.Contains(contains), "Wrong error: " + e.Message); return e; }
        throw new Exception("Expected " + typeof(T).Name);
    }
    private static async Task ThrowsAsync<T>(Func<Task> action) where T : Exception
    {
        try { await action(); } catch (T) { return; } throw new Exception("Expected " + typeof(T).Name);
    }
    private sealed class SourceStream(int size, bool seek = false, long? length = null, Action<int>? after = null) : Stream
    {
        internal int Consumed, Reads; internal bool WasDisposed;
        public override bool CanRead => true; public override bool CanSeek => seek; public override bool CanWrite => false;
        public override long Length => length ?? size;
        public override long Position { get => Consumed; set => throw new NotSupportedException(); }
        public override int Read(byte[] b, int offset, int count) => Read(b.AsSpan(offset, count));
        public override int Read(Span<byte> b)
        {
            Reads++; var n = Math.Min(Math.Min(b.Length, 257), size - Consumed);
            b[..n].Fill(42); Consumed += n; after?.Invoke(Consumed); return n;
        }
        public override ValueTask<int> ReadAsync(Memory<byte> b, CancellationToken token = default) { token.ThrowIfCancellationRequested(); return ValueTask.FromResult(Read(b.Span)); }
        protected override void Dispose(bool disposing) { WasDisposed = true; base.Dispose(disposing); }
        public override void Flush() { } public override long Seek(long offset, SeekOrigin origin) => throw new NotSupportedException();
        public override void SetLength(long value) => throw new NotSupportedException(); public override void Write(byte[] b, int offset, int count) => throw new NotSupportedException();
    }
    private static byte[] Xlsx(string[] sheets, string? shared = null, string? styles = null, int paddingBytes = 0)
    {
        using var memory = new MemoryStream();
        using (var archive = new ZipArchive(memory, ZipArchiveMode.Create, true))
        {
            void Entry(string name, string text, int padding = 0)
            {
                using var output = archive.CreateEntry(name, CompressionLevel.Fastest).Open();
                var bytes = Encoding.UTF8.GetBytes(text); output.Write(bytes);
                if (padding > 0) { var spaces = new byte[65536]; Array.Fill(spaces, (byte)' '); while (padding > 0) { int n = Math.Min(spaces.Length, padding); output.Write(spaces, 0, n); padding -= n; } }
            }
            Entry("xl/workbook.xml", $"<workbook xmlns=\"{Ns}\" xmlns:r=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships\"><sheets>" + string.Join("", sheets.Select((_, i) => $"<sheet name=\"ورقة{i}\" sheetId=\"{i+1}\" r:id=\"r{i}\"/>")) + "</sheets></workbook>");
            Entry("xl/_rels/workbook.xml.rels", "<Relationships xmlns=\"http://schemas.openxmlformats.org/package/2006/relationships\">" + string.Join("", sheets.Select((_, i) => $"<Relationship Id=\"r{i}\" Target=\"worksheets/sheet{i}.xml\"/>")) + "</Relationships>");
            for (int i = 0; i < sheets.Length; i++) Entry($"xl/worksheets/sheet{i}.xml", sheets[i], paddingBytes);
            if (shared is not null) Entry("xl/sharedStrings.xml", $"<sst xmlns=\"{Ns}\"><si><t>{shared}</t></si></sst>");
            if (styles is not null) Entry("xl/styles.xml", styles);
        }
        return memory.ToArray();
    }
    private static string Sheet(string rows) => $"<worksheet xmlns=\"{Ns}\"><sheetData>{rows}</sheetData></worksheet>";
    private static string Rows(int count, int cells = 1, string? value = null)
    {
        var s = new StringBuilder();
        for (int i = 1; i <= count; i++) { s.Append($"<row r=\"{i}\">"); for (int j = 0; j < cells; j++) s.Append(value ?? "<c><v>1</v></c>"); s.Append("</row>"); }
        return s.ToString();
    }
    public static async Task<int> Main(string[] args)
    {
        var report = args.FirstOrDefault() ?? "NATIVE_IMPORT453.json";
        await Case("bounded exact nonseekable read, caller retains stream", async () => { using var s = new SourceStream(2048); var data = await NativeImportRead453.ReadAsync(s, 2048, "ملف"); Check(data.Length == 2048 && s.Consumed == 2048 && !s.WasDisposed, "Read/ownership mismatch"); });
        await Case("seekable oversize rejected before first read", async () => { using var s = new SourceStream(2049, true); await ThrowsAsync<InvalidDataException>(() => NativeImportRead453.ReadAsync(s, 2048, "ملف")); Check(s.Reads == 0, "Read oversized seekable source"); });
        await Case("nonseekable oversize consumes only limit plus one", async () => { using var s = new SourceStream(100000); await ThrowsAsync<InvalidDataException>(() => NativeImportRead453.ReadAsync(s, 2048, "ملف")); Check(s.Consumed == 2049, "Unbounded read: " + s.Consumed); });
        await Case("lying length still bounded by actual bytes", async () => { using var s = new SourceStream(100000, true, 1); await ThrowsAsync<InvalidDataException>(() => NativeImportRead453.ReadAsync(s, 2048, "ملف")); Check(s.Consumed == 2049, "Trusted declared length"); });
        await Case("pre-cancelled read consumes zero", async () => { using var s = new SourceStream(1000); using var c = new CancellationTokenSource(); c.Cancel(); await ThrowsAsync<OperationCanceledException>(() => NativeImportRead453.ReadAsync(s, 2048, "ملف", c.Token)); Check(s.Consumed == 0, "Consumed after cancellation"); });
        await Case("partial read cancellation returns no partial payload", async () => { using var c = new CancellationTokenSource(); using var s = new SourceStream(100000, after: n => { if (n >= 514) c.Cancel(); }); await ThrowsAsync<OperationCanceledException>(() => NativeImportRead453.ReadAsync(s, 200000, "ملف", c.Token)); Check(s.Consumed == 514, "Cancellation delayed"); });
        await Case("CSV 2000 students by 20 columns", () => Sync(() => { var line = string.Join(",", Enumerable.Range(1, 20).Select(x => "بيان" + x)); var rows = NativeImportRead453.ParseCsv(string.Join("\r\n", Enumerable.Repeat(line, 2000))); Check(rows.Count == 2000 && rows[1999].Count == 20 && Equals(rows[1999][19], "بيان20"), "CSV lost cells"); }));
        await Case("CSV quoted newlines commas quotes and empty rows unchanged", () => Sync(() => { var rows = NativeImportRead453.ParseCsv("a,\"b,c\",\"d\"\"e\"\r\n\r\n\"line1\nline2\", z\n"); Check(rows.Count == 2 && Equals(rows[0][1], "b,c") && Equals(rows[0][2], "d\"e") && Equals(rows[1][0], "line1\nline2") && Equals(rows[1][1], "z"), "CSV semantics changed"); }));
        await Case("CSV exact 10000 rows allowed", () => Sync(() => Check(NativeImportRead453.ParseCsv(string.Join("\n", Enumerable.Repeat("a", 10000))).Count == 10000, "Boundary rejected")));
        await Case("CSV 10001 rows rejected rather than truncated", () => Sync(() => Throws<InvalidDataException>(() => NativeImportRead453.ParseCsv(string.Join("\n", Enumerable.Repeat("a", 10001))), "10000")));
        await Case("CSV 301 columns rejected", () => Sync(() => Throws<InvalidDataException>(() => NativeImportRead453.ParseCsv(new string(',', 300)), "300")));
        await Case("CSV many tiny cells bounded before half-million allocation", () => Sync(() => Throws<InvalidDataException>(() => NativeImportRead453.ParseCsv(string.Join("\n", Enumerable.Repeat(new string(',', 299), 1667))), "500000")));
        await Case("CSV cancellation before parse", () => Sync(() => { using var c = new CancellationTokenSource(); c.Cancel(); Throws<OperationCanceledException>(() => NativeImportRead453.ParseCsv("a,b", c.Token)); }));
        await Case("CSV timed cancellation stops large quoted field", () => Sync(() => { using var c = new CancellationTokenSource(); var text = "\"" + new string('a', 24 * 1024 * 1024) + "\""; c.CancelAfter(1); Throws<OperationCanceledException>(() => NativeImportRead453.ParseCsv(text, c.Token)); }));
        await Case("XLSX 2000 students with two grade sheets, dates and Arabic", () => Sync(() => {
            string students = Sheet(Rows(2000, 1, "<c t=\"s\"><v>0</v></c><c s=\"1\"><v>45292</v></c><c t=\"b\"><v>1</v></c>"));
            string grades = Sheet(Rows(2000, 20));
            var styles = $"<styleSheet xmlns=\"{Ns}\"><cellXfs><xf numFmtId=\"0\"/><xf numFmtId=\"14\"/></cellXfs></styleSheet>";
            var p = ExcelWorkbookReader.Read(Xlsx([students, grades, grades], "طالب تجريبي", styles), "synthetic-2000.xlsx");
            Check(p.Sheets.Count == 3 && p.Sheets.All(s => s.Rows.Count == 2000), "Rows/sheets lost");
            Check(Equals(p.Sheets[0].Rows[1999][0], "طالب تجريبي") && Equals(p.Sheets[0].Rows[0][1], "2024-01-01") && Equals(p.Sheets[0].Rows[0][2], true), "Cell formats changed");
            Check(p.Sheets[2].Rows[1999].Count == 20 && Equals(p.Sheets[2].Rows[1999][19], 1L), "Grade cells lost");
        }));
        await Case("XLSX nonempty column 301 rejected", () => Sync(() => Throws<InvalidDataException>(() => ExcelWorkbookReader.Read(Xlsx([Sheet("<row><c r=\"KO1\"><v>9</v></c></row>")]), "columns.xlsx"), "300")));
        await Case("XLSX absurd column reference rejected without integer wrap", () => Sync(() => Throws<InvalidDataException>(() => ExcelWorkbookReader.Read(Xlsx([Sheet("<row><c r=\"ZZZZZZZZZZZZZZZZZZZZZZZZ1\"><v>9</v></c></row>")]), "columns.xlsx"), "300")));
        await Case("XLSX empty distant formatting remains ignorable", () => Sync(() => { var p = ExcelWorkbookReader.Read(Xlsx([Sheet("<row r=\"1\"><c><v>4</v></c><c r=\"XFD1\"/></row><row r=\"1048576\"><c r=\"XFD1048576\"/></row>")]), "formatting.xlsx"); Check(p.Sheets[0].Rows.Count == 1 && Equals(p.Sheets[0].Rows[0][0], 4L), "Formatting rows materialized"); }));
        await Case("XLSX duplicate row numbers cannot bypass row allocation cap", () => Sync(() => Throws<InvalidDataException>(() => ExcelWorkbookReader.Read(Xlsx([Sheet(string.Concat(Enumerable.Repeat("<row r=\"1\"><c><v>1</v></c></row>", 10001)))]), "duplicate-rows.xlsx"), "10000")));
        await Case("XLSX shared-string amplification bounded", () => Sync(() => Throws<InvalidDataException>(() => ExcelWorkbookReader.Read(Xlsx([Sheet(Rows(9, 1, "<c t=\"s\"><v>0</v></c>"))], new string('x', 1024 * 1024)), "shared-expansion.xlsx"), "خلايا")));
        await Case("XLSX total actual cells bounded", () => Sync(() => Throws<InvalidDataException>(() => ExcelWorkbookReader.Read(Xlsx([Sheet(Rows(1667, 300, "<c t=\"str\"><v></v></c>"))]), "many-cells.xlsx"), "خلايا")));
        await Case("XLSX DTD prohibited", () => Sync(() => Throws<XmlException>(() => ExcelWorkbookReader.Read(Xlsx(["<!DOCTYPE worksheet [<!ENTITY x 'expansion'>]>" + Sheet("<row><c t=\"str\"><v>&x;</v></c></row>")]), "dtd.xlsx"))));
        await Case("XLSX compressed input byte limit", () => Sync(() => Throws<InvalidDataException>(() => ExcelWorkbookReader.Read(new byte[NativeImportRead453.MaximumWorkbookBytes + 1], "large.xlsx"), "32")));
        await Case("XLSX decompressed part early limit", () => Sync(() => Throws<InvalidDataException>(() => ExcelWorkbookReader.Read(Xlsx([Sheet("")], paddingBytes: 32 * 1024 * 1024), "inflated.xlsx"), "32")));
        await Case("XLSX aggregate relevant XML limit", () => Sync(() => Throws<InvalidDataException>(() => ExcelWorkbookReader.Read(Xlsx([Sheet(""), Sheet(""), Sheet("")], paddingBytes: 22 * 1024 * 1024), "aggregate.xlsx"), "64")));
        await Case("actual XML reader counts bytes without trusting ZIP metadata", () => Sync(() => {
            var budgetType = typeof(ExcelWorkbookReader).GetNestedType("ReadBudget453", BindingFlags.NonPublic)!;
            var streamType = typeof(ExcelWorkbookReader).GetNestedType("XmlReadStream453", BindingFlags.NonPublic)!;
            var budget = Activator.CreateInstance(budgetType, BindingFlags.Public | BindingFlags.NonPublic | BindingFlags.Instance, null, [CancellationToken.None], null)!;
            using var source = new SourceStream(33 * 1024 * 1024, true, 1);
            using var bounded = (Stream)Activator.CreateInstance(streamType, BindingFlags.Public | BindingFlags.NonPublic | BindingFlags.Instance, null, [source, budget], null)!;
            var buffer = new byte[65536]; Throws<InvalidDataException>(() => { while (bounded.Read(buffer) != 0) { } }, "32");
            Check(source.Consumed == 32 * 1024 * 1024 + 1, "XML stream exceeded actual read cap");
        }));
        await Case("XLSX pre-cancellation", () => Sync(() => { using var c = new CancellationTokenSource(); c.Cancel(); Throws<OperationCanceledException>(() => ExcelWorkbookReader.Read(Xlsx([Sheet(Rows(2))]), "cancel.xlsx", c.Token)); }));
        await Case("XLSX partial XML cancellation", () => Sync(() => { var bytes = Xlsx([Sheet("")], paddingBytes: 22 * 1024 * 1024); using var c = new CancellationTokenSource(); c.CancelAfter(1); Throws<OperationCanceledException>(() => ExcelWorkbookReader.Read(bytes, "cancel-inflated.xlsx", c.Token)); }));
        await Case("context generator rejects non-token request", () => Sync(() => Throws<ArgumentException>(() => NativeImportRead453.BeginContextScript("workbook", "invalid'"))));
        await Case("native context switch stops next chunk", () => new MainPageExtracted453().CheckNativeSwitch453());
        var token = "01010101010101010101010101010101"; var token2 = "02020202020202020202020202020202";
        var scripts = new { token, token2,
            workbook = new { begin = NativeImportRead453.BeginContextScript("workbook", token), current = NativeImportRead453.CurrentContextScript("workbook", token), clear = NativeImportRead453.ClearContextScript("workbook", token), replacement = NativeImportRead453.BeginContextScript("workbook", token2) },
            file = new { begin = NativeImportRead453.BeginContextScript("file", token), current = NativeImportRead453.CurrentContextScript("file", token), clear = NativeImportRead453.ClearContextScript("file", token) } };
        File.WriteAllText(Path.ChangeExtension(report, ".context.json"), JsonSerializer.Serialize(scripts));
        File.WriteAllText(Path.ChangeExtension(report, ".delivery.json"), JsonSerializer.Serialize(await new MainPageExtracted453().EmitDelivery453(NativeImportRead453.CurrentContextScript("workbook", token), NativeImportRead453.CurrentContextScript("file", token))));
        var failed = Results.Count(x => JsonSerializer.Serialize(x).Contains("\"pass\":false"));
        var summary = new { total = Results.Count, passed = Results.Count - failed, failed, results = Results };
        File.WriteAllText(report, JsonSerializer.Serialize(summary, new JsonSerializerOptions { WriteIndented = true }));
        Console.WriteLine(JsonSerializer.Serialize(summary)); return failed == 0 ? 0 : 1;
    }
}
