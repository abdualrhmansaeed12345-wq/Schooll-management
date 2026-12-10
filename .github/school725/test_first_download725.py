#!/usr/bin/env python3
"""Negative storage/provenance checks for the real APK history gate.

The optional large mode verifies the complete131072-row/400MiB logical fixture
through actual gzip SQLite pages. It is host verification, not Android proof.
"""
from __future__ import annotations

import argparse
import ast
import copy
from datetime import datetime
import gzip
import hashlib
import importlib.util
import json
from pathlib import Path
import re
import sqlite3
import sys
import tempfile
import time
from types import SimpleNamespace
import unittest
import xml.etree.ElementTree as ET
from unittest.mock import patch

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
spec = importlib.util.spec_from_file_location('first_download725', HERE / 'first-download725.py')
gate = importlib.util.module_from_spec(spec)
spec.loader.exec_module(gate)
sys.path.insert(0, str(gate.ORIGINAL))
from adb_inspection724 import AdbInspection724


def encoded(row):
    return json.dumps(row, sort_keys=True, ensure_ascii=True, separators=(',', ':')).encode()


def fixture(database, count=257):
    database.execute('CREATE TABLE workspace_parts311(sha256 TEXT PRIMARY KEY,data_gzip BLOB,bytes INTEGER)')
    parts, total = [], 0
    index_hash = hashlib.sha256()
    for start in range(0, count, 128):
        rows = [gate.history_row725(i) for i in range(start, min(start + 128, count))]
        for row in rows:
            body = encoded(row)
            total += len(body)
            index_hash.update(hashlib.sha256(body).digest())
        raw = json.dumps(rows, separators=(',', ':')).encode()
        key = hashlib.sha256(raw).hexdigest()
        database.execute('INSERT INTO workspace_parts311 VALUES(?,?,?)', (key, gzip.compress(raw), len(raw)))
        parts.append(key)
    database.commit()
    array = {'$schoolArray311': parts, '$count311': count}
    data = {'monthlyAssessments': array, '_localSync302': {'baseDatabase': {'monthlyAssessments': copy.deepcopy(array)}}}
    seed = {'history725': {'rows': count, 'ordinaryRecordBytes': total,
                           'canonicalRowHashSequenceSha256': index_hash.hexdigest()}}
    return data, seed


class HistoricalStorage725(unittest.TestCase):
    def setUp(self):
        self.db = sqlite3.connect(':memory:')
        self.addCleanup(self.db.close)
        self.data, self.seed = fixture(self.db)

    def verify(self):
        return gate.verify_history_storage725(self.db, self.data, self.seed)

    def replace_page(self, change):
        old = self.data['monthlyAssessments']['$schoolArray311'][0]
        raw = gzip.decompress(self.db.execute('SELECT data_gzip FROM workspace_parts311 WHERE sha256=?', (old,)).fetchone()[0])
        rows = json.loads(raw)
        change(rows)
        raw = json.dumps(rows, separators=(',', ':')).encode()
        key = hashlib.sha256(raw).hexdigest()
        self.db.execute('INSERT INTO workspace_parts311 VALUES(?,?,?)', (key, gzip.compress(raw), len(raw)))
        self.data['monthlyAssessments']['$schoolArray311'][0] = key

    def test_all_fields_and_both_baselines_survive_page_order_changes(self):
        expected = self.verify()
        self.data['monthlyAssessments']['$schoolArray311'].reverse()
        self.assertEqual(self.verify(), expected)
        self.assertTrue(expected['everyOriginalFieldVerified'])
        self.assertTrue(expected['baselineRecordsPreserved'])

    def test_missing_and_unbounded_pages_are_rejected(self):
        self.db.execute('DELETE FROM workspace_parts311 WHERE sha256=?', (self.data['monthlyAssessments']['$schoolArray311'][0],))
        with self.assertRaisesRegex(ValueError, 'missing or unbounded'):
            self.verify()

    def test_corrupted_gzip_length_or_hash_is_rejected(self):
        self.db.execute('UPDATE workspace_parts311 SET bytes=bytes+1')
        with self.assertRaisesRegex(ValueError, 'digest/length'):
            self.verify()

    def test_genuine_record_corruption_cannot_pass_a_new_page_hash(self):
        self.replace_page(lambda rows: rows[0].update(score=999))
        with self.assertRaisesRegex(ValueError, 'field changed'):
            self.verify()

    def test_duplicate_identity_and_missing_record_are_rejected(self):
        self.replace_page(lambda rows: rows.__setitem__(1, copy.deepcopy(rows[0])))
        with self.assertRaisesRegex(ValueError, 'duplicated or replaced'):
            self.verify()

    def test_partial_array_with_plausible_original_count_is_rejected(self):
        self.data['monthlyAssessments']['$schoolArray311'].pop()
        with self.assertRaisesRegex(ValueError, 'complete original'):
            self.verify()

    def test_mutated_school_student_binding_is_rejected(self):
        self.replace_page(lambda rows: rows[0].update(studentId='OTHER-SCHOOL-STUDENT'))
        with self.assertRaisesRegex(ValueError, 'field changed'):
            self.verify()

    def test_baseline_page_loss_is_rejected_even_when_current_is_exact(self):
        self.data['_localSync302']['baseDatabase']['monthlyAssessments']['$schoolArray311'].pop()
        with self.assertRaisesRegex(ValueError, 'complete original'):
            self.verify()

    def test_original_compact_baseline_retains_history_and_rejects_history_patch(self):
        self.data['_localSync302'] = {'basePatch428': {'patch': ['o', [['settings', ['o', [], []]]], []]}}
        self.assertTrue(self.verify()['baselineRecordsPreserved'])
        for patch in (['o', [['monthlyAssessments', ['v', []]]], []], ['o', [], ['monthlyAssessments']], ['v', {}]):
            self.data['_localSync302']['basePatch428']['patch'] = patch
            with self.assertRaisesRegex(ValueError, 'compact remote baseline'):
                self.verify()

    def test_seed_digest_cannot_be_replaced_by_only_count_and_bytes(self):
        self.seed['history725']['canonicalRowHashSequenceSha256'] = '0' * 64
        with self.assertRaisesRegex(ValueError, 'complete original'):
            self.verify()


