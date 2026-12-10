#!/usr/bin/env python3
"""Verify exact build provenance, assemble a delivery report, and publish bytes.

All writes are confined to build artifacts and an existing private repository.
This does not deploy a school service or upload anything to Google Play.
"""
from __future__ import annotations

import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import time
from zipfile import ZipFile, ZIP_DEFLATED

REPOSITORY = "abdu7341311-byte/School-management"
BRANCH = "fix/723-large-school-capacity"
CERTIFICATE = "99e0116fbd587dff38008c65fa9a52c388319980169e3e107fecb2b8f47264dc"
APP = "source-673/SchoolManagement-673-Source/archive-source/src/SchoolManagement"
ROOT = Path(os.environ["GITHUB_WORKSPACE"])
TEMP = Path(os.environ["RUNNER_TEMP"])
DELIVERY = TEMP / "delivery723"
SIGNING = TEMP / "sign723"
REQUEST = ROOT / ".github/school723/release-request.json"


def run(arguments: list[str], **kwargs):
    return subprocess.run(arguments, check=True, **kwargs)


def capture(arguments: list[str]) -> str:
    return subprocess.check_output(arguments, text=True).strip()


def sha(path: Path) -> str:
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def write(path: Path, value) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(value, ensure_ascii=False, indent=2) + "\n")


def api(path: str):
    return json.loads(capture(["gh", "api", "repos/" + REPOSITORY + "/" + path]))


def read_request() -> dict:
    value = json.loads(REQUEST.read_text())
    expected = {
        "schemaVersion": 1, "repository": REPOSITORY, "branch": BRANCH,
        "versionCode": 723, "versionName": "13.10.531", "ownerCertificateSha256": CERTIFICATE,
    }
    if any(value.get(name) != item for name, item in expected.items()):
        raise SystemExit("Unexpected release request identity.")
    for name in ("sourceCommit", "applicationTree"):
        if not re.fullmatch(r"[a-f0-9]{40}", value.get(name, "")):
            raise SystemExit("Invalid source reference: " + name)
    for name in ("signingReportSha256", "requestSha256"):
        if not re.fullmatch(r"[a-f0-9]{64}", value.get(name, "")):
            raise SystemExit("Invalid signing input hash: " + name)
    for name in ("buildRun", "capacityRun"):
        if type(value.get(name)) is not int or value[name] < 1:
            raise SystemExit("Invalid workflow run reference: " + name)
    if os.environ.get("GITHUB_REPOSITORY") != REPOSITORY:
        raise SystemExit("Refusing to publish to an unexpected repository.")
    if os.environ.get("GITHUB_REF") != "refs/heads/" + BRANCH:
        raise SystemExit("Refusing to publish from an unexpected branch.")
    if capture(["git", "-C", str(ROOT), "rev-parse", "HEAD:" + APP]) != value["applicationTree"]:
        raise SystemExit("The application source changed after the signed build; rebuild before delivery.")
    return value


def successful_run(run_id: int, source: str, workflow: str) -> dict:
    result = api("actions/runs/" + str(run_id))
    if not (
        result["status"] == "completed"
        and result["conclusion"] == "success"
        and result["head_sha"] == source
        and result["head_branch"] == BRANCH
        and result["path"].split("@")[0] == ".github/workflows/" + workflow
        and result["event"] in ("push", "workflow_dispatch")
    ):
        raise SystemExit("Required workflow did not succeed for the exact signed source: " + str(run_id))
    return result


def download(run_id: int, name: str, directory: Path) -> None:
    directory.mkdir(parents=True, exist_ok=True)
    run(["gh", "run", "download", str(run_id), "--repo", REPOSITORY,
         "--name", name, "--dir", str(directory)])


def check_application_proof(path: Path, mode: str) -> dict:
    proof = json.loads(path.read_text())
    if proof.get("versionCode") != 723 or proof.get("signatureMode") != mode:
        raise SystemExit("The APK device proof refers to a different application.")
    for name in ("freshLaunch", "coldRestart", "inPlaceUpgrade", "dataMarkerPreserved", "firstInstallTimePreserved", "applicationUidPreserved"):
        if proof.get(name) is not True:
            raise SystemExit("Required APK device check is missing: " + name)
    return proof


