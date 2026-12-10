using System;
using System.Text.Json;

namespace SchoolManagement.Mobile;

// Android must not marshal the entire school database as one Java HTML string.
// This is a one-use, ordered read of an already verified SQLite snapshot. It
// preserves the existing document origin and the inert startup JSON element.
internal sealed class UiStartupChunks403
{
    internal const int ChunkCharacters = 128 * 1024;
    private readonly object _gate = new();
    private string _token = "", _json = "";
    private int _read, _length;
    private System.IO.TextReader? _reader;
    private IDisposable? _lease;
    private void ReleaseReader720()
    {
        _reader?.Dispose();_reader=null;_lease?.Dispose();_lease=null;
    }
    internal string PrepareReader720(string token, int length, System.IO.TextReader reader, IDisposable lease)
    {
        if(!Guid.TryParseExact(token,"N",out _) || length<=0)throw new ArgumentException("Invalid startup snapshot.");
        lock(_gate)
        {
            ReleaseReader720();_reader=reader;_lease=lease;_token=token;_length=length;
            _json="";_read=0;_complete=false;
        }
        return Script(token,length);
    }
    private bool _complete;

    internal string Prepare(string token, string validatedJson)
    {
        if (!Guid.TryParseExact(token, "N", out _)) throw new ArgumentException("Invalid startup generation.", nameof(token));
        ArgumentNullException.ThrowIfNull(validatedJson);
        lock (_gate) { ReleaseReader720(); _length=validatedJson.Length; _token = token; _json = validatedJson; _read = 0; _complete = validatedJson.Length == 0; }
        if (validatedJson.Length == 0) return "";
        return Script(token, validatedJson.Length);
    }

    // Use a separate instance from the database channel. A large receipt /
    // manifest must not be embedded in the Android HTML string or replace the
    // already prepared database reader. Empty seeds still complete this exact
    // generation, so a pristine school is not left behind a false save barrier.
    internal string PrepareSeed724(string token, string validatedSeedJson)
    {
        if (!Guid.TryParseExact(token, "N", out _)) throw new ArgumentException("Invalid startup generation.", nameof(token));
        ArgumentNullException.ThrowIfNull(validatedSeedJson);
        lock (_gate) { ReleaseReader720(); _length=validatedSeedJson.Length; _token=token; _json=validatedSeedJson; _read=0; _complete=validatedSeedJson.Length==0; }
        return validatedSeedJson.Length == 0 ? "" : SeedScript724(token, validatedSeedJson.Length);
    }

    internal string Read(string token, int offset, int count)
    {
        lock (_gate)
        {
            if (_token != token || _complete || count is < 1 or > ChunkCharacters || offset != _read || offset < 0 || offset >= _length) return "";
            var take=Math.Min(count,_length-offset);
            string value;
            if(_reader==null)value=_json.Substring(offset,take);
            else
            {
                var buffer=new char[take];
                if(_reader.ReadBlock(buffer,0,take)!=take)throw new System.IO.InvalidDataException("لم تكتمل قراءة بيانات المدرسة.");
                value=new string(buffer);
            }
            _read += value.Length;
            return value;
        }
    }

    internal bool Complete(string token, int length)
    {
        lock (_gate)
        {
            if (_token != token || _complete || length != _length || _read != length || length == 0) return false;
            ReleaseReader720(); _json = ""; _complete = true; return true;
        }
    }

    internal bool Fail(string token)
    {
        lock (_gate) { if (_token != token) return false; ReleaseReader720(); _token = ""; _json = ""; _read = 0; _length = 0; _complete = false; return true; }
    }

    internal bool IsComplete(string token) { lock (_gate) return token == _token && _complete; }
    internal TransferProgress723? Progress723(string token)
    {
        lock (_gate) return token == _token ? new TransferProgress723(_read, _length, _complete) : null;
    }
    internal readonly record struct TransferProgress723(int Read, int Length, bool Complete);
    internal void Clear() { lock (_gate) { ReleaseReader720(); _length=0; _token = ""; _json = ""; _read = 0; _complete = false; } }

