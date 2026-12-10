"""Assemble no keys here; verify original-owner packages on a disposable emulator.

Adapted from the successful 726 owner-upgrade check. This gate proves package
identity, preservation during installation, and visible fresh/cold entry only.
It does not authenticate a school or certify its data volume or tab navigation.
"""
from __future__ import annotations

import argparse
import base64
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import time
from xml.etree import ElementTree

ROOT = Path(__file__).resolve().parents[2]
REPOSITORY = "abdualr/Schoolmanagement"
PACKAGE = "com.alhumairi.schoolmanagement"
CERT = "99e0116fbd587dff38008c65fa9a52c388319980169e3e107fecb2b8f47264dc"
VERSION, DISPLAY = 732, "13.10.540"
BASELINE_RUN, BASELINE_ARTIFACT = 47591557702, 15963016393
BASELINE_REPOSITORY = "abdu2052lrahman-stack/School-managament"
BASELINE_ARCHIVE_SHA = "82ca665519716628d709670643fac4dcf5aa8e9e98ebcdca5a8e0ff28bee7f41"
BASELINE_ARCHIVE_BYTES = 102496900
BASELINE_TRANSFER_BRANCH = "transfer/732-prerequisites"
BASELINE_TRANSFER_WORKFLOW = ".github/workflows/prerequisites732-transfer.yml"
BASELINE_TRANSFER_NAME = "School-732-original-owner-726-baseline"
BASELINE_SHA = "6b73af4ed101d50c056383ae5e4afa63b3c194ce9742bf81ea09bc24d4af2e9b"
BASELINE_NAME = "SchoolManagement-13.10.534-726-SIGNED.apk"
APK_NAME = f"SchoolManagement-{DISPLAY}-{VERSION}-SIGNED.apk"
AAB_NAME = f"SchoolManagement-{DISPLAY}-{VERSION}-PLAY-SIGNED.aab"


def require(condition, message):
    if not condition:
        raise ValueError(message)


def file_sha(path):
    with Path(path).open("rb") as contents:
        return hashlib.file_digest(contents, "sha256").hexdigest()


def checked_request(config, request):
    require(config.get("repository") == REPOSITORY, "Unexpected repository")
    require(config.get("applicationId") == PACKAGE and config.get("ownerCertificateSha256") == CERT, "Original owner identity differs")
    require(config.get("versionCode") == VERSION and config.get("versionName") == DISPLAY, "Expected the reviewed native 732 release")
    for key in ("repository", "applicationTree", "versionCode", "versionName", "ownerCertificateSha256"):
        require(request.get(key) == config[key], "Public request differs from reviewed inputs: " + key)
    require(request.get("schemaVersion") == 1, "Unknown public signing request format")
    for key in ("sourceCommit", "applicationTree"):
        require(re.fullmatch(r"[a-f0-9]{40}", str(request.get(key, ""))), "Invalid exact source reference: " + key)
    require(re.fullmatch(r"refs/heads/build/725-android-732-[A-Za-z0-9._/-]+", str(request.get("buildRef", ""))), "Unexpected 732 build ref")
    require(type(request.get("buildRun")) is int and request["buildRun"] > 0, "Invalid source build run")
    for key in ("requestSha256", "signingReportSha256"):
        require(re.fullmatch(r"[a-f0-9]{64}", str(request.get(key, ""))), "Invalid report binding: " + key)
    files = request.get("files")
    required = {"BUILD_INPUTS.json", "SOURCE_COMMIT.txt", "app-tree.txt", "manifest.txt", "SHA256SUMS.txt", "apksigner.jar", "bundletool.jar", "request732.json", "placeholder-732.apk.tmp", "placeholder-732.aab.tmp"}
    require(isinstance(files, dict) and required <= set(files), "Incomplete compiled signing inputs")
    for name, digest in files.items():
        require(Path(name).name == name and re.fullmatch(r"[a-f0-9]{64}", str(digest)), "Invalid compiled input reference")
    signatures = request.get("signatures")
    allowed = [{"apk-7109871a-0103", "apk-f05368c0-0103", "aab"}, {"apk-7109871a-0104", "apk-f05368c0-0104", "aab"}]
    require(isinstance(signatures, dict) and set(signatures) in allowed, "Incomplete original-owner public signatures")
    for signature in signatures.values():
        require(len(base64.b64decode(signature, validate=True)) == 512, "Unexpected RSA signature size")
    return request


