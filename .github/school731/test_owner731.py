"""Public-metadata and artifact tamper checks; no private signing material."""
import base64
import hashlib
import importlib.util
import json
from pathlib import Path
import tempfile
import unittest
from unittest import mock

SPEC = importlib.util.spec_from_file_location("owner731", Path(__file__).with_name("owner731.py"))
OWNER = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(OWNER)


def fixture():
    config = {"repository": OWNER.REPOSITORY, "applicationId": OWNER.PACKAGE, "ownerCertificateSha256": OWNER.CERT, "versionCode": 731, "versionName": "13.10.539", "applicationTree": "a" * 40}
    request = {**config, "schemaVersion": 1, "sourceCommit": "b" * 40, "buildRun": 123, "buildRef": "refs/heads/build/725-android-731-stability", "requestSha256": "c" * 64, "signingReportSha256": "d" * 64}
    request["files"] = {name: "e" * 64 for name in ("BUILD_INPUTS.json", "SOURCE_COMMIT.txt", "app-tree.txt", "manifest.txt", "SHA256SUMS.txt", "apksigner.jar", "bundletool.jar", "request731.json", "placeholder-731.apk.tmp", "placeholder-731.aab.tmp")}
    # Metadata shape only. These synthetic bytes are never assembled or signed.
    request["signatures"] = {name: base64.b64encode(bytes(512)).decode() for name in ("apk-7109871a-0104", "apk-f05368c0-0104", "aab")}
    return config, request


