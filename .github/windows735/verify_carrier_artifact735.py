"""Independent full download/verification of the observed734 carrier artifact.

Runs only on the isolated cloud verifier branch. Does not execute the installer,
build an application, change the original carrier or claim735 acceptance.
"""
from pathlib import Path
import hashlib
import json
import os
import shutil
import stat
import subprocess
import zipfile

import carrier735 as C
import artifact_download735 as D

OBSERVED_PIN = {
    "format": 1,
    "route": "verified-saved-windows734-carrier-v1",
    "repository": "abdualrhmansaeed12345-wq/Schooll-management",
    "repositoryId": 1489506690,
    "run": 48284506665,
    "attempt": 1,
    "sourceCommit": "82614cad9f1fad4cee1f5d82a9665e1ec8eb1b37",
    "branch": "transfer/735-windows-carrier-20261209",
    "workflow": ".github/workflows/windows735-carrier-receiver.yml",
    "artifactId": 16273992051,
    "artifactName": "School-734-Windows-Carrier-Verified-48284506665-1",
    "archiveBytes": 601720131,
    "archiveSha256": "636003081b785a5d164172aa882d4e188a767b38c47dcefaad6d1ca2e4952101",
    "receiptSha256": "1aa625cb73e886c5a0f10c3343bd9d3cef637ee040f5c1dc5eef90820a72af43"
}
RECEIVER_TREE = '6ba659cd5f1adbdb19f3ccfe4e93b3f7ffa43ef6'
VERIFIER_BRANCH = 'qa/735-carrier-roundtrip-20261209'
CHUNK_MANIFEST_SHA256 = 'b4efec43515c3729bcc59048d84b6b6ef1fcfc539803180d6858655dae696bbd'
CHUNK_MANIFEST_GIT_SHA1 = '5279045f6100a33867d12536c6e8b49aa8de6d40'


