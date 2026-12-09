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
import http.client
import json
import os
from pathlib import Path
import re
import shutil
import socket
import stat
import subprocess
import threading
import time
import urllib.parse
import zipfile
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


TRANSFER_ROUTE = "verified-saved-apk-transfer-v1"
TRANSFER_BRANCH = "transfer/734-baseline-20261209"
TRANSFER_WORKFLOW = ".github/workflows/baseline734-transfer-receiver.yml"
TRANSFER_RECEIPT = "baseline-transfer-receipt.json"
TRANSFER_ARCHIVE = "owner734-baseline-transfer.zip"


def checked_transfer_pin(pin):
    """Only a committed, complete, explicitly selected transfer can replace retrieval."""
    required = {"format", "route", "repository", "repositoryId", "run", "attempt",
        "sourceCommit", "branch", "workflow", "artifactId", "artifactName",
        "archiveBytes", "archiveSha256", "receiptSha256"}
    require(isinstance(pin, dict) and set(pin) == required, "Incomplete baseline transfer pin")
    for key, expected in (("format", 1), ("route", TRANSFER_ROUTE),
            ("repository", REPOSITORY), ("repositoryId", REPOSITORY_ID),
            ("branch", TRANSFER_BRANCH), ("workflow", TRANSFER_WORKFLOW)):
        require(type(pin[key]) is type(expected) and pin[key] == expected,
                "Unexpected baseline transfer identity: " + key)
    for key in ("run", "attempt", "artifactId", "archiveBytes"):
        require(type(pin[key]) is int and pin[key] > 0, "Invalid baseline transfer pin: " + key)
    require(pin["archiveBytes"] <= BASELINE_BYTES + 1024 * 1024, "Baseline transfer archive is unexpectedly large")
    for key, length in (("sourceCommit", 40), ("archiveSha256", 64), ("receiptSha256", 64)):
        require(isinstance(pin[key], str) and re.fullmatch(r"[a-f0-9]{%d}" % length, pin[key]),
                "Invalid baseline transfer digest: " + key)
    require(pin["artifactName"] == f"School-732-Android-Baseline-Verified-{pin['run']}-{pin['attempt']}",
            "Unexpected baseline transfer artifact name")
    return pin


def read_baseline_transfer_pin():
    path = ROOT / ".github/school734/baseline-transfer-734.json"
    # Missing preserves the historical route. Malformed/present never falls back.
    return checked_transfer_pin(json.loads(path.read_text())) if path.exists() else None


def transfer_baseline_identity(pin):
    return {**baseline_identity(), "retrieval": {
        "route": TRANSFER_ROUTE, "transfer": checked_transfer_pin(pin),
        "recoveredSavedFileCopy": True, "historicalOriginLiveReverified": False,
        "originalAssemblyManifestRecovered": False, "baselineProductionCertified": False}}


def active_baseline_identity():
    pin = read_baseline_transfer_pin()
    return transfer_baseline_identity(pin) if pin is not None else baseline_identity()