class HarnessIntegration725(unittest.TestCase):
    def test_original_ui_deadlines_identity_ack_and_document_verifiers_are_unchanged(self):
        original = (gate.ORIGINAL / 'run-first-download724.py').read_text()
        adapted, _ = gate.adapted('run-first-download724.py')
        def functions(text):
            return {node.name: node for node in ast.parse(text).body if isinstance(node, ast.FunctionDef)}
        old, new = functions(original), functions(adapted)
        self.assertEqual(set(old), set(new))
        # Permit only the strict IME read, exact collapsed school-card opener
        # scoped Save geometry helper and737-only observed launcher recovery.
        # Keep ordinary edit fields, ACK predicates,
        # input validation and every other UI/home verifier unchanged in the AST.
        observation = ('    keyboard = shell("dumpsys", "input_method").stdout.decode(errors="replace")\n'
                       '    if "mInputShown=true" in keyboard or "isInputViewShown=true" in keyboard:')
        self.assertEqual(original.count(observation), 1)
        school_opener = '    click("بيانات المدرسة", scroll=4)'
        self.assertEqual(original.count(school_opener), 1)
        school_save = '    click("حفظ بيانات المدرسة", scroll=30, timeout=150)'
        self.assertEqual(original.count(school_save), 1)
        expected_source = (original.replace(observation, '    if observe_ime_visibility734(ADB):')
                           .replace(school_opener, '    open_school_profile734(globals(), scroll=4)')
                           .replace(school_save, '    click_school_save734(globals(), scroll=30, timeout=150)'))
        if json.loads((gate.ROOT / '.github/school725/inputs.json').read_text())['versionCode'] == 737:
            post_read = ('        nodes, text = dump()\n'
                         '        if (value in text if contains else match_text(nodes, value) is not None):')
            self.assertEqual(expected_source.count(post_read), 1)
            expected_source = expected_source.replace(post_read,
                '        nodes, text = dump()\n'
                '        nodes, text = close_pixel_launcher737(globals(), nodes, text,\n'
                '            expected=value, deadline=deadline, release=737)\n'
                '        if (value in text if contains else match_text(nodes, value) is not None):')
        expected = functions(expected_source)
        for name in set(old) - {'snapshot', 'main'}:
            self.assertEqual(ast.dump(expected[name]), ast.dump(new[name]), name)
        old_assertions = [ast.dump(node) for node in ast.walk(old['snapshot']) if isinstance(node, ast.Call)
                          and isinstance(node.func, ast.Name) and node.func.id == 'require']
        new_assertions = [ast.dump(node) for node in ast.walk(new['snapshot']) if isinstance(node, ast.Call)
                          and isinstance(node.func, ast.Name) and node.func.id == 'require']
        self.assertCountEqual(old_assertions, new_assertions)
        self.assertIn('verify_history_storage725(database, data, SEED)', adapted)

    def test_seed_keeps_real_registration_authentication_and_bounded_sql_transactions(self):
        adapted, proof = gate.adapted_seed()
        self.assertIn('history725 = seed_history725(sql, args.rows)', adapted)
        original = (gate.ROOT / gate.APP_PATH / 'Tests/FirstDownload724/seed-server724.py').read_text()
        def guards(text):
            return [ast.dump(node) for node in ast.walk(ast.parse(text)) if isinstance(node, ast.Call)
                    and isinstance(node.func, ast.Name) and node.func.id == 'require']
        before, after = guards(original), guards(adapted)
        for guard in before:
            self.assertIn(guard, after)
        self.assertGreater(len(after), len(before))
        self.assertEqual(proof['ordinaryHistoryRows'], 131072)
        self.assertEqual(proof['ordinaryHistoryMinimumBytes'], 400 * 1024**2)

    def test_preparation_and_runner_adapters_compile_with_exact_original_hooks(self):
        for name in ('prepare-first-download724.py', 'run-first-download724.py'):
            source, proof = gate.adapted(name)
            compile(source, name, 'exec')
            self.assertGreater(len(proof['exactSubstitutions']), 1)
        source, _ = gate.adapted_seed()
        compile(source, 'synthetic-seed725', 'exec')


