"""Bounded contracts for737 source/HTTP orchestration, without native claims."""
from __future__ import annotations
import importlib.util
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest

sys.dont_write_bytecode = True
HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
CONFIG = json.loads((ROOT / '.github/school725/inputs.json').read_text(encoding='utf-8'))
APP = ROOT / CONFIG['applicationPath']


def load(name, filename):
    spec = importlib.util.spec_from_file_location(name, HERE / filename)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


WIRE = load('http_wire737_contract', 'http-wire737.py')
GATE = load('source_gate737_contract', 'run-source-gate.py')


class Http737Contracts(unittest.TestCase):
    def test_actor_adapter_keeps_http_sql_retry_and_atomic_rejection_checks(self):
        original, adapted, proof = WIRE.adapted_source(APP)
        compile(adapted, str(original), 'exec')
        for marker in (' hash-bound durable Applied receipts', ' exact retry does not duplicate',
                       ' second device obtains committed revision', ' second device exact ',
                       ' rejection keeps revision unchanged', ' rejection has no business effect ',
                       ' exact Failed receipt', ' original payload hash '):
            self.assertIn(marker, adapted)
        self.assertIn("request = {**submit_auth737,'action':'sync_push','operations':operations}", adapted)
        self.assertIn("api(enabled,{**auth,'installationId':second,'deviceId':second,'action':'pull'})", adapted)
        self.assertFalse(proof['applicationOrServerSourceModified'])

    def test_a_changed_original_actor_fixture_cannot_silently_remove_the_scoped_gate(self):
        with tempfile.TemporaryDirectory() as temp:
            app = Path(temp)
            runner = app / 'Tests/RegistrationSync510/http510.py'
            runner.parent.mkdir(parents=True)
            text = (APP / 'Tests/RegistrationSync510/http510.py').read_text(encoding='utf-8')
            runner.write_text(text.replace("            request = {**auth,'action':'sync_push','operations':operations}\n", ''), encoding='utf-8')
            with self.assertRaisesRegex(ValueError, 'contract changed'):
                WIRE.adapted_source(app)

    def test_actual_frozen_application_generates_all_positive_negative_and_scoped_packets(self):
        with tempfile.TemporaryDirectory() as temp:
            path = Path(temp) / 'private-synthetic737.json'
            result = subprocess.run(['node', str(HERE / 'http-fixtures737.cjs'), str(path)], cwd=ROOT,
                                    text=True, capture_output=True, timeout=120)
            self.assertEqual(result.returncode, 0, result.stderr)
            fixture = json.loads(path.read_text(encoding='utf-8'))
            cases = fixture['cases']
            self.assertEqual((len(cases), sum(case['accepted'] for case in cases)), (16, 6))
            self.assertTrue(fixture['syntheticOnly'])
            self.assertEqual(len({case['name'] for case in cases}), len(cases))
            for case in cases:
                self.assertTrue(case['input']['changes'])
                self.assertIn(['v12', 'journalEntries'], case['verifyTables'])
                self.assertIn(['v12', 'journalLines'], case['verifyTables'])
            scoped = next(case for case in cases if case.get('actorId737'))
            self.assertFalse(scoped['accepted'])
            self.assertNotEqual(scoped['actorId737'], scoped['input']['before']['users'][0]['id'])
            self.assertEqual(scoped['input']['actor']['roleTemplateScope']['branchIds'], ['BR1'])
            self.assertFalse(scoped['input']['actor']['isFullAdmin'])
            for suffix in ('unverified-source', 'missing-effects', 'malformed-collection'):
                case = next(case for case in cases if case['name'].endswith('extension-only-' + suffix))
                self.assertFalse(case['accepted'])
                self.assertTrue(all(change['path'][:2] == ['v12', 'studentCreditApplications326']
                                    for change in case['input']['changes']))

    def test_source_gate_uses_every737_test_and_cannot_accept_a_skip_as_a_pass(self):
        tests, _ = GATE.focused_selection(CONFIG)
        self.assertIn('Tests/Accounting737/transport-credit737.test.cjs', tests)
        self.assertIn('Tests/Accounting737/transport-completeness737.test.cjs', tests)
        summary = '# tests 516\n# pass 516\n# fail 0\n# cancelled 0\n# skipped 0\n# todo 0\n'
        self.assertEqual(GATE.tap_totals(summary)['pass'], 516)
        for bad in (summary.replace('# skipped 0', '# skipped 1'),
                    summary.replace('# pass 516', '# pass 515'),
                    summary.replace('# tests 516', '# tests 0')):
            with self.assertRaises(ValueError):
                GATE.tap_totals(bad)


if __name__ == '__main__':
    unittest.main()
