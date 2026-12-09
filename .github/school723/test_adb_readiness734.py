#!/usr/bin/env python3
"""Synthetic host regressions for passive, identity-bound ADB observation recovery."""
import ast
from contextlib import ExitStack
import json
import os
from pathlib import Path
import subprocess
import tempfile
import unittest
from unittest.mock import patch

from adb_inspection724 import AdbInspection724, AdbInspectionError724
from test_adb_inspection724 import BOOT, OTHER_BOOT, IDENTITY, Device, result


OFFLINE = lambda: result(1, b"", b"error: device offline")


class Clock:
    def __init__(self):
        self.now = 100.0

    def monotonic(self):
        return self.now

    def sleep(self, seconds):
        self.now += seconds


class PassiveReadiness734(unittest.TestCase):
    def setUp(self):
        self.stack = ExitStack()
        self.addCleanup(self.stack.close)
        self.temp = self.stack.enter_context(tempfile.TemporaryDirectory())
        self.path = Path(self.temp) / "inspection.jsonl"
        self.clock, self.device = Clock(), Device()
        self.stack.enter_context(patch.dict(os.environ, {
            "GITHUB_ACTIONS": "true", "RUNNER_ENVIRONMENT": "github-hosted"}))
        self.stack.enter_context(patch("adb_inspection724.subprocess.run", side_effect=self.device.run))
        self.stack.enter_context(patch("adb_inspection724.time.monotonic", side_effect=self.clock.monotonic))
        self.stack.enter_context(patch("adb_inspection724.time.sleep", side_effect=self.clock.sleep))
        self.client = AdbInspection724(self.path)

    def rows(self):
        return [json.loads(line) for line in self.path.read_text().splitlines()]

    def test_pre_read_outage_longer_than_three_probes_recovers_before_first_read(self):
        # The old three-iteration loop fails after probes 2,3,4, with no read
        # dispatched and 58 seconds of its recovery window still unused.
        self.device.identity = lambda n: OFFLINE() if 2 <= n <= 6 else result(stdout=IDENTITY)
        self.device.command = lambda n, args: result(stdout=b"complete logcat")
        self.assertEqual(self.client.run("logcat", "-d").stdout, b"complete logcat")
        self.assertEqual(len(self.device.commands), 1)
        self.assertGreaterEqual(self.clock.now, 105)
        self.assertLess(self.clock.now, 160)
        rows = self.rows()
        self.assertEqual(rows[1]["phase"], "pre")
        self.assertEqual(rows[1]["attempt"], 0)
        self.assertTrue(any(row.get("phase") == "recovery" for row in rows))
        self.assertEqual(rows[-1]["attempts"], 1)
        self.assertGreater(rows[-1]["probeCount"], 3)
        self.assertTrue(rows[-1]["sameBoot"])

    def test_read_outage_waits_for_identity_then_retries_only_the_read(self):
        self.device.command = lambda n, args: OFFLINE() if n == 1 else result(stdout=b"complete")
        self.device.identity = lambda n: OFFLINE() if 3 <= n <= 7 else result(stdout=IDENTITY)
        self.assertEqual(self.client.run("logcat", "-d").stdout, b"complete")
        self.assertEqual(len(self.device.commands), 2)
        self.assertTrue(all(args[3:] == ["logcat", "-d"] for args in self.device.commands))
        self.assertEqual(self.rows()[1]["phase"], "read")

    def test_empty_stderr_255_requires_immediate_transport_corroboration_and_discards_output(self):
        # Actual run 47995819632: dumpsys input_method and later logcat returned
        # 255/empty stderr, immediately followed by a pinned device-offline read.
        for command in (("shell", "dumpsys", "input_method"), ("logcat", "-d")):
            with self.subTest(command=command):
                self.device.commands.clear()
                before = self.device.probes
                self.device.identity = lambda n: OFFLINE() if n == before + 2 else result(stdout=IDENTITY)
                self.device.command = lambda n, args: result(255, b"PRIVATE_PARTIAL_OUTPUT", b"") if n == 1 else result(stdout=b"complete")
                self.assertEqual(self.client.run(*command).stdout, b"complete")
                self.assertEqual(len(self.device.commands), 2)
                rows = self.rows()
                failed = [row for row in rows if row.get("exitCode") == 255][-1]
                self.assertEqual(failed["phase"], "read")
                self.assertEqual((failed["stdoutBytes"], failed["stderrBytes"]), (22, 0))
                self.assertFalse(failed["transportError"])
                self.assertTrue(any(row.get("phase") == "failed-read-probe" and row.get("transportError") is True for row in rows))
                self.assertEqual(rows[-1]["event"], "recovered")
                self.assertEqual(rows[-1]["attempts"], 2)
                self.assertNotIn("PRIVATE_PARTIAL_OUTPUT", self.path.read_text())

    def test_healthy_probe_preserves_remote_255_and_both_check_semantics(self):
        for check in (True, False):
            with self.subTest(check=check):
                self.device.commands.clear()
                before, first_row = self.device.probes, len(self.rows())
                self.device.command = lambda n, args: result(255, b"real remote failure", b"")
                if check:
                    with self.assertRaisesRegex(AdbInspectionError724, "failed \\(exit 255\\)"):
                        self.client.run("logcat", "-d", check=True)
                else:
                    observed = self.client.run("logcat", "-d", check=False)
                    self.assertEqual((observed.returncode, observed.stdout), (255, b"real remote failure"))
                self.assertEqual(len(self.device.commands), 1)
                # One corroboration probe; check=False also keeps the existing
                # ordinary post-read identity check before returning its status.
                self.assertEqual(self.device.probes - before, 2 if check else 3)
                rows = self.rows()[first_row:]
                probes = [row for row in rows if row.get("phase") == "failed-read-probe"]
                self.assertEqual(len(probes), 1)
                self.assertFalse(probes[0]["transportCorroborated"])
                self.assertFalse(any(row["event"] == "recovered" for row in rows))
                self.assertEqual(self.clock.now, 100)

    def test_other_status_or_nonempty_stderr_does_not_start_corroboration(self):
        for status, stderr in ((255, b"Permission denied PRIVATE"), (255, b"\n"), (254, b""), (1, b"")):
            with self.subTest(status=status, stderr=stderr):
                self.device.commands.clear()
                before, first_row = self.device.probes, len(self.rows())
                self.device.command = lambda n, args: result(status, b"PRIVATE_STDOUT", stderr)
                self.device.identity = lambda n: result(stdout=IDENTITY) if n == before + 1 else OFFLINE()
                with self.assertRaisesRegex(AdbInspectionError724, "failed \\(exit"):
                    self.client.run("logcat", "-d")
                self.assertEqual(len(self.device.commands), 1)
                self.assertEqual(self.device.probes, before + 1)
                self.assertFalse(any(row.get("phase") == "failed-read-probe" for row in self.rows()[first_row:]))
                self.assertNotIn("PRIVATE", self.path.read_text())

    def test_corroboration_wrong_identity_nontransport_or_timeout_is_terminal(self):
        cases = {
            "reboot": result(stdout=IDENTITY.replace(BOOT.encode(), OTHER_BOOT.encode())),
            "root": result(stdout=IDENTITY.replace(b"0\n1\n", b"2000\n1\n")),
            "qemu": result(stdout=IDENTITY.replace(b"0\n1\n", b"0\n0\n")),
            "malformed": result(stdout=b"malformed identity"),
            "nontransport": result(1, b"", b"Permission denied PRIVATE"),
            "another-255": result(255, b"", b""),
            "timeout": subprocess.TimeoutExpired(["PRIVATE_ARGV"], 10),
        }
        for name, failure in cases.items():
            with self.subTest(failure=name):
                self.device.commands.clear()
                before, first_row = self.device.probes, len(self.rows())

                def identity(n):
                    if n == before + 1:
                        return result(stdout=IDENTITY)
                    if isinstance(failure, Exception):
                        raise failure
                    return failure

                self.device.identity = identity
                self.device.command = lambda n, args: result(255, b"PRIVATE_STDOUT", b"")
                with self.assertRaises(AdbInspectionError724):
                    self.client.run("logcat", "-d", check=False)
                self.assertEqual(len(self.device.commands), 1)
                self.assertEqual(self.device.probes, before + 2)
                self.assertEqual(self.rows()[-1]["phase"], "failed-read-probe")
                self.assertFalse(any(row["event"] == "recovered" for row in self.rows()[first_row:]))
                self.assertNotIn("PRIVATE", self.path.read_text())
        self.assertTrue(all(args[:3] == ["adb", "-s", "emulator-5554"] for args, _ in self.device.calls[1:]))

    def test_corroborated_255_still_dispatches_at_most_three_reads(self):
        corroboration_pending = False

        def command(n, args):
            nonlocal corroboration_pending
            corroboration_pending = True
            return result(255, b"partial", b"")

        def identity(n):
            nonlocal corroboration_pending
            if corroboration_pending:
                corroboration_pending = False
                return OFFLINE()
            return result(stdout=IDENTITY)

        self.device.command, self.device.identity = command, identity
        with self.assertRaisesRegex(AdbInspectionError724, "bounded inspection attempts"):
            self.client.run("logcat", "-d")
        self.assertEqual(len(self.device.commands), 3)
        self.assertEqual(self.device.probes, 11)  # One additional qualification sample per retry.
        self.assertEqual(sum(row.get("phase") == "failed-read-probe" for row in self.rows()), 3)
        self.assertFalse(any(row["event"] == "recovered" for row in self.rows()))

    def test_later_corroborated_255_cannot_restart_sixty_second_window(self):
        self.device.command = lambda n, args: result(255, b"partial", b"")

        def identity(n):
            if self.device.commands and (self.clock.now < 130 or len(self.device.commands) >= 2):
                return OFFLINE()
            return result(stdout=IDENTITY)

        self.device.identity = identity
        with self.assertRaisesRegex(AdbInspectionError724, "deadline"):
            self.client.run("logcat", "-d")
        self.assertEqual(self.clock.now, 160)
        self.assertEqual(len(self.device.commands), 2)

    def test_corroborated_255_recovery_uses_remaining_original_phase_budget(self):
        self.device.command = lambda n, args: result(255, b"partial", b"")
        self.device.identity = lambda n: OFFLINE() if self.device.commands else result(stdout=IDENTITY)
        with self.assertRaisesRegex(AdbInspectionError724, "deadline"):
            with self.client.within_deadline(107):
                self.client.run("shell", "dumpsys", "input_method")
        self.assertEqual(self.clock.now, 107)
        self.assertEqual(len(self.device.commands), 1)
        self.assertIsNone(self.client._caller_deadline)
        self.assertTrue(all(options["timeout"] <= 7 for _, options in self.device.calls[2:]))

    def test_identity_only_255_is_not_reclassified_or_recursively_probed(self):
        self.device.identity = lambda n: result(255, b"", b"")
        with self.assertRaisesRegex(AdbInspectionError724, "without a recoverable transport"):
            self.client.verify_identity()
        self.assertEqual(self.device.probes, 2)
        self.assertEqual(len(self.device.commands), 0)
        self.assertFalse(any(row.get("phase") == "failed-read-probe" for row in self.rows()))

    def test_write_and_unknown_command_255_preserve_single_dispatch_without_corroboration(self):
        for command in (("shell", "input", "text", "PRIVATE_INPUT"), ("shell", "unknown-command")):
            for check in (True, False):
                with self.subTest(command=command[:2], check=check):
                    self.device.commands.clear()
                    before, first_row = self.device.probes, len(self.rows())
                    self.device.command = lambda n, args: result(255, b"PRIVATE_OUTPUT", b"")
                    if check:
                        with self.assertRaisesRegex(AdbInspectionError724, "no mutation was replayed"):
                            self.client.run(*command, check=True)
                    else:
                        self.assertEqual(self.client.run(*command, check=False).returncode, 255)
                    self.assertEqual(len(self.device.commands), 1)
                    self.assertEqual(self.device.probes - before, 1 if check else 2)
                    self.assertFalse(any(row.get("phase") == "failed-read-probe" for row in self.rows()[first_row:]))
                    self.assertNotIn("PRIVATE", self.path.read_text())

    def test_post_read_outage_discards_unverified_result(self):
        self.device.command = lambda n, args: result(stdout=b"unverified" if n == 1 else b"verified")
        self.device.identity = lambda n: OFFLINE() if 3 <= n <= 7 else result(stdout=IDENTITY)
        self.assertEqual(self.client.run("logcat", "-d").stdout, b"verified")
        self.assertEqual(len(self.device.commands), 2)
        self.assertEqual(self.rows()[1]["phase"], "post")

    def test_short_identity_glimpses_do_not_exhaust_reads_during_a_transient_post_failure_burst(self):
        # Run 48027575496 returned three XML reads, then lost their immediate
        # post identities at 0.058/1.167/2.277 s. Recovery/pre probes briefly
        # succeeded between them. This models that observed burst followed by
        # a stable interval; it does not assert the unknown disconnect cause.
        started, seen_reads = self.clock.now, 0
        read_times, post_times = [], []

        def command(n, args):
            read_times.append(self.clock.now)
            return result(stdout=(b"PRIVATE_UNVERIFIED_XML" if self.clock.now - started < 3
                                  else b"<hierarchy current='true'/>"))

        def identity(n):
            nonlocal seen_reads
            if len(self.device.commands) > seen_reads:
                seen_reads = len(self.device.commands)
                post_times.append(self.clock.now)
                if self.clock.now - started < 3:
                    return OFFLINE()
            return result(stdout=IDENTITY)

        self.device.command, self.device.identity = command, identity
        observed = self.client.run("exec-out", "cat", "/sdcard/first-download724.xml")
        self.assertEqual(observed.stdout, b"<hierarchy current='true'/>")
        self.assertEqual(len(self.device.commands), 3)
        self.assertGreaterEqual(read_times[-1] - started, 3)
        self.assertEqual(post_times, read_times)  # Never postpone the post check.
        self.assertTrue(all(row["phase"] == "post" for row in self.rows()
                            if row["event"] == "command-failed"))
        self.assertNotIn("PRIVATE_UNVERIFIED_XML", self.path.read_text())

    def test_intervening_transport_loss_resets_the_qualification_streak(self):
        started, read_times = self.clock.now, []
        self.device.identity = lambda n: OFFLINE() if self.clock.now - started in (0, 2) else result(stdout=IDENTITY)

        def command(n, args):
            read_times.append(self.clock.now - started)
            return result(stdout=b"complete")

        self.device.command = command
        self.assertEqual(self.client.run("logcat", "-d").stdout, b"complete")
        self.assertEqual(read_times, [4])
        qualified = [row for row in self.rows() if row["event"] == "identity-qualified"]
        self.assertEqual(len(qualified), 1)
        self.assertEqual(qualified[0]["qualifiedProbeCount"], 2)
        self.assertEqual(qualified[0]["qualifiedSpanSeconds"], 1)
        self.assertTrue(qualified[0]["sameBoot"])
        self.assertFalse(qualified[0]["argvRecorded"])
        self.assertFalse(qualified[0]["mutationReplayed"])

    def test_permanent_read_to_post_offline_still_discards_three_fresh_results(self):
        seen_reads, read_times, post_times = 0, [], []

        def command(n, args):
            read_times.append(self.clock.now)
            return result(stdout=b"PRIVATE_UNVERIFIED_XML")

        def identity(n):
            nonlocal seen_reads
            if len(self.device.commands) > seen_reads:
                seen_reads = len(self.device.commands)
                post_times.append(self.clock.now)
                return OFFLINE()
            return result(stdout=IDENTITY)

        self.device.command, self.device.identity = command, identity
        with self.assertRaisesRegex(AdbInspectionError724, "bounded inspection attempts"):
            self.client.run("exec-out", "cat", "/sdcard/first-download724.xml")
        self.assertEqual(len(self.device.commands), 3)
        self.assertEqual(post_times, read_times)  # No added post-read delay.
        failed = [row for row in self.rows() if row["event"] == "command-failed"]
        self.assertEqual([row["attempt"] for row in failed], [1, 2, 3])
        self.assertTrue(all(row["phase"] == "post" for row in failed))
        self.assertFalse(any(row["event"] == "recovered" for row in self.rows()))
        self.assertNotIn("PRIVATE_UNVERIFIED_XML", self.path.read_text())

    def test_qualification_cannot_use_a_second_sample_beyond_the_original_caller_deadline(self):
        self.device.identity = lambda n: OFFLINE() if n == 2 else result(stdout=IDENTITY)
        with self.assertRaisesRegex(AdbInspectionError724, "deadline"):
            with self.client.within_deadline(101.5):
                self.client.run("logcat", "-d")
        self.assertEqual(self.clock.now, 101.5)
        self.assertEqual(len(self.device.commands), 0)
        self.assertFalse(any(row["event"] == "identity-qualified" for row in self.rows()))
        self.assertIsNone(self.client._caller_deadline)
        self.assertTrue(all(options["timeout"] <= 1.5 for _, options in self.device.calls[2:]))

    def test_alternating_healthy_glimpses_never_restart_the_sixty_second_window(self):
        started = self.clock.now
        self.device.identity = lambda n: OFFLINE() if int(self.clock.now - started) % 2 == 0 else result(stdout=IDENTITY)
        with self.assertRaisesRegex(AdbInspectionError724, "deadline"):
            self.client.run("logcat", "-d")
        self.assertEqual(self.clock.now - started, 60)
        self.assertEqual(len(self.device.commands), 0)
        self.assertFalse(any(row["event"] == "identity-qualified" for row in self.rows()))
        self.assertTrue(all(args[3:] == ["shell", AdbInspection724.IDENTITY_COMMAND]
                            for args, _ in self.device.calls[1:]))

    def test_second_qualification_probe_identity_error_or_timeout_is_terminal(self):
        cases = {
            "reboot": result(stdout=IDENTITY.replace(BOOT.encode(), OTHER_BOOT.encode())),
            "root": result(stdout=IDENTITY.replace(b"0\n1\n", b"2000\n1\n")),
            "qemu": result(stdout=IDENTITY.replace(b"0\n1\n", b"0\n0\n")),
            "malformed": result(stdout=b"PRIVATE_MALFORMED"),
            "nontransport": result(1, b"", b"Permission denied PRIVATE"),
            "timeout": subprocess.TimeoutExpired(["PRIVATE_ARGV"], 10),
        }
        for name, failure in cases.items():
            with self.subTest(failure=name):
                before, first_row = self.device.probes, len(self.rows())

                def identity(n):
                    if n == before + 1:
                        return OFFLINE()
                    if n == before + 2:
                        return result(stdout=IDENTITY)
                    if isinstance(failure, Exception):
                        raise failure
                    return failure

                self.device.identity = identity
                with self.assertRaises(AdbInspectionError724):
                    self.client.run("logcat", "-d")
                self.assertEqual(len(self.device.commands), 0)
                self.assertEqual(self.device.probes, before + 3)
                self.assertFalse(any(row["event"] == "identity-qualified" for row in self.rows()[first_row:]))
                self.assertNotIn("PRIVATE", self.path.read_text())

    def test_healthy_observation_adds_no_qualification_wait_or_probe(self):
        before = self.device.probes
        self.client.run("logcat", "-d")
        self.assertEqual(self.device.probes - before, 2)
        self.assertEqual(self.clock.now, 100)
        self.assertEqual(len(self.device.commands), 1)
        self.assertFalse(any(row["event"] == "identity-qualified" for row in self.rows()))

    def test_qualification_requires_elapsed_span_not_only_two_probe_calls(self):
        self.device.identity = lambda n: OFFLINE() if n == 2 else result(stdout=IDENTITY)
        with patch("adb_inspection724.time.sleep", side_effect=lambda seconds: self.clock.sleep(min(seconds, 0.25))):
            self.client.run("logcat", "-d")
        qualified = [row for row in self.rows() if row["event"] == "identity-qualified"]
        self.assertEqual(len(qualified), 1)
        self.assertEqual(qualified[0]["qualifiedProbeCount"], 5)
        self.assertEqual(qualified[0]["qualifiedSpanSeconds"], 1)
        self.assertEqual(self.clock.now, 101.25)
        self.assertEqual(len(self.device.commands), 1)

    def test_permanent_identity_outage_uses_only_existing_sixty_second_window(self):
        self.device.identity = lambda n: OFFLINE()
        with self.assertRaisesRegex(AdbInspectionError724, "deadline"):
            self.client.run("logcat", "-d")
        self.assertEqual(self.clock.now, 160)
        self.assertEqual(len(self.device.commands), 0)
        self.assertTrue(all(args[3:] == ["shell", AdbInspection724.IDENTITY_COMMAND]
                            for args, _ in self.device.calls[1:]))

    def test_read_attempt_limit_remains_three_when_identity_is_ready(self):
        self.device.command = lambda n, args: OFFLINE()
        with self.assertRaisesRegex(AdbInspectionError724, "bounded inspection attempts"):
            self.client.run("logcat", "-d")
        self.assertEqual(len(self.device.commands), 3)
        self.assertLess(self.clock.now, 160)

    def test_recovery_never_resets_its_deadline_after_another_transport_failure(self):
        def identity(n):
            # Two distinct transport outages in the same observation.
            if n == 2 or self.clock.now < 130:
                return OFFLINE()
            if self.device.commands:
                return OFFLINE()
            return result(stdout=IDENTITY)
        self.device.identity = identity
        self.device.command = lambda n, args: OFFLINE()
        with self.assertRaisesRegex(AdbInspectionError724, "deadline"):
            self.client.run("logcat", "-d")
        self.assertEqual(self.clock.now, 160)
        self.assertEqual(len(self.device.commands), 1)

    def test_reboot_root_loss_and_non_emulator_during_recovery_are_terminal(self):
        for changed in (IDENTITY.replace(BOOT.encode(), OTHER_BOOT.encode()),
                        IDENTITY.replace(b"0\n1\n", b"2000\n1\n"),
                        IDENTITY.replace(b"0\n1\n", b"0\n0\n")):
            with self.subTest(identity=changed):
                before = self.device.probes
                self.device.identity = lambda n, value=changed: OFFLINE() if n == before + 1 else result(stdout=value)
                with self.assertRaises(AdbInspectionError724):
                    self.client.run("logcat", "-d")
                self.assertEqual(len(self.device.commands), 0)

    def test_disappearing_pinned_serial_never_switches_to_another_emulator(self):
        self.device.serial = b"emulator-5556\n"
        self.device.identity = lambda n: result(1, b"", b"error: device 'emulator-5554' not found")
        with self.assertRaisesRegex(AdbInspectionError724, "deadline"):
            self.client.run("logcat", "-d")
        self.assertEqual(sum(args == ["adb", "get-serialno"] for args, _ in self.device.calls), 1)
        self.assertTrue(all(args[:3] == ["adb", "-s", "emulator-5554"] for args, _ in self.device.calls[1:]))
        self.assertEqual(len(self.device.commands), 0)

    def test_timeout_during_passive_probe_is_terminal_without_read_replay(self):
        def identity(n):
            if n == 2:
                return OFFLINE()
            raise subprocess.TimeoutExpired(["private-argv"], 10)
        self.device.identity = identity
        with self.assertRaisesRegex(AdbInspectionError724, "not replayed"):
            self.client.run("logcat", "-d")
        self.assertEqual(len(self.device.commands), 0)
        self.assertEqual(self.rows()[-1]["phase"], "recovery")
        self.assertNotIn("private-argv", self.path.read_text())

    def test_nontransport_probe_failure_after_offline_is_terminal(self):
        self.device.identity = lambda n: OFFLINE() if n == 2 else result(1, b"", b"Permission denied PRIVATE")
        with self.assertRaisesRegex(AdbInspectionError724, "without a recoverable transport"):
            self.client.run("logcat", "-d")
        self.assertEqual(len(self.device.commands), 0)
        self.assertLess(self.clock.now, 103)
        self.assertNotIn("PRIVATE", self.path.read_text())

    def test_mutation_dispatches_once_despite_long_pre_and_post_identity_outages(self):
        remaining = {"pre": 5, "post": 5}

        def identity(n):
            phase = "post" if self.device.commands else "pre"
            if remaining[phase]:
                remaining[phase] -= 1
                return OFFLINE()
            return result(stdout=IDENTITY)

        self.device.identity = identity
        self.client.run("shell", "input", "text", "PRIVATE_INPUT_VALUE")
        self.assertEqual(len(self.device.commands), 1)
        self.assertGreaterEqual(self.device.probes, 15)
        self.assertEqual(sum(row["event"] == "recovered" for row in self.rows()), 2)
        self.assertNotIn("PRIVATE_INPUT_VALUE", self.path.read_text())
        self.assertTrue(all(row.get("mutationReplayed") is not True for row in self.rows()))

    def test_mutation_transport_failure_is_not_retried(self):
        self.device.command = lambda n, args: result(1, b"", b"device offline PRIVATE_INPUT_VALUE")
        with self.assertRaisesRegex(AdbInspectionError724, "no mutation was replayed"):
            self.client.run("shell", "input", "text", "PRIVATE_INPUT_VALUE")
        self.assertEqual(len(self.device.commands), 1)
        self.assertNotIn("PRIVATE_INPUT_VALUE", self.path.read_text())

    def test_original_caller_deadline_caps_passive_recovery_and_restores_scope(self):
        self.device.identity = lambda n: OFFLINE()
        with self.assertRaisesRegex(AdbInspectionError724, "deadline"):
            with self.client.within_deadline(107):
                self.client.run("logcat", "-d")
        self.assertEqual(self.clock.now, 107)
        self.assertEqual(len(self.device.commands), 0)
        self.device.identity = lambda n: result(stdout=IDENTITY)
        self.client.run("logcat", "-d")
        self.assertEqual(len(self.device.commands), 1)

    def test_nested_scope_cannot_extend_earlier_deadline_and_caps_command_timeout(self):
        with self.client.within_deadline(105):
            with self.client.within_deadline(500):
                self.client.run("shell", "input", "tap", "1", "2", timeout=90)
        self.assertTrue(all(options["timeout"] <= 5 for _, options in self.device.calls[2:]))
        with self.assertRaisesRegex(AdbInspectionError724, "deadline"):
            with self.client.within_deadline(100):
                self.fail("An expired phase must not dispatch input")
        self.assertEqual(len(self.device.commands), 1)


