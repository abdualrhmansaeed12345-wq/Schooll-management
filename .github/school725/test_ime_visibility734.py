"""Host regressions for complete, direct API35 IME visibility observations."""
import ast
from contextlib import ExitStack
import hashlib
import json
import os
from pathlib import Path
import subprocess
import tempfile
from types import SimpleNamespace
import unittest
from unittest.mock import patch

import test_first_download725 as production_tests
from ime_visibility734 import (IME_COMMAND734, ImeVisibility734Error,
                               observe_ime_visibility734, parse_ime_visibility734)
from adb_inspection724 import AdbInspection724, AdbInspectionError724
import test_adb_inspection724 as device_fixture
import test_adb_readiness734 as readiness_fixture

gate = production_tests.gate


def complete_dump(shown=True, *, live=0, finished=0):
    # Text layout from Android15 r1 ImeVisibilityStateComputer.dump and
    # ImeTrackerService.History.dump/dumpEntry, not a claimed device capture.
    def entry(index):
        return (f'      #{index} TYPE_SHOW - STATUS_TIMEOUT - private-tag (10000ms):\n'
                '        startTime=2026-12-08 07:25:16.348 ORIGIN_CLIENT\n'
                '        reason=SHOW_SOFT_INPUT PHASE_CLIENT_VIEW_SERVED\n'
                '        requestWindowName=private-window\n')
    return ('Current Input Method Manager state:\n'
            f'  mInputShown={str(shown).lower()}\n'
            '  mImeTrackerService#History:\n'
            f'    mLiveEntries: {live} elements\n'
            + ''.join(entry(index) for index in range(live))
            + f'    mEntries: {finished} elements\n'
            + ''.join(entry(index) for index in range(finished))).encode()


class Parser734(unittest.TestCase):
    def test_true_false_and_complete_zero_nonzero_histories(self):
        for shown in (True, False):
            for live, finished in ((0, 0), (1, 2), (101, 100)):
                with self.subTest(shown=shown, live=live, finished=finished):
                    self.assertIs(parse_ime_visibility734(complete_dump(shown, live=live, finished=finished)), shown)

    def test_only_one_exact_live_flag_is_accepted(self):
        flag = b'  mInputShown=true\n'
        for replacement in (b'', b'  isInputViewShown=true\n', b'  mInputShown=TRUE\n',
                            b'  mInputShown=true extra\n', b'    mInputShown=true\n',
                            flag + flag, flag + b'  mInputShown=false\n'):
            with self.subTest(replacement=replacement):
                with self.assertRaisesRegex(ImeVisibility734Error, 'live-visibility-ambiguous'):
                    parse_ime_visibility734(complete_dump().replace(flag, replacement))

    def test_historical_flag_cannot_replace_live_visibility(self):
        data = complete_dump(finished=1).replace(b'  mInputShown=true\n', b'')
        data = data.replace(b'private-window', b'mInputShown=true isInputViewShown=true')
        with self.assertRaises(ImeVisibility734Error):
            parse_ime_visibility734(data)

    def test_each_truncated_history_prefix_is_rejected(self):
        data = complete_dump(live=1, finished=2)
        start = data.index(b'  mImeTrackerService#History:')
        # Include every line boundary after the live flag: exit0 may still
        # return any such prefix. No missing tail may become "hidden".
        for index in range(start, len(data)):
            if data[index:index + 1] == b'\n':
                with self.subTest(bytes=index):
                    with self.assertRaises(ImeVisibility734Error):
                        parse_ime_visibility734(data[:index])
                    if index + 1 < len(data):
                        with self.assertRaises(ImeVisibility734Error):
                            parse_ime_visibility734(data[:index + 1])

    def test_count_entry_and_final_boundary_must_be_exact(self):
        data = complete_dump(live=1, finished=1)
        variants = (
            data.replace(b'mLiveEntries: 1', b'mLiveEntries: -1'),
            data.replace(b'mEntries: 1', b'mEntries: 2'),
            data.replace(b'mEntries: 1', b'mEntries: 0'),
            data.replace(b'startTime=', b'oldStartTime='),
            data.replace(b'reason=', b'oldReason='),
            data.replace(b'requestWindowName=', b'partialWindow='),
            data + b'No input method service.\n',
            data + b'\n',
            data + b'  mImeTrackerService#History:\n',
            complete_dump(finished=101),
        )
        for variant in variants:
            with self.subTest(size=len(variant)):
                with self.assertRaises(ImeVisibility734Error):
                    parse_ime_visibility734(variant)

    def test_native_and_binder_errors_are_rejected_even_with_zero_exit_and_valid_tail(self):
        errors = (
            "*** SERVICE 'input_method' DUMP TIMEOUT (10000ms) EXPIRED ***",
            "Can't find service: input_method",
            'Failed to create pipe to dump service info for input_method: private',
            "Error with service 'input_method' while dumping: private",
            'Error in poll while dumping service input_method : private',
            'Failed to read while dumping service input_method: private',
            'Failed to write while dumping service input_method: private',
            'Security exception: private', 'Exception occurred while dumping: private',
            'Permission Denial: private',
        )
        for error in errors:
            with self.subTest(error=error):
                data = complete_dump().replace(b'  mImeTrackerService', (error + '\n').encode() + b'  mImeTrackerService')
                with self.assertRaisesRegex(ImeVisibility734Error, 'service-dump-failed'):
                    parse_ime_visibility734(data)

    def test_stderr_status_encoding_and_header_fail_closed(self):
        for stderr, status in ((b'private-error', 0), (b'\n', 0), (b'', 1), (b'', 255)):
            with self.subTest(stderr=stderr, status=status):
                with self.assertRaises(ImeVisibility734Error):
                    parse_ime_visibility734(complete_dump(), stderr, status)
        for data in (b'', complete_dump()[:-1], complete_dump().replace(b'true', b'\xff'),
                     complete_dump().replace(b'true', b'true\x00'),
                     complete_dump().replace(b'Current Input Method Manager state:', b'Another dump:')):
            with self.assertRaises(ImeVisibility734Error):
                parse_ime_visibility734(data)


