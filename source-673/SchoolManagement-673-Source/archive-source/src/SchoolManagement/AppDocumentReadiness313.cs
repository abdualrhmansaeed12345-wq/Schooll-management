using System;
using System.Text.Json;

namespace SchoolManagement.Mobile;

// A late readiness callback may never hide or acknowledge a different document.
public sealed class AppDocumentReadiness313
{
    public string Generation { get; private set; } = string.Empty;
    public bool Ready { get; private set; }
    public string Begin()
    {
        Generation = Guid.NewGuid().ToString("N");
        Ready = false;
        return Generation;
    }
    public bool IsCurrent(string generation) => generation.Length > 0 && generation == Generation;
    public bool Accept(string generation, string result)
    {
        if (!IsCurrent(generation)) return false;
        if (result == "ready") Ready = true;
        return Ready;
    }
    public static string Probe(string generation) =>
        "window.__schoolUiGeneration313===" + JsonSerializer.Serialize(generation) +
        "?(window.__schoolStartupFailure723?'failed723:'+String(window.__schoolStartupFailure723.code||'PREPARATION_FAILED'):(window.SchoolEntryPresentation731?.state==='failed'?'failed723:PREPARATION_FAILED':(document.getElementById('spLoginPanel')&&window.SchoolLogin&&window.SchoolEntryPresentation731?.state==='ready'?'ready':''))):''";
}