class IndependentCapture734(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.area = Path(self.temp.name)
        source = (Path(__file__).parent / "run-first-download724.py").read_text()
        function = next(node for node in ast.parse(source).body if isinstance(node, ast.FunctionDef) and node.name == "capture")
        self.failure = AdbInspectionError724("original logcat failure")
        self.calls = []

        def run(*args):
            self.calls.append(args)
            if args[1] == "logcat":
                raise self.failure
            return result(stdout=b"safe image")

        def require(value, message):
            if not value:
                raise RuntimeError(message)

        self.api = {"DIAGNOSTICS": self.area, "STARTUP": "startup", "SAVE": "save", "FILES": "/files",
                    "APP": "com.school.test", "LAST_UI": b"<node text='PRIVATE' />", "SECRETS": ["PRIVATE"],
                    "sanitize": lambda value: (value.decode() if isinstance(value, bytes) else value).replace("PRIVATE", "[redacted]"),
                    "remote": lambda path: b"safe phases", "run": run,
                    "shell": lambda *args, **kwargs: self.calls.append(args) or result(stdout=b"memory"),
                    "dump": lambda: ([], "safe current page"), "require": require,
                    "write_json": lambda path, value: path.write_text(json.dumps(value))}
        exec(compile(ast.Module(body=[function], type_ignores=[]), "<original-capture>", "exec"), self.api)

    def test_logcat_failure_retains_original_error_after_independent_xml_memory_and_screenshot(self):
        with self.assertRaises(AdbInspectionError724) as caught:
            self.api["capture"]("failed-route", screenshot=True)
        self.assertIs(caught.exception, self.failure)
        self.assertEqual((self.area / "failed-route-memory.txt").read_text(), "memory")
        self.assertEqual((self.area / "failed-route-ui.xml").read_text(), "<node text='[redacted]' />")
        self.assertEqual((self.area / "failed-route.png").read_bytes(), b"safe image")
        self.assertFalse((self.area / "failed-route-logcat.txt").exists())

    def test_secondary_failure_cannot_replace_primary_failure_or_expose_password_screenshot(self):
        self.api["dump"] = lambda: ([{"password": "true", "text": "masked"}], "safe label")
        with self.assertRaises(AdbInspectionError724) as caught:
            self.api["capture"]("failure", screenshot=True)
        self.assertIs(caught.exception, self.failure)
        self.assertFalse((self.area / "failure.png").exists())
        self.assertTrue((self.area / "failure-ui.xml").exists())
        self.assertFalse(any(args[1:3] == ("exec-out", "screencap") for args in self.calls))


if __name__ == "__main__":
    unittest.main()