def main():
    for name, expected in [('GITHUB_REPOSITORY', C.REPOSITORY),
                           ('GITHUB_REPOSITORY_ID', str(C.REPOSITORY_ID)),
                           ('GITHUB_REF', 'refs/heads/' + VERIFIER_BRANCH),
                           ('GITHUB_EVENT_NAME', 'push'), ('RUNNER_ENVIRONMENT', 'github-hosted')]:
        C.exact(os.environ.get(name), expected, 'isolated verifier environment ' + name)
    checkout = subprocess.check_output(['git', 'rev-parse', 'HEAD'], text=True, encoding='ascii', timeout=30).strip()
    C.exact(checkout, os.environ['GITHUB_SHA'], 'actual verifier checkout')
    for name, expected in [
            ('carrier735.py', '5655b5e4149db6fa73d9031adfbc7818184c828bd515bbe59e1726552c3a1026'),
            ('artifact_download735.py', '9565b8769afc5bada89816ffc895e2b39353412e2feab325421e9be4788e8049')]:
        C.exact(C.digest(Path(__file__).with_name(name)), expected, 'unchanged reviewed helper ' + name)
    C.checked_transfer_pin(OBSERVED_PIN)
    run = C.api_json('/actions/runs/' + str(OBSERVED_PIN['run']))
    artifacts = C.api_json('/actions/runs/' + str(OBSERVED_PIN['run']) + '/artifacts?per_page=100')
    C.checked_metadata(OBSERVED_PIN, run, artifacts)
    work = Path(os.environ['RUNNER_TEMP']) / 'windows735-carrier-roundtrip'
    C.need(not work.exists(), 'Use a fresh disposable verification directory')
    work.mkdir()
    archive = work / 'carrier.zip'
    D.download_transfer_archive(OBSERVED_PIN, archive)
    C.regular(archive)
    size = archive.stat().st_size
    archive_sha = C.digest(archive)
    C.exact(size, OBSERVED_PIN['archiveBytes'], 'actual downloaded archive byte count')
    C.exact(archive_sha, OBSERVED_PIN['archiveSha256'], 'actual downloaded archive digest')
    extracted = work / 'extracted'
    with zipfile.ZipFile(archive) as package:
        members = package.infolist()
        C.exact(len(members), 3, 'downloaded artifact entry count')
        C.exact({member.filename for member in members}, {C.NAME, C.HISTORY_NAME, C.RECEIPT_NAME},
                'downloaded artifact exact membership')
        for member in members:
            C.need(not member.is_dir() and not member.flag_bits & 1
                   and stat.S_IFMT(member.external_attr >> 16) != stat.S_IFLNK, 'Unsafe archive member')
        C.exact(package.getinfo(C.NAME).file_size, C.BYTES, 'archived original EXE byte count')
        C.exact(package.getinfo(C.HISTORY_NAME).file_size, C.HISTORY_BYTES, 'archived history byte count')
        C.need(package.getinfo(C.RECEIPT_NAME).file_size <= 64 * 1024, 'Oversized transfer receipt')
        receipt_bytes = package.read(C.RECEIPT_NAME)
        receipt_sha = hashlib.sha256(receipt_bytes).hexdigest()
        C.exact(receipt_sha, OBSERVED_PIN['receiptSha256'], 'receipt digest observed in the receiver log')
        receipt = C.checked_receipt(OBSERVED_PIN, receipt_bytes)
        C.exact(receipt.get('sourceTree'), RECEIVER_TREE, 'exact reviewed receiver tree')
        C.exact(receipt.get('chunkManifestSha256'), CHUNK_MANIFEST_SHA256, 'receiver chunk manifest')
        C.exact(receipt.get('chunkManifestGitBlobSha1'), CHUNK_MANIFEST_GIT_SHA1, 'receiver manifest Git blob')
        C.exact(receipt.get('verifiedChunkCount'), 192, 'complete receiver chunk count')
        C.checked_history(package.read(C.HISTORY_NAME))
        extracted.mkdir()
        for name in [C.NAME, C.HISTORY_NAME, C.RECEIPT_NAME]:
            with package.open(name) as source, (extracted / name).open('xb') as output:
                shutil.copyfileobj(source, output, 1024 * 1024)
    pin = dict(OBSERVED_PIN, archiveBytes=size, archiveSha256=archive_sha, receiptSha256=receipt_sha)
    C.checked_metadata(pin, run, artifacts)
    carrier_proof = C.verify_local(extracted, pin)
    C.exact(C.digest(archive), archive_sha, 'downloaded ZIP unchanged during full verification')
    exact_files = [{'filename': name, 'bytes': (extracted / name).stat().st_size,
                    'sha256': C.digest(extracted / name)}
                   for name in [C.NAME, C.HISTORY_NAME, C.RECEIPT_NAME]]
    proof = {
        'format': 1, 'proofType': 'independent-windows734-carrier-artifact-roundtrip-v1',
        'verifier': {'repository': C.REPOSITORY, 'repositoryId': C.REPOSITORY_ID,
                     'sourceCommit': checkout, 'branch': VERIFIER_BRANCH,
                     'run': int(os.environ['GITHUB_RUN_ID']), 'attempt': int(os.environ['GITHUB_RUN_ATTEMPT'])},
        'receiverTree': RECEIVER_TREE, 'pin': pin,
        'wholeArchiveDownloadedAndHashed': True, 'exactThreeMembersVerified': True,
        'all2655PayloadEntriesReverified': True, 'carrierProof': carrier_proof, 'files': exact_files,
        'installerExecuted': False, 'applicationRebuilt': False, 'release735Accepted': False,
        'original722UpgradeRetested': False, 'original732UpgradeRetested': False,
    }
    reports = Path(os.environ['RUNNER_TEMP']) / 'windows735-carrier-roundtrip-proof'
    reports.mkdir(exist_ok=False)
    for name, value in [('carrier-transfer735.live.json', pin), ('TRANSFER-VERIFICATION.json', proof),
                        ('receiver-run.json', run), ('receiver-artifacts.json', artifacts)]:
        with (reports / name).open('x', encoding='utf-8') as output:
            output.write(json.dumps(value, indent=2) + '\n')
    for name in [C.HISTORY_NAME, C.RECEIPT_NAME]:
        shutil.copyfile(extracted / name, reports / name)
    print('CARRIER735_CONSUMER_PIN=' + json.dumps(pin, separators=(',', ':')))
    print('CARRIER735_ARCHIVE_VERIFICATION=' + json.dumps(proof, separators=(',', ':')))


if __name__ == '__main__':
    main()