def checked_transfer_run(pin, run, artifacts):
    checked_transfer_pin(pin)
    for key, expected in (("id", pin["run"]), ("run_attempt", pin["attempt"]),
            ("head_sha", pin["sourceCommit"]), ("head_branch", pin["branch"]),
            ("event", "push"), ("status", "completed"), ("conclusion", "success")):
        require(type(run.get(key)) is type(expected) and run[key] == expected,
                "Baseline transfer run differs: " + key)
    require(run.get("path", "").split("@")[0] == pin["workflow"], "Baseline transfer workflow differs")
    require(run.get("repository", {}).get("full_name") == REPOSITORY
            and type(run.get("repository", {}).get("id")) is int
            and run["repository"]["id"] == REPOSITORY_ID
            and type(run.get("head_repository", {}).get("id")) is int
            and run["head_repository"]["id"] == REPOSITORY_ID, "Baseline transfer repository differs")
    rows = artifacts.get("artifacts")
    require(isinstance(rows, list) and type(artifacts.get("total_count")) is int
            and artifacts["total_count"] == len(rows), "Incomplete baseline transfer artifact metadata")
    matching = [row for row in rows if row.get("name") == pin["artifactName"]]
    require(len(matching) == 1, "Missing or ambiguous baseline transfer artifact")
    artifact = matching[0]
    require(type(artifact.get("id")) is int and artifact["id"] == pin["artifactId"]
            and artifact.get("expired") is False
            and type(artifact.get("size_in_bytes")) is int
            and artifact["size_in_bytes"] == pin["archiveBytes"]
            and artifact.get("digest") == "sha256:" + pin["archiveSha256"],
            "Baseline transfer artifact differs or has expired")
    origin = artifact.get("workflow_run", {})
    for key, expected in (("id", pin["run"]), ("head_sha", pin["sourceCommit"]),
            ("head_branch", pin["branch"]), ("repository_id", REPOSITORY_ID),
            ("head_repository_id", REPOSITORY_ID)):
        require(type(origin.get(key)) is type(expected) and origin[key] == expected,
                "Baseline transfer artifact origin differs: " + key)
    return transfer_baseline_identity(pin)


def checked_transfer_receipt(pin, receipt):
    checked_transfer_pin(pin)
    require(isinstance(receipt, dict), "Baseline transfer receipt is not an object")
    for key, expected in (("transferVerified", True), ("recoveredSavedFileCopy", True),
            ("applicationRebuilt", False), ("release734AcceptanceClaimed", False),
            ("appSigningKeyUsed", False), ("historicalOriginLiveReverified", False),
            ("originalAssemblyManifestRecovered", False), ("baselineProductionCertified", False),
            ("verifiedFileName", BASELINE_NAME), ("verifiedBytes", BASELINE_BYTES),
            ("verifiedSha256", BASELINE_SHA),
            ("sourceKind", "recovered-saved-file-copy"),
            ("sourceTransport", "verified-git-chunks")):
        require(type(receipt.get(key)) is type(expected) and receipt[key] == expected,
                "Baseline recovery receipt differs: " + key)
    require(receipt.get("savedFile") == {"kind": "user-saved-file", "name": BASELINE_NAME, "versionId": "2"},
            "Baseline saved-file provenance differs")
    historical = {"repository": BASELINE_REPOSITORY, "repositoryId": BASELINE_REPOSITORY_ID,
        "runId": BASELINE_RUN, "artifactId": BASELINE_ARTIFACT, "archiveBytes": BASELINE_ARCHIVE_BYTES,
        "archiveSha256": BASELINE_ARCHIVE_SHA, "liveReverified": False}
    require(json.dumps(receipt.get("historicalOriginRecordedPins"), sort_keys=True)
            == json.dumps(historical, sort_keys=True), "Historical baseline origin was relabeled")
    receiver = receipt.get("receiver", {})
    for key, expected in (("repository", REPOSITORY), ("repositoryId", REPOSITORY_ID),
            ("branch", pin["branch"]), ("workflowCommit", pin["sourceCommit"]),
            ("runId", pin["run"]), ("runAttempt", pin["attempt"])):
        require(type(receiver.get(key)) is type(expected) and receiver[key] == expected,
                "Baseline receiver provenance differs: " + key)
    require(type(receipt.get("verifiedAtEpoch")) is int and receipt["verifiedAtEpoch"] > 0,
            "Invalid baseline transfer verification timestamp")
    return receipt


