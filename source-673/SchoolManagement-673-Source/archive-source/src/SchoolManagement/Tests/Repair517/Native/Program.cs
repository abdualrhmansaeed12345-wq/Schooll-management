using System.Text;
using System.Text.Json;
using SchoolManagement.Mobile;
var checks = new List<string>();
void Check(string label, bool ok) { if (!ok) throw new Exception(label); checks.Add(label); }
byte[] Image(byte[] prefix, int size = 64) { var bytes = new byte[size]; prefix.CopyTo(bytes, 0); return bytes; }
var jpg = Image([255,216,255]);
var png = Image([137,80,78,71,13,10,26,10]);
var webp = Image(Encoding.ASCII.GetBytes("RIFFxxxxWEBP"));
foreach (var pair in new[] { (jpg,".jpg"), (png,".png"), (webp,".webp"), (Encoding.ASCII.GetBytes("%PDF-1.4\nSYNTHETIC\n%%EOF"),".pdf") })
    foreach (var name in new string?[] { null, "12345", "provider.bin", "photo.heic", "../../private/key.png", "وثيقة التحويل" })
    {
        var result = ProofAttachmentFormat517.FileName(name, pair.Item1);
        Check("content format + safe provider filename " + pair.Item2 + " " + name, result.EndsWith(pair.Item2) && !result.Contains('/') && !result.Contains('\\'));
    }
foreach (var bad in new[] { Array.Empty<byte>(), new byte[15], new byte[32], Encoding.ASCII.GetBytes("<script>not an image</script>") })
{
    bool refused = false; try { ProofAttachmentFormat517.FileName("forged.png", bad); } catch (InvalidDataException) { refused = true; }
    Check("fake file refused " + bad.Length, refused);
}
using (var source = new MemoryStream(Image([137,80,78,71,13,10,26,10],1_600_000)))
    Check("image source gets existing bounded compression budget", (await AttachmentReadPolicy326.ReadAsync(source,1_500_000,true)).Length == 1_600_000);
using (var source = new MemoryStream(Image(Encoding.ASCII.GetBytes("%PDF-"),1_600_000)))
{
    bool refused = false; try { await AttachmentReadPolicy326.ReadAsync(source,1_500_000,true); } catch (InvalidDataException) { refused = true; }
    Check("PDF cannot borrow image compression budget", refused);
}
using (var cancellation = new CancellationTokenSource())
{
    cancellation.Cancel(); bool refused = false;
    try { await AttachmentReadPolicy326.ReadAsync(new MemoryStream(jpg),1_500_000,true,cancellation.Token); } catch (OperationCanceledException) { refused = true; }
    Check("cancelled read remains cancelled", refused);
}
foreach(var secret in new[]{"SK-ABCDEFGHJKLMNPQRSTUVWXYZ","SK-ABCDEFGHJKLM-NPQRSTUVWXYZ"}) {
    Check("exact generated key " + secret.Length, SchoolManagement.SyncApi.Services.NativeSyncService.TestKey517(secret,secret));
    Check("normalized generated key " + secret.Length, SchoolManagement.SyncApi.Services.NativeSyncService.TestKey517(secret," " + secret.ToLowerInvariant().Replace('-', '\u2011') + " "));
    Check("different generated secret " + secret.Length, !SchoolManagement.SyncApi.Services.NativeSyncService.TestKey517(secret,secret+"2"));
}
foreach(var secret in new[]{"Custom-Key-WithCase517","SK-000000000000000000000000"})
    Check("custom key remains case sensitive " + secret.Length, SchoolManagement.SyncApi.Services.NativeSyncService.TestKey517(secret,secret) && !SchoolManagement.SyncApi.Services.NativeSyncService.TestKey517(secret,secret.ToLowerInvariant()));
var report = new { ok=true, checksPassed=checks.Count, checks, actualPhoneTested=false };
Console.WriteLine(JsonSerializer.Serialize(report)); if(args.Length>0) File.WriteAllText(args[0],JsonSerializer.Serialize(report,new JsonSerializerOptions { WriteIndented=true }));
