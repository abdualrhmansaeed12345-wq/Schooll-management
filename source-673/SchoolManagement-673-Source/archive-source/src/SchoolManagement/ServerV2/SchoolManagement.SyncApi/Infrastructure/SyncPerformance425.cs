using System.Diagnostics;
using System.Globalization;

namespace SchoolManagement.SyncApi.Infrastructure;

// Opt-in aggregate durations only: never records requests, SQL or school data.
internal sealed class SyncPerformance425
{
    private static readonly AsyncLocal<SyncPerformance425?> Current = new();
    private readonly Dictionary<string,long> _ticks = new(StringComparer.Ordinal);
    private readonly Dictionary<string,long> _counts = new(StringComparer.Ordinal);
    private readonly long _start=Stopwatch.GetTimestamp();
    internal static SyncPerformance425 Begin() { var value=new SyncPerformance425();Current.Value=value;return value; }
    internal static IDisposable? Measure(string name)=>Current.Value is {} scope?new Sample(scope,name):null;
    internal static void Count(string name,long value=1){if(Current.Value is {} scope)lock(scope._ticks){scope._counts[name]=scope._counts.GetValueOrDefault(name)+value;}}
    private sealed class Sample(SyncPerformance425 owner,string name):IDisposable
    {
        private readonly long _start=Stopwatch.GetTimestamp();
        private readonly long _allocated=name=="rules"?GC.GetAllocatedBytesForCurrentThread():0;
        public void Dispose(){lock(owner._ticks){owner._ticks[name]=owner._ticks.GetValueOrDefault(name)+Stopwatch.GetTimestamp()-_start;if(name=="rules")owner._counts["rules_alloc_bytes"]=owner._counts.GetValueOrDefault("rules_alloc_bytes")+GC.GetAllocatedBytesForCurrentThread()-_allocated;}}
    }
    internal string Header()
    {
        lock(_ticks){var values=_ticks.OrderBy(x=>x.Key).Select(x=>x.Key+";dur="+(x.Value*1000d/Stopwatch.Frequency).ToString("F3",CultureInfo.InvariantCulture)).ToList();values.AddRange(_counts.OrderBy(x=>x.Key).Select(x=>x.Key+";desc=\""+x.Value.ToString(CultureInfo.InvariantCulture)+"\""));values.Add("request;dur="+Stopwatch.GetElapsedTime(_start).TotalMilliseconds.ToString("F3",CultureInfo.InvariantCulture));return string.Join(", ",values);}
    }
}