def read_request():
    config = json.loads((ROOT / ".github/school725/inputs.json").read_text())
    request = json.loads((ROOT / ".github/school732/owner-public-732.json").read_text())
    return checked_request(config, request)


def checked_baseline_pin(value):
    """The committed pin is the public transfer receipt plus its new artifact ID."""
    require(isinstance(value, dict), "Missing original-owner baseline transfer pin")
    expected = {"format": 1, "repository": REPOSITORY,
        "sourceRepository": BASELINE_REPOSITORY, "sourceRun": BASELINE_RUN,
        "sourceArtifact": BASELINE_ARTIFACT, "sourceArchiveSha256": BASELINE_ARCHIVE_SHA,
        "sourceArchiveBytes": BASELINE_ARCHIVE_BYTES, "apkName": BASELINE_NAME,
        "apkSha256": BASELINE_SHA, "applicationId": PACKAGE,
        "versionCode": 726, "versionName": "13.10.534", "ownerCertificateSha256": CERT,
        "ownerSignatureVerified": True, "bytesChanged": False,
        "originalSigningKeyTransferred": False, "artifactName": BASELINE_TRANSFER_NAME}
    for key, required in expected.items():
        require(type(value.get(key)) is type(required) and value[key] == required,
                "Original-owner baseline transfer identity differs: " + key)
    for key in ("transferRun", "transferAttempt", "artifactId", "apkBytes"):
        require(type(value.get(key)) is int and value[key] > 0, "Invalid transferred baseline identifier: " + key)
    for key in ("transferCommit", "encryptedRequestGitBlob"):
        require(re.fullmatch(r"[a-f0-9]{40}", str(value.get(key, ""))), "Invalid baseline transfer source: " + key)
    require(re.fullmatch(r"[a-f0-9]{64}", str(value.get("artifactSha256", ""))),
            "Invalid transferred artifact digest")
    require(set(value) == set(expected) | {"transferRun", "transferAttempt", "artifactId",
            "apkBytes", "transferCommit", "encryptedRequestGitBlob", "artifactSha256"},
            "Unexpected fields in the public baseline transfer pin")
    return value


def read_baseline_pin():
    return checked_baseline_pin(json.loads((ROOT / ".github/school732/baseline-transfer.json").read_text()))


def checked_baseline_run(pin, run, artifacts):
    require(run.get("id") == pin["transferRun"] and run.get("head_sha") == pin["transferCommit"]
            and run.get("run_attempt") == pin["transferAttempt"], "Baseline transfer run identity differs")
    require(run.get("head_branch") == BASELINE_TRANSFER_BRANCH
            and run.get("path", "").split("@")[0] == BASELINE_TRANSFER_WORKFLOW
            and run.get("event") in ("push", "workflow_dispatch"), "Unexpected baseline transfer workflow")
    require(run.get("status") == "completed" and run.get("conclusion") == "success",
            "The exact baseline transfer must complete successfully")
    rows = artifacts.get("artifacts", [])
    require(artifacts.get("total_count") == len(rows), "Baseline artifact metadata is incomplete")
    matching = [row for row in rows if row.get("name") == BASELINE_TRANSFER_NAME]
    require(len(matching) == 1 and matching[0].get("id") == pin["artifactId"]
            and matching[0].get("expired") is False
            and matching[0].get("digest") == "sha256:" + pin["artifactSha256"],
            "The transferred baseline artifact differs, is ambiguous or has expired")
    return pin


def checked_transfer_receipt(pin, receipt):
    expected = {key: value for key, value in pin.items()
                if key not in ("artifactId", "artifactName", "artifactSha256")}
    require(receipt == expected, "Downloaded baseline transfer receipt differs from the committed pin")


