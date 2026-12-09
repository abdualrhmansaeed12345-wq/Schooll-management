#!/usr/bin/env python3
"""Resolve only transferred, byte-pinned original prerequisite artifacts."""
import json
import os
from pathlib import Path
import re

config = json.loads((Path(__file__).resolve().parents[1] / 'school725/inputs.json').read_text())
base = config['windowsBase']
arch = os.environ['SCHOOL_ARCH']
if arch not in ('x64', 'x86'):
    raise ValueError('Unknown installer architecture.')
if base['sourceRepository'] != 'abdu7341311-byte/School-management' or base['sourceRun'] != 47447804862:
    raise ValueError('Original prerequisite build provenance differs.')
expected = {
    'x64': '4b12b089478f5e2ad5fc7041e0acd4031fb07434b4cfcf053b1b4ce369b4be98',
    'x86': 'e05e5fdc6615e9a0078077b1845dc082a363bbe4878937688a33fe9a18b1879a',
}
if base[arch]['sha256'] != expected[arch]:
    raise ValueError('The approved original installer checksum differs.')
run = base['transferRun']
if not isinstance(run, int) or isinstance(run, bool) or run <= 0:
    raise ValueError('Transfer the original prerequisite artifacts into this repository and pin their run before building.')
repository = config['repository']
if config.get('versionCode') == 734:
    if (repository != 'abdualrhmansaeed12345-wq/Schooll-management'
            or run != 47816665954):
        raise ValueError('The verified734 prerequisite transfer repository/run differs.')
    # This transfer happened in the original734 repository. Its run ID does not
    # identify an artifact in the new build repository, and its bytes are not
    # transferred merely by changing the current repository in inputs.json.
    repository = 'abdualr/Schoolmanagement'
name = base[arch]['artifactName']
if not re.fullmatch(r'SchoolSetup-722-base-(x64|x86)', name) or not name.endswith(arch):
    raise ValueError('Unexpected original prerequisite artifact name.')
with Path(os.environ['GITHUB_OUTPUT']).open('a') as stream:
    stream.write(f'repository={repository}\nrun={run}\nname={name}\n')
print(json.dumps({'repository': repository, 'architecture': arch, 'transferRun': run, 'artifactName': name, 'expectedSha256': expected[arch]}))
