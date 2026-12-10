#!/usr/bin/env python3
"""Cover optional QA evidence without hiding Android transport/read errors."""
import importlib.util
import contextlib
import hashlib
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

spec = importlib.util.spec_from_file_location('runtime725', Path(__file__).with_name('run-runtime725.py'))
runtime = importlib.util.module_from_spec(spec)
spec.loader.exec_module(runtime)


class ReaderTests(unittest.TestCase):
    def test_missing_then_real_app_failure_and_pass(self):
        with tempfile.TemporaryDirectory() as folder:
            files = Path(folder) / 'files'
            files.mkdir()

            def local_shell(*args, **kwargs):
                self.assertEqual(args[:5], ('exec-out', 'run-as', runtime.PACKAGE, 'sh', '-c'))
                # exec-out escapes each argument itself before the remote shell
                # invokes run-as, so sh receives this command byte-for-byte.
                return subprocess.run(['sh', '-c', args[5]], cwd=folder,
                                      stdout=subprocess.PIPE, stderr=subprocess.PIPE)

            self.assertEqual(runtime.read_qa_text(local_shell, 'result'), '')
            for contents in ('FAIL: actual application error\n', 'PASS', 'PRESENT725\nEND725'):
                (files / 'result').write_text(contents)
                self.assertEqual(runtime.read_qa_text(local_shell, 'result'), contents)
            (files / 'result').unlink()
            (files / 'result').mkdir()
            with self.assertRaises(RuntimeError):
                runtime.read_qa_text(local_shell, 'result')

    def test_transport_run_as_and_failed_cat_remain_errors(self):
        outcomes = [
            (1, b'', b'error: device offline'),
            (0, b'run-as: package not debuggable\n', b''),
            (0, b'PRESENT725\ncat: files/result: Permission denied\n', b''),
            (0, b'MISSING725\nunexpected remote error\n', b''),
            (1, b'MISSING725\n', b''),
            (0, b'MISSING725\n', b'permission denied'),
        ]
        for code, stdout, stderr in outcomes:
            with self.subTest(code=code, stdout=stdout, stderr=stderr):
                def failed_adb(*args, **kwargs):
                    return subprocess.CompletedProcess(args, code, stdout, stderr)
                with self.assertRaises(RuntimeError):
                    runtime.read_qa_text(failed_adb, 'result')

    def test_reject_unexpected_path_before_adb(self):
        def forbidden(*args, **kwargs):
            self.fail('Unexpected filename reached adb')
        with self.assertRaises(ValueError):
            runtime.read_qa_text(forbidden, '../result')


