#!/usr/bin/env python3
"""Bind a complete device retest to an existing APK payload and its CI harness.

This never builds the application, deploys a server, signs with an owner key,
or accepts a partial device proof. The only native compilation is performed by
the companion shell script for the two isolated test projects.
"""
from __future__ import annotations

import hashlib
import importlib.util
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import zipfile

REPOSITORY = "abdu7341311-byte/School-management"
APP = "source-673/SchoolManagement-673-Source/archive-source/src/SchoolManagement"
SOURCE = "fdaf6e01b7d7bd7e4ce510f18c2fa95863582d78"
BUILD = 47484651908
CAPACITY = 47484651956
APP_TREE = "d9da2691122fcefb5a8e9dafde837ab5e7097308"
REPORT_SHA = "89f304d41a3ba635ec7a7970005e7e5e189495d217110ce6d49d714e0ead9d2f"
REQUEST_SHA = "2243158e38005a054a2f4a32b40e19c31995d279f3027be35d5981a4b093dc04"
PLACEHOLDER_SHA = "7385f44bc5557d53e7206f7b7ca49a17c0b6336ba33d259467aecb79dd77845d"
OWNER_CERTIFICATE = "99e0116fbd587dff38008c65fa9a52c388319980169e3e107fecb2b8f47264dc"
PRESERVED_GATES = {
    "launch-android.sh": "2de737763d7669dede099cf6f6fa52b1f42a2f90c949c1f4daea22a85894a8a9",
    "run-capacity-device.sh": "7eb895e17076694a5cfcb0302677c98e7a1ed1632eb197b1378ee8e81296096f",
}
EXPECTED_JOBS = {
    "Build APK and AAB from committed source",
    "Build and test compatible Sync API without deploying it",
    "Android startup, data-preserving upgrade and large-school regression",
    "Actual APK first download above one GiB, manager UI edit and offline reopen",
}


def require(value, message):
    if not value:
        raise RuntimeError(message)


def digest(path):
    with Path(path).open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def read(path):
    return json.loads(Path(path).read_text())


def write(path, value):
    Path(path).parent.mkdir(parents=True, exist_ok=True)
    Path(path).write_text(json.dumps(value, ensure_ascii=False, indent=2) + "\n")


def capture(*arguments, cwd=None):
    result = subprocess.run(list(map(str, arguments)), cwd=cwd, capture_output=True, timeout=90)
    require(result.returncode == 0, "Device retest provenance command failed: " + Path(str(arguments[0])).name)
    return result.stdout.decode().strip()


def api(path):
    return json.loads(capture("gh", "api", "repos/" + REPOSITORY + "/" + path))


def context():
    require(os.environ.get("GITHUB_ACTIONS") == "true"
            and os.environ.get("RUNNER_OS") == "Linux"
            and os.environ.get("RUNNER_ENVIRONMENT") == "github-hosted",
            "The device retest is restricted to an ephemeral hosted Linux runner.")
    require(os.environ.get("GITHUB_REPOSITORY") == REPOSITORY
            and os.environ.get("GITHUB_REF") == "refs/heads/ci/724-device-retest"
            and os.environ.get("APP") == APP
            and os.environ.get("SCHOOL724_SOURCE_COMMIT") == SOURCE
            and os.environ.get("SCHOOL724_BUILD_RUN") == str(BUILD),
            "The retest branch or immutable application subject differs.")
    head = os.environ.get("GITHUB_SHA", "")
    run = os.environ.get("GITHUB_RUN_ID", "")
    attempt = os.environ.get("GITHUB_RUN_ATTEMPT", "")
    require(re.fullmatch(r"[a-f0-9]{40}", head) and re.fullmatch(r"[1-9][0-9]*", run)
            and re.fullmatch(r"[1-9][0-9]*", attempt), "Invalid harness run identity.")
    root = Path(os.environ["GITHUB_WORKSPACE"]).resolve()
    area = Path(os.environ["RUNNER_TEMP"]).resolve() / "phone723"
    require(capture("git", "rev-parse", "HEAD", cwd=root) == head
            and capture("git", "rev-parse", "HEAD:" + APP, cwd=root) == APP_TREE,
            "The checkout does not retain the original committed application tree.")
    capture("git", "diff", "--exit-code", "HEAD", "--", APP, cwd=root)
    subject = {"sourceCommit": SOURCE, "buildRun": BUILD, "applicationTree": APP_TREE,
               "harnessCommit": head, "harnessRun": int(run), "harnessRunAttempt": int(attempt),
               "applicationId": "com.alhumairi.schoolmanagement", "versionCode": 723,
               "versionName": "13.10.531", "signatureMode": "qa",
               "reusedExactBuildArtifacts": True, "applicationRebuilt": False,
               "serverRebuilt": False, "productionAppFilesChanged": False}
    return root, area, subject


