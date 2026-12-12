#!/usr/bin/env python3
"""Sign verified build digests locally; emit only public signatures for CI.

The private ZIP and password file must remain outside the repository. The
resulting release-request.json contains no private key or password.
"""
from __future__ import annotations

import argparse
import base64
import hashlib
import json
import os
from pathlib import Path
import re
import runpy
from zipfile import ZipFile

from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.asymmetric import padding, rsa, utils
from cryptography.hazmat.primitives.serialization.pkcs12 import load_key_and_certificates

EXPECTED_CERTIFICATE = "99e0116fbd587dff38008c65fa9a52c388319980169e3e107fecb2b8f47264dc"


def digest(path: Path) -> str:
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--inputs", required=True, type=Path)
    parser.add_argument("--private-zip", required=True, type=Path)
    parser.add_argument("--password-file", required=True, type=Path)
    parser.add_argument("--detached-script", required=True, type=Path)
    parser.add_argument("--expected-commit", required=True)
    parser.add_argument("--inputs-config", required=True, type=Path)
    parser.add_argument("--output", required=True, type=Path)
    args = parser.parse_args()
    inputs = args.inputs.resolve(strict=True)
    script = args.detached_script.resolve(strict=True)
    output = args.output.resolve()
    report_path = inputs / "ANDROID_SIGNING_INPUT_REPORT.json"
    config = json.loads(args.inputs_config.read_text())
    code = int(config["versionCode"])
    version = config["versionName"]
    if code < 723 or config["applicationId"] != "com.alhumairi.schoolmanagement" or config["ownerCertificateSha256"] != EXPECTED_CERTIFICATE:
        raise SystemExit("Unexpected reviewed application identity.")
    report = json.loads(report_path.read_text())
    if not (
        report["versionCode"] == code
        and report["versionName"] == version
        and report["repository"] == config["repository"]
        and report["buildCommit"] == args.expected_commit
        and report["applicationTree"] == config["applicationTree"]
        and report["ownerPrivateKeyUsed"] is False
        and report["deliverySigned"] is False
        and report["expectedOwnerCertificateSha256"] == EXPECTED_CERTIFICATE
        and re.fullmatch(r"[a-f0-9]{40}", report["buildCommit"])
        and re.fullmatch(r"[a-f0-9]{40}", report["applicationTree"])
        and isinstance(report["buildRun"], int)
        and report["buildRun"] > 0
        and (
            report["buildRef"] == "refs/heads/feature/726-fees-grades-large-workspace" if code == 726
            else report["buildRef"] == "refs/heads/fix/769-android-cache" if code == 769
            else report["buildRef"] == "refs/heads/fix/768-local-startup" if code == 768
            else report["buildRef"] == "refs/heads/fix/767-portable-recovery" if code == 767
            else report["buildRef"] == "refs/heads/fix/766-setup-login" if code == 766
            else report["buildRef"] == "refs/heads/fix/765-local-confirmation" if code == 765
            else report["buildRef"] == "refs/heads/fix/764-regression-review" if code == 764
            else report["buildRef"] == "refs/heads/fix/763-closed-year-policy" if code == 763
            else report["buildRef"] == "refs/heads/fix/762-school-reports" if code == 762
            else report["buildRef"] == "refs/heads/fix/761-network-status" if code == 761
            else report["buildRef"] == "refs/heads/fix/760-responsive-sync" if code == 760
            else report["buildRef"] == "refs/heads/fix/759-sync-queue-navigation" if code == 759
            else report["buildRef"] == "refs/heads/fix/758-responsive-workspaces" if code == 758
            else report["buildRef"] == "refs/heads/fix/757-year-local-save" if code == 757
            else report["buildRef"] == "refs/heads/fix/756-sync-navigation" if code == 756
            else report["buildRef"] == "refs/heads/fix/755-local-workflows" if code == 755
            else report["buildRef"] == "refs/heads/build/754-navigation" if code == 754
            else report["buildRef"] == "refs/heads/build/753-returning-local-login" if code == 753
            else report["buildRef"] == "refs/heads/build/752-login-local-read" if code == 752
            else report["buildRef"] == "refs/heads/build/751-android-save" if code == 751
            else report["buildRef"] == "refs/heads/build/749-restored-login" if code == 749
            else re.fullmatch(r"refs/heads/build/725-android-[A-Za-z0-9._/-]+", report["buildRef"])
        )
    ):
        raise SystemExit("Unexpected build identity or signing format; refused.")
    for name, expected in report["files"].items():
        if Path(name).name != name or not re.fullmatch(r"[a-f0-9]{64}", expected):
            raise SystemExit("Invalid signing input file reference.")
        if digest(inputs / name) != expected:
            raise SystemExit("A signing input differs from its build report: " + name)
    if (inputs / "SOURCE_COMMIT.txt").read_text().strip() != report["buildCommit"]:
        raise SystemExit("Source commit does not match the report.")
    if (inputs / "app-tree.txt").read_text().strip() != report["applicationTree"]:
        raise SystemExit("Application tree does not match the report.")
    os.environ["SCHOOL_ANDROID_VERSION_CODE"] = str(code)
    os.environ["SCHOOL_ANDROID_DISPLAY_VERSION"] = version
    original_directory = Path.cwd()
    try:
        os.chdir(inputs)
        core = runpy.run_path(str(script), run_name="school725_signing_core")
        recalculated = core["request"]()
    finally:
        os.chdir(original_directory)
    request = json.loads((inputs / f"request{code}.json").read_text())
    if request != recalculated or request != report["request"]:
        raise SystemExit("The digests do not match the actual Android packages.")
    expected_sets = [
        {"apk-7109871a-0103", "apk-f05368c0-0103", "aab"},
        {"apk-7109871a-0104", "apk-f05368c0-0104", "aab"},
    ]
    if set(request) not in expected_sets:
        raise SystemExit("Unexpected detached signature algorithm.")
    password = args.password_file.read_text(encoding="utf-8-sig").strip().splitlines()[-1].strip().encode()
    with ZipFile(args.private_zip) as archive:
        key, certificate, _ = load_key_and_certificates(archive.read("school-upload-448.p12"), password)
    del password
    if not isinstance(key, rsa.RSAPrivateKey) or key.key_size != 4096:
        raise SystemExit("The existing owner key is not the expected RSA key.")
    if certificate.fingerprint(hashes.SHA256()).hex() != EXPECTED_CERTIFICATE:
        raise SystemExit("The signing identity differs from the original application.")
    signatures = {}
    for name, item in request.items():
        algorithm = {"sha256": hashes.SHA256(), "sha512": hashes.SHA512()}[item["hash"]]
        if item["style"] != "pkcs1":
            raise SystemExit("Unexpected signature style.")
        hashed = bytes.fromhex(item["digest"])
        if len(hashed) != algorithm.digest_size:
            raise SystemExit("Invalid signature digest length.")
        signature = key.sign(hashed, padding.PKCS1v15(), utils.Prehashed(algorithm))
        certificate.public_key().verify(signature, hashed, padding.PKCS1v15(), utils.Prehashed(algorithm))
        signatures[name] = base64.b64encode(signature).decode("ascii")
    manifest = {
        "schemaVersion": 1,
        "repository": config["repository"],
        "buildRef": report["buildRef"],
        "versionCode": code,
        "versionName": version,
        "buildRun": report["buildRun"],
        "candidateOnly": True,
        "largeRecordSchoolVerified": False,
        "sourceCommit": report["buildCommit"],
        "applicationTree": report["applicationTree"],
        "ownerCertificateSha256": EXPECTED_CERTIFICATE,
        "signingReportSha256": digest(report_path),
        "requestSha256": digest(inputs / f"request{code}.json"),
        "files": report["files"],
        "signatures": signatures,
    }
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(json.dumps(manifest, indent=2, sort_keys=True) + "\n")
    print("Original owner identity verified; public signatures and exact build references written.")


if __name__ == "__main__":
    main()
