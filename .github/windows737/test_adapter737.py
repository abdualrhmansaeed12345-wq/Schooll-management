"""Offline rejection and orchestration checks; no test here executes Windows."""
import copy
import hashlib
import json
from pathlib import Path
import re
import tempfile
import unittest
from unittest import mock

import carrier737 as C
import split_delivery as D
import upgrade_wizard737 as U


def config():
    return dict(repository=C.REPOSITORY, applicationId=C.APPLICATION_ID,
                applicationTree=C.APPLICATION_TREE, ownerCertificateSha256=C.OWNER_CERTIFICATE,
                versionCode=737, versionName='13.10.545')


def original_proof():
    return dict(proofType='windows735-from-verified734-carrier-v1', **C.ORIGIN,
                exactCarrierVerified=True, historicalAcceptanceRecordedOnly=True,
                original722UpgradeRetested=False, original732UpgradeRetested=False,
                release735Accepted=False, payloadVerification={'installerExecuted':False})


class FrozenCarrierAdapter(unittest.TestCase):
    def test_exact_source_original_identity_and_x64_are_mandatory(self):
        self.assertEqual(C.checked_config(config()), config())
        for key, value in [('repository','abdualr/Schoolmanagement'),
                           ('applicationId','com.example.school'),
                           ('applicationTree','a'*40),('ownerCertificateSha256','b'*64),
                           ('versionCode',735),('versionCode','737'),('versionCode',True),
                           ('versionName','13.10.543')]:
            with self.subTest(key=key,value=value):
                wrong=config();wrong[key]=value
                with self.assertRaises(ValueError):C.checked_config(wrong)
        for key in config():
            wrong=config();del wrong[key]
            with self.subTest(missing=key),self.assertRaises(ValueError):C.checked_config(wrong)
        for architecture in ['x86','arm64','X64',None]:
            with self.subTest(architecture=architecture),self.assertRaises(ValueError):
                C.checked_config(config(),architecture)

    def test_legacy_contract_still_rejects_737_and_accepts_only_its_735_target(self):
        old=dict(config(),versionCode=735,versionName='13.10.543')
        C.ORIGINAL.checked_config(old)
        with self.assertRaises(ValueError):C.ORIGINAL.checked_config(config())
        with self.assertRaises(ValueError):C.checked_config(old)

    def test_frozen_verifier_downloader_transfer_and_receipt_bytes_are_unchanged(self):
        expected={
            'carrier735.py':'5655b5e4149db6fa73d9031adfbc7818184c828bd515bbe59e1726552c3a1026',
            'artifact_download735.py':'9565b8769afc5bada89816ffc895e2b39353412e2feab325421e9be4788e8049',
            'carrier-transfer735.json':'63b0e5974a0369a66d6a32b215e2d31f2f0bba2e693f2b612ccab26ca17268e9',
            'carrier734-history.json':'23ce75643afc7fa1d137f912153ad2badcc2a47561379772f57563b8eca029ed',
        }
        for name, digest in expected.items():
            with self.subTest(name=name):
                self.assertEqual(hashlib.sha256((C.ROOT/'.github/windows735'/name).read_bytes()).hexdigest(),digest)
        self.assertIs(C.checked_metadata,C.ORIGINAL.checked_metadata)
        self.assertIs(C.checked_receipt,C.ORIGINAL.checked_receipt)
        self.assertIs(C.verify_exe_and_history,C.ORIGINAL.verify_exe_and_history)

    def test_real_pinned_transfer_remains_734_with_its_original_transport_identity(self):
        pin=C.read_pin();C.checked_transfer_pin(pin)
        self.assertEqual(pin['run'],48284506665)
        self.assertEqual(pin['artifactId'],16273992051)
        self.assertEqual(pin['archiveSha256'],'636003081b785a5d164172aa882d4e188a767b38c47dcefaad6d1ca2e4952101')
        self.assertEqual(pin['repositoryId'],1489506690)
        self.assertEqual(C.ORIGIN['release'],734)
        self.assertEqual(C.NAME,'SchoolSetup-734-x64.exe')

    def test_local_verification_and_retrieval_delegate_all_original_guards(self):
        pin=C.read_pin();directory=Path('synthetic-not-read-carrier')
        for name in ['verify_local','retrieve']:
            old=original_proof();before=copy.deepcopy(old)
            args=(directory,pin) if name=='verify_local' else (pin,directory)
            with self.subTest(name=name),mock.patch.object(C.ORIGINAL,name,return_value=old) as original:
                value=getattr(C,name)(*args)
                original.assert_called_once_with(*args)
                self.assertEqual(old,before)
                self.assertEqual(value['proofType'],C.PROOF_TYPE)
                for key,expected in C.ORIGIN.items():self.assertEqual(value[key],expected)
                self.assertIs(value['release735Accepted'],False)
                self.assertIs(value['release737Accepted'],False)
                self.assertIs(value['original735UpgradeRetested'],False)
                self.assertIs(value['historicalAcceptanceRecordedOnly'],True)
                self.assertIs(value['payloadVerification']['installerExecuted'],False)
            with mock.patch.object(C.ORIGINAL,name,side_effect=ValueError('invalid original carrier')):
                with self.assertRaisesRegex(ValueError,'invalid original carrier'):getattr(C,name)(*args)

    def test_adapter_never_accepts_relabelled_or_claimed_735_build_acceptance(self):
        for key,value in [('proofType','windows734-proof'),('proofType',C.PROOF_TYPE),
                          ('release735Accepted',True),('release735Accepted',0),('release735Accepted',None)]:
            wrong=original_proof();wrong[key]=value
            with self.subTest(key=key,value=value),self.assertRaises(ValueError):C.target_proof(wrong)


