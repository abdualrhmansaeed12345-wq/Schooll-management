namespace SchoolManagement.Mobile
{
    internal static class SchoolStorage { internal static string AppDataDirectory { get; set; } = ""; }
    internal static class DocumentDestinationService
    {
        internal static Func<Task<Uri?>> Pick = () => Task.FromResult<Uri?>(null);
        internal static Task<Uri?> ChooseAsync(string name,string mime,bool folder=false) => Pick();
        internal static Uri FileInFolder(Uri folder,string name) => new(Path.Combine(folder.LocalPath,name));
        internal static Task WriteAsync(Uri uri,byte[] bytes,Func<bool>? current=null) => VerifiedDocumentWrite461.WriteAtomicAsync(uri.LocalPath,bytes,current);
        internal static Task WriteFileAsync(Uri uri,string source,Func<bool>? current=null) => VerifiedDocumentWrite461.WriteAtomicFile723Async(uri.LocalPath,source,current);
    }
}
namespace Microsoft.Maui.Storage
{
    internal sealed class FileSystem
    {
        internal static FileSystem Current { get; } = new();
        internal string CacheDirectory => Path.GetTempPath();
    }
    internal static class Preferences
    {
        internal static MemoryPreferences Default { get; } = new();
    }
    internal sealed class MemoryPreferences
    {
        private readonly Dictionary<string,object> values=new();
        internal T Get<T>(string key,T fallback) { lock(values)return values.TryGetValue(key,out var value)?(T)value:fallback; }
        internal void Set<T>(string key,T value) { lock(values)values[key]=value!; }
        internal void Remove(string key) { lock(values)values.Remove(key); }
    }
}
