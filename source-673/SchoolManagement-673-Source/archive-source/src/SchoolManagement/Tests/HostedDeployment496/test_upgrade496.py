"""Synthetic package compatibility only; no updater, systemd, network or database."""
import tempfile
import unittest
from pathlib import Path
from fixtures496 import LEGACY, contract, make_package, seal


class Upgrade496Tests(unittest.TestCase):
    def test_accepts_verified_495_and_preserves_494_compatibility(self):
        for version in (495, 494):
            with self.subTest(version=version), tempfile.TemporaryDirectory(prefix="hosted496-previous-") as folder:
                root = Path(folder)
                candidate = make_package(root)
                seal(root, f"SchoolManagement.SyncApi-{version}-linux-x64")
                result = contract.verify_previous(root, candidate, LEGACY)
                self.assertEqual(result["kind"], "installed-manifest")

    def test_tampered_495_is_rejected(self):
        with tempfile.TemporaryDirectory(prefix="hosted496-tampered-") as folder:
            root = Path(folder)
            candidate = make_package(root)
            seal(root, "SchoolManagement.SyncApi-495-linux-x64")
            (root / "app/SchoolManagement.SyncApi.dll").write_bytes(b"CHANGED-SYNTHETIC496")
            with self.assertRaises(contract.ContractError) as caught:
                contract.verify_previous(root, candidate, LEGACY)
            self.assertEqual(caught.exception.code, "PACKAGE_HASH_MISMATCH")

    def test_unknown_previous_version_is_not_adopted(self):
        with tempfile.TemporaryDirectory(prefix="hosted496-unknown-") as folder:
            root = Path(folder)
            candidate = make_package(root)
            seal(root, "SchoolManagement.SyncApi-999-linux-x64")
            with self.assertRaises(contract.ContractError) as caught:
                contract.verify_previous(root, candidate, LEGACY)
            self.assertEqual(caught.exception.code, "PREVIOUS_RELEASE_UNSUPPORTED")

    def test_new_candidate_has_exact_496_identity(self):
        self.assertEqual(contract.PACKAGE_NAME, "SchoolManagement.SyncApi-496-linux-x64")
        source = Path(__file__).resolve().parents[2] / "Deployment" / "Hosted496"
        install = (source / "install-ubuntu.sh").read_text(encoding="utf-8")
        self.assertIn("NativeApi__AllowSchoolRegistration=false", install)
        self.assertIn("NativeApi__HostedRegistration489Enabled=true", install)


if __name__ == "__main__":
    unittest.main()
