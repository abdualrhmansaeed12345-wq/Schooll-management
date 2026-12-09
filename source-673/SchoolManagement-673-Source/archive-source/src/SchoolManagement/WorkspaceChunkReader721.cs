using System;
using System.Diagnostics;
using System.IO;
using System.Security.Cryptography;
using System.Threading.Tasks;

namespace SchoolManagement.Mobile;

internal static class WorkspaceChunkReader721
{
    private const int BlockBytes=192*1024;
    internal static async Task<SnapshotFile720> ReadAsync(string directory,long maximum,
        Func<long,Task<string>> readPart,Func<bool> current)
    {
        var file=SnapshotFile720.OpenStaging721(directory);
        try
        {
            long offset=0;
            var idle=Stopwatch.StartNew();
            while(current())
            {
                var part=await readPart(offset);
                if(!current())break;
                if(part=="wait")
                {
                    if(idle.Elapsed>TimeSpan.FromMinutes(1))throw new TimeoutException("توقف تجهيز بيانات المدرسة على الجهاز.");
                    await Task.Delay(10);
                    continue;
                }
                if(part=="end:"+offset.ToString(System.Globalization.CultureInfo.InvariantCulture))
                    return SnapshotFile720.MapStaging721(file,maximum);
                if(part.Length<69 || part.Length>65+(BlockBytes+2)/3*4 || part[64]!=':')
                    throw new InvalidDataException("جزء نقل المدرسة غير صالح.");
                var bytes=Convert.FromBase64String(part.Substring(65));
                if(bytes.Length==0 || bytes.Length>BlockBytes || offset+bytes.Length>maximum)
                    throw new InvalidDataException("تجاوزت المدرسة سعة الحفظ المحلي الآمن.");
                if(!CryptographicOperations.FixedTimeEquals(Convert.FromHexString(part[..64]),SchoolSqliteWorkspaceStore.ComputeDigest720(bytes)))
                    throw new InvalidDataException("لم تطابق بصمة جزء المدرسة البيانات المنزلة.");
                await file.WriteAsync(bytes);
                offset+=bytes.Length;
                idle.Restart();
            }
            throw new OperationCanceledException("تغيّرت جلسة تنزيل المدرسة قبل اكتمال الحفظ.");
        }
        catch{file.Dispose();throw;}
    }
}
