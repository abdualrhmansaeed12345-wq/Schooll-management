"""Relay only the exact signed 726 upgrade baseline into the new repository.

The proven 725 transport protocol is retained: the disposable runner owns an
ephemeral transport key, and the connector supplies a run-bound encrypted
download grant. No application signing key or decrypted URL is written here.
"""
from __future__ import annotations

import argparse
import base64
import hashlib
import json
import os
from pathlib import Path, PurePosixPath
import re
import stat
import subprocess
import time
import urllib.error
import urllib.parse
import urllib.request
import zipfile

from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import padding, rsa
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

REPOSITORY = "abdu2053lrahman-a11y/School-managment"
BRANCH = "transfer/730-owner-baseline"
SOURCE_REPOSITORY = "abdu2052lrahman-stack/School-managament"
SOURCE_RUN, SOURCE_ARTIFACT = 47591557702, 15963016393
SOURCE_ARCHIVE_SHA = "82ca665519716628d709670643fac4dcf5aa8e9e98ebcdca5a8e0ff28bee7f41"
SOURCE_ARCHIVE_BYTES = 102496900
APK_NAME = "SchoolManagement-13.10.534-726-SIGNED.apk"
APK_SHA = "6b73af4ed101d50c056383ae5e4afa63b3c194ce9742bf81ea09bc24d4af2e9b"
PACKAGE = "com.alhumairi.schoolmanagement"
CERT = "99e0116fbd587dff38008c65fa9a52c388319980169e3e107fecb2b8f47264dc"
ARTIFACT_NAME = "School-730-original-owner-726-baseline"


class TransferError(ValueError):
    """Only fixed, public diagnostic messages belong in this exception."""


def require(condition, message):
    if not condition:
        raise TransferError(message)


def digest(path):
    with Path(path).open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def context():
    require(os.environ.get("GITHUB_ACTIONS") == "true"
            and os.environ.get("RUNNER_ENVIRONMENT") == "github-hosted"
            and os.environ.get("RUNNER_OS") == "Linux",
            "The receiver requires a disposable GitHub-hosted Linux job.")
    require(os.environ.get("GITHUB_REPOSITORY") == REPOSITORY
            and os.environ.get("GITHUB_REF") == "refs/heads/" + BRANCH,
            "Unexpected receiver repository or branch.")
    run, attempt, commit = (os.environ.get(key, "")
                            for key in ("GITHUB_RUN_ID", "GITHUB_RUN_ATTEMPT", "GITHUB_SHA"))
    require(re.fullmatch(r"[1-9][0-9]*", run) and re.fullmatch(r"[1-9][0-9]*", attempt)
            and re.fullmatch(r"[a-f0-9]{40}", commit), "Missing exact receiver job identity.")
    area = Path(os.environ["RUNNER_TEMP"]) / "baseline730-transfer"
    return area, run, attempt, commit


def initialize():
    area, run, attempt, commit = context()
    area.mkdir(mode=0o700, exist_ok=False)
    private = area / "transport-private.pem"
    key = rsa.generate_private_key(public_exponent=65537, key_size=3072)
    with private.open("xb") as stream:
        os.chmod(private, 0o600)
        stream.write(key.private_bytes(serialization.Encoding.PEM,
            serialization.PrivateFormat.PKCS8, serialization.NoEncryption()))
    public = key.public_key().public_bytes(serialization.Encoding.PEM,
                                         serialization.PublicFormat.SubjectPublicKeyInfo)
    (area / "public").mkdir()
    receiver = {"format": 1, "repository": REPOSITORY, "runId": run,
        "runAttempt": attempt, "sourceCommit": commit,
        "publicKeyPem": public.decode(), "publicKeySha256": hashlib.sha256(public).hexdigest(),
        "requestPath": ".github/transfer730/request.json", "requestBranch": BRANCH,
        "sourceRepository": SOURCE_REPOSITORY, "sourceRun": SOURCE_RUN,
        "sourceArtifact": SOURCE_ARTIFACT, "sourceArchiveSha256": SOURCE_ARCHIVE_SHA,
        "sourceArchiveBytes": SOURCE_ARCHIVE_BYTES, "apkSha256": APK_SHA,
        "ownerCertificateSha256": CERT}
    (area / "public/receiver.json").write_text(json.dumps(receiver, indent=2) + "\n")
    print("Temporary baseline receiver is ready; only its public transport key is published.", flush=True)


