namespace Microsoft.Maui.Storage
{
    internal static class FileSystem
    {
        internal static TestFileSystem Current { get; } = new();
        internal sealed class TestFileSystem { internal string AppDataDirectory => System.AppContext.BaseDirectory; }
    }
    internal static class Preferences
    {
        internal static TestPreferences Default { get; } = new();
        internal sealed class TestPreferences
        {
            private readonly System.Collections.Generic.Dictionary<string, object> values = new();
            internal T Get<T>(string key, T fallback) => values.TryGetValue(key, out var value) ? (T)value : fallback;
            internal void Set<T>(string key, T value) where T : notnull => values[key] = value;
            internal void Remove(string key) => values.Remove(key);
        }
    }
}