    private static string Script(string token, int length)
    {
        var parameters = JsonSerializer.Serialize(new { token, length, chunk = ChunkCharacters });
        return "<script id=\"" + UiStartupPayload401.ElementId + "\" type=\"application/json\"></script><script>" +
            "(function(p){'use strict';const start=performance.now(),host=window.SchoolAppHost;let count=0;try{" +
            "if(!host||typeof host.readStartup403!=='function'||typeof host.completeStartup403!=='function')throw Error('STARTUP_BRIDGE_UNAVAILABLE');" +
            "const parts=[];for(let at=0;at<p.length;){const expected=Math.min(p.chunk,p.length-at),part=host.readStartup403(p.token,at,expected);" +
            "if(typeof part!=='string'||part.length!==expected)throw Error('STARTUP_CHUNK_INCOMPLETE');parts.push(part);at+=part.length;count++;}" +
            "document.getElementById('" + UiStartupPayload401.ElementId + "').textContent=parts.join('');" +
            "if(host.completeStartup403(p.token,p.length)!==true)throw Error('STARTUP_GENERATION_CHANGED');" +
            "window.__schoolStartupChunkMetrics403={characters:p.length,chunks:count,elapsedMs:performance.now()-start};" +
            "}catch(error){window.__schoolStartupChunkFailure403=String(error.message);" +
            "try{if(host&&typeof host.failStartup403==='function')host.failStartup403(p.token);}finally{" +
            "window.stop();document.documentElement.innerHTML='<head><meta charset=\"utf-8\"></head><body dir=\"rtl\"><p>تعذر تجهيز بيانات المدرسة. بيانات الجهاز محفوظة؛ أعد المحاولة من شاشة الاسترداد.</p></body>';}}" +
            "})(" + parameters + ");</script>";
    }

    private static string SeedScript724(string token, int length)
    {
        var parameters = JsonSerializer.Serialize(new { token, length, chunk = ChunkCharacters });
        return "<script>" +
            "(function(p){'use strict';const start=performance.now(),host=window.SchoolAppHost;let count=0;try{" +
            "delete window.__schoolStartupSeed447;" +
            "if(window.__schoolUiGeneration313!==p.token)throw Error('STARTUP_SEED_GENERATION_CHANGED');" +
            "if(!host||typeof host.readStartupSeed724!=='function'||typeof host.completeStartupSeed724!=='function')throw Error('STARTUP_SEED_BRIDGE_UNAVAILABLE');" +
            "const parts=[];for(let at=0;at<p.length;){const expected=Math.min(p.chunk,p.length-at),part=host.readStartupSeed724(p.token,at,expected);" +
            "if(typeof part!=='string'||part.length!==expected)throw Error('STARTUP_SEED_CHUNK_INCOMPLETE');parts.push(part);at+=part.length;count++;}" +
            "const seed=JSON.parse(parts.join(''));" +
            "if(!seed||Array.isArray(seed)||seed.version!==1||seed.documentGeneration447!==p.token||window.__schoolUiGeneration313!==p.token)throw Error('STARTUP_SEED_GENERATION_CHANGED');" +
            "if(host.completeStartupSeed724(p.token,p.length)!==true||window.__schoolUiGeneration313!==p.token)throw Error('STARTUP_SEED_GENERATION_CHANGED');" +
            "window.__schoolStartupSeed447=seed;" +
            "window.__schoolStartupSeedChunkMetrics724={characters:p.length,chunks:count,elapsedMs:performance.now()-start};" +
            "}catch(error){delete window.__schoolStartupSeed447;window.__schoolStartupSeedChunkFailure724=String(error.message);" +
            "try{if(host&&typeof host.failStartupSeed724==='function')host.failStartupSeed724(p.token);}finally{" +
            "window.stop();document.documentElement.innerHTML='<head><meta charset=\"utf-8\"></head><body dir=\"rtl\"><p>تعذر تجهيز وصف الحفظ للمدرسة. بيانات الجهاز محفوظة؛ أعد المحاولة من شاشة الاسترداد.</p></body>';}}" +
            "})(" + parameters + ");</script>";
    }
}

