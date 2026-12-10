"""The test IDs/digests below are synthetic; no production transfer pins are supplied."""
import copy
import hashlib
import io
import json
from pathlib import Path
import tempfile
import threading
import time
import socket
import traceback
import unittest
from unittest import mock
import zipfile

from test_owner737 import OWNER, fixture, source_status


def transfer_pin():
    return {"format": 1, "route": OWNER.TRANSFER_ROUTE, "repository": OWNER.REPOSITORY,
        "repositoryId": OWNER.REPOSITORY_ID, "run": 9001, "attempt": 1,
        "sourceCommit": "1" * 40, "branch": OWNER.TRANSFER_BRANCH,
        "workflow": OWNER.TRANSFER_WORKFLOW, "artifactId": 9002,
        "artifactName": "School-732-Android-Baseline-Verified-9001-1",
        "archiveBytes": 100, "archiveSha256": "2" * 64, "receiptSha256": "3" * 64}


def transfer_status(pin):
    run = {"id": pin["run"], "run_attempt": pin["attempt"], "head_sha": pin["sourceCommit"],
        "head_branch": pin["branch"], "path": pin["workflow"], "event": "push",
        "status": "completed", "conclusion": "success",
        "repository": {"full_name": OWNER.REPOSITORY, "id": OWNER.REPOSITORY_ID},
        "head_repository": {"id": OWNER.REPOSITORY_ID}}
    artifact = {"id": pin["artifactId"], "name": pin["artifactName"], "expired": False,
        "size_in_bytes": pin["archiveBytes"], "digest": "sha256:" + pin["archiveSha256"],
        "workflow_run": {"id": pin["run"], "head_sha": pin["sourceCommit"], "head_branch": pin["branch"],
            "repository_id": OWNER.REPOSITORY_ID, "head_repository_id": OWNER.REPOSITORY_ID}}
    return run, {"total_count": 1, "artifacts": [artifact]}


def transfer_receipt(pin):
    return {"receiver": {"repository": OWNER.REPOSITORY, "repositoryId": OWNER.REPOSITORY_ID,
            "branch": pin["branch"], "workflowCommit": pin["sourceCommit"],
            "runId": pin["run"], "runAttempt": pin["attempt"]},
        "sourceKind": "recovered-saved-file-copy", "sourceTransport": "verified-git-chunks",
        "verifiedFileName": OWNER.BASELINE_NAME, "verifiedBytes": OWNER.BASELINE_BYTES,
        "verifiedSha256": OWNER.BASELINE_SHA, "verifiedAtEpoch": 1796832000,
        "transferVerified": True, "recoveredSavedFileCopy": True,
        "historicalOriginLiveReverified": False, "originalAssemblyManifestRecovered": False,
        "baselineProductionCertified": False, "applicationRebuilt": False,
        "release734AcceptanceClaimed": False, "appSigningKeyUsed": False,
        "savedFile": {"kind": "user-saved-file", "name": OWNER.BASELINE_NAME, "versionId": "2"},
        "historicalOriginRecordedPins": {"repository": OWNER.BASELINE_REPOSITORY,
            "repositoryId": OWNER.BASELINE_REPOSITORY_ID, "runId": OWNER.BASELINE_RUN,
            "artifactId": OWNER.BASELINE_ARTIFACT, "archiveBytes": OWNER.BASELINE_ARCHIVE_BYTES,
            "archiveSha256": OWNER.BASELINE_ARCHIVE_SHA, "liveReverified": False}}


def archive_fixture(root, mode="good"):
    pin = transfer_pin()
    receipt = transfer_receipt(pin)
    payload = b"tampered" if mode == "apk" else b"original"
    if mode == "false-production-claim":
        receipt["baselineProductionCertified"] = True
    raw = (json.dumps(receipt, indent=2) + "\n").encode()
    archive = root / OWNER.TRANSFER_ARCHIVE
    with zipfile.ZipFile(archive, "w", compression=zipfile.ZIP_STORED) as package:
        name = "../" + OWNER.BASELINE_NAME if mode == "traversal" else OWNER.BASELINE_NAME
        if mode == "symlink":
            info = zipfile.ZipInfo(name)
            info.create_system = 3
            info.external_attr = 0o120777 << 16
            package.writestr(info, payload)
        else:
            package.writestr(name, payload)
        if mode != "missing-receipt":
            package.writestr(OWNER.TRANSFER_RECEIPT, raw)
        if mode == "extra-file":
            package.writestr("SIGNED_CANDIDATES.json", "{}")
    pin.update(archiveBytes=archive.stat().st_size, archiveSha256=OWNER.file_sha(archive),
               receiptSha256=hashlib.sha256(raw).hexdigest())
    return pin, archive, receipt