def validate_inputs(area):
    inputs = area / "inputs"
    require(digest(inputs / "ANDROID723_SIGNING_INPUT_REPORT.json") == REPORT_SHA
            and digest(inputs / "request723.json") == REQUEST_SHA
            and digest(inputs / "placeholder-723.apk.tmp") == PLACEHOLDER_SHA,
            "The reused signing inputs differ from the exact original build.")
    report = read(inputs / "ANDROID723_SIGNING_INPUT_REPORT.json")
    require(report.get("buildCommit") == SOURCE and report.get("buildRun") == BUILD
            and report.get("applicationTree") == APP_TREE and report.get("versionCode") == 723
            and report.get("versionName") == "13.10.531"
            and report.get("ownerPrivateKeyUsed") is False and report.get("deliverySigned") is False
            and report.get("expectedOwnerCertificateSha256") == OWNER_CERTIFICATE,
            "Unexpected original Android signing report identity.")
    require((inputs / "SOURCE_COMMIT.txt").read_text().strip() == SOURCE
            and (inputs / "app-tree.txt").read_text().strip() == APP_TREE,
            "The reused source identity files differ.")
    for name, expected in report["files"].items():
        require(Path(name).name == name and re.fullmatch(r"[a-f0-9]{64}", expected)
                and digest(inputs / name) == expected, "A source signing artifact failed its original checksum.")
    require(report["request"] == read(inputs / "request723.json"), "The original signing request differs.")
    return report


def validate_runs():
    source = api(f"actions/runs/{BUILD}")
    require(source["status"] == "completed" and source["conclusion"] in ("success", "failure")
            and source["head_sha"] == SOURCE and source["head_branch"] == "fix/723-large-school-capacity"
            and source["path"].split("@")[0] == ".github/workflows/school723-android.yml"
            and source["event"] in ("push", "workflow_dispatch"), "The original build workflow identity differs.")
    attempt = source["run_attempt"]
    require(type(attempt) is int and attempt > 0, "Invalid original workflow attempt.")
    listing = api(f"actions/runs/{BUILD}/attempts/{attempt}/jobs?per_page=100")
    jobs = listing["jobs"]
    require(listing["total_count"] == len(jobs) == 4 and {job["name"] for job in jobs} == EXPECTED_JOBS
            and len({job["id"] for job in jobs}) == 4, "The source job list is incomplete or ambiguous.")
    for job in jobs:
        require(job["run_id"] == BUILD and job["head_sha"] == SOURCE
                and job["run_attempt"] == attempt and job["status"] == "completed",
                "The source jobs are not terminal jobs from the current original attempt.")
        if job["name"] in ("Build APK and AAB from committed source", "Build and test compatible Sync API without deploying it"):
            require(job["conclusion"] == "success", "An original package job did not succeed.")
    artifacts = api(f"actions/runs/{BUILD}/artifacts?per_page=100")
    require(artifacts["total_count"] == len(artifacts["artifacts"]), "The source artifact list is incomplete.")
    matches = [item for item in artifacts["artifacts"] if item["name"] == "School-723-detached-signing-inputs"]
    require(len(matches) == 1 and matches[0]["expired"] is False
            and matches[0]["workflow_run"]["id"] == BUILD
            and matches[0]["workflow_run"]["head_sha"] == SOURCE,
            "The original signing artifact is expired, duplicated or from another source.")
    capacity = api(f"actions/runs/{CAPACITY}")
    require(capacity["status"] == "completed" and capacity["conclusion"] == "success"
            and capacity["head_sha"] == SOURCE and capacity["head_branch"] == "fix/723-large-school-capacity"
            and capacity["path"].split("@")[0] == ".github/workflows/school723-capacity.yml"
            and capacity["event"] in ("push", "workflow_dispatch"), "The exact-source capacity gates have not passed.")
    return {"buildRun": BUILD, "buildAttempt": attempt, "sourceCommit": SOURCE,
            "sourceWorkflowConclusion": source["conclusion"], "signingArtifactId": matches[0]["id"],
            "signingArtifactDigest": matches[0].get("digest"), "capacityRun": CAPACITY,
            "capacityConclusion": capacity["conclusion"],
            "jobs": [{key: job[key] for key in ("id", "name", "conclusion", "run_attempt")} for job in jobs]}


