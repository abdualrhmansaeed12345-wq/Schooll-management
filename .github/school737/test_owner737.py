"""Public provenance, mandatory source gates and package-tamper regression checks."""
import base64
import copy
import hashlib
import importlib.util
import json
from pathlib import Path
import tempfile
import unittest
from unittest import mock

SPEC = importlib.util.spec_from_file_location("owner737", Path(__file__).with_name("owner737.py"))
OWNER = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(OWNER)


def fixture():
    config = {"repository": OWNER.REPOSITORY, "applicationId": OWNER.PACKAGE,
              "ownerCertificateSha256": OWNER.CERT, "versionCode": 737,
              "versionName": "13.10.545", "applicationTree": "a" * 40}
    request = {**config, "schemaVersion": 1, "sourceCommit": "b" * 40,
               "buildRun": 123, "buildRef": "refs/heads/build/725-android-737-reviewed",
               "requestSha256": "c" * 64, "signingReportSha256": "d" * 64}
    request["files"] = {name: "e" * 64 for name in (
        "BUILD_INPUTS.json", "SOURCE_COMMIT.txt", "app-tree.txt", "manifest.txt",
        "SHA256SUMS.txt", "apksigner.jar", "bundletool.jar", "request737.json",
        "placeholder-737.apk.tmp", "placeholder-737.aab.tmp")}
    # Signature-shape fixtures only; they are never used to assemble packages.
    request["signatures"] = {name: base64.b64encode(bytes(512)).decode()
                             for name in ("apk-7109871a-0104", "apk-f05368c0-0104", "aab")}
    return config, request


def source_status():
    _, request = fixture()
    run = {"id": request["buildRun"], "head_sha": request["sourceCommit"],
           "head_branch": request["buildRef"].removeprefix("refs/heads/"),
           "path": ".github/workflows/school725-android.yml", "event": "push",
           "status": "completed", "conclusion": "success", "run_attempt": 1,
           "repository": {"full_name": OWNER.REPOSITORY, "id": OWNER.REPOSITORY_ID},
           "head_repository": {"id": OWNER.REPOSITORY_ID}}
    jobs = {"total_count": 7, "jobs": [{"id": i + 1, "name": name,
            "run_id": request["buildRun"], "head_sha": request["sourceCommit"],
            "run_attempt": 1, "status": "completed", "conclusion": "success"}
            for i, name in enumerate(sorted(OWNER.SOURCE_JOBS))]}
    return request, run, jobs


def baseline():
    run = {"id": OWNER.BASELINE_RUN, "head_sha": OWNER.BASELINE_COMMIT,
           "head_branch": OWNER.BASELINE_BRANCH, "path": OWNER.BASELINE_WORKFLOW,
           "event": "push", "status": "completed", "conclusion": "success",
           "run_attempt": OWNER.BASELINE_ATTEMPT,
           "repository": {"full_name": OWNER.BASELINE_REPOSITORY, "id": OWNER.BASELINE_REPOSITORY_ID},
           "head_repository": {"id": OWNER.BASELINE_REPOSITORY_ID}}
    artifact = {"id": OWNER.BASELINE_ARTIFACT, "name": OWNER.BASELINE_ARTIFACT_NAME,
                "expired": False, "digest": "sha256:" + OWNER.BASELINE_ARCHIVE_SHA,
                "size_in_bytes": OWNER.BASELINE_ARCHIVE_BYTES,
                "workflow_run": {"id": OWNER.BASELINE_RUN,
                    "head_sha": OWNER.BASELINE_COMMIT, "head_branch": OWNER.BASELINE_BRANCH,
                    "repository_id": OWNER.BASELINE_REPOSITORY_ID,
                    "head_repository_id": OWNER.BASELINE_REPOSITORY_ID}}
    return run, {"total_count": 1, "artifacts": [artifact]}