class Observer734(unittest.TestCase):
    def fake_adb(self, output, stderr=b'', status=0, failure=None):
        calls, events = [], []

        def run(*args, **options):
            calls.append((args, options))
            if failure is not None:
                raise failure
            return SimpleNamespace(stdout=output, stderr=stderr, returncode=status)

        adb = SimpleNamespace(run=run, _record=lambda operation, event, **fields:
                              events.append({'operationCategory': operation, 'event': event, **fields}))
        return adb, calls, events

    def test_direct_query_and_private_diagnostic_metadata(self):
        output = complete_dump(False, live=1, finished=1)
        adb, calls, events = self.fake_adb(output)
        self.assertIs(observe_ime_visibility734(adb, timeout=7.5), False)
        self.assertEqual(calls, [(IME_COMMAND734, {'check': True, 'timeout': 7.5})])
        self.assertEqual(events[0]['event'], 'ime-visibility-verified')
        self.assertEqual(events[0]['stdoutBytes'], len(output))
        self.assertEqual(events[0]['stdoutSha256'], hashlib.sha256(output).hexdigest())
        self.assertEqual(events[0]['stderrBytes'], 0)
        self.assertFalse(events[0]['contentRecorded'])
        self.assertNotIn('private', json.dumps(events))
        self.assertNotIn('mInputShown', json.dumps(events))

    def test_invalid_complete_response_is_not_retried_or_converted_to_hidden(self):
        for output, stderr, status in ((complete_dump()[:-1], b'', 0),
                                       (complete_dump(), b'private', 0),
                                       (complete_dump(), b'', 255)):
            with self.subTest(status=status, stderr=bool(stderr)):
                adb, calls, events = self.fake_adb(output, stderr, status)
                with self.assertRaises(ImeVisibility734Error) as caught:
                    observe_ime_visibility734(adb)
                self.assertEqual(len(calls), 1)
                self.assertEqual(events[0]['event'], 'ime-visibility-rejected')
                self.assertNotIn('private', str(caught.exception) + json.dumps(events))

    def test_adb_failure_remains_terminal_without_an_observer_retry(self):
        failure = AdbInspectionError724('transport budget exhausted')
        adb, calls, events = self.fake_adb(b'', failure=failure)
        with self.assertRaises(AdbInspectionError724) as caught:
            observe_ime_visibility734(adb)
        self.assertIs(caught.exception, failure)
        self.assertEqual(len(calls), 1)
        self.assertEqual(events[0]['failureCode'], 'adb-observation-failed')