def verify_transfer_archive(pin, archive):
    checked_transfer_pin(pin)
    require(archive.is_file() and archive.stat().st_size == pin["archiveBytes"]
            and file_sha(archive) == pin["archiveSha256"], "Baseline transfer archive bytes differ")
    with zipfile.ZipFile(archive) as package:
        entries = package.infolist()
        require(len(entries) == 2 and {entry.filename for entry in entries} == {BASELINE_NAME, TRANSFER_RECEIPT}
                and all(not entry.is_dir() and not stat.S_ISLNK(entry.external_attr >> 16) for entry in entries),
                "Baseline transfer archive membership differs")
        require(package.getinfo(BASELINE_NAME).file_size == BASELINE_BYTES
                and 0 < package.getinfo(TRANSFER_RECEIPT).file_size <= 32768, "Baseline transfer member size differs")
        with package.open(BASELINE_NAME) as source:
            require(hashlib.file_digest(source, "sha256").hexdigest() == BASELINE_SHA,
                    "Transferred baseline APK differs from the original exact hash")
        raw = package.read(TRANSFER_RECEIPT)
        require(hashlib.sha256(raw).hexdigest() == pin["receiptSha256"], "Baseline transfer receipt bytes differ")
        return checked_transfer_receipt(pin, json.loads(raw))


TRANSFER_DOWNLOAD_SECONDS = 300
TRANSFER_MAX_REDIRECTS = 5


class _TransferDownloadError(ValueError):
    """Only fixed, nonsecret diagnostics may be raised with this type."""


def _transfer_require(condition, message):
    if not condition:
        raise _TransferDownloadError(message)


class _TransferDeadline:
    def __init__(self, seconds):
        self.expires = time.monotonic() + seconds
        self.sockets = set()
        self.lock = threading.Lock()
        # A hard stop also interrupts a trickling HTTP header or chunk-header
        # read, where a socket inactivity timeout alone can keep restarting.
        self.timer = threading.Timer(seconds, self.interrupt)
        self.timer.daemon = True
        self.timer.start()

    def remaining(self):
        remaining = self.expires - time.monotonic()
        _transfer_require(remaining > 0, "Pinned baseline transfer download exceeded its deadline")
        return remaining

    def track(self, sock):
        with self.lock:
            self.sockets.add(sock)
        self.limit(sock)

    def limit(self, sock):
        sock.settimeout(self.remaining())

    def interrupt(self):
        with self.lock:
            sockets = tuple(self.sockets)
        for sock in sockets:
            try:
                sock.shutdown(socket.SHUT_RDWR)
            except OSError:
                pass  # An earlier redirect's connection may already be closed.

    def close(self):
        self.timer.cancel()


def _transfer_https_url(url):
    _transfer_require(isinstance(url, str) and 0 < len(url) <= 16384
        and all(32 < ord(character) < 127 for character in url) and "\\" not in url,
        "Invalid transfer archive redirect")
    parsed = urllib.parse.urlsplit(url)
    _transfer_require(parsed.scheme == "https" and parsed.hostname
        and parsed.username is None and parsed.password is None
        and parsed.port in (None, 443) and not parsed.fragment,
        "Transfer archive redirects must stay on HTTPS without credentials")
    return parsed


def _transfer_https_request(url, headers, deadline):
    # http.client never follows redirects automatically. Each storage hop is
    # checked here before a connection is opened, with its own fresh headers.
    parsed = _transfer_https_url(url)
    connection = http.client.HTTPSConnection(parsed.hostname, port=443, timeout=deadline.remaining())
    response = None
    try:
        connection.connect()
        sock = connection.sock
        deadline.track(sock)
        target = urllib.parse.urlunsplit(("", "", parsed.path or "/", parsed.query, ""))
        deadline.limit(sock)
        connection.request("GET", target, headers=headers)
        deadline.limit(sock)
        response = connection.getresponse()
        deadline.remaining()
        return connection, sock, response
    except Exception:
        if response is not None:
            response.close()
        connection.close()
        raise


