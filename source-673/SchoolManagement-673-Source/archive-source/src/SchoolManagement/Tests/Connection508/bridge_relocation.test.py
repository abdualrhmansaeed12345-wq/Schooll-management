#!/usr/bin/env python3
"""Synthetic private fixtures only; no real service, database, school, or network."""
from __future__ import annotations
import copy
import hashlib
from datetime import datetime, timedelta, timezone
import importlib.util
import io
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
import zipfile

from cryptography import x509
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import ec
from cryptography.x509.oid import NameOID

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "Tools" / "ServerMigration508"))
import migration508 as M
import bridge_relocation508 as B


class ServiceFixture:
    def __init__(self, school, executable):
        self.value = {"name": "IntegratedSchool-" + school, "binaryPath": '"' + str(executable) + '" --service ' + school, "account": "NT AUTHORITY\\LocalService", "state": "Running", "startMode": "Enabled", "processId": 508}
        self.calls = 0
        self.fail = False
        self.listeners = set()

    def snapshot(self):
        return dict(self.value)

    def disable_and_stop(self):
        self.calls += 1
        if self.fail:
            raise B.BridgeError("SYNTHETIC_STOP_FAILURE508")
        self.value.update(state="Stopped", startMode="Disabled", processId=0)
        return self.snapshot()

    def listening_ports(self):
        return set(self.listeners)


