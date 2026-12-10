"""Bound only the observed737 CI warm workload; keep real proof mandatory."""
from __future__ import annotations

import contextlib
import hashlib
import importlib.util
import io
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

HERE = Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location('runtime_budget737', HERE.parent / 'school725/run-runtime725.py')
runtime = importlib.util.module_from_spec(spec)
spec.loader.exec_module(runtime)
CONFIG = json.loads((HERE.parent / 'school725/inputs.json').read_text())


def identity():
    build = {'sourceCommit': 'a' * 40, 'applicationTree': CONFIG['applicationTree'],
             'productionApplicationId': 'com.alhumairi.schoolmanagement',
             'qaApplicationId': runtime.PACKAGE}
    environment = {'GITHUB_ACTIONS': 'true', 'GITHUB_SHA': build['sourceCommit'],
                   'SCHOOL_RELEASE_CODE': '737', 'SCHOOL_RELEASE_VERSION': '13.10.545',
                   'SCHOOL_EXPECTED_APP_TREE': CONFIG['applicationTree']}
    return build, environment


def proof(cold):
    return {**dict.fromkeys(runtime.REQUIRED, True), 'coldReopen': cold,
            'documentOrigin': 'null', 'rows': 366898, 'businessBytes': 607179388,
            'projectedBytes': 100000, 'retainedManagedBytes': 1000000,
            'partialSave': {'kind': 'PARTS403'}, 'fullCompactSave': {'kind': 'LAZY723'},
            'native': {'ok': True, 'crossSchoolReadRejected': True, 'forgedMarkerRejected': True,
                       'revokedPageRejected': True, 'recordCount': 366898, 'historyIndex': 'b' * 64},
            'readCounts': dict.fromkeys(('mainReads', 'workerReads', 'hashRequests', 'canonicalMainReads',
                                         'canonicalWorkerReads', 'canonicalOpaqueWorkerRequests'), 1),
            'physicalPhoneTested': False}