def checked_source_run(request, run, jobs):
    """Compiled inputs alone do not prove the independent runtime/browser gates."""
    require(run.get('id') == request['buildRun'] and run.get('head_sha') == request['sourceCommit'],
            'Source workflow does not match the exact signed build')
    require('refs/heads/' + run.get('head_branch', '') == request['buildRef']
            and run.get('path', '').split('@')[0] == '.github/workflows/school725-android.yml'
            and run.get('event') in ('push', 'workflow_dispatch'), 'Unexpected source build workflow')
    require(run.get('status') == 'completed' and run.get('conclusion') == 'success',
            'Browser, native runtime and production APK source gates must finish successfully')
    rows = jobs.get('jobs', [])
    require(jobs.get('total_count') == len(rows) and len(rows) >= 7,
            'The complete native, browser, Android and production navigation job list is required')
    require(all(row.get('status') == 'completed' and row.get('conclusion') == 'success' for row in rows),
            'A source gate failed, was skipped or has not finished')
    return [{'id': row['id'], 'name': row['name'], 'conclusion': row['conclusion']} for row in rows]


def prepare(output):
    request = read_request()
    base = 'repos/' + request['repository'] + '/actions/runs/' + str(request['buildRun'])
    run = json.loads(subprocess.check_output(['gh', 'api', base], text=True, timeout=60))
    jobs = json.loads(subprocess.check_output(['gh', 'api', base + '/jobs?per_page=100&filter=latest'], text=True, timeout=60))
    verified = checked_source_run(request, run, jobs)
    baseline = read_baseline_pin()
    transfer_base = 'repos/' + REPOSITORY + '/actions/runs/' + str(baseline['transferRun'])
    transfer = json.loads(subprocess.check_output(['gh', 'api', transfer_base], text=True, timeout=60))
    artifacts = json.loads(subprocess.check_output(['gh', 'api', transfer_base + '/artifacts?per_page=100'], text=True, timeout=60))
    checked_baseline_run(baseline, transfer, artifacts)
    proof = Path(os.environ['RUNNER_TEMP']) / 'owner732-proof'
    proof.mkdir(exist_ok=True)
    (proof / 'SOURCE_GATES732.json').write_text(json.dumps({'buildRun': request['buildRun'],
        'sourceCommit': request['sourceCommit'], 'allSourceGatesPassed': True, 'jobs': verified}, indent=2) + '\n')
    (proof / 'BASELINE_TRANSFER_PIN732.json').write_text(json.dumps(baseline, indent=2) + '\n')
    values = {"build_run": str(request["buildRun"]), "artifact_name": f"School-732-detached-signing-inputs-{request['buildRun']}",
              "baseline_run": str(baseline["transferRun"]), "baseline_artifact_name": baseline["artifactName"]}
    with output.open("a") as stream:
        for key, value in values.items():
            stream.write(f"{key}={value}\n")
    print(json.dumps({"sourceCommit": request["sourceCommit"], "applicationTree": request["applicationTree"], **values}))


def adb(*args, timeout=90):
    return subprocess.check_output(["adb", *map(str, args)], text=True, errors="replace", timeout=timeout)


def details(code):
    info = adb("shell", "dumpsys", "package", PACKAGE)
    require(re.search(r"versionCode=" + str(code) + r"\b", info), "Installed package version differs from the release input")
    uid = adb("shell", "cmd", "package", "list", "packages", "-U", PACKAGE).strip()
    installed = re.search(r"firstInstallTime=([^\r\n]+)", info)
    require(installed and "uid:" in uid, "Package identity unavailable")
    return uid, installed.group(1).strip()


def installed_sha():
    paths = [line.removeprefix("package:") for line in adb("shell", "pm", "path", PACKAGE).splitlines() if line.startswith("package:")]
    require(len(paths) == 1, "Expected the exact universal release APK")
    return adb("shell", "sha256sum", paths[0]).split()[0]


