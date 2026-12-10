"""Accept APP737/B9, package738 only after both native734 and f7-737 upgrades."""
import argparse
from collections import Counter
import json
import os
from pathlib import Path
import re

import baseline737 as B
import carrier737 as C
from split_delivery import (WIZARD_CHECKS, REQUIRED_ZERO_EXIT as ORIGINAL_ZERO,
                            REQUIRED_ONE_EXIT, digest, split_exact)

PROOF_TYPE = 'windows737-package738-from-verified734-and737-v1'
EXE_NAME = 'SchoolSetup-737-r738-x64.exe'
SECOND_GUI = 'Interim737/UPGRADE_WIZARD736.json'
# Keep every original command. Replace only the duplicate previous734 fixture by
# f7-737. The independent carrier734 transaction and its GUI are both retained.
REQUIRED_ZERO_EXIT = {
    name.replace('previous734-', 'previous737f7-').replace('actual734-', 'actual737-')
        .replace('real734-to737-', 'real734-to738-').replace('real-identical737-', 'real-identical738-')
    for name in ORIGINAL_ZERO
} | {'wizard737f7-self-payload', 'wizard737f7-extract', 'wizard737f7-package',
     'native-full-installer-upgrade-wizard737f7',
     'cleanup-check-IntegratedSchool-SCH-UPTEST725',
     'cleanup-check-IntegratedSchool-SCH-PRVTEST'}


def required_assertions():
    expected = [
        'Exact recovered734 carrier has734 client, server and setup components',
        'Recovered734 Authenticode status matches its recorded NotSigned identity',
        'Actual compiled client725 and server725 metadata verified',
        'Repeated identical update creates no replacement transaction',
        'Upgrade does not grant approval or start the pending school service',
        'The first disposable service is absent before fresh-school preparation',
        'Previously delivered architecture matches the selected installer',
        'Repeated current update creates no extra replacement transaction',
        'Previous release upgrade does not grant device approval or start the pending service',
        'The previous release disposable service is absent before fresh-school preparation',
        'CLI737 retains one completed rollback transaction',
        'Delivered EXE is exactly the tested complete installer',
    ]
    for channel in ['CLI', 'GUI']:
        expected += [f'The {channel} baseline is the exact previously delivered f7 EXE',
                     f'{channel}737 keeps the same application version',
                     f'{channel}737 starts with the exact distinct f7 client bytes']
    for label in ['carrier734', 'previous737f7', 'fresh737']:
        expected += [label + ' disposable service is initially absent',
                     label + ' service remains manual, stopped and awaiting real approval']
        expected += [label + ' has actual synthetic ' + name
                     for name in ['host.json', 'postgres-data/PG_VERSION', 'bridge/school-connection.public.json']]
    for part in ['Client', 'Sync', 'Setup']:
        expected.append('Previously delivered ' + part + ' really is737')
        expected += ['Installed ' + part + ' component is738'] * 4
    for label in ['Exact734 carrier prerequisites, VPN installer and SQL are preserved',
                  'Pending update refusal preserves every fixture byte',
                  'Real734-to738 update preserves all synthetic data, host identity, private certificate and authorization files',
                  'Repeated identical update preserves all unmanaged school files',
                  'Previous release upgrade preserves synthetic data, outbox markers, host identity, certificates and authorization files',
                  'Repeated current update preserves all unmanaged school files']:
        expected += [label, label + ' file count']
    expected += ['Original release format and selected architecture retained',
                 'Installed client display version matches compiled source'] * 4
    for path in [B.CLIENT, 'artifacts/Build435/Runtime/Backend/SchoolManagement.SyncApi.dll',
                 'SchoolSetup.exe', 'DistributionTools/school-bridge-windows-x64.exe']:
        expected += ['Installed current build matches ' + path] * 4
    return Counter(expected)


