using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.IO.Compression;
using System.Linq;
using System.Text.RegularExpressions;
using System.Threading;
using System.Xml;
using System.Xml.Linq;

namespace SchoolManagement.Mobile
{
    /// <summary>
    /// Lightweight, offline XLSX reader used only for school import workbooks.
    /// It reads worksheet names and cell values without third-party NuGet packages.
    /// </summary>
    internal static class ExcelWorkbookReader
    {
        private const int MaxRowsPerSheet = 10000;
        private const int MaxColumnsPerSheet = 300;
        internal const long MaximumXmlPartBytes453 = 32L * 1024 * 1024;
        internal const long MaximumWorkbookXmlBytes453 = 64L * 1024 * 1024;
        internal const long MaximumCellCharacters453 = 8L * 1024 * 1024;
        private const int MaximumWorkbookCells453 = 500000;

        private sealed class ReadBudget453(CancellationToken cancellationToken)
        {
            private long _xmlBytes, _cellCharacters;
            private int _cells;
            internal void Check() => cancellationToken.ThrowIfCancellationRequested();
            internal void Xml(int count)
            {
                Check(); _xmlBytes = checked(_xmlBytes + count);
                if (_xmlBytes > MaximumWorkbookXmlBytes453) throw new InvalidDataException("محتوى Excel بعد فك الضغط يتجاوز 64 ميجابايت. قسّم المصنف إلى ملفات أصغر ثم أعد الاستيراد.");
            }
            internal void Cell(object? value)
            {
                Check(); _cells++;
                _cellCharacters = checked(_cellCharacters + (value is string text ? text.Length : value is null ? 0 : 32));
                if (_cells > MaximumWorkbookCells453 || _cellCharacters > MaximumCellCharacters453)
                    throw new InvalidDataException("بيانات خلايا Excel تتجاوز ميزانية القراءة الآمنة. قسّم الأوراق إلى دفعات أصغر ثم أعد الاستيراد دون حذف بياناتها.");
            }
        }

        // ZIP lengths are only an early check. Every decompressed byte consumed
        // by the XML reader is charged against both the part and workbook limit.
        private sealed class XmlReadStream453(Stream source, ReadBudget453 budget) : Stream
        {
            private long _read;
            private void Charge(int count)
            {
                _read = checked(_read + count);
                if (_read > MaximumXmlPartBytes453) throw new InvalidDataException("أحد أجزاء Excel يتجاوز 32 ميجابايت بعد فك الضغط. قسّم الملف إلى دفعات أصغر.");
                budget.Xml(count);
            }
            public override int Read(byte[] buffer, int offset, int count) => Read(buffer.AsSpan(offset, count));
            public override int Read(Span<byte> buffer)
            {
                budget.Check();
                var remaining = MaximumXmlPartBytes453 - _read;
                var count = source.Read(buffer[..(int)Math.Min(buffer.Length, remaining + 1)]);
                Charge(count); return count;
            }
            public override bool CanRead => true;
            public override bool CanSeek => false;
            public override bool CanWrite => false;
            public override long Length => throw new NotSupportedException();
            public override long Position { get => _read; set => throw new NotSupportedException(); }
            public override void Flush() { }
            public override long Seek(long offset, SeekOrigin origin) => throw new NotSupportedException();
            public override void SetLength(long value) => throw new NotSupportedException();
            public override void Write(byte[] buffer, int offset, int count) => throw new NotSupportedException();
        }

        private static readonly XNamespace SpreadsheetNamespace =
            "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
        private static readonly XNamespace OfficeRelationshipNamespace =
            "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
        private static readonly XNamespace PackageRelationshipNamespace =
            "http://schemas.openxmlformats.org/package/2006/relationships";

        private static readonly HashSet<int> BuiltInDateFormats = new()
        {
            14, 15, 16, 17, 18, 19, 20, 21, 22,
            27, 28, 29, 30, 31, 32, 33, 34, 35, 36,
            45, 46, 47, 50, 51, 52, 53, 54, 55, 56, 57, 58
        };

        internal sealed class WorkbookPayload
        {
            public string FileName { get; set; } = string.Empty;
            public List<WorksheetPayload> Sheets { get; set; } = new();
        }

        internal sealed class WorksheetPayload
        {
            public string Name { get; set; } = string.Empty;
            public List<List<object?>> Rows { get; set; } = new();
        }

        private sealed class WorkbookStyles
        {
            public List<int> CellFormatIds { get; } = new();
            public Dictionary<int, string> CustomFormats { get; } = new();
        }