class PinnedRecovery734(unittest.TestCase):
    def setUp(self):
        self.stack = ExitStack()
        self.addCleanup(self.stack.close)
        temporary = self.stack.enter_context(tempfile.TemporaryDirectory())
        self.path = Path(temporary) / 'inspection.jsonl'
        self.clock, self.device = readiness_fixture.Clock(), device_fixture.Device()
        self.stack.enter_context(patch.dict(os.environ, {'GITHUB_ACTIONS': 'true', 'RUNNER_ENVIRONMENT': 'github-hosted'}))
        self.stack.enter_context(patch('adb_inspection724.subprocess.run', side_effect=self.device.run))
        self.stack.enter_context(patch('adb_inspection724.time.monotonic', side_effect=self.clock.monotonic))
        self.stack.enter_context(patch('adb_inspection724.time.sleep', side_effect=self.clock.sleep))
        self.client = AdbInspection724(self.path)

    def test_only_exact_critical_query_is_added_to_read_allowlist(self):
        self.assertEqual(self.client._classify(IME_COMMAND734), ('system-inspection', True))
        for args in (IME_COMMAND734 + ('extra',), IME_COMMAND734[:-1] + ('NORMAL',),
                     ('shell', 'dumpsys input_method --dump-priority CRITICAL | head -1')):
            self.assertFalse(self.client._classify(args)[1])

    def test_corroborated_disconnect_retries_only_the_critical_read_and_discards_prefix(self):
        self.device.command = lambda n, args: (device_fixture.result(255, b'private-incomplete', b'')
                                               if n == 1 else device_fixture.result(stdout=complete_dump()))
        self.device.identity = lambda n: readiness_fixture.OFFLINE() if n == 3 else device_fixture.result(stdout=device_fixture.IDENTITY)
        with self.client.within_deadline(150):
            self.assertTrue(observe_ime_visibility734(self.client))
        self.assertEqual(len(self.device.commands), 2)
        self.assertTrue(all(args[:3] == ['adb', '-s', 'emulator-5554'] and tuple(args[3:]) == IME_COMMAND734
                            for args in self.device.commands))
        self.assertNotIn('private-incomplete', self.path.read_text())

    def test_critical_read_retains_three_attempt_limit(self):
        self.device.command = lambda n, args: readiness_fixture.OFFLINE()
        with self.assertRaisesRegex(AdbInspectionError724, 'bounded inspection attempts'):
            observe_ime_visibility734(self.client)
        self.assertEqual(len(self.device.commands), 3)
        self.assertEqual(self.client.RECOVERY_SECONDS, 60)

    def test_caller_deadline_and_timeout_remain_terminal(self):
        def late(n, args):
            self.clock.now = 102
            return device_fixture.result(stdout=complete_dump())

        self.device.command = late
        with self.assertRaisesRegex(AdbInspectionError724, 'original harness deadline'):
            with self.client.within_deadline(101):
                observe_ime_visibility734(self.client)
        self.assertEqual(len(self.device.commands), 1)
        self.assertIsNone(self.client._caller_deadline)
        self.device.commands.clear()

        def timeout(n, args):
            raise subprocess.TimeoutExpired(['private'], 3)

        self.device.command = timeout
        with self.assertRaisesRegex(AdbInspectionError724, 'deadline'):
            observe_ime_visibility734(self.client, timeout=3)
        self.assertEqual(len(self.device.commands), 1)

    def test_reboot_discards_a_complete_visibility_snapshot(self):
        self.device.command = lambda n, args: device_fixture.result(stdout=complete_dump())
        self.device.identity = lambda n: device_fixture.result(stdout=(device_fixture.IDENTITY
            if n < 3 else device_fixture.IDENTITY.replace(device_fixture.BOOT.encode(), device_fixture.OTHER_BOOT.encode())))
        with self.assertRaisesRegex(AdbInspectionError724, 'rebooted'):
            observe_ime_visibility734(self.client)
        self.assertEqual(len(self.device.commands), 1)


