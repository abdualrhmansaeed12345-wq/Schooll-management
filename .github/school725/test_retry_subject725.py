#!/usr/bin/env python3
"""Reject wrong reuse subjects and prove seed diagnostics omit private content."""
from __future__ import annotations

import contextlib
import copy
import csv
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
import zipfile

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import retry_subject725 as reuse

spec = importlib.util.spec_from_file_location('first_download725_retry_test', HERE / 'first-download725.py')
gate = importlib.util.module_from_spec(spec)
spec.loader.exec_module(gate)
CONFIG = json.loads((HERE / 'inputs.json').read_text())
SUBJECT = json.loads(reuse.MANIFEST.read_text())


class RetrySubject725(unittest.TestCase):
    def test_only_reviewed725_subject_is_accepted(self):
        self.assertEqual(reuse.validate_subject(SUBJECT, CONFIG), SUBJECT)
        for key, value in [('sourceCommit', '0' * 40), ('buildRun', 47484651908),
                           ('buildRef', 'refs/heads/build/725-android-other'),
                           ('sourceWorkflow', '.github/workflows/school723-android.yml')]:
            changed = copy.deepcopy(SUBJECT)
            changed[key] = value
            with self.subTest(key=key), self.assertRaises(ValueError):
                reuse.validate_subject(changed, CONFIG)
        for key, value in [('versionCode', 723), ('versionName', '13.10.531'),
                           ('applicationTree', '0' * 40), ('repository', 'other/repository')]:
            changed, config = copy.deepcopy(SUBJECT), copy.deepcopy(CONFIG)
            changed[key] = config[key] = value
            with self.subTest(key=key), self.assertRaises(ValueError):
                reuse.validate_subject(changed, config)

    def scope(self):
        return {'GITHUB_REPOSITORY': CONFIG['repository'], 'GITHUB_REF': reuse.RETRY_REF,
                'GITHUB_WORKFLOW_REF': CONFIG['repository'] + '/' + reuse.RETRY_WORKFLOW + '@' + reuse.RETRY_REF,
                'GITHUB_EVENT_NAME': 'push', 'GITHUB_ACTIONS': 'true',
                'RUNNER_ENVIRONMENT': 'github-hosted', 'RUNNER_OS': 'Linux'}

    def test_current_git_tree_and_committed_manifest_are_required(self):
        good = [reuse.MANIFEST.read_bytes(), CONFIG['applicationTree'] + '\n']
        with patch.dict(os.environ, self.scope(), clear=True), patch.object(subprocess, 'check_output', side_effect=good):
            self.assertEqual(reuse.load_subject(CONFIG), SUBJECT)
        for outputs in ([b'{}', CONFIG['applicationTree'] + '\n'],
                        [reuse.MANIFEST.read_bytes(), '0' * 40 + '\n']):
            with patch.dict(os.environ, self.scope(), clear=True), patch.object(subprocess, 'check_output', side_effect=outputs):
                with self.assertRaises(ValueError):
                    reuse.load_subject(CONFIG)

    def test_arbitrary_environment_workflow_or_branch_cannot_enable_reuse(self):
        for key, value in [('SCHOOL724_SOURCE_COMMIT', SUBJECT['sourceCommit']), ('SCHOOL724_BUILD_RUN', ''),
                           ('GITHUB_REF', 'refs/heads/main'), ('GITHUB_WORKFLOW_REF', 'other'),
                           ('RUNNER_ENVIRONMENT', 'self-hosted'), ('GITHUB_EVENT_NAME', 'pull_request')]:
            scope = self.scope()
            scope[key] = value
            with self.subTest(key=key), patch.dict(os.environ, scope, clear=True), self.assertRaises(ValueError):
                reuse.load_subject(CONFIG)

    def metadata(self):
        run = {'id': SUBJECT['buildRun'], 'head_sha': SUBJECT['sourceCommit'],
               'head_branch': SUBJECT['buildRef'][len('refs/heads/'):], 'path': SUBJECT['sourceWorkflow'],
               'event': 'push', 'status': 'completed', 'conclusion': 'failure'}
        jobs = {'total_count': 5, 'jobs': [
            {'name': name, 'status': 'completed', 'conclusion': 'success'}
            for name in ('regression / native (ubuntu-24.04)', 'regression / native (windows-2025)',
                         'regression / large-records', 'android')]}
        jobs['jobs'].append({'id': SUBJECT['serverBuildJob'], 'run_id': SUBJECT['buildRun'],
            'name': 'Production APK, historical records plus one GiB media and offline reopen',
            'status': 'completed', 'conclusion': 'failure', 'steps': [
                {'name': name, 'status': 'completed', 'conclusion': 'success'} for name in (
                    'Build and test the real SyncApi package from this same commit',
                    'Retain the exact server package used by the production APK gate')]})
        artifacts = {name: {'id': item['id'], 'name': item['name'], 'size_in_bytes': item['bytes'],
                            'expired': False, 'digest': 'sha256:' + item['sha256'],
                            'workflow_run': {'id': SUBJECT['buildRun'], 'head_sha': SUBJECT['sourceCommit'],
                                             'head_branch': SUBJECT['buildRef'][len('refs/heads/'):]}}
                     for name, item in SUBJECT['artifacts'].items()}
        return run, jobs, artifacts

    def test_later_fixture_failure_does_not_discard_successful_exact_packages(self):
        reuse.validate_source_metadata(SUBJECT, *self.metadata())

    def test_failed_native_build_or_server_step_and_incomplete_metadata_are_rejected(self):
        for index in range(5):
            run, jobs, artifacts = self.metadata()
            if index < 4:
                jobs['jobs'][index]['conclusion'] = 'failure'
            else:
                jobs['jobs'][index]['steps'][0]['conclusion'] = 'failure'
            with self.subTest(job=index), self.assertRaises(ValueError):
                reuse.validate_source_metadata(SUBJECT, run, jobs, artifacts)
        run, jobs, artifacts = self.metadata()
        jobs['total_count'] += 1
        with self.assertRaises(ValueError):
            reuse.validate_source_metadata(SUBJECT, run, jobs, artifacts)

    def test_wrong_source_artifact_id_hash_or_expiration_are_rejected(self):
        for key, value in [('id', 1), ('digest', 'sha256:' + '0' * 64), ('expired', True), ('size_in_bytes', 1)]:
            run, jobs, artifacts = self.metadata()
            artifacts['inputs'][key] = value
            with self.subTest(key=key), self.assertRaises(ValueError):
                reuse.validate_source_metadata(SUBJECT, run, jobs, artifacts)
        run, jobs, artifacts = self.metadata()
        run['head_sha'] = '0' * 40
        with self.assertRaises(ValueError):
            reuse.validate_source_metadata(SUBJECT, run, jobs, artifacts)

    def test_archive_hash_member_set_and_current_file_bytes_are_bound(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            archive = root / 'build.zip'
            with zipfile.ZipFile(archive, 'w') as output:
                output.writestr('expected.txt', b'actual original build')
            expected = {'bytes': archive.stat().st_size, 'sha256': reuse.sha(archive),
                        'files': {'expected.txt': hashlib.sha256(b'actual original build').hexdigest()}}
            reuse.extract_archive(archive, root / 'valid', expected)
            (root / 'valid/expected.txt').write_bytes(b'changed payload')
            with self.assertRaises(ValueError):
                reuse.validate_files(root / 'valid', expected['files'])
            wrong = copy.deepcopy(expected)
            wrong['sha256'] = '0' * 64
            with self.assertRaises(ValueError):
                reuse.extract_archive(archive, root / 'wrong', wrong)
            wrong = copy.deepcopy(expected)
            wrong['files']['extra.txt'] = '0' * 64
            with self.assertRaises(ValueError):
                reuse.extract_archive(archive, root / 'extra', wrong)

    def test_default_same_run_identity_remains_strict_without_retry_mode(self):
        with tempfile.TemporaryDirectory() as folder:
            area = Path(folder)
            inputs, server = area / 'inputs', area / 'server-inputs'
            inputs.mkdir()
            server.mkdir()
            report = {key: CONFIG[key] for key in ('repository', 'applicationId', 'applicationTree', 'versionCode', 'versionName')}
            report.update(buildCommit='a' * 40, buildRun=42, buildRef='refs/heads/build/725-android-current',
                          ownerPrivateKeyUsed=False, deliverySigned=False,
                          expectedOwnerCertificateSha256=CONFIG['ownerCertificateSha256'])
            (inputs / 'ANDROID_SIGNING_INPUT_REPORT.json').write_text(json.dumps(report))
            (inputs / 'BUILD_INPUTS.json').write_text(json.dumps(CONFIG))
            server_report = dict(completed=True, exactTestedRuntimePreserved=True, realHttpPostgreSQLTested=True,
                                 repository=CONFIG['repository'], sourceCommit='a' * 40, buildRun='42',
                                 applicationTree=CONFIG['applicationTree'], release=725, version='13.10.533',
                                 checks=[{'passed': True, 'exitCode': 0}])
            (server / 'SYNC725_BUILD.json').write_text(json.dumps(server_report))
            environment = {'GITHUB_RUN_ID': '42', 'GITHUB_REF': report['buildRef']}
            with patch.dict(os.environ, environment, clear=True), patch.object(gate, 'load_subject') as load:
                subject = gate.exact_inputs(CONFIG, 'a' * 40, area)
                self.assertEqual(subject['buildRun'], 42)
                load.assert_not_called()
                report['buildRun'] = 43
                (inputs / 'ANDROID_SIGNING_INPUT_REPORT.json').write_text(json.dumps(report))
                with self.assertRaises(ValueError):
                    gate.exact_inputs(CONFIG, 'a' * 40, area)
            with patch.dict(os.environ, {**environment, 'SCHOOL724_SOURCE_COMMIT': SUBJECT['sourceCommit']}, clear=True):
                with self.assertRaisesRegex(ValueError, 'External legacy'):
                    gate.exact_inputs(CONFIG, 'a' * 40, area)


class SafeSeedFailure725(unittest.TestCase):
    def diagnose(self, stderr, postgres=None):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            source, _ = gate.adapted_seed()
            seed = root / 'seed-server725.py'
            seed.write_text(source)
            if postgres is not None:
                (root / 'private-postgres-error.log').write_text(postgres)
            result = subprocess.CompletedProcess([], 1, stdout=b'private-generated-password', stderr=stderr.encode())
            output = io.StringIO()
            with contextlib.redirect_stdout(output):
                gate.write_seed_failure725(result, 'smoke', root, root / 'proof', seed)
            return json.loads((root / 'proof/SEED_FAILURE725.json').read_text()), output.getvalue()

    def test_only_typed_http_code_and_frames_escape_private_seed_log(self):
        result, printed = self.diagnose('Traceback (most recent call last):\n'
            '  File "/private/secret-path/seed-server725.py", line 182, in main\n'
            'private-generated-password token=DO-NOT-PUBLISH SQL="sensitive body"\n'
            'RuntimeError: Production API rejected account_login: 403 / DEVICE_NOT_AUTHORIZED\n')
        self.assertEqual(result['httpStatus'], 403)
        self.assertEqual(result['apiCode'], 'DEVICE_NOT_AUTHORIZED')
        self.assertEqual(result['seedFrames'], [{'line': 182, 'function': 'main'}])
        for secret in ('private-generated-password', 'DO-NOT-PUBLISH', 'sensitive body', 'secret-path'):
            self.assertNotIn(secret, printed)

    def test_fixed_assertion_gets_identifier_without_emitting_arbitrary_error_message(self):
        result, printed = self.diagnose('ValueError: The synthetic history collection must be empty.\n')
        self.assertEqual(result['exceptionType'], 'ValueError')
        self.assertGreater(result['assertion']['line'], 0)
        self.assertRegex(result['assertion']['id'], r'^seed725-[a-f0-9]{16}$')
        result, printed = self.diagnose('RuntimeError: secret-password-and-token-value\n')
        self.assertNotIn('secret-password-and-token-value', printed)
        self.assertNotIn('assertion', result)
        self.assertNotIn('apiCode', result)

    def test_sql_state_is_retained_without_context_query_or_copy_payload(self):
        result, printed = self.diagnose('RuntimeError: The bounded PostgreSQL fixture command failed; see its private error log.\n',
                                      'ERROR:  23505\nCONTEXT: COPY sensitive-row-and-password\nSELECT private_sql_payload;\n')
        self.assertEqual(result['sqlState'], '23505')
        self.assertNotIn('sensitive-row-and-password', printed)
        self.assertNotIn('private_sql_payload', printed)
        self.assertTrue(result['privateLogUploaded'] is False)


class HistoricalSeedCsv725(unittest.TestCase):
    def test_copy_preserves_empty_class_as_string_and_every_history_field(self):
        copied = []

        def sql(statement):
            if statement.startswith('SELECT record_count'):
                return '0'
            if statement.startswith('BEGIN;'):
                csv_text = statement.split('FROM STDIN WITH (FORMAT csv);\n', 1)[1].split('\\.\n', 1)[0]
                raw_rows = csv_text.splitlines()
                rows = list(csv.reader(io.StringIO(csv_text)))
                self.assertEqual(len(rows), 128)
                for index, (raw, row) in enumerate(zip(raw_rows, rows)):
                    self.assertEqual(len(row), 9)
                    self.assertEqual(row[2], str(index))
                    self.assertEqual(row[6], '')
                    # A quoted empty string is distinct from PostgreSQL's
                    # default unquoted empty NULL marker. Payloads are nonempty.
                    self.assertIn(',"",', raw)
                    self.assertEqual(json.loads(row[7]), gate.history_row725(index))
                    self.assertEqual(int(row[8]), len(row[7].encode()))
                copied.extend(rows)
                return ''
            self.assertTrue(statement.startswith('SELECT json_build_object'))
            return json.dumps(dict(rows=len(copied), bytes=sum(int(row[8]) for row in copied),
                                   first=0, last=len(copied) - 1))

        with patch.object(gate, 'SCHOOL', 'school724_copy_regression', create=True), \
                patch.object(gate, 'literal', lambda value: "'" + value + "'", create=True), \
                contextlib.redirect_stdout(io.StringIO()):
            result = gate.seed_history725(sql, 128)
        self.assertEqual(result['rows'], 128)
        self.assertEqual(result['ordinaryRecordBytes'], sum(int(row[8]) for row in copied))
        expected_hash = hashlib.sha256(b''.join(hashlib.sha256(row[7].encode()).digest() for row in copied)).hexdigest()
        self.assertEqual(result['canonicalRowHashSequenceSha256'], expected_hash)


if __name__ == '__main__':
    unittest.main(verbosity=2)
