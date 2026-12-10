"""Host-only observer regressions; no ADB, guest, CI, or release acceptance."""
from __future__ import annotations

from contextlib import nullcontext
import hashlib
import importlib.util
import io
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from unittest import mock


MODULE_PATH = Path(__file__).with_name('production_host_capture734.py')
SPEC = importlib.util.spec_from_file_location('production_host_capture734_tested', MODULE_PATH)
capture = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(capture)

ORIGINAL_COMMANDS = [
    ['python3', '.github/school723/install-test-ca724.py'],
    ['python3', '.github/school725/first-download725.py', 'run'],
]
FIXED_CLOCK = {'utc': '2026-12-08T00:00:00.000000+00:00',
               'monotonicNs': 0, 'wallTimeNs': 0}


def file_hash(path):
    with path.open('rb') as stream:
        return hashlib.file_digest(stream, 'sha256').hexdigest()


def event_line(number):
    return (f'12-08 10:00:00.000 123 456 E transport host-{number} '
            'write failed errno=32\n').encode()


def json_rows(paths):
    return [json.loads(line) for path in paths for line in path.read_text().splitlines()]


class ProductionHostCaptureContextTests(unittest.TestCase):
    REPOSITORY = 'abdualrhmansaeed12345-wq/Schooll-management'

    def environment(self):
        ref = 'refs/heads/build/725-android-734-reviewed'
        return {'GITHUB_RUN_ID': '123', 'GITHUB_RUN_ATTEMPT': '2',
                'GITHUB_SHA': 'a' * 40, 'GITHUB_REPOSITORY': self.REPOSITORY,
                'GITHUB_ACTIONS': 'true', 'RUNNER_ENVIRONMENT': 'github-hosted',
                'RUNNER_OS': 'Linux', 'GITHUB_EVENT_NAME': 'push', 'GITHUB_REF': ref,
                'GITHUB_WORKFLOW_REF': self.REPOSITORY +
                    '/.github/workflows/school725-android.yml@' + ref}

    def test_exact_new_repository_hosted_workflow_and_attempt_are_accepted(self):
        config = json.loads((capture.ROOT / '.github/school725/inputs.json').read_text())
        self.assertEqual(capture.REPOSITORY, self.REPOSITORY)
        self.assertEqual(config['repository'], self.REPOSITORY)
        for event in ('push', 'workflow_dispatch'):
            with self.subTest(event=event), mock.patch.dict(capture.os.environ,
                    {**self.environment(), 'GITHUB_EVENT_NAME': event}, clear=True):
                self.assertEqual(capture.context_binding(), {
                    'scope': 'production-host-capture734', 'run': '123', 'attempt': '2',
                    'commit': 'a' * 40, 'repository': self.REPOSITORY})
                self.assertIsNone(capture.require_context())

    def test_old_or_foreign_repository_cannot_own_capture(self):
        for repository in ('abdualr/Schoolmanagement', 'foreign/Schooll-management', ''):
            with self.subTest(repository=repository), mock.patch.dict(capture.os.environ,
                    {**self.environment(), 'GITHUB_REPOSITORY': repository}, clear=True):
                self.assertIsNone(capture.context_binding())
                with self.assertRaisesRegex(capture.DiagnosticError, 'unexpected-production-capture-context'):
                    capture.require_context()

    def test_workflow_and_build_branch_must_match_exactly(self):
        cases = [
            {'GITHUB_WORKFLOW_REF': 'abdualr/Schoolmanagement/.github/workflows/school725-android.yml@' + self.environment()['GITHUB_REF']},
            {'GITHUB_WORKFLOW_REF': self.REPOSITORY + '/.github/workflows/other.yml@' + self.environment()['GITHUB_REF']},
            {'GITHUB_WORKFLOW_REF': self.REPOSITORY + '/.github/workflows/school725-android.yml@refs/heads/main'},
        ]
        for ref in ('refs/heads/main', 'refs/tags/build/725-android-734-reviewed',
                    'refs/heads/build/725-android', 'refs/heads/build/other-734-reviewed'):
            cases.append({'GITHUB_REF': ref, 'GITHUB_WORKFLOW_REF': self.REPOSITORY +
                          '/.github/workflows/school725-android.yml@' + ref})
        for changes in cases:
            with self.subTest(changes=changes), mock.patch.dict(capture.os.environ,
                    {**self.environment(), **changes}, clear=True):
                with self.assertRaisesRegex(capture.DiagnosticError, 'unexpected-production-capture-context'):
                    capture.require_context()

    def test_non_hosted_or_unapproved_execution_context_is_rejected(self):
        for key, value in (('RUNNER_ENVIRONMENT', 'self-hosted'), ('RUNNER_OS', 'Windows'),
                           ('GITHUB_ACTIONS', 'false'), ('GITHUB_EVENT_NAME', 'pull_request')):
            with self.subTest(key=key, value=value), mock.patch.dict(capture.os.environ,
                    {**self.environment(), key: value}, clear=True):
                with self.assertRaisesRegex(capture.DiagnosticError, 'unexpected-production-capture-context'):
                    capture.require_context()

    def test_invalid_run_attempt_or_commit_cannot_own_capture(self):
        for key, value in (('GITHUB_RUN_ID', '0'), ('GITHUB_RUN_ID', '1/2'),
                           ('GITHUB_RUN_ATTEMPT', '0'), ('GITHUB_RUN_ATTEMPT', ''),
                           ('GITHUB_SHA', 'a' * 39), ('GITHUB_SHA', 'g' * 40)):
            with self.subTest(key=key, value=value), mock.patch.dict(capture.os.environ,
                    {**self.environment(), key: value}, clear=True):
                self.assertIsNone(capture.context_binding())
                with self.assertRaisesRegex(capture.DiagnosticError, 'unexpected-production-capture-context'):
                    capture.require_context()

    def test_new_repository_still_rejects_external_adb_environment_overrides(self):
        for key in ('ADB_TRACE', 'ADB_VENDOR_KEYS', 'ADB_SERVER_SOCKET',
                    'ANDROID_ADB_SERVER_PORT', 'ANDROID_ADB_SERVER_ADDRESS'):
            with self.subTest(key=key), mock.patch.dict(capture.os.environ,
                    {**self.environment(), key: 'unreviewed'}, clear=True):
                with self.assertRaisesRegex(capture.DiagnosticError, 'unexpected-adb-environment-override'):
                    capture.require_context()


