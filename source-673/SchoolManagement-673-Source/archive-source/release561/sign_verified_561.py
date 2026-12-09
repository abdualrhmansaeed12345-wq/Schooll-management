#!/usr/bin/env python3
"""Sign ONLY the already-verified Android 561 binaries with an external private key.

Never puts keystore/password in the repository, artifact, manifest or logs.
Fails closed on wrong identity, changed unsigned inputs or wrong certificate.
"""
import argparse, base64, hashlib, json, os, pathlib, re, shutil, subprocess, tempfile, zipfile

APP_ID = "com.alhumairi.schoolmanagement"
VERSION = "13.10.369"
BUILD = 561
EXPECTED_CERT = "99e0116fbd587dff38008c65fa9a52c388319980169e3e107fecb2b8f47264dc"
APK_UNSIGNED = "SchoolManagement-13.10.369-561-UNSIGNED.apk"
AAB_UNSIGNED = "SchoolManagement-13.10.369-561-UNSIGNED.aab"
APK_SIGNED = "SchoolManagement-13.10.369-561-SIGNED.apk"
AAB_SIGNED = "SchoolManagement-13.10.369-561-PLAY-UPLOAD-SIGNED.aab"

def sha(path):
    with open(path, "rb") as src:
        return hashlib.file_digest(src, "sha256").hexdigest()

def command(args, *, env):
    result = subprocess.run(args, env=env, capture_output=True, text=True, timeout=300)
    if result.returncode:
        raise RuntimeError("Signing or verification failed (tool stderr deliberately omitted to protect private filenames)")
    return result.stdout

def inputs(archive, dest):
    with zipfile.ZipFile(archive) as z:
        if z.testzip() is not None:
            raise ValueError("Input archive CRC mismatch")
        report = json.loads(z.read("BUILD561-ANDROID.json"))
        if not (report.get("release") == BUILD
                and report.get("version") == VERSION and report.get("appId") == APP_ID
                and report.get("storeReady") is False and report.get("ownerUploadKeyUsed") is False):
            raise ValueError("Unsigned build identity mismatch")
        parts = {}
        for filename in (APK_UNSIGNED, AAB_UNSIGNED):
            candidates = [p for p in z.namelist() if p == filename]
            if len(candidates) != 1:
                raise ValueError("Exactly one unsigned " + filename + " required")
            rows = [p for p in report["packages"] if p["name"] == filename]
            if len(rows) != 1:
                raise ValueError("Missing original build proof")
            path = dest / filename
            with z.open(filename) as src, path.open("wb") as output:
                shutil.copyfileobj(src, output, 1024 * 1024)
            if path.stat().st_size != rows[0]["bytes"] or sha(path) != rows[0]["sha256"]:
                raise ValueError("Unsigned artifact differs from GitHub build proof")
            with zipfile.ZipFile(path) as inner:
                if inner.testzip() is not None:
                    raise ValueError("Android archive invalid")
            parts[filename] = path
        return parts

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("unsigned_artifact_zip", type=pathlib.Path)
    parser.add_argument("output_directory", type=pathlib.Path)
    parser.add_argument("--key-file", type=pathlib.Path,
                        help="Local PKCS12 file; never store this in the Git repository")
    args = parser.parse_args()
    password = os.getenv("SCHOOL_UPLOAD_KEYSTORE_PASSWORD", "")
    alias = os.getenv("SCHOOL_UPLOAD_KEY_ALIAS", "school-upload")
    encoded = os.getenv("SCHOOL_UPLOAD_KEYSTORE_B64", "")
    if len(password) < 12 or not re.fullmatch(r"[A-Za-z0-9_-]{2,80}", alias):
        raise RuntimeError("Missing/invalid keystore password or alias")
    if args.key_file is None and not encoded:
        raise RuntimeError("Provide --key-file locally or encrypted SCHOOL_UPLOAD_KEYSTORE_B64 secret")
    if args.key_file is not None and encoded:
        raise RuntimeError("Choose exactly one private keystore input")
    apksigner = pathlib.Path(os.getenv("ANDROID_HOME", "/opt/android-sdk")) / "build-tools/36.0.0/lib/apksigner.jar"
    if not apksigner.is_file():
        raise RuntimeError("Android SDK build-tools 36 apksigner is missing")
    dest = args.output_directory.resolve()
    dest.mkdir(parents=True, exist_ok=True)
    # All private key bytes live only in the ephemeral temp directory.
    with tempfile.TemporaryDirectory(prefix="school-signing-") as tmp:
        area = pathlib.Path(tmp)
        keystore = area / "upload.p12"
        if args.key_file is not None:
            shutil.copyfile(args.key_file, keystore)
        else:
            keystore.write_bytes(base64.b64decode(encoded, validate=True))
        os.chmod(keystore, 0o600)
        artifacts = inputs(args.unsigned_artifact_zip, area)
        env = os.environ.copy()
        env["SCHOOL_UPLOAD_KEYSTORE_PASSWORD"] = password
        apk = dest / APK_SIGNED
        aab = dest / AAB_SIGNED
        command(["java", "-jar", str(apksigner), "sign", "--ks", str(keystore),
                 "--ks-type", "PKCS12", "--ks-key-alias", alias,
                 "--ks-pass", "env:SCHOOL_UPLOAD_KEYSTORE_PASSWORD",
                 "--key-pass", "env:SCHOOL_UPLOAD_KEYSTORE_PASSWORD",
                 "--out", str(apk), str(artifacts[APK_UNSIGNED])], env=env)
        verify = command(["java", "-jar", str(apksigner), "verify", "--verbose",
                          "--print-certs", "--min-sdk-version", "24", str(apk)], env=env)
        if not ("Verified using v2 scheme (APK Signature Scheme v2): true" in verify
                and "Verified using v3 scheme (APK Signature Scheme v3): true" in verify):
            raise RuntimeError("Android v2/v3 signature verification not complete")
        certs = re.findall(r"Signer #1 certificate SHA-256 digest: ([0-9a-f]+)", verify)
        if certs != [EXPECTED_CERT]:
            raise RuntimeError("Wrong upload certificate; refusing to ship artifacts")
        command(["jarsigner", "-keystore", str(keystore), "-storetype", "PKCS12",
                 "-storepass:env", "SCHOOL_UPLOAD_KEYSTORE_PASSWORD",
                 "-keypass:env", "SCHOOL_UPLOAD_KEYSTORE_PASSWORD",
                 "-signedjar", str(aab), str(artifacts[AAB_UNSIGNED]), alias], env=env)
        if "jar verified" not in command(["jarsigner", "-verify", str(aab)], env=env):
            raise RuntimeError("AAB JAR verification not confirmed")
        for p in (apk, aab):
            with zipfile.ZipFile(p) as z:
                if z.testzip() is not None:
                    raise RuntimeError("Signed ZIP integrity invalid")
        proof = {
            "build": BUILD, "version": VERSION, "appId": APP_ID,
            "certificateSha256": EXPECTED_CERT, "apkV2": True, "apkV3": True,
            "aabSignatureVerified": True,
            "googlePlayAccepted": False, "physicalDeviceTested": False,
            "items": [{"filename": p.name, "bytes": p.stat().st_size, "sha256": sha(p)}
                      for p in (apk, aab)]
        }
        (dest / "SIGNATURE561-VERIFIED.json").write_text(
            json.dumps(proof, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
        print(json.dumps({"ok": True, "build": BUILD, "certificateSha256": EXPECTED_CERT,
                          "fileCount": len(proof["items"])}, ensure_ascii=False))
    # Never print keystore password, private key, or temporary file names.

if __name__ == "__main__":
    main()