def download_transfer_archive(pin, destination):
    """Bound the entire transfer; authenticate only GitHub's initial API hop."""
    checked_transfer_pin(pin)
    token = os.environ.get("GH_TOKEN")
    require(token, "GitHub Actions read token is unavailable")
    deadline = _TransferDeadline(TRANSFER_DOWNLOAD_SECONDS)
    created = succeeded = False
    try:
        connection, _, response = _transfer_https_request(
            f"https://api.github.com/repos/{REPOSITORY}/actions/artifacts/{pin['artifactId']}/zip",
            {"Authorization": "Bearer " + token, "Accept": "application/vnd.github+json",
             "User-Agent": "school734-baseline-verification", "X-GitHub-Api-Version": "2022-11-28"}, deadline)
        try:
            _transfer_require(response.status == 302, "GitHub did not provide the pinned transfer archive")
            location = response.getheader("Location", "")
            _transfer_https_url(location)
        finally:
            response.close()
            connection.close()
        del token
        for redirect in range(TRANSFER_MAX_REDIRECTS + 1):
            connection, sock, response = _transfer_https_request(location,
                {"User-Agent": "school734-baseline-verification", "Accept-Encoding": "identity"}, deadline)
            try:
                if response.status in (301, 302, 303, 307, 308):
                    _transfer_require(redirect < TRANSFER_MAX_REDIRECTS, "Too many transfer archive redirects")
                    target = response.getheader("Location", "")
                    _transfer_require(target, "Transfer archive redirect has no location")
                    location = urllib.parse.urljoin(location, target)
                    _transfer_https_url(location)
                    continue
                _transfer_require(response.status == 200, "Transfer archive storage response failed")
                length = response.getheader("Content-Length")
                _transfer_require(length is None or length == str(pin["archiveBytes"]),
                    "Transfer archive content length differs from its pin")
                size = 0
                with destination.open("xb") as output:
                    created = True
                    while True:
                        deadline.limit(sock)
                        # read1 performs at most one underlying data read. The
                        # deadline timer also covers chunk/header parsing.
                        block = response.read1(min(1024 * 1024, pin["archiveBytes"] - size + 1))
                        deadline.remaining()
                        if not block:
                            break
                        size += len(block)
                        _transfer_require(size <= pin["archiveBytes"], "Transfer archive exceeds its pinned size")
                        output.write(block)
                        if length is not None and size == pin["archiveBytes"]:
                            break  # A complete Content-Length body may close its socket here.
                    _transfer_require(size == pin["archiveBytes"], "Transfer archive is truncated")
                succeeded = True
                return
            finally:
                response.close()
                connection.close()
    except _TransferDownloadError:
        raise
    except Exception:
        # Do not expose API authorization or signed storage URLs in failures.
        if time.monotonic() >= deadline.expires:
            raise _TransferDownloadError("Pinned baseline transfer download exceeded its deadline") from None
        raise _TransferDownloadError("Pinned baseline transfer archive download failed") from None
    finally:
        deadline.close()
        if created and not succeeded:
            destination.unlink(missing_ok=True)



def retrieve_baseline():
    pin = read_baseline_transfer_pin()
    require(pin is not None, "An explicit verified transfer pin is required")
    temp = Path(os.environ["RUNNER_TEMP"])
    archive = temp / TRANSFER_ARCHIVE
    download_transfer_archive(pin, archive)
    receipt = verify_transfer_archive(pin, archive)
    destination = temp / "owner734-baseline"
    destination.mkdir(exist_ok=False)
    with zipfile.ZipFile(archive) as package:
        for name in (BASELINE_NAME, TRANSFER_RECEIPT):
            with package.open(name) as source, (destination / name).open("xb") as output:
                shutil.copyfileobj(source, output)
    (temp / "owner734-proof/BASELINE_TRANSFER_VERIFICATION.json").write_text(json.dumps({
        "archiveSha256": file_sha(archive), "archiveBytes": archive.stat().st_size,
        "exactArchiveVerified": True, "exactApkVerified": True,
        "baseline": transfer_baseline_identity(pin), "receipt": receipt}, indent=2) + "\n")


def checked_baseline_manifest(badging):
    lines = [line for line in badging.splitlines() if line.startswith("package:")]
    require(len(lines) == 1, "Baseline APK manifest package is ambiguous")
    fields = re.findall(r"\b(name|versionCode|versionName)='([^']*)'", lines[0])
    require(len(fields) == 3 and dict(fields) == {"name": PACKAGE,
        "versionCode": str(BASELINE_VERSION), "versionName": BASELINE_DISPLAY}, "Baseline APK package or version differs")