class DeliveryOrchestration(unittest.TestCase):
    def test_source_gate_and_all_existing_platform_gates_precede_delivery(self):
        workflow=(C.ROOT/'.github/workflows/school737-windows.yml').read_text()
        self.assertIn("branches: ['build/737-windows-*']",workflow)
        self.assertIn('workflow_dispatch:',workflow)
        self.assertIn('needs: [contract, regression, browser, sync]',workflow)
        for path in ['school725-native.yml','school730-stability.yml','school730-sync.yml']:
            self.assertIn('uses: ./.github/workflows/'+path,workflow)
        for path in ['.github/school725/verify_inputs.py','.github/school737/run-source-gate.py',
                     '.github/windows735/test_carrier735.py','.github/windows735/test_download735.py',
                     '.github/windows737/test_delivery737.py','.github/windows737/test_adapter737.py']:
            self.assertIn('python3 -B '+path,workflow)
        self.assertIn("github.repository_id == '1489506690'",workflow)
        self.assertIn('runs-on: windows-2025',workflow)
        self.assertIn('SCHOOL_ARCH: x64',workflow)
        self.assertNotIn('continue-on-error',workflow)
        self.assertIn('windows737-delivery/Reports/',workflow)
        self.assertIn('school737-source-proof/',workflow)

    def test_real_native_button_assertions_cannot_be_replaced_by_cli_only_proof(self):
        inputs=json.loads((C.ROOT/'.github/school725/inputs.json').read_text())
        C.checked_config(inputs)
        program=(C.ROOT/inputs['applicationPath']/'Tests/SchoolSetup/UpgradeWizard736/Program.cs').read_text()
        actual=re.findall(r'Check\([\s\S]*?,\s*"([^"\n]+)"\);',program)
        self.assertEqual(actual,D.WIZARD_CHECKS)
        self.assertEqual(len(actual),13)
        for check in ['wizard734-extract','wizard734-package','prepare-native-upgrade-wizard737-uia',
                      'native-full-installer-upgrade-wizard736']:
            self.assertIn(check,D.REQUIRED_ZERO_EXIT)
        build=(C.HERE/'build.ps1').read_text()
        self.assertIn("(Join-Path $PSScriptRoot 'upgrade_wizard737.py')",build)
        self.assertIn("(Join-Path $wizardHarness 'UpgradeWizard736.csproj')",build)
        self.assertIn("$root,$candidate,$wizardFixture,$reports,'737'",build)
        self.assertIn('upgrade-wizard736.synthetic.json',build)
        self.assertIn('actualNativeUpgradeWizard=$script:completed',build)
        self.assertIn('original735UpgradeRetested=$false',build)
        delivery=(C.HERE/'split_delivery.py').read_text()
        proof_files=delivery.split("'proofFiles':",1)[1].split("'limitations':",1)[0]
        self.assertIn("'UPGRADE_WIZARD737_ADAPTER.json'",proof_files)

    def test_windows_staging_requires_exact_source_and_rebuilds_every_component(self):
        build=(C.HERE/'build.ps1').read_text()
        for gate in ['$source -cne $env:GITHUB_SHA','$appTree -cne $env:SCHOOL_EXPECTED_APP_TREE',
                     '$appTree -cne $inputs.applicationTree','$arch -cne \'x64\'',
                     "$env:RUNNER_ENVIRONMENT -ne 'github-hosted'",'verify-local --directory $carrierDirectory',
                     "'publish-current-desktop725'","'publish-current-server725'", "'publish-current-setup725'",
                     "'publish-current-network-bridge'", "'application-update-rollback-tests'",
                     "'single-approval-update-rollback-tests'", "'real-upgrade-refuses-pending-transaction'",
                     "'real734-to737-all-component-update'", "'real-identical737-update-is-idempotent'",
                     'SameFiles725 $basePreserved $newPreserved','SameFiles725 $unmanagedBefore',
                     'productionSchoolTouched=$false;windowsPublisherSigningKeyCreated=$false']:
            with self.subTest(gate=gate):self.assertIn(gate,build)

    def test_arabic_desktop_harness_preserves_windows_powershell_encoding(self):
        desktop=(C.HERE/'desktop-smoke.ps1').read_bytes()
        self.assertTrue(desktop.startswith(b'\xef\xbb\xbf'))
        desktop.decode('utf-8-sig')
        workflow=(C.ROOT/'.github/workflows/school737-windows.yml').read_text()
        self.assertIn('WindowsPowerShell/v1.0/powershell.exe',workflow)
        self.assertIn('.github/windows737/test-script-syntax.ps1',workflow)


