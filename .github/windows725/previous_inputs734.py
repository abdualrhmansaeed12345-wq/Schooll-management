"""Pin the verified732 x64 installer for the real734 preservation/upgrade gate."""
from __future__ import annotations
import argparse
import json
import os
from pathlib import Path
import urllib.request

BUILD_REPOSITORY = 'abdualrhmansaeed12345-wq/Schooll-management'
ORIGIN_REPOSITORY = 'abdualr/Schoolmanagement'
ORIGIN_REPOSITORY_ID = 1486948147
EXPECTED = {
    'release': 732, 'run': 47830093753,
    'sourceCommit': '8d669cfa2554edae75155d7ad850d62ee122c51f',
    'applicationTree': 'ee3fd945284b4fb97bc783f775ded5e52e119754',
    'x64': {'artifactName':'SchoolSetup-732-x64', 'filename':'SchoolSetup-732-x64.exe',
            'sha256':'2fafaae75564da13ea486ed0aec0c2792996412aa6490a379bfe3884a08340d6'},
}
ARTIFACT_ID = 16066716208
ARTIFACT_DIGEST = 'sha256:f81d876448d615f4ba27bdb23e62237116baeba05120ab66903efefb159fb70e'

def resolve(config, architecture):
    if architecture != 'x64':
        raise ValueError('Only the requested x64 installer is approved for734.')
    if config.get('repository') != BUILD_REPOSITORY or config.get('windowsPreviousRelease') != EXPECTED:
        raise ValueError('The verified732 installer provenance differs.')
    if type(config.get('versionCode')) is not int or config['versionCode'] != 734 or config.get('versionName') != '13.10.542':
        raise ValueError('This predecessor contract belongs to734 /13.10.542 only.')
    return {'repository':ORIGIN_REPOSITORY,'run':EXPECTED['run'],'name':EXPECTED['x64']['artifactName'],
            'filename':EXPECTED['x64']['filename'],'sha256':EXPECTED['x64']['sha256']}

def check_metadata(run, artifacts):
    origin = run.get('repository') or {}
    if (origin.get('full_name') != ORIGIN_REPOSITORY or origin.get('id') != ORIGIN_REPOSITORY_ID
            or run.get('id') != EXPECTED['run'] or run.get('head_sha') != EXPECTED['sourceCommit']
            or run.get('path','').split('@')[0] != '.github/workflows/windows725-full-installer.yml'
            or run.get('status') != 'completed' or run.get('conclusion') != 'success'):
        raise ValueError('The exact732 installer build did not complete successfully.')
    rows = artifacts.get('artifacts', [])
    matches = [r for r in rows if r.get('name') == EXPECTED['x64']['artifactName']]
    if (artifacts.get('total_count') != len(rows) or len(matches) != 1
            or matches[0].get('id') != ARTIFACT_ID or matches[0].get('expired') is not False
            or matches[0].get('digest') != ARTIFACT_DIGEST):
        raise ValueError('The exact732 archive differs, is ambiguous, or has expired.')
    artifact_run = matches[0].get('workflow_run') or {}
    if (artifact_run.get('id') != EXPECTED['run']
            or artifact_run.get('repository_id') != ORIGIN_REPOSITORY_ID
            or artifact_run.get('head_repository_id') != ORIGIN_REPOSITORY_ID
            or artifact_run.get('head_sha') != EXPECTED['sourceCommit']):
        raise ValueError('The exact732 archive belongs to another repository or source build.')

def verify_remote():
    token = os.environ.get('GH_TOKEN')
    if not token:
        raise ValueError('Authenticated metadata read is required.')
    def get(suffix):
        request = urllib.request.Request('https://api.github.com/repos/' + ORIGIN_REPOSITORY + suffix,
            headers={'Authorization':'Bearer ' + token,'Accept':'application/vnd.github+json'})
        with urllib.request.urlopen(request, timeout=30) as response:
            body = response.read(2*1024*1024+1)
        if len(body) > 2*1024*1024:
            raise ValueError('Oversized predecessor metadata.')
        return json.loads(body)
    route='/actions/runs/'+str(EXPECTED['run'])
    check_metadata(get(route),get(route+'/artifacts?per_page=100'))

def main():
    parser=argparse.ArgumentParser();parser.add_argument('--json-only',action='store_true')
    parser.add_argument('--verify-remote',action='store_true');args=parser.parse_args()
    config=json.loads((Path(__file__).resolve().parents[1]/'school725/inputs.json').read_text(encoding='utf-8'))
    proof=resolve(config,os.environ['SCHOOL_ARCH'])
    if args.verify_remote: verify_remote()
    if not args.json_only:
        with Path(os.environ['GITHUB_OUTPUT']).open('a',encoding='utf-8') as stream:
            for key,value in proof.items():stream.write(f'{key}={value}\n')
    print(json.dumps(proof))

if __name__=='__main__':main()
