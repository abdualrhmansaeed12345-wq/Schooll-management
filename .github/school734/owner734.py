"""Assemble no keys here; verify original-owner packages on a disposable emulator.

Adapted from the existing owner-upgrade check with an exact 732 QA baseline.
This gate proves package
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
REPOSITORY = "abdualrhmansaeed12345-wq/Schooll-management"
REPOSITORY_ID = 1489506690
PACKAGE = "com.alhumairi.schoolmanagement"
CERT = "99e0116fbd587dff38008c65fa9a52c388319980169e3e107fecb2b8f47264dc"
VERSION, DISPLAY = 734, "13.10.542"
# Verified public GitHub metadata, 2026-12-08. The 732 artifact is an exact
# owner-signature QA assembly, not proof that its original runtime gates passed.
BASELINE_REPOSITORY = "abdualr/Schoolmanagement"
BASELINE_REPOSITORY_ID = 1486948147
BASELINE_VERSION, BASELINE_DISPLAY = 732, "13.10.540"
BASELINE_RUN, BASELINE_ARTIFACT = 47832148686, 16065168808
BASELINE_COMMIT = "31f78b9dea70f714d92bfc850a88cbe0b22aa16f"
BASELINE_BRANCH = "qa/732-owner-source-export"
BASELINE_WORKFLOW = ".github/workflows/qa732-owner-source.yml"
BASELINE_ATTEMPT = 1
BASELINE_ARTIFACT_NAME = "SchoolManagement-732-OwnerSigned-APK-AAB-QA"
BASELINE_ARCHIVE_SHA = "a327ba9c102998ff59c40abaadb65f4e56515807a575fdeb5a0c609cdf26249d"
BASELINE_ARCHIVE_BYTES = 102685218
BASELINE_SHA = "7169497808b589d1f1281be4f3b1dd1f8afdb85c3cf8594de85e46cc2446b602"
BASELINE_BYTES = 50301081
BASELINE_NAME = "SchoolManagement-13.10.540-732-SIGNED.apk"
BASELINE_BUILD_RUN = 47818498809
BASELINE_BUILD_COMMIT = "23bfe4cc0c63a8748cc846a8c5a0506c8fdcc3df"
BASELINE_APPLICATION_TREE = "ee3fd945284b4fb97bc783f775ded5e52e119754"
SOURCE_JOBS = frozenset({"android", "regression / native (ubuntu-24.04)",
    "regression / native (windows-2025)", "regression / large-records",
    "browser / browser",
    "android_runtime / Real Android WebView, native SQLite, Worker and process-cold reopen",
    "Production APK, historical records plus one GiB media and offline reopen"})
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
    require(config.get("versionCode") == VERSION and config.get("versionName") == DISPLAY, "Expected the reviewed native 734 release")
    for key in ("repository", "applicationTree", "versionCode", "versionName", "ownerCertificateSha256"):
        require(request.get(key) == config[key], "Public request differs from reviewed inputs: " + key)
    require(request.get("schemaVersion") == 1, "Unknown public signing request format")
    for key in ("sourceCommit", "applicationTree"):
        require(re.fullmatch(r"[a-f0-9]{40}", str(request.get(key, ""))), "Invalid exact source reference: " + key)
    require(re.fullmatch(r"refs/heads/build/725-android-734-[A-Za-z0-9._/-]+", str(request.get("buildRef", ""))), "Unexpected 734 build ref")
    require(type(request.get("buildRun")) is int and request["buildRun"] > 0, "Invalid source build run")
    for key in ("requestSha256", "signingReportSha256"):
        require(re.fullmatch(r"[a-f0-9]{64}", str(request.get(key, ""))), "Invalid report binding: " + key)
    files = request.get("files")
    required = {"BUILD_INPUTS.json", "SOURCE_COMMIT.txt", "app-tree.txt", "manifest.txt", "SHA256SUMS.txt", "apksigner.jar", "bundletool.jar", "request734.json", "placeholder-734.apk.tmp", "placeholder-734.aab.tmp"}
    require(isinstance(files, dict) and required <= set(files), "Incomplete compiled signing inputs")
    for name, digest in files.items():
        require(Path(name).name == name and "/" not in name and "\\" not in name and re.fullmatch(r"[a-f0-9]{64}", str(digest)), "Invalid compiled input reference")
    signatures = request.get("signatures")
    allowed = [{"apk-7109871a-0103", "apk-f05368c0-0103", "aab"}, {"apk-7109871a-0104", "apk-f05368c0-0104", "aab"}]
    require(isinstance(signatures, dict) and set(signatures) in allowed, "Incomplete original-owner public signatures")
    for signature in signatures.values():
        require(len(base64.b64decode(signature, validate=True)) == 512, "Unexpected RSA signature size")
    return request


def read_request():
    config = json.loads((ROOT / ".github/school725/inputs.json").read_text())
    request = json.loads((ROOT / ".github/school734/owner-public-734.json").read_text())
    return checked_request(config, request)


def baseline_identity():
    return {"repository": BASELINE_REPOSITORY, "repositoryId": BASELINE_REPOSITORY_ID,
        "run": BASELINE_RUN, "attempt": BASELINE_ATTEMPT,
        "sourceCommit": BASELINE_COMMIT, "branch": BASELINE_BRANCH,
        "workflow": BASELINE_WORKFLOW, "artifactId": BASELINE_ARTIFACT,
        "artifactName": BASELINE_ARTIFACT_NAME, "archiveSha256": BASELINE_ARCHIVE_SHA,
        "archiveBytes": BASELINE_ARCHIVE_BYTES, "apkName": BASELINE_NAME,
        "apkSha256": BASELINE_SHA, "apkBytes": BASELINE_BYTES,
        "applicationId": PACKAGE, "versionCode": BASELINE_VERSION,
        "versionName": BASELINE_DISPLAY, "ownerCertificateSha256": CERT,
        "baselineKind": "exact-owner-signed-QA-assembly", "baselineProductionCertified": False}


def checked_baseline_run(run, artifacts):
    require(run.get("id") == BASELINE_RUN and run.get("head_sha") == BASELINE_COMMIT
            and run.get("run_attempt") == BASELINE_ATTEMPT, "Baseline QA run identity differs")
    require(run.get("repository", {}).get("full_name") == BASELINE_REPOSITORY
            and run.get("repository", {}).get("id") == BASELINE_REPOSITORY_ID
            and run.get("head_repository", {}).get("id") == BASELINE_REPOSITORY_ID,
            "Baseline QA repository differs")
    require(run.get("head_branch") == BASELINE_BRANCH
            and run.get("path", "").split("@")[0] == BASELINE_WORKFLOW
            and run.get("event") == "push", "Unexpected baseline QA workflow")
    require(run.get("status") == "completed" and run.get("conclusion") == "success",
            "The exact baseline QA assembly must complete successfully")
    rows = artifacts.get("artifacts", [])
    require(artifacts.get("total_count") == len(rows), "Baseline artifact metadata is incomplete")
    matching = [row for row in rows if row.get("name") == BASELINE_ARTIFACT_NAME]
    require(len(matching) == 1 and matching[0].get("id") == BASELINE_ARTIFACT
            and matching[0].get("expired") is False
            and matching[0].get("size_in_bytes") == BASELINE_ARCHIVE_BYTES
            and matching[0].get("digest") == "sha256:" + BASELINE_ARCHIVE_SHA,
            "The baseline QA artifact differs, is ambiguous or has expired")
    origin = matching[0].get("workflow_run", {})
    require(origin.get("id") == BASELINE_RUN and origin.get("head_sha") == BASELINE_COMMIT
            and origin.get("head_branch") == BASELINE_BRANCH
            and origin.get("repository_id") == BASELINE_REPOSITORY_ID
            and origin.get("head_repository_id") == BASELINE_REPOSITORY_ID,
            "Baseline artifact provenance differs")
    return baseline_identity()


def checked_source_run(request, run, jobs):
    """Compiled inputs alone do not prove the independent runtime/browser gates."""
    require(run.get('id') == request['buildRun'] and run.get('head_sha') == request['sourceCommit'],
            'Source workflow does not match the exact signed build')
    require('refs/heads/' + run.get('head_branch', '') == request['buildRef']
            and run.get('path', '').split('@')[0] == '.github/workflows/school725-android.yml'
            and run.get('event') in ('push', 'workflow_dispatch'), 'Unexpected source build workflow')
    require(run.get('status') == 'completed' and run.get('conclusion') == 'success',
            'Browser, native runtime and production APK source gates must finish successfully')
    require(type(run.get('run_attempt')) is int and run['run_attempt'] > 0,
            'Source workflow attempt is missing')
    require(run.get('repository', {}).get('full_name') == REPOSITORY
            and run.get('repository', {}).get('id') == REPOSITORY_ID
            and run.get('head_repository', {}).get('id') == REPOSITORY_ID,
            'Source workflow repository differs')
    rows = jobs.get('jobs', [])
    require(jobs.get('total_count') == len(rows) and len(rows) >= 7,
            'The complete native, browser, Android and production navigation job list is required')
    require(all(row.get('status') == 'completed' and row.get('conclusion') == 'success' for row in rows),
            'A source gate failed, was skipped or has not finished')
    names = [row.get('name') for row in rows]
    require(len(set(names)) == len(rows) and SOURCE_JOBS <= set(names),
            'Every distinct required native, browser, Android and production gate is required')
    ids = [row.get('id') for row in rows]
    require(all(type(value) is int and value > 0 for value in ids) and len(set(ids)) == len(ids),
            'Source job identities are invalid or repeated')
    require(all(row.get('run_id') == request['buildRun'] and row.get('head_sha') == request['sourceCommit']
                and row.get('run_attempt') == run.get('run_attempt') for row in rows),
            'Source job provenance differs from the current exact run attempt')
    return [{'id': row['id'], 'name': row['name'], 'conclusion': row['conclusion']} for row in rows]


def prepare(output):
    request = read_request()
    base = 'repos/' + request['repository'] + '/actions/runs/' + str(request['buildRun'])
    run = json.loads(subprocess.check_output(['gh', 'api', base], text=True, timeout=60))
    jobs = json.loads(subprocess.check_output(['gh', 'api', base + '/jobs?per_page=100&filter=latest'], text=True, timeout=60))
    verified = checked_source_run(request, run, jobs)
    baseline_base = 'repos/' + BASELINE_REPOSITORY + '/actions/runs/' + str(BASELINE_RUN)
    baseline_run = json.loads(subprocess.check_output(['gh', 'api', baseline_base], text=True, timeout=60))
    artifacts = json.loads(subprocess.check_output(['gh', 'api', baseline_base + '/artifacts?per_page=100'], text=True, timeout=60))
    baseline = checked_baseline_run(baseline_run, artifacts)
    proof = Path(os.environ['RUNNER_TEMP']) / 'owner734-proof'
    proof.mkdir(exist_ok=True)
    (proof / 'SOURCE_GATES734.json').write_text(json.dumps({'buildRun': request['buildRun'],
        'sourceCommit': request['sourceCommit'], 'allSourceGatesPassed': True, 'jobs': verified}, indent=2) + '\n')
    (proof / 'BASELINE_QA_PIN734.json').write_text(json.dumps(baseline, indent=2) + '\n')
    values = {"build_repository": REPOSITORY, "build_run": str(request["buildRun"]),
              "artifact_name": f"School-734-detached-signing-inputs-{request['buildRun']}",
              "baseline_repository": BASELINE_REPOSITORY, "baseline_run": str(BASELINE_RUN),
              "baseline_artifact_name": BASELINE_ARTIFACT_NAME}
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
            adb("shell", "uiautomator", "dump", "/data/local/tmp/owner734-screen.xml", timeout=20)
            xml = adb("shell", "cat", "/data/local/tmp/owner734-screen.xml")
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
    signed = temp / "owner734-signed"
    proof = json.loads((signed / "SIGNED_CANDIDATES.json").read_text())
    for key in ("sourceCommit", "applicationTree", "buildRun", "versionCode", "versionName", "ownerCertificateSha256"):
        require(proof.get(key) == request[key], "Assembled package differs from the public signing request: " + key)
    require(proof.get("applicationId") == PACKAGE and proof.get("ownerSignaturesVerified") is True and proof.get("exactCompiledPayloadPreserved") is True, "Original signatures or compiled payload not verified")
    files = proof.get("files", [])
    require(len(files) == 2 and {f.get("name") for f in files} == {APK_NAME, AAB_NAME}, "Expected exactly the signed 734 APK and AAB")
    for item in files:
        file = signed / item["name"]
        require(file.stat().st_size == item["bytes"] and file_sha(file) == item["sha256"], "Signed candidate bytes differ from assembly proof")
    previous = list((temp / "owner734-baseline").rglob(BASELINE_NAME))
    require(len(previous) == 1 and file_sha(previous[0]) == BASELINE_SHA,
            "Original 732 QA baseline APK differs from its verified hash")
    require(previous[0].stat().st_size == BASELINE_BYTES, "The original baseline APK length changed")
    baseline_proof = json.loads((temp / "owner734-baseline/SIGNED_CANDIDATES.json").read_text())
    baseline_expected = {"sourceCommit": BASELINE_BUILD_COMMIT,
        "applicationTree": BASELINE_APPLICATION_TREE, "buildRun": BASELINE_BUILD_RUN,
        "applicationId": PACKAGE, "versionCode": BASELINE_VERSION, "versionName": BASELINE_DISPLAY,
        "ownerCertificateSha256": CERT, "ownerSignaturesVerified": True,
        "exactCompiledPayloadPreserved": True, "candidateOnly": True}
    for key, value in baseline_expected.items():
        require(type(baseline_proof.get(key)) is type(value) and baseline_proof[key] == value,
                "Baseline signature assembly proof differs: " + key)
    apk_entries = [row for row in baseline_proof.get("files", []) if row.get("name") == BASELINE_NAME]
    require(len(apk_entries) == 1 and apk_entries[0].get("bytes") == BASELINE_BYTES
            and apk_entries[0].get("sha256") == BASELINE_SHA, "Baseline APK manifest differs")
    check = subprocess.check_output(["java", "-jar", str(temp / "owner734-inputs/apksigner.jar"), "verify", "--verbose", "--print-certs", str(previous[0])], text=True, timeout=180)
    for expected in ("certificate SHA-256 digest: " + CERT, "Verified using v2 scheme (APK Signature Scheme v2): true", "Verified using v3 scheme (APK Signature Scheme v3): true"):
        require(expected in check, "Original 732 signature is not verified")
    (out / "BASELINE_SIGNATURE.txt").write_text(check)
    return previous[0], signed / APK_NAME


def run():
    request = read_request()
    temp = Path(os.environ["RUNNER_TEMP"])
    out = temp / "owner734-proof"
    out.mkdir(exist_ok=True)
    report = {"format": 1, "completed": False, "sourceCommit": request["sourceCommit"], "applicationTree": request["applicationTree"], "packageName": PACKAGE, "ownerCertificateSha256": CERT, "schoolDataVolumeTestedHere": False, "authenticatedSchoolSessionTested": False, "tabNavigationTested": False, "baseline": baseline_identity(), "baselineProductionCertified": False}
    try:
        first, second = verified_packages(temp, request, out)
        require(os.environ.get("GITHUB_ACTIONS") == "true", "This destructive fresh-install check is restricted to the disposable CI emulator")
        require(adb("get-serialno").strip().startswith("emulator-"), "Refusing to modify a physical Android device")
        require("1" in [adb("shell", "getprop", p).strip() for p in ("ro.kernel.qemu", "ro.boot.qemu")], "Expected an isolated Android emulator")
        require(PACKAGE not in adb("shell", "pm", "list", "packages", PACKAGE), "Refusing to overwrite a package that predates this test")
        adb("root")
        adb("wait-for-device")
        require("Success" in adb("install", first), "Original baseline installation failed")
        identity = details(BASELINE_VERSION)
        report["oldEntry"] = start(BASELINE_VERSION, "baseline732", out)
        adb("shell", "am", "force-stop", PACKAGE)
        old_contents = data_hashes()
        require("Success" in adb("install", "-r", second), "Owner-signed update installation failed")
        require(details(VERSION) == identity, "Update changed package UID or original install time")
        require(data_hashes() == old_contents, "Private application data changed during the package update")
        require(installed_sha() == file_sha(second), "Installed updated APK differs from the signed candidate")
        report["updatedEntry"] = start(VERSION, "updated734", out)
        adb("shell", "am", "force-stop", PACKAGE)
        report["coldUpdatedEntry"] = start(VERSION, "cold-updated734", out)
        # This package was created above, on the guarded disposable emulator.
        require("Success" in adb("uninstall", PACKAGE), "Could not remove this test's synthetic installation")
        require(PACKAGE not in adb("shell", "pm", "list", "packages", PACKAGE), "Synthetic package still exists before fresh installation")
        require("Success" in adb("install", second), "Fresh owner-signed installation failed")
        details(VERSION)
        require(installed_sha() == file_sha(second), "Installed fresh APK differs from the signed candidate")
        report["freshEntry"] = start(VERSION, "fresh734", out)
        adb("shell", "am", "force-stop", PACKAGE)
        report["coldFreshEntry"] = start(VERSION, "cold-fresh734", out)
        report.update({"completed": True, "realOriginalOwnerSignatures": True,
            "previousApkSha256": file_sha(first), "installedReleaseApkSha256": file_sha(second),
            "baseline": baseline_identity(), "baselineProductionCertified": False,
            "upgradeFromVersionCode": BASELINE_VERSION, "upgradeToVersionCode": VERSION,
            "identicalPackageUidAndOriginalInstallTime": True,
            "unchangedPrivateFilesBeforeFirstUpdatedLaunch": len(old_contents),
            "syntheticFreshInstallation": True, "freshInstallAndColdEntryVerified": True})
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
