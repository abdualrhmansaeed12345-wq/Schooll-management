import java.util.jar.*;
import java.util.zip.*;
import java.security.*;
import java.util.*;
import java.io.*;
public class ManifestBuilder {
 public static void main(String[] a) throws Exception {
  Manifest m=new Manifest();
  m.getMainAttributes().putValue("Manifest-Version","1.0");
  m.getMainAttributes().putValue("Created-By","21.0.12.1 (Debian)");
  try(ZipFile z=new ZipFile(a[0])) {
   var en=z.entries(); while(en.hasMoreElements()) {
    ZipEntry e=en.nextElement(); if(e.isDirectory()) continue;
    var d=MessageDigest.getInstance("SHA-256"); try(InputStream is=z.getInputStream(e)){byte[] b=new byte[65536]; int n;while((n=is.read(b))!=-1)d.update(b,0,n);}
    Attributes at=new Attributes(); at.putValue("SHA-256-Digest",Base64.getEncoder().encodeToString(d.digest()));
    m.getEntries().put(e.getName(),at);
   }
  }
  try(OutputStream o=new FileOutputStream(a[1])) {m.write(o);}
 }
}