        public static WorkbookPayload Read(byte[] bytes, string fileName) => Read(bytes, fileName, CancellationToken.None);

        public static WorkbookPayload Read(byte[] bytes, string fileName, CancellationToken cancellationToken)
        {
            cancellationToken.ThrowIfCancellationRequested();
            if (bytes is { Length: > NativeImportRead453.MaximumWorkbookBytes }) throw new InvalidDataException("حجم ملف Excel يتجاوز 32 ميجابايت. قسّم الملف إلى دفعات أصغر.");
            var budget453 = new ReadBudget453(cancellationToken);
            if (bytes is null || bytes.Length < 4)
                throw new InvalidDataException("ملف Excel فارغ أو غير صالح.");

            using var input = new MemoryStream(bytes, writable: false);
            using var archive = new ZipArchive(input, ZipArchiveMode.Read, leaveOpen: false);

            ZipArchiveEntry workbookEntry = FindRequiredEntry(archive, "xl/workbook.xml");
            ZipArchiveEntry relationshipsEntry = FindRequiredEntry(archive, "xl/_rels/workbook.xml.rels");

            XDocument workbookDocument = LoadXml(workbookEntry, budget453);
            XDocument relationshipsDocument = LoadXml(relationshipsEntry, budget453);
            List<string> sharedStrings = ReadSharedStrings(archive, budget453);
            WorkbookStyles styles = ReadStyles(archive, budget453);

            Dictionary<string, string> relationshipTargets = relationshipsDocument
                .Descendants(PackageRelationshipNamespace + "Relationship")
                .Where(element => !string.IsNullOrWhiteSpace((string?)element.Attribute("Id")))
                .ToDictionary(
                    element => (string)element.Attribute("Id")!,
                    element => NormalizePartPath("xl/workbook.xml", (string?)element.Attribute("Target") ?? string.Empty),
                    StringComparer.Ordinal);

            var payload = new WorkbookPayload { FileName = fileName ?? string.Empty };
            foreach (XElement sheetElement in workbookDocument.Descendants(SpreadsheetNamespace + "sheet"))
            {
                string sheetName = (string?)sheetElement.Attribute("name") ?? "ورقة";
                string relationshipId = (string?)sheetElement.Attribute(OfficeRelationshipNamespace + "id") ?? string.Empty;
                if (!relationshipTargets.TryGetValue(relationshipId, out string? sheetPath))
                    continue;

                ZipArchiveEntry? sheetEntry = archive.GetEntry(sheetPath);
                if (sheetEntry is null)
                    continue;

                payload.Sheets.Add(new WorksheetPayload
                {
                    Name = sheetName,
                    Rows = ReadWorksheet(sheetEntry, sharedStrings, styles, budget453)
                });
            }

            if (payload.Sheets.Count == 0)
                throw new InvalidDataException("لم يتم العثور على أوراق قابلة للقراءة داخل ملف Excel.");

            return payload;
        }

        private static List<string> ReadSharedStrings(ZipArchive archive, ReadBudget453 budget453)
        {
            ZipArchiveEntry? entry = archive.GetEntry("xl/sharedStrings.xml");
            if (entry is null) return new List<string>();

            XDocument document = LoadXml(entry, budget453);
            return document.Descendants(SpreadsheetNamespace + "si")
                .Select(item => string.Concat(item.Descendants(SpreadsheetNamespace + "t").Select(text => text.Value)))
                .ToList();
        }

        private static WorkbookStyles ReadStyles(ZipArchive archive, ReadBudget453 budget453)
        {
            var styles = new WorkbookStyles();
            ZipArchiveEntry? entry = archive.GetEntry("xl/styles.xml");
            if (entry is null) return styles;

            XDocument document = LoadXml(entry, budget453);
            XElement? numberFormats = document.Root?.Element(SpreadsheetNamespace + "numFmts");
            if (numberFormats is not null)
            {
                foreach (XElement numberFormat in numberFormats.Elements(SpreadsheetNamespace + "numFmt"))
                {
                    if (int.TryParse((string?)numberFormat.Attribute("numFmtId"), out int id))
                        styles.CustomFormats[id] = (string?)numberFormat.Attribute("formatCode") ?? string.Empty;
                }
            }

            XElement? cellFormats = document.Root?.Element(SpreadsheetNamespace + "cellXfs");
            if (cellFormats is not null)
            {
                foreach (XElement format in cellFormats.Elements(SpreadsheetNamespace + "xf"))
                {
                    int.TryParse((string?)format.Attribute("numFmtId"), out int id);
                    styles.CellFormatIds.Add(id);
                }
            }

            return styles;
        }