def read_request(receiver):
    route = ("https://api.github.com/repos/" + REPOSITORY
             + "/contents/.github/transfer730/request.json?ref="
             + urllib.parse.quote(BRANCH, safe=""))
    for _ in range(90):
        request = urllib.request.Request(route, headers={
            "Authorization": "Bearer " + os.environ["GH_TOKEN"],
            "Accept": "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28"})
        try:
            with urllib.request.urlopen(request, timeout=30) as response:
                raw = response.read(256 * 1024 + 1)
            require(len(raw) <= 256 * 1024, "The encrypted request metadata is oversized.")
            item = json.loads(raw)
            envelope = json.loads(base64.b64decode(item["content"]))
            if (envelope.get("runId") == receiver["runId"]
                    and envelope.get("runAttempt") == receiver["runAttempt"]
                    and envelope.get("receiverKeySha256") == receiver["publicKeySha256"]):
                require(re.fullmatch(r"[a-f0-9]{40}", str(item.get("sha", ""))),
                        "The encrypted request lacks its committed Git identity.")
                return envelope, item["sha"]
        except urllib.error.HTTPError as error:
            require(error.code == 404, "The authorized encrypted request could not be read.")
        time.sleep(10)
    raise TransferError("No matching encrypted baseline request arrived before the deadline.")


def validated_url(url):
    require(isinstance(url, str) and len(url) <= 16384, "Invalid temporary artifact grant.")
    parsed = urllib.parse.urlsplit(url)
    require(parsed.scheme == "https" and parsed.hostname
            and parsed.hostname.endswith(".oaiusercontent.com")
            and parsed.username is None and parsed.password is None
            and parsed.port in (None, 443) and not parsed.fragment,
            "The temporary artifact grant is outside the approved transport host.")
    return url


def checked_payload(payload, receiver):
    require(isinstance(payload, dict) and payload.get("format") == 1,
            "Unknown encrypted baseline payload format.")
    for key, expected in {"repository": REPOSITORY, "runId": receiver["runId"],
            "runAttempt": receiver["runAttempt"],
            "receiverKeySha256": receiver["publicKeySha256"],
            "sourceRepository": SOURCE_REPOSITORY, "sourceRun": SOURCE_RUN}.items():
        require(payload.get(key) == expected, "The baseline request belongs to another transfer identity.")
    artifacts = payload.get("artifacts")
    require(isinstance(artifacts, list) and len(artifacts) == 1 and isinstance(artifacts[0], dict),
            "Only the single reviewed owner baseline artifact may be transferred.")
    item = artifacts[0]
    require(item.get("artifactId") == SOURCE_ARTIFACT
            and item.get("archiveSha256") == SOURCE_ARCHIVE_SHA
            and item.get("archiveBytes") == SOURCE_ARCHIVE_BYTES,
            "The original baseline artifact identity, size or hash differs.")
    return validated_url(item.get("url"))


def decrypt_request(envelope, receiver, private):
    require(isinstance(envelope, dict) and envelope.get("format") == 1,
            "Unknown encrypted envelope format.")
    for key, expected in {"repository": REPOSITORY, "runId": receiver["runId"],
            "runAttempt": receiver["runAttempt"],
            "receiverKeySha256": receiver["publicKeySha256"]}.items():
        require(envelope.get(key) == expected, "The encrypted envelope belongs to another receiver.")
    public = private.public_key().public_bytes(serialization.Encoding.PEM,
                                               serialization.PublicFormat.SubjectPublicKeyInfo)
    require(hashlib.sha256(public).hexdigest() == receiver["publicKeySha256"],
            "The temporary receiver key changed.")
    encrypted = base64.b64decode(envelope["encryptedKey"], validate=True)
    nonce = base64.b64decode(envelope["nonce"], validate=True)
    ciphertext = base64.b64decode(envelope["ciphertext"], validate=True)
    require(len(encrypted) == 384 and len(nonce) == 12 and 16 <= len(ciphertext) <= 65536,
            "Invalid encrypted baseline envelope lengths.")
    transport = private.decrypt(encrypted, padding.OAEP(mgf=padding.MGF1(hashes.SHA256()),
                                algorithm=hashes.SHA256(), label=None))
    require(len(transport) == 32, "Unexpected temporary transport key size.")
    associated = (REPOSITORY + ":" + receiver["runId"] + ":"
                  + receiver["runAttempt"] + ":" + receiver["publicKeySha256"]).encode()
    payload = json.loads(AESGCM(transport).decrypt(nonce, ciphertext, associated))
    return checked_payload(payload, receiver)


class ApprovedRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, request, response, code, message, headers, url):
        validated_url(url)
        return super().redirect_request(request, response, code, message, headers, url)


def download(url, target):
    validated_url(url)
    opener = urllib.request.build_opener(ApprovedRedirect())
    try:
        with opener.open(url, timeout=180) as source, target.open("xb") as output:
            validated_url(source.geturl())
            total = 0
            while block := source.read(1024 * 1024):
                total += len(block)
                require(total <= SOURCE_ARCHIVE_BYTES, "The original artifact exceeds its reviewed size.")
                output.write(block)
    except TransferError:
        raise
    except Exception:
        raise TransferError("Temporary artifact download failed; private details were not logged.") from None
    require(target.stat().st_size == SOURCE_ARCHIVE_BYTES and digest(target) == SOURCE_ARCHIVE_SHA,
            "The downloaded artifact differs from the exact original archive.")


