"""Resolve the exact delivered731 EXE for the reviewed732 upgrade check."""
from __future__ import annotations

import argparse
import json
import os
from pathlib import Path
import re
import urllib.request


EXPECTED = {
    'release': 731,
    'run': 47746024564,
    'sourceCommit': '262f19b3c80d78bd3fa930d4d83e0146a0ed5491',
    'applicationTree': 'fc5d43ad112e69c07e1c8f45319d09f31f23e3c4',
    'x64': {
        'artifactName': 'SchoolSetup-731-x64',
        'filename': 'SchoolSetup-731-x64.exe',
        'sha256': '8d253826b5084a855e5bc93158fdb85e1697ad294fa2ea09e1dfaa2bd401ae65',
    },
    'x86': {
        'artifactName': 'SchoolSetup-731-x86',
        'filename': 'SchoolSetup-731-x86.exe',
        'sha256': 'ff59386fb607f4008404466ae1b44be376e7e9fe5518ee15e6ab06a56382bbe7',
    },
}

ORIGIN_REPOSITORY = 'abdu2053lrahman-a11y/School-managment'
TARGET_REPOSITORY = 'abdualr/Schoolmanagement'
TRANSFER_PATH = Path(__file__).with_name('windows-transfer732.json')


def checked_transfer(value):
    """The relocation pin is separate from the immutable delivered731 origin."""
    fixed = {
        'format': 1, 'repository': TARGET_REPOSITORY,
        'branch': 'transfer/732-prerequisites',
        'workflowPath': '.github/workflows/prerequisites732-transfer.yml',
        'sourceRepository': ORIGIN_REPOSITORY, 'sourceRun': EXPECTED['run'],
        'sourceCommit': EXPECTED['sourceCommit'], 'applicationTree': EXPECTED['applicationTree'],
        'artifactName': EXPECTED['x64']['artifactName'],
        'filename': EXPECTED['x64']['filename'], 'sha256': EXPECTED['x64']['sha256'],
        'completed': True, 'bytesChanged': False,
    }
    dynamic = {'transferRun', 'transferAttempt', 'transferCommit', 'encryptedRequestGitBlob',
               'artifactId', 'artifactSha256'}
    if not isinstance(value, dict) or set(value) != set(fixed) | dynamic:
        raise ValueError('The exact Windows731 transfer receipt and artifact metadata are required.')
    if any(type(value.get(key)) is not type(expected) or value.get(key) != expected
           for key, expected in fixed.items()):
        raise ValueError('The Windows731 transfer identity or byte-preservation proof differs.')
    for key in ('transferRun', 'transferAttempt', 'artifactId'):
        if type(value[key]) is not int or value[key] <= 0:
            raise ValueError('Complete the Windows731 transfer before building: ' + key)
    for key, length in (('transferCommit', 40), ('encryptedRequestGitBlob', 40), ('artifactSha256', 64)):
        if not re.fullmatch('[a-f0-9]{' + str(length) + '}', str(value[key])):
            raise ValueError('Missing exact Windows731 transfer identity: ' + key)
    return value


def read_transfer():
    return checked_transfer(json.loads(TRANSFER_PATH.read_text(encoding='utf-8')))


def checked_transfer_metadata(pin, run, artifacts):
    checked_transfer(pin)
    if (run.get('id') != pin['transferRun'] or run.get('run_attempt') != pin['transferAttempt']
            or run.get('head_sha') != pin['transferCommit'] or run.get('head_branch') != pin['branch']
            or run.get('path', '').split('@')[0] != pin['workflowPath']
            or run.get('event') not in ('push', 'workflow_dispatch')
            or run.get('status') != 'completed' or run.get('conclusion') != 'success'):
        raise ValueError('The pinned Windows731 transfer run has not completed successfully.')
    rows = artifacts.get('artifacts', [])
    if artifacts.get('total_count') != len(rows):
        raise ValueError('The transfer artifact inventory is incomplete.')
    found = [row for row in rows if row.get('name') == pin['artifactName']]
    if (len(found) != 1 or found[0].get('id') != pin['artifactId']
            or found[0].get('expired') is not False
            or found[0].get('digest') != 'sha256:' + pin['artifactSha256']):
        raise ValueError('The transferred Windows731 artifact differs or has expired.')


