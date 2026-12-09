using System;
using System.IO;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;

namespace SchoolManagement.Mobile;

// Separate public metadata: the existing profile, school identity and outbox
// endpoint remain unchanged. Only a verified remote route can enable this mode.
internal static class HybridInternetPolicy461
{
    private static string PathFor(string directory,string school) => Path.Combine(directory,"Hybrid435","InternetOnly461",
        Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(school))).ToLowerInvariant()+".json");
    internal static bool Enabled(HybridProfile435 profile)
    {
        var path=PathFor(SchoolStorage.AppDataDirectory,profile.SchoolId);
        if(!File.Exists(path))return false;
        if(new FileInfo(path).Length>6000)throw new InvalidDataException("بيانات وضع الاتصال تتجاوز الحد الآمن.");
        if(HybridProfile435.Parse(File.ReadAllText(path,Encoding.UTF8))!=profile)
            throw new HybridConnectionProblem436("INTERNET_ROUTE_REQUIRED","تغيرت بيانات القناة البعيدة؛ افحص اتصال الإنترنت للمدرسة قبل متابعة المزامنة.");
        return true;
    }
    internal static void SaveVerified(HybridProfile435 profile,Func<bool> current)
    {
        profile.Validate();
        if(profile.CloudEndpoint.Length==0&&string.IsNullOrEmpty(profile.PrivateEndpoint))
            throw new HybridConnectionProblem436("INTERNET_ROUTE_REQUIRED","قناة الإنترنت لهذه المدرسة غير مجهزة؛ لم يتغير اتصالها الحالي أو بياناتها.");
        var path=PathFor(SchoolStorage.AppDataDirectory,profile.SchoolId);
        Directory.CreateDirectory(Path.GetDirectoryName(path)!);
        VerifiedDocumentWrite461.WriteAtomicAsync(path,JsonSerializer.SerializeToUtf8Bytes(profile),current).GetAwaiter().GetResult();
    }
}
