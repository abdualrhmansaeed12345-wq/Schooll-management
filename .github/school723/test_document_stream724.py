"""Offline negative cases for whole-archive ADB inspection recovery only."""
from __future__ import annotations

import gzip
import hashlib
import importlib.util
import io
import json
from pathlib import Path
import random
import subprocess
import tarfile
import tempfile
import unittest
from unittest.mock import patch

HERE = Path(__file__).resolve().parent
SPEC = importlib.util.spec_from_file_location("adb_document_stream724", HERE / "adb_inspection724.py")
ADB = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(ADB)
DIRECTORY = "/data/user/0/com.alhumairi.schoolmanagement/files/school724.db3.documents"
BOOT = "12345678-1234-1234-1234-123456789abc"


class FakeTimer:
    def __init__(self, interval, callback): self.interval, self.callback = interval, callback
    def start(self): pass
    def cancel(self): pass
    def join(self, timeout=None): pass


class FakeProcess:
    def __init__(self, data, stderr, code, diagnostics):
        self.stdout, self.returncode, self.exit_code = io.BytesIO(data), None, code
        self.killed = False
        diagnostics.write(stderr)
        diagnostics.flush()
    def poll(self): return self.returncode
    def wait(self, timeout=None):
        if self.returncode is None: self.returncode = self.exit_code
        return self.returncode
    def kill(self): self.killed, self.returncode = True, -9


