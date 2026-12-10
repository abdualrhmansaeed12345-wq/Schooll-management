using System.Runtime.InteropServices;
using System.Runtime.CompilerServices;
using System.Text;
using System.Text.Json;
using SchoolManagement.Mobile;

internal static class Fixture508
{
    private static readonly byte[] Initializer = [4, 8, 15, 16, 23, 42, 108, 99, 16, 8, 200, 22, 18, 76, 44, 91];
    private const string Label = "مدرسة اختبار اصطناعية";
    private static event Action<int>? Changed;
    private static int Value { get; set; }

    [DllImport("synthetic-never-called508", EntryPoint = "synthetic508", CharSet = CharSet.Unicode)]
    private static extern int NeverCalled([MarshalAs(UnmanagedType.LPWStr)] string argument);

    [StructLayout(LayoutKind.Explicit, Size = 16, Pack = 1)]
    private struct NativeLayout508
    {
        [FieldOffset(0)] public int Count;
        [FieldOffset(4)] public long Offset;
    }

    [UnmanagedCallersOnly(CallConvs = [typeof(CallConvCdecl)])]
    private static int Callback508(int value) => value * 7;

    private static unsafe int InteropShape508()
    {
        delegate* unmanaged[Cdecl]<int, int> callback = &Callback508;
        var nested = new Dictionary<string, List<int[,]>> { ["shape"] = [new int[,] { { 3, 5 }, { 7, 11 } }] };
        var data = new NativeLayout508 { Count = 2, Offset = 17 };
        var array = nested["shape"][0];
        fixed (int* first = &array[0, 0]) return callback(*first) + data.Count + (int)data.Offset + array[1, 1];
    }

    private sealed class Container<T> where T : IComparable<T>
    {
        public T First { get; }
        public Container(T first) { First = first; }
        public int Compare(T other) => First.CompareTo(other);
    }

    private static IEnumerable<int> Sequence(int count)
    {
        for (var i = 0; i < count; i++) yield return i * i;
    }

    private static int Branch(int number)
    {
        try
        {
            if (number < 0) throw new ArgumentOutOfRangeException(nameof(number));
            return number switch { 0 => 17, 1 => 41, 2 => 53, _ => number * 3 };
        }
        catch (ArgumentOutOfRangeException) when (number == -1) { return 73; }
        finally { Value++; }
    }

    private static async Task<int> Calculate()
    {
        await Task.Yield();
        Changed += value => Value += value;
        Changed?.Invoke(9);
        return Sequence(8).Sum() + Branch(0) + Branch(1) + Branch(2) + Branch(3) + Branch(-1)
            + new Container<int>(4).Compare(8) + Initializer.Sum(x => (int)x) + Value + InteropShape508();
    }

    private static async Task<string> Read(string name)
    {
        try { using var reader = new StreamReader(await EmbeddedUiAssets.OpenAsync(name), Encoding.UTF8); return await reader.ReadToEndAsync(); }
        catch (FileNotFoundException) { return "missing"; }
    }

    public static async Task Main()
    {
        Console.WriteLine(JsonSerializer.Serialize(new { label = Label, calculation = await Calculate(), unchanged = await Read("unchanged.js"), index = await Read("index.html"), layout = await Read("layouts/primary.js") }));
    }
}

// The production source's WINDOWS branch is compiled verbatim. This namespace
// satisfies its unused cross-platform using without adding a MAUI dependency.
namespace Microsoft.Maui.Storage { internal sealed class UnusedFixtureNamespace508 {} }