class RuntimeFailureReportTests(unittest.TestCase):
    def fixture(self, folder):
        area = Path(folder) / 'school725-runtime/android'
        area.mkdir(parents=True)
        apk = area / 'RecordWorkspace725-QA.apk'
        apk.write_bytes(b'isolated QA build fixture')
        build = {'sourceCommit': '1' * 40, 'applicationTree': '2' * 40,
                 'apkSha256': hashlib.sha256(apk.read_bytes()).hexdigest()}
        (area / 'BUILD_RUNTIME725.json').write_text(json.dumps(build))
        return area

    def run_with_offline_diagnostics(self, result, *, collector_raises=False, deadline=False,
                                    expected_type=RuntimeError):
        with tempfile.TemporaryDirectory() as folder:
            area = self.fixture(folder)
            evidence_read = False

            def command(arguments, **kwargs):
                nonlocal evidence_read
                self.assertEqual(arguments[:3], ['adb', '-s', 'emulator-5554'])
                args = arguments[3:]
                if evidence_read:
                    return subprocess.CompletedProcess(arguments, 1, b'', b'error: device offline')
                if args[:2] == ['exec-out', 'run-as']:
                    self.assertIn('files/result', args[-1])
                    evidence_read = True
                    return subprocess.CompletedProcess(arguments, 0, b'PRESENT725\n' + result.encode() + b'\nEND725\n', b'')
                output = b'Success\n' if args[:3] == ['shell', 'pm', 'clear'] else b''
                return subprocess.CompletedProcess(arguments, 0, output, b'')

            with patch.dict(os.environ, {'GITHUB_ACTIONS': 'true', 'RUNNER_TEMP': folder}), \
                    patch.object(sys, 'argv', ['run-runtime725.py']), \
                    patch.object(runtime.subprocess, 'check_output', return_value='List of devices attached\nemulator-5554\tdevice\n'), \
                    patch.object(runtime.subprocess, 'run', side_effect=command), \
                    (patch.object(runtime.time, 'monotonic', side_effect=[0.0, 1501.0])
                     if deadline else contextlib.nullcontext()):
                if collector_raises:
                    with patch.object(runtime, 'collect_qa_diagnostics', side_effect=OSError('collector failed')):
                        with self.assertRaises(expected_type) as caught:
                            runtime.main()
                else:
                    with self.assertRaises(expected_type) as caught:
                        runtime.main()
            report = json.loads((area / 'ANDROID_RUNTIME725.json').read_text())
            self.assertFalse(report['completed'])
            self.assertEqual(report['phases'], [])
            self.assertEqual(report['failure']['message'], str(caught.exception))
            self.assertEqual(report['failure']['phase'], 'warm')
            self.assertEqual(report['failure']['exceptionType'], expected_type.__name__)
            self.assertTrue(report['diagnosticErrors'])
            self.assertTrue(all(item.get('exceptionType') for item in report['diagnosticErrors']))
            return report

    def test_app_fail_survives_device_offline_during_collection_and_cleanup(self):
        report = self.run_with_offline_diagnostics('FAIL: warmEval canonical signature exceeded 180 seconds')
        self.assertEqual(report['failure']['message'], 'warm failed: FAIL: warmEval canonical signature exceeded 180 seconds')
        self.assertNotIn('device offline', report['failure']['message'])
        self.assertTrue(any(item['collection'] == 'cleanup' and item['exitCode'] == 1
                            for item in report['diagnosticErrors']))

    def test_unexpected_collector_exception_does_not_replace_app_failure(self):
        report = self.run_with_offline_diagnostics('FAIL: original application failure', collector_raises=True)
        self.assertEqual(report['failure']['message'], 'warm failed: FAIL: original application failure')
        self.assertIn({'collection': 'failure', 'operation': 'collect', 'exceptionType': 'OSError'},
                      report['diagnosticErrors'])

    def test_pass_without_readable_mandatory_proof_cannot_become_success(self):
        report = self.run_with_offline_diagnostics('PASS')
        self.assertIn('Could not read QA evidence proof.json', report['failure']['message'])

    def test_fixed_deadline_survives_offline_diagnostics(self):
        report = self.run_with_offline_diagnostics('', deadline=True, expected_type=TimeoutError)
        self.assertTrue(report['failure']['message'].startswith('warm exceeded its native/WebView deadline:'))
        self.assertNotIn('device offline', report['failure']['message'])

    def test_offline_or_physical_device_at_setup_is_reported_without_resetting_any_device(self):
        for device in ('emulator-5554\toffline', 'physical-device\tdevice'):
            with self.subTest(device=device), tempfile.TemporaryDirectory() as folder:
                area = self.fixture(folder)
                with patch.dict(os.environ, {'GITHUB_ACTIONS': 'true', 'RUNNER_TEMP': folder}), \
                        patch.object(sys, 'argv', ['run-runtime725.py']), \
                        patch.object(runtime.subprocess, 'check_output', return_value='List of devices attached\n' + device + '\n'), \
                        patch.object(runtime.subprocess, 'run') as adb:
                    with self.assertRaisesRegex(ValueError, 'Expected exactly one disposable emulator'):
                        runtime.main()
                    adb.assert_not_called()
                report = json.loads((area / 'ANDROID_RUNTIME725.json').read_text())
                self.assertFalse(report['completed'])
                self.assertEqual(report['failure']['phase'], 'setup')
                self.assertEqual(report['failure']['exceptionType'], 'ValueError')


if __name__ == '__main__':
    unittest.main(verbosity=2)
