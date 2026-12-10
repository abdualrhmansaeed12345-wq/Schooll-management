#!/usr/bin/env python3
"""Redaction, bounds and original-guard contracts for manager diagnostics."""
import ast
import contextlib
import copy
import hashlib
import importlib.util
import io
import json
from pathlib import Path
import sqlite3
import tempfile
import unittest
from unittest.mock import patch

import manager_identity732 as diagnostic


HERE = Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location('identity_adapter732', HERE / 'first-download725.py')
gate = importlib.util.module_from_spec(spec)
spec.loader.exec_module(gate)
USERNAME = 'PRIVATE_CONFIGURED_LOGIN732'
SECRET = 'PRIVATE_PASSWORD_GRANT_ENDPOINT_NAME732'
PAYLOAD = '1' * 64
COPIED = {'': {'bytes': 4096, 'sha256': '2' * 64},
          '-wal': {'bytes': 8192, 'sha256': '3' * 64},
          '-shm': {'bytes': 32768, 'sha256': '4' * 64},
          'privatePath': SECRET}


def fingerprint(value):
    return hashlib.sha256(value.encode('utf-8')).hexdigest()


def manager(**changes):
    return {'id': 'MANAGER724', 'username': USERNAME, 'role': 'admin', 'isFullAdmin': True,
            'name': SECRET, 'password': SECRET, 'grant': SECRET, 'endpoint': SECRET, **changes}


class Poison:
    def __str__(self):
        raise AssertionError('An identity value was stringified.')

    def __repr__(self):
        raise AssertionError('An identity value was represented.')

    def __eq__(self, other):
        raise AssertionError('An untrusted identity value was compared.')


class PoisonString(str):
    def __eq__(self, other):
        raise AssertionError('A string subclass was compared.')

    def __len__(self):
        raise AssertionError('A string subclass was measured.')

    def encode(self, *args):
        raise AssertionError('A string subclass was encoded.')


class PoisonDict(dict):
    def get(self, *args):
        raise AssertionError('A mapping subclass was inspected.')


