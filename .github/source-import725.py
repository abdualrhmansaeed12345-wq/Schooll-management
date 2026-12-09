"""Import the owner's verified source archive without granting workflow writes to CI."""
from pathlib import Path, PurePosixPath
import hashlib
import json
import os
import zipfile

archive = Path('SchoolManagement-723-Latest-Source.zip')
expected = '253dac19add0adedfe46b0cc41da53a372a4472cedf17b9db8e316f6cdcd8649'
assert hashlib.sha256(archive.read_bytes()).hexdigest() == expected, 'Archive mismatch'
with zipfile.ZipFile(archive) as source:
    entries = source.infolist()
    names = [entry.filename for entry in entries]
    assert len(names) == len(set(names)) == 3394, 'Source entry count mismatch'
    manifest = json.loads(source.read('SOURCE-MANIFEST.json'))
    records = {row['path']: row for row in manifest['records']}
    assert set(names) == set(records) | {'SOURCE-MANIFEST.json'}
    assert manifest['sourceFiles'] == 3390
    verified = {}
    for entry in entries:
        name = entry.filename
        path = PurePosixPath(name)
        assert not path.is_absolute() and '..' not in path.parts and '.git' not in path.parts
        assert not entry.is_dir() and not entry.flag_bits & 1
        raw = source.read(entry)
        if name in records:
            row = records[name]
            assert len(raw) == row['bytes']
            assert hashlib.sha256(raw).hexdigest() == row['sha256'], name
            if row['kind'] == 'repository-source':
                assert hashlib.sha1(b'blob ' + str(len(raw)).encode() + b'\0' + raw).hexdigest() == row['gitBlob'], name
        verified[name] = (raw, entry.external_attr >> 16)
    imported = 0
    workflows = 0
    for name, (raw, mode) in verified.items():
        if name.startswith('.github/workflows/'):
            workflows += 1
            continue
        destination = Path(name)
        destination.parent.mkdir(parents=True, exist_ok=True)
        destination.write_bytes(raw)
        if mode:
            os.chmod(destination, mode & 0o777)
        imported += 1
print(json.dumps({'archiveSha256': expected, 'sourceFilesVerified': 3390, 'entriesVerified': 3394,
                  'importedFiles': imported, 'workflowsReservedForOwnerConnector': workflows}))