class BridgeRelocation508Tests(unittest.TestCase):
    def setUp(self):
        self.temporary = tempfile.TemporaryDirectory(prefix="synthetic-bridge508-")
        self.addCleanup(self.temporary.cleanup)
        self.root = Path(self.temporary.name)
        B._protect(self.root, True)
        self.school = "SCH-TESTINGX"
        self.home = self.root / "installation" / "artifacts" / "LocalHost435" / self.school
        self.directory = self.home / "bridge"
        self.directory.mkdir(parents=True, mode=0o700)
        B._protect(self.directory, True); B._protect(self.home, True)
        self.executable = self.home.parents[2] / "SchoolSetup.exe"
        self.executable.write_bytes(b"synthetic fixture, not an executable")
        self.service = ServiceFixture(self.school, self.executable)
        self.source_path = self.root / "source-identity.private.json"
        self.destination_path = self.root / "destination-identity.private.json"
        M.create_identity508(self.source_path); M.create_identity508(self.destination_path)
        self.source = M.read_identity508(self.source_path)
        self.destination = M.read_identity508(self.destination_path)
        key = ec.generate_private_key(ec.SECP256R1())
        subject = x509.Name([x509.NameAttribute(NameOID.COMMON_NAME, "Synthetic bridge508 fixture")])
        now = datetime.now(timezone.utc)
        cert = (x509.CertificateBuilder().subject_name(subject).issuer_name(subject).public_key(key.public_key()).serial_number(x509.random_serial_number()).not_valid_before(now - timedelta(minutes=1)).not_valid_after(now + timedelta(days=1)).sign(key, hashes.SHA256()))
        self.profile = {"version": 1, "schoolId": self.school, "authorityId": "LAN435-" + "a" * 32, "localEndpoint": "https://192.168.50.20:7443/api/sync", "cloudEndpoint": "https://school-relay.fixture.invalid/hybrid435/" + self.school + "/api/sync", "certificateSha256": cert.fingerprint(hashes.SHA256()).hex(), "mode": "local-relay"}
        self.cert = cert.public_bytes(serialization.Encoding.PEM)
        self.key = key.private_bytes(serialization.Encoding.PEM, serialization.PrivateFormat.PKCS8, serialization.NoEncryption())
        self.peer = b"b" * 64 + b"\r\n"
        self.bootstrap = b"\xef\xbb\xbf" + b"7" * 64 + b"\r\n"
        B._write_new(self.home / "bootstrap.private", self.bootstrap)
        for name, value in (("server-cert.pem", self.cert), ("server-key.pem", self.key), ("peer-secret.private", self.peer)):
            B._write_new(self.directory / name, value)
        self.config = {"profile": self.profile, "listen": "0.0.0.0:7443", "backend": "http://127.0.0.1:5153/api/sync", "certFile": str(self.directory / "server-cert.pem"), "keyFile": str(self.directory / "server-key.pem"), "peerSecretFile": str(self.directory / "peer-secret.private"), "maxRequestBytes": 8388608, "maxResponseBytes": 8388608}
        self.config_path = self.directory / "local-host.json"
        B._write_new(self.config_path, B.canonical(self.config))
        B._write_new(self.home / "host.json", B.canonical({"schoolId": self.school, "home": str(self.home), "databasePort": 5544, "apiPort": 5153, "tlsPort": 7443, "credentialFirstLogin508Enabled": True}))
        self.info = B.inspect_bridge508(self.config_path)
        self.binding = {"transferId": "c" * 32, "schoolId": self.school, "stableEndpoint": self.profile["localEndpoint"], "sourceNodeId": self.source["nodeId"], "destinationNodeId": self.destination["nodeId"], "snapshotDigest": "d" * 64, "archiveSha256": "e" * 64, "bridgeIdentitySha256": self.info["bridgeIdentitySha256"], "readinessReceiptSha256": "f" * 64, "serverBootstrapCommitment508": B.bootstrap_commitment508(self.bootstrap)}
        self.export = self.receipt("source-export508", self.source, sourceFrozen=True)
        self.verified = self.receipt("destination-verified508", self.destination, databaseVerified=True, destinationState="Verified")
        self.bundle = self.root / "bridge.private.zip"
        self.target = self.root / "destination-bridge"
        self.stop_receipt = self.root / "source-stop508.json"
        self.committed = self.receipt("retirement-committed508", self.source, sourceDatabaseState="Retired", verifiedReceiptSha256=M.receipt_hash(self.verified))

    def receipt(self, kind, identity, **extra):
        return M.sign_receipt({"format": 508, "kind": kind, **self.binding, **extra}, identity)

    def export_bundle(self):
        return B.export_bridge508(self.config_path, self.export, self.source, self.bundle, controller=self.service)

    def stage(self):
        self.export_bundle()
        return B.stage_bridge508(self.bundle, self.source["publicKey"], self.verified, self.destination, self.target, "http://127.0.0.1:6153/api/sync", "127.0.0.1:7443", "127.0.0.1:8153")

    def retirement(self, **extra):
        stop = B.stop_source_bridge508(self.config_path, self.committed, self.source, self.stop_receipt, controller=self.service)
        return self.receipt("source-retired508", self.source, sourceDatabaseState="Retired", bridgeStopped=True, restartDisabled=True, stopReceiptSha256=M.receipt_hash(stop), verifiedReceiptSha256=M.receipt_hash(self.verified), **extra)

    def active(self, retired):
        return self.receipt("destination-active508", self.destination, destinationDatabaseState="Active", serverBootstrapVerified508=True, retirementReceiptSha256=M.receipt_hash(retired))

    def test_inspection_contains_no_private_material_and_is_read_only(self):
        before = self.config_path.read_bytes()
        info = B.inspect_bridge508(self.config_path)
        text = B.canonical(info)
        self.assertEqual(info["profile"], self.profile)
        self.assertNotIn(b"PRIVATE KEY", text); self.assertNotIn(self.peer.strip(), text)
        self.assertEqual(self.config_path.read_bytes(), before)
        self.assertFalse(self.bundle.exists())

    def test_raw_certificate_key_peer_and_logical_profile_preserved_exactly(self):
        result = self.stage()
        self.assertFalse(result["activated"])
        for name, data in (("server-cert.pem", self.cert), ("server-key.pem", self.key), ("peer-secret.private", self.peer), ("bootstrap.private", self.bootstrap)):
            self.assertEqual((self.target / name).read_bytes(), data)
        actual = json.loads((self.target / "local-host.json").read_text())
        self.assertEqual(actual["profile"], self.profile)
        self.assertEqual(actual["backend"], "http://127.0.0.1:6153/api/sync")
        self.assertEqual(actual["publicListen"], "127.0.0.1:8153")
        self.assertEqual(B.inspect_bridge508(self.target / "local-host.json")["bridgeIdentitySha256"], self.info["bridgeIdentitySha256"])
        self.assertEqual(self.service.calls, 0)
        self.assertFalse((self.target / "bridge-active.receipt.json").exists())

    def test_bootstrap_commitment_does_not_disclose_actual_attendance_hmac_key(self):
        inspected = B.inspect_source_bootstrap508(self.config_path)
        self.assertEqual(inspected["serverBootstrapCommitment508"], self.binding["serverBootstrapCommitment508"])
        key = hashlib.sha256(self.bootstrap.decode('utf-8-sig').strip().encode()).hexdigest()
        self.assertNotIn(key.encode(), B.canonical(inspected))
        self.assertNotIn(self.bootstrap.strip(), B.canonical(inspected))
        original_ascii = b"7" * 64
        self.assertNotEqual(B.bootstrap_commitment508(original_ascii), hashlib.sha256(original_ascii).hexdigest())
        self.export_bundle()
        with zipfile.ZipFile(self.bundle) as archive:
            receipt = json.loads(archive.read('bridge-export.receipt.json'))
            entry = receipt['payload']['files']['bootstrap.private']
            self.assertEqual(set(entry), {'size', 'commitment508'})
            self.assertNotIn(key.encode(), B.canonical(receipt))
            self.assertEqual(archive.read('bootstrap.private'), self.bootstrap)

    def test_original_bootstrap_change_refuses_private_export(self):
        (self.home/'bootstrap.private').write_bytes(b'8'*64)
        with self.assertRaisesRegex(B.BridgeError, 'SOURCE_BOOTSTRAP_CHANGED508'):
            self.export_bundle()
        self.assertFalse(self.bundle.exists())

    def test_missing_empty_oversized_or_non_utf8_bootstrap_is_refused(self):
        path = self.home/'bootstrap.private'
        for content in (b'', b' \r\n', b'x'*4097, b'\xff\xff'):
            path.write_bytes(content)
            with self.assertRaises(B.BridgeError):
                B.inspect_source_bootstrap508(self.config_path)
        path.unlink()
        with self.assertRaises(B.BridgeError):
            B.inspect_source_bootstrap508(self.config_path)

    def test_api_launcher_binds_only_the_verified_original_secret_file(self):
        self.stage()
        environment = B.api_environment508(self.target, {'PATH':'/synthetic', 'SCHOOL_BOOTSTRAP_KEY':''})
        self.assertEqual(environment['SCHOOL_BOOTSTRAP_KEY_FILE'], str(self.target/'bootstrap.private'))
        self.assertNotIn('SCHOOL_BOOTSTRAP_KEY', environment)
        self.assertEqual(environment['PATH'], '/synthetic')
        for values in ({'SCHOOL_BOOTSTRAP_KEY':'replacement'}, {'SCHOOL_BOOTSTRAP_KEY_FILE':str(self.root/'wrong.private')}):
            with self.assertRaises(B.BridgeError):
                B.api_environment508(self.target, values)

    def test_staged_bootstrap_tamper_blocks_api_and_bridge_activation(self):
        self.stage()
        retired = self.retirement(); active = self.active(retired)
        (self.target/'bootstrap.private').write_bytes(b'8'*64)
        for call in (lambda:B.api_environment508(self.target, {}), lambda:B.activate_bridge508(self.target,retired,active,self.destination)):
            with self.assertRaisesRegex(B.BridgeError, 'STAGED_BOOTSTRAP_CHANGED508'):
                call()
        self.assertFalse((self.target/'bridge-active.receipt.json').exists())

    def test_active_runtime_rechecks_bootstrap_on_every_start(self):
        self.stage()
        retired = self.retirement()
        B.activate_bridge508(self.target, retired, self.active(retired), self.destination)
        B.verify_activation508(self.target)
        (self.target/'bootstrap.private').write_bytes(b'8'*64)
        with self.assertRaisesRegex(B.BridgeError, 'STAGED_BOOTSTRAP_CHANGED508'):
            B.verify_activation508(self.target)

    def test_original_bootstrap_change_prevents_source_stop(self):
        (self.home/'bootstrap.private').write_bytes(b'8'*64)
        with self.assertRaisesRegex(B.BridgeError, 'SOURCE_BOOTSTRAP_CHANGED508'):
            self.retirement()
        self.assertEqual(self.service.calls, 0)

    def test_bootstrap_secret_cannot_enter_generic_extra_file_hashes(self):
        with self.assertRaisesRegex(M.MigrationError, 'BOOTSTRAP_SECRET_REQUIRES_PRIVATE_BRIDGE_BUNDLE'):
            M.asset_inventory508({'OriginalHost': self.home})

    def test_export_scope_contains_original_host_and_service_configs(self):
        result = self.export_bundle()
        with zipfile.ZipFile(self.bundle) as archive:
            self.assertEqual(archive.read("original-host-config.private.json"), (self.home / "host.json").read_bytes())
            self.assertEqual(json.loads(archive.read("original-service-config.private.json"))["binaryPath"], self.service.value["binaryPath"])
            self.assertNotIn("source-identity.private.json", archive.namelist())
            self.assertIn("database and external backups are separate", json.loads(archive.read("bridge-export.receipt.json"))["payload"]["scope"])
        self.assertTrue(result["containsPrivateOperationalKeys"])
        if os.name != "nt":
            self.assertEqual(self.bundle.stat().st_mode & 0o777, 0o600)

    def test_original_windows_setup_listener_on_explicit_lan_address_is_valid(self):
        self.config["listen"] = "192.168.50.20:7443"
        self.config_path.write_bytes(B.canonical(self.config))
        self.export_bundle()
        self.assertTrue(self.bundle.is_file())

    def test_empty_cloud_route_refused_before_export(self):
        self.config["profile"]["cloudEndpoint"] = ""
        self.config_path.write_bytes(B.canonical(self.config))
        with self.assertRaisesRegex(B.BridgeError, "PUBLIC_ROUTE_REQUIRED"):
            self.export_bundle()
        self.assertFalse(self.bundle.exists())

    def test_certificate_key_mismatch_refused(self):
        other = ec.generate_private_key(ec.SECP256R1()).private_bytes(serialization.Encoding.PEM, serialization.PrivateFormat.PKCS8, serialization.NoEncryption())
        (self.directory / "server-key.pem").write_bytes(other)
        with self.assertRaisesRegex(B.BridgeError, "CERTIFICATE_KEY_MISMATCH"):
            B.inspect_bridge508(self.config_path)

    def test_certificate_pin_mismatch_refused(self):
        self.config["profile"]["certificateSha256"] = "0" * 64
        self.config_path.write_bytes(B.canonical(self.config))
        with self.assertRaisesRegex(B.BridgeError, "CERTIFICATE_PROFILE_MISMATCH"):
            self.export_bundle()

    def test_source_school_mismatch_refused(self):
        foreign = self.receipt("source-export508", self.source, schoolId="SCH-FOREIGNX")
        with self.assertRaisesRegex(B.BridgeError, "BRIDGE_TRANSFER_MISMATCH"):
            B.export_bridge508(self.config_path, foreign, self.source, self.bundle, controller=self.service)
        self.assertFalse(self.bundle.exists())

    def test_source_host_mismatch_refused(self):
        (self.home / "host.json").write_bytes(B.canonical({"schoolId": "SCH-FOREIGNX", "home": str(self.home)}))
        with self.assertRaisesRegex(B.BridgeError, "SOURCE_HOST_PROFILE_MISMATCH"):
            self.export_bundle()

    def test_existing_bundle_never_overwritten(self):
        self.export_bundle(); before = self.bundle.read_bytes()
        with self.assertRaises(FileExistsError):
            self.export_bundle()
        self.assertEqual(self.bundle.read_bytes(), before)

    def test_existing_target_never_modified(self):
        self.export_bundle(); self.target.mkdir(); sentinel = self.target / "existing-school.txt"; sentinel.write_text("preserve")
        with self.assertRaises(FileExistsError):
            B.stage_bridge508(self.bundle, self.source["publicKey"], self.verified, self.destination, self.target, "http://127.0.0.1:6153/api/sync", "127.0.0.1:7443")
        self.assertEqual(list(self.target.iterdir()), [sentinel]); self.assertEqual(sentinel.read_text(), "preserve")

    def test_unverified_destination_refuses_before_target_created(self):
        self.export_bundle()
        wrong = self.receipt("destination-offer508", self.destination)
        with self.assertRaisesRegex(M.MigrationError, "RECEIPT_KIND_MISMATCH"):
            B.stage_bridge508(self.bundle, self.source["publicKey"], wrong, self.destination, self.target, "http://127.0.0.1:6153/api/sync", "127.0.0.1:7443")
        self.assertFalse(self.target.exists())

    def test_wrong_transfer_or_readiness_receipt_refused(self):
        self.export_bundle()
        for field in ("transferId", "snapshotDigest", "archiveSha256", "readinessReceiptSha256"):
            wrong = self.receipt("destination-verified508", self.destination, **{field: "0" * len(self.binding[field])})
            with self.subTest(field=field), self.assertRaisesRegex(B.BridgeError, "BRIDGE_TRANSFER_MISMATCH"):
                B.stage_bridge508(self.bundle, self.source["publicKey"], wrong, self.destination, self.target, "http://127.0.0.1:6153/api/sync", "127.0.0.1:7443")
        self.assertFalse(self.target.exists())

    def test_signed_but_unready_database_is_not_a_verified_destination(self):
        self.export_bundle()
        for fields in ({"databaseVerified": False, "destinationState": "Verified"}, {"databaseVerified": True, "destinationState": "Frozen"}):
            wrong = self.receipt("destination-verified508", self.destination, **fields)
            with self.subTest(fields=fields), self.assertRaisesRegex(B.BridgeError, "DESTINATION_DATABASE_NOT_VERIFIED"):
                B.stage_bridge508(self.bundle, self.source["publicKey"], wrong, self.destination, self.target, "http://127.0.0.1:6153/api/sync", "127.0.0.1:7443")
        self.assertFalse(self.target.exists())

    def test_wrong_pinned_source_key_refused(self):
        self.export_bundle()
        with self.assertRaisesRegex(M.MigrationError, "RECEIPT_SIGNER_MISMATCH"):
            B.stage_bridge508(self.bundle, self.destination["publicKey"], self.verified, self.destination, self.target, "http://127.0.0.1:6153/api/sync", "127.0.0.1:7443")

    def test_tampered_private_bundle_refused_before_target_created(self):
        self.export_bundle()
        with zipfile.ZipFile(self.bundle) as archive:
            files = {name: archive.read(name) for name in archive.namelist()}
        files["peer-secret.private"] = b"c" * 64
        with zipfile.ZipFile(self.bundle, "w") as archive:
            for name, value in files.items():
                archive.writestr(name, value)
        with self.assertRaisesRegex(B.BridgeError, "BRIDGE_BUNDLE_HASH_MISMATCH"):
            B.stage_bridge508(self.bundle, self.source["publicKey"], self.verified, self.destination, self.target, "http://127.0.0.1:6153/api/sync", "127.0.0.1:7443")
        self.assertFalse(self.target.exists())

    def test_extra_or_path_traversal_bundle_entries_refused(self):
        self.export_bundle()
        with zipfile.ZipFile(self.bundle, "a") as archive:
            archive.writestr("../escaped.private", "synthetic")
        with self.assertRaisesRegex(B.BridgeError, "BRIDGE_BUNDLE_CONTENTS_INVALID"):
            B.stage_bridge508(self.bundle, self.source["publicKey"], self.verified, self.destination, self.target, "http://127.0.0.1:6153/api/sync", "127.0.0.1:7443")
        self.assertFalse((self.root / "escaped.private").exists())

    def test_backend_must_be_literal_loopback_and_public_listener_separate(self):
        self.export_bundle()
        for backend, listen, public in (("http://198.51.100.5:6153/api/sync", "127.0.0.1:7443", ""), ("http://localhost:6153/api/sync", "127.0.0.1:7443", ""), ("http://127.0.0.1:6153/api/sync", "0.0.0.0:7443", "0.0.0.0:8153"), ("http://127.0.0.1:6153/api/sync", "127.0.0.1:7443", "127.0.0.1:6153")):
            with self.subTest(backend=backend, public=public), self.assertRaises(B.BridgeError):
                B.stage_bridge508(self.bundle, self.source["publicKey"], self.verified, self.destination, self.target, backend, listen, public)
        self.assertFalse(self.target.exists())

    def test_peer_relay_mode_is_available_without_new_public_origin(self):
        self.export_bundle()
        B.stage_bridge508(self.bundle, self.source["publicKey"], self.verified, self.destination, self.target, "http://127.0.0.1:6153/api/sync", "127.0.0.1:7443")
        self.assertEqual(json.loads((self.target / "local-host.json").read_text())["publicListen"], "")
        self.assertEqual(json.loads((self.target / "local-host.json").read_text())["profile"], self.profile)

    def test_stop_requires_signed_committed_database_retirement(self):
        wrong = self.receipt("retirement-committed508", self.source, sourceDatabaseState="Frozen")
        with self.assertRaisesRegex(B.BridgeError, "DATABASE_RETIREMENT_UNCONFIRMED"):
            B.stop_source_bridge508(self.config_path, wrong, self.source, self.stop_receipt, controller=self.service)
        self.assertEqual(self.service.calls, 0); self.assertFalse((self.directory / "migration-retired508.json").exists())

    def test_forged_retirement_cannot_stop_service(self):
        wrong = copy.deepcopy(self.committed); wrong["payload"]["snapshotDigest"] = "0" * 64
        with self.assertRaisesRegex(M.MigrationError, "RECEIPT_SIGNATURE_INVALID"):
            B.stop_source_bridge508(self.config_path, wrong, self.source, self.stop_receipt, controller=self.service)
        self.assertEqual(self.service.calls, 0)

    def test_unowned_service_cannot_be_stopped(self):
        self.service.value["binaryPath"] = '"C:\\Unrelated\\SchoolSetup.exe" --service ' + self.school
        with self.assertRaisesRegex(B.BridgeError, "SOURCE_SERVICE_OWNERSHIP_MISMATCH"):
            B.stop_source_bridge508(self.config_path, self.committed, self.source, self.stop_receipt, controller=self.service)
        self.assertEqual(self.service.calls, 0); self.assertFalse((self.directory / "migration-retired508.json").exists())

    def test_stop_failure_leaves_guard_and_no_stop_receipt_then_safe_resume(self):
        self.service.fail = True
        with self.assertRaisesRegex(B.BridgeError, "SYNTHETIC_STOP_FAILURE"):
            B.stop_source_bridge508(self.config_path, self.committed, self.source, self.stop_receipt, controller=self.service)
        marker = self.directory / "migration-retired508.json"
        self.assertEqual(marker.read_bytes(), B.canonical(self.committed) + b"\n")
        self.assertFalse(self.stop_receipt.exists())
        self.service.fail = False
        stop = B.stop_source_bridge508(self.config_path, self.committed, self.source, self.stop_receipt, controller=self.service)
        payload = M.verify_receipt(stop, "source-stop508", self.source["publicKey"])
        self.assertTrue(payload["bridgeStopped"]); self.assertTrue(payload["restartDisabled"])
        self.assertEqual(payload["retirementCommittedReceiptSha256"], M.receipt_hash(self.committed))
        self.assertEqual(payload["markerSha256"], B.digest(marker.read_bytes()))
        self.assertEqual(payload["readinessReceiptSha256"], self.binding["readinessReceiptSha256"])

    def test_conflicting_retirement_marker_never_overwritten(self):
        marker = self.directory / "migration-retired508.json"; B._write_new(marker, b"different retirement")
        with self.assertRaisesRegex(B.BridgeError, "RETIREMENT_MARKER_CONFLICT"):
            B.stop_source_bridge508(self.config_path, self.committed, self.source, self.stop_receipt, controller=self.service)
        self.assertEqual(marker.read_bytes(), b"different retirement"); self.assertEqual(self.service.calls, 0)

    def test_scm_stopped_with_any_orphan_child_listener_refuses_stop_receipt(self):
        for port in (5544, 5153, 7443):
            self.service.listeners = {port}
            with self.subTest(port=port), self.assertRaisesRegex(B.BridgeError, "SOURCE_CHILD_LISTENER_REMAINS"):
                B.stop_source_bridge508(self.config_path, self.committed, self.source, self.stop_receipt, controller=self.service)
            self.assertEqual(self.service.value["state"], "Stopped")
            self.assertFalse(self.stop_receipt.exists())
            self.assertTrue((self.directory / "migration-retired508.json").exists())
        # Unrelated ports are never killed or considered part of this school.
        self.service.listeners = {9900}
        receipt = B.stop_source_bridge508(self.config_path, self.committed, self.source, self.stop_receipt, controller=self.service)
        self.assertEqual(receipt["payload"]["listeners"], {"addressFamilies": ["IPv4", "IPv6"], "ports": [5153, 5544, 7443], "allAbsent": True})
        self.assertEqual(self.service.listeners, {9900})

    def test_public_origin_listener_is_included_in_stop_proof(self):
        self.config["publicListen"] = "127.0.0.1:8153"
        self.config_path.write_bytes(B.canonical(self.config))
        self.service.listeners = {8153}
        with self.assertRaisesRegex(B.BridgeError, "SOURCE_CHILD_LISTENER_REMAINS"):
            B.stop_source_bridge508(self.config_path, self.committed, self.source, self.stop_receipt, controller=self.service)
        self.assertFalse(self.stop_receipt.exists())

    def test_listener_query_failure_is_not_an_absence_proof(self):
        def failure():
            raise B.BridgeError("SOURCE_LISTENER_ENUMERATION_UNCONFIRMED508")
        self.service.listening_ports = failure
        with self.assertRaisesRegex(B.BridgeError, "SOURCE_LISTENER_ENUMERATION_UNCONFIRMED"):
            B.stop_source_bridge508(self.config_path, self.committed, self.source, self.stop_receipt, controller=self.service)
        self.assertFalse(self.stop_receipt.exists())
        self.assertTrue((self.directory / "migration-retired508.json").exists())

    def test_host_port_mismatch_prevents_stopping_any_service(self):
        host = json.loads((self.home / "host.json").read_text()); host["apiPort"] = 9999
        (self.home / "host.json").write_bytes(B.canonical(host))
        with self.assertRaisesRegex(B.BridgeError, "SOURCE_HOST_PORTS_MISMATCH"):
            B.stop_source_bridge508(self.config_path, self.committed, self.source, self.stop_receipt, controller=self.service)
        self.assertEqual(self.service.calls, 0)

    def test_stage_cannot_run_or_activate_without_both_final_receipts(self):
        self.stage()
        with self.assertRaises(FileNotFoundError):
            B.verify_activation508(self.target)
        with self.assertRaisesRegex(M.MigrationError, "RECEIPT_KIND_MISMATCH"):
            B.activate_bridge508(self.target, self.committed, self.verified, self.destination)
        self.assertFalse((self.target / "bridge-active.receipt.json").exists())

    def test_final_receipts_enable_guarded_run_without_starting_a_process(self):
        self.stage(); retired = self.retirement(); active = self.active(retired)
        result = B.activate_bridge508(self.target, retired, active, self.destination)
        self.assertTrue(result["activated"]); self.assertFalse(result["processStarted"])
        self.assertEqual(B.verify_activation508(self.target)["profile"], self.profile)
        # Exact receipt replay is resumable; unrelated output is never overwritten.
        before = (self.target / "bridge-active.receipt.json").read_bytes()
        B.activate_bridge508(self.target, retired, active, self.destination)
        self.assertEqual((self.target / "bridge-active.receipt.json").read_bytes(), before)

    def test_active_receipt_must_bind_exact_retirement(self):
        self.stage(); retired = self.retirement()
        active = self.receipt("destination-active508", self.destination, destinationDatabaseState="Active", retirementReceiptSha256="0" * 64)
        with self.assertRaisesRegex(B.BridgeError, "DESTINATION_ACTIVATION_UNCONFIRMED"):
            B.activate_bridge508(self.target, retired, active, self.destination)
        self.assertFalse((self.target / "bridge-active.receipt.json").exists())

    def test_post_stage_physical_change_refuses_activation(self):
        self.stage(); retired = self.retirement(); active = self.active(retired)
        config = json.loads((self.target / "local-host.json").read_text()); config["backend"] = "http://127.0.0.1:6154/api/sync"
        (self.target / "local-host.json").write_bytes(B.canonical(config) + b"\n")
        with self.assertRaisesRegex(B.BridgeError, "STAGED_BRIDGE_CHANGED"):
            B.activate_bridge508(self.target, retired, active, self.destination)

    def test_activation_interruption_resumes_exact_partial_receipts(self):
        self.stage(); retired = self.retirement(); active = self.active(retired)
        B._write_new(self.target / "source-retired.receipt.json", B.canonical(retired) + b"\n")
        with self.assertRaises(FileNotFoundError):
            B.verify_activation508(self.target)
        B.activate_bridge508(self.target, retired, active, self.destination)
        self.assertEqual(B.verify_activation508(self.target)["schoolId"], self.school)

    @unittest.skipIf(os.name == "nt", "POSIX permission semantics")
    def test_group_readable_private_key_and_bundle_refused(self):
        key = self.directory / "server-key.pem"; key.chmod(0o640)
        with self.assertRaisesRegex(B.BridgeError, "PRIVATE_PERMISSIONS_REQUIRED"):
            B.inspect_bridge508(self.config_path)
        key.chmod(0o600); self.export_bundle(); self.bundle.chmod(0o644)
        with self.assertRaisesRegex(B.BridgeError, "PRIVATE_PERMISSIONS_REQUIRED"):
            B.stage_bridge508(self.bundle, self.source["publicKey"], self.verified, self.destination, self.target, "http://127.0.0.1:6153/api/sync", "127.0.0.1:7443")

    @unittest.skipIf(os.name == "nt", "Symlink setup requires Windows elevation")
    def test_symlinked_key_is_refused(self):
        key = self.directory / "server-key.pem"; copied = self.directory / "original-key.private"; key.rename(copied); key.symlink_to(copied)
        with self.assertRaisesRegex(B.BridgeError, "LINKED_PATH_REFUSED"):
            B.inspect_bridge508(self.config_path)

    def test_cli_failure_never_prints_key_or_configuration_contents(self):
        self.config["profile"]["cloudEndpoint"] = ""; self.config_path.write_bytes(B.canonical(self.config))
        result = subprocess.run([sys.executable, str(ROOT / "Tools" / "ServerMigration508" / "bridge_relocation508.py"), "inspect", "--config", str(self.config_path)], stdout=subprocess.PIPE, stderr=subprocess.PIPE, check=False)
        self.assertEqual(result.returncode, 1)
        self.assertEqual(json.loads(result.stderr)["error"], "PUBLIC_ROUTE_REQUIRED_BEFORE_MIGRATION508")
        self.assertNotIn(b"PRIVATE KEY", result.stderr); self.assertNotIn(self.peer.strip(), result.stderr)
        self.assertEqual(result.stdout, b"")


if __name__ == "__main__":
    unittest.main(verbosity=2)