def write_candidates(root, request):
    signed = root / "owner737-signed"
    signed.mkdir()
    payload = b"candidate"
    proof = {key: request[key] for key in ("sourceCommit", "applicationTree", "buildRun",
        "versionCode", "versionName", "ownerCertificateSha256")}
    proof.update(applicationId=OWNER.PACKAGE, ownerSignaturesVerified=True,
                 exactCompiledPayloadPreserved=True, files=[])
    for name in (OWNER.APK_NAME, OWNER.AAB_NAME):
        (signed / name).write_bytes(payload)
        proof["files"].append({"name": name, "bytes": len(payload),
                              "sha256": hashlib.sha256(payload).hexdigest()})
    (signed / "SIGNED_CANDIDATES.json").write_text(json.dumps(proof))


def http_fixture(status, headers=None, body=b"", read_step=None, before_response=None, before_read=None):
    connection = mock.Mock()
    connection.sock = mock.Mock()
    response = mock.Mock()
    response.status = status
    headers = headers or {}
    response.getheader.side_effect = lambda name, default=None: headers.get(name, default)
    contents = io.BytesIO(body)
    def getresponse():
        if before_response is not None: before_response()
        return response
    def read1(limit):
        if before_read is not None: before_read()
        return contents.read(min(limit, read_step) if read_step is not None else limit)
    connection.getresponse.side_effect = getresponse
    response.read1.side_effect = read1
    return connection, response