class FreshNetworkBoundary734(unittest.TestCase):
    """Execute the real adapted setup with the observed install-time network loss."""

    class FirstLaunchReached(Exception):
        pass

    def case(self, *, failed_setup=None, failed_preflight=False, environment=None,
             qemu=b'1', uid=b'0', config=None, seed=None):
        source, _ = gate.adapted('run-first-download724.py')
        functions = {n.name: n for n in ast.parse(source).body if isinstance(n, ast.FunctionDef)}
        events = []
        state = {'connected': True, 'setup_complete': False, 'ui_calls': 0}
        identity = object()

        def adb_factory(path):
            events.append(('identity',))
            return identity

        def run(*arguments, **options):
            if arguments[:3] == ('adb', 'install', '--no-streaming'):
                events.append(('install',))
                if failed_setup == 'install':
                    raise RuntimeError('Synthetic package setup failure.')
                # The failing run passed preflight and then lost network100
                # during package setup, before the application was launched.
                state['connected'] = False
            elif arguments == ('adb', 'logcat', '-c'):
                events.append(('clear-log',))
                if failed_setup == 'clear-log':
                    raise RuntimeError('Synthetic package setup failure.')
                state['setup_complete'] = True
            else:
                raise AssertionError('Unexpected setup command: ' + repr(arguments))
            return SimpleNamespace(returncode=0, stdout=b'', stderr=b'')

        def shell(*arguments, **options):
            if arguments == ('getprop', 'ro.kernel.qemu'):
                return SimpleNamespace(stdout=qemu)
            if arguments == ('id', '-u'):
                return SimpleNamespace(stdout=uid)
            events.append(arguments)
            if arguments[:2] == ('pm', 'clear'):
                return SimpleNamespace(stdout=b'Failure' if failed_setup == 'clear' else b'Success')
            if arguments[:2] == ('wm', 'size') and failed_setup == 'display':
                raise RuntimeError('Synthetic package setup failure.')
            if arguments not in (('pm', 'grant', 'com.alhumairi.schoolmanagement',
                                 'android.permission.POST_NOTIFICATIONS'),
                                ('wm', 'size', '1080x1920'), ('wm', 'density', '240')):
                raise AssertionError('Unexpected setup shell command: ' + repr(arguments))
            return SimpleNamespace(returncode=0, stdout=b'', stderr=b'')

        def preflight(adb):
            self.assertIs(adb, identity)
            events.append(('preflight', state['connected'], state['setup_complete']))
            if failed_preflight:
                raise RuntimeError('Synthetic network preflight failure.')
            state['connected'] = True

        def launch():
            events.append(('launch', state['connected']))
            if not state['connected']:
                raise RuntimeError('Synthetic network was lost during package setup.')
            raise self.FirstLaunchReached()

        def ui(*arguments, **options):
            state['ui_calls'] += 1
            raise AssertionError('UI must remain outside this setup-boundary fixture.')

        settings = {'schoolId': 'SCH-DOWNLOAD', 'endpoint': 'https://school724.test:7464/api/sync',
                    'rows': 16640}
        settings.update(config or {})
        fixture_seed = {'attachmentUtf8Bytes': 1024**3 + 1,
                        'history725': {'rows': 131072, 'ordinaryRecordBytes': 400 * 1024**2 + 1,
                                       'maxStringCharacters': 3200}}
        fixture_seed.update(seed or {})
        env = {'GITHUB_ACTIONS': 'true', 'RUNNER_ENVIRONMENT': 'github-hosted', 'RUNNER_OS': 'Linux'}
        env.update(environment or {})

        class Diagnostics:
            def mkdir(self, **options):
                pass

            def __truediv__(self, name):
                return Path('/synthetic/diagnostics') / name

        # These boundary tests use no ADB, emulator, filesystem or network.
        namespace = {'PROOF': SimpleNamespace(mkdir=lambda **options: None),
                     'DIAGNOSTICS': Diagnostics(),
                     'AdbInspection724': adb_factory, 'prepare_network724': preflight,
                     'os': SimpleNamespace(environ=env), 'CONFIG': settings, 'SEED': fixture_seed,
                     'APP': 'com.alhumairi.schoolmanagement', 'AREA': Path('/synthetic/phone724'),
                     'stage': lambda value: events.append(('stage', value)),
                     'run': run, 'shell': shell, 'launch': launch, 'wait_text': ui}
        exec(compile(ast.Module(body=[functions['require'], functions['main']], type_ignores=[]),
                     '<adapted-production-first-launch>', 'exec'), namespace)
        return SimpleNamespace(run=namespace['main'], events=events, state=state)

    def test_setup_disconnect_is_repaired_before_the_only_first_launch(self):
        case = self.case()
        with self.assertRaises(self.FirstLaunchReached):
            case.run()
        self.assertEqual(case.events, [
            ('identity',), ('stage', 'fresh-apk-login'), ('install',),
            ('pm', 'clear', 'com.alhumairi.schoolmanagement'),
            ('pm', 'grant', 'com.alhumairi.schoolmanagement', 'android.permission.POST_NOTIFICATIONS'),
            ('wm', 'size', '1080x1920'), ('wm', 'density', '240'), ('clear-log',),
            ('preflight', False, True), ('launch', True),
        ])
        self.assertEqual(case.state['ui_calls'], 0)

    def test_setup_errors_stop_before_preflight_or_first_launch(self):
        for failure in ('install', 'clear', 'display', 'clear-log'):
            with self.subTest(failure=failure):
                case = self.case(failed_setup=failure)
                with self.assertRaises(RuntimeError):
                    case.run()
                self.assertEqual(sum(event[0] == 'install' for event in case.events), 1)
                self.assertFalse(any(event[0] in ('preflight', 'launch') for event in case.events))
                self.assertEqual(case.state['ui_calls'], 0)

    def test_network_preflight_failure_stops_before_first_launch_or_ui(self):
        case = self.case(failed_preflight=True)
        with self.assertRaisesRegex(RuntimeError, 'network preflight failure'):
            case.run()
        self.assertEqual(case.events[-1], ('preflight', False, True))
        self.assertEqual(sum(event[0] == 'preflight' for event in case.events), 1)
        self.assertFalse(any(event[0] == 'launch' for event in case.events))
        self.assertEqual(case.state['ui_calls'], 0)

    def test_early_runner_identity_and_fixture_guards_prevent_package_setup(self):
        cases = [
            {'environment': {'GITHUB_ACTIONS': 'false'}},
            {'environment': {'RUNNER_ENVIRONMENT': 'self-hosted'}},
            {'environment': {'RUNNER_OS': 'Windows'}},
            {'qemu': b'0'}, {'uid': b'2000'},
            {'config': {'schoolId': 'OTHER'}}, {'config': {'endpoint': 'https://other.test'}},
            {'config': {'rows': 1}}, {'seed': {'attachmentUtf8Bytes': 1}},
            {'seed': {'history725': {'rows': 1, 'ordinaryRecordBytes': 400 * 1024**2 + 1,
                                     'maxStringCharacters': 3200}}},
        ]
        for options in cases:
            with self.subTest(options=options):
                case = self.case(**options)
                with self.assertRaises(RuntimeError):
                    case.run()
                self.assertEqual(case.events, [('identity',)])
                self.assertEqual(case.state['ui_calls'], 0)


