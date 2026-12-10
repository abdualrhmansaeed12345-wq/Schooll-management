"""Synthetic proof mutations; no fixture claims a real737 Windows run passed."""
import copy
import hashlib
from pathlib import Path
import tempfile
import unittest
from unittest import mock

import carrier737 as C
import split_delivery as D
from test_carrier735 import pin as transfer_pin


def evidence():
    pin = transfer_pin()
    subject = {'sourceCommit': '1' * 40, 'applicationTree': C.APPLICATION_TREE,
               'buildRun': '24680', 'architecture': 'x64'}
    config = {'repository': C.REPOSITORY, 'applicationId': C.APPLICATION_ID,
              'versionCode': 737, 'versionName': '13.10.545', 'applicationTree': subject['applicationTree'],
              'ownerCertificateSha256': C.OWNER_CERTIFICATE}
    payload = {'executableBytesVerified': True, 'payloadManifestSha256': C.MANIFEST_SHA256,
               'payloadEntriesVerified': 2655, 'payloadUnpackedBytes': 917687199,
               'prerequisiteAndSqlFilesVerified': 1606,
               'preservedDigestMapSha256': '05ccb6a182c5072001aa572015e1b5a4900be36271e454da321b57c5ab1381f5',
               'allPayloadEntriesVerified': True, 'releaseMetadata': copy.deepcopy(C.RELEASE),
               'historicalReceiptSha256': C.HISTORY_SHA256, 'historicalReceiptVerified': True,
               'historicalAcceptanceLiveReverified': False, 'original722BytesComparedNow': False,
               'original732BytesComparedNow': False, 'installerExecuted': False}
    carrier = {'format': 1, 'proofType': D.PROOF_TYPE, **C.ORIGIN,
               'filename': C.NAME, 'bytes': C.BYTES, 'sha256': C.SHA256, 'artifactTransfer': pin,
               'payloadVerification': payload, 'exactCarrierVerified': True,
               'historicalAcceptanceRecordedOnly': True, 'original722UpgradeRetested': False,
               'original732UpgradeRetested': False, 'original735UpgradeRetested': False,
               'release735Accepted': False, 'release737Accepted': False}
    compiled = {'sourceCommit': subject['sourceCommit'], 'release': 737, 'displayVersion': '13.10.545',
                'actualCompiledMetadataVerified': True, 'originalApplicationId': C.APPLICATION_ID,
                'client': {'assemblyName': 'SchoolManagement.Mobile', 'assemblyVersion': '13.10.545.0',
                           'SchoolClientBuild': '737', 'SchoolClientVersion': '13.10.545', 'sha256': '3' * 64},
                'server': {'assemblyName': 'SchoolManagement.SyncApi', 'assemblyVersion': '13.10.545.0',
                           'informationalVersion': '13.10.545+' + subject['sourceCommit'], 'sha256': '4' * 64}}
    checks = [{'name': name, 'passed': True, 'exitCode': status, 'expectedExitCode': status}
              for names, status in [(D.REQUIRED_ZERO_EXIT, 0), (D.REQUIRED_ONE_EXIT, 1)] for name in sorted(names)]
    previous = {key: C.ORIGIN[key] for key in ['release', 'run', 'sourceCommit', 'applicationTree', 'architecture']}
    previous.update(installerSha256=C.SHA256, passed=True, allComponentsUpdated=True, idempotent=True,
                    serviceRemainsUnapproved=True, syntheticMarkersOnly=True, exactUnmanagedFilesPreserved=17)
    build = {'proofType': D.PROOF_TYPE, **subject, 'release': 737, 'applicationId': C.APPLICATION_ID,
             'completed': True, 'cleanupPassed': True, 'checks': checks,
             'allComponentsRebuilt': True, 'actualWindowsInstall': True, 'actualPendingSchoolPreparation': True,
             'actualBaselineToCurrentUpgrade': True, 'actualCarrier734To737Upgrade': True, 'actualNativeUpgradeWizard': True,
             'original722UpgradeRetested': False, 'original732UpgradeRetested': False, 'original735UpgradeRetested': False,
             'productionSchoolTouched': False, 'windowsPublisherSigningKeyCreated': False,
             'actualSchoolApproved': False, 'actualSchoolServiceStarted': False,
             'actualAuthenticatedSchoolEdit': False, 'largeWindowsSchoolCapacityTest': False,
             'exactUnmanagedFilesPreserved': 17, 'exactPrerequisiteAndSqlFilesPreserved': 1606,
             'baseRun': C.ORIGIN['run'], 'baseTransferRun': pin['run'], 'baseInstallerSha256': C.SHA256,
             'baseComponents': copy.deepcopy(C.RELEASE['Components']), 'carrier': carrier,
             'previousReleaseUpgrade': previous, 'compiledMetadata': compiled,
             'baseAuthenticode': {'status': 'NotSigned', 'certificateThumbprint': None},
             'candidateAuthenticode': {'status': 'NotSigned', 'certificateThumbprint': None}}
    ui = {**subject, 'release': 737, 'applicationId': C.APPLICATION_ID, 'completed': True, 'cleanupPassed': True,
          'clientSha256': compiled['client']['sha256'], 'phases': [
              {'phase': phase, 'passed': True, 'originalAdmissionControlReached': True,
               'realSapp481Request': True, 'exactProcessPathMatched': True, 'normalCloseCompleted': True}
              for phase in ['initial', 'cold']]}
    package = {'sha256':'5'*64, 'releaseNumber': 737, 'clientVersion': '13.10.545', 'baseInstallerSha256': C.SHA256,
               'prerequisitesRetained': True, 'sqlUnchanged': True, 'genericClient': True, 'noInstalledSchoolRead': True,
               'sourceInputs': {'Client/SchoolManagement.Mobile.dll': compiled['client']['sha256'],
                                'artifacts/Build435/Runtime/Backend/SchoolManagement.SyncApi.dll': compiled['server']['sha256']}}
    wizard={'ok':True,'expectedRelease':737,'installerSha256':package['sha256'],
            'actualWindowsGui':True,'actualFileTransactions':True,'actualApprovedRunningSchool':False,
            'actualSchoolData':False,'beforeRelease':{'Client':734,'Sync':734,'Setup':734},
            'afterRelease':{'Client':737,'Sync':737,'Setup':737},'preservedUnmanagedFiles':3,
            'checks':list(D.WIZARD_CHECKS)}
    return dict(wizard=wizard, config=config, subject=subject, pin=pin, build=build, ui=ui, compiled=compiled,
                package=package, carrier=carrier)