def verify_transfer_remote(pin):
    token = os.environ.get('GH_TOKEN')
    if not token:
        raise ValueError('Authenticated read access is required to verify transfer metadata.')
    def get(suffix):
        request = urllib.request.Request('https://api.github.com/repos/' + TARGET_REPOSITORY + suffix,
            headers={'Authorization': 'Bearer ' + token, 'Accept': 'application/vnd.github+json',
                     'X-GitHub-Api-Version': '2022-11-28'})
        with urllib.request.urlopen(request, timeout=30) as response:
            data = response.read(2 * 1024 * 1024 + 1)
        if len(data) > 2 * 1024 * 1024:
            raise ValueError('Transfer metadata exceeded the bounded response size.')
        return json.loads(data)
    route = '/actions/runs/' + str(pin['transferRun'])
    checked_transfer_metadata(pin, get(route), get(route + '/artifacts?per_page=100'))


def checked_downloaded_receipt(pin, receipt):
    expected = {key: value for key, value in pin.items() if key not in ('artifactId', 'artifactSha256')}
    if receipt != expected:
        raise ValueError('The downloaded Windows731 transfer receipt differs from its committed pin.')


def resolve(config, architecture, transfer=None):
    if architecture not in ('x64', 'x86'):
        raise ValueError('Unknown installer architecture.')
    if config.get('repository') not in (ORIGIN_REPOSITORY, TARGET_REPOSITORY):
        raise ValueError('The previous delivery belongs to another repository.')
    if config.get('windowsPreviousRelease') != EXPECTED:
        raise ValueError('The previous731 installer provenance differs from the delivered build.')
    release = config.get('versionCode')
    if isinstance(release, bool) or not isinstance(release, int) or release != 732:
        raise ValueError('This reviewed predecessor contract belongs to release732 only.')
    if config.get('versionName') != '13.10.540':
        raise ValueError('The release732 display version differs from the reviewed identity.')
    run = EXPECTED['run']
    if config.get('repository') == TARGET_REPOSITORY:
        if architecture != 'x64':
            raise ValueError('Only the requested x64 predecessor was transferred to this repository.')
        pin = checked_transfer(transfer) if transfer is not None else read_transfer()
        if config.get('windowsBase', {}).get('transferRun') != pin['transferRun']:
            raise ValueError('The prerequisite and predecessor inputs must use the same verified transfer run.')
        run = pin['transferRun']
    return {'run': run, 'name': EXPECTED[architecture]['artifactName'],
            'filename': EXPECTED[architecture]['filename'],
            'sha256': EXPECTED[architecture]['sha256']}


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--json-only', action='store_true',
                        help='Validate the same contract without writing workflow outputs.')
    parser.add_argument('--verify-transfer', action='store_true',
                        help='Require the pinned successful run and exact unexpired artifact from GitHub.')
    parser.add_argument('--verify-receipt', type=Path,
                        help='Match the downloaded public receipt to the committed transfer pin.')
    args = parser.parse_args()
    config = json.loads((Path(__file__).resolve().parents[1] / 'school725/inputs.json').read_text())
    proof = resolve(config, os.environ['SCHOOL_ARCH'])
    if args.verify_transfer or args.verify_receipt:
        if config.get('repository') != TARGET_REPOSITORY:
            raise ValueError('Transfer validation belongs to the new repository only.')
        pin = read_transfer()
        if args.verify_transfer:
            verify_transfer_remote(pin)
        if args.verify_receipt:
            if args.verify_receipt.is_symlink() or args.verify_receipt.stat().st_size > 1024 * 1024:
                raise ValueError('Invalid downloaded predecessor receipt.')
            checked_downloaded_receipt(pin, json.loads(args.verify_receipt.read_text(encoding='utf-8')))
    if not args.json_only:
        with Path(os.environ['GITHUB_OUTPUT']).open('a', encoding='utf-8') as stream:
            for key, value in proof.items():
                stream.write(f'{key}={value}\n')
    print(json.dumps(proof))


if __name__ == '__main__':
    main()