def verify_baseline_manifest(apk, out):
    tool = shutil.which("aapt2")
    if tool is None:
        sdk = os.environ.get("ANDROID_SDK_ROOT") or os.environ.get("ANDROID_HOME")
        candidates = sorted(Path(sdk).glob("build-tools/*/aapt2")) if sdk else []
        candidates = [path for path in candidates if path.is_file() and os.access(path, os.X_OK)]
        require(candidates, "Android manifest inspection tool is unavailable")
        tool = str(candidates[-1])
    badging = subprocess.check_output([tool, "dump", "badging", str(apk)], text=True, timeout=60)
    checked_baseline_manifest(badging)
    (out / "BASELINE_MANIFEST.txt").write_text(badging)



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
    transfer = read_baseline_transfer_pin()
    baseline_repository = transfer['repository'] if transfer is not None else BASELINE_REPOSITORY
    baseline_run_id = transfer['run'] if transfer is not None else BASELINE_RUN
    baseline_base = 'repos/' + baseline_repository + '/actions/runs/' + str(baseline_run_id)
    baseline_run = json.loads(subprocess.check_output(['gh', 'api', baseline_base], text=True, timeout=60))
    artifacts = json.loads(subprocess.check_output(['gh', 'api', baseline_base + '/artifacts?per_page=100'], text=True, timeout=60))
    baseline = (checked_transfer_run(transfer, baseline_run, artifacts) if transfer is not None
                else checked_baseline_run(baseline_run, artifacts))
    proof = Path(os.environ['RUNNER_TEMP']) / 'owner734-proof'
    proof.mkdir(exist_ok=True)
    (proof / 'SOURCE_GATES734.json').write_text(json.dumps({'buildRun': request['buildRun'],
        'sourceCommit': request['sourceCommit'], 'allSourceGatesPassed': True, 'jobs': verified}, indent=2) + '\n')
    (proof / 'BASELINE_QA_PIN734.json').write_text(json.dumps(baseline, indent=2) + '\n')
    values = {"build_repository": REPOSITORY, "build_run": str(request["buildRun"]),
              "artifact_name": f"School-734-detached-signing-inputs-{request['buildRun']}",
              "baseline_repository": baseline_repository, "baseline_run": str(baseline_run_id),
              "baseline_artifact_name": transfer['artifactName'] if transfer is not None else BASELINE_ARTIFACT_NAME,
              "baseline_route": TRANSFER_ROUTE if transfer is not None else "original-qa-artifact"}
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
    transfer = read_baseline_transfer_pin()
    if transfer is None:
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
    else:
        verify_transfer_archive(transfer, temp / TRANSFER_ARCHIVE)
        receipt_file = temp / "owner734-baseline" / TRANSFER_RECEIPT
        require(file_sha(receipt_file) == transfer["receiptSha256"], "Extracted baseline transfer receipt differs")
        checked_transfer_receipt(transfer, json.loads(receipt_file.read_text()))
        verify_baseline_manifest(previous[0], out)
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
    report = {"format": 1, "completed": False, "sourceCommit": request["sourceCommit"], "applicationTree": request["applicationTree"], "packageName": PACKAGE, "ownerCertificateSha256": CERT, "schoolDataVolumeTestedHere": False, "authenticatedSchoolSessionTested": False, "tabNavigationTested": False, "baseline": active_baseline_identity(), "baselineProductionCertified": False}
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
            "baseline": active_baseline_identity(), "baselineProductionCertified": False,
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
    parser.add_argument("command", choices=("prepare", "retrieve-baseline", "run"))
    parser.add_argument("--github-output", type=Path)
    args = parser.parse_args()
    if args.command == "prepare":
        require(args.github_output is not None, "A GitHub output file is required")
        prepare(args.github_output)
    elif args.command == "retrieve-baseline":
        retrieve_baseline()
    else:
        run()


if __name__ == "__main__":
    main()
