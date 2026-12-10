using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Text;
using System.Text.Json;

namespace SchoolManagement.Mobile;

// The desktop WebView uses the same verified, generation-bound capabilities as
// the Android bridge. No request can name a file, workspace, or unlisted page.
internal static class NativeWorkspaceResource725
{
    internal const int MaximumHashBytes = 32 * 1024 * 1024;
    internal sealed record Response(int Status, string Mime, byte[] Body);
    internal sealed record Stage(
        Func<string, string, byte[]>? Snapshot,
        Func<string, string, string, string>? Blob,
        Func<string, string, string, string>? Page,
        Func<string, string, int, int, string>? TextProof,
        Func<string, string, string, string>? Canonical = null);

    internal static bool Handles(Uri uri) => uri.AbsolutePath is
        "/__school_blob723" or "/__school_page725" or "/__school_blob_signatures723" or "/__school_hash723" or
        "/__school_bootstrap724" or "/__school_bootstrap_blob724" or
        "/__school_bootstrap_page725" or "/__school_bootstrap_signatures724" or
        "/__school_canonical725" or "/__school_bootstrap_canonical725";

    // Android's packaged HtmlWebViewSource gives its Blob workers an opaque
    // Origin: null. That is transport context, never school authorization.
    // Only the app-owned HTML caller may use this canonical-only adapter; the
    // unchanged reader still validates every URL, generation and capability.
    internal static Response ReadAndroidCanonical(Uri uri, string method, string? origin, bool appOwnedHtml,
        UiLazyBlobSession723 session, Stage stage, out string allowOrigin)
    {
        allowOrigin = "";
        if (!appOwnedHtml || uri.AbsolutePath is not ("/__school_canonical725" or "/__school_bootstrap_canonical725"))
            throw new InvalidDataException("Android canonical context is unavailable.");
        allowOrigin = origin switch
        {
            "null" => "null",
            null or "" or "https://school.local" => "https://school.local",
            _ => throw new InvalidDataException("Invalid Android canonical origin.")
        };
        // Retain the selected noncredential CORS origin on capability failures
        // so this same worker can observe403. External origins get no approval.
        return Read(uri, method, origin == "null" ? null : origin, null, session, stage);
    }

    internal static Response Read(Uri uri, string method, string? origin, Stream? content,
        UiLazyBlobSession723 session, Stage stage)
    {
        if (!Handles(uri) || uri.Scheme != "https" || !uri.Host.Equals("school.local", StringComparison.OrdinalIgnoreCase) ||
            uri.Port != 443 || uri.UserInfo.Length != 0 || uri.Fragment.Length != 0 ||
            !string.IsNullOrEmpty(origin) && origin != "https://school.local")
            throw new InvalidDataException("Invalid local workspace origin.");
        var hash = uri.AbsolutePath == "/__school_hash723";
        var canonical = uri.AbsolutePath.EndsWith("canonical725", StringComparison.Ordinal);
        if (method != (hash ? "POST" : "GET")) throw new InvalidDataException("Invalid local workspace method.");
        var query = ParseQuery(uri.Query, canonical ? 256 * 1024 : 2048);
        var generation = Take(query, "generation");
        if (!Guid.TryParseExact(generation, "N", out _)) throw new InvalidDataException("Invalid document generation.");
        var snapshot = uri.AbsolutePath == "/__school_bootstrap724";
        var staged = snapshot || uri.AbsolutePath.StartsWith("/__school_bootstrap_", StringComparison.Ordinal);
        var token = staged ? Take(query, "token") : "";
        if (staged && !Hex(token, 64)) throw new InvalidDataException("Invalid staged-school capability.");
        var proofs = uri.AbsolutePath.EndsWith("signatures723", StringComparison.Ordinal) ||
                     uri.AbsolutePath.EndsWith("signatures724", StringComparison.Ordinal);
        var page = uri.AbsolutePath.EndsWith("page725", StringComparison.Ordinal);
        var sha = hash || snapshot || proofs || canonical ? "" : Take(query, "sha");
        var canonicalRequest = canonical ? Take(query, "request") : "";
        if (canonical && Encoding.UTF8.GetByteCount(canonicalRequest) > 64 * 1024)
            throw new InvalidDataException("Canonical request exceeds the bounded transport.");
        if (sha.Length != 0 && !Hex(sha, 64)) throw new InvalidDataException("Invalid page digest.");
        var after = proofs ? Position(query, "after", 0) : 0;
        var count = proofs ? Position(query, "count", 512) : 0;
        if (query.Count != 0) throw new InvalidDataException("Unexpected local workspace parameter.");
        if (proofs && (after < 0 || count is < 1 or > 512)) throw new InvalidDataException("Invalid proof batch.");

        if (snapshot)
            return new(200, "application/json", (stage.Snapshot ?? throw Unavailable())(token, generation));
        string body;
        if (canonical) body = staged
            ? (stage.Canonical ?? throw Unavailable())(token, generation, canonicalRequest)
            : session.Canonical725(generation, canonicalRequest);
        else if (hash) body = session.Hash(generation, ReadHashBody(content));
        else if (proofs) body = staged
            ? (stage.TextProof ?? throw Unavailable())(token, generation, after, count)
            : JsonSerializer.Serialize(session.TextProofBatch724(generation, after, count));
        else if (page) body = staged
            ? (stage.Page ?? throw Unavailable())(token, generation, sha)
            : session.ReadPage725(generation, sha);
        else body = staged
            ? (stage.Blob ?? throw Unavailable())(token, generation, sha)
            : session.Read(generation, sha);
        return new(200, proofs || page || canonical ? "application/json" : "text/plain", Encoding.UTF8.GetBytes(body));
    }

