"""Resolve the exact previously delivered730 EXE for a real upgrade check."""
from __future__ import annotations

import argparse
import json
import os
from pathlib import Path


EXPECTED = {
    'release': 730,
    'run': 47714385512,
    'sourceCommit': 'c85579f35feda2c5723a2d6c5480729bd58e55b3',
    'applicationTree': '7dd176d0c755508faf5a749ccaa4c965501111b7',
    'x64': {
        'artifactName': 'SchoolSetup-730-x64',
        'filename': 'SchoolSetup-730-x64.exe',
        'sha256': '9e4e8d378852c6e7d2e9bc079c301417389e904dd0e90edb66113695b9270769',
    },
    'x86': {
        'artifactName': 'SchoolSetup-730-x86',
        'filename': 'SchoolSetup-730-x86.exe',
        'sha256': '7960abde9c91825635067c85d8f53baa9fae480421e15130a896fc42100280fb',
    },
}


def resolve(config, architecture):
    if architecture not in ('x64', 'x86'):
        raise ValueError('Unknown installer architecture.')
    if config.get('repository') != 'abdu2053lrahman-a11y/School-managment':
        raise ValueError('The previous delivery belongs to another repository.')
    if config.get('windowsPreviousRelease') != EXPECTED:
        raise ValueError('The previous730 installer provenance differs from the delivered build.')
    release = config.get('versionCode')
    if isinstance(release, bool) or not isinstance(release, int) or release <= EXPECTED['release']:
        raise ValueError('Changed component bytes require a later release number.')
    return {'run': EXPECTED['run'], 'name': EXPECTED[architecture]['artifactName'],
            'filename': EXPECTED[architecture]['filename'],
            'sha256': EXPECTED[architecture]['sha256']}


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--json-only', action='store_true',
                        help='Validate the same contract without writing workflow outputs.')
    args = parser.parse_args()
    config = json.loads((Path(__file__).resolve().parents[1] / 'school725/inputs.json').read_text())
    proof = resolve(config, os.environ['SCHOOL_ARCH'])
    if not args.json_only:
        with Path(os.environ['GITHUB_OUTPUT']).open('a', encoding='utf-8') as stream:
            for key, value in proof.items():
                stream.write(f'{key}={value}\n')
    print(json.dumps(proof))


if __name__ == '__main__':
    main()
