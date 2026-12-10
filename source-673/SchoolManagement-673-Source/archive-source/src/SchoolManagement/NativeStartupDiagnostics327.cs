using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Text;
using System.Text.Json;

namespace SchoolManagement.Mobile;

// Scalar-only, bounded startup evidence. Never serialize a URL, exception message,
// school identifier, credential, HTML or database into this file.
internal static class NativeStartupDiagnostics327
{
    internal const int MaximumBytes = 128 * 1024;
    internal const string FileName = "native-startup-phases327.jsonl";
    private static readonly object Gate = new();
    private static readonly HashSet<string> Phases = new(StringComparer.Ordinal)
    {
        "prepare-begin", "assets-begin", "assets-ready", "sqlite-begin", "sqlite-ready",
        "session-begin", "session-ready", "source-assigning", "source-assigned",
        "prepare-failed", "fallback-assigned", "prepare-end", "readiness-probe",
        "readiness-not-ready", "readiness-stale", "readiness-ready", "readiness-failed",
        "login-recovery", "recovery-begin", "recovery-wait-load", "recovery-load-busy",
        "renderer-recreate", "recovery-failed", "recovery-end", "android-page-started",
        "android-page-finished", "android-mainframe-error", "android-renderer-gone", "android-startup-data-failed"
        , "resume-probe-busy", "resume-probe-failed", "windows-process-failed"
        , "native-recovery-shown", "native-recovery-failed", "native-backup-deferred", "sqlite-read-failed", "startup-integrity-failed723"
    };

    internal static void Record(string directory, string generation, string phase, long elapsedMs,
        long? characters = null, long? bytes = null, Exception? error = null, int? nativeCode = null)
    {
        if (!Phases.Contains(phase)) return;
        generation = Guid.TryParseExact(generation, "N", out var parsed) ? parsed.ToString("N") : "";
        var line = JsonSerializer.Serialize(new
        {
            utc = DateTimeOffset.UtcNow.ToString("O"), generation, phase,
            elapsedMs = Math.Max(0, elapsedMs),
            characters = characters.HasValue ? Math.Max(0, characters.Value) : (long?)null,
            bytes = bytes.HasValue ? Math.Max(0, bytes.Value) : (long?)null,
            exceptionType = error?.GetType().FullName,
            hResult = error?.HResult, nativeCode
        }) + "\n";
        var next = Encoding.UTF8.GetBytes(line);
        try
        {
            lock (Gate)
            {
                Directory.CreateDirectory(directory);
                var path = Path.Combine(directory, FileName);
                byte[] tail = Array.Empty<byte>();
                if (File.Exists(path) && new FileInfo(path).Length + next.Length > MaximumBytes)
                {
                    using (var input = new FileStream(path, FileMode.Open, FileAccess.Read, FileShare.ReadWrite))
                    {
                        var keep = (int)Math.Min(input.Length, MaximumBytes - next.Length);
                        input.Seek(-keep, SeekOrigin.End);
                        var candidate = new byte[keep];
                        input.ReadExactly(candidate);
                        // Drop a potentially partial first record, retaining complete JSON lines.
                        var firstNewline = Array.IndexOf(candidate, (byte)'\n');
                        if (firstNewline >= 0) tail = candidate[(firstNewline + 1)..];
                    }
                    using var compact = new FileStream(path, FileMode.Create, FileAccess.Write, FileShare.Read);
                    compact.Write(tail);
                    compact.Write(next);
                }
                else
                {
                    using var append = new FileStream(path, FileMode.Append, FileAccess.Write, FileShare.Read);
                    append.Write(next);
                }
            }
        }
        catch (Exception ex) when (ex is IOException || ex is UnauthorizedAccessException || ex is System.Security.SecurityException)
        {
            Trace.WriteLine("Native startup diagnostics unavailable: " + ex.GetType().Name);
        }
    }
}

