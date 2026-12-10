"""Pure synthetic package inventory compatibility; no updater or live service."""
import tempfile
import unittest
from pathlib import Path
from fixtures503 import LEGACY, contract, make_package, make_previous, seal


class Upgrade503Tests(unittest.TestCase):
    def test_accepts_verified_496_495_and_494_packages(self):
        for version in (502, 499, 497, 496, 495, 494):
            with self.subTest(version=version), tempfile.TemporaryDirectory(prefix="hosted503-previous-") as folder:
                root = Path(folder)
                candidate = make_package(root)
                seal(root, f"SchoolManagement.SyncApi-{version}-linux-x64")
                self.assertEqual(contract.verify_previous(root, candidate, LEGACY)["kind"], "installed-manifest")

    def test_preserves_legacy_492_inventory_compatibility(self):
        with tempfile.TemporaryDirectory(prefix="hosted503-legacy-") as folder:
            root = Path(folder)
            candidate = make_package(root / "candidate")
            previous = root / "previous"
            legacy = make_previous(previous)
            self.assertEqual(contract.verify_previous(previous, candidate, legacy)["kind"], "verified-legacy492-layout")

    def test_tampered_496_cannot_be_adopted(self):
        with tempfile.TemporaryDirectory(prefix="hosted503-tampered-") as folder:
            root = Path(folder)
            candidate = make_package(root)
            seal(root, "SchoolManagement.SyncApi-496-linux-x64")
            (root / "app/SchoolManagement.SyncApi.dll").write_bytes(b"TAMPERED-SYNTHETIC503")
            with self.assertRaises(contract.ContractError) as caught:
                contract.verify_previous(root, candidate, LEGACY)
            self.assertEqual(caught.exception.code, "PACKAGE_HASH_MISMATCH")

    def test_unknown_previous_package_still_refused(self):
        with tempfile.TemporaryDirectory(prefix="hosted503-unknown-") as folder:
            root = Path(folder)
            candidate = make_package(root)
            seal(root, "SchoolManagement.SyncApi-999-linux-x64")
            with self.assertRaises(contract.ContractError) as caught:
                contract.verify_previous(root, candidate, LEGACY)
            self.assertEqual(caught.exception.code, "PREVIOUS_RELEASE_UNSUPPORTED")

    def test_current_identity_and_existing_registration_guards(self):
        self.assertEqual(contract.PACKAGE_NAME, "SchoolManagement.SyncApi-503-linux-x64")
        source = Path(__file__).resolve().parents[2] / "Deployment/Hosted503"
        text = (source / "install-ubuntu.sh").read_text(encoding="utf-8")
        self.assertIn("NativeApi__AllowSchoolRegistration=false", text)
        self.assertIn("NativeApi__HostedRegistration489Enabled=true", text)


if __name__ == "__main__":
    unittest.main()
