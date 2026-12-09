using System;
using System.Collections.Generic;
using System.IO;
using System.Text.Json;
namespace SchoolManagement.Mobile;
public sealed partial class MainPage
{
    // Isolated build diagnostics only: phases and durations, never credentials or record bodies.
    
    private void TraceNativeSync(string id, string phase, int size = 0)
    {

        try
        {
            var path=Path.Combine(SchoolStorage.AppDataDirectory,"native-sync-phases.jsonl");
            if(File.Exists(path)&&new FileInfo(path).Length>262144)File.Move(path,path+".previous",true);
            File.AppendAllText(path,
                JsonSerializer.Serialize(new { id, phase, size, at = DateTimeOffset.UtcNow }) + Environment.NewLine);
        }
        catch { }

    }
}
