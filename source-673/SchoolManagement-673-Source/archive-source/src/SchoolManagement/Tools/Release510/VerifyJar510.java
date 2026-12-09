import java.io.InputStream;
import java.nio.file.Path;
import java.security.CodeSigner;
import java.security.MessageDigest;
import java.security.cert.Certificate;
import java.util.HexFormat;
import java.util.jar.JarEntry;
import java.util.jar.JarFile;

// Reading every payload to EOF invokes Java's JAR signature verification.
// Self-signed Android upload certificates are pinned by their exact SHA-256.
class VerifyJar510 {
    public static void main(String[] args) throws Exception {
        if (args.length != 2 || !args[1].matches("[a-f0-9]{64}"))
            throw new IllegalArgumentException("VerifyJar510 bundle.aab exact-certificate-sha256");
        int verified = 0;
        var digest = MessageDigest.getInstance("SHA-256");
        try (var jar = new JarFile(Path.of(args[0]).toFile(), true)) {
            var entries = jar.entries();
            byte[] buffer = new byte[1024 * 1024];
            while (entries.hasMoreElements()) {
                JarEntry entry = entries.nextElement();
                if (entry.isDirectory()) continue;
                try (InputStream stream = jar.getInputStream(entry)) {
                    while (stream.read(buffer) != -1) { }
                }
                String upper = entry.getName().toUpperCase(java.util.Locale.ROOT);
                if (upper.equals("META-INF/MANIFEST.MF") || upper.matches("META-INF/[^/]+\\.(SF|RSA|DSA|EC)")) continue;
                CodeSigner[] signers = entry.getCodeSigners();
                if (signers == null || signers.length != 1)
                    throw new SecurityException("Unsigned or unexpected signer count: " + entry.getName());
                Certificate cert = signers[0].getSignerCertPath().getCertificates().get(0);
                if (!HexFormat.of().formatHex(digest.digest(cert.getEncoded())).equals(args[1]))
                    throw new SecurityException("Unexpected certificate: " + entry.getName());
                verified++;
            }
        }
        if (verified == 0) throw new SecurityException("No signed payload entries");
        System.out.println("{\"ok\":true,\"signedPayloadEntries\":" + verified
            + ",\"certificateSha256\":\"" + args[1] + "\"}");
    }
}