class DeliveryContract(unittest.TestCase):
    def rejected(self, value):
        with self.assertRaises(ValueError):
            D.verify_evidence(**value)

    def test_complete_explicit734_to737_evidence_is_accepted(self):
        D.verify_evidence(**evidence())

    def test_source_tree_run_architecture_and_completion_cannot_be_replayed(self):
        for report in ['build', 'ui']:
            for key, bad in [('sourceCommit', '9' * 40), ('applicationTree', '9' * 40),
                             ('buildRun', '24679'), ('architecture', 'x86'), ('release', 734),
                             ('applicationId', 'other.application'), ('completed', False), ('cleanupPassed', False)]:
                with self.subTest(report=report, key=key):
                    value=evidence(); value[report][key]=bad; self.rejected(value)
        for key, bad in [('versionCode',734),('versionName','13.10.542'),('applicationTree','0'*40)]:
            value=evidence(); value['config'][key]=bad; self.rejected(value)

    def test_every_required_real_check_is_mandatory_once_and_with_its_actual_exit_code(self):
        for required in D.REQUIRED_ZERO_EXIT | D.REQUIRED_ONE_EXIT:
            with self.subTest(required=required):
                value=evidence(); value['build']['checks']=[row for row in value['build']['checks'] if row['name']!=required]
                self.rejected(value)
        for mode in ['duplicate', 'actual-failure', 'expected-weakened', 'false-passed', 'bool-code']:
            with self.subTest(mode=mode):
                value=evidence()
                row=next(row for row in value['build']['checks'] if row['name']=='real-upgrade-refuses-pending-transaction')
                if mode=='duplicate': value['build']['checks'].append(copy.deepcopy(row))
                elif mode=='actual-failure': row['exitCode']=0
                elif mode=='expected-weakened': row['expectedExitCode']=0
                elif mode=='false-passed': row['passed']=False
                elif mode=='bool-code': row['exitCode']=True
                self.rejected(value)
        value=evidence(); value['build']['checks'].append({'name':'SQL preservation failed','passed':False})
        self.rejected(value)

    def test_real_rebuild_install_rollback_update_and_honest_scope_are_required(self):
        for key in ['allComponentsRebuilt','actualWindowsInstall','actualPendingSchoolPreparation',
                    'actualBaselineToCurrentUpgrade','actualCarrier734To737Upgrade','actualNativeUpgradeWizard']:
            value=evidence(); value['build'][key]=False; self.rejected(value)
        for key in ['original722UpgradeRetested','original732UpgradeRetested','original735UpgradeRetested','productionSchoolTouched',
                    'windowsPublisherSigningKeyCreated','actualSchoolApproved','actualSchoolServiceStarted',
                    'actualAuthenticatedSchoolEdit','largeWindowsSchoolCapacityTest']:
            value=evidence(); value['build'][key]=True; self.rejected(value)
        for key, bad in [('proofType','historical734'),('exactUnmanagedFilesPreserved',4),
                         ('exactPrerequisiteAndSqlFilesPreserved',1605),('exactUnmanagedFilesPreserved',True)]:
            value=evidence(); value['build'][key]=bad; self.rejected(value)

    def test_recovered_carrier_cannot_be_relabelled_or_replaced_even_in_both_reports(self):
        for key, bad in [('release',732),('sourceCommit','0'*40),('applicationTree','0'*40),
                         ('sha256','0'*64),('bytes',601710697),('historicalAcceptanceRecordedOnly',False),
                         ('original732UpgradeRetested',True),('release737Accepted',True)]:
            value=evidence(); value['carrier'][key]=bad; self.rejected(value)
        value=evidence(); value['carrier']['artifactTransfer']=dict(value['pin'],artifactId=123)
        self.rejected(value)
        for key, bad in [('payloadEntriesVerified',2654),('prerequisiteAndSqlFilesVerified',1605),
                         ('preservedDigestMapSha256','0'*64),('allPayloadEntriesVerified',False),
                         ('historicalAcceptanceLiveReverified',True),('original732BytesComparedNow',True)]:
            value=evidence(); value['carrier']['payloadVerification'][key]=bad; self.rejected(value)
        value=evidence(); value['build']['carrier']=copy.deepcopy(value['carrier'])
        value['build']['carrier']['artifactTransfer']['artifactId']=123
        self.rejected(value)

    def test_previous_upgrade_requires_exact734_bytes_and_data_preservation(self):
        for key, bad in [('release',732),('run',1),('sourceCommit','0'*40),('applicationTree','0'*40),
                         ('installerSha256','0'*64),('architecture','x86'),('passed',False),
                         ('allComponentsUpdated',False),('idempotent',False),('serviceRemainsUnapproved',False),
                         ('syntheticMarkersOnly',False),('exactUnmanagedFilesPreserved',4)]:
            value=evidence(); value['build']['previousReleaseUpgrade'][key]=bad; self.rejected(value)

    def test_compiled_binary_identity_and_package_hash_bindings_cannot_use_old734(self):
        for key, bad in [('sourceCommit','0'*40),('release',734),('displayVersion','13.10.542'),
                         ('actualCompiledMetadataVerified',False),('originalApplicationId','other.application')]:
            value=evidence(); value['compiled'][key]=bad; self.rejected(value)
        for component,key,bad in [('client','SchoolClientBuild','734'),('client','SchoolClientVersion','13.10.542'),
                                  ('client','assemblyVersion','13.10.542.0'),('server','assemblyVersion','13.10.542.0'),
                                  ('server','informationalVersion','13.10.545+'+'0'*40),('client','sha256','0'*64),
                                  ('server','sha256','0'*64)]:
            value=evidence(); value['compiled'][component][key]=bad; self.rejected(value)
        value=evidence(); value['build']['compiledMetadata']=copy.deepcopy(value['compiled'])
        value['build']['compiledMetadata']['client']['sha256']='0'*64
        self.rejected(value)

    def test_actual_native_button_proof_cannot_be_omitted_or_substituted(self):
        for key,bad in [('ok',False),('expectedRelease',735),('actualWindowsGui',False),
                        ('actualFileTransactions',False),('actualApprovedRunningSchool',True),
                        ('actualSchoolData',True),('installerSha256','0'*64),
                        ('beforeRelease',{'Client':735,'Sync':735,'Setup':735}),
                        ('afterRelease',{'Client':737,'Sync':735,'Setup':737}),
                        ('preservedUnmanagedFiles',True),('checks',D.WIZARD_CHECKS[:-1])]:
            with self.subTest(key=key):
                value=evidence();value['wizard'][key]=bad;self.rejected(value)
        value=evidence();value['wizard']={};self.rejected(value)

    def test_real_initial_and_cold_admission_and_normal_close_are_required(self):
        for phases in [[],['initial'],['cold','initial'],['initial','cold','cold']]:
            value=evidence(); template=value['ui']['phases'][0]
            value['ui']['phases']=[dict(template,phase=name) for name in phases]
            self.rejected(value)
        for phase in [0,1]:
            for key in ['passed','originalAdmissionControlReached','realSapp481Request',
                        'exactProcessPathMatched','normalCloseCompleted']:
                value=evidence(); value['ui']['phases'][phase][key]=False; self.rejected(value)
        value=evidence(); value['ui']['clientSha256']='0'*64; self.rejected(value)

    def test_package_prerequisites_sql_and_actual_signing_status_are_bound(self):
        for key,bad in [('releaseNumber',734),('clientVersion','13.10.542'),('baseInstallerSha256','0'*64),
                        ('prerequisitesRetained',False),('sqlUnchanged',False),('genericClient',False),('noInstalledSchoolRead',False)]:
            value=evidence(); value['package'][key]=bad; self.rejected(value)
        for key in ['baseAuthenticode','candidateAuthenticode']:
            value=evidence(); value['build'][key]={'status':'Valid','certificateThumbprint':'invented'}
            self.rejected(value)


