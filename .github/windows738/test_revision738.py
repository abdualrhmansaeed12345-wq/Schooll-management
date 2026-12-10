"""Synthetic rejection contracts for package738. Native acceptance remains mandatory."""
import copy
import hashlib
import json
import os
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import patch

import delivery738 as D
import baseline737 as B
import split_delivery as original
from test_delivery737 import evidence as old_evidence


def evidence():
    value = old_evidence()
    pin = B.read_pin()
    value['interim'] = dict(pin, exactInterimVerified=True)
    checks = [{'name': k, 'passed': True, 'exitCode': code, 'expectedExitCode': code}
              for keys, code in [(D.REQUIRED_ZERO_EXIT, 0), (D.REQUIRED_ONE_EXIT, 1)] for k in sorted(keys)]
    checks.extend({'name': name, 'passed': True} for name in D.required_assertions().elements())
    build = value['build']
    build.update(proofType=D.PROOF_TYPE, packageRevision=738, displayVersion='13.10.545', checks=checks,
                 interimInput=value['interim'].copy(), actualCarrier734To737Upgrade=False,
                 actualCarrier734To738Upgrade=True, actualInterim737To738Upgrade=True,
                 limitations=['Synthetic test; no native execution.'])
    previous = build['previousReleaseUpgrade']
    previous.update({k: pin[k] for k in ['release', 'sourceCommit', 'applicationTree', 'run', 'architecture']})
    previous.update(installerSha256=pin['sha256'], beforeClientSha256=pin['clientSha256'],
                    afterClientSha256=value['compiled']['client']['sha256'], rollbackTransactions=1,
                    packageRevision=738)
    value['ui']['packageRevision'] = 738
    value['package']['releaseNumber'] = 738
    value['wizard'].update(expectedRelease=738, afterRelease=dict(Client=738, Sync=738, Setup=738))
    value['interim_wizard'] = copy.deepcopy(value['wizard'])
    value['interim_wizard']['beforeRelease'] = dict(Client=737, Sync=737, Setup=737)
    return value