        private static List<List<object?>> ReadWorksheet(
            ZipArchiveEntry entry,
            IReadOnlyList<string> sharedStrings,
            WorkbookStyles styles, ReadBudget453 budget453)
        {
            XDocument document = LoadXml(entry, budget453);
            var rows = new List<List<object?>>();
            XElement? sheetData = document.Root?.Element(SpreadsheetNamespace + "sheetData");
            if (sheetData is null) return rows;

            int generatedRowNumber = 0;
            foreach (XElement rowElement in sheetData.Elements(SpreadsheetNamespace + "row"))
            {
                int rowNumber;
                if (!int.TryParse((string?)rowElement.Attribute("r"), out rowNumber) || rowNumber <= 0)
                    rowNumber = generatedRowNumber + 1;
                generatedRowNumber = rowNumber;

                if (rowNumber > MaxRowsPerSheet)
                {
                    if (rowElement.Elements(SpreadsheetNamespace + "c").Any(cell => cell.Element(SpreadsheetNamespace + "v") is not null || cell.Element(SpreadsheetNamespace + "is") is not null))
                        throw new InvalidDataException("تجاوزت الورقة 10000 صف. قسّم الملف إلى دفعات أصغر ثم استورده دون فقد صفوف.");
                    continue;
                }
                while (rows.Count < rowNumber - 1) rows.Add(new List<object?>());

                var row = new List<object?>();
                int sequentialColumn = 0;
                foreach (XElement cellElement in rowElement.Elements(SpreadsheetNamespace + "c"))
                {
                    string reference = (string?)cellElement.Attribute("r") ?? string.Empty;
                    int columnIndex = ColumnIndexFromReference(reference);
                    if (columnIndex < 0) columnIndex = sequentialColumn;
                    sequentialColumn = columnIndex + 1;
                    if (columnIndex >= MaxColumnsPerSheet)
                    {
                        if (cellElement.Element(SpreadsheetNamespace + "v") is not null || cellElement.Element(SpreadsheetNamespace + "is") is not null)
                            throw new InvalidDataException("تجاوزت الورقة 300 عمود. قسّم الملف إلى دفعات أصغر دون فقد خلايا.");
                        continue;
                    }
                    while (row.Count <= columnIndex) row.Add(null);
                    var value453 = ReadCellValue(cellElement, sharedStrings, styles);
                    budget453.Cell(value453);
                    row[columnIndex] = value453;
                }

                TrimTrailingEmptyCells(row);
                if (rows.Count >= MaxRowsPerSheet) throw new InvalidDataException("تجاوزت الورقة 10000 صف. قسّم الملف إلى دفعات أصغر دون فقد صفوف.");
                rows.Add(row);
            }

            return rows;
        }

        private static object? ReadCellValue(
            XElement cell,
            IReadOnlyList<string> sharedStrings,
            WorkbookStyles styles)
        {
            string type = (string?)cell.Attribute("t") ?? string.Empty;
            string raw = cell.Element(SpreadsheetNamespace + "v")?.Value ?? string.Empty;

            if (string.Equals(type, "inlineStr", StringComparison.OrdinalIgnoreCase))
                return string.Concat(cell.Descendants(SpreadsheetNamespace + "t").Select(text => text.Value));

            if (string.Equals(type, "s", StringComparison.OrdinalIgnoreCase))
            {
                if (int.TryParse(raw, NumberStyles.Integer, CultureInfo.InvariantCulture, out int index) &&
                    index >= 0 && index < sharedStrings.Count)
                    return sharedStrings[index];
                return raw;
            }

            if (string.Equals(type, "b", StringComparison.OrdinalIgnoreCase))
                return raw == "1";

            if (string.Equals(type, "str", StringComparison.OrdinalIgnoreCase) ||
                string.Equals(type, "e", StringComparison.OrdinalIgnoreCase) ||
                string.Equals(type, "d", StringComparison.OrdinalIgnoreCase))
                return raw;

            if (string.IsNullOrEmpty(raw))
            {
                XElement? formula = cell.Element(SpreadsheetNamespace + "f");
                return formula is null ? null : string.Empty;
            }

            if (!double.TryParse(raw, NumberStyles.Float, CultureInfo.InvariantCulture, out double number))
                return raw;

            int styleIndex = 0;
            int.TryParse((string?)cell.Attribute("s"), NumberStyles.Integer, CultureInfo.InvariantCulture, out styleIndex);
            if (IsDateStyle(styleIndex, styles))
            {
                try
                {
                    DateTime value = DateTime.FromOADate(number);
                    return value.TimeOfDay == TimeSpan.Zero
                        ? value.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture)
                        : value.ToString("yyyy-MM-dd HH:mm:ss", CultureInfo.InvariantCulture);
                }
                catch
                {
                    // Keep the original numeric value if the serial cannot be converted.
                }
            }

