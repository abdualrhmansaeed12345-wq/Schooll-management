"""Bounded contracts for737 source/HTTP orchestration, without native claims."""
from __future__ import annotations
import importlib.util
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import textwrap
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
        self.assertIn('authorizationProofs737', adapted)
        self.assertIn("result.get('code')=='FULL_ADMIN_REQUIRED'", adapted)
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
            self.assertEqual(scoped['name'], WIRE.ADMISSION_CASE737)
            self.assertEqual(scoped['expectedAdmission737'], {'httpStatus': 403, 'code': 'FULL_ADMIN_REQUIRED'})
            self.assertEqual(len(WIRE.split_cases737(fixture)[0]), 15)
            for suffix in ('unverified-source', 'missing-effects', 'malformed-collection'):
                case = next(case for case in cases if case['name'].endswith('extension-only-' + suffix))
                self.assertFalse(case['accepted'])
                self.assertTrue(all(change['path'][:2] == ['v12', 'studentCreditApplications326']
                                    for change in case['input']['changes']))

    def test_actual_admission_branch_checks_retry_receipts_revision_and_financial_projection(self):
        branch = textwrap.dedent(WIRE.ADMISSION_BRANCH737).replace('elif ', 'if ', 1)
        for fault in (None, 'wrong-code', 'ack', 'retry', 'receipt', 'missing-notfound', 'wrong-operation-id', 'notfound-revision', 'revision', 'operation', 'projection'):
            with self.subTest(fault=fault):
                database = {'invoices': [{'id': 'INV737', 'paid': 5000}]}
                def api(_url, request):
                    if request['action'] == 'sync_push':
                        self.assertEqual(request['username'], 'restricted')
                        return 403, {'ok': False, 'code': 'LOGIN_FAILED' if fault == 'retry' else 'FULL_ADMIN_REQUIRED'}
                    self.assertEqual(request['username'], 'administrator')
                    if request['action'] == 'sync_status':
                        records = [{'operationId': 'OP737', 'status': 'NotFound'}]
                        if fault == 'receipt':
                            records[0]['status'] = 'Failed'
                        elif fault == 'missing-notfound':
                            records = []
                        elif fault == 'wrong-operation-id':
                            records[0]['operationId'] = 'OTHER737'
                        elif fault == 'notfound-revision':
                            records[0]['revision'] = 1
                        return 200, {'ok': True, 'serverRevision': 0, 'operations': records}
                    view = {'invoices': [{'id': 'INV737', 'paid': 0}]} if fault == 'projection' else database
                    return 200, {'ok': True, 'revision': 0, 'database': view}
                def sql(query):
                    return '1' if (fault == 'revision' and 'current_revision' in query
                                   or fault == 'operation' and 'native_operations' in query) else '0'
                def check(name, condition, detail=None):
                    if not condition:
                        raise AssertionError(name)
                result = {'ok': False, 'code': 'LOGIN_FAILED' if fault == 'wrong-code' else 'FULL_ADMIN_REQUIRED'}
                if fault == 'ack':
                    result['acknowledgedOperationIds'] = ['OP737']
                env = {'name': 'CURRENT synthetic737', 'status': 403, 'result': result,
                       'enabled': 'owned-synthetic-api', 'school_id': 'SYNTHETIC737',
                       'auth': {'username': 'administrator'}, 'request': {'action': 'sync_push', 'username': 'restricted'},
                       'case': {'expectedAdmission737': {'httpStatus': 403, 'code': 'FULL_ADMIN_REQUIRED'},
                                'actorId737': 'ACTOR737', 'input': {'before': database}, 'verifyTables': [['invoices']]},
                       'ids': ['OP737'], 'operations': [{'payloadHash': 'synthetic-hash'}],
                       'admission_proofs737': [], 'api': api, 'sql': sql, 'check': check}
                if fault:
                    with self.assertRaises(AssertionError):
                        exec(branch, env)
                else:
                    exec(branch, env)
                    self.assertTrue(env['admission_proofs737'][0]['outerAuthorizationDenied'])
                    self.assertFalse(env['admission_proofs737'][0]['internalBranchReplayReached'])

    def test_authorization_proof_is_separate_and_cannot_drop_a_business_case(self):
        cases = [{'name': 'synthetic-business-' + str(i), 'accepted': i < 6} for i in range(15)]
        scoped = {'name': WIRE.ADMISSION_CASE737, 'accepted': False, 'actorId737': 'ACTOR737',
                  'expectedAdmission737': {'httpStatus': 403, 'code': 'FULL_ADMIN_REQUIRED'},
                  'input': {'actor': {'isFullAdmin': False}}, 'verifyTables': [['invoices']]}
        fixture = {'cases': cases + [scoped]}
        name = 'CURRENT ' + scoped['name']
        proof = {'name': name, 'actorId': 'ACTOR737', 'httpStatus': 403, 'code': 'FULL_ADMIN_REQUIRED',
                 'operationIds': ['OP737'], 'payloadHashes': ['synthetic-hash'],
                 'outerAuthorizationDenied': True, 'internalBranchReplayReached': False,
                 'noReceiptPersisted': True, 'exactRetryDenied': True, 'unchangedRevision': True, 'unchangedProjection': True}
        checks = [{'name': name + suffix, 'passed': True} for suffix in WIRE.ADMISSION_CHECKS737]
        checks.append({'name': name + ' authorization rejection has no business effect invoices', 'passed': True})
        report = {'checks': checks, 'authorizationProofs737': [proof]}
        with tempfile.TemporaryDirectory() as temp:
            full, business = Path(temp) / 'all.json', Path(temp) / 'business.json'
            full.write_text(json.dumps(fixture), encoding='utf-8')
            def verify_business(_report, path):
                self.assertEqual(json.loads(Path(path).read_text())['cases'], cases)
                return {'businessCasesVerified': 15}
            result = WIRE.verify_report737(report, full, business, verify_business)
            self.assertEqual(result['totalCasesVerified'], 16)
            self.assertEqual(result['businessCasesVerified'], 15)
            self.assertEqual(result['authorizationCasesVerified'], 1)
            self.assertEqual(json.loads(full.read_text()), fixture)
            for changed in ({'cases': fixture['cases'][:-1]}, {'cases': fixture['cases'] + [scoped]}):
                with self.assertRaises(ValueError):
                    WIRE.split_cases737(changed)
            for field, wrong in (('internalBranchReplayReached', True), ('noReceiptPersisted', False), ('code', 'LOGIN_FAILED')):
                bad = {**report, 'authorizationProofs737': [{**proof, field: wrong}]}
                with self.assertRaises(ValueError):
                    WIRE.verify_report737(bad, full, business, verify_business)
            for omitted in checks:
                with self.assertRaises(ValueError):
                    WIRE.verify_report737({**report, 'checks': [row for row in checks if row is not omitted]}, full, business, verify_business)

    def test_source_gate_uses_every737_test_and_cannot_accept_a_skip_as_a_pass(self):
        historical = json.loads((GATE.ROOT / 'VALIDATION737.json').read_text(encoding='utf-8'))
        tests, _ = GATE.focused_selection({**CONFIG, 'applicationTree': historical['applicationTree']})
        if CONFIG['applicationTree'] != historical['applicationTree']:
            with self.assertRaises(ValueError):
                GATE.focused_selection(CONFIG)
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