class BaselineTransfer737Checks(unittest.TestCase):
    def test_route_is_explicit_and_placeholder_pins_cannot_activate_it(self):
        with tempfile.TemporaryDirectory() as directory, mock.patch.object(OWNER, "ROOT", Path(directory)):
            self.assertIsNone(OWNER.read_baseline_transfer_pin())
            path = Path(directory) / ".github/school734/baseline-transfer-734.json"
            path.parent.mkdir(parents=True)
            pin = transfer_pin()
            path.write_text(json.dumps(pin))
            self.assertEqual(OWNER.read_baseline_transfer_pin(), pin)
            pin["run"] = None
            path.write_text(json.dumps(pin))
            with self.assertRaises(ValueError):
                OWNER.read_baseline_transfer_pin()

    def test_pins_reject_missing_unknown_bool_foreign_and_unbound_values(self):
        for key, value in (("format", True), ("run", True), ("run", 0), ("attempt", None),
                ("artifactId", True), ("repository", OWNER.BASELINE_REPOSITORY),
                ("repositoryId", OWNER.BASELINE_REPOSITORY_ID), ("route", "ignore-baseline"),
                ("sourceCommit", "not-a-commit"), ("archiveSha256", "x" * 64),
                ("receiptSha256", None), ("archiveBytes", OWNER.BASELINE_BYTES + 1048577),
                ("branch", "main"), ("workflow", ".github/workflows/other.yml"),
                ("artifactName", "any-latest-baseline")):
            with self.subTest(field=key, value=value):
                pin = transfer_pin(); pin[key] = value
                with self.assertRaises(ValueError): OWNER.checked_transfer_pin(pin)
        for mutation in ("missing", "extra"):
            pin = transfer_pin()
            if mutation == "missing": del pin["receiptSha256"]
            else: pin["skipSignature"] = True
            with self.assertRaises(ValueError): OWNER.checked_transfer_pin(pin)

    def test_live_new_transfer_metadata_preserves_original_qa_identity(self):
        pin = transfer_pin(); run, artifacts = transfer_status(pin)
        identity = OWNER.checked_transfer_run(pin, run, artifacts)
        self.assertEqual(identity["repository"], OWNER.BASELINE_REPOSITORY)
        self.assertEqual(identity["artifactId"], OWNER.BASELINE_ARTIFACT)
        self.assertEqual(identity["archiveSha256"], OWNER.BASELINE_ARCHIVE_SHA)
        self.assertEqual(identity["retrieval"]["transfer"], pin)
        self.assertFalse(identity["baselineProductionCertified"])
        self.assertFalse(identity["retrieval"]["historicalOriginLiveReverified"])

    def test_transfer_run_requires_exact_successful_attempt_and_repository(self):
        for key, value in (("id", 9003), ("run_attempt", 2), ("run_attempt", True),
                ("head_sha", "f" * 40), ("head_branch", "main"), ("event", "pull_request"),
                ("path", ".github/workflows/other.yml"), ("status", "in_progress"),
                ("conclusion", "failure"), ("repository", {"full_name": OWNER.BASELINE_REPOSITORY,
                    "id": OWNER.BASELINE_REPOSITORY_ID}), ("head_repository", {"id": OWNER.BASELINE_REPOSITORY_ID})):
            with self.subTest(field=key):
                pin = transfer_pin(); run, artifacts = transfer_status(pin); run[key] = value
                with self.assertRaises(ValueError): OWNER.checked_transfer_run(pin, run, artifacts)

    def test_artifact_identity_digest_expiry_complete_listing_and_origin_are_required(self):
        for key, value in (("id", 9003), ("name", "foreign"), ("size_in_bytes", 1),
                ("digest", "sha256:" + "f" * 64), ("expired", True), ("workflow_run", {})):
            pin = transfer_pin(); run, artifacts = transfer_status(pin)
            artifacts["artifacts"][0][key] = value
            with self.assertRaises(ValueError): OWNER.checked_transfer_run(pin, run, artifacts)
        for mode in ("incomplete", "duplicate", "wrong-origin"):
            pin = transfer_pin(); run, artifacts = transfer_status(pin)
            if mode == "incomplete": artifacts["total_count"] = 2
            elif mode == "duplicate":
                artifacts["artifacts"].append(copy.deepcopy(artifacts["artifacts"][0])); artifacts["total_count"] = 2
            else: artifacts["artifacts"][0]["workflow_run"]["repository_id"] = OWNER.BASELINE_REPOSITORY_ID
            with self.assertRaises(ValueError): OWNER.checked_transfer_run(pin, run, artifacts)

    def test_receipt_cannot_invent_original_proof_or_certify_the_application(self):
        for key, value in (("transferVerified", False), ("transferVerified", 1),
                ("recoveredSavedFileCopy", False), ("applicationRebuilt", True),
                ("appSigningKeyUsed", True), ("baselineProductionCertified", True),
                ("release734AcceptanceClaimed", True), ("historicalOriginLiveReverified", True),
                ("originalAssemblyManifestRecovered", True), ("sourceTransport", "unverified-copy"),
                ("verifiedBytes", 1), ("verifiedSha256", "f" * 64), ("savedFile", {})):
            pin = transfer_pin(); receipt = transfer_receipt(pin); receipt[key] = value
            with self.assertRaises(ValueError): OWNER.checked_transfer_receipt(pin, receipt)
        pin = transfer_pin(); receipt = transfer_receipt(pin)
        receipt["historicalOriginRecordedPins"]["repository"] = OWNER.REPOSITORY
        with self.assertRaises(ValueError): OWNER.checked_transfer_receipt(pin, receipt)
        for key, value in (("runId", 9003), ("runAttempt", True), ("workflowCommit", "f" * 40),
                ("repositoryId", OWNER.BASELINE_REPOSITORY_ID), ("branch", "main")):
            receipt = transfer_receipt(pin); receipt["receiver"][key] = value
            with self.assertRaises(ValueError): OWNER.checked_transfer_receipt(pin, receipt)

    def test_real_zip_digest_membership_payload_and_receipt_are_independently_checked(self):
        digest = hashlib.sha256(b"original").hexdigest()
        with mock.patch.object(OWNER, "BASELINE_BYTES", 8), mock.patch.object(OWNER, "BASELINE_SHA", digest):
            for mode in ("good", "apk", "extra-file", "missing-receipt", "traversal", "symlink", "false-production-claim"):
                with self.subTest(mode=mode), tempfile.TemporaryDirectory() as directory:
                    pin, archive, receipt = archive_fixture(Path(directory), mode)
                    if mode == "good": self.assertEqual(OWNER.verify_transfer_archive(pin, archive), receipt)
                    else:
                        with self.assertRaises(ValueError): OWNER.verify_transfer_archive(pin, archive)
            with tempfile.TemporaryDirectory() as directory:
                pin, archive, _ = archive_fixture(Path(directory))
                original = archive.read_bytes()
                archive.write_bytes(original[:-1] + bytes([original[-1] ^ 1]))
                with self.assertRaisesRegex(ValueError, "archive bytes"): OWNER.verify_transfer_archive(pin, archive)
                archive.write_bytes(original)
                pin["receiptSha256"] = "f" * 64
                with self.assertRaisesRegex(ValueError, "receipt bytes"): OWNER.verify_transfer_archive(pin, archive)

    def test_prepare_queries_only_explicit_new_transfer_and_still_checks_all_source_jobs(self):
        request, source_run, jobs = source_status()
        pin = transfer_pin(); transfer_run, artifacts = transfer_status(pin)
        responses = [json.dumps(value) for value in (source_run, jobs, transfer_run, artifacts)]
        with tempfile.TemporaryDirectory() as directory, \
                mock.patch.dict(OWNER.os.environ, {"RUNNER_TEMP": directory}), \
                mock.patch.object(OWNER, "read_request", return_value=request), \
                mock.patch.object(OWNER, "read_baseline_transfer_pin", return_value=pin), \
                mock.patch.object(OWNER, "checked_baseline_run") as historical, \
                mock.patch.object(OWNER.subprocess, "check_output", side_effect=responses) as api, \
                mock.patch("builtins.print"):
            output = Path(directory) / "github-output"
            OWNER.prepare(output)
            historical.assert_not_called()
            self.assertEqual(api.call_count, 4)
            self.assertTrue(all(OWNER.BASELINE_REPOSITORY not in call.args[0][-1] for call in api.call_args_list))
            values = dict(line.split("=", 1) for line in output.read_text().splitlines())
            self.assertEqual(values["baseline_route"], OWNER.TRANSFER_ROUTE)
            self.assertEqual(values["baseline_run"], str(pin["run"]))
            self.assertEqual(values["baseline_repository"], OWNER.REPOSITORY)
        jobs["jobs"][0]["conclusion"] = "failure"
        with mock.patch.object(OWNER, "read_request", return_value=request), \
                mock.patch.object(OWNER, "read_baseline_transfer_pin") as pin_reader, \
                mock.patch.object(OWNER.subprocess, "check_output", side_effect=[json.dumps(source_run), json.dumps(jobs)]):
            with self.assertRaises(ValueError): OWNER.prepare(Path("unused"))
            pin_reader.assert_not_called()

    def test_invalid_transfer_never_silently_uses_historical_route(self):
        request, run, jobs = source_status()
        with mock.patch.object(OWNER, "read_request", return_value=request), \
                mock.patch.object(OWNER, "read_baseline_transfer_pin", side_effect=ValueError("Invalid pin")), \
                mock.patch.object(OWNER, "checked_baseline_run") as historical, \
                mock.patch.object(OWNER.subprocess, "check_output", side_effect=[json.dumps(run), json.dumps(jobs)]) as api:
            with self.assertRaisesRegex(ValueError, "Invalid pin"): OWNER.prepare(Path("unused"))
            historical.assert_not_called(); self.assertEqual(api.call_count, 2)

    def test_actual_manifest_requires_original_application_id_and_both_versions(self):
        good = f"package: name='{OWNER.PACKAGE}' versionCode='732' versionName='13.10.540' platformBuildVersionCode='35'"
        OWNER.checked_baseline_manifest(good)
        for text in (good.replace(OWNER.PACKAGE, "foreign.package"), good.replace("'732'", "'737'"),
                good.replace("'13.10.540'", "'13.10.545'"), good + "\n" + good, "", good + " name='foreign'"):
            with self.assertRaises(ValueError): OWNER.checked_baseline_manifest(text)

    def test_transferred_apk_requires_manifest_owner_certificate_v2_and_v3_before_emulator(self):
        _, request = fixture()
        digest = hashlib.sha256(b"original").hexdigest()
        signature = "\n".join(("certificate SHA-256 digest: " + OWNER.CERT,
            "Verified using v2 scheme (APK Signature Scheme v2): true",
            "Verified using v3 scheme (APK Signature Scheme v3): true"))
        badging = f"package: name='{OWNER.PACKAGE}' versionCode='732' versionName='13.10.540'"
        for mode in ("good", "package", "certificate", "v2", "v3", "extracted-apk", "extracted-receipt"):
            with self.subTest(mode=mode), tempfile.TemporaryDirectory() as directory, \
                    mock.patch.object(OWNER, "BASELINE_BYTES", 8), mock.patch.object(OWNER, "BASELINE_SHA", digest):
                root = Path(directory)
                write_candidates(root, request)
                pin, archive, _ = archive_fixture(root)
                previous = root / "owner737-baseline"; previous.mkdir()
                with zipfile.ZipFile(archive) as package: package.extractall(previous)
                if mode == "extracted-apk": (previous / OWNER.BASELINE_NAME).write_bytes(b"tampered")
                if mode == "extracted-receipt": (previous / OWNER.TRANSFER_RECEIPT).write_text("{}")
                actual_signature = signature
                actual_badging = badging.replace(OWNER.PACKAGE, "foreign.package") if mode == "package" else badging
                if mode == "certificate": actual_signature = actual_signature.replace(OWNER.CERT, "f" * 64)
                if mode in ("v2", "v3"):
                    actual_signature = actual_signature.replace(f"Verified using {mode} scheme", f"Not verified using {mode} scheme")
                def inspect(command, **kwargs):
                    return actual_signature if command[0] == "java" else actual_badging
                with mock.patch.object(OWNER, "read_baseline_transfer_pin", return_value=pin), \
                        mock.patch.object(OWNER.shutil, "which", return_value="/sdk/aapt2"), \
                        mock.patch.object(OWNER.subprocess, "check_output", side_effect=inspect), \
                        mock.patch.object(OWNER, "adb") as adb:
                    if mode == "good":
                        old, new = OWNER.verified_packages(root, request, root)
                        self.assertEqual(old, previous / OWNER.BASELINE_NAME)
                        self.assertEqual(new, root / "owner737-signed" / OWNER.APK_NAME)
                        self.assertFalse((previous / "SIGNED_CANDIDATES.json").exists())
                    else:
                        with self.assertRaises(ValueError): OWNER.verified_packages(root, request, root)
                    adb.assert_not_called()

    def test_every_https_storage_hop_is_separate_and_never_receives_the_api_token(self):
        pin = transfer_pin(); pin["archiveBytes"] = 3
        api, _ = http_fixture(302, {"Location": "https://one.invalid/archive.zip?test-token=redacted"})
        first, _ = http_fixture(307, {"Location": "https://two.invalid/archive.zip?test-token=redacted"})
        second, _ = http_fixture(200, {"Content-Length": "3"}, b"abc")
        with tempfile.TemporaryDirectory() as directory, \
                mock.patch.dict(OWNER.os.environ, {"GH_TOKEN": "test-only-token"}), \
                mock.patch.object(OWNER.http.client, "HTTPSConnection", side_effect=[api, first, second]) as connections:
            output = Path(directory) / "archive.zip"
            OWNER.download_transfer_archive(pin, output)
            self.assertEqual(output.read_bytes(), b"abc")
            self.assertEqual(api.request.call_args.kwargs["headers"]["Authorization"], "Bearer test-only-token")
            for storage in (first, second):
                self.assertNotIn("Authorization", storage.request.call_args.kwargs["headers"])
                self.assertNotIn("test-only-token", str(storage.request.call_args))
                storage.close.assert_called_once()
            self.assertEqual([call.args[0] for call in connections.call_args_list], ["api.github.com", "one.invalid", "two.invalid"])
            self.assertEqual(api.request.call_args.args[:2], ("GET", f"/repos/{OWNER.REPOSITORY}/actions/artifacts/9002/zip"))

    def test_downgrade_credentials_and_bad_storage_redirects_are_rejected_before_connecting(self):
        for target in ("http://bad.invalid/file", "ftp://bad.invalid/file", "https://user:secret@bad.invalid/file",
                       "https://bad.invalid:80/file", "https://bad.invalid/file#fragment"):
            for position in ("initial", "later"):
                with self.subTest(target=target, position=position), tempfile.TemporaryDirectory() as directory:
                    pin = transfer_pin(); pin["archiveBytes"] = 3
                    api, _ = http_fixture(302, {"Location": target if position == "initial" else "https://good.invalid/file"})
                    storage, _ = http_fixture(302, {"Location": target})
                    with mock.patch.dict(OWNER.os.environ, {"GH_TOKEN": "test-only-token"}), \
                            mock.patch.object(OWNER.http.client, "HTTPSConnection", side_effect=[api, storage]) as connections:
                        output = Path(directory) / "archive.zip"
                        with self.assertRaises(OWNER._TransferDownloadError) as error:
                            OWNER.download_transfer_archive(pin, output)
                        self.assertEqual(connections.call_count, 1 if position == "initial" else 2)
                        self.assertFalse(output.exists())
                        self.assertNotIn(target, str(error.exception))

    def test_https_redirect_loop_is_bounded(self):
        pin = transfer_pin(); pin["archiveBytes"] = 3
        connections = [http_fixture(302, {"Location": "https://loop.invalid/file"})[0] for _ in range(4)]
        with tempfile.TemporaryDirectory() as directory, \
                mock.patch.dict(OWNER.os.environ, {"GH_TOKEN": "test-only-token"}), \
                mock.patch.object(OWNER, "TRANSFER_MAX_REDIRECTS", 2), \
                mock.patch.object(OWNER.http.client, "HTTPSConnection", side_effect=connections) as constructor:
            with self.assertRaisesRegex(OWNER._TransferDownloadError, "Too many"):
                OWNER.download_transfer_archive(pin, Path(directory) / "archive.zip")
            self.assertEqual(constructor.call_count, 4)
            self.assertTrue(all(connection.close.called for connection in connections))

    def test_each_blocking_read_receives_only_the_remaining_overall_budget(self):
        pin = transfer_pin(); pin["archiveBytes"] = 3
        clock = [0.0]
        api, _ = http_fixture(302, {"Location": "https://storage.invalid/file"},
            before_response=lambda: clock.__setitem__(0, 1.0))
        ticks = iter((3.0, 4.0, 4.5))
        storage, response = http_fixture(200, {"Content-Length": "3"}, b"abc", read_step=1,
            before_response=lambda: clock.__setitem__(0, 2.0), before_read=lambda: clock.__setitem__(0, next(ticks)))
        with tempfile.TemporaryDirectory() as directory, \
                mock.patch.dict(OWNER.os.environ, {"GH_TOKEN": "test-only-token"}), \
                mock.patch.object(OWNER, "TRANSFER_DOWNLOAD_SECONDS", 5), \
                mock.patch.object(OWNER.time, "monotonic", side_effect=lambda: clock[0]), \
                mock.patch.object(OWNER.threading, "Timer"), \
                mock.patch.object(OWNER.http.client, "HTTPSConnection", side_effect=[api, storage]):
            output = Path(directory) / "archive.zip"
            OWNER.download_transfer_archive(pin, output)
            self.assertEqual(output.read_bytes(), b"abc")
            timeouts = [call.args[0] for call in storage.sock.settimeout.call_args_list]
            self.assertEqual(timeouts[-3:], [3.0, 2.0, 1.0])
            self.assertEqual(response.read1.call_count, 3)

    def test_deadline_covers_headers_and_trickling_body_and_removes_partial_output(self):
        for phase in ("headers", "body"):
            with self.subTest(phase=phase), tempfile.TemporaryDirectory() as directory:
                pin = transfer_pin(); pin["archiveBytes"] = 3
                clock = [0.0]
                api, _ = http_fixture(302, {"Location": "https://storage.invalid/file?secret=test"})
                def headers():
                    if phase == "headers": clock[0] = 6.0
                def read(): clock[0] += 3.0
                storage, response = http_fixture(200, {"Content-Length": "3"}, b"abc", read_step=1,
                    before_response=headers, before_read=read)
                with mock.patch.dict(OWNER.os.environ, {"GH_TOKEN": "test-only-token"}), \
                        mock.patch.object(OWNER, "TRANSFER_DOWNLOAD_SECONDS", 5), \
                        mock.patch.object(OWNER.time, "monotonic", side_effect=lambda: clock[0]), \
                        mock.patch.object(OWNER.threading, "Timer"), \
                        mock.patch.object(OWNER.http.client, "HTTPSConnection", side_effect=[api, storage]):
                    output = Path(directory) / "archive.zip"
                    with self.assertRaisesRegex(OWNER._TransferDownloadError, "deadline"):
                        OWNER.download_transfer_archive(pin, output)
                    self.assertFalse(output.exists())
                    self.assertTrue(storage.close.called)
                    self.assertEqual(response.read1.call_count, 0 if phase == "headers" else 2)

    def test_hard_deadline_interrupts_a_real_socket_even_when_bytes_keep_arriving(self):
        reader, writer = socket.socketpair()
        stop = threading.Event()
        def trickle():
            try:
                for _ in range(60):
                    if stop.wait(0.01): break
                    writer.sendall(b"x")
            except OSError:
                pass
            finally:
                writer.close()
        worker = threading.Thread(target=trickle, daemon=True)
        deadline = OWNER._TransferDeadline(0.08)
        started = time.monotonic()
        try:
            deadline.track(reader)
            worker.start()
            with reader.makefile("rb") as stream:
                body = stream.read(1024)
            self.assertLess(len(body), 1024)
            self.assertLess(time.monotonic() - started, 0.45)
        finally:
            stop.set(); deadline.close(); reader.close()
            worker.join(timeout=1)

    def test_download_size_bounds_and_existing_destination_are_preserved(self):
        for body, headers in ((b"abcd", {}), (b"ab", {}), (b"ab", {"Content-Length": "3"}),
                              (b"abc", {"Content-Length": "4"})):
            with self.subTest(body=body, headers=headers), tempfile.TemporaryDirectory() as directory:
                pin = transfer_pin(); pin["archiveBytes"] = 3
                api, _ = http_fixture(302, {"Location": "https://storage.invalid/file"})
                storage, _ = http_fixture(200, headers, body)
                with mock.patch.dict(OWNER.os.environ, {"GH_TOKEN": "test-only-token"}), \
                        mock.patch.object(OWNER.http.client, "HTTPSConnection", side_effect=[api, storage]):
                    output = Path(directory) / "archive.zip"
                    with self.assertRaises(OWNER._TransferDownloadError): OWNER.download_transfer_archive(pin, output)
                    self.assertFalse(output.exists())
        pin = transfer_pin(); pin["archiveBytes"] = 3
        api, _ = http_fixture(302, {"Location": "https://storage.invalid/file?secret=not-for-errors"})
        storage, _ = http_fixture(200, {"Content-Length": "3"}, b"abc")
        with tempfile.TemporaryDirectory() as directory, \
                mock.patch.dict(OWNER.os.environ, {"GH_TOKEN": "test-only-token"}), \
                mock.patch.object(OWNER.http.client, "HTTPSConnection", side_effect=[api, storage]):
            output = Path(directory) / "archive.zip"; output.write_bytes(b"keep-existing")
            try:
                OWNER.download_transfer_archive(pin, output)
            except OWNER._TransferDownloadError as error:
                rendered = "".join(traceback.format_exception(error))
                self.assertNotIn("secret=", rendered)
                self.assertNotIn("test-only-token", rendered)
            else: self.fail("An existing destination must not be overwritten")
            self.assertEqual(output.read_bytes(), b"keep-existing")

    def test_retrieval_installs_only_verified_apk_and_truthful_transfer_receipt(self):
        digest = hashlib.sha256(b"original").hexdigest()
        with tempfile.TemporaryDirectory() as inputs, tempfile.TemporaryDirectory() as runtime, \
                mock.patch.object(OWNER, "BASELINE_BYTES", 8), mock.patch.object(OWNER, "BASELINE_SHA", digest):
            pin, archive, receipt = archive_fixture(Path(inputs))
            root = Path(runtime); (root / "owner737-proof").mkdir()
            with mock.patch.dict(OWNER.os.environ, {"RUNNER_TEMP": runtime}), \
                    mock.patch.object(OWNER, "read_baseline_transfer_pin", return_value=pin), \
                    mock.patch.object(OWNER, "download_transfer_archive", side_effect=lambda _, target: target.write_bytes(archive.read_bytes())):
                OWNER.retrieve_baseline()
            previous = root / "owner737-baseline"
            self.assertEqual({p.name for p in previous.iterdir()}, {OWNER.BASELINE_NAME, OWNER.TRANSFER_RECEIPT})
            self.assertEqual((previous / OWNER.BASELINE_NAME).read_bytes(), b"original")
            proof = json.loads((root / "owner737-proof/BASELINE_TRANSFER_VERIFICATION.json").read_text())
            self.assertTrue(proof["exactArchiveVerified"])
            self.assertTrue(proof["exactApkVerified"])
            self.assertEqual(proof["receipt"], receipt)
            self.assertFalse(proof["baseline"]["baselineProductionCertified"])


if __name__ == "__main__":
    unittest.main()