def verify_evidence(config, subject, pin, build, ui, compiled, package, carrier, wizard, interim, interim_wizard):
    baseline = B.read_pin()
    C.exact(interim, {**baseline, 'exactInterimVerified': True}, 'verified f7 installation baseline')
    C.exact(build.get('interimInput'), interim, 'bound f7 installer receipt')
    C.exact(build.get('displayVersion'), '13.10.545', 'unchanged application version')
    C.need(re.fullmatch('[a-f0-9]{40}', subject['sourceCommit']) and subject['buildRun'].isdigit(),
           'Missing exact release source or run')
    C.exact(build.get('actualCarrier734To737Upgrade'), False, 'no old package737 result relabelled')
    C.checked_config(config, subject['architecture'])
    C.checked_transfer_pin(pin)
    C.exact(config['applicationTree'], subject['applicationTree'], 'reviewed737 source tree')
    C.exact(build.get('proofType'), PROOF_TYPE, 'Windows737 proof type')
    for proof in [build, ui]:
        for key in ['completed', 'cleanupPassed']:
            C.exact(proof.get(key), True, 'actual Windows ' + key)
        C.exact(proof.get('release'), 737, 'compiled Windows application')
        C.exact(proof.get('packageRevision'), 738, 'installer revision')
        C.exact(proof.get('applicationId'), C.APPLICATION_ID, 'Windows737 application identity')
        for key, value in subject.items():
            C.exact(str(proof.get(key)), value, 'Windows737 proof subject ' + key)
    checks = build.get('checks')
    C.need(isinstance(checks, list) and checks and all(row.get('passed') is True for row in checks),
           'An actual build/preservation check failed')
    C.exact(Counter(row.get('name') for row in checks),
            required_assertions() + Counter(REQUIRED_ZERO_EXIT | REQUIRED_ONE_EXIT),
            'complete native command and assertion inventory')
    for name, expected in [(x, 0) for x in REQUIRED_ZERO_EXIT] + [(x, 1) for x in REQUIRED_ONE_EXIT]:
        rows = [row for row in checks if row.get('name') == name]
        C.need(len(rows) == 1, 'Missing or duplicated required Windows check: ' + name)
        for key in ['exitCode', 'expectedExitCode']:
            C.exact(rows[0].get(key), expected, 'required check status ' + name)
    for key in ['allComponentsRebuilt', 'actualWindowsInstall', 'actualPendingSchoolPreparation',
                'actualBaselineToCurrentUpgrade', 'actualCarrier734To738Upgrade',
                'actualInterim737To738Upgrade', 'actualNativeUpgradeWizard']:
        C.exact(build.get(key), True, 'required Windows proof ' + key)
    for key in ['original722UpgradeRetested', 'original732UpgradeRetested', 'original735UpgradeRetested', 'productionSchoolTouched',
                'windowsPublisherSigningKeyCreated', 'actualSchoolApproved', 'actualSchoolServiceStarted',
                'actualAuthenticatedSchoolEdit', 'largeWindowsSchoolCapacityTest']:
        C.exact(build.get(key), False, 'honest Windows scope ' + key)
    for key in ['exactUnmanagedFilesPreserved', 'exactPrerequisiteAndSqlFilesPreserved']:
        C.need(type(build.get(key)) is int and build[key] >= 5, 'Missing actual byte preservation evidence')
    C.exact(build.get('exactPrerequisiteAndSqlFilesPreserved'), 1606, 'complete734 prerequisite/SQL membership')
    C.exact(build.get('baseRun'), C.ORIGIN['run'], 'historical734 carrier run')
    C.exact(build.get('baseTransferRun'), pin['run'], 'actual carrier transfer run')
    C.exact(build.get('baseInstallerSha256'), C.SHA256, 'actual734 carrier digest')
    C.exact(build.get('baseComponents'), C.RELEASE['Components'], 'actual734 carrier components')
    C.exact(build.get('carrier'), carrier, 'bound local carrier proof')
    C.exact(carrier.get('proofType'), C.PROOF_TYPE, 'carrier proof type')
    for key, value in C.ORIGIN.items():
        C.exact(carrier.get(key), value, 'recorded734 carrier identity ' + key)
    for key, value in [('filename', C.NAME), ('bytes', C.BYTES), ('sha256', C.SHA256),
                       ('artifactTransfer', pin), ('exactCarrierVerified', True),
                       ('historicalAcceptanceRecordedOnly', True), ('original722UpgradeRetested', False),
                       ('original732UpgradeRetested', False), ('original735UpgradeRetested', False),
                       ('release735Accepted', False), ('release737Accepted', False)]:
        C.exact(carrier.get(key), value, 'carrier verification ' + key)
    payload = carrier.get('payloadVerification', {})
    for key, value in [('executableBytesVerified', True), ('payloadManifestSha256', C.MANIFEST_SHA256),
                       ('payloadEntriesVerified', C.ENTRY_COUNT), ('payloadUnpackedBytes', C.PAYLOAD_BYTES),
                       ('prerequisiteAndSqlFilesVerified', 1606),
                       ('preservedDigestMapSha256', '05ccb6a182c5072001aa572015e1b5a4900be36271e454da321b57c5ab1381f5'),
                       ('allPayloadEntriesVerified', True), ('releaseMetadata', C.RELEASE),
                       ('historicalReceiptSha256', C.HISTORY_SHA256), ('historicalReceiptVerified', True),
                       ('historicalAcceptanceLiveReverified', False), ('original722BytesComparedNow', False),
                       ('original732BytesComparedNow', False), ('installerExecuted', False)]:
        C.exact(payload.get(key), value, 'full carrier payload check ' + key)
    previous = build.get('previousReleaseUpgrade', {})
    for key in ['release', 'run', 'sourceCommit', 'applicationTree', 'architecture']:
        C.exact(previous.get(key), baseline[key], 'actual f7 upgrade baseline ' + key)
    C.exact(previous.get('installerSha256'), baseline['sha256'], 'tested f7 upgrade executable')
    C.exact(previous.get('beforeClientSha256'), baseline['clientSha256'], 'old exact client hash')
    C.exact(previous.get('rollbackTransactions'), 1, 'CLI737 rollback count')
    C.exact(previous.get('packageRevision'), 738, 'CLI737 target component revision')
    for key in ['passed', 'allComponentsUpdated', 'idempotent', 'serviceRemainsUnapproved', 'syntheticMarkersOnly']:
        C.exact(previous.get(key), True, 'actual737-to738 upgrade ' + key)
    C.need(type(previous.get('exactUnmanagedFilesPreserved')) is int and previous['exactUnmanagedFilesPreserved'] >= 5,
           'Missing737-to738 unmanaged-file preservation')
    C.exact(compiled, build.get('compiledMetadata'), 'bound compiled metadata')
    for key, value in [('sourceCommit', subject['sourceCommit']), ('actualCompiledMetadataVerified', True),
                       ('release', 737), ('displayVersion', '13.10.545'), ('originalApplicationId', C.APPLICATION_ID)]:
        C.exact(compiled.get(key), value, 'actual compiled737 metadata ' + key)
    client, server = compiled.get('client', {}), compiled.get('server', {})
    for key, value in [('assemblyName', 'SchoolManagement.Mobile'), ('assemblyVersion', '13.10.545.0'),
                       ('SchoolClientBuild', '737'), ('SchoolClientVersion', '13.10.545')]:
        C.exact(client.get(key), value, 'compiled client ' + key)
    for key, value in [('assemblyName', 'SchoolManagement.SyncApi'), ('assemblyVersion', '13.10.545.0'),
                       ('informationalVersion', '13.10.545+' + subject['sourceCommit'])]:
        C.exact(server.get(key), value, 'compiled server ' + key)
    C.need(re.fullmatch('[a-f0-9]{64}', client.get('sha256', ''))
           and client['sha256'] != baseline['clientSha256'], 'The new client must differ from f7')
    C.exact(previous.get('afterClientSha256'), client['sha256'], 'CLI737 installed new bytes')
    C.exact(ui.get('clientSha256'), client.get('sha256'), 'opened737 client bytes')
    phases = ui.get('phases', [])
    C.exact([row.get('phase') for row in phases], ['initial', 'cold'], 'actual desktop phases')
    for row in phases:
        for key in ['passed', 'originalAdmissionControlReached', 'realSapp481Request', 'exactProcessPathMatched', 'normalCloseCompleted']:
            C.exact(row.get(key), True, 'desktop phase ' + key)
    for key, value in [('releaseNumber', 738), ('clientVersion', '13.10.545'), ('baseInstallerSha256', C.SHA256),
                       ('prerequisitesRetained', True), ('sqlUnchanged', True), ('genericClient', True), ('noInstalledSchoolRead', True)]:
        C.exact(package.get(key), value, 'new complete package ' + key)
    source_inputs = package.get('sourceInputs', {})
    C.exact(source_inputs.get('Client/SchoolManagement.Mobile.dll'), client.get('sha256'), 'packaged compiled client')
    C.exact(source_inputs.get('artifacts/Build435/Runtime/Backend/SchoolManagement.SyncApi.dll'), server.get('sha256'), 'packaged compiled server')
    C.exact(build.get('baseAuthenticode'), {'status': 'NotSigned', 'certificateThumbprint': None}, 'original734 signing status')
    C.exact(build.get('candidateAuthenticode'), {'status': 'NotSigned', 'certificateThumbprint': None}, 'recorded737 signing status')
    verify_wizard(wizard, package, 734)
    verify_wizard(interim_wizard, package, 737)


