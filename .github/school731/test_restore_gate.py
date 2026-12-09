"""Fail-closed report tests; these do not substitute for native/HTTP execution."""
import copy
import importlib.util
from pathlib import Path
import tempfile
import unittest

SPEC = importlib.util.spec_from_file_location('restore731', Path(__file__).with_name('verify_restore.py'))
gate = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(gate)


class RestoreReportGuards(unittest.TestCase):
    def setUp(self):
        self.arguments = ('a' * 64, 'b' * 64, 'c' * 40, 'd' * 40)
        self.report = {
            'completed': True, 'syntheticOnly': True, 'realHttp': True,
            'realPostgreSQL': True, 'realSqlite': True, 'processesStopped': True, 'privateFixtureRemoved': True,
            'sourceCommit': self.arguments[2], 'applicationTree': self.arguments[3],
            'serverSha256': self.arguments[0], 'serverAssemblySha256': self.arguments[1],
            'verifierSha256': gate.sha(gate.__file__),
            'runtimeBeforeSha256': '1' * 64, 'runtimeAfterSha256': '1' * 64,
            'originalArchiveSha256': '2' * 64, 'originalArchiveAfterSha256': '2' * 64,
            'originalOutboxSha256': '3' * 64, 'originalOutboxAfterSha256': '3' * 64,
            'nativeOriginalOperations': 2, 'serverOldOperationRows': 0,
            'fullMachineMigrationTested': False, 'physicalVpnTested': False,
            'tlsTested': False, 'clientAuthorityRebindingTested': False,
            'checks': [{'name': name, 'passed': True} for name in sorted(gate.REQUIRED)],
            'failures': [],
        }

    def verify(self, report):
        return gate.validate_report(report, *self.arguments)

    def test_all_required_evidence_accepts(self):
        self.assertIs(self.verify(self.report), self.report)

    def test_each_missing_scenario_is_incomplete(self):
        for name in gate.REQUIRED:
            with self.subTest(name=name):
                report = copy.deepcopy(self.report)
                report['checks'] = [row for row in report['checks'] if row['name'] != name]
                with self.assertRaisesRegex(ValueError, 'acceptance check'):
                    self.verify(report)

    def test_each_boundary_and_cleanup_must_really_complete(self):
        for name in ('completed', 'syntheticOnly', 'realHttp', 'realPostgreSQL', 'realSqlite', 'processesStopped', 'privateFixtureRemoved'):
            for value in (False, None, 'true', 1):
                with self.subTest(name=name, value=value):
                    with self.assertRaisesRegex(ValueError, 'real boundaries'):
                        self.verify(self.report | {name: value})

    def test_different_source_or_runtime_cannot_satisfy_release(self):
        for name in ('sourceCommit', 'applicationTree', 'serverSha256', 'serverAssemblySha256', 'verifierSha256'):
            with self.subTest(name=name):
                with self.assertRaisesRegex(ValueError, 'release input'):
                    self.verify(self.report | {name: 'f' * len(self.report[name])})

    def test_runtime_archive_and_original_outbox_are_immutable(self):
        for first, second in (('runtimeBeforeSha256', 'runtimeAfterSha256'),
                              ('originalArchiveSha256', 'originalArchiveAfterSha256'),
                              ('originalOutboxSha256', 'originalOutboxAfterSha256')):
            with self.subTest(first=first):
                with self.assertRaisesRegex(ValueError, 'immutable input'):
                    self.verify(self.report | {second: '9' * 64})
                with self.assertRaisesRegex(ValueError, 'immutable input'):
                    self.verify(self.report | {first: '', second: ''})

    def test_old_operations_must_stay_original_and_not_become_server_acks(self):
        for changed in ({'nativeOriginalOperations': 0}, {'serverOldOperationRows': 2}):
            with self.subTest(changed=changed):
                with self.assertRaisesRegex(ValueError, 'original operations'):
                    self.verify(self.report | changed)

    def test_loopback_does_not_claim_vpn_tls_or_host_conversion(self):
        for name in ('fullMachineMigrationTested', 'physicalVpnTested', 'tlsTested', 'clientAuthorityRebindingTested'):
            for value in (True, None):
                with self.subTest(name=name, value=value):
                    with self.assertRaisesRegex(ValueError, 'scope'):
                        self.verify(self.report | {name: value})

    def test_failure_or_partial_check_cannot_hide_behind_required_names(self):
        for changed in ({'failures': [{'message': 'fixture failed'}]},
                        {'checks': self.report['checks'] + [{'name': 'other check', 'passed': False}]},
                        {'checks': self.report['checks'] + [None]}, {'checks': []}):
            with self.subTest(changed=changed):
                with self.assertRaisesRegex(ValueError, 'acceptance check'):
                    self.verify(self.report | changed)

    def test_inventory_detects_any_published_file_change(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            (root / 'api').write_bytes(b'published')
            (root / 'rules').mkdir()
            rules = root / 'rules/source.js'
            rules.write_bytes(b'original')
            before = gate.json_sha(gate.inventory(root))
            rules.write_bytes(b'changed')
            self.assertNotEqual(before, gate.json_sha(gate.inventory(root)))


if __name__ == '__main__':
    unittest.main()