class InputObservation734(unittest.TestCase):
    def test_normal_input_uses_one_critical_read_and_only_dismisses_observed_keyboard(self):
        source, _ = gate.adapted('run-first-download724.py')
        function = next(node for node in ast.parse(source).body
                        if isinstance(node, ast.FunctionDef) and node.name == 'input_text')
        for shown in (True, False):
            with self.subTest(shown=shown):
                commands, queries, taps = [], [], []

                def shell(*command):
                    self.assertEqual(command[0], 'input')
                    commands.append(command)

                def query(*args, **options):
                    queries.append((args, options))
                    return SimpleNamespace(returncode=0, stderr=b'', stdout=complete_dump(shown))

                namespace = {'require': lambda ok, message: self.assertTrue(ok, message),
                             'tap': lambda node: taps.append(node), 'shell': shell,
                             'ADB': SimpleNamespace(run=query, _record=lambda *args, **options: None),
                             'time': SimpleNamespace(sleep=lambda seconds: None),
                             'observe_ime_visibility734': gate.observe_ime_visibility734}
                exec(compile(ast.Module(body=[function], type_ignores=[]), '<adapted-input>', 'exec'), namespace)
                namespace['input_text']({}, 'synthetic-value')
                self.assertEqual(len(taps), 1)
                self.assertEqual(queries, [(IME_COMMAND734, {'check': True, 'timeout': 90})])
                expected = [('input', 'keycombination', 'KEYCODE_CTRL_LEFT', 'KEYCODE_A'),
                            ('input', 'keyevent', 'KEYCODE_DEL'), ('input', 'text', 'synthetic-value')]
                if shown:
                    expected.append(('input', 'keyevent', 'KEYCODE_BACK'))
                self.assertEqual(commands, expected)

    def test_truncated_successful_dump_stops_after_one_text_input(self):
        source, _ = gate.adapted('run-first-download724.py')
        function = next(node for node in ast.parse(source).body
                        if isinstance(node, ast.FunctionDef) and node.name == 'input_text')
        # A native dumpsys service failure can still exit zero. This prefix
        # already contains the flag but does not contain its complete history.
        result = SimpleNamespace(returncode=0, stderr=b'', stdout=(
            b'Current Input Method Manager state:\n  mInputShown=true\n'
            b'  mImeTrackerService#History:\n    mLiveEntries: 0 elements\n'
            b'    mEntries: 1 elements\n'))
        calls = []

        def shell(*command, **options):
            calls.append(command)
            return result

        adb = SimpleNamespace(run=lambda *args, **options: result,
                              _record=lambda *args, **options: None)
        namespace = {'require': lambda ok, message: self.assertTrue(ok, message),
                     'tap': lambda node: None, 'shell': shell, 'ADB': adb,
                     'time': SimpleNamespace(sleep=lambda seconds: None),
                     'observe_ime_visibility734': gate.observe_ime_visibility734}
        exec(compile(ast.Module(body=[function], type_ignores=[]), '<adapted-input>', 'exec'), namespace)
        with self.assertRaises(RuntimeError):
            namespace['input_text']({}, 'synthetic-value')
        self.assertEqual(sum(command[:2] == ('input', 'text') for command in calls), 1)
        self.assertNotIn(('input', 'keyevent', 'KEYCODE_BACK'), calls)

    def test_cold_path_rejects_invalid_read_before_any_more_input_or_submit(self):
        production_tests.ColdLogin732.setUpClass()
        case = production_tests.ColdLogin732().case('cold')
        shell = case.namespace['shell']
        commands = []

        def invalid_dump(*command, **options):
            commands.append(command)
            result = shell(*command, **options)
            if command == IME_COMMAND734[1:]:
                result.stdout = b'  mInputShown=true\n'
            return result

        case.namespace['shell'] = invalid_dump
        with self.assertRaises(ImeVisibility734Error):
            case.run()
        self.assertEqual([event for event in case.events if event[0] == 'input'], [('input', 'schoolId')])
        self.assertNotIn(('input', 'keyevent', 'KEYCODE_BACK'), commands)
        self.assertFalse(case.state['proof']['submittedOnce'])
        self.assertEqual(sum(command == IME_COMMAND734[1:] for command in commands), 1)

    def test_cold_document_change_during_read_still_stops_before_back_or_submit(self):
        production_tests.ColdLogin732.setUpClass()
        case = production_tests.ColdLogin732().case('cold')
        shell = case.namespace['shell']
        commands = []

        def changed_document(*command, **options):
            commands.append(command)
            result = shell(*command, **options)
            if command == IME_COMMAND734[1:]:
                case.state['generation'] = 'd' * 32
            return result

        case.namespace['shell'] = changed_document
        with self.assertRaisesRegex(RuntimeError, 'document-changed-during-login'):
            case.run()
        self.assertNotIn(('input', 'keyevent', 'KEYCODE_BACK'), commands)
        self.assertFalse(case.state['proof']['submittedOnce'])
        self.assertEqual([event for event in case.events if event[0] == 'input'], [('input', 'schoolId')])


if __name__ == '__main__':
    unittest.main()