    private static InvalidDataException Unavailable() => new("Staged workspace is unavailable.");
    private static bool Hex(string value, int length)
    {
        if (value.Length != length) return false;
        foreach (var c in value) if (!(c is >= '0' and <= '9' or >= 'a' and <= 'f')) return false;
        return true;
    }
    private static Dictionary<string, string> ParseQuery(string text, int maximum)
    {
        if (text.Length > maximum) throw new InvalidDataException("Local query is too long.");
        var values = new Dictionary<string, string>(StringComparer.Ordinal);
        foreach (var item in text.TrimStart('?').Split('&', StringSplitOptions.RemoveEmptyEntries))
        {
            var split = item.IndexOf('=');
            if (split <= 0) throw new InvalidDataException("Invalid local query.");
            var key = Uri.UnescapeDataString(item[..split]);
            var value = Uri.UnescapeDataString(item[(split + 1)..]);
            if (!values.TryAdd(key, value)) throw new InvalidDataException("Duplicate local parameter.");
        }
        return values;
    }
    private static string Take(Dictionary<string, string> values, string key)
    {
        if (!values.Remove(key, out var value) || value.Length == 0) throw new InvalidDataException("Missing local parameter.");
        return value;
    }
    private static int Position(Dictionary<string, string> values, string key, int fallback)
    {
        if (!values.Remove(key, out var value)) return fallback;
        if (!int.TryParse(value, NumberStyles.None, CultureInfo.InvariantCulture, out var number))
            throw new InvalidDataException("Invalid proof position.");
        return number;
    }
    private static string ReadHashBody(Stream? input)
    {
        if (input is null || !input.CanRead) throw new InvalidDataException("Missing compact hash input.");
        if (input.CanSeek && input.Length - input.Position > MaximumHashBytes)
            throw new InvalidDataException("Compact hash input is too large.");
        using var output = new MemoryStream();
        var buffer = new byte[64 * 1024];
        while (true)
        {
            var read = input.Read(buffer, 0, (int)Math.Min(buffer.Length, MaximumHashBytes + 1L - output.Length));
            if (read == 0) break;
            output.Write(buffer, 0, read);
            if (output.Length > MaximumHashBytes) throw new InvalidDataException("Compact hash input is too large.");
        }
        if (output.Length == 0) throw new InvalidDataException("Empty compact hash input.");
        return new UTF8Encoding(false, true).GetString(output.GetBuffer(), 0, checked((int)output.Length));
    }

    // Only the packaged top-level document gets the synchronous desktop facade.
    // Workers use the same generation-bound GET resources directly. Hashing still
    // happens in native streaming code, never by expanding the school in the UI.
    internal const string BridgeScript = """
        (()=>{
          'use strict';
          if(location.origin!=='https://school.local'||location.pathname!=='/index.html'||window!==window.top)return;
          if(window.SchoolAppHost)return;
          function request(path,generation,values,body){
            if(typeof generation!=='string'||!/^[a-f0-9]{32}$/.test(generation))throw Error('Invalid document generation.');
            const address=new URL(path,'https://school.local');address.searchParams.set('generation',generation);
            for(const [key,value] of Object.entries(values||{}))address.searchParams.set(key,String(value));
            const xhr=new XMLHttpRequest();xhr.open(body===undefined?'GET':'POST',address.href,false);
            if(body!==undefined){if(typeof body!=='string')throw Error('Invalid compact hash input.');xhr.setRequestHeader('Content-Type','application/json; charset=utf-8');}
            xhr.send(body===undefined?null:body);
            if(xhr.status!==200)throw Error('Local workspace capability is unavailable.');
            return xhr.responseText;
          }
          const bridge=Object.freeze({
            postMessage:command=>window.chrome.webview.postMessage(String(command)),
            readBlob723:(generation,sha)=>request('/__school_blob723',generation,{sha}),
            readPage725:(generation,sha)=>request('/__school_page725',generation,{sha}),
            canonicalArray725:(generation,command)=>request('/__school_canonical725',generation,{request:command}),
            textProofBatch724:(generation,after,count)=>request('/__school_blob_signatures723',generation,{after,count}),
            hashJson723:(generation,json)=>request('/__school_hash723',generation,{},json)
          });
          Object.defineProperty(window,'SchoolAppHost',{value:bridge,enumerable:false,writable:false,configurable:false});
        })();
        """;
}