class ProductionHostCaptureTests(unittest.TestCase):
    def setUp(self):
        temporary = tempfile.TemporaryDirectory(prefix='production-host-capture734-test-')
        self.addCleanup(temporary.cleanup)
        self.directory = Path(temporary.name)
        self.private = self.directory / 'observer-private'
        self.proof = self.directory / 'proof'
        self.native_log = self.directory / 'adb.123.log'
        self.private.mkdir(mode=0o700)
        self.proof.mkdir(mode=0o700)
        self.report_path = self.proof / 'PRODUCTION_HOST_CAPTURE734.json'
        binding = {'scope': 'production-host-capture734', 'run': '123', 'attempt': '1',
                   'commit': 'a' * 40, 'repository': capture.REPOSITORY}
        (self.private / 'ownership.json').write_text(json.dumps(binding))
        self.patch('PRIVATE', self.private)
        self.patch('PROOF', self.proof)
        self.patch('REPORT', self.report_path)
        self.patch('context_binding', return_value=binding)
        self.patch('clock', side_effect=lambda: dict(FIXED_CLOCK))
        self.patch('host_snapshot', return_value={'memoryKiB': {'MemAvailable': 123}})
        self.patch('host', side_effect=AssertionError('No host commands are allowed in these tests'))
        self.patch('proc_entry', side_effect=AssertionError('No live process inspection is allowed'))
        self.child_run = self.patch_target(capture.subprocess, 'run')
        self.patch_target(capture.subprocess, 'Popen',
                          side_effect=AssertionError('No background processes are allowed'))
        self.patch_target(capture.os, 'kill',
                          side_effect=AssertionError('No live process signals are allowed'))
        self.patch_target(capture.time, 'monotonic', return_value=0.0)
        self.patch_target(capture.time, 'sleep',
                          side_effect=AssertionError('Tests must not sleep in real time'))

    def patch_target(self, target, name, *args, **kwargs):
        patcher = mock.patch.object(target, name, *args, **kwargs)
        value = patcher.start()
        self.addCleanup(patcher.stop)
        return value

    def patch(self, name, *args, **kwargs):
        return self.patch_target(capture, name, *args, **kwargs)

    def children_return(self, *codes):
        self.child_run.reset_mock()
        self.child_run.side_effect = [subprocess.CompletedProcess([], code) for code in codes]

    def test_prelaunch_accepts_only_reviewed_release_pairs_before_host_work(self):
        # Stop at the unchanged next guard. This proves version admission only,
        # not a real hosted context, ADB launch, or application acceptance.
        for code, display in ((734, '13.10.542'), (735, '13.10.543'), (737, '13.10.545')):
            with self.subTest(code=code, display=display), \
                    mock.patch.object(capture, 'PRIVATE', self.directory / f'prelaunch-{code}'), \
                    mock.patch.object(capture, 'require_context') as context, \
                    mock.patch.object(capture, 'read_inputs', return_value=(
                        {'versionCode': code, 'versionName': display}, 'b' * 40)) as inputs, \
                    mock.patch.object(capture, 'file_info', return_value={'sha256': 'unreviewed'}) as info:
                report = capture.base_report()
                with self.assertRaisesRegex(capture.DiagnosticError, '^reviewed-guard-hash-changed$'):
                    capture.prelaunch(report)
                context.assert_called_once_with()
                inputs.assert_called_once_with()
                info.assert_called_once_with(capture.ROOT / '.github/school723/adb_inspection724.py')
                self.assertFalse(report['prelaunchCompleted'])
                self.assertFalse(report['acceptedRelease'])
        self.child_run.assert_not_called()

    def test_prelaunch_rejects_unreviewed_or_mismatched_release_pairs(self):
        cases = ((736, '13.10.544'), (738, '13.10.546'), (737, '13.10.543'),
                 (735, '13.10.545'), ('737', '13.10.545'))
        for index, (code, display) in enumerate(cases):
            with self.subTest(code=code, display=display), \
                    mock.patch.object(capture, 'PRIVATE', self.directory / f'rejected-{index}'), \
                    mock.patch.object(capture, 'require_context'), \
                    mock.patch.object(capture, 'read_inputs', return_value=(
                        {'versionCode': code, 'versionName': display}, 'b' * 40)) as inputs, \
                    mock.patch.object(capture, 'file_info') as info:
                with self.assertRaisesRegex(capture.DiagnosticError, '^unexpected-production-release$'):
                    capture.prelaunch(capture.base_report())
                inputs.assert_called_once_with()
                info.assert_not_called()
        self.child_run.assert_not_called()

    def test_prelaunch_never_bypasses_pinned_input_verification(self):
        with mock.patch.object(capture, 'PRIVATE', self.directory / 'invalid-source'), \
                mock.patch.object(capture, 'require_context'), \
                mock.patch.object(capture, 'read_inputs',
                    side_effect=ValueError('committed application differs from reviewed tree')) as inputs, \
                mock.patch.object(capture, 'file_info') as info:
            with self.assertRaisesRegex(ValueError, 'committed application differs from reviewed tree'):
                capture.prelaunch(capture.base_report())
            inputs.assert_called_once_with()
            info.assert_not_called()
        self.child_run.assert_not_called()

    def test_original_commands_use_exact_argv_with_inherited_process_settings(self):
        self.children_return(0, 0)
        report = capture.base_report()
        with mock.patch.object(capture, 'collect') as collector:
            self.assertEqual(capture.run_original_commands(report), 0)
        self.assertEqual(self.child_run.call_args_list,
                         [mock.call(command) for command in ORIGINAL_COMMANDS])
        # Equality includes empty kwargs: no timeout, env, cwd, output capture,
        # redirection, or other process setting was added by the observer.
        self.assertTrue(all(not call.kwargs for call in self.child_run.call_args_list))
        self.assertEqual([row['child'] for row in report['children']], ['ca-setup', 'acceptance'])
        self.assertTrue(all(row['outputRedirectedByObserver'] is False for row in report['children']))
        collector.assert_called_once_with(report, stage='action-script')
        self.assertFalse(report['acceptedRelease'])

    def test_ca_failure_skips_acceptance(self):
        self.children_return(41)
        report = capture.base_report()
        with mock.patch.object(capture, 'collect', side_effect=OSError('collector unavailable')):
            self.assertEqual(capture.run_original_commands(report), 41)
        self.child_run.assert_called_once_with(ORIGINAL_COMMANDS[0])
        self.assertEqual([row['child'] for row in report['children']], ['ca-setup'])
        self.assertEqual(report['children'][0]['rawReturnCode'], 41)
        self.assertEqual(report['wrapperExitCode'], 41)
        self.assertFalse(report['collectionCompleted'])

    def test_child_status_survives_collection_failure(self):
        for raw_code, shell_code in ((0, 0), (73, 73), (-9, 137)):
            with self.subTest(raw_code=raw_code):
                self.children_return(0, raw_code)
                report = capture.base_report()
                with mock.patch.object(capture, 'collect', side_effect=ValueError('private failure text')):
                    self.assertEqual(capture.run_original_commands(report), shell_code)
                self.assertEqual(self.child_run.call_args_list,
                                 [mock.call(command) for command in ORIGINAL_COMMANDS])
                self.assertEqual(report['children'][-1]['rawReturnCode'], raw_code)
                self.assertEqual(report['children'][-1]['shellVisibleExitCode'], shell_code)
                self.assertEqual(report['wrapperExitCode'], shell_code)
                self.assertEqual(report['collectionFailureType'], 'ValueError')
                self.assertNotIn('private failure text', self.report_path.read_text())

    def test_run_bootstrap_failures_still_execute_original_commands(self):
        cases = (('malformed', '{broken', 'JSONDecodeError'),
                 ('non-dict', '[1, 2]', 'DiagnosticError'),
                 ('unwritable', None, 'PermissionError'))
        for case, contents, error_type in cases:
            with self.subTest(case=case):
                self.report_path.unlink(missing_ok=True)
                if contents is not None:
                    self.report_path.write_text(contents)
                self.children_return(0, 0)
                mkdir_failure = (mock.patch.object(Path, 'mkdir', side_effect=PermissionError('proof denied'))
                                 if case == 'unwritable' else nullcontext())
                with mock.patch.object(sys, 'argv', [str(MODULE_PATH), 'run']), mkdir_failure:
                    with mock.patch.object(capture, 'collect', side_effect=OSError('capture unavailable')) as collector:
                        with self.assertRaises(SystemExit) as raised:
                            capture.main()
                self.assertEqual(raised.exception.code, 0)
                self.assertEqual(self.child_run.call_args_list,
                                 [mock.call(command) for command in ORIGINAL_COMMANDS])
                report = collector.call_args.args[0]
                self.assertEqual(report['runCaptureBootstrapFailureType'], error_type)
                self.assertEqual(report['wrapperExitCode'], 0)
                self.assertEqual([row['child'] for row in report['children']], ['ca-setup', 'acceptance'])
                if case == 'unwritable':
                    self.assertTrue(all(row['startReceiptWriteFailed'] and row['finishReceiptWriteFailed']
                                        for row in report['children']))

    def test_tail_retains_late_events_beyond_32_mib_without_touching_source(self):
        events = capture.Ring(self.proof, 'events', segment_bytes=1024, slots=2)
        private_window = capture.Ring(self.private, 'adb-server', suffix='raw')
        tail = capture.Tail('adb-server', self.native_log, events, private_window)
        tail.poll()
        self.assertTrue(tail.metadata()['currentlyMissing'])
        expected_hash = hashlib.sha256()
        for number in range(1, 35):
            event = event_line(number)
            block = b'x' * (capture.CHUNK_BYTES - len(event) - 1) + b'\n' + event
            with self.native_log.open('ab') as stream:
                stream.write(block)
            expected_hash.update(block)
            before = self.native_log.stat()
            tail.poll()
            after = self.native_log.stat()
            self.assertEqual((after.st_ino, after.st_size, after.st_mtime_ns),
                             (before.st_ino, before.st_size, before.st_mtime_ns))
        metadata = tail.metadata()
        self.assertGreater(metadata['readBytes'], 32 * 1024 * 1024)
        self.assertEqual(metadata['skippedBacklogBytes'], 0)
        self.assertEqual(metadata['projected'], 34)
        self.assertFalse(metadata['currentlyMissing'])
        self.assertEqual(file_hash(self.native_log), expected_hash.hexdigest())
        self.assertFalse(metadata['hashIsWholeSourceClaimed'])
        rows = json_rows(self.proof.glob('events-*.jsonl'))
        retained_ids = {row['hostTransportNumber'] for row in rows}
        self.assertIn(34, retained_ids)
        self.assertNotIn(1, retained_ids)
        self.assertGreater(events.metadata()['rotations'], 0)
        self.assertGreater(private_window.metadata()['overwrittenBytes'], 0)
        self.assertGreater(private_window.metadata()['totalWrittenBytes'], 32 * 1024 * 1024)
        self.assertLessEqual(sum(path.stat().st_size for path in self.proof.glob('events-*.jsonl')), 2048)
        raw_paths = list(self.private.glob('adb-server-*.raw'))
        self.assertLessEqual(len(raw_paths), capture.RING_SLOTS)
        self.assertTrue(all(path.stat().st_size <= capture.RING_BYTES for path in raw_paths))
        self.assertLessEqual(sum(path.stat().st_size for path in raw_paths),
                             capture.RING_SLOTS * capture.RING_BYTES)

    def test_sampler_runs_past_37_minutes_and_drains_on_stop(self):
        self.native_log.write_bytes(event_line(1))
        (self.private / 'state.json').write_text(json.dumps({'logPath': str(self.native_log)}))
        now = [0.0]

        def advance(seconds):
            self.assertEqual(seconds, capture.POLL_SECONDS)
            now[0] += 600
            if now[0] == 2400:
                with self.native_log.open('ab') as stream:
                    stream.write(event_line(37))
            if now[0] == 3000:
                with self.native_log.open('ab') as stream:
                    stream.write(event_line(99))
                (self.private / 'stop').touch()

        with mock.patch.object(capture.time, 'monotonic', side_effect=lambda: now[0]), \
                mock.patch.object(capture.time, 'sleep', side_effect=advance), \
                mock.patch.object(capture, 'capture_sources', return_value={'adb-server': self.native_log}), \
                mock.patch.object(capture, 'host_snapshot', side_effect=lambda: {'observedSeconds': now[0]}):
            capture.sample_host()
        samples = json_rows(self.proof.glob('host-samples-*.jsonl'))
        self.assertGreater(max(row['observedSeconds'] for row in samples), 37 * 60)
        state = json.loads((self.private / 'sampler-state.json').read_text())
        self.assertGreater(state['elapsedSeconds'], 37 * 60)
        self.assertLess(state['elapsedSeconds'], state['maximumSeconds'])
        finished = json.loads((self.private / 'sampler-finished.json').read_text())
        self.assertFalse(finished['maximumDurationReached'])
        retained_ids = {row['hostTransportNumber']
                        for row in json_rows(self.proof.glob('continuous-events-*.jsonl'))}
        self.assertTrue({1, 37, 99}.issubset(retained_ids))
        self.assertEqual(state['sources'][0]['projected'], 3)

    def test_final_tail_keeps_events_after_last_poll_and_omits_partial_line(self):
        self.native_log.write_bytes(event_line(1))
        periodic = capture.Ring(self.proof, 'periodic')
        capture.Tail('adb-server', self.native_log, periodic).poll()
        with self.native_log.open('ab') as stream:
            stream.write(event_line(2) + event_line(3).rstrip(b'\n'))
        before_hash = file_hash(self.native_log)
        before = self.native_log.stat()
        result = capture.final_tail('adb-server', self.native_log, deadline=10)
        rows = json_rows([self.proof / 'adb-server-final-events.jsonl'])
        self.assertEqual([row['hostTransportNumber'] for row in rows], [2, 1])
        self.assertEqual([row['lineInCapturedSegment'] for row in rows], [2, 1])
        self.assertEqual([row['hostTransportNumber'] for row in json_rows(self.proof.glob('periodic-*.jsonl'))], [1])
        self.assertEqual(result['trailingPartialLinesOmitted'], 1)
        self.assertEqual(result['counts']['projected'], 2)
        self.assertFalse(result['rawExported'])
        self.assertFalse(result['collectionDeadlineReached'])
        self.assertEqual(file_hash(self.native_log), before_hash)
        after = self.native_log.stat()
        self.assertEqual((after.st_ino, after.st_size, after.st_mtime_ns),
                         (before.st_ino, before.st_size, before.st_mtime_ns))

    def test_dense_final_tail_keeps_terminal_event_with_truthful_cap_and_deadline_counts(self):
        line_count = 20000
        self.native_log.write_bytes(b''.join(f'write failed host-{number}\n'.encode()
                                            for number in range(1, line_count + 1)))
        before_hash = file_hash(self.native_log)
        before = self.native_log.stat()
        for limit in ('output-cap', 'deadline'):
            with self.subTest(limit=limit):
                clock_values = ({'side_effect': [0.0, 20.0]} if limit == 'deadline'
                                else {'return_value': 0.0})
                with mock.patch.object(capture.time, 'monotonic', **clock_values):
                    result = capture.final_tail('adb-server', self.native_log, deadline=20)
                output = self.proof / 'adb-server-final-events.jsonl'
                rows = json_rows([output])
                self.assertEqual(rows[0]['hostTransportNumber'], line_count)
                self.assertEqual([row['lineInCapturedSegment'] for row in rows],
                                 list(range(line_count, line_count - len(rows), -1)))
                self.assertTrue(all(row['sourceOrder'] == 'newest-first' for row in rows))
                self.assertEqual(result['sourceOrder'], 'newest-first')
                self.assertEqual(result['counts']['projected'], len(rows))
                self.assertEqual(result['unprocessedEarlierLines'], line_count - len(rows))
                self.assertGreater(result['unprocessedEarlierLines'], 0)
                self.assertEqual(result['projectionOutputLimitBytes'], 4 * 1024 * 1024)
                self.assertEqual(result['projection']['bytes'], output.stat().st_size)
                self.assertLessEqual(output.stat().st_size, 4 * 1024 * 1024)
                self.assertEqual(result['collectionDeadlineReached'], limit == 'deadline')
                self.assertEqual(result['projectionOutputLimitReached'], limit == 'output-cap')
                if limit == 'deadline':
                    self.assertEqual(len(rows), 1)
                self.assertEqual(file_hash(self.native_log), before_hash)
                after = self.native_log.stat()
                self.assertEqual((after.st_ino, after.st_size, after.st_mtime_ns),
                                 (before.st_ino, before.st_size, before.st_mtime_ns))

    def test_progress_projection_exports_only_fixed_stages_and_finite_numbers(self):
        for stage in ('passed', 'navigation730-warm-settling-offline',
                      'navigation730-cold-settling-offline', 'navigation730-reopened-settling-offline'):
            with self.subTest(stage=stage):
                row = {'stage': stage, 'elapsedSeconds': 2.5, 'completedRows': 3, 'totalRows': 4,
                       'message': 'private-account-token', 'argv': ['secret-command'],
                       'url': 'https://private.invalid/private-key'}
                raw = json.dumps(row).encode()
                value, category = capture.project_record('progress', raw)
                self.assertEqual(category, 'projected')
                self.assertEqual(value, {'stage': stage, 'elapsedSeconds': 2.5, 'completedRows': 3,
                                         'totalRows': 4, 'rawLineSha256': hashlib.sha256(raw).hexdigest()})
        for invalid_stage in ('private-account-token', 'navigation730-cold-private', ['passed'], None):
            with self.subTest(invalid_stage=invalid_stage):
                self.assertEqual(capture.project_record('progress', json.dumps({'stage': invalid_stage}).encode()),
                                 (None, 'unknown'))
        for invalid_number in (True, '3', float('nan'), float('inf'), 2**53):
            with self.subTest(invalid_number=invalid_number):
                raw = json.dumps({'stage': 'passed', 'elapsedSeconds': invalid_number,
                                  'completedRows': invalid_number, 'totalRows': invalid_number}).encode()
                value, category = capture.project_record('progress', raw)
                self.assertEqual(category, 'projected')
                self.assertEqual(value, {'stage': 'passed', 'rawLineSha256': hashlib.sha256(raw).hexdigest()})

    def test_guard_projection_omits_private_text_and_unrecognized_fields(self):
        row = {'operationCategory': 'ui-text', 'event': 'captured', 'phase': 'pre',
               'readOnly': False, 'transportError': True, 'sameBoot': True,
               'mutationReplayed': False, 'argvRecorded': False,
               'elapsedSeconds': 1.25, 'attempt': 2, 'exitCode': -9, 'stdoutBytes': 123,
               'stderrBytes': 0, 'probeCount': 1, 'qualifiedProbeCount': 1,
               'qualifiedSpanSeconds': 0.5, 'attempts': 4,
               'argv': ['shell', 'input', 'text', 'private-account-token'],
               'stdout': 'private-account-token', 'stderr': 'private-account-token',
               'serial': 'private-account-token', 'message': 'private-account-token'}
        raw = json.dumps(row).encode()
        value, category = capture.project_record('guard-journal', raw)
        self.assertEqual(category, 'projected')
        expected_keys = {'operationCategory', 'event', 'phase', 'readOnly', 'transportError', 'sameBoot',
                         'mutationReplayed', 'argvRecorded', 'elapsedSeconds', 'attempt', 'attempts',
                         'exitCode', 'stdoutBytes', 'stderrBytes', 'probeCount', 'qualifiedProbeCount',
                         'qualifiedSpanSeconds'}
        self.assertEqual(value, {**{key: row[key] for key in expected_keys},
                                 'rawLineSha256': hashlib.sha256(raw).hexdigest()})
        self.assertNotIn('private-account-token', json.dumps(value))
        row.update(phase='private-account-token', readOnly=1, attempt=True, elapsedSeconds=float('inf'))
        value, category = capture.project_record('guard-journal', json.dumps(row).encode())
        self.assertEqual(category, 'projected')
        self.assertTrue({'phase', 'readOnly', 'attempt', 'elapsedSeconds'}.isdisjoint(value))
        for invalid in ({'operationCategory': 'private-account-token', 'event': 'captured'},
                        {'operationCategory': 'ui-text', 'event': 'private-account-token'},
                        [], None):
            with self.subTest(invalid=invalid):
                self.assertEqual(capture.project_record('guard-journal', json.dumps(invalid).encode()),
                                 (None, 'unknown'))

    def test_owned_fallback_preserves_completed_capture_and_native_adb_log(self):
        self.native_log.write_bytes(event_line(7) + b'private native ADB log bytes\n')
        (self.private / 'state.json').write_text(json.dumps({'logPath': str(self.native_log)}))
        (self.private / 'adb-server-0.raw').write_bytes(b'private observer copy\n')
        report = capture.base_report()
        report.update(collectionCompleted=True, collectionStage='action-script',
                      collectionBeforeActionEmulatorKill=True,
                      finalTailCapture={'adb-server': {'available': True, 'counts': {'projected': 7}}})
        captured = json.loads(json.dumps(report['finalTailCapture']))
        before_hash = file_hash(self.native_log)
        before = self.native_log.stat()
        self.assertTrue(capture.owns_private())
        with mock.patch.object(capture, 'collect', side_effect=AssertionError('Completed capture must be retained')) as collector:
            capture.fallback(report)
        collector.assert_not_called()
        self.assertFalse(self.private.exists())
        self.assertTrue(report['privateDirectoryRemoved'])
        saved = json.loads(self.report_path.read_text())
        self.assertEqual(saved['finalTailCapture'], captured)
        self.assertEqual(saved['collectionStage'], 'action-script')
        self.assertTrue(saved['collectionCompleted'])
        self.assertTrue(saved['collectionBeforeActionEmulatorKill'])
        self.assertFalse(saved['liveServerLogModifiedByObserver'])
        self.assertTrue(saved['liveServerLogLeftToDisposableRunnerTeardown'])
        self.assertFalse(saved['acceptedRelease'])
        self.assertEqual(file_hash(self.native_log), before_hash)
        after = self.native_log.stat()
        self.assertEqual((after.st_ino, after.st_size, after.st_mtime_ns),
                         (before.st_ino, before.st_size, before.st_mtime_ns))


    def tcp_identity(self):
        return {'pid': 4242, 'startTicks': 123456, 'sessionId': 4240,
                'parentPid': 4240, 'state': 'S', 'comm': 'tcpdump',
                'uids': [capture.os.geteuid()] * 4, 'exe': '/usr/bin/tcpdump',
                'exeSha256': 'b' * 64, 'initialExecutableVerified': True,
                'exeReadPermissionDenied': False}

    def tcp_receipt(self, identity, *, launched=True):
        value = {'format': 1, 'ownership': capture.context_binding(),
                 'launchAttempted': launched, 'capture': identity,
                 'launcher': {'pid': 4240, 'startTicks': 123450, 'sessionId': 4240,
                              'createdByThisPopen': True}}
        capture.write_json(self.private / capture.TCP_STATE_NAME, value)
        return value

    def test_tcp_positive_parser_withholds_payload_and_bounds_both_families(self):
        canary = b'PRIVATE_AUTH_CANARY https://invalid.example/?token=hidden {"body":"private"}'
        for family, label, address in ((4, b'IP', b'127.0.0.1'), (6, b'IP6', b'::1')):
            with self.subTest(family=family):
                raw = (b'1796740000.123456 ' + label + b' ' + address
                       + b'.40001 > ' + address + b'.5555: Flags [R.], seq 4294967295, '
                       b'ack 19, win 0, options [' + canary + b'], length 17\n')
                row, category = capture.tcp_control_parse_packet(raw)
                self.assertEqual(category, 'projected')
                self.assertEqual(row['family'], family)
                self.assertEqual(row['sourcePort'], 40001)
                self.assertEqual(row['destinationPort'], 5555)
                self.assertEqual(row['flags'], ['RST', 'ACK'])
                self.assertEqual(row['sequenceStart'], 0xffffffff)
                self.assertEqual(row['acknowledgement'], 19)
                self.assertEqual(row['packetEpochNs'], 1796740000123456000)
                self.assertEqual(row['rawLineSha256'], hashlib.sha256(raw).hexdigest())
                self.assertEqual(row['processAttribution'], 'endpoint-only')
                exported = json.dumps(row).encode()
                for forbidden in (canary, b'PRIVATE_AUTH', b'https:', b'token=', b'private'):
                    self.assertNotIn(forbidden, exported)
                self.assertGreater(row['decoderSuffixBytesWithheld'], len(canary))
        prefix = b'1796740000.1 IP 127.0.0.1.40001 > 127.0.0.1.5555: Flags '
        for suffix in (b'[P.], length 1', b'[SS], seq 1', b'[]', b'[Ssecret]'):
            self.assertIsNone(capture.tcp_control_parse_packet(prefix + suffix)[0])
        for raw in (
                b'1796740000.1 IP 127.0.0.1.40001 > 127.0.0.1.5556: Flags [S]',
                b'1796740000.1 IP 8.8.8.8.40001 > 127.0.0.1.5555: Flags [S]',
                b'1796740000.1 IP6 127.0.0.1.40001 > ::1.5555: Flags [S]',
                b'1796740000.1 IP 127.0.0.1.99999 > 127.0.0.1.5555: Flags [S]',
                b'x' * (capture.TCP_LINE_BYTES + 1)):
            self.assertIsNone(capture.tcp_control_parse_packet(raw)[0])
        overflow, _ = capture.tcp_control_parse_packet(
            prefix + b'[S], seq 4294967296, ack 4294967296, length 0')
        self.assertNotIn('sequenceStart', overflow)
        self.assertNotIn('acknowledgement', overflow)
        arbitrary_suffix, _ = capture.tcp_control_parse_packet(
            prefix + b'[F.], options [secret seq 20, ack 21], length 9')
        self.assertNotIn('sequenceStart', arbitrary_suffix)
        self.assertNotIn('acknowledgement', arbitrary_suffix)
        # Scope is also in BPF; IPv6 does not silently reuse IPv4 tcp[] offsets.
        self.assertIn('ip6[6] = 6', capture.TCP_CONTROL_FILTER)
        self.assertIn('ip6[40:2] = 5555 or ip6[42:2] = 5555', capture.TCP_CONTROL_FILTER)
        self.assertIn('ip6[53] & 0x07', capture.TCP_CONTROL_FILTER)
        self.assertIn('ip[6:2] & 0x3fff', capture.TCP_CONTROL_FILTER)
        self.assertIn('tcp[13] & 0x07', capture.TCP_CONTROL_FILTER)

    def test_tcp_unknown_statistics_and_partial_lines_remain_truthful_and_private(self):
        observer = capture.TcpControlCapture({})
        observer.runner = 'runner'
        self.assertFalse(observer.metadata()['statisticsAvailable'])
        self.assertIsNone(observer.metadata()['statistics']['packetsDroppedByKernel'])
        observer._consume('stderr', b'tcpdump: listening on lo, link-type EN10MB (Ethernet), snapshot length 160 bytes\n')
        self.assertTrue(observer.metadata()['listeningNoticeObserved'])
        observer._consume('stderr', b'15 packets captured\n22 packets received by filter\n3 packets dropped by kernel\n')
        self.assertEqual(observer.metadata()['statistics']['packetsDroppedByKernel'], 3)
        self.assertFalse(observer.metadata()['kernelDropReportingSupportProven'])
        observer._consume('stderr', b'PRIVATE_PASSWORD_CANARY\n')
        observer._consume('stdout', b'x' * (capture.TCP_LINE_BYTES + 50))
        observer._consume('stdout', b'secret remaining bytes\n')
        observer._consume('stdout', b'1796740000.1 IP 127.0.0.1.40001 > 127.0.0.1.5555: Flags [S]\n')
        self.assertEqual(observer.metadata()['counts']['oversized'], 1)
        self.assertEqual(observer.metadata()['counts']['projected'], 1)
        self.assertEqual(observer.metadata()['counts']['withheld'], 1)
        self.assertNotIn('PRIVATE_PASSWORD', json.dumps(observer.metadata()))
        rows = json_rows(self.proof.glob('tcp-control-events-*.jsonl'))
        self.assertEqual(len(rows), 1)
        self.assertNotIn('secret remaining', json.dumps(rows))

    def test_tcp_unavailable_tool_keeps_original_dispatch_and_signal_status(self):
        import pwd
        observer = capture.TcpControlCapture({})
        with mock.patch.object(capture, 'owns_private', return_value=True), \
                mock.patch.object(capture.os, 'geteuid', return_value=1001), \
                mock.patch.object(capture.os, 'getuid', return_value=1001), \
                mock.patch.object(pwd, 'getpwuid', return_value=mock.Mock(pw_name='runner')), \
                mock.patch.object(capture, 'tcp_control_tool',
                                  side_effect=capture.DiagnosticError('tcp-tool-unavailable')):
            observer.start()
        self.assertFalse(observer.metadata()['available'])
        self.assertEqual(observer.metadata()['startupReason'], 'tcp-tool-unavailable')
        self.assertFalse(observer.receipt['launchAttempted'])
        capture.subprocess.Popen.assert_not_called()
        self.children_return(0, -9)
        report = capture.base_report()
        with mock.patch.object(capture, 'collect') as collector:
            self.assertEqual(capture.run_original_commands(report), 137)
        self.assertEqual(self.child_run.call_args_list,
                         [mock.call(command) for command in ORIGINAL_COMMANDS])
        self.assertTrue(all(not row.kwargs for row in self.child_run.call_args_list))
        collector.assert_called_once_with(report, stage='action-script')

    def test_tcp_startup_requires_listening_and_rejects_late_identity_proof(self):
        import pwd
        identity = self.tcp_identity()
        identity.update(pid=4240, sessionId=4240, uids=[1001] * 4)
        tool = {'path': '/usr/bin/tcpdump', 'sha256': 'b' * 64, 'bytes': 100}
        now = [0.0]
        child = mock.Mock(pid=4240, returncode=None)
        child.poll.return_value = None
        child.stdout.fileno.return_value = 100
        child.stderr.fileno.return_value = 101
        for notice, late, exited in ((False, False, False), (True, True, False),
                                    (True, False, False), (True, False, True)):
            with self.subTest(notice=notice, late=late, exited=exited):
                now[0] = 0.0
                child.poll.return_value = 0 if exited else None
                observer = capture.TcpControlCapture({})
                observer.checkpoint = mock.Mock()

                def fake_poll():
                    observer.info['listeningNoticeObserved'] = notice

                def bind(*args):
                    if late:
                        now[0] = capture.TCP_START_SECONDS + .01
                    return dict(identity)

                original_read = Path.read_text

                def read(path, *args, **kwargs):
                    if path == Path('/proc/self/status'):
                        return 'CapEff:\t0000000000002000\n'
                    return original_read(path, *args, **kwargs)

                with mock.patch.object(capture, 'owns_private', return_value=True), \
                        mock.patch.object(capture.os, 'geteuid', return_value=1001), \
                        mock.patch.object(capture.os, 'getuid', return_value=1001), \
                        mock.patch.object(pwd, 'getpwuid', return_value=mock.Mock(pw_name='runner')), \
                        mock.patch.object(capture, 'tcp_control_tool', return_value=tool), \
                        mock.patch.object(Path, 'read_text', new=read), \
                        mock.patch.object(capture.subprocess, 'Popen', return_value=child), \
                        mock.patch.object(capture.os, 'set_blocking'), \
                        mock.patch.object(capture, 'tcp_control_process', return_value=dict(identity)), \
                        mock.patch.object(capture, 'tcp_control_owned_status',
                                          return_value=('owned-current-executable', identity)), \
                        mock.patch.object(observer, '_find_capture', return_value=dict(identity)), \
                        mock.patch.object(observer, '_bind_executable', side_effect=bind), \
                        mock.patch.object(observer, 'poll', side_effect=fake_poll), \
                        mock.patch.object(capture, 'tcp_control_cleanup', return_value={}), \
                        mock.patch.object(capture.time, 'monotonic', side_effect=lambda: now[0]), \
                        mock.patch.object(capture.time, 'sleep', side_effect=lambda amount: now.__setitem__(0, now[0] + amount)):
                    observer.start()
                self.assertEqual(observer.metadata()['available'], notice and not late and not exited)
                if notice and not late and not exited:
                    self.assertEqual(observer.metadata()['startupReason'], 'capture-bound-and-listening')
                else:
                    self.assertNotEqual(observer.metadata()['startupReason'], 'capture-bound-and-listening')

    def test_tcp_owned_identity_rejects_uid_executable_and_lifetime_changes(self):
        identity = self.tcp_identity()
        current = dict(identity)
        current['exe'] = None
        current['exeReadPermissionDenied'] = True
        with mock.patch.object(capture, 'tcp_control_process', return_value=current):
            self.assertEqual(capture.tcp_control_owned_status(identity)[0],
                             'owned-initial-executable-proof')
        for changed, expected in (
                ({'uids': [0, 0, 0, 0]}, 'identity-mismatch'),
                ({'exe': '/usr/bin/other'}, 'identity-mismatch'),
                ({'sessionId': 9999}, 'identity-mismatch'),
                ({'comm': 'other'}, 'identity-mismatch'),
                ({'startTicks': identity['startTicks'] + 1}, 'original-lifetime-gone')):
            with self.subTest(changed=changed):
                updated = {**identity, **changed}
                # This case remains different even if tests run as root.
                if 'uids' in changed:
                    updated['uids'] = [capture.os.geteuid() + 1] * 4
                with mock.patch.object(capture, 'tcp_control_process', return_value=updated):
                    self.assertEqual(capture.tcp_control_owned_status(identity)[0], expected)
        with mock.patch.object(capture, 'tcp_control_process', side_effect=FileNotFoundError()):
            self.assertEqual(capture.tcp_control_owned_status(identity)[0], 'original-lifetime-gone')

    def test_tcp_pidfd_is_rechecked_before_signal_and_closed_on_mismatch(self):
        identity = self.tcp_identity()
        with mock.patch.object(capture.os, 'pidfd_open', return_value=91, create=True) as opened, \
                mock.patch.object(capture.signal, 'pidfd_send_signal', create=True) as send, \
                mock.patch.object(capture.os, 'close') as closed, \
                mock.patch.object(capture, 'tcp_control_owned_status',
                                  return_value=('identity-mismatch', None)):
            with self.assertRaises(capture.DiagnosticError):
                capture.tcp_control_signal(identity, capture.signal.SIGTERM)
        opened.assert_called_once_with(identity['pid'], 0)
        send.assert_not_called()
        closed.assert_called_once_with(91)
        with mock.patch.object(capture.os, 'pidfd_open', return_value=92, create=True), \
                mock.patch.object(capture.signal, 'pidfd_send_signal', create=True) as send, \
                mock.patch.object(capture.os, 'close') as closed, \
                mock.patch.object(capture, 'tcp_control_owned_status',
                                  return_value=('owned-initial-executable-proof', identity)):
            basis = capture.tcp_control_signal(identity, capture.signal.SIGINT)
        self.assertEqual(basis, 'owned-initial-executable-proof')
        send.assert_called_once_with(92, capture.signal.SIGINT)
        closed.assert_called_once_with(92)

    def test_tcp_cleanup_is_bounded_and_unknown_ownership_preserves_private(self):
        identity = self.tcp_identity()
        self.tcp_receipt(identity)
        now = [0.0]
        with mock.patch.object(capture, 'tcp_control_owned_status',
                               return_value=('owned-initial-executable-proof', identity)), \
                mock.patch.object(capture, 'tcp_control_launcher_gone', return_value=False), \
                mock.patch.object(capture, 'tcp_control_signal',
                                  return_value='owned-initial-executable-proof') as send, \
                mock.patch.object(capture.time, 'monotonic', side_effect=lambda: now[0]), \
                mock.patch.object(capture.time, 'sleep',
                                  side_effect=lambda amount: now.__setitem__(0, now[0] + amount)):
            result = capture.tcp_control_cleanup(1.5)
        self.assertLessEqual(now[0], 1.5)
        self.assertEqual([call.args[1] for call in send.call_args_list],
                         [capture.signal.SIGINT, capture.signal.SIGTERM, capture.signal.SIGKILL])
        self.assertFalse(result['captureTerminationConfirmed'])
        self.assertFalse(result['launcherTerminationConfirmed'])
        self.child_run.assert_not_called()
        capture.subprocess.Popen.assert_not_called()
        with mock.patch.object(capture, 'tcp_control_owned_status',
                               return_value=('identity-mismatch', identity)), \
                mock.patch.object(capture, 'tcp_control_launcher_gone', return_value=False), \
                mock.patch.object(capture, 'tcp_control_signal') as send:
            result = capture.tcp_control_cleanup(1.5)
            self.assertFalse(capture.tcp_control_private_removable())
            report = capture.base_report()
            report.update(collectionCompleted=True, collectionStage='action-script')
            capture.fallback(report)
        send.assert_not_called()
        self.assertFalse(result['captureTerminationConfirmed'])
        self.assertTrue(self.private.exists())
        self.assertFalse(report['privateDirectoryRemoved'])
        # A confirmed capture exit does not imply its launcher was reaped.
        with mock.patch.object(capture, 'tcp_control_owned_status',
                               return_value=('original-lifetime-gone', None)), \
                mock.patch.object(capture, 'tcp_control_launcher_gone', return_value=False):
            self.assertFalse(capture.tcp_control_private_removable())
        with mock.patch.object(capture, 'tcp_control_owned_status',
                               return_value=('original-lifetime-gone', None)), \
                mock.patch.object(capture, 'tcp_control_launcher_gone', return_value=True):
            self.assertTrue(capture.tcp_control_private_removable())

    def test_tcp_cleanup_expired_deadline_and_unbound_capture_never_signal(self):
        identity = self.tcp_identity()
        for bound in (True, False):
            with self.subTest(bound=bound):
                self.tcp_receipt(identity if bound else None)
                with mock.patch.object(capture, 'tcp_control_owned_status',
                                       return_value=('owned-current-executable', identity)), \
                        mock.patch.object(capture, 'tcp_control_launcher_gone', return_value=False), \
                        mock.patch.object(capture, 'tcp_control_signal') as send:
                    result = capture.tcp_control_cleanup(0.0)
                send.assert_not_called()
                self.assertFalse(result['captureTerminationConfirmed'])
                self.assertIn(result['state'], ('cleanup-deadline', 'capture-unbound'))

    def test_tcp_ring_keeps_terminal_control_event_after_rolling_overwrite(self):
        observer = capture.TcpControlCapture({})
        observer.ring = capture.Ring(self.proof, 'tcp-control-events', segment_bytes=1600, slots=2)
        for sequence in range(50):
            observer._consume('stdout',
                (f'1796740000.123 IP 127.0.0.1.40001 > 127.0.0.1.5555: '
                 f'Flags [S], seq {sequence}, win 32, options [PRIVATE_CANARY], length 0\n').encode())
        observer._consume('stdout',
            b'1796740001.456 IP 127.0.0.1.5555 > 127.0.0.1.40001: '
            b'Flags [R.], seq 999, ack 8, win 0, length 0\n')
        rows = json_rows(self.proof.glob('tcp-control-events-*.jsonl'))
        self.assertTrue(any(row.get('sequenceStart') == 999 and 'RST' in row['flags'] for row in rows))
        metadata = observer.metadata()
        self.assertGreater(metadata['retention']['rotations'], 0)
        self.assertGreater(metadata['retention']['overwrittenBytes'], 0)
        self.assertEqual(metadata['counts']['projected'], 51)
        self.assertLess(len(rows), 51)
        self.assertNotIn('PRIVATE_CANARY', json.dumps(rows))
        self.assertEqual(metadata['retention']['slots'], 2)
        self.assertFalse(metadata['rawTextOrPcapExported'])

    def test_tcp_prelaunch_wait_is_fail_soft_and_bounded(self):
        now = [0.0]
        report = {}
        with mock.patch.object(capture.time, 'monotonic', side_effect=lambda: now[0]), \
                mock.patch.object(capture.time, 'sleep',
                                  side_effect=lambda amount: now.__setitem__(0, now[0] + amount)):
            capture.tcp_control_prelaunch_wait(report)
        self.assertLessEqual(now[0], 4.0)
        self.assertTrue(report['tcpControlPreAvdReceipt']['receiptWaitExpired'])
        self.assertFalse(report['tcpControlPreAvdReceipt']['captureAcknowledgedBeforeAvdLaunch'])
        capture.write_json(self.private / 'tcp-control-startup-finished.json',
                           {'available': True, 'startupReason': 'capture-bound-and-listening'})
        ready = {}
        capture.tcp_control_prelaunch_wait(ready)
        self.assertTrue(ready['tcpControlPreAvdReceipt']['captureAcknowledgedBeforeAvdLaunch'])



    def test_tcp_only_exact_lf_is_an_empty_separator_and_never_a_packet(self):
        self.assertEqual(capture.tcp_control_parse_packet(b'\n'),
                         (None, 'empty-separator'))
        for raw in (b'', b'\r\n', b' \n', b'\t\n', b'\n\n', b'PRIVATE_CANARY\n'):
            with self.subTest(raw=raw):
                self.assertEqual(capture.tcp_control_parse_packet(raw),
                                 (None, 'unknown-format'))
        observer = capture.TcpControlCapture({})
        observer._consume('stdout', b'\n')
        self.assertEqual(observer.metadata()['pipeBytesRead']['stdout'], 1)
        self.assertEqual(observer.metadata()['counts']['empty-separator'], 1)
        self.assertEqual(observer.metadata()['counts']['projected'], 0)
        self.assertEqual(observer.metadata()['counts']['unknown-format'], 0)
        self.assertEqual(observer.metadata()['retention']['totalWrittenBytes'], 0)
        observer._consume('stdout', b'\r\n \n\t\nPRIVATE_CANARY\n')
        self.assertEqual(observer.metadata()['counts']['unknown-format'], 4)
        self.assertEqual(observer.metadata()['counts']['empty-separator'], 1)
        self.assertEqual(observer.metadata()['retention']['totalWrittenBytes'], 0)
        packet = (b'1796740000.1 IP 127.0.0.1.40001 > 127.0.0.1.5555: '
                  b'Flags [R.], seq 19, ack 2, length 0\n')
        observer._consume('stdout', packet + b'\n')
        self.assertEqual(observer.metadata()['counts']['projected'], 1)
        self.assertEqual(observer.metadata()['counts']['empty-separator'], 2)
        self.assertEqual(observer.metadata()['counts']['unknown-format'], 4)
        rows = json_rows(self.proof.glob('tcp-control-events-*.jsonl'))
        self.assertEqual(len(rows), 1)
        self.assertEqual(rows[0]['flags'], ['RST', 'ACK'])
        self.assertNotIn('PRIVATE_CANARY', json.dumps(rows) + json.dumps(observer.metadata()))

    def observe_socket_fixture(self, observer, candidates, *, after_fd=None):
        sdk = self.directory / 'sdk'
        sdk.mkdir(exist_ok=True)
        inode = 43210
        header = 'sl local_address rem_address st queues timer retrnsmt uid timeout inode\n'
        tcp = header + ('0: 0100007F:15B3 0100007F:9C41 01 00000000:00000000 '
                        '00:00000000 00000000 1001 0 43210\n')
        by_pid = {row['pid']: row for row in candidates}
        fd_paths = {Path('/proc') / str(pid) / 'fd' for pid in by_pid}
        original_open, original_iterdir = Path.open, Path.iterdir
        original_readlink = capture.os.readlink

        def opened(path, *args, **kwargs):
            if path == Path('/proc/net/tcp'):
                return io.StringIO(tcp)
            if path == Path('/proc/net/tcp6'):
                return io.StringIO(header)
            if path.is_relative_to('/proc'):
                raise AssertionError('Unexpected process file read')
            return original_open(path, *args, **kwargs)

        def listed(path):
            if path in fd_paths:
                return iter([path / '9'])
            if path.is_relative_to('/proc'):
                raise AssertionError('Unexpected process directory read')
            return original_iterdir(path)

        def readlink(path, *args, **kwargs):
            path = Path(path)
            if path.parent in fd_paths and path.name == '9':
                return f'socket:[{inode}]'
            if path.is_relative_to('/proc'):
                raise AssertionError('Unexpected process symlink read')
            return original_readlink(path, *args, **kwargs)

        def process(pid):
            self.assertIn(pid, by_pid)
            return dict(after_fd if after_fd is not None else by_pid[pid])

        with mock.patch.dict(capture.os.environ, {'ANDROID_HOME': str(sdk)}), \
                mock.patch.object(capture, 'processes', return_value=candidates), \
                mock.patch.object(capture, 'proc_entry', side_effect=process), \
                mock.patch.object(Path, 'open', new=opened), \
                mock.patch.object(Path, 'iterdir', new=listed), \
                mock.patch.object(capture.os, 'readlink', side_effect=readlink):
            observer.observe_sockets()

    def test_tcp_socket_binding_accepts_exact_headless_and_original_sdk_paths(self):
        for name in ('qemu-system-x86_64-headless', 'qemu-system-x86_64'):
            with self.subTest(executable=name):
                executable = str(self.directory / 'sdk/emulator/qemu/linux-x86_64' / name)
                process = {'pid': 7001, 'startTicks': 500, 'exe': executable}
                observer = capture.TcpControlCapture({})
                self.observe_socket_fixture(observer, [process])
                self.assertEqual(len(observer.bindings), 1)
                binding = observer.bindings[0]
                self.assertEqual((binding['pid'], binding['startTicks']), (7001, 500))
                self.assertEqual((binding['localPort'], binding['remotePort'], binding['inode']),
                                 (5555, 40001, 43210))
                self.assertEqual(binding['processLabel'], 'pinned-emulator-process')
                self.assertEqual(observer._emulator_pin, process)

    def test_tcp_socket_binding_rejects_wrong_sdk_paths_and_prefix_matches(self):
        sdk = self.directory / 'sdk'
        for executable in (
                '/usr/bin/qemu-system-x86_64-headless',
                str(sdk / 'other/qemu-system-x86_64-headless'),
                str(sdk / 'emulator/qemu/linux-x86_64/qemu-system-x86_64-headless-debug'),
                '/usr/bin/qemu-system-x86_64'):
            with self.subTest(executable=executable):
                observer = capture.TcpControlCapture({})
                self.observe_socket_fixture(observer, [
                    {'pid': 7001, 'startTicks': 500, 'exe': executable}])
                self.assertEqual(observer.bindings, [])
                self.assertFalse(hasattr(observer, '_emulator_pin'))

    def test_tcp_socket_binding_never_switches_the_first_emulator_pin(self):
        directory = self.directory / 'sdk/emulator/qemu/linux-x86_64'
        for first_name, other_name in (
                ('qemu-system-x86_64-headless', 'qemu-system-x86_64'),
                ('qemu-system-x86_64', 'qemu-system-x86_64-headless')):
            with self.subTest(first_executable=first_name):
                original = {'pid': 7001, 'startTicks': 500, 'exe': str(directory / first_name)}
                observer = capture.TcpControlCapture({})
                self.observe_socket_fixture(observer, [original])
                self.assertEqual(len(observer.bindings), 1)
                for replacement in (
                        {**original, 'pid': 7002},
                        {**original, 'startTicks': 501},
                        {**original, 'exe': str(directory / other_name)}):
                    self.observe_socket_fixture(observer, [replacement])
                    self.assertEqual(observer.bindings, [])
                    self.assertEqual(observer._emulator_pin, original)
                self.observe_socket_fixture(observer, [original])
                self.assertEqual(len(observer.bindings), 1)

    def test_tcp_socket_binding_rechecks_process_identity_after_reading_fds(self):
        directory = self.directory / 'sdk/emulator/qemu/linux-x86_64'
        original = {'pid': 7001, 'startTicks': 500,
                    'exe': str(directory / 'qemu-system-x86_64-headless')}
        for changed in ({**original, 'pid': 7002}, {**original, 'startTicks': 501},
                        {**original, 'exe': str(directory / 'qemu-system-x86_64')}):
            with self.subTest(changed=changed):
                observer = capture.TcpControlCapture({})
                self.observe_socket_fixture(observer, [original], after_fd=changed)
                self.assertEqual(observer.bindings, [])
                self.assertEqual(observer._emulator_pin, original)


if __name__ == '__main__':
    unittest.main()
