"""Focused tests for privacy and original guard timing/classification boundaries."""
import importlib.util
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import time
import unittest
from unittest.mock import patch

SPEC = importlib.util.spec_from_file_location('transport734', Path(__file__).with_name('transport734.py'))
probe = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(probe)
BOOT = b'0\n1\n12345678-1234-1234-1234-123456789abc\n'


class DiagnosticBoundaryTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        self.proof = self.root / 'proof'
        self.proof.mkdir()
        self.private = self.root / 'private'
        self.private.mkdir(mode=0o700)
        for name, value in [('PROOF', self.proof), ('PRIVATE', self.private),
                            ('REPORT', self.proof / 'report.json')]:
            patcher = patch.object(probe, name, value)
            patcher.start()
            self.addCleanup(patcher.stop)
        env = patch.dict(os.environ, GITHUB_ACTIONS='true', RUNNER_ENVIRONMENT='github-hosted',
                         GITHUB_RUN_ID='1', GITHUB_RUN_ATTEMPT='1', GITHUB_SHA='a' * 40,
                         GITHUB_REPOSITORY='abdualr/Schoolmanagement')
        env.start()
        self.addCleanup(env.stop)
        probe.write_json(self.private / 'ownership.json', probe.owner_binding())

    @staticmethod
    def result(args, code=0, stdout=b'', stderr=b''):
        return subprocess.CompletedProcess(args, code, stdout, stderr)

    def test_packet_and_unknown_text_never_enter_event_projection(self):
        secret = 'canary-private-value-DO-NOT-EXPORT'
        packet = f'12-08 11:19:30.254 123 456 V adb: WRTE 0000 0000 {secret} connection reset by peer'.encode()
        self.assertEqual(probe.project_line(packet), (None, 'packet'))
        self.assertEqual(probe.project_line(secret.encode()), (None, 'unknown'))
        line = f'12-08 11:19:30.254 123 456 I adb: host-19 write failed: Broken pipe errno=32 {secret}'.encode()
        projected, category = probe.project_line(line)
        self.assertEqual(category, 'projected')
        self.assertEqual(projected['numericErrno'], 32)
        self.assertEqual(projected['hostTransportNumber'], 19)
        self.assertNotIn(secret, json.dumps(projected))
        raw = self.private / 'raw.log'
        raw.write_bytes(packet + b'\n' + line + b'\n' + secret.encode() + b'\n')
        projection = self.proof / 'events.jsonl'
        receipt = probe.project_file(raw, projection)
        self.assertEqual(receipt['lineCounts'], {'projected': 1, 'packet': 1, 'unknown': 1})
        self.assertFalse(receipt['rawExported'])
        self.assertNotIn(secret, projection.read_text())

    def test_hashing_waits_until_original_immediate_post(self):
        state = {'read': False, 'post': False, 'commands': []}
        raw = b'private-output-that-must-only-be-hashed'
        def command(args, **kwargs):
            state['commands'].append(args)
            if args == ['adb', 'get-serialno']:
                return self.result(args, stdout=b'emulator-5554\n')
            if args[-1] == probe.AdbInspection724.IDENTITY_COMMAND:
                if state['read']:
                    state['post'] = True
                return self.result(args, stdout=BOOT)
            self.assertEqual(args[-2:], ['logcat', '-d'])
            state['read'] = True
            return self.result(args, stdout=raw)
        original_digest = probe.digest
        def checked_digest(data):
            if state['read']:
                self.assertTrue(state['post'], 'Hashing must not delay the immediate POST')
            return original_digest(data)
        with patch.object(subprocess, 'run', side_effect=command), patch.object(probe, 'digest', side_effect=checked_digest):
            guard = probe.MeasuredGuard(self.proof / 'adb-inspection.jsonl')
            guard.operation_id = 'test/logcat'
            result = guard.run('logcat', '-d')
        self.assertEqual(result.stdout, raw)
        index = next(i for i, args in enumerate(state['commands']) if args[-2:] == ['logcat', '-d'])
        self.assertEqual(state['commands'][index + 1][-1], probe.AdbInspection724.IDENTITY_COMMAND)
        boundaries = (self.proof / 'child-boundaries.jsonl').read_text()
        self.assertNotIn(raw.decode(), boundaries)
        self.assertIn(original_digest(raw), boundaries)

    def test_empty_255_and_offline_post_keep_three_read_cap(self):
        state = {'reads': 0, 'offline_next': False, 'clock': 100.0}
        def command(args, **kwargs):
            if args == ['adb', 'get-serialno']:
                return self.result(args, stdout=b'emulator-5554\n')
            if args[-1] == probe.AdbInspection724.IDENTITY_COMMAND:
                if state['offline_next']:
                    state['offline_next'] = False
                    return self.result(args, 1, stderr=b'error: device offline\n')
                return self.result(args, stdout=BOOT)
            self.assertEqual(args[-2:], ['logcat', '-d'])
            state['reads'] += 1
            state['offline_next'] = True
            return self.result(args, 255, stdout=b'partial-' * state['reads'])
        def advance(seconds):
            state['clock'] += seconds
        with patch.object(subprocess, 'run', side_effect=command), \
             patch.object(time, 'monotonic', side_effect=lambda: state['clock']), \
             patch.object(time, 'sleep', side_effect=advance):
            guard = probe.MeasuredGuard(self.proof / 'adb-inspection.jsonl')
            with self.assertRaisesRegex(RuntimeError, 'bounded inspection attempts'):
                with guard.within_deadline(180):
                    guard.run('logcat', '-d')
        self.assertEqual(state['reads'], 3)
        journal = [json.loads(line) for line in (self.proof / 'adb-inspection.jsonl').read_text().splitlines()]
        self.assertEqual(len([e for e in journal if e.get('exitCode') == 255 and e.get('stderrBytes') == 0]), 3)
        qualified = [e for e in journal if e['event'] == 'identity-qualified']
        self.assertEqual(len(qualified), 2)
        self.assertTrue(all(e['qualifiedSpanSeconds'] >= 1 for e in qualified))
        children = [json.loads(line) for line in (self.proof / 'child-boundaries.jsonl').read_text().splitlines()]
        self.assertEqual([e['stdoutBytes'] for e in children if e['kind'] == 'actual-read'], [8, 16, 24])
        self.assertEqual(probe.MeasuredGuard.MAX_ATTEMPTS, 3)
        self.assertEqual(probe.MeasuredGuard.RECOVERY_SECONDS, 60)

    def test_ui_exit137_stays_failed_without_blocking_independent_reads(self):
        def command(args, **kwargs):
            if args == ['adb', 'get-serialno']:
                return self.result(args, stdout=b'emulator-5554\n')
            if args[-1] == probe.AdbInspection724.IDENTITY_COMMAND:
                return self.result(args, stdout=BOOT)
            if 'uiautomator' in args:
                return self.result(args, 137, stdout=b'killed')
            if args[-1] == probe.GUEST_XML:
                return self.result(args, stdout=probe.PUBLIC_XML)
            if args[-1] == '/proc/meminfo':
                return self.result(args, stdout=b'MemTotal: 3000000 kB\nMemAvailable: 2000000 kB\n')
            return self.result(args, stdout=b'public-data')
        with patch.object(subprocess, 'run', side_effect=command), \
             patch.object(probe, 'server_identity', return_value={}), \
             patch.object(probe, 'host_snapshot', return_value={'test': True}):
            runner = probe.Probe.__new__(probe.Probe)
            runner.report, runner.state = probe.base_report(), {}
            runner.deadline = time.monotonic() + 30
            runner.guard = probe.MeasuredGuard(self.proof / 'adb-inspection.jsonl')
            self.assertTrue(runner.round('test'))
        rows = runner.report['observations']
        self.assertTrue(runner.report['uiInspectionFailed'])
        self.assertFalse(next(r for r in rows if r['case'] == 'ui-dump')['success'])
        self.assertTrue(next(r for r in rows if r['case'] == 'guest-memory')['success'])
        self.assertFalse(any(r['case'] == 'ui-xml' for r in rows))
        self.assertTrue(runner.report['phases'][0]['pairedReadsCompleted'])
        self.assertFalse(runner.report['acceptedRelease'])
        children = [json.loads(line) for line in (self.proof / 'child-boundaries.jsonl').read_text().splitlines()]
        self.assertEqual(len([e for e in children if e['exitCode'] == 137]), 1)

    def test_fallback_preserves_before_kill_collection(self):
        report = probe.base_report()
        report.update(collectionCompleted=True, collectionBeforeActionEmulatorKill=True,
                      collectionStage='action-script', collectionFinished={'utc': 'preserved'},
                      hostCapture={'sentinel': True})
        probe.write_json(probe.REPORT, report)
        with patch.object(sys, 'argv', ['transport734.py', 'fallback']), \
             patch.object(probe, 'collect', side_effect=AssertionError('must not recollect')):
            probe.main()
        final = json.loads(probe.REPORT.read_text())
        self.assertTrue(final['collectionBeforeActionEmulatorKill'])
        self.assertEqual(final['collectionFinished'], {'utc': 'preserved'})
        self.assertEqual(final['hostCapture'], {'sentinel': True})

    def test_fallback_refreshes_prelaunch_snapshot_after_action_failure(self):
        report = probe.base_report()
        report.update(collectionCompleted=True, collectionBeforeActionEmulatorKill=True,
                      collectionStage='prelaunch')
        probe.write_json(probe.REPORT, report)
        with patch.object(sys, 'argv', ['transport734.py', 'fallback']), \
             patch.object(probe, 'collect') as collect:
            probe.main()
        collect.assert_called_once()
        self.assertEqual(collect.call_args.kwargs, {'before_kill': False, 'stage': 'after-action'})

    def test_unowned_private_directory_is_neither_collected_nor_removed(self):
        (self.private / 'ownership.json').unlink()
        canary = self.private / 'unrelated.txt'
        canary.write_text('must remain')
        with patch.object(sys, 'argv', ['transport734.py', 'fallback']), \
             patch.object(probe, 'host_snapshot', side_effect=AssertionError('no collection allowed')):
            probe.main()
        self.assertEqual(canary.read_text(), 'must remain')
        final = json.loads(probe.REPORT.read_text())
        self.assertFalse(final['privateCaptureOwnedByCurrentRun'])
        self.assertFalse(final['privateDirectoryRemoved'])

    def test_psi_fields_are_retained_and_unknown_fields_are_not_hidden(self):
        counters = self.private / 'pressure'
        counters.write_text('some avg10=0.00 avg60=0.12 avg300=0.34 total=1234\n'
                            'full avg10=0.00 avg60=0.01 avg300=0.02 total=456\n')
        result = probe.numeric_file(counters)
        self.assertTrue(result['fullyParsed'])
        self.assertEqual(len(result['values']), 2)
        counters.write_text('unknown future_field=123\n')
        result = probe.numeric_file(counters)
        self.assertFalse(result['fullyParsed'])
        self.assertEqual(result['omittedLines'], 1)

    def setup_fixture_state(self):
        log = self.private / 'server.log'
        log.write_text('12-08 12:02:35.600 2560 2837 I adb: read failed\n')
        probe.write_json(self.private / 'state.json', {'server': {}, 'logPath': str(log)})

    def test_nonzero_root_remains_failed_after_healthy_passive_evidence(self):
        self.setup_fixture_state()
        report = probe.base_report()
        report['prelaunchCompleted'] = True
        probe.write_json(probe.REPORT, report)
        commands = []
        secret = b'private-canary-never-export'
        def command(args, **kwargs):
            commands.append(args)
            if args[-1] == 'root':
                return self.result(args, 1, b'restarting adbd as root\n', b'adb: unable to connect for root: closed\n' + secret)
            self.assertTrue((self.proof / 'setup-failure-before-passive-adb-server-events.jsonl').is_file())
            if args[-1] == 'wait-for-device':
                return self.result(args)
            self.assertEqual(args[-1], probe.AdbInspection724.IDENTITY_COMMAND)
            return self.result(args, stdout=BOOT)
        with patch.object(subprocess, 'run', side_effect=command), \
             patch.object(probe, 'server_identity', return_value={}), \
             patch.object(probe, 'host_snapshot', return_value={'filesystemOnly': True}), \
             patch.object(probe, 'require_context'), patch.object(probe, 'collect') as collect, \
             patch.object(probe, 'MeasuredGuard') as guard, patch.object(probe.Probe, 'run') as paired, \
             patch.object(sys, 'argv', ['transport734.py', 'run']):
            with self.assertRaises(SystemExit) as stopped:
                probe.main()
        self.assertEqual(stopped.exception.code, 1)
        guard.assert_not_called()
        paired.assert_not_called()
        self.assertEqual([args[-1] for args in commands], ['root', 'wait-for-device', probe.AdbInspection724.IDENTITY_COMMAND])
        final = json.loads(probe.REPORT.read_text())
        self.assertEqual(final['primarySetupFailure']['operation'], 'guest-root')
        self.assertEqual(final['primarySetupFailure']['exitCode'], 1)
        self.assertEqual(final['outcome'], 'diagnostic-incomplete')
        self.assertEqual(final['plannedScriptExitCode'], 1)
        self.assertFalse(final['hostAndIdentitySetupCompleted'])
        self.assertFalse(final['postFailureEvidence']['setupRecovered'])
        self.assertTrue(final['postFailureEvidence']['identityReadSucceeded'])
        self.assertEqual(final['postFailureEvidence']['guestIdentityObserved']['uid'], 0)
        self.assertFalse(final['postFailureEvidence']['guestIdentityObserved']['priorBootBaselineAvailable'])
        self.assertNotIn(secret.decode(), probe.REPORT.read_text())
        self.assertEqual(collect.call_args.kwargs, {'before_kill': True, 'stage': 'action-script'})

    def test_failed_primary_wait_cannot_get_another_readiness_allowance(self):
        self.setup_fixture_state()
        current, commands = [100.0], []
        def command(args, **kwargs):
            commands.append(args)
            if args[-1] == 'root':
                return self.result(args)
            self.assertEqual(args[-1], 'wait-for-device')
            current[0] += kwargs['timeout']
            raise subprocess.TimeoutExpired(args, kwargs['timeout'], output=b'partial')
        report = probe.base_report()
        with patch.object(subprocess, 'run', side_effect=command), \
             patch.object(time, 'monotonic', side_effect=lambda: current[0]), \
             patch.object(probe, 'server_identity', return_value={}), \
             patch.object(probe, 'host_snapshot', return_value={}):
            with self.assertRaisesRegex(probe.DiagnosticError, 'setup-wait-for-device-timeout'):
                probe.Probe(report)
        self.assertEqual([args[-1] for args in commands], ['root', 'wait-for-device'])
        self.assertEqual(report['primarySetupFailure']['operation'], 'wait-for-device')
        self.assertTrue(report['primarySetupFailure']['timedOut'])
        passive = report['setupOperations'][-1]
        self.assertEqual(passive['operation'], 'post-failure-wait-for-device')
        self.assertFalse(passive['dispatched'])
        self.assertEqual(passive['outcome'], 'readiness-or-probe-deadline-exhausted')

    def test_server_replacement_blocks_passive_dispatch_or_identity(self):
        for fail_at in (4, 5):
            with self.subTest(server_check=fail_at):
                self.setup_fixture_state()
                checks, commands = [0], []
                def identity(state):
                    checks[0] += 1
                    if checks[0] >= fail_at:
                        raise probe.DiagnosticError('adb-server-process-changed')
                    return {}
                def command(args, **kwargs):
                    commands.append(args)
                    self.assertIn(args[-1], ('root', 'wait-for-device'))
                    return self.result(args, 1 if args[-1] == 'root' else 0)
                report = probe.base_report()
                with patch.object(subprocess, 'run', side_effect=command), \
                     patch.object(probe, 'server_identity', side_effect=identity), \
                     patch.object(probe, 'host_snapshot', return_value={}):
                    with self.assertRaisesRegex(probe.DiagnosticError, 'setup-guest-root-nonzero'):
                        probe.Probe(report)
                self.assertEqual(len(commands), 1 if fail_at == 4 else 2)
                self.assertEqual(report['primarySetupFailure']['exitCode'], 1)
                self.assertFalse(report['postFailureEvidence']['waitSucceeded'])
                self.assertFalse(any(row['operation'] == 'post-failure-identity' for row in report['setupOperations']))

    def test_setup_deadline_includes_predispatch_io_and_rejects_late_completion(self):
        for slow_write in (True, False):
            with self.subTest(slow_write=slow_write):
                current = [100.0]
                runner = probe.Probe.__new__(probe.Probe)
                runner.report, runner.state, runner.deadline = probe.base_report(), {}, 580.0
                original_write = probe.write_json
                def write(path, value):
                    if slow_write:
                        current[0] += 2
                    original_write(path, value)
                def command(args, **kwargs):
                    current[0] += 4
                    return self.result(args)
                with patch.object(time, 'monotonic', side_effect=lambda: current[0]), \
                     patch.object(probe, 'write_json', side_effect=write), \
                     patch.object(probe, 'server_identity', return_value={}), \
                     patch.object(subprocess, 'run', side_effect=command) as run:
                    row, _ = runner.setup_call('wait-for-device', timeout=3, deadline=103.0)
                self.assertFalse(row['success'])
                if slow_write:
                    run.assert_not_called()
                    self.assertFalse(row['dispatched'])
                    self.assertEqual(row['outcome'], 'readiness-or-probe-deadline-exhausted')
                else:
                    self.assertEqual(row['exitCode'], 0)
                    self.assertFalse(row['completionWithinDeadline'])
                    self.assertEqual(row['outcome'], 'completion-after-deadline')

    def test_setup_output_and_crash_token_keep_only_fixed_ambiguous_facts(self):
        secret = b'unknown-private-canary-DO-NOT-EXPORT'
        facts = probe.setup_output_facts(b'adb: unable to connect for root: ' + secret + b'\n' + secret)
        self.assertIn('root-client-connect-error-prefix', facts['fixedTextFacts'])
        self.assertEqual(facts['unclassifiedLines'], 1)
        self.assertFalse(facts['factsEstablishSetupSuccess'])
        self.assertNotIn(secret.decode(), json.dumps(facts))
        event, _ = probe.project_line(b'INFO | Storing crash reports in a temporary database')
        self.assertEqual(event['classes'], ['emulator-crash-token-mentioned'])


if __name__ == '__main__':
    unittest.main()