def verify_wizard(wizard, package, before):
    for key, value in [('ok', True), ('expectedRelease', 738), ('actualWindowsGui', True),
                       ('actualFileTransactions', True), ('actualApprovedRunningSchool', False),
                       ('actualSchoolData', False)]:
        C.exact(wizard.get(key), value, 'actual full-installer GUI upgrade ' + key)
    C.exact(wizard.get('installerSha256'), package.get('sha256'), 'GUI-tested final executable')
    C.need(isinstance(wizard.get('installerSha256'), str)
           and len(wizard['installerSha256']) == 64
           and all(c in '0123456789abcdef' for c in wizard['installerSha256']), 'Missing GUI executable hash')
    C.exact(wizard.get('beforeRelease'), {'Client':before,'Sync':before,'Setup':before}, 'GUI fixture original components')
    C.exact(wizard.get('afterRelease'), {'Client':738,'Sync':738,'Setup':738}, 'GUI-upgraded components')
    C.need(type(wizard.get('preservedUnmanagedFiles')) is int and wizard['preservedUnmanagedFiles'] >= 3,
           'GUI fixture did not prove synthetic data preservation')
    C.exact(wizard.get('checks'), WIZARD_CHECKS, 'complete native upgrade button assertions')



def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--directory', type=Path, required=True)
    parser.add_argument('--architecture', choices=['x64'], required=True)
    parser.add_argument('--source', required=True)
    parser.add_argument('--application-tree', required=True)
    parser.add_argument('--run', required=True)
    args = parser.parse_args()
    config = C.unique_json((C.ROOT / '.github/school725/inputs.json').read_bytes())
    pin = C.read_pin()
    reports = args.directory / 'Reports'
    def read(name): return C.unique_json((reports/name).read_text(encoding='utf-8-sig'))
    build,ui,compiled,package,carrier,wizard = [read(name) for name in ['WINDOWS737_BUILD.json','DESKTOP737_UI.json',
        'COMPILED_COMPONENTS737.json','FULL_PACKAGE_BUILD462.json','CARRIER734_INPUTS737.json','UPGRADE_WIZARD736.json']]
    subject = {'sourceCommit': args.source, 'applicationTree': args.application_tree,
               'buildRun': args.run, 'architecture': args.architecture}
    interim, interim_wizard = read('INTERIM737_INPUTS.json'), read(SECOND_GUI)
    verify_evidence(config, subject, pin, build, ui, compiled, package, carrier, wizard, interim, interim_wizard)
    exe = args.directory / EXE_NAME
    C.regular(exe)
    sha = digest(exe)
    C.exact(sha, package.get('sha256'), 'delivered complete737 executable')
    parts = split_exact(exe, args.directory/'Parts')
    C.exact(digest(exe), sha, 'unchanged executable after splitting')
    report = {
        'format': 1, 'proofType': PROOF_TYPE, 'release': 737, 'packageRevision': 738, 'displayVersion': '13.10.545', **subject,
        'applicationId': C.APPLICATION_ID, 'filename': exe.name, 'bytes': exe.stat().st_size, 'sha256': sha,
        'allComponentsRebuilt': True, 'baseRun': C.ORIGIN['run'], 'baseInstallerSha256': C.SHA256,
        'carrier': carrier, 'compiledComponents': compiled, 'authenticode': build['candidateAuthenticode'],
        'prerequisitesAndSqlUnchanged': True, 'actualFreshInstall': True, 'actualCarrier734To738Upgrade': True,
        'actualInterim737To738Upgrade': True, 'interimInput': interim, 'interimWizardUpgrade': interim_wizard,
        'nativeCheckCount': len(build['checks']),
        'actualDesktopInitialAndColdAdmission': True, 'previousReleaseUpgrade': build['previousReleaseUpgrade'],
        'original722UpgradeRetested': False, 'original732UpgradeRetested': False, 'original735UpgradeRetested': False,
        'actualNativeUpgradeWizard': True, 'wizardUpgrade': wizard,
        'actualApprovedServiceStart': False, 'actualAuthenticatedSchoolEdit': False, 'largeWindowsSchoolCapacityTest': False,
        'orderedParts': parts, 'reconstructionVerified': True, 'executableBytesChangedBySplitting': False,
        'proofFiles': [{'filename': name, 'sha256': digest(reports/name)} for name in [
            'WINDOWS737_BUILD.json','DESKTOP737_UI.json','COMPILED_COMPONENTS737.json','FULL_PACKAGE_BUILD462.json','CARRIER734_INPUTS737.json','UPGRADE_WIZARD736.json','UPGRADE_WIZARD737_ADAPTER.json',
            'INTERIM737_INPUTS.json',SECOND_GUI]],
        'limitations': build['limitations'],
    }
    (args.directory/'WINDOWS738_DELIVERY.json').write_text(json.dumps(report,indent=2)+'\n',encoding='utf-8')
    (args.directory/'SHA256SUMS.txt').write_text(sha+'  '+exe.name+'\n',encoding='ascii')
    if os.environ.get('GITHUB_OUTPUT'):
        with open(os.environ['GITHUB_OUTPUT'],'a',encoding='utf-8') as stream:
            stream.write(f'part01={str(len(parts)>1).lower()}\npart02={str(len(parts)>2).lower()}\n')
    print(json.dumps({'filename':exe.name,'bytes':exe.stat().st_size,'sha256':sha,'parts':len(parts),
                      'allRequiredWindowsPackage738ChecksPassed':True,'original732UpgradeRetested':False}))


if __name__=='__main__':main()