class SchoolEditorOpener734(unittest.TestCase):
    """Exercise the production edit flow against the actually observed summary."""

    def observed_node(self):
        return ET.parse(HERE / 'fixtures/school-profile734-closed.xml').getroot().find('node')

    def test_runtime_dispatch_supplies_the_opener_to_the_adapted_runner(self):
        tree = ast.parse((HERE / 'first-download725.py').read_text())
        main = next(n for n in tree.body if isinstance(n, ast.FunctionDef) and n.name == 'main')
        calls = [n for n in ast.walk(main) if isinstance(n, ast.Call)
                 and isinstance(n.func, ast.Name) and n.func.id == 'exec']
        self.assertEqual(len(calls), 1)
        namespace = calls[0].args[1]
        bindings = {key.value: value for key, value in zip(namespace.keys, namespace.values)}
        self.assertIsInstance(bindings['open_school_profile734'], ast.Name)
        self.assertEqual(bindings['open_school_profile734'].id, 'open_school_profile734')
        self.assertIsInstance(bindings['click_school_save734'], ast.Name)
        self.assertEqual(bindings['click_school_save734'].id, 'click_school_save734')

    def case(self, nodes=None, *, ack=True, tap_error=False, dump_delay=0):
        source, _ = gate.adapted('run-first-download724.py')
        functions = {n.name: n for n in ast.parse(source).body if isinstance(n, ast.FunctionDef)}
        clock = SimpleNamespace(now=0.0)
        clock.monotonic = lambda: clock.now
        clock.time = lambda: 1700000000.0 + clock.now
        clock.sleep = lambda seconds: setattr(clock, 'now', clock.now + seconds)
        state = {'taps': [], 'swipes': 0, 'opened': False, 'inputs': [], 'saves': 0}
        observed = [self.observed_node()] if nodes is None else nodes
        namespace = {'time': clock, 're': re, 'APP': 'com.alhumairi.schoolmanagement',
                     'EDITED_NAME': 'SyntheticSchool734Edited',
                     'open_school_profile734': getattr(gate, 'open_school_profile734', None)}
        names = ('require', 'bounds', 'visible', 'match_text', 'tap', 'swipe', 'click', 'edit_school')
        exec(compile(ast.Module(body=[functions[n] for n in names], type_ignores=[]),
                     '<adapted-production-school-editor>', 'exec'), namespace)

        def shell(*args):
            if args[:2] == ('input', 'tap'):
                state['taps'].append(args)
                if tap_error:
                    raise RuntimeError('Synthetic one-shot tap transport failure.')
                self.assertEqual(args[2:], (538, 891))
                state['opened'] = True
            elif args[:2] == ('input', 'swipe'):
                state['swipes'] += 1
            else:
                raise AssertionError('Unexpected input mutation: ' + repr(args))

        def dump():
            if dump_delay:
                clock.sleep(dump_delay)
            return ([] if state['saves'] else observed), ''

        original_click = namespace['click']

        def click(label, **options):
            if label in ('بيانات المدرسة', '＋ بيانات المدرسة'):
                return original_click(label, **options)
            if label == 'البيانات الأساسية':
                self.assertTrue(state['opened'])
            elif label == 'حفظ بيانات المدرسة':
                self.assertEqual(state['inputs'], [('اسم المدرسة', namespace['EDITED_NAME'])])
                state['saves'] += 1
            else:
                self.assertIn(label, ('إعدادات النظام', 'مركز إعدادات النظام والمدرسة',
                                      'إعدادات المدرسة العامة'))

        def scoped_save(runtime, *, scroll, timeout):
            # This fixture isolates the profile opener. Keep its same one-save
            # recorder; the real geometry helper has its own negative regressions.
            self.assertIs(runtime, namespace)
            self.assertEqual((scroll, timeout), (30, 150))
            return click('حفظ بيانات المدرسة', scroll=scroll, timeout=timeout)

        namespace.update(
            shell=shell, dump=dump, click=click, stage=lambda name: None,
            click_school_save734=scoped_save,
            open_menu=lambda: None,
            safety=lambda: ([], [{'saved': True}] if state['saves'] and ack else []),
            completed_save=lambda saves, before: saves[0] if saves else None,
            input_label=lambda label, value: state['inputs'].append((label, value)),
        )
        return SimpleNamespace(run=namespace['edit_school'], state=state, clock=clock)

    def test_observed_collapsed_school_card_is_opened_once(self):
        case = self.case()
        result = case.run()
        self.assertTrue(result['normalSettingsUi'])
        self.assertEqual(case.state['taps'], [('input', 'tap', 538, 891)])
        self.assertEqual(case.state['swipes'], 0)
        self.assertEqual(case.state['saves'], 1)

    def test_nonactionable_duplicate_label_does_not_replace_the_actionable_card(self):
        descendant = copy.deepcopy(self.observed_node())
        descendant.set('clickable', 'false')
        case = self.case([descendant, self.observed_node()])
        self.assertTrue(case.run()['normalSettingsUi'])
        self.assertEqual(len(case.state['taps']), 1)

    def test_duplicate_actionable_cards_fail_before_any_input(self):
        case = self.case([self.observed_node(), self.observed_node()])
        with self.assertRaisesRegex((RuntimeError, ValueError), 'uniquely'):
            case.run()
        self.assertEqual(case.state['taps'], [])
        self.assertEqual(case.state['inputs'], [])
        self.assertEqual(case.state['saves'], 0)

    def test_disabled_invisible_wrong_package_and_wrong_class_cards_are_rejected(self):
        for key, value in [('enabled', 'false'), ('bounds', '[0,0][0,0]'),
                           ('package', 'other.application'), ('class', 'android.widget.EditText')]:
            with self.subTest(attribute=key):
                node = self.observed_node()
                node.set(key, value)
                case = self.case([node])
                with self.assertRaisesRegex((RuntimeError, ValueError), 'unavailable'):
                    case.run()
                self.assertEqual(case.state['taps'], [])
                self.assertEqual(case.state['swipes'], 4)
                self.assertGreaterEqual(case.clock.now, 30)
                self.assertLess(case.clock.now, 32)

    def test_open_or_substring_labels_are_not_tapped(self):
        for text in ['− بيانات المدرسة', '＋ بيانات المدرسة الإضافية', 'بيانات المدرسة']:
            with self.subTest(label=text):
                node = self.observed_node()
                node.set('text', text)
                case = self.case([node])
                with self.assertRaisesRegex((RuntimeError, ValueError), 'unavailable'):
                    case.run()
                self.assertEqual(case.state['taps'], [])

    def test_a_single_tap_failure_is_not_replayed(self):
        case = self.case(tap_error=True)
        with self.assertRaisesRegex(RuntimeError, 'one-shot tap'):
            case.run()
        self.assertEqual(len(case.state['taps']), 1)
        self.assertEqual(case.state['inputs'], [])
        self.assertEqual(case.state['saves'], 0)

    def test_no_tap_after_the_original_opener_deadline(self):
        case = self.case(dump_delay=31)
        with self.assertRaisesRegex((RuntimeError, ValueError), 'unavailable'):
            case.run()
        self.assertEqual(case.state['taps'], [])
        self.assertEqual(case.state['swipes'], 0)

    def test_existing_durable_ack_is_required_after_one_normal_save(self):
        case = self.case(ack=False)
        with self.assertRaisesRegex(RuntimeError, 'durable save ACK'):
            case.run()
        self.assertEqual(len(case.state['taps']), 1)
        self.assertEqual(case.state['saves'], 1)
        self.assertGreaterEqual(case.clock.now, 600)