def check_large_school_proofs(directory: Path, tested_apk_sha: str) -> None:
    for stage in ("result", "cold"):
        if (directory / f"lazy-workspace-{stage}.txt").read_text().strip() != "PASS":
            raise SystemExit("Production lazy-school Android proof is missing: " + stage)
        proof = json.loads((directory / f"lazy-workspace-{stage}.json").read_text())
        for key in ("ok", "productionWorker", "productionLazyMedia", "clonedWithoutMediaReads",
                    "actualWebViewJsonHashMatched", "stalePageRejected", "schoolIdentityPreserved", "savedWithMediaUnchanged"):
            if proof.get(key) is not True:
                raise SystemExit("The Android school did not pass " + key)
        if proof.get("coldReopen") is not (stage == "cold") or proof.get("attachmentCount") != 24576:
            raise SystemExit("The Android proof does not describe the expected real school and cold reopen.")
        for key in ("storedAttachmentBytes", "physicalStoredBytes"):
            if type(proof.get(key)) is not int or proof[key] <= 1024**3:
                raise SystemExit("The actual Android school did not exceed one GiB: " + key)
        if not 0 < proof.get("projectedBytes", 0) < 16*1024**2 or proof.get("partialSave", {}).get("kind") != "PARTS403":
            raise SystemExit("The actual Android school did not use bounded projection and partial native saves.")
        if stage == "result" and proof.get("fullCompactSave", {}).get("kind") != "LAZY723":
            raise SystemExit("The production compact fallback save was not tested.")
        for key in ("crossSchoolReadRejected", "forgedMarkerRejected", "revokedPageRejected"):
            if proof.get("native", {}).get(key) is not True:
                raise SystemExit("The actual Android school failed its isolation check: " + key)
    application = json.loads((directory / "LARGE_APPLICATION723.json").read_text())
    if application.get("applicationId") != "com.alhumairi.schoolmanagement" or application.get("versionCode") != 723 or application.get("apkSha256") != tested_apk_sha:
        raise SystemExit("The full-application large-school gate did not test these exact APK bytes.")
    for key in ("ok", "largeSchoolColdOpen", "fullProductionMainPage", "fullProductionIndex"):
        if application.get(key) is not True:
            raise SystemExit("The full-application large-school gate is missing: " + key)
    for stage in ("initial", "cold"):
        for key in ("fullProductionMainPage", "fullProductionIndex", "loginReady", "schoolIdentityDisplayed", "normalAdmissionChecks",
                    "identityGuardMessageAbsent", "startupSaveCommitted", "startupSaveAckDelivered"):
            if application.get(stage, {}).get(key) is not True:
                raise SystemExit("The full application failed its normal large-school startup: " + stage + "/" + key)
        if application[stage].get("recoveryShown") is not False or application[stage].get("startupSaveFailed") is not False or not 0 < application[stage].get("startupProjectionBytes", 0) < 16*1024**2:
            raise SystemExit("The complete application entered recovery or hydrated an unbounded school.")
        transport = application[stage].get("sourceTransport", {})
        html_bytes = transport.get("htmlUtf8Bytes")
        html_characters = transport.get("htmlCharacters")
        if type(html_bytes) is not int or type(html_characters) is not int or not 0 < html_characters <= html_bytes:
            raise SystemExit("The actual main document did not record its verified source size.")
        base64_characters = 4 * ((html_bytes + 2) // 3)
        line_feeds = (base64_characters + 75) // 76
        prefix_bytes = len(b"data:text/html;charset=utf-8;base64,")
        data_url_bytes = prefix_bytes + base64_characters + line_feeds
        for key, expected in {"base64Characters": base64_characters, "base64LineFeeds": line_feeds,
                              "dataUrlPrefixBytes": prefix_bytes, "dataUrlBytes": data_url_bytes,
                              "chromiumMaxDataUrlBytes": 20*1024**2}.items():
            if type(transport.get(key)) is not int or transport[key] != expected:
                raise SystemExit("The actual main document transport calculation differs: " + key)
        if transport.get("withinChromiumLimit") is not True or data_url_bytes > 20*1024**2:
            raise SystemExit("The actual main document still exceeds Android WebView's data transport limit.")
    durable = application.get("durable", {})
    for key in ("schoolIdentityPreserved", "savedStudentMetadataPreserved", "savedAttachmentMetadataPreserved"):
        if durable.get(key) is not True:
            raise SystemExit("The full application changed the saved large school: " + key)
    if durable.get("mediaFilesVerified") != 24576 or durable.get("mediaBytesVerified", 0) <= 1024**3:
        raise SystemExit("The full application did not retain and reverify the actual >1 GiB attachments.")
    if durable.get("blobIndexSha256") != proof["native"]["blobIndexSha256"]:
        raise SystemExit("The full application did not test the same school as the production worker saves.")


def check_first_download_proof(directory: Path, request: dict) -> dict:
    proof = json.loads((directory / "FIRST_DOWNLOAD724.json").read_text())
    inputs = json.loads((directory / "BUILD_INPUTS724.json").read_text())
    seed = json.loads((directory / "seed-proof.json").read_text())
    for result in (proof, inputs):
        if not (
            result.get("sourceCommit") == request["sourceCommit"]
            and result.get("applicationTree") == request["applicationTree"]
            and result.get("buildRun") == request["buildRun"]
            and result.get("applicationId") == "com.alhumairi.schoolmanagement"
            and result.get("versionCode") == 723
            and result.get("placeholderApkSha256") == request["files"]["placeholder-723.apk.tmp"]
        ):
            raise SystemExit("The first-download device gate did not test the exact built application payload.")
    for name in ("apkSha256", "payloadEntrySha256", "serverPackageSha256", "backendSha256"):
        if not re.fullmatch(r"[a-f0-9]{64}", inputs.get(name, "")) or proof.get(name) != inputs[name]:
            raise SystemExit("First-download artifact provenance differs: " + name)
    if inputs.get("signatureMode") != "qa" or inputs.get("serverSourceCommit") != request["sourceCommit"]:
        raise SystemExit("The first-download server or test signature identity differs.")
    if inputs.get("resignedPayloadUnchanged") is not True or not 0 < inputs.get("payloadEntries", 0):
        raise SystemExit("The first-download APK payload was not verified after its emulator-only signature.")
    for key in ("ok", "fullProductionMainPage", "fullProductionIndex", "realSyncApiAndPostgres",
                "firstAuthenticatedDownloadAboveOneGiB", "normalHostedEndpointUi", "normalCredentialAndManagerKeyUi",
                "serverIssuedManagerGrant", "normalTlsValidation", "authenticatedUiEditTested",
                "testServerStoppedBeforeColdOpen", "offlineColdOpen", "offlineCredentialsRelogin"):
        if proof.get(key) is not True:
            raise SystemExit("The actual first-download application gate is missing: " + key)
    for key in ("grantFabricated", "applicationStateInjected", "physicalPhoneTested", "fiveGiBAndroidDownloadTested"):
        if proof.get(key) is not False:
            raise SystemExit("The first-download evidence has an unexpected scope: " + key)
    for stage in ("first", "cold", "reopened", "relogin"):
        item = proof.get(stage, {})
        for key in ("fullProductionMainPage", "fullProductionIndex", "authenticatedManagerHome",
                    "normalAdmissionChecks", "identityGuardMessageAbsent"):
            if item.get(key) is not True:
                raise SystemExit("The first-download application failed " + stage + "/" + key)
        if item.get("recoveryShown") is not False or not 0 < item.get("startupProjectionBytes", 0) < 32*1024**2:
            raise SystemExit("The downloaded school entered recovery or expanded beyond its UI budget.")
        if item.get("save", {}).get("committed") is not True or item.get("save", {}).get("ackDelivered") is not True:
            raise SystemExit("The downloaded school did not finish its real durable save: " + stage)
    generations = [proof[stage].get("documentGeneration") for stage in ("first", "cold", "reopened")]
    if not all(re.fullmatch(r"[a-f0-9]{32}", value or "") for value in generations) or len(set(generations)) != 3:
        raise SystemExit("Cold first-download checks did not start independent production documents.")
    if proof["first"].get("firstDownloadUiObserved") is not True or proof["relogin"].get("reusedMountedDocument") is not True:
        raise SystemExit("The normal first-download and offline sign-in flows were not observed.")
    edit = proof.get("edit", {})
    if edit.get("normalSettingsUi") is not True or edit.get("field") != "schoolName" or any(
        edit.get("save", {}).get(key) is not True for key in ("committed", "ackDelivered")
    ):
        raise SystemExit("The manager's real UI edit did not finish its durable native save.")
    initial, durable = proof.get("initialStorage", {}), proof.get("durable", {})
    for result in (initial, durable):
        for key in ("schoolIdentityPreserved", "managerIdentityPreserved", "studentIdentityPreserved",
                    "serverGrantRetained", "baselineWasNotManufacturedByTest", "catalogMatchesOriginal",
                    "sqliteIntegrity", "publicationSealed"):
            if result.get(key) is not True:
                raise SystemExit("The first-download stored school failed its integrity check: " + key)
        if result.get("attachmentRows") != 16640 or result.get("baselineRevision") != seed.get("revision"):
            raise SystemExit("The first-download school or baseline differs from the server fixture.")
    for key in ("baselineSignature", "installationBindingSha256", "attachmentIndexSha256"):
        if not initial.get(key) or durable.get(key) != initial[key]:
            raise SystemExit("The saved/cold school changed its downloaded identity or base: " + key)
    if durable.get("name") != edit.get("value") or initial.get("name") == durable.get("name"):
        raise SystemExit("The normal school-name edit was not retained across offline restart.")
    if not (
        seed.get("serverRows") == durable.get("mediaFilesVerified") == 16640
        and type(durable.get("mediaBytesVerified")) is int
        and durable["mediaBytesVerified"] == seed.get("attachmentUtf8Bytes") > 1024**3
        and durable["attachmentIndexSha256"] == seed.get("attachmentIndexSha256") == sha(directory / "attachments-sha256.jsonl")
        and seed.get("productionManagerGrant") is True and seed.get("managerGrantFabricated") is False
    ):
        raise SystemExit("The actual downloaded attachment bytes or real server grant were not verified.")
    return proof


def prepare() -> None:
    request = read_request()
    metadata = json.loads(capture(["gh", "api", "repos/" + REPOSITORY]))
    if metadata["private"] is not True:
        raise SystemExit("This delivery is authorized only inside the existing private repository.")
    successful_run(request["buildRun"], request["sourceCommit"], "school723-android.yml")
    successful_run(request["capacityRun"], request["sourceCommit"], "school723-capacity.yml")
    download(request["buildRun"], "School-723-detached-signing-inputs", SIGNING)
    if sha(SIGNING / "ANDROID723_SIGNING_INPUT_REPORT.json") != request["signingReportSha256"]:
        raise SystemExit("The input signing report differs from the locally approved bytes.")
    report = json.loads((SIGNING / "ANDROID723_SIGNING_INPUT_REPORT.json").read_text())
    if not (
        report["buildCommit"] == request["sourceCommit"]
        and report["buildRun"] == request["buildRun"]
        and report["applicationTree"] == request["applicationTree"]
        and report["versionCode"] == 723
        and report["versionName"] == "13.10.531"
        and report["deliverySigned"] is False
        and report["ownerPrivateKeyUsed"] is False
        and report["expectedOwnerCertificateSha256"] == CERTIFICATE
        and report["files"] == request["files"]
    ):
        raise SystemExit("Signing inputs do not belong to the expected source and build.")
    for name, expected in request["files"].items():
        if Path(name).name != name or not re.fullmatch(r"[a-f0-9]{64}", expected):
            raise SystemExit("Invalid input filename or checksum.")
        if sha(SIGNING / name) != expected:
            raise SystemExit("A signing input was changed: " + name)
    if sha(SIGNING / "request723.json") != request["requestSha256"]:
        raise SystemExit("The original signing request differs.")
    write(SIGNING / "owner-signatures723.json", request["signatures"])
    proof_root = TEMP / "build-proof723"
    download(request["buildRun"], "School-723-Android-device-proof", proof_root / "android")
    application = check_application_proof(proof_root / "android/proof/APPLICATION723_DEVICE.json", "qa")
    check_large_school_proofs(proof_root / "android/proof", application["apkSha256"])
    download(request["buildRun"], "School-724-Android-first-download-proof", proof_root / "first-download")
    first_download = check_first_download_proof(proof_root / "first-download/proof", request)
    for artifact, folder in (
        ("School-723-capacity-quick-Linux", "quick-linux"),
        ("School-723-capacity-quick-Windows", "quick-windows"),
        ("School-723-real-five-gib-transport-only", "transport-only"),
        ("School-723-real-500mib-native-school-restore", "native-school"),
        ("School-723-real-five-gib-native-school", "native-five-gib-school"),
        ("School-723-real-gib-encrypted-import", "native-encrypted-import"),
        ("School-723-Windows-application-compile", "windows-compile"),
    ):
        download(request["capacityRun"], artifact, proof_root / folder)
    download(request["buildRun"], "School-723-SyncApi-owner-files", DELIVERY)
    server = json.loads((DELIVERY / "SYNC723-PACKAGE-REPORT.json").read_text())
    if server.get("sourceCommit") != request["sourceCommit"] or server.get("sha256") != first_download["serverPackageSha256"] or server.get("backendSha256") != first_download["backendSha256"]:
        raise SystemExit("The first-download device gate did not use this exact compatible SyncApi package.")
    DELIVERY.mkdir(parents=True, exist_ok=True)
    with ZipFile(DELIVERY / "School-723-test-evidence.zip", "w", ZIP_DEFLATED) as archive:
        for path in sorted(proof_root.rglob("*")):
            if path.is_file():
                archive.write(path, path.relative_to(proof_root).as_posix())
    with Path(os.environ["GITHUB_OUTPUT"]).open("a") as output:
        output.write("source=" + request["sourceCommit"] + "\n")
        output.write("build_run=" + str(request["buildRun"]) + "\n")
        output.write("capacity_run=" + str(request["capacityRun"]) + "\n")
    print("Exact source, successful Android and capacity runs, and measured device proofs verified.")


def inventory() -> list[dict]:
    files = []
    for path in sorted(DELIVERY.iterdir()):
        if path.is_file() and path.name not in {"DELIVERY723.json", "SHA256SUMS723.txt", "DOWNLOAD_LINKS723.json"}:
            files.append({"name": path.name, "size": path.stat().st_size, "sha256": sha(path)})
    return files


def checksums(files: list[dict]) -> None:
    (DELIVERY / "SHA256SUMS723.txt").write_text("".join(item["sha256"] + "  " + item["name"] + "\n" for item in files))


def finish() -> None:
    request = read_request()
    first_download = json.loads((TEMP / "build-proof723/first-download/proof/FIRST_DOWNLOAD724.json").read_text())
    files = inventory()
    names = {item["name"] for item in files}
    if not {"SchoolManagement-13.10.531-723-SIGNED.apk", "SchoolManagement-13.10.531-723-PLAY-SIGNED.aab", "School-723-test-evidence.zip"} <= names:
        raise SystemExit("The final Android packages or their test evidence are missing.")
    checksums(files)
    report = {
        "versionCode": 723, "versionName": "13.10.531",
        "applicationId": "com.alhumairi.schoolmanagement",
        "sourceCommit": request["sourceCommit"], "applicationTree": request["applicationTree"],
        "buildRun": request["buildRun"], "capacityRun": request["capacityRun"],
        "ownerCertificateSha256": CERTIFICATE,
        "apkV2AndV3Verified": True, "aabJarSignatureVerified": True, "aabBundletoolValidated": True,
        "privateOwnerKeyUsedInCi": False, "exactSignedApkDevicePassed": False,
        "fiveGiBTransportProofIsNotSchoolUiCapacityProof": True,
        "androidVerification": {"platform": "API 35 x86_64 emulator", "schoolAboveOneGiB": True,
                                "fiveGiBSchoolTested": False, "authenticatedManagerUiEditsTested": True,
                                "firstAuthenticatedDownloadAboveOneGiB": True,
                                "firstDownloadAttachmentBytesVerified": first_download["durable"]["mediaBytesVerified"],
                                "firstDownloadAttachmentFilesVerified": first_download["durable"]["mediaFilesVerified"],
                                "realServerIssuedAdmission": True, "offlineColdOpenAndReloginTested": True},
        "capacityLimits": {"nativeStagedFirstDownloadWireBudgetBytes": 5 * 1024**3,
                           "nativeStagedFirstDownloadProjectionBudgetBytes": 32 * 1024**2,
                           "legacyBrowserFirstAuthenticatedDownloadBytes": 512 * 1024**2,
                           "fiveGiBAndroidFirstDownloadTested": False,
                           "mappedImportAndroid64Bytes": 1536 * 1024**2,
                           "mappedImportAboveOneGiBTestedOnAndroid": False,
                           "maximumLazyBodyReadBytes": 64 * 1024**2, "fiveGiBImportSupported": False},
        "physicalPhoneTested": False, "liveSchoolChanged": False, "playStoreUploaded": False,
        "files": files,
    }
    write(DELIVERY / "DELIVERY723.json", report)
    print("Original owner signatures and package formats verified; exact signed-device gate remains.")


def find_release(tag: str):
    for page in range(1, 11):
        releases = api("releases?per_page=100&page=" + str(page))
        matches = [item for item in releases if item["tag_name"] == tag]
        if len(matches) > 1:
            raise SystemExit("Ambiguous release; no asset will be overwritten.")
        if matches:
            return matches[0]
        if len(releases) < 100:
            return None
    raise SystemExit("Release listing is incomplete; refusing to create a duplicate.")


def publish() -> None:
    request = read_request()
    metadata = json.loads(capture(["gh", "api", "repos/" + REPOSITORY]))
    if metadata["private"] is not True:
        raise SystemExit("This delivery is authorized only inside the existing private repository.")
    successful_run(request["buildRun"], request["sourceCommit"], "school723-android.yml")
    successful_run(request["capacityRun"], request["sourceCommit"], "school723-capacity.yml")
    report_path = DELIVERY / "DELIVERY723.json"
    report = json.loads(report_path.read_text())
    if report["sourceCommit"] != request["sourceCommit"] or report["ownerCertificateSha256"] != CERTIFICATE:
        raise SystemExit("Delivery report belongs to a different source or signing identity.")
    for item in report["files"]:
        path = DELIVERY / item["name"]
        if Path(item["name"]).name != item["name"] or sha(path) != item["sha256"] or path.stat().st_size != item["size"]:
            raise SystemExit("A delivery file differs from its verified report.")
    device_directory = TEMP / "signed-device-proof723"
    device = check_application_proof(device_directory / "proof/APPLICATION723_DEVICE.json", "signed")
    apk = DELIVERY / "SchoolManagement-13.10.531-723-SIGNED.apk"
    if device["apkSha256"] != sha(apk) or device["previousVersionCode"] != 715:
        raise SystemExit("The signed device check did not test these exact APK bytes.")
    if (device_directory / "diagnostics/exit-code.txt").read_text().strip() != "0":
        raise SystemExit("The exact signed APK test exited unsuccessfully.")
    with ZipFile(DELIVERY / "School-723-original-signed-device-evidence.zip", "w", ZIP_DEFLATED) as archive:
        for path in sorted(device_directory.rglob("*")):
            if path.is_file():
                archive.write(path, path.relative_to(device_directory).as_posix())
    report["exactSignedApkDevicePassed"] = True
    report["exactSignedApkDevice"] = device
    report["deliveryRun"] = int(os.environ["GITHUB_RUN_ID"])
    report["files"] = inventory()
    write(report_path, report)
    checksums(report["files"])
    tag = "school-723-large-data-" + request["sourceCommit"][:8]
    notes = TEMP / "school723-release-notes.md"
    notes.write_text(
        "# School Management 723 (13.10.531)\n\n"
        "APK and Google Play upload AAB use the original owner certificate and application ID. "
        "The exact signed APK passed fresh launch, cold restart, and an in-place update from the original signed 715 APK, with its private application data retained.\n\n"
        "Startup identity protection and lazy attachment loading are verified against the committed source. "
        "Measured Android school capacity and cold-reopen results are in School-723-test-evidence.zip; "
        "Android checks use an API 35 x86_64 emulator with a real local school above 1 GiB, and a separate first download above 1 GiB "
        "from the actual SyncApi/PostgreSQL service through normal hosted setup and server-issued manager admission. "
        "The downloaded school passed a normal manager settings edit, offline cold restarts and offline credential login, with all 16,640 attachment hashes verified. "
        "The 5 GiB SQLite and encrypted transport checks ran on Linux; a 5 GiB Android school is not claimed. "
        "No physical phone or live school has been modified by this build.\n\n"
        "Android's first manager download uses a native staged SQLite path with a 5 GiB decoded row-JSON budget and a separate 32 MiB UI projection budget; "
        "its measured Android result is above 1 GiB, not 5 GiB. The legacy browser collector retains its 512 MiB limit. "
        "The separate mapped import path allows up to 1536 MiB on 64-bit Android, "
        "but its >1 GiB import proof is a native Linux test, not an Android import measurement. Individual lazy body reads are bounded at 64 MiB; "
        "5 GiB import is unsupported.\n\n"
        "Source: " + request["sourceCommit"] + "\n\n"
        "Build: https://github.com/" + REPOSITORY + "/actions/runs/" + str(request["buildRun"]) + "\n\n"
        "Capacity verification: https://github.com/" + REPOSITORY + "/actions/runs/" + str(request["capacityRun"]) + "\n\n"
        "التطبيق723 موقّع بهوية التطبيق الأصلية. ثبّت التحديث فوق النسخة الحالية للمحافظة على بياناتها. "
        "أُثبت فتح مدرسة محلية تتجاوز 1 GiB وحفظها، وتنزيل مدرسة أخرى تتجاوز 1 GiB لأول مرة من خادم فعلي على محاكي أندرويد. "
        "نجح حفظ تعديل المدير وإعادة الفتح وتسجيل الدخول دون اتصال، مع التحقق من بصمات جميع المرفقات. "
        "اختبار 5 GiB للتخزين على لينكس منفصل؛ لم يُثبت تنزيل أو استيراد 5 GiB على الهاتف. "
        "تقرير الاختبارات يوضح الحدود. المستودع خاص ويلزم حساب GitHub المخوّل لتنزيل الملفات.\n"
    )
    release = find_release(tag)
    if release is None:
        run(["gh", "release", "create", tag, "--repo", REPOSITORY, "--target", request["sourceCommit"],
             "--title", "School Management 723 — large-school startup and storage", "--notes-file", str(notes),
             "--draft", "--prerelease", "--latest=false"])
        for _ in range(6):
            release = find_release(tag)
            if release is not None:
                break
            time.sleep(2)
    if release is None or release["target_commitish"] != request["sourceCommit"] or release["prerelease"] is not True:
        raise SystemExit("An existing release has a different source or status; refusing to change it.")
    assets = {item["name"]: item for item in api("releases/" + str(release["id"]) + "/assets?per_page=100")}
    uploaded = []
    for path in sorted(DELIVERY.iterdir()):
        if not path.is_file() or path.name == "DOWNLOAD_LINKS723.json":
            continue
        expected = sha(path)
        existing = assets.get(path.name)
        if existing:
            if existing["size"] != path.stat().st_size or existing.get("digest") not in (None, "sha256:" + expected):
                raise SystemExit("Refusing to overwrite an existing different release asset: " + path.name)
        else:
            run(["gh", "release", "upload", tag, str(path), "--repo", REPOSITORY])
        uploaded.append({"name": path.name, "size": path.stat().st_size, "sha256": expected})
    assets = {item["name"]: item for item in api("releases/" + str(release["id"]) + "/assets?per_page=100")}
    for item in uploaded:
        asset = assets[item["name"]]
        downloaded = TEMP / "verify-school723-asset.tmp"
        with downloaded.open("wb") as stream:
            run(["gh", "api", "repos/" + REPOSITORY + "/releases/assets/" + str(asset["id"]),
                 "-H", "Accept: application/octet-stream"], stdout=stream)
        if sha(downloaded) != item["sha256"] or downloaded.stat().st_size != item["size"]:
            raise SystemExit("Actual release download verification failed: " + item["name"])
        downloaded.unlink()
        item["assetId"] = asset["id"]
        item["actualDownloadVerified"] = True
    if release["draft"]:
        run(["gh", "release", "edit", tag, "--repo", REPOSITORY, "--draft=false", "--prerelease", "--latest=false"])
    release = api("releases/tags/" + tag)
    ref = api("git/ref/tags/" + tag)
    if release["draft"] or ref["object"]["type"] != "commit" or ref["object"]["sha"] != request["sourceCommit"]:
        raise SystemExit("The final private release tag differs from its verified source.")
    final_assets = {item["name"]: item for item in api("releases/" + str(release["id"]) + "/assets?per_page=100")}
    for item in uploaded:
        asset = final_assets[item["name"]]
        expected_url = "https://github.com/" + REPOSITORY + "/releases/download/" + tag + "/" + item["name"]
        if asset["id"] != item["assetId"] or asset["browser_download_url"] != expected_url:
            raise SystemExit("The stable asset URL does not identify the verified download.")
        item["downloadUrl"] = expected_url
    links = {"tag": tag, "sourceCommit": request["sourceCommit"], "releaseUrl": release["html_url"],
             "privateRepository": True, "requiresAuthorizedGitHubSignIn": True, "files": uploaded}
    write(DELIVERY / "DOWNLOAD_LINKS723.json", links)
    print(json.dumps(links, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    modes = {"prepare": prepare, "finish": finish, "publish": publish}
    if len(sys.argv) != 2 or sys.argv[1] not in modes:
        raise SystemExit("Usage: verify-delivery.py prepare|finish|publish")
    modes[sys.argv[1]]()
