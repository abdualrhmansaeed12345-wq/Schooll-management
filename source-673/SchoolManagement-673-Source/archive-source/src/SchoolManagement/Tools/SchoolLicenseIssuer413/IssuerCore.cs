using System.ComponentModel;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;

internal sealed record SchoolRequest(string SchoolId,string SchoolName,string DeviceCode,string RequestCode);
internal static class IssuerCore
{
 internal const string AppId="INTEGRATED-SCHOOL-MANAGEMENT",KeyId="SCH-OWNER-RSA-2026-10-413";
 internal static bool OwnerIoDisabledForQa497;
 internal static void RequireOwnerIo497(){if(OwnerIoDisabledForQa497)throw new InvalidOperationException("فحص الواجهة لا يفتح مفتاح المالك أو سجله.");}
 internal static string PrivateDirectory{get{RequireOwnerIo497();return Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"Alhumairi","SchoolActivationOwner413");}}
 internal static string PrivateFile=>Path.Combine(PrivateDirectory,"issuer413.key.dpapi");
 internal static string B64(byte[] b)=>Convert.ToBase64String(b).TrimEnd('=').Replace('+','-').Replace('/','_');
 internal static byte[] FromB64(string s){if(!Regex.IsMatch(s,"^[A-Za-z0-9_-]+$"))throw new InvalidDataException("ترميز الطلب غير صالح.");var t=s.Replace('-','+').Replace('_','/');return Convert.FromBase64String(t+new string('=',(4-t.Length%4)%4));}
 internal static SchoolRequest Parse(string code){
  if(code.Length>20000)throw new InvalidDataException("رمز الطلب أطول من الحد المسموح.");
  var m=Regex.Match(code,@"SREQ1\.([A-Za-z0-9_-]+)\.([a-fA-F0-9]{8})");if(!m.Success)throw new InvalidDataException("ألصق رمز طلب المدرسة الذي يبدأ SREQ1.");
  var head="SREQ1."+m.Groups[1].Value;uint hash=0x811c9dc5;foreach(var c in head)hash=unchecked((hash^c)*0x01000193);
  if(!hash.ToString("x8").Equals(m.Groups[2].Value,StringComparison.OrdinalIgnoreCase))throw new InvalidDataException("رمز الطلب تالف أو غير مكتمل.");
  using var doc=JsonDocument.Parse(FromB64(m.Groups[1].Value));var r=doc.RootElement;
  string Read(string name)=>r.TryGetProperty(name,out var v)&&v.ValueKind==JsonValueKind.String?v.GetString()??"":"";
  var school=Read("s").Trim().ToUpperInvariant();var name=Read("n").Trim();var device=Read("d").Trim();
  if(!r.TryGetProperty("v",out var version)||!version.TryGetInt32(out var v)||v!=1||!Regex.IsMatch(school,"^SCH-[A-Z2-9]{6,24}$")||name.Length>200||device.Length>256||name.Any(char.IsControl))throw new InvalidDataException("هوية طلب المدرسة غير صالحة.");
  return new SchoolRequest(school,name,device,m.Value);
 }
 internal static RSA OpenKey(){
  if(!File.Exists(PrivateFile))throw new InvalidOperationException("مفتاح المالك الخاص غير موجود لهذا المستخدم. لا تنشئ مفتاحاً بديلاً؛ استعد مفتاح المالك المحمي قبل إصدار الرموز.");
  var clear=Dpapi(File.ReadAllBytes(PrivateFile),false);var rsa=RSA.Create();try{rsa.ImportPkcs8PrivateKey(clear,out var read);if(read!=clear.Length||rsa.KeySize<3072)throw new InvalidDataException("مفتاح المالك غير صالح.");return rsa;}catch{rsa.Dispose();throw;}finally{CryptographicOperations.ZeroMemory(clear);}
 }
 internal static void ImportEncryptedKey(string encrypted,string password){
  RequireOwnerIo497();
  using var imported=SchoolActivation.Owner.OwnerPortable420.DecryptKey(encrypted,password);
  if(File.Exists(PrivateFile)){using var existing=OpenKey();SchoolActivation.Owner.OwnerPortable420.AssertKey(existing);return;}
  Directory.CreateDirectory(PrivateDirectory);var clear=imported.ExportPkcs8PrivateKey();byte[] protectedKey;
  try{protectedKey=Dpapi(clear,true);}finally{CryptographicOperations.ZeroMemory(clear);}
  var temp=PrivateFile+"."+Guid.NewGuid().ToString("N")+".tmp";
  try{using(var file=new FileStream(temp,FileMode.CreateNew,FileAccess.Write,FileShare.None)){file.Write(protectedKey);file.Flush(true);}File.Move(temp,PrivateFile,false);}finally{if(File.Exists(temp))File.Delete(temp);}
 }
 internal static object Public(RSA rsa){var p=rsa.ExportParameters(false);return new{keyId=KeyId,appId=AppId,spkiPem=rsa.ExportSubjectPublicKeyInfoPem(),jwk=new{kty="RSA",n=B64(p.Modulus!),e=B64(p.Exponent!),alg="RS256",ext=true,key_ops=new[]{"verify"}}};}
 internal static void Initialize(string publicOutput){
  RequireOwnerIo497();
  Directory.CreateDirectory(PrivateDirectory);
  if(!File.Exists(PrivateFile)){using var rsa=RSA.Create(3072);var clear=rsa.ExportPkcs8PrivateKey();byte[] encrypted;try{encrypted=Dpapi(clear,true);}finally{CryptographicOperations.ZeroMemory(clear);}var temp=PrivateFile+"."+Guid.NewGuid().ToString("N")+".tmp";try{using(var file=new FileStream(temp,FileMode.CreateNew,FileAccess.Write,FileShare.None)){file.Write(encrypted);file.Flush(true);}File.Move(temp,PrivateFile,false);}finally{if(File.Exists(temp))File.Delete(temp);}}
  using var current=OpenKey();var json=JsonSerializer.Serialize(Public(current),new JsonSerializerOptions{WriteIndented=true});
  if(File.Exists(publicOutput)&&File.ReadAllText(publicOutput)!=json)throw new InvalidOperationException("يوجد مفتاح عام مختلف. لم يُستبدل.");
  if(!File.Exists(publicOutput))File.WriteAllText(publicOutput,json,new UTF8Encoding(false));
 }
 internal static string Issue(SchoolRequest request,DateTimeOffset? expiresAt,bool record=true){
  RequireOwnerIo497();
  using var key=OpenKey();var grant=SchoolActivation.Owner.OwnerPortable420.Issue(key,new(request.SchoolId,request.SchoolName,request.DeviceCode,request.RequestCode),expiresAt);
  if(record)new SchoolActivation.Owner.OwnerRegistry420(PrivateDirectory).Add(grant);
  return grant.Code;
 }
 [StructLayout(LayoutKind.Sequential)]private struct Blob{public int Length;public IntPtr Data;}
 [DllImport("crypt32.dll",SetLastError=true,CharSet=CharSet.Unicode)][return:MarshalAs(UnmanagedType.Bool)]private static extern bool CryptProtectData(ref Blob input,string description,IntPtr entropy,IntPtr reserved,IntPtr prompt,uint flags,out Blob output);
 [DllImport("crypt32.dll",SetLastError=true)][return:MarshalAs(UnmanagedType.Bool)]private static extern bool CryptUnprotectData(ref Blob input,IntPtr description,IntPtr entropy,IntPtr reserved,IntPtr prompt,uint flags,out Blob output);
 [DllImport("kernel32.dll")]private static extern IntPtr LocalFree(IntPtr memory);
 private static byte[] Dpapi(byte[] value,bool protect){
  if(value.Length is <1 or >65536)throw new InvalidDataException("حجم مفتاح المالك غير صالح.");
  var input=new Blob{Length=value.Length,Data=Marshal.AllocHGlobal(value.Length)};Blob output=default;
  try{Marshal.Copy(value,0,input.Data,value.Length);bool ok=protect?CryptProtectData(ref input,"Alhumairi School Owner 413",IntPtr.Zero,IntPtr.Zero,IntPtr.Zero,1,out output):CryptUnprotectData(ref input,IntPtr.Zero,IntPtr.Zero,IntPtr.Zero,IntPtr.Zero,1,out output);if(!ok)throw new Win32Exception(Marshal.GetLastWin32Error());if(output.Length is <1 or >65536)throw new InvalidDataException("تعذر قراءة مفتاح المالك المحمي.");var result=new byte[output.Length];Marshal.Copy(output.Data,result,0,result.Length);return result;}
  finally{Marshal.Copy(new byte[value.Length],0,input.Data,value.Length);Marshal.FreeHGlobal(input.Data);if(output.Data!=IntPtr.Zero){if(output.Length>0&&output.Length<=65536)Marshal.Copy(new byte[output.Length],0,output.Data,output.Length);LocalFree(output.Data);}}
 }
}