def source():
    root, area, subject = context()
    validate_inputs(area)
    write(area / "proof/SOURCE_BUILD724.json", validate_runs())
    scripts = root / ".github/school723"
    for name, expected in PRESERVED_GATES.items():
        require(digest(scripts / name) == expected, "An original device gate changed: " + name)
    # Retain the actual FirstSync results when the original launcher reads them.
    # This one extra output command does not alter an action, assertion or wait.
    original = (scripts / "launch-android.sh").read_text()
    anchor = '    result=$(adb shell cat "$dir/$stage" | tr -d \'\\r\')\n'
    require(original.count(anchor) == 1, "The original FirstSync evidence hook is ambiguous.")
    extra = '    printf \'%s\\n\' "$result" > "$RUNNER_TEMP/phone723/proof/first-sync-$stage.txt"\n'
    launcher = area / "launch-device-retest724.sh"
    require(not launcher.exists(), "The temporary retest launcher must be new.")
    launcher.write_text(original.replace(anchor, anchor + extra, 1))
    write(area / "proof/LAUNCHER_SUBJECT724.json", {
        **subject, "originalLaunchSha256": PRESERVED_GATES["launch-android.sh"],
        "temporaryLaunchSha256": digest(launcher), "firstSyncEvidenceOnly": True,
        "assertionsChanged": False, "timeoutsChanged": False, "applicationCommandsChanged": False})


def payload(path):
    entries = {}
    with zipfile.ZipFile(path) as archive:
        for item in archive.infolist():
            require(item.filename not in entries, "The APK contains duplicate ZIP entries.")
            with archive.open(item) as stream:
                entries[item.filename] = {"sha256": hashlib.file_digest(stream, "sha256").hexdigest(), "bytes": item.file_size}
    return entries


def inputs():
    root, area, subject = context()
    validate_inputs(area)
    apk = area / "SchoolManagement-13.10.531-723.apk"
    entries = payload(area / "inputs/placeholder-723.apk.tmp")
    require(entries and payload(apk) == entries, "QA signing changed an original application payload entry.")
    preparation = read(area / "proof/ASYNC_HARNESS724_PREPARATION.json")
    manifest = read(root / ".github/school723/async-harness724/PROPOSAL724.json")
    require(preparation["sourceCommit"] == SOURCE and preparation["buildRun"] == BUILD
            and preparation["applicationTree"] == APP_TREE and preparation["harnessCommit"] == subject["harnessCommit"]
            and preparation["productionFilesChanged"] == [] and preparation["applicationApkTouched"] is False
            and preparation["originalProjectAndBuildContextPreserved"] is True
            and preparation["originalHarnessFiles"] == manifest["originalHarnessFiles"]
            and preparation["proposedHarnessFiles"] == manifest["proposedHarnessFiles"]
            and sorted(preparation["changedHarnessFiles"]) == sorted("Tests/LazyWorkspace723/Android/" + name for name in manifest["proposedHarnessFiles"]),
            "The external test copy changed more than the reviewed test-only files.")
    certificates = []
    for name in (apk.name, "previous.apk"):
        text = (area / "proof" / (name + ".certificate.txt")).read_text()
        values = re.findall(r"^Signer #1 certificate SHA-256 digest: ([a-fA-F0-9]{64})$", text, flags=re.M)
        require(len(values) == 1, "The emulator-only signing certificate proof is ambiguous.")
        certificates.append(values[0].lower())
    require(certificates[0] == certificates[1] and certificates[0] != OWNER_CERTIFICATE,
            "The upgrade pair does not share one temporary QA certificate.")
    helpers = ("adb_inspection724.py", "run-large-application.py", "device_retest724.py", "prepare-device-retest724.sh")
    write(area / "proof/BUILD_INPUTS724.json", {
        **subject, "signingReportSha256": REPORT_SHA, "requestSha256": REQUEST_SHA,
        "placeholderApkSha256": PLACEHOLDER_SHA, "apkSha256": digest(apk),
        "payloadEntrySha256": hashlib.sha256(json.dumps(entries, sort_keys=True, separators=(",", ":")).encode()).hexdigest(),
        "payloadEntries": len(entries), "resignedPayloadUnchanged": True,
        "qaCertificateSha256": certificates[0], "ownerPrivateKeyUsed": False,
        "componentApkSha256": {name: digest(area / name) for name in ("first-sync-qa.apk", "lazy-workspace-qa.apk")},
        "asyncHarnessManifestSha256": digest(root / ".github/school723/async-harness724/PROPOSAL724.json"),
        "harnessPreparationSha256": digest(area / "proof/ASYNC_HARNESS724_PREPARATION.json"),
        "harnessHelpers": {name: digest(root / ".github/school723" / name) for name in helpers},
        "preservedDeviceGates": PRESERVED_GATES})