            if (Math.Abs(number - Math.Round(number)) < 0.000000001 &&
                number <= long.MaxValue && number >= long.MinValue)
                return Convert.ToInt64(Math.Round(number), CultureInfo.InvariantCulture);

            return number;
        }

        private static bool IsDateStyle(int styleIndex, WorkbookStyles styles)
        {
            if (styleIndex < 0 || styleIndex >= styles.CellFormatIds.Count) return false;
            int numberFormatId = styles.CellFormatIds[styleIndex];
            if (BuiltInDateFormats.Contains(numberFormatId)) return true;
            if (!styles.CustomFormats.TryGetValue(numberFormatId, out string? formatCode)) return false;

            string normalized = Regex.Replace(formatCode, "\"[^\"]*\"", string.Empty);
            normalized = Regex.Replace(normalized, "\\\\.", string.Empty);
            normalized = Regex.Replace(normalized, "\\[[^\\]]*\\]", string.Empty);
            return Regex.IsMatch(normalized, "(^|[^a-z])(y+|m+|d+|h+|s+)([^a-z]|$)", RegexOptions.IgnoreCase);
        }

        private static int ColumnIndexFromReference(string reference)
        {
            if (string.IsNullOrWhiteSpace(reference)) return -1;
            int value = 0;
            int letters = 0;
            foreach (char character in reference)
            {
                if (character is >= 'A' and <= 'Z')
                {
                    value = value * 26 + (character - 'A' + 1);
                    letters++;
                    if (value > MaxColumnsPerSheet) return MaxColumnsPerSheet;
                }
                else if (character is >= 'a' and <= 'z')
                {
                    value = value * 26 + (character - 'a' + 1);
                    letters++;
                    if (value > MaxColumnsPerSheet) return MaxColumnsPerSheet;
                }
                else break;
            }
            return letters == 0 ? -1 : value - 1;
        }

        private static void TrimTrailingEmptyCells(List<object?> row)
        {
            while (row.Count > 0)
            {
                object? value = row[^1];
                if (value is null || (value is string text && string.IsNullOrEmpty(text)))
                    row.RemoveAt(row.Count - 1);
                else
                    break;
            }
        }

        private static XDocument LoadXml(ZipArchiveEntry entry, ReadBudget453 budget453)
        {
            budget453.Check();
            if (entry.Length > MaximumXmlPartBytes453) throw new InvalidDataException("أحد أجزاء Excel يتجاوز 32 ميجابايت بعد فك الضغط. قسّم الملف إلى دفعات أصغر.");
            using Stream stream = entry.Open();
            using var bounded453 = new XmlReadStream453(stream, budget453);
            using var reader453 = XmlReader.Create(bounded453, new XmlReaderSettings
            {
                DtdProcessing = DtdProcessing.Prohibit,
                XmlResolver = null,
                MaxCharactersInDocument = MaximumXmlPartBytes453
            });
            return XDocument.Load(reader453, LoadOptions.None);
        }

        private static ZipArchiveEntry FindRequiredEntry(ZipArchive archive, string path)
        {
            ZipArchiveEntry? entry = archive.GetEntry(path);
            return entry ?? throw new InvalidDataException("ملف Excel لا يحتوي على الجزء المطلوب: " + path);
        }

        private static string NormalizePartPath(string basePart, string target)
        {
            if (string.IsNullOrWhiteSpace(target)) return string.Empty;
            string combined;
            if (target.StartsWith("/", StringComparison.Ordinal))
                combined = target.TrimStart('/');
            else
            {
                int separator = basePart.LastIndexOf('/');
                string folder = separator >= 0 ? basePart.Substring(0, separator + 1) : string.Empty;
                combined = folder + target;
            }

            var parts = new List<string>();
            foreach (string part in combined.Replace('\\', '/').Split('/', StringSplitOptions.RemoveEmptyEntries))
            {
                if (part == ".") continue;
                if (part == "..")
                {
                    if (parts.Count > 0) parts.RemoveAt(parts.Count - 1);
                    continue;
                }
                parts.Add(part);
            }
            return string.Join('/', parts);
        }
    }
}