class NativeScopeObservationAdapter(unittest.TestCase):
    def setUp(self):
        inputs=json.loads((C.ROOT/'.github/school725/inputs.json').read_text())
        C.checked_config(inputs)
        self.source_root=C.ROOT/inputs['applicationPath']
        self.original=(self.source_root/U.PROGRAM).read_bytes()

    def test_only_live_scope_and_details_observations_change_and_all_native_assertions_remain(self):
        adapted=U.adapt_source(self.original)
        restored=adapted.replace(U.LOG_REPLACEMENT,U.LOG_ANCHOR,1).replace(U.REPLACEMENT,U.ANCHOR,1)
        self.assertEqual(restored,self.original)
        self.assertEqual(adapted.count(U.REPLACEMENT),1)
        self.assertEqual(adapted.count(U.LOG_REPLACEMENT),1)
        self.assertNotIn(U.ANCHOR,adapted)
        checks=re.findall(r'Check\([\s\S]*?,\s*"([^"\n]+)"\);',adapted.decode())
        self.assertEqual(checks,D.WIZARD_CHECKS)
        self.assertEqual(len(checks),13)
        self.assertIn(b'((ValuePattern)scope.GetCurrentPattern(ValuePattern.Pattern)).Current.Value',adapted)
        self.assertIn('Check(selected == "تحديث البرنامج والمزامنة",'.encode(),adapted)
        # Reads a real control and still invokes the actual button twice. There
        # is no constant-success fallback or direct update CLI substitution.
        self.assertEqual(adapted.count(b'InvokeUpdate(window,'),2)
        for gate in [b'((InvokePattern)button.GetCurrentPattern(InvokePattern.Pattern)).Invoke();',
                     b'Check(afterRelease.Values.All(v => v == expected)',
                     b'Check(BackupCount(fixture) == backupCount + 1',
                     b'Check(Same(unmanaged, SnapshotUnmanaged(fixture, ReadManifest(fixture)))',
                     b'"--verify-package", fixture']:
            self.assertIn(gate,adapted)

    def test_changed_or_already_adapted_input_is_rejected(self):
        for source in [self.original+b'\n',self.original.replace(b'expected < 736',b'expected < 1'),
                       self.original.replace(U.ANCHOR,b''),U.adapt_source(self.original),
                       self.original.replace(U.LOG_ANCHOR,b''),
                       self.original.replace('تحديث البرنامج والمزامنة'.encode(),'تحديث البرنامج فقط'.encode())]:
            with self.subTest(sha=U.digest(source)),self.assertRaisesRegex(ValueError,'exact frozen original test'):
                U.adapt_source(source)

    def test_separate_generated_project_is_bound_to_original_bytes_and_has_no_execution_claim(self):
        with tempfile.TemporaryDirectory() as temp:
            output=Path(temp)/'native-ui-test'
            report=U.prepare(self.source_root,output)
            self.assertEqual((self.source_root/U.PROGRAM).read_bytes(),self.original)
            self.assertEqual((output/'Program.cs').read_bytes(),U.adapt_source(self.original))
            self.assertEqual((output/U.PROJECT.name).read_bytes(),(self.source_root/U.PROJECT).read_bytes())
            self.assertEqual(report['originalHarnessSha256'],U.PROGRAM_SHA256)
            self.assertEqual(report['adaptedHarnessSha256'],U.digest((output/'Program.cs').read_bytes()))
            self.assertEqual(report['projectSha256'],U.PROJECT_SHA256)
            self.assertIs(report['onlyScopeAndLogVisibilityAdapted'],True)
            self.assertIs(report['actualLogDetailsButtonRequiredWhenCollapsed'],True)
            self.assertIs(report['nativeExecutionPerformed'],False)
            self.assertEqual(json.loads((output/'UPGRADE_WIZARD737_ADAPTER.json').read_text()),report)

    def test_real_details_toggle_precedes_original_log_read_and_update_completion_is_unchanged(self):
        adapted=U.adapt_source(self.original)
        body=U.LOG_REPLACEMENT.decode()
        for requirement in ['existingLog is null || existingLog.Current.IsOffscreen',
                            'Find(window, "toggleSetupLog")',
                            '!details.Current.IsEnabled || details.Current.IsOffscreen',
                            'details.Current.Name != "عرض التفاصيل"',
                            '((InvokePattern)details.GetCurrentPattern(InvokePattern.Pattern)).Invoke();',
                            'visibleLog != null && !visibleLog.Current.IsOffscreen',
                            'Find(window, "toggleSetupLog").Current.Name != "إخفاء التفاصيل"']:
            self.assertIn(requirement,body)
        self.assertLess(body.index('((InvokePattern)details.'),body.index('        var oldLog = Log(window);'))
        self.assertEqual(adapted.split(U.LOG_ANCHOR,1)[1],self.original.split(U.LOG_ANCHOR,1)[1])
        for unchanged in ['((InvokePattern)button.GetCurrentPattern(InvokePattern.Pattern)).Invoke();',
                          'next.Contains("لم تكتمل الخطوة:", StringComparison.Ordinal)',
                          'button.Current.IsEnabled && next.Contains("اكتمل فحص وتحديث المكونات المختارة", StringComparison.Ordinal)',
                          '}, 240, "Native update button completion");']:
            self.assertIn(unchanged.encode(),adapted)

    def test_existing_or_application_output_and_changed_project_are_rejected_without_overwrite(self):
        with tempfile.TemporaryDirectory() as temp:
            output=Path(temp)/'existing';output.mkdir()
            marker=output/'keep.txt';marker.write_text('unchanged')
            with self.assertRaisesRegex(ValueError,'must be new'):U.prepare(self.source_root,output)
            self.assertEqual(marker.read_text(),'unchanged')
            self.assertEqual(list(output.iterdir()),[marker])
            with self.assertRaisesRegex(ValueError,'outside application source'):
                U.prepare(self.source_root,self.source_root/'artifacts/forbidden-uia-adapter')
            source=Path(temp)/'source'
            (source/U.PROGRAM).parent.mkdir(parents=True)
            (source/U.PROGRAM).write_bytes(self.original)
            (source/U.PROJECT).write_bytes(b'<Project />')
            with self.assertRaisesRegex(ValueError,'project differs'):
                U.prepare(source,Path(temp)/'must-not-be-created')
            self.assertFalse((Path(temp)/'must-not-be-created').exists())


if __name__=='__main__':unittest.main()
