using System;

namespace SchoolManagement.Mobile;

internal static class UiDocumentScripts356
{
    // Popup markup inside inline JavaScript can also contain <head>. Inject only
    // into the application document, never into those quoted HTML templates.
    internal static string InsertAtHead(string html, string scripts)
    {
        var head = html.IndexOf("<head>", StringComparison.OrdinalIgnoreCase);
        return head >= 0 ? html.Insert(head + 6, scripts) : scripts + html;
    }

    // Keep the large school payload separate from the short settings scripts.
    // Copy it into the document once, preserving the original script order.
    internal static string InsertStartupAtHead(string html, string host, string payload, string settings)
    {
        var head = html.IndexOf("<head>", StringComparison.OrdinalIgnoreCase);
        var offset = head < 0 ? 0 : head + 6;
        var prefix = string.Concat(html.AsSpan(0, offset), host.AsSpan());
        return string.Concat(prefix.AsSpan(), payload.AsSpan(), settings.AsSpan(), html.AsSpan(offset));
    }
}
