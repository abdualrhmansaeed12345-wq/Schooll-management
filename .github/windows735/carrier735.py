"""Exact saved734 Windows carrier for the separate735 full-build contract.

This does not replace, relabel or satisfy the historical722/732 input contract.
It verifies the recovered734 bytes and recorded receipt, then binds the actual
new-repository transfer. Real735 install/update checks run separately on Windows.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import stat
import struct
import zipfile

ROOT = Path(__file__).resolve().parents[2]
REPOSITORY = 'abdualrhmansaeed12345-wq/Schooll-management'
REPOSITORY_ID = 1489506690
APPLICATION_ID = 'com.alhumairi.schoolmanagement'
NAME = 'SchoolSetup-734-x64.exe'
BYTES = 601710698
SHA256 = '4d73804f7b3928e67ffeced65efbdc0d60c65eea4d6f402e8647797ce5cd4cd7'
MANIFEST_BYTES = 345632
MANIFEST_SHA256 = 'a89d55ed53ac70ca92e033ca6afae43d662f7bdb82d0989cbebbd431bf3ce39c'
ENTRY_COUNT = 2655
PAYLOAD_BYTES = 917687199
HISTORY_NAME = 'WINDOWS734-DELIVERY-VERIFIED.json'
HISTORY_BYTES = 5954
HISTORY_SHA256 = '23ce75643afc7fa1d137f912153ad2badcc2a47561379772f57563b8eca029ed'
RECEIPT_NAME = 'windows734-carrier-transfer-receipt.json'
ROUTE = 'verified-saved-windows734-carrier-v1'
TRANSFER_BRANCH = 'transfer/735-windows-carrier-20261209'
TRANSFER_WORKFLOW = '.github/workflows/windows735-carrier-receiver.yml'
PIN_PATH = ROOT / '.github/windows735/carrier-transfer735.json'
ORIGIN = {
    'repository': 'abdualr/Schoolmanagement', 'repositoryId': 1486948147,
    'run': 47976241851, 'artifactId': 16131452658,
    'sourceCommit': '8d1d5a442c09bf93f870dc4f05e3410f449e6fca',
    'applicationTree': 'af68de8f09b35a529acba385245cbac2ebddc7b2',
    'release': 734, 'versionName': '13.10.542', 'architecture': 'x64',
}
RELEASE = {
    'Architecture': 'x64', 'Compatibility': 1, 'Format': 1,
    'Components': {'Client': {'Number': 734, 'Version': '13.10.542'},
                   'Sync': {'Number': 734, 'Version': 'release-734'},
                   'Setup': {'Number': 734, 'Version': 'release-734'}},
}
HONEST_FLAGS = {
    'transferVerified': True, 'recoveredSavedFileCopy': True,
    'historicalAcceptanceReceiptRecovered': True,
    'historicalOriginLiveReverified': False, 'historicalRawReportsRecovered': False,
    'applicationRebuilt': False, 'release735AcceptanceClaimed': False,
    'original722InstallerRecovered': False, 'original732InstallerRecovered': False,
    'installerExecutedByReceiver': False,
}


def need(condition, message):
    if not condition:
        raise ValueError(message)


def digest(path):
    with Path(path).open('rb') as stream:
        return hashlib.file_digest(stream, 'sha256').hexdigest()


def unique_json(data):
    def pairs(rows):
        result = {}
        for key, value in rows:
            need(key not in result, 'Duplicate JSON key')
            result[key] = value
        return result
    return json.loads(data, object_pairs_hook=pairs)


def exact(value, expected, label):
    need(type(value) is type(expected) and value == expected, 'Unexpected ' + label)


def checked_config(config, architecture='x64'):
    exact(config.get('repository'), REPOSITORY, 'build repository')
    exact(config.get('applicationId'), APPLICATION_ID, 'application identity')
    exact(config.get('versionCode'), 735, 'target release')
    exact(config.get('versionName'), '13.10.543', 'target version')
    exact(architecture, 'x64', 'carrier architecture')
    need(re.fullmatch(r'[a-f0-9]{40}', config.get('applicationTree', '')), 'Missing reviewed application tree')
    return config


def checked_history(data):
    exact(len(data), HISTORY_BYTES, 'historical receipt size')
    exact(hashlib.sha256(data).hexdigest(), HISTORY_SHA256, 'historical receipt hash')
    value = unique_json(data)
    for key, expected in [('release', 734), ('displayVersion', '13.10.542'), ('architecture', 'x64'),
                          ('sourceCommit', ORIGIN['sourceCommit']), ('applicationTree', ORIGIN['applicationTree']),
                          ('buildRun', str(ORIGIN['run'])), ('applicationId', APPLICATION_ID),
                          ('filename', NAME), ('bytes', BYTES), ('sha256', SHA256)]:
        exact(value.get(key), expected, 'recorded carrier ' + key)
    for key in ['allComponentsRebuilt', 'prerequisitesAndSqlUnchanged', 'actualFreshInstall',
                'actualBaselineToCurrentUpgrade', 'actualDesktopInitialAndColdAdmission']:
        exact(value.get(key), True, 'recorded historical ' + key)
    exact(value.get('authenticode'), {'status': 'NotSigned', 'certificateThumbprint': None}, 'recorded Windows signing status')
    return value


def regular(path):
    path = Path(path)
    info = path.lstat()
    need(stat.S_ISREG(info.st_mode) and not path.is_symlink(), 'Carrier input must be a regular file')
    need(not getattr(info, 'st_file_attributes', 0) & getattr(stat, 'FILE_ATTRIBUTE_REPARSE_POINT', 0x400),
         'Carrier input cannot be a reparse point')
    return info


def verify_exe_and_history(exe, history):
    exe, history = Path(exe), Path(history)
    before = regular(exe)
    regular(history)
    exact(before.st_size, BYTES, 'saved734 executable size')
    exact(digest(exe), SHA256, 'saved734 executable hash')
    recorded = checked_history(history.read_bytes())
    footer = b'SCHOOLSETUP_PAYLOAD_V1'
    with exe.open('rb') as stream:
        exact(stream.read(2), b'MZ', 'carrier PE header')
        stream.seek(0x3c)
        pe = struct.unpack('<I', stream.read(4))[0]
        need(64 <= pe < BYTES - 6, 'Carrier PE offset is invalid')
        stream.seek(pe)
        exact(stream.read(4), b'PE\0\0', 'carrier PE signature')
        exact(struct.unpack('<H', stream.read(2))[0], 0x8664, 'carrier PE architecture')
        stream.seek(-len(footer) - 8, 2)
        length = struct.unpack('<q', stream.read(8))[0]
        exact(stream.read(), footer, 'carrier payload footer')
        need(0 < length < BYTES - len(footer) - 8, 'Carrier payload length is invalid')
        start = BYTES - len(footer) - 8 - length
        stream.seek(start)
        exact(stream.read(4), b'PK\x03\x04', 'carrier payload start')
    with zipfile.ZipFile(exe) as package:
        entries = package.infolist()
        names = [entry.filename for entry in entries]
        need(len(names) == len(set(names)) == len({name.lower() for name in names}), 'Duplicate carrier entries')
        need(all(not entry.is_dir() and not entry.flag_bits & 1
                 and stat.S_IFMT(entry.external_attr >> 16) != stat.S_IFLNK for entry in entries),
             'Carrier has non-file or encrypted entries')
        need(all(not name.startswith('/') and '\\' not in name and ':' not in name
                 and all(part not in ('', '.', '..') for part in name.split('/')) for name in names),
             'Unsafe carrier entry name')
        manifest_info = package.getinfo('payload-manifest.json')
        exact(manifest_info.file_size, MANIFEST_BYTES, 'carrier manifest size')
        raw_manifest = package.read(manifest_info)
        exact(hashlib.sha256(raw_manifest).hexdigest(), MANIFEST_SHA256, 'carrier manifest hash')
        manifest = unique_json(raw_manifest)
        need(isinstance(manifest, dict) and len(manifest) == ENTRY_COUNT, 'Carrier manifest entry count differs')
        exact(set(names), set(manifest) | {'payload-manifest.json'}, 'carrier archive membership')
        exact(sum(package.getinfo(name).file_size for name in manifest), PAYLOAD_BYTES, 'carrier unpacked byte count')
        preserved = {}
        for name, expected in manifest.items():
            need(isinstance(expected, str) and re.fullmatch(r'[a-f0-9]{64}', expected), 'Invalid carrier entry digest')
            with package.open(name) as stream:
                exact(hashlib.file_digest(stream, 'sha256').hexdigest(), expected, 'carrier entry ' + name)
            if name.startswith(('Dependencies/', 'Tools/SchoolSetup/Vpn/')) or name.lower().endswith('.sql'):
                preserved[name] = expected
        exact(unique_json(package.read('school-release.json')), RELEASE, 'carrier release metadata')
        compiled = recorded['compiledComponents']
        exact(manifest['Client/SchoolManagement.Mobile.dll'], compiled['client']['sha256'], 'historical client bytes')
        exact(manifest['artifacts/Build435/Runtime/Backend/SchoolManagement.SyncApi.dll'], compiled['server']['sha256'], 'historical server bytes')
    after = regular(exe)
    need((before.st_dev, before.st_ino, before.st_size, before.st_mtime_ns) ==
         (after.st_dev, after.st_ino, after.st_size, after.st_mtime_ns), 'Carrier changed during verification')
    return {'executableBytesVerified': True, 'payloadManifestSha256': MANIFEST_SHA256,
            'payloadEntriesVerified': ENTRY_COUNT, 'payloadUnpackedBytes': PAYLOAD_BYTES,
            'prerequisiteAndSqlFilesVerified': len(preserved),
            'preservedDigestMapSha256': hashlib.sha256(json.dumps(preserved, sort_keys=True, separators=(',', ':')).encode()).hexdigest(),
            'allPayloadEntriesVerified': True, 'releaseMetadata': RELEASE,
            'historicalReceiptSha256': HISTORY_SHA256, 'historicalReceiptVerified': True,
            'historicalAcceptanceLiveReverified': False, 'original722BytesComparedNow': False,
            'original732BytesComparedNow': False, 'installerExecuted': False}


def checked_transfer_pin(pin):
    keys = {'format', 'route', 'repository', 'repositoryId', 'run', 'attempt', 'sourceCommit',
            'branch', 'workflow', 'artifactId', 'artifactName', 'archiveBytes', 'archiveSha256', 'receiptSha256'}
    need(isinstance(pin, dict) and set(pin) == keys, 'Incomplete Windows carrier transfer pin')
    for key, expected in [('format', 1), ('route', ROUTE), ('repository', REPOSITORY),
                          ('repositoryId', REPOSITORY_ID), ('branch', TRANSFER_BRANCH), ('workflow', TRANSFER_WORKFLOW)]:
        exact(pin[key], expected, 'carrier transfer ' + key)
    for key in ['run', 'attempt', 'artifactId', 'archiveBytes']:
        need(type(pin[key]) is int and pin[key] > 0, 'Invalid carrier transfer ' + key)
    need(BYTES <= pin['archiveBytes'] <= BYTES + 1024 * 1024, 'Carrier archive size is outside its bound')
    for key, length in [('sourceCommit', 40), ('archiveSha256', 64), ('receiptSha256', 64)]:
        need(isinstance(pin[key], str) and re.fullmatch(r'[a-f0-9]{%d}' % length, pin[key]), 'Invalid carrier transfer digest')
    exact(pin['artifactName'], f"School-734-Windows-Carrier-Verified-{pin['run']}-{pin['attempt']}", 'carrier transfer artifact name')
    return pin


def read_pin():
    need(PIN_PATH.is_file() and not PIN_PATH.is_symlink(), 'Activate an observed successful Windows carrier transfer first')
    return checked_transfer_pin(unique_json(PIN_PATH.read_bytes()))


def checked_metadata(pin, run, artifacts):
    checked_transfer_pin(pin)
    for key, expected in [('id', pin['run']), ('run_attempt', pin['attempt']), ('head_sha', pin['sourceCommit']),
                          ('head_branch', pin['branch']), ('event', 'push'), ('status', 'completed'), ('conclusion', 'success')]:
        exact(run.get(key), expected, 'carrier run ' + key)
    exact(run.get('path', '').split('@')[0], TRANSFER_WORKFLOW, 'carrier workflow path')
    exact(run.get('repository', {}).get('full_name'), REPOSITORY, 'carrier run repository')
    for key in ['repository', 'head_repository']:
        exact(run.get(key, {}).get('id'), REPOSITORY_ID, 'carrier run repository ID')
    rows = artifacts.get('artifacts')
    need(isinstance(rows, list), 'Missing carrier artifact metadata')
    exact(artifacts.get('total_count'), len(rows), 'complete carrier artifact count')
    matches = [row for row in rows if row.get('name') == pin['artifactName']]
    need(len(matches) == 1, 'Ambiguous or missing carrier artifact')
    artifact = matches[0]
    for key, expected in [('id', pin['artifactId']), ('size_in_bytes', pin['archiveBytes']),
                          ('expired', False), ('digest', 'sha256:' + pin['archiveSha256'])]:
        exact(artifact.get(key), expected, 'carrier artifact ' + key)
    origin = artifact.get('workflow_run', {})
    for key, expected in [('id', pin['run']), ('head_sha', pin['sourceCommit']), ('head_branch', pin['branch']),
                          ('repository_id', REPOSITORY_ID), ('head_repository_id', REPOSITORY_ID)]:
        exact(origin.get(key), expected, 'carrier artifact origin ' + key)


def checked_receipt(pin, data):
    checked_transfer_pin(pin)
    need(len(data) <= 64 * 1024, 'Oversized carrier transfer receipt')
    exact(hashlib.sha256(data).hexdigest(), pin['receiptSha256'], 'carrier receipt hash')
    receipt = unique_json(data)
    for key, expected in {**HONEST_FLAGS, 'format': 1, 'route': ROUTE,
                          'sourceKind': 'recovered-saved-file-copy', 'sourceTransport': 'verified-git-chunks',
                          'verifiedFileName': NAME, 'verifiedBytes': BYTES, 'verifiedSha256': SHA256,
                          'historicalReceiptSha256': HISTORY_SHA256}.items():
        exact(receipt.get(key), expected, 'carrier receipt ' + key)
    exact(receipt.get('historicalOriginRecorded'), {**ORIGIN, 'liveReverified': False}, 'recorded carrier origin')
    receiver = receipt.get('receiver', {})
    for key, expected in [('repository', REPOSITORY), ('repositoryId', REPOSITORY_ID), ('branch', pin['branch']),
                          ('workflowCommit', pin['sourceCommit']), ('runId', pin['run']), ('runAttempt', pin['attempt'])]:
        exact(receiver.get(key), expected, 'carrier receiver ' + key)
    for key, length in [('chunkManifestSha256', 64), ('chunkManifestGitBlobSha1', 40), ('sourceTree', 40)]:
        need(re.fullmatch(r'[a-f0-9]{%d}' % length, receipt.get(key, '')), 'Missing carrier chunk proof')
    need(type(receipt.get('verifiedChunkCount')) is int and 0 < receipt['verifiedChunkCount'] <= 300, 'Invalid carrier chunk count')
    exact(receipt.get('payloadVerification', {}).get('payloadManifestSha256'), MANIFEST_SHA256, 'receiver payload manifest')
    exact(receipt.get('payloadVerification', {}).get('allPayloadEntriesVerified'), True, 'receiver payload verification')
    return receipt


def verify_local(directory, pin):
    directory = Path(directory)
    need(directory.is_dir() and not directory.is_symlink(), 'Carrier directory is unavailable')
    exact({p.name for p in directory.iterdir()}, {NAME, HISTORY_NAME, RECEIPT_NAME}, 'downloaded carrier membership')
    regular(directory / RECEIPT_NAME)
    receipt = checked_receipt(pin, (directory / RECEIPT_NAME).read_bytes())
    payload = verify_exe_and_history(directory / NAME, directory / HISTORY_NAME)
    exact(receipt.get('payloadVerification'), payload, 'transferred payload proof')
    return {'format': 1, 'proofType': 'windows735-from-verified734-carrier-v1',
            **ORIGIN, 'filename': NAME, 'bytes': BYTES, 'sha256': SHA256,
            'artifactTransfer': pin, 'payloadVerification': payload,
            'exactCarrierVerified': True, 'historicalAcceptanceRecordedOnly': True,
            'original722UpgradeRetested': False, 'original732UpgradeRetested': False,
            'release735Accepted': False}


def api_json(path):
    import artifact_download735 as network
    token = os.environ.get('GH_TOKEN')
    need(bool(token), 'GitHub Actions read token is unavailable')
    deadline = network._TransferDeadline(60)
    connection = response = None
    try:
        connection, sock, response = network._transfer_https_request(
            'https://api.github.com/repos/' + REPOSITORY + path,
            {'Authorization': 'Bearer ' + token, 'Accept': 'application/vnd.github+json',
             'User-Agent': 'school735-windows-carrier'}, deadline)
        need(response.status == 200, 'Carrier metadata is unavailable')
        data = bytearray()
        while True:
            deadline.limit(sock)
            block = response.read1(min(65536, 2 * 1024 * 1024 + 1 - len(data)))
            deadline.remaining()
            if not block:
                break
            data.extend(block)
            need(len(data) <= 2 * 1024 * 1024, 'Oversized carrier metadata')
        return unique_json(data)
    except Exception:
        raise ValueError('Could not obtain bounded carrier metadata') from None
    finally:
        if response is not None:
            response.close()
        if connection is not None:
            connection.close()
        deadline.close()


def retrieve(pin, directory):
    import artifact_download735
    checked_metadata(pin, api_json('/actions/runs/' + str(pin['run'])),
                     api_json('/actions/runs/' + str(pin['run']) + '/artifacts?per_page=100'))
    directory = Path(directory)
    need(not directory.exists(), 'Use a fresh carrier input directory')
    archive = directory.parent / 'windows735-carrier-transfer.zip'
    artifact_download735.download_transfer_archive(pin, archive)
    try:
        exact(archive.stat().st_size, pin['archiveBytes'], 'carrier archive bytes')
        exact(digest(archive), pin['archiveSha256'], 'carrier archive digest')
        with zipfile.ZipFile(archive) as package:
            members = package.infolist()
            exact(len(members), 3, 'carrier artifact entry count')
            exact({p.filename for p in members}, {NAME, HISTORY_NAME, RECEIPT_NAME}, 'carrier artifact membership')
            for member in members:
                need(not member.is_dir() and not member.flag_bits & 1
                     and stat.S_IFMT(member.external_attr >> 16) != stat.S_IFLNK, 'Unsafe carrier artifact member')
            exact(package.getinfo(NAME).file_size, BYTES, 'carrier artifact executable size')
            exact(package.getinfo(HISTORY_NAME).file_size, HISTORY_BYTES, 'carrier artifact history size')
            need(package.getinfo(RECEIPT_NAME).file_size <= 64 * 1024, 'Oversized carrier artifact receipt')
            checked_receipt(pin, package.read(RECEIPT_NAME))
            checked_history(package.read(HISTORY_NAME))
            directory.mkdir()
            for name in [NAME, HISTORY_NAME, RECEIPT_NAME]:
                with package.open(name) as source, (directory / name).open('xb') as output:
                    shutil.copyfileobj(source, output, 1024 * 1024)
        return verify_local(directory, pin)
    finally:
        archive.unlink(missing_ok=True)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('command', choices=['retrieve', 'verify-local'])
    parser.add_argument('--directory', type=Path)
    parser.add_argument('--output', type=Path)
    args = parser.parse_args()
    checked_config(unique_json((ROOT / '.github/school725/inputs.json').read_bytes()))
    pin = read_pin()
    directory = args.directory or Path(os.environ['RUNNER_TEMP']) / 'windows735-carrier'
    proof = retrieve(pin, directory) if args.command == 'retrieve' else verify_local(directory, pin)
    if args.output:
        need(not args.output.exists(), 'Existing carrier proof must not be replaced')
        args.output.write_text(json.dumps(proof, indent=2) + '\n', encoding='utf-8')
    print(json.dumps(proof))


if __name__ == '__main__':
    main()
