using System;
using Microsoft.Maui.Controls;

namespace SchoolManagement.Mobile;

public sealed class SchoolWebView : WebView
{
    public Action? RendererGone { get; set; }
    public Action? LocalDocumentLoaded { get; set; }
    public Action<string>? NativeCommand { get; set; }
    internal UiStartupChunks403 StartupChunks403 { get; } = new();
    internal UiStartupChunks403 StartupSeed724 { get; } = new();
    internal bool StartupTransfersComplete724(string generation) =>
        StartupChunks403.IsComplete(generation) && StartupSeed724.IsComplete(generation);
    internal UiLazyBlobSession723 LazyBlobs723 { get; } = new();
    // A downloaded school has its own capability until the normal workspace
    // handoff commits it. It never replaces this page's active lazy session.
    internal Func<string, string, byte[]>? BootstrapSnapshot724 { get; set; }
    internal Func<string, string, string, string>? BootstrapBlob724 { get; set; }
    internal Func<string, string, string, string>? BootstrapPage725 { get; set; }
    internal Func<string, string, string, string>? BootstrapCanonical725 { get; set; }
    internal Func<string, string, int, int, string>? BootstrapTextProof724 { get; set; }
    internal Action<string>? StartupPayloadFailed403 { get; set; }
}

