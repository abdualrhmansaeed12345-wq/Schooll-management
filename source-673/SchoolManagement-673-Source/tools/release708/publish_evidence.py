#!/usr/bin/env python3
"""Preserve bounded synthetic PNG/PDF/JSON QA evidence when Actions storage is full."""
import argparse
import base64
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess


def api(path, method='GET', payload=None, allow_missing=False):
    command = ['gh', 'api', '--method', method, path]
    if payload is not None:
        command += ['--input', '-']
    result = subprocess.run(command, input=json.dumps(payload) if payload is not None else None,
                            text=True, capture_output=True)
    if result.returncode:
        if allow_missing and '404' in result.stderr:
            return None
        raise RuntimeError('GitHub evidence operation failed: ' + result.stderr[:400])
    return json.loads(result.stdout) if result.stdout.strip() else None


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--folder', type=Path, required=True)
    parser.add_argument('--scope', choices=['source', 'browser', 'android'], required=True)
    parser.add_argument('--source-sha', required=True)
    args = parser.parse_args()
    assert re.fullmatch('[0-9a-f]{40}', args.source_sha)
    run = os.environ['GITHUB_RUN_ID']
    assert run.isdecimal()
    repo = os.environ['GITHUB_REPOSITORY']
    branch = 'qa/708-evidence'
    prefix = f'qa-artifacts708/{args.source_sha}/{run}/{args.scope}'
    files = sorted(p for p in args.folder.rglob('*') if p.is_file() and p.suffix.lower() in ('.png', '.pdf', '.json'))
    if not files:
        print('No synthetic visual files were produced in this phase')
        return
    assert len(files) <= 100 and sum(p.stat().st_size for p in files) <= 60_000_000
    elements, hashes = [], {}
    for file in files:
        assert not file.is_symlink() and file.stat().st_size <= 10_000_000
        name = file.relative_to(args.folder).as_posix()
        data = file.read_bytes()
        sha = api(f'repos/{repo}/git/blobs', 'POST', {'encoding': 'base64', 'content': base64.b64encode(data).decode()})['sha']
        elements.append({'path': prefix + '/' + name, 'mode': '100644', 'type': 'blob', 'sha': sha})
        hashes[name] = hashlib.sha256(data).hexdigest()
    report = {'release': 708, 'sourceCommit': args.source_sha, 'workflowRunId': int(run),
              'scope': args.scope, 'syntheticOnly': True, 'productionTouched': False, 'sha256': hashes}
    metadata = api(f'repos/{repo}/git/blobs', 'POST', {'encoding': 'utf-8', 'content': json.dumps(report, indent=2) + '\n'})
    elements.append({'path': prefix + '/EVIDENCE708.json', 'mode': '100644', 'type': 'blob', 'sha': metadata['sha']})
    ref_path = f'repos/{repo}/git/ref/heads/{branch}'
    if api(ref_path, allow_missing=True) is None:
        try:
            api(f'repos/{repo}/git/refs', 'POST', {'ref': 'refs/heads/' + branch, 'sha': args.source_sha})
        except RuntimeError:
            if api(ref_path, allow_missing=True) is None:
                raise
    for attempt in range(3):
        head = api(ref_path)['object']['sha']
        commit = api(f'repos/{repo}/git/commits/{head}')
        tree = api(f'repos/{repo}/git/trees', 'POST', {'base_tree': commit['tree']['sha'], 'tree': elements})
        created = api(f'repos/{repo}/git/commits', 'POST', {'message': f'Preserve synthetic 708 {args.scope} evidence for run {run}',
                      'tree': tree['sha'], 'parents': [head]})
        try:
            api(f'repos/{repo}/git/refs/heads/{branch}', 'PATCH', {'sha': created['sha'], 'force': False})
            break
        except RuntimeError:
            if attempt == 2 or api(ref_path)['object']['sha'] == head:
                raise
    print(json.dumps({'branch': branch, 'path': prefix, 'commit': created['sha'], 'files': len(files),
                      'sourceCommit': args.source_sha, 'workflowRunId': int(run)}))


if __name__ == '__main__':
    main()