class Owner737Checks(unittest.TestCase):
    def test_reviewed_737_metadata_is_accepted(self):
        config, request = fixture()
        self.assertIs(OWNER.checked_request(config, request), request)

    def test_previous_or_mismatched_release_cannot_authorize_737(self):
        for code, display in ((732, "13.10.540"), (733, "13.10.541"),
                              (735, "13.10.543"), (736, "13.10.544"),
                              (737, "13.10.540"), (732, "13.10.545")):
            with self.subTest(code=code, display=display):
                config, request = fixture()
                config.update(versionCode=code, versionName=display)
                request.update(versionCode=code, versionName=display)
                with self.assertRaisesRegex(ValueError, "reviewed native 737"):
                    OWNER.checked_request(config, request)

    def test_source_owner_tree_and_repository_must_match(self):
        for key, value in (("applicationTree", "f" * 40), ("sourceCommit", "not-a-sha"),
                           ("ownerCertificateSha256", "f" * 64), ("repository", "foreign/repo"),
                           ("buildRun", True), ("buildRun", 0), ("buildRef", "refs/heads/main"),
                           ("buildRef", "refs/heads/build/725-android-732-reviewed")):
            with self.subTest(field=key):
                config, request = fixture()
                request[key] = value
                with self.assertRaises(ValueError):
                    OWNER.checked_request(config, request)

    def test_public_request_and_manifest_paths_are_release_specific(self):
        config, request = fixture()
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            (root / ".github/school725").mkdir(parents=True)
            (root / ".github/school737").mkdir(parents=True)
            (root / ".github/school725/inputs.json").write_text(json.dumps(config))
            (root / ".github/school737/owner-public-737.json").write_text(json.dumps(request))
            with mock.patch.object(OWNER, "ROOT", root):
                self.assertEqual(OWNER.read_request(), request)
        for name in ("../foreign.apk", "..\\foreign.apk"):
            config, request = fixture()
            request["files"][name] = "f" * 64
            with self.assertRaises(ValueError):
                OWNER.checked_request(config, request)

    def test_missing_compiled_input_or_public_signature_cannot_pass(self):
        for table, field in (("files", "request737.json"), ("files", "placeholder-737.apk.tmp"),
                             ("files", "placeholder-737.aab.tmp"), ("signatures", "aab")):
            config, request = fixture()
            del request[table][field]
            with self.assertRaises(ValueError):
                OWNER.checked_request(config, request)
        config, request = fixture()
        request["signatures"]["aab"] = base64.b64encode(bytes(256)).decode()
        with self.assertRaises(ValueError):
            OWNER.checked_request(config, request)

    def test_all_seven_distinct_source_gates_are_required(self):
        request, run, jobs = source_status()
        self.assertEqual(len(OWNER.checked_source_run(request, run, jobs)), 7)
        for index in range(7):
            for conclusion in ("failure", "skipped", "cancelled", None):
                with self.subTest(index=index, conclusion=conclusion):
                    request, run, jobs = source_status()
                    jobs["jobs"][index]["conclusion"] = conclusion
                    with self.assertRaises(ValueError):
                        OWNER.checked_source_run(request, run, jobs)

    def test_six_or_repeated_or_unrelated_successful_jobs_are_insufficient(self):
        for mode in ("six", "incomplete-page", "duplicate-name", "duplicate-id", "unrelated"):
            with self.subTest(mode=mode):
                request, run, jobs = source_status()
                if mode in ("six", "incomplete-page"):
                    jobs["jobs"].pop()
                    if mode == "six":
                        jobs["total_count"] = 6
                elif mode == "duplicate-name":
                    jobs["jobs"][0]["name"] = jobs["jobs"][1]["name"]
                elif mode == "duplicate-id":
                    jobs["jobs"][0]["id"] = jobs["jobs"][1]["id"]
                else:
                    jobs["jobs"][0]["name"] = "unrelated successful job"
                with self.assertRaises(ValueError):
                    OWNER.checked_source_run(request, run, jobs)

    def test_workflow_run_and_each_job_must_match_exact_source_and_attempt(self):
        for key, value in (("id", 999), ("head_sha", "f" * 40), ("head_branch", "main"),
                           ("path", ".github/workflows/other.yml"), ("conclusion", "failure"),
                           ("status", "in_progress"), ("run_attempt", None),
                           ("repository", {"full_name": "foreign/repo", "id": 99})):
            request, run, jobs = source_status()
            run[key] = value
            with self.assertRaises(ValueError):
                OWNER.checked_source_run(request, run, jobs)
        for key, value in (("run_id", 124), ("head_sha", "f" * 40), ("run_attempt", 2)):
            request, run, jobs = source_status()
            jobs["jobs"][0][key] = value
            with self.assertRaises(ValueError):
                OWNER.checked_source_run(request, run, jobs)

    def test_732_baseline_is_pinned_as_qa_assembly_not_production_certification(self):
        self.assertEqual((OWNER.BASELINE_REPOSITORY, OWNER.BASELINE_REPOSITORY_ID),
                         ("abdualr/Schoolmanagement", 1486948147))
        self.assertEqual((OWNER.BASELINE_RUN, OWNER.BASELINE_ARTIFACT), (47832148686, 16065168808))
        self.assertEqual(OWNER.BASELINE_COMMIT, "31f78b9dea70f714d92bfc850a88cbe0b22aa16f")
        self.assertEqual(OWNER.BASELINE_ARCHIVE_SHA, "a327ba9c102998ff59c40abaadb65f4e56515807a575fdeb5a0c609cdf26249d")
        self.assertEqual(OWNER.BASELINE_SHA, "7169497808b589d1f1281be4f3b1dd1f8afdb85c3cf8594de85e46cc2446b602")
        self.assertEqual(OWNER.BASELINE_BYTES, 50301081)
        run, artifacts = baseline()
        identity = OWNER.checked_baseline_run(run, artifacts)
        self.assertFalse(identity["baselineProductionCertified"])
        self.assertEqual(identity["versionCode"], 732)
        self.assertEqual(identity["baselineKind"], "exact-owner-signed-QA-assembly")
        self.assertEqual(identity["repository"], OWNER.BASELINE_REPOSITORY)
        self.assertEqual(identity["repositoryId"], OWNER.BASELINE_REPOSITORY_ID)

    def test_new_source_repository_does_not_relabel_the_historical_baseline(self):
        self.assertEqual((OWNER.REPOSITORY, OWNER.REPOSITORY_ID),
                         ("abdualrhmansaeed12345-wq/Schooll-management", 1489506690))
        request, run, jobs = source_status()
        self.assertEqual(len(OWNER.checked_source_run(request, run, jobs)), 7)
        previous_run, artifacts = baseline()
        identity = OWNER.checked_baseline_run(previous_run, artifacts)
        self.assertNotEqual(identity["repository"], request["repository"])
        self.assertNotEqual(identity["repositoryId"], run["repository"]["id"])

    def test_current_source_rejects_old_or_mixed_repository_identities(self):
        for name, repository_id, head_id in (
                (OWNER.BASELINE_REPOSITORY, OWNER.BASELINE_REPOSITORY_ID, OWNER.BASELINE_REPOSITORY_ID),
                (OWNER.REPOSITORY, OWNER.BASELINE_REPOSITORY_ID, OWNER.REPOSITORY_ID),
                (OWNER.BASELINE_REPOSITORY, OWNER.REPOSITORY_ID, OWNER.REPOSITORY_ID),
                (OWNER.REPOSITORY, OWNER.REPOSITORY_ID, OWNER.BASELINE_REPOSITORY_ID)):
            with self.subTest(name=name, repository_id=repository_id, head_id=head_id):
                request, run, jobs = source_status()
                run["repository"] = {"full_name": name, "id": repository_id}
                run["head_repository"] = {"id": head_id}
                with self.assertRaisesRegex(ValueError, "Source workflow repository differs"):
                    OWNER.checked_source_run(request, run, jobs)

    def test_historical_baseline_rejects_new_or_mixed_repository_identities(self):
        for name, repository_id, head_id in (
                (OWNER.REPOSITORY, OWNER.REPOSITORY_ID, OWNER.REPOSITORY_ID),
                (OWNER.BASELINE_REPOSITORY, OWNER.REPOSITORY_ID, OWNER.BASELINE_REPOSITORY_ID),
                (OWNER.REPOSITORY, OWNER.BASELINE_REPOSITORY_ID, OWNER.BASELINE_REPOSITORY_ID),
                (OWNER.BASELINE_REPOSITORY, OWNER.BASELINE_REPOSITORY_ID, OWNER.REPOSITORY_ID)):
            with self.subTest(name=name, repository_id=repository_id, head_id=head_id):
                run, artifacts = baseline()
                run["repository"] = {"full_name": name, "id": repository_id}
                run["head_repository"] = {"id": head_id}
                with self.assertRaisesRegex(ValueError, "Baseline QA repository differs"):
                    OWNER.checked_baseline_run(run, artifacts)
        for key in ("repository_id", "head_repository_id"):
            with self.subTest(artifact_origin=key):
                run, artifacts = baseline()
                artifacts["artifacts"][0]["workflow_run"][key] = OWNER.REPOSITORY_ID
                with self.assertRaisesRegex(ValueError, "Baseline artifact provenance differs"):
                    OWNER.checked_baseline_run(run, artifacts)

    def test_prepare_routes_verified_build_and_baseline_to_their_own_repositories(self):
        request, run, jobs = source_status()
        previous_run, artifacts = baseline()
        source_api = "repos/abdualrhmansaeed12345-wq/Schooll-management/actions/runs/123"
        baseline_api = "repos/abdualr/Schoolmanagement/actions/runs/47832148686"
        responses = [json.dumps(value) for value in (run, jobs, previous_run, artifacts)]
        with tempfile.TemporaryDirectory() as directory, \
                mock.patch.dict(OWNER.os.environ, {"RUNNER_TEMP": directory}), \
                mock.patch.object(OWNER, "read_request", return_value=request), \
                mock.patch.object(OWNER, "read_baseline_transfer_pin", return_value=None), \
                mock.patch.object(OWNER.subprocess, "check_output", side_effect=responses) as api, \
                mock.patch("builtins.print"):
            output = Path(directory) / "github-output"
            OWNER.prepare(output)
            self.assertEqual(api.call_args_list, [
                mock.call(["gh", "api", source_api], text=True, timeout=60),
                mock.call(["gh", "api", source_api + "/jobs?per_page=100&filter=latest"], text=True, timeout=60),
                mock.call(["gh", "api", baseline_api], text=True, timeout=60),
                mock.call(["gh", "api", baseline_api + "/artifacts?per_page=100"], text=True, timeout=60),
            ])
            values = dict(line.split("=", 1) for line in output.read_text().splitlines())
            self.assertEqual(values["build_repository"], request["repository"])
            self.assertEqual(values["baseline_repository"], "abdualr/Schoolmanagement")
            proof = json.loads((Path(directory) / "owner737-proof/BASELINE_QA_PIN737.json").read_text())
            self.assertEqual(proof["repositoryId"], 1486948147)
            self.assertEqual(proof["repository"], values["baseline_repository"])

    def test_baseline_requires_exact_same_repository_run_and_workflow(self):
        for key, value in (("id", 123), ("head_sha", "f" * 40), ("head_branch", "main"),
                           ("path", ".github/workflows/school732-owner.yml"),
                           ("event", "workflow_dispatch"), ("run_attempt", 2),
                           ("status", "in_progress"), ("conclusion", "failure"),
                           ("head_repository", {"id": 99}),
                           ("repository", {"full_name": "foreign/repo", "id": OWNER.BASELINE_REPOSITORY_ID})):
            run, artifacts = baseline()
            run[key] = value
            with self.assertRaises(ValueError):
                OWNER.checked_baseline_run(run, artifacts)

    def test_expired_ambiguous_tampered_or_foreign_baseline_artifact_is_rejected(self):
        for key, value in (("id", 123), ("expired", True), ("digest", "sha256:" + "f" * 64),
                           ("size_in_bytes", 1), ("workflow_run", {})):
            run, artifacts = baseline()
            artifacts["artifacts"][0][key] = value
            with self.assertRaises(ValueError):
                OWNER.checked_baseline_run(run, artifacts)
        for mode in ("incomplete", "duplicate", "foreign-origin"):
            run, artifacts = baseline()
            if mode == "incomplete":
                artifacts["total_count"] = 2
            elif mode == "duplicate":
                artifacts["artifacts"].append(copy.deepcopy(artifacts["artifacts"][0]))
                artifacts["total_count"] = 2
            else:
                artifacts["artifacts"][0]["workflow_run"]["repository_id"] = 99
            with self.assertRaises(ValueError):
                OWNER.checked_baseline_run(run, artifacts)

    def test_changed_candidate_bytes_fail_before_any_emulator_action(self):
        _, request = fixture()
        with tempfile.TemporaryDirectory() as directory:
            temp = Path(directory)
            signed = temp / "owner737-signed"
            signed.mkdir()
            proof = {key: request[key] for key in ("sourceCommit", "applicationTree", "buildRun",
                     "versionCode", "versionName", "ownerCertificateSha256")}
            proof.update(applicationId=OWNER.PACKAGE, ownerSignaturesVerified=True,
                         exactCompiledPayloadPreserved=True, files=[])
            for name in (OWNER.APK_NAME, OWNER.AAB_NAME):
                (signed / name).write_bytes(b"original")
                proof["files"].append({"name": name, "bytes": 8,
                                       "sha256": hashlib.sha256(b"original").hexdigest()})
            (signed / "SIGNED_CANDIDATES.json").write_text(json.dumps(proof))
            (signed / OWNER.APK_NAME).write_bytes(b"tampered")
            with mock.patch.object(OWNER, "adb") as adb:
                with self.assertRaisesRegex(ValueError, "Signed candidate bytes differ"):
                    OWNER.verified_packages(temp, request, temp)
                adb.assert_not_called()

    def test_baseline_apk_hash_and_assembly_proof_are_checked_before_signature_verifier(self):
        _, request = fixture()
        for mode in ("good", "apk-tamper", "sourceCommit", "buildRun", "ownerCertificateSha256", "candidateOnly", "manifest"):
            with self.subTest(mode=mode), tempfile.TemporaryDirectory() as directory:
                temp = Path(directory)
                signed, previous = temp / "owner737-signed", temp / "owner737-baseline"
                signed.mkdir()
                previous.mkdir()
                digest = hashlib.sha256(b"original").hexdigest()
                proof = {key: request[key] for key in ("sourceCommit", "applicationTree", "buildRun",
                         "versionCode", "versionName", "ownerCertificateSha256")}
                proof.update(applicationId=OWNER.PACKAGE, ownerSignaturesVerified=True,
                             exactCompiledPayloadPreserved=True, files=[])
                for name in (OWNER.APK_NAME, OWNER.AAB_NAME):
                    (signed / name).write_bytes(b"original")
                    proof["files"].append({"name": name, "bytes": 8, "sha256": digest})
                (signed / "SIGNED_CANDIDATES.json").write_text(json.dumps(proof))
                (previous / OWNER.BASELINE_NAME).write_bytes(b"tampered" if mode == "apk-tamper" else b"original")
                baseline_proof = {"sourceCommit": OWNER.BASELINE_BUILD_COMMIT,
                    "applicationTree": OWNER.BASELINE_APPLICATION_TREE, "buildRun": OWNER.BASELINE_BUILD_RUN,
                    "applicationId": OWNER.PACKAGE, "versionCode": OWNER.BASELINE_VERSION,
                    "versionName": OWNER.BASELINE_DISPLAY, "ownerCertificateSha256": OWNER.CERT,
                    "ownerSignaturesVerified": True, "exactCompiledPayloadPreserved": True,
                    "candidateOnly": True, "files": [{"name": OWNER.BASELINE_NAME,
                        "bytes": 8, "sha256": digest}]}
                if mode in ("sourceCommit", "buildRun", "ownerCertificateSha256", "candidateOnly"):
                    baseline_proof[mode] = "changed"
                if mode == "manifest":
                    baseline_proof["files"][0]["sha256"] = "f" * 64
                (previous / "SIGNED_CANDIDATES.json").write_text(json.dumps(baseline_proof))
                signature = "\n".join(("certificate SHA-256 digest: " + OWNER.CERT,
                    "Verified using v2 scheme (APK Signature Scheme v2): true",
                    "Verified using v3 scheme (APK Signature Scheme v3): true"))
                with mock.patch.object(OWNER, "BASELINE_SHA", digest), \
                        mock.patch.object(OWNER, "BASELINE_BYTES", 8), \
                        mock.patch.object(OWNER, "read_baseline_transfer_pin", return_value=None), \
                        mock.patch.object(OWNER.subprocess, "check_output", return_value=signature) as verifier:
                    if mode == "good":
                        old, new = OWNER.verified_packages(temp, request, temp)
                        self.assertEqual(old, previous / OWNER.BASELINE_NAME)
                        self.assertEqual(new, signed / OWNER.APK_NAME)
                        verifier.assert_called_once()
                    else:
                        with self.assertRaises(ValueError):
                            OWNER.verified_packages(temp, request, temp)
                        verifier.assert_not_called()

    def test_disposable_upgrade_refuses_a_physical_device(self):
        _, request = fixture()
        with tempfile.TemporaryDirectory() as directory, \
                mock.patch.dict(OWNER.os.environ, {"RUNNER_TEMP": directory, "GITHUB_ACTIONS": "true"}), \
                mock.patch.object(OWNER, "read_request", return_value=request), \
                mock.patch.object(OWNER, "verified_packages", return_value=(Path("old.apk"), Path("new.apk"))), \
                mock.patch.object(OWNER, "adb", return_value="physical-device-737") as adb, \
                mock.patch("builtins.print"):
            with self.assertRaisesRegex(ValueError, "physical Android device"):
                OWNER.run()
            adb.assert_called_once_with("get-serialno")
            report = json.loads((Path(directory) / "owner737-proof/ANDROID_OWNER_UPGRADE.json").read_text())
            self.assertFalse(report["completed"])


if __name__ == "__main__":
    unittest.main()
