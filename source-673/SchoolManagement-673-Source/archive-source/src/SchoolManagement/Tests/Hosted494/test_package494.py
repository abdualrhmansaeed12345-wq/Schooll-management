import ast
import hashlib
import json
from pathlib import Path
import tempfile
import unittest

from fixtures494 import SOURCE, LEGACY, LEGACY_BYTES, contract, make_package, make_previous, seal, write


class Package494Tests(unittest.TestCase):
    def setUp(self):
        self.area = tempfile.TemporaryDirectory(prefix="hosted494-package-")
        self.addCleanup(self.area.cleanup)
        self.root = Path(self.area.name) / "package"
        self.good = make_package(self.root)

    def rejects(self, code, call):
        with self.assertRaises(contract.ContractError) as caught:
            call()
        self.assertEqual(caught.exception.code, code)

    def test_complete_contract_has79_app_files_and_all15_support_files(self):
        files = self.good["manifest"]["files"]
        self.assertEqual(sum(x.startswith("app/") for x in files), 79)
        self.assertEqual(len(files), 94)
        self.assertTrue(contract.SUPPORT_FILES.issubset(files))

    def test_accepted492_compatibility_manifest_is_exact_and_pinned(self):
        self.assertEqual(hashlib.sha256(LEGACY_BYTES).hexdigest(), contract.LEGACY492_MANIFEST_SHA256)
        self.assertEqual(LEGACY["package"], "SchoolManagement.SyncApi-492-linux-x64")
        self.rejects("LEGACY492_MANIFEST_CHANGED", lambda: contract.legacy_manifest(LEGACY_BYTES + b" "))

    def test_missing_hosted008_and_rule_or_check_script_cannot_hide_in_resealed_manifest(self):
        for name in ("app/HostedSql/008_hosted_invites489.sql", "app/Sql/005_native_ack.sql",
                     "app/BusinessRules/native-api337-rules.js", "app/Npgsql.dll",
                     "deploy/check-https.py", "deploy/verify-package.py", "deploy/update-ubuntu.py"):
            with self.subTest(name=name):
                old = (self.root / name).read_bytes()
                (self.root / name).unlink()
                seal(self.root)
                self.rejects("PACKAGE_REQUIRED_FILE_MISSING", lambda: contract.verify_package(self.root, LEGACY))
                write(self.root / name, old)
                seal(self.root)

    def test_payload_tampering_is_detected(self):
        (self.root / "app/SchoolManagement.SyncApi.dll").write_bytes(b"wrong-binary")
        self.rejects("PACKAGE_HASH_MISMATCH", lambda: contract.verify_package(self.root, LEGACY))

    def test_extra_unlisted_payload_is_detected(self):
        write(self.root / "app/extra.dll", b"unlisted")
        self.rejects("PACKAGE_UNLISTED_OR_MISSING_FILE", lambda: contract.verify_package(self.root, LEGACY))

    def test_resealed_extra_file_is_outside_current_release_contract(self):
        write(self.root / "app/extra.dll", b"unlisted")
        seal(self.root)
        self.rejects("PACKAGE_FILE_OUTSIDE494_CONTRACT", lambda: contract.verify_package(self.root, LEGACY))

    def test_empty_manifest_is_not_a_successful_hash_check(self):
        value = {"format": 1, "package": contract.PACKAGE_NAME, "createdUtc": "2026-11-04T00:00:00Z", "files": {}}
        self.rejects("PACKAGE_MANIFEST_FILES_INVALID", lambda: contract.manifest(json.dumps(value).encode()))

    def test_duplicate_json_key_is_rejected(self):
        self.rejects("JSON_DUPLICATE_KEY", lambda: contract.parse_json(b'{"files":{},"files":{}}'))

    def test_manifest_paths_are_literal_relative_public_payload(self):
        for name in ("../outside", "/etc/passwd", "app//x", "app/./x", "app/../x", "app\\x", "app/$x", "app/a b", ".env", "app/client.key", "data/database.dump"):
            with self.subTest(name=name), self.assertRaises(contract.ContractError):
                contract.relative_path(name)

    def test_file_symlink_even_inside_fixture_is_rejected(self):
        target = self.root / "app/Jint.dll"
        target.unlink()
        target.symlink_to(self.root / "app/Npgsql.dll")
        self.rejects("FILESYSTEM_LINK_REJECTED", lambda: contract.verify_package(self.root, LEGACY))

    def test_build_metadata_must_match_published_backend(self):
        path = self.root / "BUILD_AND_QA.json"
        value = json.loads(path.read_text())
        value["backendSha256"] = "0" * 64
        path.write_text(json.dumps(value))
        seal(self.root)
        self.rejects("BUILD_METADATA_BACKEND_MISMATCH", lambda: contract.verify_package(self.root, LEGACY))

    def test_optional_hosted_publish_cannot_be_omitted(self):
        path = self.root / "BUILD_AND_QA.json"
        value = json.loads(path.read_text())
        value["includeHostedProvisioning489"] = False
        path.write_text(json.dumps(value))
        seal(self.root)
        self.rejects("BUILD_METADATA_TARGET_UNSUPPORTED", lambda: contract.verify_package(self.root, LEGACY))

    def test_verified_legacy_layout_needs_no_preexisting_check_helpers(self):
        old = Path(self.area.name) / "legacy"
        fixture_legacy = make_previous(old)
        prior = contract.verify_previous(old, self.good, fixture_legacy)
        self.assertEqual(prior["kind"], "verified-legacy492-layout")
        self.assertEqual(len(prior["inventory"]), 81)
        self.assertFalse((old / "deploy/check-https.py").exists())

    def test_modified_legacy_app_fails_before_planning(self):
        old = Path(self.area.name) / "legacy"
        fixture_legacy = make_previous(old)
        (old / "app/SchoolManagement.SyncApi.dll").write_bytes(b"unexpected")
        self.rejects("LEGACY492_INSTALLATION_CHANGED", lambda: contract.verify_previous(old, self.good, fixture_legacy))

    def test_legacy_missing_backup_helper_is_explicitly_unsupported(self):
        old = Path(self.area.name) / "legacy"
        fixture_legacy = make_previous(old)
        (old / "deploy/backup-ubuntu.sh").unlink()
        self.rejects("LEGACY492_INSTALLATION_INCOMPLETE", lambda: contract.verify_previous(old, self.good, fixture_legacy))

    def test_repeat_complete_install_verifies_its_manifest(self):
        prior = contract.verify_previous(self.root, self.good, LEGACY)
        self.assertEqual(prior["kind"], "installed-manifest")
        self.assertEqual(prior["inventory"], self.good["inventory"])

    def test_pure_module_import_boundary(self):
        tree = ast.parse((SOURCE / "hosted_contract494.py").read_text())
        imports = []
        for node in ast.walk(tree):
            if isinstance(node, ast.Import):
                imports.extend(x.name for x in node.names)
            elif isinstance(node, ast.ImportFrom):
                imports.append(node.module)
            elif isinstance(node, ast.Call) and isinstance(node.func, ast.Name):
                self.assertNotIn(node.func.id, ("exec", "eval", "__import__", "compile"))
        self.assertLessEqual(set(imports), {"__future__", "hashlib", "json", "re", "stat", "pathlib", "urllib.parse"})

    def test_first_install_retains_guards_and_installs_full_tree(self):
        source = (SOURCE / "install-ubuntu.sh").read_text()
        self.assertIn('for item in /opt/school-hosted-sync492 /etc/school-hosted-sync492', source)
        self.assertIn('if [ "$db_count" != 0 ] || [ "$role_count" != 0 ]', source)
        self.assertIn("Port 5088 is already in use", source)
        self.assertIn('"$root"/app/HostedSql/008_hosted_invites489.sql', source)
        self.assertIn('cp -a "$root/." /opt/school-hosted-sync492/', source)
        self.assertIn('chown -R root:root /opt/school-hosted-sync492', source)
        self.assertIn('python3 /opt/school-hosted-sync492/deploy/verify-package.py', source)
        self.assertNotIn('cp -a "$root/app/."', source)


if __name__ == "__main__":
    unittest.main()
