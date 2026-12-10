import hashlib
import json
from pathlib import Path
import subprocess
import xml.etree.ElementTree as ET

root = Path(__file__).resolve().parent.parent
manifest = json.loads((root / 'ci/windows510-source-manifest.json').read_text(encoding='utf-8'))
files = manifest['files']
if manifest['release'] != 510 or manifest['version'] != '13.10.318':
    raise SystemExit('Wrong release manifest')
aggregate = hashlib.sha256(json.dumps(files, sort_keys=True, separators=(',', ':')).encode()).hexdigest()
if aggregate != manifest['source_aggregate_sha256']:
    raise SystemExit('Source manifest aggregate mismatch')
expected = {item['path']: item for item in files}
parts_manifest = json.loads((root / 'ci/windows510-source-parts.json').read_text(encoding='utf-8'))
part_paths = set()
for item in parts_manifest['files']:
    target = Path(item['path'])
    if target.is_absolute() or '..' in target.parts or item['path'] not in expected:
        raise SystemExit('Unsafe source reconstruction target')
    wanted = expected[item['path']]
    if item['sha256'] != wanted['sha256'] or item['bytes'] != wanted['bytes']:
        raise SystemExit('Source part manifest differs from reviewed source manifest')
    blocks = []
    for part in item['parts']:
        p = Path(part['path'])
        if p.is_absolute() or '..' in p.parts or not part['path'].startswith('ci/source-parts/') or part['path'] in part_paths:
            raise SystemExit('Unsafe/repeated plain-text source part')
        part_paths.add(part['path'])
        file = root / p
        if file.is_symlink() or not file.is_file():
            raise SystemExit('Missing or linked source part')
        block = file.read_bytes()
        block.decode('utf-8')  # Every part remains ordinary source text.
        if len(block) != part['bytes'] or hashlib.sha256(block).hexdigest() != part['sha256']:
            raise SystemExit('Source part changed')
        blocks.append(block)
    restored = b''.join(blocks)
    if len(restored) != wanted['bytes'] or hashlib.sha256(restored).hexdigest() != wanted['sha256']:
        raise SystemExit('Reconstructed source does not match reviewed original bytes')
    output = root / target
    if output.exists() and output.read_bytes() != restored:
        raise SystemExit('Refusing to replace different existing source bytes')
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_bytes(restored)
seen = set()
for item in files:
    relative = Path(item['path'])
    if relative.is_absolute() or '..' in relative.parts or item['path'] in seen:
        raise SystemExit('Unsafe or repeated source path')
    seen.add(item['path'])
    p = root / relative
    if p.is_symlink() or not p.is_file():
        raise SystemExit('Missing or linked input: ' + item['path'])
    content = p.read_bytes()
    if len(content) != item['bytes'] or hashlib.sha256(content).hexdigest() != item['sha256']:
        raise SystemExit('Changed reviewed source input: ' + item['path'])
allowed_meta = {'ci/windows509-source-parts.json', 'ci/verify-windows509-inputs.py', '.github/workflows/windows509.yml', 'ci/windows509-source-manifest.json', 'ci/windows509-prerequisites.ps1', 'ci/android509-build.sh', 'ci/windows509-build.ps1', '.github/workflows/android509.yml'} | {'.github/workflows/android510.yml', 'ci/android510-build.sh','.github/workflows/windows510.yml', 'ci/windows510-build.ps1', 'ci/windows510-prerequisites.ps1', 'ci/verify-windows510-inputs.py', 'ci/windows508-source-manifest.json', 'ci/windows508-source-parts.json','README.md', '.github/workflows/android-apk507.yml', '.github/workflows/windows508.yml',
                'ci/windows510-source-manifest.json', 'ci/verify-windows508-inputs.py',
                'ci/windows510-source-parts.json',
                'ci/windows508-build.ps1', 'ci/windows508-prerequisites.ps1',
                'ci/release508-source-checkpoint.json'}
tracked = subprocess.check_output(['git', 'ls-files', '-z'], cwd=root).decode().split('\0')
for name in filter(None, tracked):
    if name not in seen and name not in allowed_meta and name not in part_paths:
        raise SystemExit('Unreviewed tracked input: ' + name)
    if Path(name).suffix.lower() in {'.xlsx', '.xls', '.csv', '.db', '.db3', '.sqlite', '.sqlite3', '.log', '.private', '.pfx', '.pem', '.key'}:
        raise SystemExit('Local-only data format in tracked tree: ' + name)
project = ET.parse(root / 'SchoolManagement.Mobile.csproj').getroot()
for key, expected in [('ApplicationVersion', '510'), ('ApplicationDisplayVersion', '13.10.318'),
                      ('ApplicationId', 'com.alhumairi.schoolmanagement')]:
    values = [n.text for n in project.iter(key)]
    if not values or values[0] != expected:
        raise SystemExit('Unexpected application identity/version: ' + key)
print(json.dumps({'verified_source_files': len(files), 'source_aggregate_sha256': aggregate,
                  'release': 510, 'local_only_assets_uploaded': False}))
