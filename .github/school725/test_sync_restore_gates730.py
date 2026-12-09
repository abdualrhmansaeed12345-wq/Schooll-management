#!/usr/bin/env python3
"""Test fail-closed host reports; real SQLite/HTTP execution remains in CI."""
import copy
import contextlib
import importlib.util
import io
import json
from pathlib import Path
import sqlite3
import sys
import tempfile
import unittest

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))


def load(name, filename):
    spec = importlib.util.spec_from_file_location(name, HERE / filename)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


native = load('native_gate730', 'run-native.py')
sync = load('sync_gate730', 'build-sync725.py')


class ReadOnlyReportTests(unittest.TestCase):
    def setUp(self):
        self.temporary = tempfile.TemporaryDirectory()
        self.addCleanup(self.temporary.cleanup)
        self.folder = Path(self.temporary.name)
        for name in ('first.db3', 'second.db3'):
            (self.folder / name).write_bytes(('synthetic host-validator bytes ' + name).encode())
        self.before = native.snapshot_files730(self.folder)
        self.log = self.folder / 'diagnostic.log'
        self.report = {'readOnly': True, 'results': [
            {'fileIndex': index, 'ok': True, 'portableBytes': 128, 'usersPresent': True}
            for index in range(2)]}

    def verify(self):
        self.log.write_text(json.dumps(self.report))
        return native.verify_read_only730(self.log, self.before, self.folder)

    def test_both_school_reports_and_unchanged_bytes_are_required(self):
        proof = self.verify()
        self.assertEqual(proof['schoolsVerified'], 2)
        self.assertTrue(proof['databaseAndWalBytesUnchanged'])
        self.assertEqual(proof['databaseAndWalInventories'], {'before': self.before, 'after': self.before})
        self.assertEqual(proof['emptyWalBookkeepingTransitions'], [])

    def test_exit_zero_with_caught_per_file_failure_is_not_success(self):
        self.report['results'][1] = {'fileIndex': 1, 'ok': False, 'errorType': 'InvalidDataException'}
        with self.assertRaisesRegex(ValueError, 'both synthetic'):
            self.verify()

    def test_empty_or_duplicate_diagnostic_results_are_rejected(self):
        for rows in ([], [self.report['results'][0]] * 2):
            with self.subTest(rows=rows):
                self.report['results'] = rows
                with self.assertRaises(ValueError):
                    self.verify()

    def test_database_mutation_is_detected_after_success_report(self):
        (self.folder / 'first.db3').write_bytes(b'changed after diagnostic')
        with self.assertRaisesRegex(ValueError, 'changed'):
            self.verify()

    def test_new_committed_wal_is_detected_after_success_report(self):
        (self.folder / 'first.db3-wal').write_bytes(b'unexpected committed write')
        with self.assertRaisesRegex(ValueError, 'changed'):
            self.verify()

    def test_exact_empty_wal_creation_is_recorded_without_ignoring_its_inventory(self):
        (self.folder / 'first.db3-wal').touch()
        proof = self.verify()
        self.assertEqual(proof['databaseAndWalInventories']['before'], self.before)
        self.assertEqual(proof['databaseAndWalInventories']['after']['first.db3-wal'],
                         {'bytes': 0, 'sha256': 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855'})
        self.assertEqual(proof['emptyWalBookkeepingTransitions'],
                         [{'file': 'first.db3-wal', 'beforeExists': False, 'afterExists': True}])

    def test_exact_empty_wal_removal_is_recorded(self):
        wal = self.folder / 'first.db3-wal'
        wal.touch()
        self.before = native.snapshot_files730(self.folder)
        wal.unlink()
        proof = self.verify()
        self.assertEqual(proof['databaseAndWalInventories']['before'], self.before)
        self.assertNotIn(wal.name, proof['databaseAndWalInventories']['after'])
        self.assertEqual(proof['emptyWalBookkeepingTransitions'],
                         [{'file': wal.name, 'beforeExists': True, 'afterExists': False}])

    def test_nonempty_wal_is_retained_and_every_changed_or_missing_byte_is_rejected(self):
        wal = self.folder / 'first.db3-wal'
        original = b'original committed WAL bytes'
        wal.write_bytes(original)
        self.before = native.snapshot_files730(self.folder)
        proof = self.verify()
        self.assertEqual(proof['databaseAndWalInventories']['after'][wal.name], self.before[wal.name])
        for replacement in (b'changed! committed WAL bytes', original + b'new frame', b'', None):
            with self.subTest(replacement=replacement):
                if replacement is None:
                    wal.unlink()
                else:
                    wal.write_bytes(replacement)
                with self.assertRaisesRegex(ValueError, 'changed'):
                    self.verify()

    def test_preexisting_empty_wal_cannot_gain_any_bytes(self):
        wal = self.folder / 'first.db3-wal'
        wal.touch()
        self.before = native.snapshot_files730(self.folder)
        wal.write_bytes(b'new frame')
        with self.assertRaisesRegex(ValueError, 'changed'):
            self.verify()

    def test_foreign_empty_wal_cannot_use_the_bookkeeping_exception(self):
        (self.folder / 'foreign.db3-wal').touch()
        with self.assertRaisesRegex(ValueError, 'foreign WAL'):
            self.verify()

    def test_real_sqlite_read_only_wal_open_preserves_database_bytes(self):
        for path in self.folder.glob('*.db3'):
            path.unlink()
            writer = sqlite3.connect(path)
            try:
                self.assertEqual(writer.execute('PRAGMA journal_mode=WAL').fetchone(), ('wal',))
                writer.execute('CREATE TABLE synthetic_school(id TEXT PRIMARY KEY, value TEXT)')
                writer.execute('INSERT INTO synthetic_school VALUES(?,?)', ('SYNTHETIC730', 'unchanged'))
                writer.commit()
            finally:
                writer.close()
        self.before = native.snapshot_files730(self.folder)
        for path in self.folder.glob('*.db3'):
            reader = sqlite3.connect(path.as_uri() + '?mode=ro', uri=True)
            try:
                self.assertEqual(reader.execute('SELECT * FROM synthetic_school').fetchall(),
                                 [('SYNTHETIC730', 'unchanged')])
            finally:
                reader.close()
        proof = self.verify()
        self.assertTrue(proof['databaseAndWalBytesUnchanged'])
        for name in ('first.db3', 'second.db3'):
            self.assertEqual(proof['databaseAndWalInventories']['after'][name], self.before[name])

    def test_missing_second_fixture_cannot_silently_skip_a_school(self):
        (self.folder / 'second.db3').unlink()
        with self.assertRaisesRegex(ValueError, 'both nonempty'):
            native.snapshot_files730(self.folder)


class HttpOperationReportTests(unittest.TestCase):
    def setUp(self):
        self.temporary = tempfile.TemporaryDirectory()
        self.addCleanup(self.temporary.cleanup)
        self.folder = Path(self.temporary.name)
        self.admin_path = self.folder / 'admin.json'
        self.business_path = self.folder / 'business.json'
        self.combined = self.folder / 'combined.json'
        self.admin = {'format': 'synthetic-registration-native510', 'syntheticOnly': True, 'cases': [],
                      'admin720': {'transactions': [{'id': 'SYNTHETIC-ADMIN'}]}}
        self.business = {'format': 'synthetic-registration-native510', 'syntheticOnly': True, 'cases': [
            {'name': 'accepted original', 'accepted': True, 'input': {'changes': [{'path': ['value']}]},
             'operations': [{'payloadJson': '{"original":"بايتات أصلية"}', 'operationId': 'OP-ORIGINAL'}]},
            {'name': 'rejected original', 'accepted': False, 'input': {'changes': [{'path': ['other']}]}}]}
        self.admin_path.write_text(json.dumps(self.admin), encoding='utf-8')

    def combine(self):
        self.business_path.write_text(json.dumps(self.business, ensure_ascii=False), encoding='utf-8')
        return sync.combine_http_fixtures730(self.admin_path, self.business_path, self.combined)

    def complete_report(self):
        positive = 'CURRENT accepted original'
        negative = 'CURRENT rejected original'
        names = [positive + suffix for suffix in (
            ' real Applied ACK', ' hash-bound durable Applied receipts', ' exact retry does not duplicate',
            ' second device obtains committed revision', ' exact durable operation count')]
        names += [negative + suffix for suffix in (
            ' typed rejection has no ACK', ' rejection keeps revision unchanged',
            ' exact Failed receipt', ' rejected original remains readable with zero revision')]
        return {'checks': [{'name': name, 'passed': True} for name in names], 'operationProofs': [
            {'name': positive, 'retryNoDuplicate': True, 'operationIds': ['OP-ORIGINAL'], 'payloadHashes': ['abc']} ]}

    def test_merge_keeps_every_original_and_admin_scenario(self):
        proof = self.combine()
        merged = json.loads(self.combined.read_text(encoding='utf-8'))
        self.assertEqual(merged['cases'], self.business['cases'])
        self.assertEqual(merged['admin720'], self.admin['admin720'])
        self.assertIn('بايتات أصلية'.encode('utf-8'), self.combined.read_bytes())
        self.assertEqual((proof['businessCases'], proof['acceptedCases'], proof['rejectedCases']), (2, 1, 1))

    def test_empty_single_polarity_or_nonexecuting_cases_are_rejected(self):
        original = copy.deepcopy(self.business['cases'])
        for cases in ([], [original[0]], [original[1]], [original[0], {**original[1], 'input': {'changes': []}}]):
            with self.subTest(cases=cases):
                self.business['cases'] = cases
                with self.assertRaises(ValueError):
                    self.combine()

    def test_complete_http_report_proves_both_outcomes(self):
        self.combine()
        proof = sync.verify_business_http730(self.complete_report(), self.combined)
        self.assertEqual(proof['businessCasesVerified'], 2)

    def test_account_only_report_cannot_pass_the_business_gate(self):
        self.combine()
        with self.assertRaisesRegex(ValueError, 'original HTTP operation'):
            sync.verify_business_http730({'checks': [{'name': '720 login', 'passed': True}]}, self.combined)

    def test_missing_retry_or_failed_receipt_evidence_is_rejected(self):
        self.combine()
        for suffix in (' exact retry does not duplicate', ' exact Failed receipt'):
            with self.subTest(suffix=suffix):
                report = self.complete_report()
                report['checks'] = [item for item in report['checks'] if not item['name'].endswith(suffix)]
                with self.assertRaises(ValueError):
                    sync.verify_business_http730(report, self.combined)

    def test_missing_durable_original_proof_is_rejected(self):
        self.combine()
        report = self.complete_report()
        report['operationProofs'] = []
        with self.assertRaises(ValueError):
            sync.verify_business_http730(report, self.combined)

    def test_empty_post_execution_fixture_cannot_bypass_checks(self):
        self.combined.write_text(json.dumps({'cases': []}))
        with self.assertRaises(ValueError):
            sync.verify_business_http730(self.complete_report(), self.combined)


class HttpFailureEvidenceTests(unittest.TestCase):
    def setUp(self):
        self.temporary = tempfile.TemporaryDirectory()
        self.addCleanup(self.temporary.cleanup)
        self.folder = Path(self.temporary.name)
        self.area, self.proof = self.folder / 'http', self.folder / 'proof'
        self.area.mkdir()
        self.proof.mkdir()
        self.work = self.area / 'synthetic-registration510-owned'
        self.work.mkdir()
        self.report = {'syntheticOnly': True, 'processesStopped': True, 'passed': 20,
                       'workDirectory': str(self.work), 'failures': [
                           {'name': 'CURRENT approval real Applied ACK', 'detail': {'request': 'BODY_MUST_NOT_APPEAR'}}]}

    def retain(self):
        (self.area / 'HTTP_REGISTRATION510.json').write_text(json.dumps(self.report), encoding='utf-8')
        with contextlib.redirect_stdout(io.StringIO()):
            metadata = sync.retain_http_failure730(self.area, self.proof)
        raw = (self.proof / 'HTTP_FAILURE730.json').read_text(encoding='utf-8')
        return metadata, json.loads(raw), raw

    def test_actual_exception_and_stack_are_retained_without_credentials_or_request_body(self):
        (self.work / 'registration510.log').write_text(
            'Authorization: Bearer HEADER_SECRET\nRequest body: BODY_MUST_NOT_APPEAR\n'
            'System.InvalidOperationException: actual apply failed\n'
            '   at SchoolManagement.NativeApi.Apply() in /synthetic/NativeApi.cs:line 42\n'
            'System.Exception: password=Synthetic508Password9 token=TOKEN_SECRET\n'
            'System.Exception: Authorization: Bearer BEARER_SECRET\n'
            'System.Exception: Host=127.0.0.1;Username=school508_app;Password=CONNECTION_SECRET\n'
            'System.Exception: request {"password":"JSON_SECRET","body":"BODY_MUST_NOT_APPEAR"}\n',
            encoding='utf-8')
        metadata, evidence, raw = self.retain()
        self.assertTrue(metadata['exceptionEvidenceFound'])
        self.assertTrue(evidence['processesStopped'])
        self.assertIn('System.InvalidOperationException: actual apply failed', raw)
        self.assertIn('NativeApi.cs:line 42', raw)
        for value in ('BODY_MUST_NOT_APPEAR', 'HEADER_SECRET', 'TOKEN_SECRET', 'BEARER_SECRET',
                      'Synthetic508Password9', 'CONNECTION_SECRET', 'school508_app', 'JSON_SECRET'):
            self.assertNotIn(value, raw)
        self.assertEqual([path.name for path in self.proof.iterdir()], ['HTTP_FAILURE730.json'])

    def test_exception_evidence_is_bounded_even_when_server_log_is_large(self):
        (self.work / 'registration510.log').write_text(
            ('System.InvalidOperationException: ' + 'x' * 2000 + '\n') * 200, encoding='utf-8')
        _, evidence, raw = self.retain()
        log = evidence['serverLogs'][0]
        self.assertEqual(log['tailLimitBytes'], 128 * 1024)
        self.assertEqual(len(log['exceptionLines']), 40)
        self.assertTrue(all(len(line) <= 600 for line in log['exceptionLines']))
        self.assertLess(len(raw), 30000)

    def test_foreign_work_directory_cannot_supply_exception_evidence(self):
        foreign = self.folder / 'synthetic-registration510-foreign'
        foreign.mkdir()
        (foreign / 'registration510.log').write_text('System.Exception: FOREIGN_SENTINEL\n', encoding='utf-8')
        self.report['workDirectory'] = str(foreign)
        metadata, evidence, raw = self.retain()
        self.assertFalse(metadata['exceptionEvidenceFound'])
        self.assertEqual(evidence['diagnosticErrorType'], 'ValueError')
        self.assertNotIn('FOREIGN_SENTINEL', raw)


if __name__ == '__main__':
    unittest.main(verbosity=2)
