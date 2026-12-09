#!/usr/bin/env python3
"""Host-only transport fault tests; no device, credentials or network used."""
import json
import os
from pathlib import Path
import subprocess
import tempfile
import unittest
from unittest.mock import patch

from adb_inspection724 import AdbInspection724, AdbInspectionError724


BOOT = "11111111-2222-3333-4444-555555555555"
OTHER_BOOT = "99999999-2222-3333-4444-555555555555"
IDENTITY = b"0\n1\n" + BOOT.encode() + b"\n"


def result(code=0, stdout=b"ok", stderr=b""):
    return subprocess.CompletedProcess([], code, stdout, stderr)


class Device:
    def __init__(self):
        self.calls = []
        self.commands = []
        self.probes = 0
        self.serial = b"emulator-5554\n"
        self.identity = lambda number: result(stdout=IDENTITY)
        self.command = lambda number, args: result()

    def run(self, args, **options):
        self.calls.append((args, options))
        if args == ["adb", "get-serialno"]:
            return result(stdout=self.serial)
        if args == ["adb", "-s", "emulator-5554", "shell", AdbInspection724.IDENTITY_COMMAND]:
            self.probes += 1
            return self.identity(self.probes)
        self.commands.append(args)
        return self.command(len(self.commands), args)


class InspectionTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.path = Path(self.temp.name) / "observations.jsonl"
        self.device = Device()
        self.now = 100.0

        def sleep(seconds):
            self.now += seconds

        self.stack = [patch.dict(os.environ, {"GITHUB_ACTIONS": "true", "RUNNER_ENVIRONMENT": "github-hosted"}),
                      patch("adb_inspection724.subprocess.run", side_effect=self.device.run),
                      patch("adb_inspection724.time.monotonic", side_effect=lambda: self.now),
                      patch("adb_inspection724.time.sleep", side_effect=sleep)]
        for item in self.stack:
            item.start()

    def tearDown(self):
        for item in reversed(self.stack):
            item.stop()
        self.temp.cleanup()

    def client(self):
        return AdbInspection724(self.path)

    def test_pins_every_command_after_initial_identity(self):
        client = self.client()
        client.run("logcat", "-d")
        self.assertTrue(all(args[:3] == ["adb", "-s", "emulator-5554"] for args, _ in self.device.calls[1:]))

    def test_offline_read_recovers_without_returning_partial_output(self):
        self.device.command = lambda n, args: result(255, b"incomplete", b"error: device offline") if n == 1 else result(stdout=b"complete")
        client = self.client()
        self.assertEqual(client.run("logcat", "-d").stdout, b"complete")
        self.assertEqual(len(self.device.commands), 2)
        rows = [json.loads(line) for line in self.path.read_text().splitlines()]
        self.assertTrue(rows[-1]["sameBoot"])
        self.assertEqual(rows[-1]["event"], "recovered")

    def test_pidof_exit_one_remains_a_real_exit(self):
        self.device.command = lambda n, args: result(1, b"", b"")
        client = self.client()
        self.assertEqual(client.run("shell", "pidof", "com.school.test", check=False).returncode, 1)
        self.assertEqual(len(self.device.commands), 1)

    def test_permission_error_is_not_a_transport_retry(self):
        self.device.command = lambda n, args: result(1, b"", b"Permission denied")
        with self.assertRaises(AdbInspectionError724):
            self.client().run("logcat", "-d")
        self.assertEqual(len(self.device.commands), 1)

    def test_timeout_alone_is_not_retried(self):
        def timeout(n, args):
            raise subprocess.TimeoutExpired(args, 35)
        self.device.command = timeout
        with self.assertRaisesRegex(AdbInspectionError724, "not replayed"):
            self.client().run("shell", "uiautomator", "dump", "--compressed", "/sdcard/first-download724.xml", timeout=35)
        self.assertEqual(len(self.device.commands), 1)

    def test_input_offline_is_never_replayed_or_disclosed(self):
        secret = "PRIVATE_TEST_VALUE"
        self.device.command = lambda n, args: result(255, b"", ("error: device offline\ninput text " + secret).encode())
        with self.assertRaisesRegex(AdbInspectionError724, "no mutation was replayed"):
            self.client().run("shell", "input", "text", secret, check=False)
        self.assertEqual(len(self.device.commands), 1)
        self.assertNotIn(secret, self.path.read_text())
        self.assertNotIn("input text", self.path.read_text())
        self.assertIn('"operationCategory": "ui-text"', self.path.read_text())
        self.assertIn('"exitCode": 255', self.path.read_text())

    def test_input_timeout_is_never_replayed(self):
        def timeout(n, args):
            raise subprocess.TimeoutExpired(args, 90)
        self.device.command = timeout
        with self.assertRaisesRegex(AdbInspectionError724, "no mutation was replayed"):
            self.client().run("shell", "input", "tap", "10", "20")
        self.assertEqual(len(self.device.commands), 1)

    def test_identity_recovers_before_a_single_write_dispatch(self):
        self.device.identity = lambda n: result(255, b"", b"error: device offline") if n == 2 else result(stdout=IDENTITY)
        self.client().run("shell", "input", "tap", "10", "20")
        self.assertEqual(len(self.device.commands), 1)
        self.assertGreaterEqual(self.device.probes, 4)

    def test_reboot_before_retry_invalidates_evidence(self):
        self.device.command = lambda n, args: result(255, b"", b"error: device offline")
        self.device.identity = lambda n: result(stdout=IDENTITY if n < 3 else IDENTITY.replace(BOOT.encode(), OTHER_BOOT.encode()))
        with self.assertRaisesRegex(AdbInspectionError724, "rebooted"):
            self.client().run("logcat", "-d")
        self.assertEqual(len(self.device.commands), 1)

    def test_reboot_during_a_successful_read_invalidates_output(self):
        self.device.identity = lambda n: result(stdout=IDENTITY if n < 3 else IDENTITY.replace(BOOT.encode(), OTHER_BOOT.encode()))
        with self.assertRaisesRegex(AdbInspectionError724, "rebooted"):
            self.client().run("logcat", "-d")
        self.assertEqual(len(self.device.commands), 1)

    def test_root_loss_and_non_emulator_are_rejected(self):
        for identity in (IDENTITY.replace(b"0\n1\n", b"2000\n1\n"), IDENTITY.replace(b"0\n1\n", b"0\n0\n")):
            self.device.identity = lambda n, value=identity: result(stdout=value)
            with self.assertRaises(AdbInspectionError724):
                self.client()
        self.assertEqual(len(self.device.commands), 0)

    def test_physical_device_serial_is_rejected(self):
        self.device.serial = b"physical-device\n"
        with self.assertRaises(AdbInspectionError724):
            self.client()
        self.assertEqual(len(self.device.commands), 0)

    def test_initial_identity_transport_failure_does_not_mount_unknown_boot(self):
        self.device.identity = lambda n: result(255, b"", b"error: device offline")
        with self.assertRaisesRegex(AdbInspectionError724, "no application command"):
            self.client()
        self.assertEqual(len(self.device.commands), 0)

    def test_permanent_transport_failure_is_bounded(self):
        self.device.command = lambda n, args: result(255, b"partial", b"error: closed\n")
        with self.assertRaisesRegex(AdbInspectionError724, "bounded"):
            self.client().run("logcat", "-d")
        self.assertEqual(len(self.device.commands), AdbInspection724.MAX_ATTEMPTS)

    def test_unknown_or_mutating_commands_are_not_observations(self):
        for args in (("logcat", "-c"), ("shell", "dumpsys", "input_method", "reset"),
                     ("shell", "input", "tap", "10", "20"), ("shell", "am", "start", "name"),
                     ("shell", "uiautomator", "dump", "/data/user/0/app/preferences.xml"),
                     ("exec-out", "cat", "/tmp/a;rm -rf b")):
            self.assertFalse(AdbInspection724._classify(args)[1], args)

    def test_stream_is_pinned_without_any_stream_replay(self):
        client = self.client()
        args = client.stream_arguments("exec-out", "tar", "-C", "/data/user/0/app/files", "-cf", "-", ".")
        self.assertEqual(args[:5], ["adb", "-s", "emulator-5554", "exec-out", "tar"])
        self.assertEqual(len(self.device.commands), 0)

    def test_recovery_never_restarts_adb_or_emulator(self):
        client = self.client()
        for command in ("root", "unroot", "reboot", "reconnect", "kill-server", "start-server"):
            with self.assertRaises(AdbInspectionError724):
                client.run(command)
        self.assertEqual(len(self.device.commands), 0)


if __name__ == "__main__":
    unittest.main()
