using SchoolManagement.Mobile;

foreach (var template in new[] { "<html><HEAD></head><body><script>let popup='<head>';</script></body></html>", "<html></html>", "" })
foreach (var json in new[] { "", "{\"name\":\"مدرسة </script>\"}" })
{
    var payload = UiStartupPayload401.Script(json);
    var expected = UiDocumentScripts356.InsertAtHead(template, "HOST" + payload + "SETTINGS");
    if (UiDocumentScripts356.InsertStartupAtHead(template, "HOST", payload, "SETTINGS") != expected)
        throw new Exception("Document order or content changed");
}

var school = new string('x', 8 * 1024 * 1024);
var flags = Enumerable.Range(0, 12).Select(i => "<script>flag=" + i + ";</script>").ToArray();
string Before()
{
    var scripts = "HOST" + school;
    foreach (var flag in flags) scripts += flag;
    return UiDocumentScripts356.InsertAtHead("<html><head></head></html>", scripts);
}
string After() => UiDocumentScripts356.InsertStartupAtHead("<html><head></head></html>", "HOST", school, string.Concat(flags));
static (string Result, long Bytes) Measure(Func<string> assemble)
{
    var before = GC.GetAllocatedBytesForCurrentThread();
    var result = assemble();
    return (result, GC.GetAllocatedBytesForCurrentThread() - before);
}
var prior = Measure(Before);
var current = Measure(After);
if (prior.Result != current.Result || current.Bytes >= prior.Bytes / 4) throw new Exception("Startup allocation regression");
Console.WriteLine($"Startup assembly allocated {prior.Bytes} bytes before and {current.Bytes} after (8 Mi characters)");