class ColdLogin732(unittest.TestCase):
    """Exercise the adapted cold flows with the original UI and ACK predicates."""

    @classmethod
    def setUpClass(cls):
        source, _ = gate.adapted('run-first-download724.py')
        cls.functions = {node.name: node for node in ast.parse(source).body
                         if isinstance(node, ast.FunctionDef)}

    def case(self, phase, *, authenticated=True, ack=True, identity=True,
             fresh_document=True, sqlite=True, late=None):
        clock = SimpleNamespace(now=0.0)
        clock.monotonic = lambda: clock.now
        clock.sleep = lambda seconds: setattr(clock, 'now', clock.now + seconds)
        events, state = [], {'authenticated': False, 'typed': {}, 'in_home': False}
        config = {'username': 'synthetic-manager732', 'password': 'synthetic-password732',
                  'schoolId': 'SCH-COLD732'}
        app = 'com.alhumairi.schoolmanagement'
        name = 'Synthetic school732' if phase == 'cold' else 'Edited synthetic school732'
        generation = 'c' * 32 if fresh_document else 'a' * 32
        previous = {'a' * 32}
        state['generation'] = generation
        # Use the real nested deadline scope without constructing a device.
        # All original UI/home assertions and synthetic input timing remain.
        adb = object.__new__(AdbInspection724)
        adb._caller_deadline = None
        namespace = {'time': clock, 'datetime': datetime, 're': re,
                     'ADB': adb,
                     'APP': app, 'CONFIG': config, 'MANAGER_NAME': 'Synthetic manager732',
                     'INITIAL_NAME': 'Synthetic school732', 'EDITED_NAME': 'Edited synthetic school732',
                     'previous': previous, 'BAD_PHASES': {'prepare-failed', 'sqlite-read-failed'},
                     'PROOF': Path('/synthetic-proof'),
                     'write_json': lambda path, proof: state.update(proof=json.loads(json.dumps(proof))),
                     'guarded_cold_login734': gate.guarded_cold_login734,
                     'observe_ime_visibility734': gate.observe_ime_visibility734}
        names = ('require', 'bounds', 'visible', 'match_text', 'edits', 'observed_login_fields',
                 'reveal_login_fields', 'login_fields', 'wait_text', 'click',
                 'observed_trial_home724', 'timestamp', 'completed_save', 'wait_home')
        exec(compile(ast.Module(body=[self.functions[key] for key in names], type_ignores=[]),
                     '<original-production-ui-helpers>', 'exec'), namespace)

        nodes = []
        for key, label, y in (('username', 'اسم المستخدم', 200),
                              ('password', 'كلمة المرور', 400), ('schoolId', 'رمز المدرسة', 600)):
            nodes.append({'package': app, 'enabled': 'true', 'text': label,
                          'class': 'android.widget.TextView', 'bounds': f'[150,{y-25}][900,{y-5}]'})
            nodes.append({'package': app, 'enabled': 'true', 'text': '', 'resource-id': key,
                          'class': 'android.widget.EditText', 'bounds': f'[150,{y}][900,{y+50}]',
                          'password': 'true' if key == 'password' else 'false'})
        nodes.append({'package': app, 'enabled': 'true', 'text': 'تسجيل الدخول',
                      'class': 'android.widget.Button', 'bounds': '[150,800][900,850]', 'clickable': 'true'})

        def launch():
            if state.get('integrated_phase'):
                self.assertEqual(adb._caller_deadline, 600)
            events.append(('launch',))
            clock.now = 601 if late == 'launch' else clock.now + 5
            # Real failure evidence took 87s to make the cold WebView ready.
            state['form_at'] = clock.now + 86
            state['native_ready_at'] = state['form_at']

        def dump():
            if clock.now < state['form_at']:
                return [], 'Loading the native school'
            if late == 'form' and not state['typed']:
                clock.now = 601
            if state['authenticated']:
                actor = namespace['MANAGER_NAME'] if identity else 'Another manager'
                return [], name + ' ' + actor + ' الرئيسية'
            return nodes, ' '.join(node.get('text', '') for node in nodes)

        def input_text(node, value):
            key = node['resource-id']
            events.append(('input', key))
            self.assertEqual(value, config[key])
            state['typed'][key] = value
            node['text'] = '\u2022' * len(value) if key == 'password' else value
            clock.now += 3
            if late == 'credentials' and len(state['typed']) == 3:
                clock.now = 601

        def tap(node):
            events.append(('tap', node['text']))
            self.assertEqual(node['text'], 'تسجيل الدخول')
            state['authenticated'] = authenticated and state['typed'] == config
            clock.now = 601 if late == 'click' else clock.now + 1

        def safety():
            if state['in_home'] and late == 'home':
                # wait_home entered its loop before the deadline; an I/O read
                # can return later. Its caller must still reject that result.
                clock.now = 601
            current = state['generation']
            startup = [{'phase': 'prepare-begin', 'generation': current,
                        'utc': '2026-12-07T00:00:00+00:00'}]
            if clock.now >= state['native_ready_at']:
                startup.append({'phase': 'readiness-ready', 'generation': current})
            if sqlite:
                startup.append({'phase': 'sqlite-ready', 'generation': current, 'bytes': 355265})
            saves = [{'phase': value, 'seq': '1', 'generation': '4',
                      'at': '2026-12-07T00:00:01+00:00', 'durableWritten': True,
                      'characters': 11051, 'sqliteMs': 340}
                     for value in ('reading-start', 'reading-complete', 'sqlite-committed', 'ack-delivered')]
            return startup, saves if ack else saves[:-1]

        def shell(*command, timeout):
            self.assertLessEqual(timeout, 600 - clock.now)
            if command[:2] == ('input', 'tap'):
                x, y = command[2:]
                target = next(node for node in nodes if node['class'] in
                              ('android.widget.EditText', 'android.widget.Button') and
                              namespace['bounds'](node)[0] <= x <= namespace['bounds'](node)[2] and
                              namespace['bounds'](node)[1] <= y <= namespace['bounds'](node)[3])
                if target['class'] == 'android.widget.Button':
                    tap(target)
                elif clock.now >= state['native_ready_at']:
                    for node in nodes:
                        node['focused'] = 'true' if node is target else 'false'
                    state['focused'] = target
                    state['keyboard'] = True
            elif command[:2] == ('input', 'text'):
                input_text(state['focused'], command[2].replace('%s', ' '))
            elif command == ('input', 'keyevent', 'KEYCODE_DEL'):
                state['focused']['text'] = ''
            elif command == ('input', 'keyevent', 'KEYCODE_BACK'):
                state['keyboard'] = False
            shown = b'true' if state.get('keyboard') else b'false'
            output = (b'Current Input Method Manager state:\n  mInputShown=' + shown + b'\n'
                      b'  mImeTrackerService#History:\n    mLiveEntries: 0 elements\n'
                      b'    mEntries: 0 elements\n')
            return SimpleNamespace(stdout=output, stderr=b'', returncode=0)

        def observe_adb(*command, timeout, check):
            self.assertEqual(command, ('shell', 'dumpsys', 'input_method', '--dump-priority', 'CRITICAL'))
            self.assertTrue(check)
            # Look up shell at call time so existing field-focus/loss and
            # generation-switch tests still observe the actual command path.
            return namespace['shell'](*command[1:], timeout=timeout)

        adb.run = observe_adb
        adb._record = lambda operation, event, **proof: state.setdefault('ime_reports', []).append(
            {'operationCategory': operation, 'event': event, **proof})

        original_wait = namespace['wait_home']

        def wait_home(school, generations, *, timeout):
            events.append(('home', timeout))
            self.assertEqual(school, name)
            self.assertIs(generations, previous)
            state['in_home'] = True
            result = original_wait(school, generations, timeout=timeout)
            state['home_returned'] = True
            return result

        def navigate(runtime, observed_phase, school, *, deadline, expected_document):
            self.assertEqual(adb._caller_deadline, 600)
            events.append(('navigation', deadline))
            self.assertIs(runtime, namespace)
            self.assertEqual((observed_phase, school, expected_document), (phase, name, generation))
            self.assertEqual(deadline, 600)
            clock.now = 601 if late == 'navigation' else clock.now + 10
            return {'returnedHome': True}

        namespace.update(launch=launch, dump=dump, input_text=input_text, tap=tap, shell=shell,
                         safety=safety, wait_home=wait_home, navigate730=navigate)
        body = self.functions['main'].body
        deadline_name, navigation_name = f'navigation_deadline_{phase}730', f'navigation_{phase}730'

        def assigns(node, target):
            return isinstance(node, ast.Assign) and any(isinstance(item, ast.Name) and item.id == target
                                                        for item in node.targets)

        start = next(index for index, node in enumerate(body) if assigns(node, deadline_name))
        finish = next(index for index, node in enumerate(body) if isinstance(node, ast.With)
                      and any(assigns(child, navigation_name) for child in node.body)) + 1
        block = compile(ast.Module(body=body[start:finish], type_ignores=[]), '<adapted-cold-flow>', 'exec')

        def run_block():
            state['integrated_phase'] = True
            with patch('adb_inspection724.time.monotonic', side_effect=clock.monotonic):
                try:
                    exec(block, namespace)
                finally:
                    self.assertIsNone(adb._caller_deadline)

        return SimpleNamespace(run=run_block, namespace=namespace,
                               events=events, state=state, clock=clock, nodes=nodes)

    def test_both_cold_flows_use_normal_credentials_then_original_authenticated_home(self):
        for phase in ('cold', 'reopened'):
            with self.subTest(phase=phase):
                case = self.case(phase)
                case.run()
                self.assertEqual(case.events[:5], [('launch',), ('input', 'schoolId'),
                                 ('input', 'username'), ('input', 'password'), ('tap', 'تسجيل الدخول')])
                result = case.namespace[phase]
                self.assertTrue(result['authenticatedManagerHome'])
                self.assertTrue(result['save']['committed'])
                self.assertTrue(result['save']['ackDelivered'])
                self.assertFalse(result['reusedMountedDocument'])
                self.assertEqual(result['documentGeneration'], 'c' * 32)
                # The original600s also pays for normal tap/keyboard settling:
                # 5s launch +86s readiness +9s input +1s submit +2.8s settling.
                self.assertEqual(case.events[-2][0], 'home')
                self.assertAlmostEqual(case.events[-2][1], 496.2)
                self.assertEqual(case.events[-1], ('navigation', 600))
                self.assertLess(case.clock.now, 600)

    def test_home_cannot_pass_without_authentication_ack_identity_or_native_proof(self):
        for phase in ('cold', 'reopened'):
            for missing in ('authenticated', 'ack', 'identity', 'fresh_document', 'sqlite'):
                with self.subTest(phase=phase, missing=missing):
                    case = self.case(phase, **{missing: False})
                    message = ('original 600 second navigation deadline'
                               if missing in ('fresh_document', 'sqlite') else
                               'authenticated school UI and its durable save ACK')
                    with self.assertRaisesRegex(RuntimeError, message):
                        case.run()
                    self.assertNotIn(phase, case.namespace)
                    self.assertFalse(any(event[0] == 'navigation' for event in case.events))

    def test_a_late_launch_form_entry_click_or_home_cannot_restart_the_budget(self):
        for phase in ('cold', 'reopened'):
            for late in ('launch', 'form', 'credentials', 'click', 'home'):
                with self.subTest(phase=phase, late=late):
                    case = self.case(phase, late=late)
                    with self.assertRaisesRegex(RuntimeError, 'original 600 second navigation deadline'):
                        case.run()
                    self.assertFalse(any(event[0] == 'navigation' for event in case.events))
                    if late == 'home':
                        self.assertTrue(case.state['home_returned'])
                    else:
                        self.assertFalse(any(event[0] == 'home' for event in case.events))

    def test_navigation_cannot_report_success_after_the_same_deadline(self):
        for phase in ('cold', 'reopened'):
            with self.subTest(phase=phase):
                case = self.case(phase, late='navigation')
                with self.assertRaisesRegex(RuntimeError, 'navigation exceeded the original 600 second'):
                    case.run()
                self.assertEqual(case.events[-1], ('navigation', 600))


def large():
    import resource
    started = time.monotonic()
    with tempfile.TemporaryDirectory(prefix='history725-verifier-') as folder:
        path = Path(folder) / 'synthetic-history.db3'
        with sqlite3.connect(path) as database:
            data, seed = fixture(database, 131072)
            result = gate.verify_history_storage725(database, data, seed)
            if result['ordinaryRecordBytes'] <= 400 * 1024**2:
                raise AssertionError('The actual large fixture did not cross400MiB.')
        result.update(hostVerifierOnly=True, androidExecutionTested=False,
                      elapsedSeconds=round(time.monotonic() - started, 3), sqliteBytes=path.stat().st_size,
                      hostPeakRssBytes=resource.getrusage(resource.RUSAGE_SELF).ru_maxrss *
                          (1 if sys.platform == 'darwin' else 1024))
        print(json.dumps(result, sort_keys=True))


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--large', action='store_true')
    args, rest = parser.parse_known_args()
    if args.large:
        large()
    else:
        unittest.main(argv=[sys.argv[0], *rest], verbosity=2)
