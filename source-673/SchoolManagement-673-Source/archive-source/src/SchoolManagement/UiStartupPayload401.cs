using System;

namespace SchoolManagement.Mobile;

// The existing SQLite reader validates the JSON and school identity first.
// An inert JSON element avoids Base64 expansion and a per-byte JS conversion.
internal static class UiStartupPayload401
{
    internal const string ElementId = "school-startup-data401";
    internal static string Script(string validatedJson)
        => string.IsNullOrEmpty(validatedJson) ? string.Empty :
            "<script id=\"" + ElementId + "\" type=\"application/json\">" +
            validatedJson.Replace("<", "\\u003c", StringComparison.Ordinal) + "</script>";
}
