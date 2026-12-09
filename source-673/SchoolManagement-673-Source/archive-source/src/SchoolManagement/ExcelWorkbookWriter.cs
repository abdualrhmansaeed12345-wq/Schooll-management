using System;
using System.IO;
using System.Collections.Generic;
using System.IO.Compression;
using System.Text;
using System.Text.Json;
using System.Xml;

namespace SchoolManagement.Mobile
{
    // Writes a small, standards-compliant XLSX without adding a package dependency.
    internal static class ExcelWorkbookWriter
    {
        private const string Spreadsheet = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
        private const string OfficeRelationships = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
        private const string PackageRelationships = "http://schemas.openxmlformats.org/package/2006/relationships";
        private const string ContentTypes = "http://schemas.openxmlformats.org/package/2006/content-types";

        internal static byte[] Write(JsonElement payload)
        {
            if (!payload.TryGetProperty("sheets", out var sheets) || sheets.ValueKind != JsonValueKind.Array || sheets.GetArrayLength() < 1)
                throw new InvalidDataException("اختر كشفاً صالحاً للتصدير.");
            var worksheetNames = WorksheetNames(sheets);
            using var memory = new MemoryStream();
            using (var archive = new ZipArchive(memory, ZipArchiveMode.Create, true))
            {
                WriteXml(archive, "[Content_Types].xml", x =>
                {
                    x.WriteStartElement("Types", ContentTypes);
                    x.WriteStartElement("Default", ContentTypes); x.WriteAttributeString("Extension", "rels"); x.WriteAttributeString("ContentType", "application/vnd.openxmlformats-package.relationships+xml"); x.WriteEndElement();
                    x.WriteStartElement("Default", ContentTypes); x.WriteAttributeString("Extension", "xml"); x.WriteAttributeString("ContentType", "application/xml"); x.WriteEndElement();
                    ContentOverride(x, "/xl/workbook.xml", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml");
                    for (var i = 0; i < sheets.GetArrayLength(); i++) ContentOverride(x, $"/xl/worksheets/sheet{i + 1}.xml", "application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml");
                    x.WriteEndElement();
                });
                WriteXml(archive, "_rels/.rels", x =>
                {
                    x.WriteStartElement("Relationships", PackageRelationships);
                    Relationship(x, "rId1", "http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument", "xl/workbook.xml");
                    x.WriteEndElement();
                });
                WriteXml(archive, "xl/workbook.xml", x =>
                {
                    x.WriteStartElement("workbook", Spreadsheet);
                    x.WriteAttributeString("xmlns", "r", null, OfficeRelationships);
                    x.WriteStartElement("sheets", Spreadsheet);
                    for (var i = 0; i < sheets.GetArrayLength(); i++)
                    {
                        var name = worksheetNames[i];
                        x.WriteStartElement("sheet", Spreadsheet); x.WriteAttributeString("name", name); x.WriteAttributeString("sheetId", (i + 1).ToString()); x.WriteAttributeString("r", "id", OfficeRelationships, $"rId{i + 1}"); x.WriteEndElement();
                    }
                    x.WriteEndElement(); x.WriteEndElement();
                });
                WriteXml(archive, "xl/_rels/workbook.xml.rels", x =>
                {
                    x.WriteStartElement("Relationships", PackageRelationships);
                    for (var i = 0; i < sheets.GetArrayLength(); i++) Relationship(x, $"rId{i + 1}", "http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet", $"worksheets/sheet{i + 1}.xml");
                    x.WriteEndElement();
                });
                for (var i = 0; i < sheets.GetArrayLength(); i++)
                {
                    var sheet = sheets[i];
                    if (!sheet.TryGetProperty("rows", out var table) || table.ValueKind != JsonValueKind.Array || table.GetArrayLength() > 100000)
                        throw new InvalidDataException("كشف الطلاب كبير جداً أو غير صالح.");
                    WriteXml(archive, $"xl/worksheets/sheet{i + 1}.xml", x =>
                    {
                        x.WriteStartElement("worksheet", Spreadsheet);
                        x.WriteStartElement("sheetViews", Spreadsheet); x.WriteStartElement("sheetView", Spreadsheet); x.WriteAttributeString("workbookViewId", "0"); x.WriteAttributeString("rightToLeft", "1"); x.WriteEndElement(); x.WriteEndElement();
                        x.WriteStartElement("sheetData", Spreadsheet);
                        var rowNumber = 0;
                        foreach (var row in table.EnumerateArray())
                        {
                            if (row.ValueKind != JsonValueKind.Array || row.GetArrayLength() > 60) throw new InvalidDataException("صف في كشف الطلاب غير صالح.");
                            rowNumber++; x.WriteStartElement("row", Spreadsheet); x.WriteAttributeString("r", rowNumber.ToString());
                            var column = 0;
                            foreach (var cell in row.EnumerateArray())
                            {
                                column++; var value = cell.ValueKind == JsonValueKind.String ? cell.GetString() ?? "" : cell.ToString();
                                value = LimitText(XmlText(value), 32767);
                                x.WriteStartElement("c", Spreadsheet); x.WriteAttributeString("r", Column(column) + rowNumber); x.WriteAttributeString("t", "inlineStr");
                                x.WriteStartElement("is", Spreadsheet); x.WriteStartElement("t", Spreadsheet); x.WriteAttributeString("xml", "space", null, "preserve"); x.WriteString(value); x.WriteEndElement(); x.WriteEndElement(); x.WriteEndElement();
                            }
                            x.WriteEndElement();
                        }
                        x.WriteEndElement(); x.WriteEndElement();
                    });
                }
            }
            return memory.ToArray();
        }

        private static string[] WorksheetNames(JsonElement sheets)
        {
            var names = new string[sheets.GetArrayLength()];
            var used = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
            for (var i = 0; i < names.Length; i++)
            {
                var sheet = sheets[i];
                var raw = sheet.TryGetProperty("name", out var value) && value.ValueKind == JsonValueKind.String ? value.GetString() ?? "" : "";
                var name = XmlText(raw).Trim().Trim('\'');
                foreach (var invalid in "[]:*?/\\") name = name.Replace(invalid, '-');
                if (string.IsNullOrWhiteSpace(name)) name = $"كشف {i + 1}";
                var candidate = LimitText(name, 31).TrimEnd('\'');
                var suffix = 1;
                while (!used.Add(candidate))
                {
                    var ending = $" ({++suffix})";
                    candidate = LimitText(name, 31 - ending.Length).TrimEnd('\'') + ending;
                }
                names[i] = candidate;
            }
            return names;
        }

        private static string XmlText(string value)
        {
            var clean = new StringBuilder(value.Length);
            foreach (var rune in value.EnumerateRunes())
            {
                var n = rune.Value;
                if (n is 9 or 10 or 13 || n is >= 0x20 and <= 0xD7FF || n is >= 0xE000 and <= 0xFFFD || n is >= 0x10000 and <= 0x10FFFF)
                    clean.Append(rune.ToString());
            }
            return clean.ToString();
        }

        private static string LimitText(string value, int length)
        {
            if (value.Length <= length) return value;
            if (length > 0 && char.IsHighSurrogate(value[length - 1])) length--;
            return value[..length];
        }

        private static string Column(int number)
        {
            var result = "";
            while (number > 0) { number--; result = (char)('A' + number % 26) + result; number /= 26; }
            return result;
        }
        private static void ContentOverride(XmlWriter x, string part, string type)
        {
            x.WriteStartElement("Override", ContentTypes); x.WriteAttributeString("PartName", part); x.WriteAttributeString("ContentType", type); x.WriteEndElement();
        }
        private static void Relationship(XmlWriter x, string id, string type, string target)
        {
            x.WriteStartElement("Relationship", PackageRelationships); x.WriteAttributeString("Id", id); x.WriteAttributeString("Type", type); x.WriteAttributeString("Target", target); x.WriteEndElement();
        }
        private static void WriteXml(ZipArchive archive, string name, Action<XmlWriter> write)
        {
            var entry = archive.CreateEntry(name, CompressionLevel.Fastest);
            using var stream = entry.Open();
            using var xml = XmlWriter.Create(stream, new XmlWriterSettings { Encoding = new UTF8Encoding(false), CloseOutput = false });
            xml.WriteStartDocument(); write(xml); xml.WriteEndDocument();
        }
    }
}
