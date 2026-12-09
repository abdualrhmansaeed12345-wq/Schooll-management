"""Bounded helpers for the exact533 private Windows build."""
from pathlib import Path, PurePosixPath
import hashlib, importlib.util, json, os, shutil, subprocess, sys, zipfile
from source533 import ROOT, WORK, SOURCE as S, EVIDENCE as E, DELIVERY, inventory as source_inventory, verify_source, sha

VERSION = '13.10.341'
RELEASE = 533
REPO = 'abdu2055lrahman-commits/schooll-managment'
TAG = 'v13.10.341-533'
E.mkdir(parents=True, exist_ok=True)
DELIVERY.mkdir(parents=True, exist_ok=True)


def read(path):
    return json.loads(Path(path).read_text(encoding='utf-8-sig'))


def write(path, value):
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(value, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')


def run(args, label, cwd=None, env=None):
    print('RUN ' + label, flush=True)
    log = E / (label + '.log')
    with log.open('w', encoding='utf-8') as stream:
        result = subprocess.run(list(map(str, args)), cwd=cwd or ROOT, env=env, stdout=stream, stderr=subprocess.STDOUT)
    if result.returncode:
        print(log.read_text(encoding='utf-8', errors='replace')[-16000:], flush=True)
        raise RuntimeError(label + ' failed')
    return log


def source():
    verify_source(S)
    return S


def relative(name):
    path = PurePosixPath(name)
    if not name or path.is_absolute() or any(x in ('', '.', '..') for x in name.split('/')) or any(x in name for x in ('\\', ':', '\0')):
        raise RuntimeError('Unsafe package path')
    return name


def inventory(root):
    return {p.relative_to(root).as_posix(): {'sha256': sha(p), 'bytes': p.stat().st_size}
            for p in sorted(Path(root).rglob('*')) if p.is_file() and p.suffix.lower() not in ('.pdb', '.tmp')}


def module(name, path):
    spec = importlib.util.spec_from_file_location(name, path)
    value = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(value)
    return value


def api(path):
    return json.loads(subprocess.check_output(['gh', 'api', path], text=True, encoding='utf-8'))


def private():
    if api('repos/' + REPO)['private'] is not True:
        raise RuntimeError('Private repository required')


def publish_private(files):
    private()
    release = api('repos/' + REPO + '/releases/tags/' + TAG)
    if not release['draft']:
        raise RuntimeError('Unreviewed replacement of published release refused')
    known = {row['name']: row for row in release['assets']}
    for value in files:
        path = Path(value)
        if path.name in known:
            if known[path.name]['digest'] != 'sha256:' + sha(path):
                raise RuntimeError('Different existing release asset: ' + path.name)
        else:
            subprocess.run(['gh', 'release', 'upload', TAG, '--repo', REPO, str(path)], check=True)
    updated = api('repos/' + REPO + '/releases/' + str(release['id']))
    for value in files:
        path = Path(value)
        row = next(item for item in updated['assets'] if item['name'] == path.name)
        if row['digest'] != 'sha256:' + sha(path) or row['size'] != path.stat().st_size:
            raise RuntimeError('Uploaded release bytes differ')


def git_blob(path):
    data = Path(path).read_bytes()
    return hashlib.sha1(('blob ' + str(len(data)) + '\0').encode() + data).hexdigest()


def baseline_gate():
    """Verify unchanged setup/identity against the independently pinned R2 commit."""
    pins = read(ROOT / 'release533/baseline514-pins.json')
    repairs = {row['path']: row for row in read(S / 'SETUP_REPAIR514_R2.json')['files']}
    allowed_repairs = {'Tools/SchoolSetup/BundleRefresh/FullPackageBuilder462.cs',
                       'Tools/SchoolSetup/Build-Setup.ps1', 'Tools/SchoolSetup/Runtime.ps1',
                       'Deployment/Hybrid435/Initialize-LocalSchool435.ps1'}
    matched, documented_repairs = [], []
    for row in pins['files']:
        path = S / relative(row['path'])
        if path.is_file() and git_blob(path) == row['gitBlob']:
            matched.append(row['path'])
            continue
        documented = repairs.get(row['path'])
        if (row['path'] not in allowed_repairs or not documented
                or documented['sha256'] != sha(path)):
            raise RuntimeError('Unapproved setup/identity change: ' + row['path'])
        documented_repairs.append(row['path'])
    return {'baselineCommit': pins['commit'], 'unchangedFiles': matched,
            'documentedR2Repairs': documented_repairs, 'originalApprovalClassesUnchanged': True}
