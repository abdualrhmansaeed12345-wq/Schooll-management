using System.Security.Cryptography;
using System.Text;
using SchoolManagement.Mobile;

int passed = 0;
void Check(bool condition, string name) { if (!condition) throw new Exception(name); Console.WriteLine("PASS " + name); passed++; }
byte[] Read(NativeDocumentResource447 resource) { using var output = new MemoryStream(); resource.CopyTo(output); return output.ToArray(); }
string Hash(byte[] bytes) => Convert.ToHexString(SHA256.HashData(bytes));

var html = "<html dir='rtl'>مدرسة \u2028 😀 \\ <script>const x={a:1};</script>" + string.Concat(Enumerable.Repeat("<p>سجل مدرسة محفوظ دون تغيير 0123456789</p>", 100000)) + "</html>";
var expected = Encoding.UTF8.GetBytes(html);
var expectedHash = Hash(expected);
var resource = new NativeDocumentResource447(html);
Check(resource.OriginalBytes == expected.LongLength, "original UTF8 byte length is exact");
Check(Hash(Read(resource)) == expectedHash, "initial response bytes are exact");
var firstCompaction = resource.CompactAsync();
Check(ReferenceEquals(firstCompaction, resource.CompactAsync()), "concurrent compactions share one task");
var activeRead = Task.Run(() => Hash(Read(resource)));
await firstCompaction;
Check(await activeRead == expectedHash, "active response remains exact across compaction");
Check(resource.IsCompressed && resource.RetainedBytes < resource.OriginalBytes / 5, "completed document retains a bounded compressed buffer");
for (int i = 0; i < 4; i++) Check(Hash(Read(resource)) == expectedHash, "reload " + i + " reproduces original bytes");
Check(ReferenceEquals(firstCompaction, resource.CompactAsync()), "repeated completion does not recompress");
using (var destination = new MemoryStream()) { resource.CopyTo(destination); destination.WriteByte(42); Check(destination.CanWrite, "response destination remains open for WebView ownership"); }
var empty = new NativeDocumentResource447(""); await empty.CompactAsync();
Check(Read(empty).Length == 0 && empty.RetainedBytes == 0, "empty document remains exactly empty");
var replacement = new NativeDocumentResource447("<html>replacement</html>");
await replacement.CompactAsync();
Check(Encoding.UTF8.GetString(Read(replacement)) == "<html>replacement</html>" && Hash(Read(resource)) == expectedHash, "different document generations retain independent response bytes");
Check(expectedHash == Hash(expected), "the caller's original comparison bytes remain unchanged");
var noisyText = Convert.ToBase64String(RandomNumberGenerator.GetBytes(1024 * 1024));
var noisy = new NativeDocumentResource447(noisyText); await noisy.CompactAsync();
Check(noisy.RetainedBytes <= noisy.OriginalBytes && Encoding.UTF8.GetString(Read(noisy)) == noisyText, "incompressible buffers never increase retained bytes or change content");
Console.WriteLine($"Native document resource447: {passed} checks passed; original={resource.OriginalBytes}; retained={resource.RetainedBytes}.");
