using System;
using System.Buffers;
using System.Collections.Generic;
using System.IO;
using System.Text;
using System.Text.Json;
using System.Threading;
using System.Threading.Tasks;

namespace SchoolManagement.Mobile;

// Bound file preparation before allocating a complete workbook or attachment.
// This does not change the persisted document or synchronization wire format.
internal static class NativeImportRead453
{
    internal const int MaximumWorkbookBytes = 32 * 1024 * 1024;
    internal const int MaximumGenericFileBytes = 10 * 1024 * 1024;
    internal const int MaximumCsvRows = 10000;
    internal const int MaximumCsvColumns = 300;
    internal const int MaximumCsvCells = 500000;

    private static string ContextKey(string kind) => kind switch
    {
        "workbook" => "__schoolWorkbookContext453",
        "file" => "__schoolFileContext453",
        _ => throw new ArgumentOutOfRangeException(nameof(kind))
    };
    private const string ContextScope = "JSON.stringify([window.__schoolUiGeneration313??null,window.__workspaceEpoch??null,window.db?.settings?.schoolCode??null,window.db?.settings?.schoolId??null,window.db?.settings?.academicYearId??null,window.currentUser?.id??null,window.currentUser?.role??null,window.currentUser?.active??null,window.currentUser?.deletedAt??null,window.currentUser?.permissionsV1393T??null,window.currentUser?.permissions??null])";
    internal static string BeginContextScript(string kind, string token)
    {
        if (!Guid.TryParseExact(token, "N", out _)) throw new ArgumentException("Invalid import request.", nameof(token));
        var key = JsonSerializer.Serialize(ContextKey(kind));
        return "(function(){if(!window.__schoolImportContextListener453){var clear=function(){delete window.__schoolWorkbookContext453;delete window.__schoolFileContext453;window.__v11WorkbookChunks=[];window.__v11FileChunks=[];};window.addEventListener('school:session',clear);document.addEventListener('school:session',clear);window.__schoolImportContextListener453=true;}window[" + key + "]={token:" + JsonSerializer.Serialize(token) + ",user:window.currentUser,database:window.db,scope:" + ContextScope + "};return 'ready';})()";
    }
    internal static string CurrentContextScript(string kind, string token)
    {
        var key = JsonSerializer.Serialize(ContextKey(kind));
        return "(function(){var c=window[" + key + "];return !!c&&c.token===" + JsonSerializer.Serialize(token) + "&&c.user===window.currentUser&&c.database===window.db&&c.scope===" + ContextScope + ";})()";
    }
    internal static string ClearContextScript(string kind, string token)
    {
        var key = JsonSerializer.Serialize(ContextKey(kind));
        return "(function(){var c=window[" + key + "];if(c&&c.token===" + JsonSerializer.Serialize(token) + "){delete window[" + key + "];window." + (kind == "workbook" ? "__v11WorkbookChunks" : "__v11FileChunks") + "=[];}})()";
    }

    internal static async Task<byte[]> ReadAsync(Stream source, int maximum, string label, CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(source);
        if (maximum <= 0) throw new ArgumentOutOfRangeException(nameof(maximum));
        void TooLarge() => throw new InvalidDataException($"حجم {label} يتجاوز الحد المسموح ({maximum / (1024 * 1024)} ميجابايت). قسّم الملف أو قلّل حجمه ثم أعد المحاولة.");
        cancellationToken.ThrowIfCancellationRequested();
        if (source.CanSeek && source.Length - source.Position > maximum) TooLarge();
        using var output = new MemoryStream();
        var buffer = ArrayPool<byte>.Shared.Rent(65536);
        try
        {
            while (true)
            {
                cancellationToken.ThrowIfCancellationRequested();
                var remaining = maximum - output.Length;
                var count = await source.ReadAsync(buffer.AsMemory(0, (int)Math.Min(buffer.Length, remaining + 1)), cancellationToken);
                if (count == 0) break;
                if (count > remaining) TooLarge();
                await output.WriteAsync(buffer.AsMemory(0, count), cancellationToken);
            }
            cancellationToken.ThrowIfCancellationRequested();
            return output.ToArray();
        }
        finally { ArrayPool<byte>.Shared.Return(buffer, clearArray: true); }
    }

    internal static List<List<object?>> ParseCsv(string text, CancellationToken cancellationToken = default)
    {
        var rows = new List<List<object?>>();
        var row = new List<object?>();
        var cell = new StringBuilder();
        var quoted = false;
        var cells = 0;
        text ??= string.Empty;
        void AddCell()
        {
            if (row.Count >= MaximumCsvColumns || cells >= MaximumCsvCells)
                throw new InvalidDataException("تجاوز CSV حدود القراءة الآمنة: 300 عمود أو 500000 خلية. قسّم الملف إلى دفعات أصغر دون حذف بياناته.");
            row.Add(cell.ToString().Trim()); cell.Clear(); cells++;
        }
        void AddRow()
        {
            if (row.Exists(value => !string.IsNullOrWhiteSpace(Convert.ToString(value))))
            {
                if (rows.Count >= MaximumCsvRows) throw new InvalidDataException("تجاوز CSV عدد 10000 صف. قسّم الملف إلى دفعات أصغر ثم استورده دون فقد صفوف.");
                rows.Add(row);
            }
            row = new List<object?>();
        }
        for (var i = 0; i < text.Length; i++)
        {
            if ((i & 1023) == 0) cancellationToken.ThrowIfCancellationRequested();
            var ch = text[i];
            if (ch == '"')
            {
                if (quoted && i + 1 < text.Length && text[i + 1] == '"') { cell.Append('"'); i++; }
                else quoted = !quoted;
                continue;
            }
            if (ch == ',' && !quoted) { AddCell(); continue; }
            if ((ch == '\r' || ch == '\n') && !quoted)
            {
                if (ch == '\r' && i + 1 < text.Length && text[i + 1] == '\n') i++;
                AddCell(); AddRow(); continue;
            }
            cell.Append(ch);
        }
        cancellationToken.ThrowIfCancellationRequested();
        AddCell(); AddRow();
        return rows;
    }
}