def extract_baseline(archive_path, delivery):
    require(archive_path.stat().st_size == SOURCE_ARCHIVE_BYTES
            and digest(archive_path) == SOURCE_ARCHIVE_SHA,
            "The original archive changed before baseline extraction.")
    with zipfile.ZipFile(archive_path) as archive:
        rows = archive.infolist()
        require(1 <= len(rows) <= 32 and len({row.filename for row in rows}) == len(rows),
                "The original artifact has an ambiguous file inventory.")
        for row in rows:
            path = PurePosixPath(row.filename)
            require(not path.is_absolute() and ".." not in path.parts and "\\" not in row.filename
                    and not row.flag_bits & 1 and not stat.S_ISLNK(row.external_attr >> 16),
                    "Unsafe original baseline artifact entry.")
        matches = [row for row in rows if row.filename == APK_NAME]
        require(len(matches) == 1 and 0 < matches[0].file_size < 128 * 1024**2,
                "The exact original-owner APK is missing from its artifact.")
        target = delivery / APK_NAME
        with archive.open(matches[0]) as source, target.open("xb") as output:
            while block := source.read(1024 * 1024):
                output.write(block)
    require(digest(target) == APK_SHA, "The original-owner APK differs from its verified hash.")
    return target


def verify_signature(apk):
    tools = Path(os.environ["ANDROID_HOME"]) / "build-tools/36.0.0"
    result = subprocess.run(["java", "-jar", str(tools / "lib/apksigner.jar"),
        "verify", "--verbose", "--print-certs", str(apk)], capture_output=True, text=True, timeout=180)
    require(result.returncode == 0, "The transferred original APK signature is invalid.")
    for expected in ("certificate SHA-256 digest: " + CERT,
            "Verified using v2 scheme (APK Signature Scheme v2): true",
            "Verified using v3 scheme (APK Signature Scheme v3): true"):
        require(expected in result.stdout, "The original owner certificate or APK signature scheme differs.")
    manifest = subprocess.run([str(tools / "aapt"), "dump", "badging", str(apk)],
                              capture_output=True, text=True, timeout=180)
    require(manifest.returncode == 0 and ("package: name='" + PACKAGE
            + "' versionCode='726' versionName='13.10.534'") in manifest.stdout,
            "The original baseline package ID or native version differs.")


def receive():
    area, run, attempt, commit = context()
    private_path = area / "transport-private.pem"
    archive_path = area / "original-baseline-artifact.zip"
    try:
        receiver = json.loads((area / "public/receiver.json").read_text())
        require(receiver.get("runId") == run and receiver.get("runAttempt") == attempt
                and receiver.get("sourceCommit") == commit, "The public receiver identity changed.")
        envelope, envelope_blob = read_request(receiver)
        private = serialization.load_pem_private_key(private_path.read_bytes(), password=None)
        url = decrypt_request(envelope, receiver, private)
        download(url, archive_path)
        del url, private, envelope
        delivery = area / "delivery"
        delivery.mkdir(exist_ok=False)
        apk = extract_baseline(archive_path, delivery)
        verify_signature(apk)
        proof = {"format": 1, "repository": REPOSITORY, "transferRun": int(run),
            "transferAttempt": int(attempt), "transferCommit": commit,
            "encryptedRequestGitBlob": envelope_blob, "sourceRepository": SOURCE_REPOSITORY,
            "sourceRun": SOURCE_RUN, "sourceArtifact": SOURCE_ARTIFACT,
            "sourceArchiveSha256": SOURCE_ARCHIVE_SHA, "sourceArchiveBytes": SOURCE_ARCHIVE_BYTES,
            "apkName": APK_NAME, "apkSha256": APK_SHA, "apkBytes": apk.stat().st_size,
            "applicationId": PACKAGE, "versionCode": 726, "versionName": "13.10.534",
            "ownerCertificateSha256": CERT, "ownerSignatureVerified": True,
            "bytesChanged": False, "originalSigningKeyTransferred": False}
        (delivery / "BASELINE_TRANSFER730.json").write_text(json.dumps(proof, indent=2) + "\n")
        print(json.dumps(proof), flush=True)
    finally:
        private_path.unlink(missing_ok=True)
        archive_path.unlink(missing_ok=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("command", choices=("init", "receive", "cleanup"))
    args = parser.parse_args()
    try:
        if args.command == "init":
            initialize()
        elif args.command == "receive":
            receive()
        else:
            area, _, _, _ = context()
            for name in ("transport-private.pem", "original-baseline-artifact.zip"):
                (area / name).unlink(missing_ok=True)
    except TransferError as error:
        raise SystemExit(str(error)) from None
    except Exception as error:
        raise SystemExit("Baseline transfer failed: " + type(error).__name__
                         + "; private transport details were not logged.") from None


if __name__ == "__main__":
    main()
