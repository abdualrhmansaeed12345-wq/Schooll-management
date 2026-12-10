"""Bind separate737-from734 evidence and split only the exact successfully tested EXE."""
from __future__ import annotations

import argparse
import hashlib
import json
import os
from pathlib import Path

CHUNK_BYTES = 300 * 1024 * 1024
MAX_PARTS = 3


def digest(path: Path) -> str:
    with path.open('rb') as stream:
        return hashlib.file_digest(stream, 'sha256').hexdigest()


def split_exact(source: Path, folder: Path, chunk_size: int = CHUNK_BYTES) -> list[dict]:
    if folder.exists():
        raise ValueError('Use a new parts directory; existing delivery bytes must not be replaced.')
    if not 0 < source.stat().st_size <= MAX_PARTS * chunk_size:
        raise ValueError('Unexpected installer size; add explicit delivery parts before distributing.')
    folder.mkdir()
    before = digest(source)
    parts = []
    reconstructed = hashlib.sha256()
    with source.open('rb') as stream:
        while data := stream.read(chunk_size):
            name = f'{source.name}.part{len(parts):02d}'
            target = folder / name
            target.write_bytes(data)
            actual = digest(target)
            if actual != hashlib.sha256(data).hexdigest():
                raise ValueError('Written delivery part differs from the tested executable.')
            parts.append({'filename': name, 'bytes': len(data), 'sha256': actual})
    for part in parts:
        with (folder / part['filename']).open('rb') as stream:
            while data := stream.read(1024 * 1024):
                reconstructed.update(data)
    if reconstructed.hexdigest() != before or digest(source) != before:
        raise ValueError('Exact EXE reconstruction failed or the source changed during splitting.')
    return parts


REQUIRED_ZERO_EXIT = {
    'wizard734-extract', 'wizard734-package', 'prepare-native-upgrade-wizard737-uia',
    'native-full-installer-upgrade-wizard736',
    'install-maui-windows', 'generated-business-rules-match', 'carrier734-self-payload',
    'carrier734-extract', 'carrier734-package', 'publish-current-desktop725',
    'publish-current-server725', 'publish-current-setup725', 'publish-current-network-bridge',
    'desktop-exact-compiled-resources', 'compiled-component-identity',
    'publish-matching-architecture-packager', 'full-current-package-retaining-only-prerequisites',
    'candidate725-self-payload', 'candidate725-fresh-extract', 'candidate725-fresh-package',
    'candidate725-signed-prerequisites-and-runtime', 'setup-input-tests',
    'setup-installation-location-tests', 'setup-network722-regressions',
    'setup-host-compatibility722-regressions', 'application-update-rollback-tests',
    'single-approval-update-rollback-tests', 'runtime722-fallback-regressions',
    'loopback-local-only-roundtrip', 'real-network-discovery', 'real-lan-bind-roundtrip',
    'network722-wizard-ui', 'carrier734-service-absent', 'carrier734-install-files',
    'carrier734-prepare-school', 'carrier734-pending-service',
    'real734-to737-all-component-update', 'real-upgraded-package-verification',
    'real-identical737-update-is-idempotent', 'upgraded-pending-service',
    'remove-upgraded-owned-pending-service', 'upgraded-service-removal-confirmed',
    'previous734-self-payload', 'previous734-extract', 'previous734-package',
    'previous734-service-absent', 'previous734-install-files', 'previous734-prepare-school',
    'previous734-pending-service', 'actual734-to-current-all-component-update',
    'actual734-upgraded-package-verification', 'actual734-identical-current-update-is-idempotent',
    'actual734-upgraded-pending-service', 'remove-previous734-owned-pending-service',
    'previous734-service-removal-confirmed', 'fresh737-service-absent', 'fresh737-install-files',
    'fresh737-prepare-school', 'fresh737-pending-service',
}
REQUIRED_ONE_EXIT = {'loopback-refused-as-lan', 'public-ip-refused-as-lan',
                     'real-upgrade-refuses-pending-transaction'}