class Revision(unittest.TestCase):
    def reject(self, data):
        with self.assertRaises(ValueError):
            D.verify_evidence(**data)

    def test_only_app737_and_package738_pair_is_accepted(self):
        D.verify_evidence(**evidence())
        self.assertEqual(len(evidence()['build']['checks']), 152)
        self.assertEqual(len(D.WIZARD_CHECKS), 13)
        self.assertEqual(len(D.REQUIRED_ZERO_EXIT), len(original.REQUIRED_ZERO_EXIT) + 6)
        self.assertEqual(D.REQUIRED_ONE_EXIT, original.REQUIRED_ONE_EXIT)
        for report, name, bad in [
                ('build', 'release', 738), ('build', 'packageRevision', 737),
                ('build', 'actualCarrier734To737Upgrade', True), ('build', 'actualInterim737To738Upgrade', False),
                ('build', 'actualCarrier734To738Upgrade', False), ('build', 'productionSchoolTouched', True),
                ('build', 'proofType', original.PROOF_TYPE), ('build', 'exactPrerequisiteAndSqlFilesPreserved', 1605),
                ('ui', 'release', 738), ('ui', 'packageRevision', 737), ('package', 'releaseNumber', 737),
                ('package', 'releaseNumber', 739), ('package', 'clientVersion', '13.10.546'),
                ('compiled', 'release', 738), ('config', 'versionCode', 738),
                ('config', 'ownerCertificateSha256', '0' * 64), ('config', 'applicationTree', B.read_pin()['applicationTree'])]:
            with self.subTest(report=report, name=name, bad=bad):
                data = evidence()
                data[report][name] = bad
                self.reject(data)

    def test_previous_installation_must_be_pinned_f7_and_new_bytes_must_differ(self):
        for key, bad in [('release', 734), ('run', 48476844973), ('sourceCommit', '0' * 40),
                         ('applicationTree', B.C.APPLICATION_TREE), ('installerSha256', '0' * 64),
                         ('beforeClientSha256', '0' * 64), ('afterClientSha256', '0' * 64),
                         ('packageRevision', 737), ('serviceRemainsUnapproved', False), ('idempotent', False),
                         ('rollbackTransactions', 0), ('rollbackTransactions', 2), ('rollbackTransactions', True),
                         ('exactUnmanagedFilesPreserved', 4)]:
            with self.subTest(key=key):
                data = evidence()
                data['build']['previousReleaseUpgrade'][key] = bad
                self.reject(data)
        data = evidence()
        data['interim']['artifactId'] = data['build']['interimInput']['artifactId'] = 1
        self.reject(data)
        data = evidence()
        same = B.read_pin()['clientSha256']
        data['build']['previousReleaseUpgrade']['afterClientSha256'] = same
        data['ui']['clientSha256'] = data['compiled']['client']['sha256'] = same
        data['package']['sourceInputs'][B.CLIENT] = same
        self.reject(data)

    def test_every_single_native_check_is_required_with_multiplicity(self):
        data = evidence()
        rows = data['build']['checks']
        for i in range(len(rows)):
            with self.subTest(check=rows[i]['name']):
                row = rows.pop(i)
                self.reject(data)
                rows.insert(i, row)
        rows.append(rows[0].copy())
        self.reject(data)
        for key in ['exitCode', 'expectedExitCode', 'passed']:
            data = evidence()
            data['build']['checks'][0][key] = False
            self.reject(data)

    def test_each_gui_must_be_independent_and_bound_to_actual_final_bytes(self):
        for name in ['wizard', 'interim_wizard']:
            for key, bad in [('checks', D.WIZARD_CHECKS[:-1]), ('actualWindowsGui', False),
                             ('actualFileTransactions', False), ('installerSha256', '2' * 64),
                             ('expectedRelease', 737), ('afterRelease', dict(Client=738, Setup=737, Sync=738)),
                             ('actualApprovedRunningSchool', True), ('actualSchoolData', True),
                             ('preservedUnmanagedFiles', 2)]:
                with self.subTest(report=name, key=key):
                    data = evidence()
                    data[name][key] = bad
                    self.reject(data)
        data = evidence()
        data['interim_wizard'] = data['wizard']
        self.reject(data)

    def test_final_cli_binds_proofs_and_splits_only_exact_bytes(self):
        data = evidence()
        payload = b'synthetic distribution bytes'
        digest = hashlib.sha256(payload).hexdigest()
        for name in ['wizard', 'interim_wizard']:
            data[name]['installerSha256'] = digest
        data['package']['sha256'] = digest
        names = {'WINDOWS737_BUILD.json': 'build', 'DESKTOP737_UI.json': 'ui',
                 'COMPILED_COMPONENTS737.json': 'compiled', 'FULL_PACKAGE_BUILD462.json': 'package',
                 'CARRIER734_INPUTS737.json': 'carrier', 'UPGRADE_WIZARD736.json': 'wizard',
                 'INTERIM737_INPUTS.json': 'interim', D.SECOND_GUI: 'interim_wizard'}
        with tempfile.TemporaryDirectory() as td:
            folder = Path(td)
            reports = folder / 'Reports'
            (reports / 'Interim737').mkdir(parents=True)
            for path, name in names.items():
                (reports / path).write_text(json.dumps(data[name]))
            (reports / 'UPGRADE_WIZARD737_ADAPTER.json').write_text('{"synthetic":true}')
            exe = folder / D.EXE_NAME
            argv = ['delivery738.py', '--directory', td, '--source', data['subject']['sourceCommit'],
                    '--application-tree', B.C.APPLICATION_TREE, '--architecture', 'x64', '--run', '24680']
            with patch.object(sys, 'argv', argv), patch.object(B.C, 'read_pin', return_value=data['pin']), \
                 patch.dict(os.environ, GITHUB_OUTPUT=''), patch('builtins.print'):
                exe.write_bytes(b'wrong')
                with self.assertRaises(ValueError):
                    D.main()
                self.assertFalse((folder / 'Parts').exists())
                exe.write_bytes(payload)
                D.main()
            result = json.loads((folder / 'WINDOWS738_DELIVERY.json').read_bytes())
            self.assertEqual((result['release'], result['packageRevision']), (737, 738))
            self.assertEqual(result['nativeCheckCount'], 152)
            self.assertEqual({r['filename'] for r in result['proofFiles']},
                             set(names) | {'UPGRADE_WIZARD737_ADAPTER.json'})
            self.assertEqual((folder / 'Parts' / (D.EXE_NAME + '.part00')).read_bytes(), payload)
            self.assertEqual((folder / 'SHA256SUMS.txt').read_bytes(), (digest + '  ' + D.EXE_NAME + '\n').encode())

    def test_separate_trigger_keeps_all_prerequisites_without_changing_application(self):
        workflow = (B.HERE.parent / 'workflows/school738-windows.yml').read_text()
        for token in ["branches: ['build/738-windows-*']", 'needs: [contract, regression, browser, sync]',
                      "github.repository_id == '1489506690'", 'runs-on: windows-2025', 'SCHOOL_ARCH: x64',
                      'school725-native.yml', 'school730-stability.yml', 'school730-sync.yml',
                      '.github/school737/run-source-gate.py', '.github/windows737/carrier737.py retrieve',
                      '.github/windows738/baseline737.py retrieve', '.github/windows738/test_baseline737.py',
                      '.github/windows738/test_revision738.py', '.github/windows737/test-script-syntax.ps1',
                      '.github/windows737/build.ps1 -PackageRevision 738',
                      '.github/windows737/desktop-smoke.ps1 -PackageRevision 738', '.github/windows738/delivery738.py',
                      'SchoolSetup-737-r738-x64.exe', 'WINDOWS738_DELIVERY.json']:
            self.assertIn(token, workflow)
        self.assertNotIn('continue-on-error', workflow)
        self.assertNotIn('build/737-windows-', workflow)
        build = (B.C.HERE / 'build.ps1').read_text()
        for token in ['$releaseCode -ne 737', "$expectedVersion -cne '13.10.545'", '$candidate,([string]$PackageRevision)',
                      "'wizard737f7-extract' $previousDownload", "'wizard734-extract' $original",
                      "$root,$candidate,$wizardFixture,$reports,'738'", "$root,$candidate,$interimFixture,$interimReports,'738'",
                      "CheckInterim738 $directory 'CLI737'", "CheckInterim738 $interimFixture 'GUI737'",
                      'CheckComponents725 $interimFixture', 'CheckComponents725 $directory']:
            self.assertIn(token, build)


if __name__ == '__main__':
    unittest.main()