class DocumentStream724(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory(prefix="document-stream724-test-")
        self.addCleanup(self.temp.cleanup)
        self.guard = object.__new__(ADB.AdbInspection724)
        self.guard.path = Path(self.temp.name) / "diagnostics.jsonl"
        self.guard.serial, self.guard.boot = "emulator-5554", BOOT
        rng = random.Random(724)
        self.bodies = [rng.randbytes(24 * 1024), rng.randbytes(24 * 1024)]
        self.expected = {hashlib.sha256(b).hexdigest() + ".gz": (hashlib.sha256(b).hexdigest(), len(b)) for b in self.bodies}
        self.archive = self.tar([gzip.compress(b, mtime=0) for b in self.bodies])
        self.commands, self.processes, self.counts = [], [], []
        self.identity_calls = 0

    def tar(self, compressed):
        output = io.BytesIO()
        with tarfile.open(fileobj=output, mode="w") as archive:
            for name, body in zip(self.expected, compressed):
                info = tarfile.TarInfo(name)
                info.size = len(body)
                archive.addfile(info, io.BytesIO(body))
        return output.getvalue()

    def identity(self, argv, **kwargs):
        self.identity_calls += 1
        self.assertEqual(argv, ["adb", "-s", "emulator-5554", "shell", self.guard.IDENTITY_COMMAND])
        return subprocess.CompletedProcess(argv, 0, f"0\n1\n{BOOT}\n".encode(), b"")

    def consume(self, stream):
        checked, total = set(), 0
        try:
            with tarfile.open(fileobj=stream, mode="r|") as archive:
                for member in archive:
                    if not member.isfile(): continue
                    expected_sha, expected_bytes = self.expected[member.name]
                    with archive.extractfile(member) as compressed, gzip.GzipFile(fileobj=compressed) as body:
                        actual = body.read()
                    if len(actual) != expected_bytes: raise RuntimeError("Original body length mismatch")
                    if hashlib.sha256(actual).hexdigest() != expected_sha: raise RuntimeError("Original body SHA mismatch")
                    checked.add(member.name)
                    total += len(actual)
            if checked != set(self.expected): raise ADB.ArchiveIncomplete724("Missing original archive members")
            return {"files": len(checked), "bytes": total}
        finally:
            self.counts.append(len(checked))

    def execute(self, plans, *, consume=None, token=None, identity=None):
        plans = list(plans)
        def popen(argv, **kwargs):
            self.commands.append(argv)
            self.assertEqual(argv, ["adb", "-s", "emulator-5554", "exec-out", "tar", "-C", DIRECTORY, "-cf", "-", "."])
            if not plans: raise AssertionError("An unauthorized extra archive attempt was started")
            data, stderr, code = plans.pop(0)
            process = FakeProcess(data, stderr, code, kwargs["stderr"])
            self.processes.append(process)
            return process
        with patch.object(ADB.subprocess, "Popen", side_effect=popen), \
             patch.object(ADB.subprocess, "run", side_effect=identity or self.identity), \
             patch.object(ADB.threading, "Timer", FakeTimer):
            return self.guard.read_document_archive724(DIRECTORY, consume or self.consume, token or (lambda: "a" * 64))

    def truncated(self):
        # One valid member followed by a cut second member, not only tar padding.
        return self.archive[:len(self.archive) // 2 + 4000]

    def test_complete_archive_without_retry(self):
        result = self.execute([(self.archive, b"", 0)])
        self.assertEqual(result["result"], {"files": 2, "bytes": 48 * 1024})
        self.assertEqual(result["attempts"], 1)
        self.assertFalse(result["transportRecovered"])
        self.assertEqual(self.counts, [2])

    def test_explicit_transport_loss_restarts_from_zero_and_discards_partial_counts(self):
        result = self.execute([(self.truncated(), b"adb: device 'emulator-5554' not found\n", 1), (self.archive, b"", 0)])
        self.assertEqual(result["result"], {"files": 2, "bytes": 48 * 1024})
        self.assertEqual(result["attempts"], 2)
        self.assertTrue(result["transportRecovered"])
        self.assertTrue(result["sameDatabaseCatalogGeneration"])
        self.assertEqual(self.counts, [1, 2])
        events = [json.loads(line) for line in self.guard.path.read_text().splitlines()]
        attempts = [e for e in events if e["operationCategory"] == "attachment-archive-read"]
        self.assertEqual([e["partialResultDiscarded"] for e in attempts], [True, False])
        self.assertTrue(all(e["readOnly"] and not e["mutationReplayed"] for e in attempts))

    def test_truncation_without_proven_transport_never_retries(self):
        with self.assertRaises(tarfile.ReadError):
            self.execute([(self.truncated(), b"", 0)])
        self.assertEqual(len(self.commands), 1)

    def test_immediate_identity_probe_can_prove_transport_when_exec_out_stderr_is_empty(self):
        def identity(argv, **kwargs):
            result = self.identity(argv, **kwargs)
            if self.identity_calls == 4:
                return subprocess.CompletedProcess(argv, 1, b"", b"error: device offline\n")
            return result
        result = self.execute([(self.truncated(), b"", 1), (self.archive, b"", 0)], identity=identity)
        self.assertEqual(result["attempts"], 2)
        self.assertEqual(self.counts, [1, 2])

    def test_gzip_sha_and_length_corruption_never_retry_despite_incidental_transport_error(self):
        original = gzip.compress(self.bodies[0], mtime=0)
        cases = [
            (b"not-gzip" + original[8:], gzip.BadGzipFile),
            (gzip.compress(bytes([self.bodies[0][0] ^ 1]) + self.bodies[0][1:], mtime=0), RuntimeError),
            (gzip.compress(self.bodies[0] + b"extra", mtime=0), RuntimeError),
        ]
        for compressed, expected in cases:
            self.commands, self.processes, self.counts = [], [], []
            with self.subTest(error=expected.__name__), self.assertRaises(expected):
                self.execute([(self.tar([compressed, gzip.compress(self.bodies[1], mtime=0)]), b"error: device offline\n", 1)])
            self.assertEqual(len(self.commands), 1)

    def test_complete_tar_with_truncated_gzip_trailer_is_corruption_not_retryable_archive_eof(self):
        compressed = [gzip.compress(self.bodies[0], mtime=0)[:-8], gzip.compress(self.bodies[1], mtime=0)]
        with self.assertRaises(EOFError):
            self.execute([(self.tar(compressed), b"error: device offline\n", 1)])
        self.assertEqual(len(self.commands), 1)

    def test_only_explicit_missing_member_error_can_retry_with_proven_transport(self):
        result = self.execute([(self.tar([gzip.compress(self.bodies[0], mtime=0)]), b"error: device offline\n", 1),
                               (self.archive, b"", 0)])
        self.assertEqual(result["attempts"], 2)
        self.assertEqual(self.counts, [1, 2])

    def test_changed_database_catalog_or_generation_never_retries(self):
        calls = 0
        def token():
            nonlocal calls
            calls += 1
            return "b" * 64 if calls == 3 else "a" * 64
        with self.assertRaisesRegex(ADB.AdbInspectionError724, "database, catalog or document generation changed"):
            self.execute([(self.truncated(), b"error: device offline\n", 1)], token=token)
        self.assertEqual(len(self.commands), 1)

    def test_changed_root_emulator_or_boot_never_retries(self):
        for altered in [f"2000\n1\n{BOOT}\n", f"0\n0\n{BOOT}\n", "0\n1\naaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa\n"]:
            self.commands, self.processes, self.counts, self.identity_calls = [], [], [], 0
            def identity(argv, **kwargs):
                result = self.identity(argv, **kwargs)
                return subprocess.CompletedProcess(argv, 0, altered.encode(), b"") if self.identity_calls == 4 else result
            with self.subTest(identity=altered), self.assertRaises(ADB.AdbInspectionError724):
                self.execute([(self.truncated(), b"error: device offline\n", 1)], identity=identity)
            self.assertEqual(len(self.commands), 1)

    def test_second_transport_failure_is_terminal(self):
        with self.assertRaises(tarfile.ReadError):
            self.execute([(self.truncated(), b"error: device offline\n", 1)] * 2)
        self.assertEqual(len(self.commands), 2)
        self.assertEqual(self.counts, [1, 1])

    def test_complete_consumer_result_is_discarded_on_failed_transport_exit(self):
        result = self.execute([(self.archive, b"error: device offline\n", 1), (self.archive, b"", 0)])
        self.assertEqual(result["attempts"], 2)
        self.assertEqual(result["result"], {"files": 2, "bytes": 48 * 1024})
        self.assertEqual(self.counts, [2, 2])

    def test_invalid_directory_state_or_deadline_cannot_start_archive(self):
        for directory, token, timeout in [(DIRECTORY + "/..", "a" * 64, 300), (DIRECTORY, "invalid", 300), (DIRECTORY, "a" * 64, 301)]:
            with self.subTest(directory=directory, token=token, timeout=timeout), \
                 patch.object(ADB.subprocess, "Popen") as popen, patch.object(self.guard, "verify_identity"), \
                 self.assertRaises(ADB.AdbInspectionError724):
                self.guard.read_document_archive724(directory, self.consume, lambda: token, timeout=timeout)
            popen.assert_not_called()


if __name__ == "__main__":
    unittest.main(verbosity=2)