class RuntimeBudget737Tests(unittest.TestCase):
    def test_only_explicit_pinned737_ci_warm_phase_gets_the_bounded_allowance(self):
        build, env = identity()
        self.assertEqual(runtime.phase_budgets737(1800, build, inputs=CONFIG, environment=env),
                         {'warm': 2400, 'cold': 1800})
        for code in ('735', '736', '738', ''):
            with self.subTest(code=code):
                self.assertEqual(runtime.phase_budgets737(1800, build, inputs=CONFIG,
                                 environment={**env, 'SCHOOL_RELEASE_CODE': code}), {'warm': 1800, 'cold': 1800})
        for requested in (60, 1500, 1799):
            self.assertEqual(runtime.phase_budgets737(requested, build, inputs=CONFIG, environment=env),
                             {'warm': requested, 'cold': requested})
        self.assertEqual(runtime.phase_budgets737(1800, build, inputs=CONFIG,
                         environment={**env, 'GITHUB_ACTIONS': 'false'}), {'warm': 1800, 'cold': 1800})

    def test_changed_build_source_config_or_release_identity_cannot_receive_the_allowance(self):
        build, env = identity()
        mutations = [('build', 'sourceCommit', 'c' * 40), ('build', 'sourceCommit', None),
                     ('build', 'applicationTree', 'd' * 40), ('build', 'productionApplicationId', 'other'),
                     ('build', 'qaApplicationId', 'other'), ('inputs', 'applicationTree', 'e' * 40),
                     ('inputs', 'versionCode', 736), ('inputs', 'versionCode', 737.0),
                     ('inputs', 'versionName', '13.10.543'), ('inputs', 'applicationId', 'other'),
                     ('environment', 'GITHUB_SHA', ''), ('environment', 'SCHOOL_EXPECTED_APP_TREE', 'f' * 40),
                     ('environment', 'SCHOOL_RELEASE_VERSION', '13.10.543')]
        for target, key, value in mutations:
            with self.subTest(target=target, key=key, value=value):
                values = {'build': dict(build), 'inputs': dict(CONFIG), 'environment': dict(env)}
                values[target][key] = value
                with self.assertRaisesRegex(ValueError, 'exact configured CI build identity'):
                    runtime.phase_budgets737(1800, **values)

    def test_no_arbitrary_deadline_extension_is_exposed(self):
        build, env = identity()
        for requested in (59, 1801, 2400, True, 1800.0):
            with self.subTest(requested=requested), self.assertRaisesRegex(ValueError, 'phase deadline'):
                runtime.phase_budgets737(requested, build, inputs=CONFIG, environment=env)

    def exercise(self, frames, *, code='737', invalid_proof=False, expected_error=None):
        with tempfile.TemporaryDirectory() as folder:
            area = Path(folder) / 'school725-runtime/android'; area.mkdir(parents=True)
            apk = area / 'RecordWorkspace725-QA.apk'; apk.write_bytes(b'isolated budget fixture')
            build, env = identity(); build['apkSha256'] = hashlib.sha256(apk.read_bytes()).hexdigest()
            (area / 'BUILD_RUNTIME725.json').write_text(json.dumps(build))
            env.update(RUNNER_TEMP=folder, SCHOOL_RELEASE_CODE=code)
            clock = {'now': 0.0}
            state = {'running': False, 'phase': None, 'start': 0.0, 'reads': 0,
                     'launches': [], 'resultReads': {'warm': 0, 'cold': 0}}
            def adb(arguments, **kwargs):
                self.assertEqual(arguments[:3], ['adb', '-s', 'emulator-5554'])
                args = arguments[3:]; output = b''
                if args[:3] == ['shell', 'pm', 'clear']: output = b'Success\n'
                elif args[:3] == ['shell', 'am', 'force-stop']: state['running'] = False
                elif args[:2] == ['shell', 'pidof']: output = b'2411\n' if state['running'] else b''
                elif args[:3] == ['shell', 'am', 'start']:
                    state.update(running=True, phase='cold' if '--ez' in args else 'warm', start=clock['now'])
                    state['launches'].append(state['phase'])
                return subprocess.CompletedProcess(arguments, 0, output, b'')
            def read(_adb, name):
                phase = state['phase']
                if name in ('result', 'cold'):
                    index = state['resultReads'][phase]; state['resultReads'][phase] += 1
                    self.assertLess(index, len(frames[phase]), 'The fixed phase deadline did not stop the loop.')
                    elapsed, result = frames[phase][index]
                    clock['now'] = state['start'] + elapsed
                    return result
                if name == 'proof.json':
                    result = proof(phase == 'cold')
                    if invalid_proof: result['baselineHistoryPreserved'] = False
                    return json.dumps(result)
                if name == 'progress': return 'actual fixture work continues'
                return ''
            def sleep(seconds): clock['now'] += seconds
            with patch.dict(os.environ, env), patch.object(sys, 'argv', ['run-runtime725.py', '--phase-timeout', '1800']), \
                    patch.object(runtime.subprocess, 'check_output', return_value='List of devices attached\nemulator-5554\tdevice\n'), \
                    patch.object(runtime.subprocess, 'run', side_effect=adb), \
                    patch.object(runtime, 'read_qa_text', side_effect=read), \
                    patch.object(runtime, 'collect_qa_diagnostics', return_value=[]), \
                    patch.object(runtime.time, 'monotonic', side_effect=lambda: clock['now']), \
                    patch.object(runtime.time, 'sleep', side_effect=sleep), contextlib.redirect_stdout(io.StringIO()):
                if expected_error:
                    with self.assertRaises(expected_error): runtime.main()
                else: runtime.main()
            report = json.loads((area / 'ANDROID_RUNTIME725.json').read_text())
            self.assertEqual(report['qaApkSha256'], build['apkSha256'])
            self.assertEqual(report['sourceCommit'], build['sourceCommit'])
            return report, state

    def test_real_runner_can_complete_valid_warm_after1800_and_both_original_proofs_remain_required(self):
        report, state = self.exercise({'warm': [(1801, ''), (2399, 'PASS')], 'cold': [(1799, 'PASS')]})
        self.assertTrue(report['completed'])
        self.assertEqual(report['phaseBudgetsSeconds'], {'warm': 2400, 'cold': 1800})
        self.assertEqual([(p['phase'], p['budgetSeconds']) for p in report['phases']], [('warm', 2400), ('cold', 1800)])
        self.assertEqual(state['launches'], ['warm', 'cold'])

    def test_real_warm_deadline_still_stops_after2400_without_retry_and_records_its_budget(self):
        report, state = self.exercise({'warm': [(2400, ''), (2400.01, '')]}, expected_error=TimeoutError)
        self.assertFalse(report['completed'])
        self.assertEqual(report['failure']['phase'], 'warm')
        self.assertEqual(report['failure']['budgetSeconds'], 2400)
        self.assertEqual(state['resultReads']['warm'], 2)
        self.assertEqual(state['launches'], ['warm'])

    def test_cold_phase_still_fails_after1800_and_retains_the_completed_warm_proof(self):
        report, state = self.exercise({'warm': [(2399, 'PASS')], 'cold': [(1800.01, '')]}, expected_error=TimeoutError)
        self.assertFalse(report['completed'])
        self.assertEqual(report['failure']['phase'], 'cold')
        self.assertEqual(report['failure']['budgetSeconds'], 1800)
        self.assertEqual(len(report['phases']), 1)
        self.assertEqual(state['launches'], ['warm', 'cold'])

    def test_older_release_warm_phase_keeps1800_in_the_actual_runner(self):
        report, state = self.exercise({'warm': [(1800.01, '')]}, code='735', expected_error=TimeoutError)
        self.assertEqual(report['phaseBudgetsSeconds'], {'warm': 1800, 'cold': 1800})
        self.assertEqual(report['failure']['budgetSeconds'], 1800)
        self.assertEqual(state['launches'], ['warm'])

    def test_additional_time_cannot_turn_an_incomplete_business_proof_into_success(self):
        report, state = self.exercise({'warm': [(1801, 'PASS')]}, invalid_proof=True, expected_error=ValueError)
        self.assertFalse(report['completed'])
        self.assertEqual(report['failure']['exceptionType'], 'ValueError')
        self.assertIn('Incomplete or wrong-phase WebView proof', report['failure']['message'])
        self.assertEqual(state['launches'], ['warm'])


if __name__ == '__main__': unittest.main(verbosity=2)