def start(code, phase, out):
    component = adb("shell", "cmd", "package", "resolve-activity", "--brief", PACKAGE).strip().splitlines()[-1]
    require(component.startswith(PACKAGE + "/"), "Activity belongs to another package")
    before = time.monotonic()
    adb("shell", "am", "start", "-W", "-n", component)
    last_error = ""
    for _ in range(45):
        try:
            adb("shell", "uiautomator", "dump", "/data/local/tmp/owner732-screen.xml", timeout=20)
            xml = adb("shell", "cat", "/data/local/tmp/owner732-screen.xml")
            tree = ElementTree.fromstring(xml)
            nodes = [n for n in tree.iter("node") if n.attrib.get("package") == PACKAGE]
            visible = " ".join(n.attrib.get("text", "") + " " + n.attrib.get("content-desc", "") + " " + n.attrib.get("resource-id", "") for n in nodes)
            # Retain the successful 726 gate's production entry markers.
            marker = next((s for s in ["اسم المستخدم", "اسم مستخدم", "كلمة المرور", "الدخول", "spLoginUsername", "spLoginSubmit", "Username", "Password"] if s in visible), None)
            (out / f"{phase}.xml").write_text(xml)
            if marker:
                return {"versionCode": code, "visibleEntry": True, "visiblePackageNodes": len(nodes), "matchedEntryMarker": marker, "secondsToObservedEntry": round(time.monotonic() - before, 2)}
        except (subprocess.SubprocessError, ElementTree.ParseError, IndexError) as error:
            last_error = type(error).__name__
        time.sleep(2)
    raise RuntimeError("The original installed application did not display its entry screen: " + phase + "; " + last_error)


def data_hashes():
    # Only this job's newly installed, synthetic emulator package is read.
    # Private paths, contents and individual hashes never enter the proof.
    base = "/data/user/0/" + PACKAGE
    command = f'cd {base} && for d in files databases shared_prefs; do if [ -d "$d" ]; then find "$d" -type f -exec sha256sum {{}} \\;; fi; done'
    text = adb("shell", command, timeout=150)
    items = {line.strip() for line in text.splitlines() if re.match(r"^[a-f0-9]{64}  ", line)}
    require(items, "No actual application files were found before upgrade")
    return items


def verified_packages(temp, request, out):
    signed = temp / "owner732-signed"
    proof = json.loads((signed / "SIGNED_CANDIDATES.json").read_text())
    for key in ("sourceCommit", "applicationTree", "buildRun", "versionCode", "versionName", "ownerCertificateSha256"):
        require(proof.get(key) == request[key], "Assembled package differs from the public signing request: " + key)
    require(proof.get("applicationId") == PACKAGE and proof.get("ownerSignaturesVerified") is True and proof.get("exactCompiledPayloadPreserved") is True, "Original signatures or compiled payload not verified")
    files = proof.get("files", [])
    require(len(files) == 2 and {f.get("name") for f in files} == {APK_NAME, AAB_NAME}, "Expected exactly the signed 732 APK and AAB")
    for item in files:
        file = signed / item["name"]
        require(file.stat().st_size == item["bytes"] and file_sha(file) == item["sha256"], "Signed candidate bytes differ from assembly proof")
    previous = list((temp / "owner732-baseline").rglob(BASELINE_NAME))
    require(len(previous) == 1 and file_sha(previous[0]) == BASELINE_SHA, "Original 726 baseline APK differs from its verified hash")
    baseline = read_baseline_pin()
    receipt = json.loads((temp / "owner732-baseline/BASELINE_TRANSFER730.json").read_text())
    checked_transfer_receipt(baseline, receipt)
    require(previous[0].stat().st_size == baseline["apkBytes"], "The original baseline APK length changed")
    check = subprocess.check_output(["java", "-jar", str(temp / "owner732-inputs/apksigner.jar"), "verify", "--verbose", "--print-certs", str(previous[0])], text=True, timeout=180)
    for expected in ("certificate SHA-256 digest: " + CERT, "Verified using v2 scheme (APK Signature Scheme v2): true", "Verified using v3 scheme (APK Signature Scheme v3): true"):
        require(expected in check, "Original 726 signature is not verified")
    (out / "BASELINE_SIGNATURE.txt").write_text(check)
    return previous[0], signed / APK_NAME