class ManagerIdentityDiagnostics(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.directory = Path(self.temp.name)
        self.proof = self.directory / 'proof'
        self.proof.mkdir()

    def observe(self, data=None, username=USERNAME, **kwargs):
        if data is None:
            data = {'users': [manager()], 'otherPrivateData': SECRET}
        options = {'phase': 'initial', 'stage': diagnostic.STAGES[0],
                   'payload_sha256': PAYLOAD, 'copied_sqlite': COPIED, **kwargs}
        return diagnostic.write_manager_identity732(self.proof, data, username, **options)

    def saved(self, phase='initial'):
        return (self.proof / ('MANAGER_IDENTITY732-' + phase + '.json')).read_text()

    def original_guard(self, data):
        """Execute the actual adapted hook + original assignment/require AST."""
        text, _ = gate.adapted('run-first-download724.py')
        snapshot = next(n for n in ast.parse(text).body if isinstance(n, ast.FunctionDef) and n.name == 'snapshot')
        body = []
        for node in ast.walk(snapshot):
            if isinstance(node, ast.Expr) and isinstance(node.value, ast.Call):
                call = node.value
                if isinstance(call.func, ast.Name) and call.func.id == 'write_manager_identity732':
                    body.append(node)
                elif (isinstance(call.func, ast.Name) and call.func.id == 'require'
                      and len(call.args) > 1 and isinstance(call.args[1], ast.Constant)
                      and call.args[1].value == 'The original manager account identity changed.'):
                    body.append(node)
            elif isinstance(node, ast.Assign) and any(isinstance(n, ast.Name) and n.id == 'manager' for n in node.targets):
                body.append(node)
        self.assertEqual(len(body), 3)
        calls = []

        def require(value, message):
            calls.append(bool(value))
            if not value:
                raise RuntimeError(message)

        namespace = {'write_manager_identity732': diagnostic.write_manager_identity732,
                     'PROOF': self.proof, 'data': data, 'CONFIG': {'username': USERNAME},
                     'stage_name': 'initial', 'STAGE': diagnostic.STAGES[0], 'digest': PAYLOAD,
                     'original_files': {'copied-db': COPIED}, 'source': 'copied-db', 'require': require}
        module = ast.Module(body=sorted(body, key=lambda node: node.lineno), type_ignores=[])
        exec(compile(ast.fix_missing_locations(module), '<original-manager-guard>', 'exec'), namespace)
        return calls

    def test_exact_matches_are_hashed_and_all_private_values_are_excluded(self):
        result = self.observe()
        self.assertTrue(result['diagnosticOnly'] and result['available'])
        self.assertEqual((result['expectedIdMatchCount'], result['expectedUsernameMatchCount']), (1, 1))
        row = result['matches'][0]
        self.assertEqual(set(row), {'index', 'fields', 'idMatches', 'usernameMatches', 'roleMatches',
                                   'isFullAdminType', 'isFullAdmin'})
        self.assertEqual(set(row['fields']), {'id', 'username', 'role'})
        self.assertEqual(row['fields']['id']['sha256'], fingerprint('MANAGER724'))
        self.assertEqual(row['fields']['username']['sha256'], fingerprint(USERNAME))
        self.assertEqual(row['fields']['role']['sha256'], fingerprint('admin'))
        self.assertTrue(row['idMatches'] and row['usernameMatches'] and row['roleMatches'])
        self.assertIs(row['isFullAdmin'], True)
        encoded = self.saved()
        for forbidden in (SECRET, USERNAME, 'MANAGER724', 'password', 'endpoint', 'grant', 'privatePath'):
            self.assertNotIn(forbidden, encoded)
        self.assertEqual(json.loads(encoded), result)

    def test_changed_role_is_observed_without_changing_data_or_interpreting_privileges(self):
        data = {'users': [manager(role='مدير')], 'private': {'password': SECRET}}
        before = copy.deepcopy(data)
        copied = copy.deepcopy(COPIED)
        result = self.observe(data, copied_sqlite=copied)
        row = result['matches'][0]
        self.assertTrue(row['idMatches'] and row['usernameMatches'])
        self.assertFalse(row['roleMatches'])
        self.assertEqual(row['fields']['role']['sha256'], fingerprint('مدير'))
        self.assertIs(row['isFullAdmin'], True)
        self.assertEqual(data, before)
        self.assertEqual(copied, COPIED)
        self.assertNotIn('مدير', self.saved())

    def test_missing_or_wrong_users_container_is_not_reported_as_an_empty_array(self):
        for value, expected in ((diagnostic.MISSING, 'missing'), (None, 'null'), ({}, 'object'),
                                ('not-array', 'string'), (3, 'integer')):
            with self.subTest(type=expected):
                data = {} if value is diagnostic.MISSING else {'users': value}
                result = self.observe(data)
                self.assertEqual(result['usersContainerType'], expected)
                self.assertIsNone(result['usersCount'])
                self.assertIsNone(result['expectedIdMatchCount'])
                self.assertFalse(result['countsCoverAllUsers'])
                self.assertEqual(result['matches'], [])

    def test_empty_array_and_absent_identity_have_complete_zero_counts(self):
        for rows in ([], [{'id': 'other', 'username': 'unmatched', 'role': 'admin'}]):
            with self.subTest(count=len(rows)):
                result = self.observe({'users': rows})
                self.assertEqual(result['usersCount'], len(rows))
                self.assertEqual(result['expectedIdMatchCount'], 0)
                self.assertEqual(result['expectedUsernameMatchCount'], 0)
                self.assertTrue(result['countsCoverAllUsers'])
                self.assertEqual(result['matches'], [])

    def test_username_match_identifies_missing_original_id_without_disclosing_new_id(self):
        result = self.observe({'users': [manager(id='PRIVATE_REPLACEMENT_ID')]})
        self.assertEqual(result['expectedIdMatchCount'], 0)
        self.assertEqual(result['expectedUsernameMatchCount'], 1)
        row = result['matches'][0]
        self.assertFalse(row['idMatches'])
        self.assertTrue(row['usernameMatches'])
        self.assertEqual(row['fields']['id']['sha256'], fingerprint('PRIVATE_REPLACEMENT_ID'))
        self.assertNotIn('PRIVATE_REPLACEMENT_ID', self.saved())

    def test_original_id_match_can_show_a_changed_username(self):
        result = self.observe({'users': [manager(username='PRIVATE_OTHER_LOGIN')]})
        self.assertEqual(result['expectedIdMatchCount'], 1)
        self.assertEqual(result['expectedUsernameMatchCount'], 0)
        self.assertFalse(result['matches'][0]['usernameMatches'])
        self.assertNotIn('PRIVATE_OTHER_LOGIN', self.saved())

    def test_duplicate_match_counts_continue_after_selected_row_limit(self):
        result = self.observe({'users': [manager() for _ in range(diagnostic.MAX_MATCHES + 3)]})
        self.assertEqual(result['expectedIdMatchCount'], 11)
        self.assertEqual(result['expectedUsernameMatchCount'], 11)
        self.assertEqual(result['selectedMatchCount'], 11)
        self.assertEqual(len(result['matches']), 8)
        self.assertTrue(result['selectedMatchesTruncated'])
        self.assertTrue(result['countsCoverAllUsers'])
        self.assertFalse(result['scanTruncated'])

    def test_large_user_array_has_honest_partial_coverage_and_bounded_output(self):
        rows = [manager()] * (diagnostic.MAX_USERS + 1)
        result = self.observe({'users': rows})
        self.assertEqual(result['usersCount'], diagnostic.MAX_USERS + 1)
        self.assertEqual(result['usersInspected'], diagnostic.MAX_USERS)
        self.assertEqual(result['expectedIdMatchCount'], diagnostic.MAX_USERS)
        self.assertFalse(result['countsCoverAllUsers'])
        self.assertTrue(result['scanTruncated'] and result['selectedMatchesTruncated'])
        self.assertLessEqual(len(self.saved().encode()), diagnostic.MAX_OUTPUT_BYTES)

    def test_non_object_rows_are_counted_without_coercion(self):
        result = self.observe({'users': [None, 123, SECRET, [], Poison(), PoisonDict(), manager()]})
        self.assertEqual(result['nonObjectRowsInspected'], 6)
        self.assertEqual(result['expectedIdMatchCount'], 1)
        self.assertEqual(result['matches'][0]['index'], 6)

    def test_only_exact_string_fields_receive_a_hash(self):
        cases = ((None, 'null'), (1, 'integer'), (True, 'boolean'), (1.5, 'number'),
                 ([], 'array'), ({'secret': SECRET}, 'object'), (Poison(), 'other'),
                 (PoisonString(SECRET), 'other'))
        for value, expected in cases:
            with self.subTest(type=expected):
                result = self.observe({'users': [manager(role=value)]})
                field = result['matches'][0]['fields']['role']
                self.assertEqual(field, {'type': expected, 'sha256': None, 'omission': 'not-an-exact-string'})
                self.assertFalse(result['matches'][0]['roleMatches'])
        row = manager()
        del row['role']
        self.assertEqual(self.observe({'users': [row]})['matches'][0]['fields']['role']['type'], 'missing')

    def test_full_admin_flag_is_observed_only_when_it_is_an_actual_boolean(self):
        for value in ('true', 1, None, Poison()):
            result = self.observe({'users': [manager(isFullAdmin=value)]})
            self.assertIsNone(result['matches'][0]['isFullAdmin'])
        self.assertIs(self.observe({'users': [manager(isFullAdmin=False)]})['matches'][0]['isFullAdmin'], False)

    def test_field_limit_omits_entire_value_instead_of_hashing_a_prefix(self):
        value = 'x' * diagnostic.MAX_FIELD_CHARACTERS
        exact = self.observe({'users': [manager(role=value)]})['matches'][0]['fields']['role']
        self.assertEqual(exact['sha256'], fingerprint(value))
        field = self.observe({'users': [manager(role=value + 'x')]})['matches'][0]['fields']['role']
        self.assertIsNone(field['sha256'])
        self.assertEqual(field['omission'], 'string-character-limit')
        with patch.object(diagnostic, 'MAX_FIELD_BYTES', 3):
            field = diagnostic.field_fingerprint732('😀')
        self.assertIsNone(field['sha256'])
        self.assertEqual(field['omission'], 'string-byte-limit')

    def test_invalid_unicode_gets_typed_omission_without_partial_hash(self):
        result = self.observe({'users': [manager(role='\ud800')]})
        field = result['matches'][0]['fields']['role']
        self.assertEqual(field['type'], 'string')
        self.assertIsNone(field['sha256'])
        self.assertEqual(field['omission'], 'invalid-unicode')

    def test_invalid_expected_username_does_not_claim_a_complete_match_count(self):
        for value in (None, Poison(), PoisonString(SECRET), 'x' * (diagnostic.MAX_FIELD_CHARACTERS + 1)):
            result = self.observe(username=value)
            self.assertIsNone(result['expectedUsernameMatchCount'])
            self.assertFalse(result['matches'][0]['usernameMatches'])

    def test_copy_metadata_is_a_whitelist_without_paths_or_new_database_reads(self):
        result = self.observe()
        self.assertEqual(result['snapshotPayloadSha256'], PAYLOAD)
        self.assertEqual(set(result['copiedSqlite']), {'base', 'wal'})
        self.assertEqual(result['copiedSqlite']['base'], {'available': True, 'bytes': 4096, 'sha256': '2' * 64})
        self.assertNotIn('4' * 64, self.saved())
        result = self.observe(payload_sha256=SECRET, copied_sqlite={'': {'bytes': True, 'sha256': SECRET}})
        self.assertIsNone(result['snapshotPayloadSha256'])
        self.assertEqual(result['copiedSqlite']['base'], {'available': False, 'bytes': None, 'sha256': None})
        self.assertFalse(result['copiedSqlite']['wal']['available'])
        self.assertNotIn(SECRET, self.saved())

    def test_sqlite_and_wal_bytes_and_input_objects_are_not_mutated(self):
        database_path = self.directory / 'original.db3'
        database = sqlite3.connect(database_path)
        self.addCleanup(database.close)
        database.execute('PRAGMA journal_mode=WAL')
        database.execute('CREATE TABLE original(value TEXT)')
        database.execute('INSERT INTO original VALUES(?)', (SECRET,))
        database.commit()
        paths = [database_path, Path(str(database_path) + '-wal')]
        before = {p: p.read_bytes() for p in paths}
        copied = {suffix: {'bytes': len(before[p]), 'sha256': hashlib.sha256(before[p]).hexdigest()}
                  for suffix, p in zip(('', '-wal'), paths)}
        with patch('sqlite3.connect', side_effect=AssertionError('Unexpected database open')):
            self.observe(copied_sqlite=copied)
        self.assertEqual({p: p.read_bytes() for p in paths}, before)

    def test_unrecognized_phase_and_stage_never_become_path_or_output_content(self):
        result = self.observe(phase='../' + SECRET, stage=SECRET)
        self.assertEqual((result['phase'], result['stage']), ('unknown', 'unknown'))
        self.assertNotIn(SECRET, self.saved('unknown'))
        self.assertEqual([p.name for p in self.proof.iterdir()], ['MANAGER_IDENTITY732-unknown.json'])
        direct = diagnostic.manager_identity732({'users': []}, USERNAME, phase=SECRET, stage=Poison(),
                                                payload_sha256=PAYLOAD, copied_sqlite=COPIED)
        self.assertEqual((direct['phase'], direct['stage']), ('unknown', 'unknown'))

    def test_diagnostic_exception_has_neutral_class_and_cannot_mask_original_failure(self):
        with patch.object(diagnostic, 'manager_identity732', side_effect=ValueError(SECRET)):
            with self.assertRaisesRegex(RuntimeError, '^The original manager account identity changed\\.$'):
                self.original_guard({'users': [manager(role='مدير')]})
        saved = json.loads(self.saved())
        self.assertFalse(saved['available'])
        self.assertEqual(saved['diagnosticErrorClass'], 'ValueError')
        self.assertNotIn(SECRET, self.saved())
        self.assertLess(len(self.saved()), 1024)

    def test_diagnostic_exception_does_not_stop_the_original_successful_guard(self):
        with patch.object(diagnostic, 'manager_identity732', side_effect=RuntimeError(SECRET)):
            self.assertEqual(self.original_guard({'users': [manager()]}), [True])
        self.assertFalse(json.loads(self.saved())['available'])

    def test_write_failure_and_closed_stdout_cannot_replace_original_guard(self):
        capture = io.StringIO()
        with patch.object(Path, 'write_bytes', side_effect=OSError(SECRET)), contextlib.redirect_stdout(capture):
            with self.assertRaisesRegex(RuntimeError, 'original manager account identity changed'):
                self.original_guard({'users': [manager(role='مدير')]})
        output = capture.getvalue()
        self.assertEqual(json.loads(output)['diagnosticErrorClass'], 'OSError')
        self.assertNotIn(SECRET, output)
        self.assertLess(len(output), 1024)
        with patch.object(Path, 'write_bytes', side_effect=OSError(SECRET)), patch('builtins.print', side_effect=BrokenPipeError(SECRET)):
            self.assertEqual(self.original_guard({'users': [manager()]}), [True])

    def test_arbitrary_exception_subclass_name_is_not_leaked(self):
        error = type(SECRET, (Exception,), {})
        with patch.object(diagnostic, 'manager_identity732', side_effect=error(SECRET)):
            result = self.observe()
        self.assertEqual(result['diagnosticErrorClass'], 'Exception')
        self.assertNotIn(SECRET, self.saved())

    def test_output_limit_failure_retains_only_neutral_metadata(self):
        with patch.object(diagnostic, 'MAX_OUTPUT_BYTES', 1):
            result = self.observe()
        self.assertFalse(result['available'])
        self.assertEqual(result['diagnosticErrorClass'], 'ValueError')
        self.assertLess(len(self.saved()), 1024)

    def test_original_manager_assignment_and_require_text_are_unchanged(self):
        original = (gate.ORIGINAL / 'run-first-download724.py').read_text()
        adapted, _ = gate.adapted('run-first-download724.py')
        start = original.index('        manager = next(')
        end = original.index('        pupil = next(', start)
        self.assertIn(original[start:end], adapted)
        hook = adapted.index('        write_manager_identity732(PROOF, data, CONFIG.get("username"),')
        original_guard = adapted.index(original[start:end])
        self.assertLess(hook, original_guard)
        self.assertLess(adapted.index('require(hashlib.sha256(payload).hexdigest() == digest'), hook)
        self.assertIn('copied_sqlite=original_files.get(source, {})', adapted[hook:original_guard])


if __name__ == '__main__':
    unittest.main(verbosity=2)