class Owner731Checks(unittest.TestCase):
    def test_original_726_transfer_identity_is_preserved(self):
        self.assertEqual((OWNER.BASELINE_RUN, OWNER.BASELINE_ARTIFACT),
                         (47591557702, 15963016393))
        self.assertEqual(OWNER.BASELINE_REPOSITORY,
                         "abdu2052lrahman-stack/School-managament")
        self.assertEqual(OWNER.BASELINE_ARCHIVE_SHA,
                         "82ca665519716628d709670643fac4dcf5aa8e9e98ebcdca5a8e0ff28bee7f41")
        self.assertEqual(OWNER.BASELINE_ARCHIVE_BYTES, 102496900)
        self.assertEqual(OWNER.BASELINE_TRANSFER_BRANCH, "transfer/730-owner-baseline")
        self.assertEqual(OWNER.BASELINE_TRANSFER_NAME,
                         "School-730-original-owner-726-baseline")
        self.assertEqual(OWNER.BASELINE_SHA,
                         "6b73af4ed101d50c056383ae5e4afa63b3c194ce9742bf81ea09bc24d4af2e9b")
        self.assertEqual(OWNER.BASELINE_NAME, "SchoolManagement-13.10.534-726-SIGNED.apk")

    def baseline(self):
        pin = {"format": 1, "repository": OWNER.REPOSITORY, "transferRun": 321,
            "transferAttempt": 1, "transferCommit": "1" * 40, "encryptedRequestGitBlob": "2" * 40,
            "sourceRepository": OWNER.BASELINE_REPOSITORY, "sourceRun": OWNER.BASELINE_RUN,
            "sourceArtifact": OWNER.BASELINE_ARTIFACT, "sourceArchiveSha256": OWNER.BASELINE_ARCHIVE_SHA,
            "sourceArchiveBytes": OWNER.BASELINE_ARCHIVE_BYTES, "apkName": OWNER.BASELINE_NAME,
            "apkSha256": OWNER.BASELINE_SHA, "apkBytes": 51000000, "applicationId": OWNER.PACKAGE,
            "versionCode": 726, "versionName": "13.10.534", "ownerCertificateSha256": OWNER.CERT,
            "ownerSignatureVerified": True, "bytesChanged": False, "originalSigningKeyTransferred": False,
            "artifactId": 654, "artifactName": OWNER.BASELINE_TRANSFER_NAME, "artifactSha256": "3" * 64}
        run = {"id": pin["transferRun"], "head_sha": pin["transferCommit"], "run_attempt": 1,
            "head_branch": OWNER.BASELINE_TRANSFER_BRANCH,
            "path": ".github/workflows/school730-baseline-transfer.yml", "event": "push",
            "status": "completed", "conclusion": "success"}
        artifacts = {"total_count": 1, "artifacts": [{"id": pin["artifactId"],
            "name": pin["artifactName"], "digest": "sha256:" + pin["artifactSha256"], "expired": False}]}
        return pin, run, artifacts

    def test_transferred_baseline_requires_original_identity_and_public_metadata_only(self):
        pin, _, _ = self.baseline()
        self.assertIs(OWNER.checked_baseline_pin(pin), pin)
        for field, value in (("sourceRepository", OWNER.REPOSITORY), ("sourceRun", 123),
                ("sourceArtifact", 456), ("sourceArchiveSha256", "a" * 64), ("apkSha256", "b" * 64),
                ("ownerCertificateSha256", "c" * 64), ("versionCode", 731), ("bytesChanged", True),
                ("originalSigningKeyTransferred", True), ("transferRun", True),
                ("artifactId", 0), ("temporaryUrl", "not-allowed")):
            with self.subTest(field=field):
                pin, _, _ = self.baseline()
                pin[field] = value
                with self.assertRaises(ValueError):
                    OWNER.checked_baseline_pin(pin)

    def test_baseline_transfer_success_exact_run_and_unexpired_artifact_are_required(self):
        pin, run, artifacts = self.baseline()
        self.assertIs(OWNER.checked_baseline_run(pin, run, artifacts), pin)
        for field, value in (("id", 111), ("head_sha", "f" * 40), ("run_attempt", 2),
                ("head_branch", "main"), ("path", ".github/workflows/another.yml"),
                ("status", "in_progress"), ("conclusion", "failure")):
            with self.subTest(field=field):
                pin, run, artifacts = self.baseline()
                run[field] = value
                with self.assertRaises(ValueError):
                    OWNER.checked_baseline_run(pin, run, artifacts)
        for field, value in (("expired", True), ("id", 999), ("digest", "sha256:" + "f" * 64)):
            with self.subTest(field=field):
                pin, run, artifacts = self.baseline()
                artifacts["artifacts"][0][field] = value
                with self.assertRaises(ValueError):
                    OWNER.checked_baseline_run(pin, run, artifacts)

    def test_downloaded_baseline_receipt_must_match_the_entire_committed_pin(self):
        pin, _, _ = self.baseline()
        receipt = {k: v for k, v in pin.items() if k not in ("artifactId", "artifactName", "artifactSha256")}
        OWNER.checked_transfer_receipt(pin, receipt)
        receipt["transferRun"] += 1
        with self.assertRaises(ValueError):
            OWNER.checked_transfer_receipt(pin, receipt)

    def source_status(self):
        _, request = fixture()
        run = {'id': request['buildRun'], 'head_sha': request['sourceCommit'],
               'head_branch': request['buildRef'].removeprefix('refs/heads/'),
               'path': '.github/workflows/school725-android.yml', 'event': 'push',
               'status': 'completed', 'conclusion': 'success'}
        jobs = {'total_count': 7, 'jobs': [{'id': index, 'name': name,
                    'status': 'completed', 'conclusion': 'success'} for index, name in enumerate(
                        ('native Linux', 'native Windows', 'large records', 'browser',
                         'Android runtime', 'Android compilation', 'production first download'))]}
        return request, run, jobs

    def test_all_exact_source_gates_must_pass_before_owner_delivery(self):
        request, run, jobs = self.source_status()
        self.assertEqual(len(OWNER.checked_source_run(request, run, jobs)), 7)
        for index in range(7):
            for conclusion in ('failure', 'skipped', 'cancelled', None):
                with self.subTest(gate=index, conclusion=conclusion):
                    request, run, jobs = self.source_status()
                    jobs['jobs'][index]['conclusion'] = conclusion
                    with self.assertRaises(ValueError):
                        OWNER.checked_source_run(request, run, jobs)

    def test_incomplete_or_different_source_workflow_cannot_authorize_delivery(self):
        for field, value in (('id', 999), ('head_sha', 'f' * 40), ('head_branch', 'main'),
                             ('path', '.github/workflows/another.yml'), ('status', 'in_progress'),
                             ('conclusion', 'failure')):
            with self.subTest(field=field):
                request, run, jobs = self.source_status()
                run[field] = value
                with self.assertRaises(ValueError):
                    OWNER.checked_source_run(request, run, jobs)
        request, run, jobs = self.source_status()
        jobs['jobs'].pop()
        with self.assertRaises(ValueError):
            OWNER.checked_source_run(request, run, jobs)

    def test_reviewed_metadata_is_accepted(self):
        config, request = fixture()
        self.assertIs(OWNER.checked_request(config, request), request)

    def test_matching_previous_release_metadata_cannot_authorize_731(self):
        config, request = fixture()
        for document in (config, request):
            document.update(versionCode=730, versionName="13.10.538")
        with self.assertRaisesRegex(ValueError, "reviewed native 731"):
            OWNER.checked_request(config, request)

    def test_release_specific_request_and_baseline_pin_are_read(self):
        config, request = fixture()
        pin, _, _ = self.baseline()
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            (root / ".github/school725").mkdir(parents=True)
            (root / ".github/school731").mkdir(parents=True)
            (root / ".github/school725/inputs.json").write_text(json.dumps(config))
            (root / ".github/school731/owner-public-731.json").write_text(json.dumps(request))
            (root / ".github/school731/baseline-transfer.json").write_text(json.dumps(pin))
            with mock.patch.object(OWNER, "ROOT", root):
                self.assertEqual(OWNER.read_request(), request)
                self.assertEqual(OWNER.read_baseline_pin(), pin)

    def test_six_successful_source_jobs_do_not_satisfy_the_seven_job_gate(self):
        request, run, jobs = self.source_status()
        jobs["jobs"].pop()
        jobs["total_count"] = 6
        with self.assertRaisesRegex(ValueError, "complete native, browser"):
            OWNER.checked_source_run(request, run, jobs)

    def test_old_repository_cannot_authorize_a_new_repository_owner_build(self):
        config, request = fixture()
        config["repository"] = request["repository"] = OWNER.BASELINE_REPOSITORY
        with self.assertRaisesRegex(ValueError, "Unexpected repository"):
            OWNER.checked_request(config, request)

    def test_different_source_tree_owner_and_version_are_rejected(self):
        for field, value in (("applicationTree", "f" * 40), ("ownerCertificateSha256", "f" * 64), ("versionCode", 726), ("versionName", "13.10.534"), ("repository", "another/repository")):
            with self.subTest(field=field):
                config, request = fixture()
                request[field] = value
                with self.assertRaises(ValueError):
                    OWNER.checked_request(config, request)

    def test_other_build_refs_and_invalid_run_ids_are_rejected(self):
        for field, value in (("buildRef", "refs/heads/build/728-android-startup"), ("buildRef", "refs/heads/build/725-android-730-stability"), ("buildRef", "refs/heads/main"), ("buildRun", True), ("buildRun", 0), ("sourceCommit", "not-a-commit")):
            with self.subTest(field=field, value=value):
                config, request = fixture()
                request[field] = value
                with self.assertRaises(ValueError):
                    OWNER.checked_request(config, request)

    def test_missing_or_escaping_compiled_input_is_rejected(self):
        config, request = fixture()
        del request["files"]["placeholder-731.apk.tmp"]
        with self.assertRaises(ValueError):
            OWNER.checked_request(config, request)
        config, request = fixture()
        request["files"]["../foreign.apk"] = "f" * 64
        with self.assertRaises(ValueError):
            OWNER.checked_request(config, request)

    def test_incomplete_or_wrong_size_public_signatures_are_rejected(self):
        config, request = fixture()
        del request["signatures"]["aab"]
        with self.assertRaises(ValueError):
            OWNER.checked_request(config, request)
        config, request = fixture()
        request["signatures"]["aab"] = base64.b64encode(bytes(256)).decode()
        with self.assertRaises(ValueError):
            OWNER.checked_request(config, request)

    def test_changed_apk_bytes_are_rejected_before_any_emulator_action(self):
        _, request = fixture()
        with tempfile.TemporaryDirectory() as directory:
            temp = Path(directory)
            signed = temp / "owner731-signed"
            signed.mkdir()
            proof = {key: request[key] for key in ("sourceCommit", "applicationTree", "buildRun", "versionCode", "versionName", "ownerCertificateSha256")}
            proof.update(applicationId=OWNER.PACKAGE, ownerSignaturesVerified=True, exactCompiledPayloadPreserved=True, files=[])
            for name in (OWNER.APK_NAME, OWNER.AAB_NAME):
                (signed / name).write_bytes(b"original")
                proof["files"].append({"name": name, "bytes": 8, "sha256": hashlib.sha256(b"original").hexdigest()})
            (signed / "SIGNED_CANDIDATES.json").write_text(json.dumps(proof))
            (signed / OWNER.APK_NAME).write_bytes(b"tampered")
            with self.assertRaisesRegex(ValueError, "Signed candidate bytes differ"):
                OWNER.verified_packages(temp, request, temp)


if __name__ == "__main__":
    unittest.main()
