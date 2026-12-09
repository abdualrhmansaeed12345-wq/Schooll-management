using System;

namespace SchoolManagement.Mobile;

public static class AppNavigationPolicy
{
#if WINDOWS
    public const string DocumentBaseUrl = "https://school.local/index.html";
#else
    public const string DocumentBaseUrl = "file:///android_asset/";
#endif

    public static bool IsAppCommand(string? url) =>
        Uri.TryCreate(url, UriKind.Absolute, out var uri) &&
        string.Equals(uri.Scheme, "schoolapp", StringComparison.OrdinalIgnoreCase);

    // MAUI calls Navigating from OnPageStarted, including handler recreation.
    // The document origin must remain valid after the first load finishes.
    public static bool IsInitialDocument(string? url) =>
        string.Equals(url, DocumentBaseUrl, StringComparison.OrdinalIgnoreCase) ||
        (url != null && url.StartsWith(DocumentBaseUrl + "?v=", StringComparison.OrdinalIgnoreCase) && Guid.TryParseExact(url[(DocumentBaseUrl.Length + 3)..], "N", out _)) ||
        string.Equals(url, "about:blank", StringComparison.OrdinalIgnoreCase);
}