class ExactDeliveryParts(unittest.TestCase):
    def test_ordered_parts_reconstruct_the_same_executable_with_exact_individual_hashes(self):
        with tempfile.TemporaryDirectory() as temp:
            root=Path(temp); source=root/'SchoolSetup-737-x64.exe'; original=bytes(range(31)); source.write_bytes(original)
            rows=D.split_exact(source,root/'Parts',chunk_size=12)
            self.assertEqual([row['bytes'] for row in rows],[12,12,7])
            self.assertEqual([row['filename'] for row in rows],['SchoolSetup-737-x64.exe.part00','SchoolSetup-737-x64.exe.part01','SchoolSetup-737-x64.exe.part02'])
            result=b''
            for row in rows:
                data=(root/'Parts'/row['filename']).read_bytes(); result+=data
                self.assertEqual(hashlib.sha256(data).hexdigest(),row['sha256'])
            self.assertEqual(result,original); self.assertEqual(source.read_bytes(),original)

    def test_oversized_empty_and_existing_delivery_destinations_are_rejected(self):
        with tempfile.TemporaryDirectory() as temp:
            root=Path(temp); source=root/'installer.exe'
            for size in [0,31]:
                source.write_bytes(b'x'*size)
                with self.assertRaises(ValueError): D.split_exact(source,root/'Parts',chunk_size=10)
                self.assertFalse((root/'Parts').exists())
            source.write_bytes(b'valid'); (root/'Parts').mkdir(); (root/'Parts/keep').write_bytes(b'existing')
            with self.assertRaises(ValueError): D.split_exact(source,root/'Parts',chunk_size=10)
            self.assertEqual((root/'Parts/keep').read_bytes(),b'existing')

    def test_actual_changed_source_during_splitting_is_detected(self):
        with tempfile.TemporaryDirectory() as temp:
            root=Path(temp); source=root/'installer.exe'; source.write_bytes(b'original-binary')
            original_write=Path.write_bytes
            def write(path,data):
                result=original_write(path,data)
                if path.suffix=='.part00': original_write(source,b'changed--binary')
                return result
            with mock.patch.object(Path,'write_bytes',write):
                with self.assertRaisesRegex(ValueError,'source changed'): D.split_exact(source,root/'Parts',chunk_size=20)


if __name__ == '__main__': unittest.main()
