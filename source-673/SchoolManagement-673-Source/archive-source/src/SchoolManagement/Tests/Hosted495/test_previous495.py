import tempfile
import unittest
from pathlib import Path
from fixtures494 import LEGACY, contract, make_package, seal


class Previous495Tests(unittest.TestCase):
    def test_verified_complete_494_installation_can_upgrade(self):
        with tempfile.TemporaryDirectory(prefix="hosted495-prior-") as folder:
            root = Path(folder)
            candidate = make_package(root)
            seal(root, "SchoolManagement.SyncApi-494-linux-x64")
            result = contract.verify_previous(root, candidate, LEGACY)
            self.assertEqual(result["kind"], "installed-manifest")
            (root / "app/SchoolManagement.SyncApi.dll").write_bytes(b"CHANGED-SYNTHETIC")
            with self.assertRaises(contract.ContractError) as caught:
                contract.verify_previous(root, candidate, LEGACY)
            self.assertEqual(caught.exception.code, "PACKAGE_HASH_MISMATCH")

    def test_unknown_version_is_not_silently_treated_as_previous(self):
        with tempfile.TemporaryDirectory(prefix="hosted495-unknown-") as folder:
            root = Path(folder)
            candidate = make_package(root)
            seal(root, "SchoolManagement.SyncApi-999-linux-x64")
            with self.assertRaises(contract.ContractError) as caught:
                contract.verify_previous(root, candidate, LEGACY)
            self.assertEqual(caught.exception.code, "PREVIOUS_RELEASE_UNSUPPORTED")