def run():
    request = read_request()
    temp = Path(os.environ["RUNNER_TEMP"])
    out = temp / "owner732-proof"
    out.mkdir(exist_ok=True)
    report = {"format": 1, "completed": False, "sourceCommit": request["sourceCommit"], "applicationTree": request["applicationTree"], "packageName": PACKAGE, "ownerCertificateSha256": CERT, "schoolDataVolumeTestedHere": False, "authenticatedSchoolSessionTested": False, "tabNavigationTested": False}
    try:
        first, second = verified_packages(temp, request, out)
        require(os.environ.get("GITHUB_ACTIONS") == "true", "This destructive fresh-install check is restricted to the disposable CI emulator")
        require(adb("get-serialno").strip().startswith("emulator-"), "Refusing to modify a physical Android device")
        require("1" in [adb("shell", "getprop", p).strip() for p in ("ro.kernel.qemu", "ro.boot.qemu")], "Expected an isolated Android emulator")
        require(PACKAGE not in adb("shell", "pm", "list", "packages", PACKAGE), "Refusing to overwrite a package that predates this test")
        adb("root")
        adb("wait-for-device")
        require("Success" in adb("install", first), "Original baseline installation failed")
        identity = details(726)
        report["oldEntry"] = start(726, "baseline726", out)
        adb("shell", "am", "force-stop", PACKAGE)
        old_contents = data_hashes()
        require("Success" in adb("install", "-r", second), "Owner-signed update installation failed")
        require(details(VERSION) == identity, "Update changed package UID or original install time")
        require(data_hashes() == old_contents, "Private application data changed during the package update")
        require(installed_sha() == file_sha(second), "Installed updated APK differs from the signed candidate")
        report["updatedEntry"] = start(VERSION, "updated732", out)
        adb("shell", "am", "force-stop", PACKAGE)
        report["coldUpdatedEntry"] = start(VERSION, "cold-updated732", out)
        # This package was created above, on the guarded disposable emulator.
        require("Success" in adb("uninstall", PACKAGE), "Could not remove this test's synthetic installation")
        require(PACKAGE not in adb("shell", "pm", "list", "packages", PACKAGE), "Synthetic package still exists before fresh installation")
        require("Success" in adb("install", second), "Fresh owner-signed installation failed")
        details(VERSION)
        require(installed_sha() == file_sha(second), "Installed fresh APK differs from the signed candidate")
        report["freshEntry"] = start(VERSION, "fresh732", out)
        adb("shell", "am", "force-stop", PACKAGE)
        report["coldFreshEntry"] = start(VERSION, "cold-fresh732", out)
        baseline = read_baseline_pin()
        report.update({"completed": True, "realOriginalOwnerSignatures": True, "previousApkSha256": file_sha(first), "installedReleaseApkSha256": file_sha(second), "baselineRepository": BASELINE_REPOSITORY, "baselineRun": BASELINE_RUN, "baselineArtifact": BASELINE_ARTIFACT, "baselineTransferRun": baseline["transferRun"], "baselineTransferArtifact": baseline["artifactId"], "identicalPackageUidAndOriginalInstallTime": True, "unchangedPrivateFilesBeforeFirstUpdatedLaunch": len(old_contents), "syntheticFreshInstallation": True, "freshInstallAndColdEntryVerified": True})
    except Exception as error:
        report["failure"] = {"type": type(error).__name__, "message": str(error)}
        raise
    finally:
        (out / "ANDROID_OWNER_UPGRADE.json").write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n")
        print(json.dumps(report, ensure_ascii=False), flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("command", choices=("prepare", "run"))
    parser.add_argument("--github-output", type=Path)
    args = parser.parse_args()
    if args.command == "prepare":
        require(args.github_output is not None, "A GitHub output file is required")
        prepare(args.github_output)
    else:
        run()


if __name__ == "__main__":
    main()