def complete():
    root, area, subject = context()
    proof = area / "proof"
    initial = read(proof / "BUILD_INPUTS724.json")
    require(all(initial.get(key) == value for key, value in subject.items()), "The tested source or harness identity changed.")
    require((area / "diagnostics/exit-code.txt").read_text().strip() == "0", "The original full device gate did not finish successfully.")
    for stage in ("result", "cold"):
        require((proof / f"first-sync-{stage}.txt").read_text().strip() == "PASS", "An original FirstSync Android gate did not pass.")
    apk_sha = digest(area / "SchoolManagement-13.10.531-723.apk")
    require(apk_sha == initial["apkSha256"] == (proof / "tested-apk.sha256").read_text().split()[0], "The tested QA APK bytes changed.")
    for name, expected in initial["harnessHelpers"].items():
        require(digest(root / ".github/school723" / name) == expected, "A test helper changed after preparation.")
    for name, expected in PRESERVED_GATES.items():
        require(digest(root / ".github/school723" / name) == expected, "An original gate changed during testing.")
    require(digest(area / "launch-device-retest724.sh") == read(proof / "LAUNCHER_SUBJECT724.json")["temporaryLaunchSha256"], "The temporary launcher changed during testing.")
    spec = importlib.util.spec_from_file_location("device_delivery_checks724", root / ".github/school723/verify-delivery.py")
    require(spec is not None and spec.loader is not None, "The original delivery checks are unavailable.")
    verifier = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(verifier)
    application = verifier.check_application_proof(proof / "APPLICATION723_DEVICE.json", "qa")
    require(application["apkSha256"] == apk_sha, "The application smoke/upgrade proof belongs to another APK.")
    verifier.check_large_school_proofs(proof, apk_sha)
    evidence = {}
    destination = proof / "DEVICE_SUBJECT724.json"
    require(not destination.exists(), "A completed device retest proof already exists.")
    for folder in (proof, area / "diagnostics"):
        for path in sorted(folder.rglob("*")):
            if path.is_file():
                require(not path.is_symlink(), "The evidence directory contains a symbolic link.")
                evidence[path.relative_to(area).as_posix()] = digest(path)
    write(destination, {**initial, "ok": True, "allOriginalDeviceGatesCompleted": True,
                        "firstSyncWarmPassed": True, "firstSyncColdPassed": True,
                        "componentWarmPassed": True, "componentColdPassed": True,
                        "fullApplicationInitialAndColdPassed": True, "allStoredAttachmentBytesVerified": True,
                        "physicalPhoneTested": False, "evidenceFiles": evidence})
    print("PASS: the complete original device gate passed on the unchanged application payload; source and test harness provenance are separate.")


if __name__ == "__main__":
    require(len(sys.argv) == 2 and sys.argv[1] in ("source", "inputs", "complete"), "Expected source, inputs or complete.")
    {"source": source, "inputs": inputs, "complete": complete}[sys.argv[1]]()