PROOF_TYPE = 'windows737-from-verified734-carrier-v1'
WIZARD_CHECKS = ['The fixture starts with older application, sync and installer components', 'The isolated fixture includes synthetic local school/outbox files to preserve', 'The wizard retains the existing installation folder', 'A full package offers application update, not installer-only repair', 'The full-update scope is visible and enabled', 'All components remain the selected update scope', 'Clicking the native button upgrades every selected component', 'The update preserves every unmanaged synthetic school and identity byte', 'The real update keeps one rollback transaction', 'A completed update leaves no pending transaction', 'Repeating the same full package does not create another replacement transaction', 'Repeating update preserves all unmanaged data', "The exact updated files pass the final executable's package verification"]


def verify_evidence(config, subject, pin, build, ui, compiled, package, carrier, wizard):
    import carrier737 as C
    C.checked_config(config, subject['architecture'])
    C.checked_transfer_pin(pin)
    C.exact(config['applicationTree'], subject['applicationTree'], 'reviewed737 source tree')
    C.exact(build.get('proofType'), PROOF_TYPE, 'Windows737 proof type')
    for proof in [build, ui]:
        for key in ['completed', 'cleanupPassed']:
            C.exact(proof.get(key), True, 'actual Windows ' + key)
        C.exact(proof.get('release'), 737, 'Windows737 proof release')
        C.exact(proof.get('applicationId'), C.APPLICATION_ID, 'Windows737 application identity')
        for key, value in subject.items():
            C.exact(str(proof.get(key)), value, 'Windows737 proof subject ' + key)
    checks = build.get('checks')
    C.need(isinstance(checks, list) and checks and all(row.get('passed') is True for row in checks),
           'An actual build/preservation check failed')
    for name, expected in [(x, 0) for x in REQUIRED_ZERO_EXIT] + [(x, 1) for x in REQUIRED_ONE_EXIT]:
        rows = [row for row in checks if row.get('name') == name]
        C.need(len(rows) == 1, 'Missing or duplicated required Windows check: ' + name)
        for key in ['exitCode', 'expectedExitCode']:
            C.exact(rows[0].get(key), expected, 'required check status ' + name)
    for key in ['allComponentsRebuilt', 'actualWindowsInstall', 'actualPendingSchoolPreparation',
                'actualBaselineToCurrentUpgrade', 'actualCarrier734To737Upgrade', 'actualNativeUpgradeWizard']:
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
    C.exact(carrier.get('proofType'), PROOF_TYPE, 'carrier proof type')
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
        C.exact(previous.get(key), C.ORIGIN[key], 'actual734 upgrade baseline ' + key)
    C.exact(previous.get('installerSha256'), C.SHA256, 'tested734 upgrade executable')
    for key in ['passed', 'allComponentsUpdated', 'idempotent', 'serviceRemainsUnapproved', 'syntheticMarkersOnly']:
        C.exact(previous.get(key), True, 'actual734-to737 upgrade ' + key)
    C.need(type(previous.get('exactUnmanagedFilesPreserved')) is int and previous['exactUnmanagedFilesPreserved'] >= 5,
           'Missing734-to737 unmanaged-file preservation')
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
    C.exact(ui.get('clientSha256'), client.get('sha256'), 'opened737 client bytes')
    phases = ui.get('phases', [])
    C.exact([row.get('phase') for row in phases], ['initial', 'cold'], 'actual desktop phases')
    for row in phases:
        for key in ['passed', 'originalAdmissionControlReached', 'realSapp481Request', 'exactProcessPathMatched', 'normalCloseCompleted']:
            C.exact(row.get(key), True, 'desktop phase ' + key)
    for key, value in [('releaseNumber', 737), ('clientVersion', '13.10.545'), ('baseInstallerSha256', C.SHA256),
                       ('prerequisitesRetained', True), ('sqlUnchanged', True), ('genericClient', True), ('noInstalledSchoolRead', True)]:
        C.exact(package.get(key), value, 'new complete package ' + key)
    source_inputs = package.get('sourceInputs', {})
    C.exact(source_inputs.get('Client/SchoolManagement.Mobile.dll'), client.get('sha256'), 'packaged compiled client')
    C.exact(source_inputs.get('artifacts/Build435/Runtime/Backend/SchoolManagement.SyncApi.dll'), server.get('sha256'), 'packaged compiled server')
    C.exact(build.get('baseAuthenticode'), {'status': 'NotSigned', 'certificateThumbprint': None}, 'original734 signing status')
    C.exact(build.get('candidateAuthenticode'), {'status': 'NotSigned', 'certificateThumbprint': None}, 'recorded737 signing status')
    for key, value in [('ok', True), ('expectedRelease', 737), ('actualWindowsGui', True),
                       ('actualFileTransactions', True), ('actualApprovedRunningSchool', False),
                       ('actualSchoolData', False)]:
        C.exact(wizard.get(key), value, 'actual full-installer GUI upgrade ' + key)
    C.exact(wizard.get('installerSha256'), package.get('sha256'), 'GUI-tested final executable')
    C.need(isinstance(wizard.get('installerSha256'), str)
           and len(wizard['installerSha256']) == 64
           and all(c in '0123456789abcdef' for c in wizard['installerSha256']), 'Missing GUI executable hash')
    C.exact(wizard.get('beforeRelease'), {'Client':734,'Sync':734,'Setup':734}, 'GUI fixture original components')
    C.exact(wizard.get('afterRelease'), {'Client':737,'Sync':737,'Setup':737}, 'GUI-upgraded components')
    C.need(type(wizard.get('preservedUnmanagedFiles')) is int and wizard['preservedUnmanagedFiles'] >= 3,
           'GUI fixture did not prove synthetic data preservation')
    C.exact(wizard.get('checks'), WIZARD_CHECKS, 'complete native upgrade button assertions')



