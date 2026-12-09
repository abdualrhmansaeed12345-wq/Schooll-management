import java.io.*;
import java.security.*;
import java.util.*;
import java.util.jar.*;
class JarVerifier531 {
 public static void main(String[] args)throws Exception {
  int entries=0;String expected=args[1];byte[] buffer=new byte[65536];
  try(JarFile jar=new JarFile(args[0],true)){
   var all=jar.entries();while(all.hasMoreElements()){
    var entry=all.nextElement();if(entry.isDirectory()||entry.getName().startsWith("META-INF/"))continue;
    try(var input=jar.getInputStream(entry)){while(input.read(buffer)!=-1){}}
    var certificates=entry.getCertificates();if(certificates==null||certificates.length==0)throw new SecurityException("Unsigned payload entry: "+entry.getName());
    var actual=HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(certificates[0].getEncoded()));
    if(!actual.equals(expected))throw new SecurityException("Unexpected signer: "+entry.getName());entries++;
   }
  }
  if(entries==0)throw new SecurityException("Empty payload");
  System.out.println("{\"ok\":true,\"signedPayloadEntries\":"+entries+",\"allPayloadEntriesSignedByOriginalCertificate\":true}");
 }
}
