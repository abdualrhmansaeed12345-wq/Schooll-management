using System.Diagnostics;
using System.Security.Cryptography;
using System.Text.Json;
using System.Text.Json.Nodes;
using SchoolManagement.Mobile;

internal static class CanonicalLifetime725
{
    private const string Prefix="school-canonical725-";
    internal static long ReclaimedBytes { get; private set; }
    private static string Token()=>Convert.ToHexString(RandomNumberGenerator.GetBytes(32)).ToLowerInvariant();
    private static JsonObject Call(UiLazyBlobSession723 session,string generation,JsonObject request)
        =>JsonNode.Parse(session.Canonical725(generation,request.ToJsonString()))!.AsObject();
    private static (string Generation,string Token) Open(UiLazyBlobSession723 session,string path,SchoolSqliteWorkspaceStore.UiRead447 read)
    {
        var generation=Guid.NewGuid().ToString("N");session.Prepare(generation,path,read);
        var marker=JsonNode.Parse(read.JsonBytes)!["rows"]!.DeepClone();
        var opened=Call(session,generation,new JsonObject{["action"]="open",["descriptor"]=marker});
        return(generation,opened["token"]!.GetValue<string>());
    }
    private static int Read(UiLazyBlobSession723 session,(string Generation,string Token) view)
        =>Call(session,view.Generation,new JsonObject{["action"]="read",["token"]=view.Token,["after"]=0,["count"]=3})["rows"]!.AsArray().Count;
    internal static void Child(string path)
    {
        var session=new UiLazyBlobSession723();
        var read=SchoolSqliteWorkspaceStore.TryReadForUi447(path,8L*1024*1024,true,projectArrays725:true)!;
        var before=Directory.EnumerateDirectories(Path.GetTempPath(),Prefix+"*").ToHashSet(StringComparer.Ordinal);
        var view=Open(session,path,read);
        var directory=Directory.EnumerateDirectories(Path.GetTempPath(),Prefix+"*").Single(item=>!before.Contains(item));
        Console.WriteLine(JsonSerializer.Serialize(new{ready=true,directory,rows=Read(session,view)}));Console.Out.Flush();
        while(Console.ReadLine() is { } command)
        {
            if(command=="read"){Console.WriteLine(JsonSerializer.Serialize(new{rows=Read(session,view)}));Console.Out.Flush();}
            else if(command=="close"){session.Clear();Console.WriteLine("{\"closed\":true}");Console.Out.Flush();return;}
            else throw new InvalidDataException("Unknown synthetic child command.");
        }
        // Deliberately no Dispose/finally: the parent kills this process to
        // exercise recovery after the operating system releases its handles.
    }
    private static (Process Process,string Directory) Start(string path)
    {
        var executable=Environment.ProcessPath??throw new Exception("Cannot identify the test executable.");
        var info=new ProcessStartInfo(executable){UseShellExecute=false,RedirectStandardInput=true,RedirectStandardOutput=true,RedirectStandardError=true};
        if(Path.GetFileNameWithoutExtension(executable).Equals("dotnet",StringComparison.OrdinalIgnoreCase))
            info.ArgumentList.Add(typeof(CanonicalLifetime725).Assembly.Location);
        info.ArgumentList.Add("--lifetime-child");info.ArgumentList.Add(path);
        var process=Process.Start(info)??throw new Exception("Cannot start the synthetic lease child.");
        try
        {
            var response=Line(process);
            if(response["ready"]?.GetValue<bool>()!=true||response["rows"]?.GetValue<int>()!=3)throw new Exception("Child did not prepare its canonical rows.");
            var directory=response["directory"]!.GetValue<string>();
            if(Path.GetFullPath(Path.GetDirectoryName(directory)!)!=Path.GetFullPath(Path.GetTempPath()).TrimEnd(Path.DirectorySeparatorChar))
                throw new Exception("Child cache escaped the isolated temporary root.");
            return(process,directory);
        }
        catch
        {
            if(!process.HasExited)process.Kill(entireProcessTree:true);process.WaitForExit(10000);process.Dispose();throw;
        }
    }
    private static JsonObject Line(Process process)
    {
        var pending=process.StandardOutput.ReadLineAsync();
        if(!pending.Wait(TimeSpan.FromSeconds(30)))throw new Exception("Synthetic child did not respond within30 seconds.");
        var line=pending.GetAwaiter().GetResult();
        if(line is null)throw new Exception("Synthetic child exited: "+process.StandardError.ReadToEnd());
        return JsonNode.Parse(line)!.AsObject();
    }
    private static void Kill(Process process)
    {
        process.Kill(entireProcessTree:true);
        if(!process.WaitForExit(10000))throw new Exception("Synthetic child did not exit after its forced termination.");
    }
    private static void DirectoryLink(string path,string target)
    {
        try{Directory.CreateSymbolicLink(path,target);}
        catch(UnauthorizedAccessException)when(OperatingSystem.IsWindows())
        {
            // A junction exercises the same reparse-point guard on hosted
            // Windows accounts without symlink-creation privilege.
            var info=new ProcessStartInfo("cmd.exe"){UseShellExecute=false,RedirectStandardOutput=true,RedirectStandardError=true};
            info.ArgumentList.Add("/d");info.ArgumentList.Add("/c");info.ArgumentList.Add("mklink");info.ArgumentList.Add("/J");
            info.ArgumentList.Add(path);info.ArgumentList.Add(target);
            using var process=Process.Start(info)!;var output=process.StandardOutput.ReadToEnd();var error=process.StandardError.ReadToEnd();
            if(!process.WaitForExit(10000)||process.ExitCode!=0)throw new IOException("Could not create the synthetic reparse point: "+output+error);
        }
        if((File.GetAttributes(path)&FileAttributes.ReparsePoint)==0)throw new Exception("Synthetic link is not a reparse point.");
    }
    internal static IReadOnlyList<string> Run(string workspace,SchoolSqliteWorkspaceStore.UiRead447 read)
    {
        var checks=new List<string>();
        void Check(bool result,string message){if(!result)throw new Exception(message);checks.Add(message);}
        var root=Path.Combine(Path.GetTempPath(),"canonical-lifetime725-test-"+Guid.NewGuid().ToString("N"));Directory.CreateDirectory(root);
        var temporary=Path.Combine(root,"temp");Directory.CreateDirectory(temporary);
        var old=new[]{"TMPDIR","TEMP","TMP"}.ToDictionary(name=>name,Environment.GetEnvironmentVariable);
        foreach(var name in old.Keys)Environment.SetEnvironmentVariable(name,temporary);
        var session=new UiLazyBlobSession723();var checker=new UiLazyBlobSession723();var processes=new List<Process>();
        var links=new List<string>();
        void PrepareOnly()=>checker.Prepare(Guid.NewGuid().ToString("N"),workspace,read with{LazyArrays725=null});
        var original=Convert.ToHexString(SHA256.HashData(File.ReadAllBytes(workspace)));
        try
        {
            var child=Start(workspace);processes.Add(child.Process);
            var childPayload=Path.Combine(child.Directory,"rows.db3");var childBytes=new FileInfo(childPayload).Length;
            Check(childBytes>4096&&File.Exists(Path.Combine(child.Directory,"owner725.json"))&&File.Exists(Path.Combine(child.Directory,"live725.lease")),
                "canonical cache creates a durable ownership receipt and a live lease before its payload");
            var parentView=Open(session,workspace,read);
            var parentPath=Directory.EnumerateDirectories(temporary,Prefix+"*").Single(path=>path!=child.Directory);
            PrepareOnly();child.Process.StandardInput.WriteLine("read");child.Process.StandardInput.Flush();
            Check(Line(child.Process)["rows"]!.GetValue<int>()==3&&Directory.Exists(child.Directory),"a separate live process retains its exclusive cache lease across another Prepare");
            Check(Directory.Exists(parentPath)&&Read(session,parentView)==3,"a live session in the same process survives orphan sweeping");
            Kill(child.Process);
            Check(Directory.Exists(child.Directory)&&new FileInfo(childPayload).Length==childBytes,"forced process termination leaves a real spool for the recovery test");
            PrepareOnly();
            Check(!Directory.Exists(child.Directory),"Prepare with no canonical pages removes a verified orphan after a real process kill");
            ReclaimedBytes=childBytes;
            Check(Directory.Exists(parentPath)&&Read(session,parentView)==3,"reclaiming a killed process does not alter a concurrently live canonical view");
            var reopened=new UiLazyBlobSession723();var reopenedView=Open(reopened,workspace,read);
            Check(Read(reopened,reopenedView)==3,"a replacement session reopens the original records after orphan reclamation");reopened.Clear();

            var orphan=Start(workspace);processes.Add(orphan.Process);Kill(orphan.Process);
            var ownerPath=Path.Combine(orphan.Directory,"owner725.json");var ownerBytes=File.ReadAllBytes(ownerPath);
            var orphanPayload=Path.Combine(orphan.Directory,"rows.db3");var payloadHash=Convert.ToHexString(SHA256.HashData(File.ReadAllBytes(orphanPayload)));
            var unknown=Path.Combine(temporary,Prefix+Token());Directory.CreateDirectory(unknown);
            var unknownFile=Path.Combine(unknown,"rows.db3");File.WriteAllText(unknownFile,"unowned cache-shaped file");
            var unknownLease=Path.Combine(unknown,"live725.lease");File.WriteAllText(unknownLease,"unowned lease-shaped file");
            File.WriteAllText(Path.Combine(unknown,"owner725.json"),"{\"version\":1,\"owner\":\"another-application\"}");
            var unmarked=Path.Combine(temporary,Prefix+Token());Directory.CreateDirectory(unmarked);File.WriteAllText(Path.Combine(unmarked,"rows.db3"),"unmarked file");
            var external=Path.Combine(root,"external");Directory.CreateDirectory(external);var externalFile=Path.Combine(external,"keep.txt");File.WriteAllText(externalFile,"must survive every sweep");
            var topLink=Path.Combine(temporary,Prefix+Token());DirectoryLink(topLink,external);links.Add(topLink);
            var extra=Path.Combine(orphan.Directory,"unowned.txt");File.WriteAllText(extra,"keep this foreign file");PrepareOnly();
            Check(File.ReadAllText(extra)=="keep this foreign file"&&Convert.ToHexString(SHA256.HashData(File.ReadAllBytes(orphanPayload)))==payloadHash,
                "an unexpected file inside a genuine orphan prevents any payload deletion");
            Check(File.ReadAllText(unknownFile)=="unowned cache-shaped file"&&File.ReadAllText(unknownLease)=="unowned lease-shaped file"&&
                File.ReadAllText(Path.Combine(unmarked,"rows.db3"))=="unmarked file","cache-like paths without the exact ownership receipt remain unchanged");
            Check(Directory.Exists(topLink)&&(File.GetAttributes(topLink)&FileAttributes.ReparsePoint)!=0&&File.ReadAllText(externalFile)=="must survive every sweep",
                "a cache-shaped symlink or junction is retained without following its target");
            File.Delete(extra);var foreignDirectory=Path.Combine(orphan.Directory,"foreign");Directory.CreateDirectory(foreignDirectory);
            var foreignFile=Path.Combine(foreignDirectory,"keep.txt");File.WriteAllText(foreignFile,"nested foreign data");PrepareOnly();
            Check(File.ReadAllText(foreignFile)=="nested foreign data"&&File.Exists(orphanPayload),"an unexpected nested directory is neither traversed nor removed");
            File.Delete(foreignFile);Directory.Delete(foreignDirectory);
            var innerLink=Path.Combine(orphan.Directory,"rows.db3-shm");DirectoryLink(innerLink,external);links.Add(innerLink);PrepareOnly();
            Check((File.GetAttributes(innerLink)&FileAttributes.ReparsePoint)!=0&&File.Exists(orphanPayload)&&File.ReadAllText(externalFile)=="must survive every sweep",
                "a link bearing an allowed SQLite filename prevents cleanup and leaves its external target unchanged");
            Directory.Delete(innerLink,false);links.Remove(innerLink);
            File.WriteAllText(ownerPath,"{\"version\":1,\"owner\":\"\\uD800\",\"token\":\"invalid\",\"kind\":\"ephemeral-canonical-rows\"}");PrepareOnly();
            Check(File.Exists(orphanPayload),"malformed ownership metadata is preserved conservatively without interrupting Prepare");
            File.WriteAllBytes(ownerPath,ownerBytes);PrepareOnly();
            Check(!Directory.Exists(orphan.Directory),"only the verified orphan is reclaimed after unowned entries are removed");
            Check(Directory.Exists(parentPath)&&Read(session,parentView)==3,"all conservative cleanup probes leave the active parent view readable");
            var finalChild=Start(workspace);processes.Add(finalChild.Process);finalChild.Process.StandardInput.WriteLine("close");finalChild.Process.StandardInput.Flush();
            Check(Line(finalChild.Process)["closed"]!.GetValue<bool>()&&finalChild.Process.WaitForExit(10000)&&finalChild.Process.ExitCode==0&&!Directory.Exists(finalChild.Directory),
                "normal disposal removes the child's payload, receipt, lease and directory");
            session.Clear();checker.Clear();
            Check(!Directory.Exists(parentPath),"Clear still removes every owned file while releasing its live lease");
            Check(Convert.ToHexString(SHA256.HashData(File.ReadAllBytes(workspace)))==original,"cross-process kill/reopen and ownership cleanup never modify the school workspace");
            return checks;
        }
        finally
        {
            foreach(var process in processes){if(!process.HasExited){process.Kill(entireProcessTree:true);process.WaitForExit(10000);}process.Dispose();}
            session.Clear();checker.Clear();
            foreach(var link in links)if(Directory.Exists(link))Directory.Delete(link,false);
            foreach(var value in old)Environment.SetEnvironmentVariable(value.Key,value.Value);
            Directory.Delete(root,true);
        }
    }
}
