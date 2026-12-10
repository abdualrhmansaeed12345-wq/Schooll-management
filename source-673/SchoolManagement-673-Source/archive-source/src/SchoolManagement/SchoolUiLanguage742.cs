using System;
using System.Collections.Generic;
using System.Linq;
using System.Text.Json;
using System.Text.RegularExpressions;
using System.Threading.Tasks;
using Microsoft.Maui.Storage;

namespace SchoolManagement.Mobile;

internal static class SchoolUiLanguage742
{
    private const string Key = "school.interface.language742";
    private static readonly Lazy<Dictionary<string, string>> Labels = new(() =>
    {
        using var stream = typeof(SchoolUiLanguage742).Assembly.GetManifestResourceStream("SchoolUi.NativeEnglish742.json")
            ?? throw new InvalidOperationException("Missing native language resource.");
        return JsonSerializer.Deserialize<Dictionary<string, string>>(stream) ?? new();
    });
    private static readonly Regex Phrases = new(@"[\u0621-\u063a\u0640-\u065f\u0670\u0671]+(?:[ \t\u00a0]+[\u0621-\u063a\u0640-\u065f\u0670\u0671]+)*");
    internal static string Language => Preferences.Default.Get(Key, "ar") == "en" ? "en" : "ar";
    internal static void Set(string value)
    {
        if (value is "en" or "ar") Preferences.Default.Set(Key, value);
    }
    internal static string Text(string value)
    {
        if (string.IsNullOrEmpty(value) || Language != "en") return value;
        return Phrases.Replace(value, match => Labels.Value.GetValueOrDefault(match.Value, match.Value));
    }
}

public sealed partial class MainPage
{
    private Task LocalizedAlert742(string title, string message, string cancel) =>
        DisplayAlertAsync(SchoolUiLanguage742.Text(title), SchoolUiLanguage742.Text(message), SchoolUiLanguage742.Text(cancel));

    private Task<bool> LocalizedAlert742(string title, string message, string accept, string cancel) =>
        DisplayAlertAsync(SchoolUiLanguage742.Text(title), SchoolUiLanguage742.Text(message),
            SchoolUiLanguage742.Text(accept), SchoolUiLanguage742.Text(cancel));

    private async Task<string?> LocalizedActions742(string title, string cancel, string? destructive, params string[] actions)
    {
        if (SchoolUiLanguage742.Language == "ar") return await DisplayActionSheetAsync(title, cancel, destructive, actions);
        var labels = actions.Select(SchoolUiLanguage742.Text).ToArray();
        for (var i = 0; i < labels.Length; i++)
            if (labels.Count(s => s == labels[i]) > 1 || labels[i] == SchoolUiLanguage742.Text(cancel))
                labels[i] += $" ({i + 1})";
        var selected = await DisplayActionSheetAsync(SchoolUiLanguage742.Text(title), SchoolUiLanguage742.Text(cancel),
            destructive is null ? null : SchoolUiLanguage742.Text(destructive), labels);
        var index = Array.IndexOf(labels, selected);
        if (index >= 0) return actions[index];
        return selected == SchoolUiLanguage742.Text(cancel) ? cancel : destructive is not null &&
            selected == SchoolUiLanguage742.Text(destructive) ? destructive : null;
    }
}
