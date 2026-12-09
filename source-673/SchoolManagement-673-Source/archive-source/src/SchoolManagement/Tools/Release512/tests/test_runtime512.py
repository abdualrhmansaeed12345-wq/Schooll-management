import argparse
import importlib.util
import json
from pathlib import Path
import tempfile
import unittest

spec = importlib.util.spec_from_file_location('runtime512_proof', Path(__file__).resolve().parents[3] / 'ci/runtime512-proof.py')
proof = importlib.util.module_from_spec(spec)
spec.loader.exec_module(proof)


class RuntimeAcceptanceBinding(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.root = Path(self.temp.name)
        self.backend = self.root / 'Backend'
        self.backend.mkdir()
        for name in ('SchoolManagement.SyncApi', 'SchoolManagement.SyncApi.dll', 'SchoolManagement.SyncApi.pdb', 'independent-runtime.dat'):
            (self.backend / name).write_bytes(('SYNTHETIC ' + name).encode())
        self.counts = {'auth':221, 'staff':80, 'transport':97, 'academic':2, 'registration':3, 'audit':314, 'profiles':2, 'transport_repair':2}
        self.config = self.write('counts.json', {'release':512, 'http':self.counts, 'discountHttp':2})
        self.args = argparse.Namespace(command='capture', backend=self.backend, source_commit='a'*40)
        capture = proof.run(self.args)
        self.args.capture = self.write('capture.json', capture)
        self.args.command = 'verify'
        self.args.counts = self.config
        self.args.relocation = None
        for name,count in self.counts.items():
            report = {'version':512 if name in ('profiles','transport_repair') else 510, 'passed':count, 'failures':[], 'processesStopped':True,
                      'realPostgreSQL':True, 'realHttp':True, 'syntheticOnly':True,
                      'serverSha256':proof.sha(self.backend/'SchoolManagement.SyncApi'),
                      'serverAssemblySha256':proof.sha(self.backend/'SchoolManagement.SyncApi.dll'),
                      'baselineServerAssemblySha256':'c'*64,
                      'checks':[{'name':name+' synthetic '+str(i), 'passed':True} for i in range(count)]}
            setattr(self.args,name,self.write(name+'.json',report))
        report = dict(report, version=511, passed=2, baselineServerAssemblySha256='d'*64,
                      baselineSourceCommit='58f06fca7ee7884c34a320182d96733cb7b0050a',
                      baseline510DiscountRejected=True, originalOperationBytesPreserved=True,
                      sameOperationAcceptedAfterUpgrade=True, duplicateRetryHasSingleEffect=True,
                      secondDevicePullVerified=True,
                      checks=[{'name':'discount synthetic '+str(i),'passed':True} for i in range(2)])
        self.args.discount = self.write('discount.json', report)

    def tearDown(self):
        self.temp.cleanup()

    def write(self, name, value):
        target = self.root / name
        target.write_text(json.dumps(value))
        return target

    def change_report(self, suite, mutate):
        path = getattr(self.args,suite)
        value = json.loads(path.read_text())
        mutate(value)
        path.write_text(json.dumps(value))

    def test_all_nine_suites_and_every_runtime_file_bound(self):
        result = proof.run(self.args)
        self.assertEqual(result['httpChecksVerified'], sum(self.counts.values())+2)
        self.assertEqual(set(result['acceptanceReports']),set(self.counts)|{'discount'})
        self.assertEqual(result['runtimeFileCount'],4)
        self.assertTrue(result['allPublishedFilesUnchanged'])

    def test_unrelated_runtime_file_change_rejected(self):
        (self.backend/'independent-runtime.dat').write_bytes(b'changed')
        with self.assertRaisesRegex(ValueError,'file set/bytes changed'): proof.run(self.args)

    def test_added_file_rejected(self):
        (self.backend/'extra.runtime').write_bytes(b'new')
        with self.assertRaisesRegex(ValueError,'file set/bytes changed'): proof.run(self.args)

    def test_removed_debug_symbol_rejected(self):
        (self.backend/'SchoolManagement.SyncApi.pdb').unlink()
        with self.assertRaisesRegex(ValueError,'file set/bytes changed'): proof.run(self.args)

    def test_false_individual_pass_cannot_hide_behind_total(self):
        self.change_report('academic',lambda r:r['checks'][0].update(passed=False))
        with self.assertRaisesRegex(ValueError,'individual checks'): proof.run(self.args)

    def test_partial_suite_rejected(self):
        self.change_report('registration',lambda r:r['checks'].pop())
        with self.assertRaisesRegex(ValueError,'individual checks'): proof.run(self.args)

    def test_other_backend_report_rejected(self):
        self.change_report('audit',lambda r:r.update(serverAssemblySha256='b'*64))
        with self.assertRaisesRegex(ValueError,'assembly mismatch'): proof.run(self.args)

    def test_unstopped_process_report_rejected(self):
        self.change_report('auth',lambda r:r.update(processesStopped=False))
        with self.assertRaisesRegex(ValueError,'failed/incomplete'): proof.run(self.args)

    def test_other_source_capture_rejected(self):
        self.args.source_commit='b'*40
        with self.assertRaisesRegex(ValueError,'source commit mismatch'): proof.run(self.args)

    def test_unfinalized_counts_rejected(self):
        self.counts['academic']=None
        self.write('counts.json',{'release':512,'http':self.counts})
        with self.assertRaisesRegex(ValueError,'not finalized'): proof.run(self.args)

    def test_missing_new_suite_in_config_rejected(self):
        del self.counts['registration']
        self.write('counts.json',{'release':512,'http':self.counts})
        with self.assertRaisesRegex(ValueError,'eight named'): proof.run(self.args)

    def test_original_auth_gate_cannot_be_reduced(self):
        self.counts['auth']=220
        self.write('counts.json',{'release':512,'http':self.counts})
        with self.assertRaisesRegex(ValueError,'Established'): proof.run(self.args)

    def test_no_baseline_upgrade_proof_rejected(self):
        self.change_report('academic',lambda r:r.update(baselineServerAssemblySha256=None))
        with self.assertRaisesRegex(ValueError,'upgrade proof is missing'): proof.run(self.args)

    def test_mismatched_baseline_between_suites_rejected(self):
        self.change_report('registration',lambda r:r.update(baselineServerAssemblySha256='d'*64))
        with self.assertRaisesRegex(ValueError,'different baseline'): proof.run(self.args)

    def test_discount_suite_version_is_distinct(self):
        self.change_report('discount',lambda r:r.update(version=510))
        with self.assertRaisesRegex(ValueError,'version mismatch'): proof.run(self.args)

    def test_discount_original_baseline_is_distinct(self):
        self.change_report('discount',lambda r:r.update(baselineServerAssemblySha256=proof.sha(self.backend/'SchoolManagement.SyncApi.dll')))
        with self.assertRaisesRegex(ValueError,'original510 upgrade proof'): proof.run(self.args)

    def test_discount_original_source_identity_required(self):
        self.change_report('discount',lambda r:r.update(baselineSourceCommit='a'*40))
        with self.assertRaisesRegex(ValueError,'original510 upgrade proof'): proof.run(self.args)

    def test_discount_original_operation_bytes_required(self):
        self.change_report('discount',lambda r:r.update(originalOperationBytesPreserved=False))
        with self.assertRaisesRegex(ValueError,'retry proof'): proof.run(self.args)

    def test_discount_second_device_pull_required(self):
        self.change_report('discount',lambda r:r.update(secondDevicePullVerified=False))
        with self.assertRaisesRegex(ValueError,'retry proof'): proof.run(self.args)

    def test_discount_count_cannot_be_omitted(self):
        self.write('counts.json',{'release':512,'http':self.counts})
        with self.assertRaisesRegex(ValueError,'Discount HTTP acceptance'): proof.run(self.args)


if __name__ == '__main__':
    unittest.main()