def main():
    import carrier737 as C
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
    verify_evidence(config, subject, pin, build, ui, compiled, package, carrier, wizard)
    exe = args.directory / 'SchoolSetup-737-x64.exe'
    C.regular(exe)
    sha = digest(exe)
    C.exact(sha, package.get('sha256'), 'delivered complete737 executable')
    parts = split_exact(exe, args.directory/'Parts')
    C.exact(digest(exe), sha, 'unchanged executable after splitting')
    report = {
        'format': 1, 'proofType': PROOF_TYPE, 'release': 737, 'displayVersion': '13.10.545', **subject,
        'applicationId': C.APPLICATION_ID, 'filename': exe.name, 'bytes': exe.stat().st_size, 'sha256': sha,
        'allComponentsRebuilt': True, 'baseRun': C.ORIGIN['run'], 'baseInstallerSha256': C.SHA256,
        'carrier': carrier, 'compiledComponents': compiled, 'authenticode': build['candidateAuthenticode'],
        'prerequisitesAndSqlUnchanged': True, 'actualFreshInstall': True, 'actualCarrier734To737Upgrade': True,
        'actualDesktopInitialAndColdAdmission': True, 'previousReleaseUpgrade': build['previousReleaseUpgrade'],
        'original722UpgradeRetested': False, 'original732UpgradeRetested': False, 'original735UpgradeRetested': False,
        'actualNativeUpgradeWizard': True, 'wizardUpgrade': wizard,
        'actualApprovedServiceStart': False, 'actualAuthenticatedSchoolEdit': False, 'largeWindowsSchoolCapacityTest': False,
        'orderedParts': parts, 'reconstructionVerified': True, 'executableBytesChangedBySplitting': False,
        'proofFiles': [{'filename': name, 'sha256': digest(reports/name)} for name in [
            'WINDOWS737_BUILD.json','DESKTOP737_UI.json','COMPILED_COMPONENTS737.json','FULL_PACKAGE_BUILD462.json','CARRIER734_INPUTS737.json','UPGRADE_WIZARD736.json','UPGRADE_WIZARD737_ADAPTER.json']],
        'limitations': build['limitations'],
    }
    (args.directory/'WINDOWS737_DELIVERY.json').write_text(json.dumps(report,indent=2)+'\n',encoding='utf-8')
    (args.directory/'SHA256SUMS.txt').write_text(sha+'  '+exe.name+'\n',encoding='ascii')
    if os.environ.get('GITHUB_OUTPUT'):
        with open(os.environ['GITHUB_OUTPUT'],'a',encoding='utf-8') as stream:
            stream.write(f'part01={str(len(parts)>1).lower()}\npart02={str(len(parts)>2).lower()}\n')
    print(json.dumps({'filename':exe.name,'bytes':exe.stat().st_size,'sha256':sha,'parts':len(parts),
                      'allRequiredWindows737ChecksPassed':True,'original732UpgradeRetested':False}))


if __name__=='__main__':main()
