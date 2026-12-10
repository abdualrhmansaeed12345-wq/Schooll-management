#!/usr/bin/env python3
"""Prepare the exact private-repository source manifest; no upload or git mutation.

The generated offline validator is ordinary trusted source text, split only to
keep individual repository API transfers bounded. Every part and the full file
are SHA-256-bound; CI reconstructs the original before building either platform.
"""
import hashlib
import json
from pathlib import Path
import subprocess

ROOT = Path(__file__).resolve().parents[2]
META = {'ci/windows512-source-manifest.json', 'ci/windows512-source-parts.json'}
GENERATED = 'Resources/Raw/local-business-rules512.js'
PREFIX = 'ci/source-parts/local-business-rules512/'
BLOCKED = {'.xlsx','.xls','.csv','.db','.db3','.sqlite','.sqlite3','.log','.private','.pfx','.pem','.key','.keystore','.apk','.aab','.exe','.dll','.zip','.nupkg'}


def sha(content):
    return hashlib.sha256(content).hexdigest()


def main():
    subprocess.run(['node','Tools/LocalValidation512/generate.cjs','--check'], cwd=ROOT, check=True, stdout=subprocess.DEVNULL)
    counts=json.loads((ROOT/'ci/acceptance512.json').read_text())
    for section in ('http','node','browser','native'):
        if any(type(value) is not int or value <= 0 for value in counts[section].values()):
            raise ValueError('Acceptance counts must be pinned before freezing source: '+section)
    data=(ROOT/GENERATED).read_bytes()
    parts=[];offset=0
    while offset<len(data):
        end=min(len(data),offset+180000)
        while end<len(data) and data[end]&0xc0==0x80:
            end-=1
        block=data[offset:end];block.decode('utf-8')
        name=PREFIX+f'part-{len(parts)+1:03d}.txt'
        file=ROOT/name;file.parent.mkdir(parents=True,exist_ok=True);file.write_bytes(block)
        parts.append({'path':name,'bytes':len(block),'sha256':sha(block)});offset=end
    owned={item['path'] for item in parts}
    for file in (ROOT/PREFIX).glob('part-*.txt'):
        if file.relative_to(ROOT).as_posix() not in owned:
            file.unlink()  # Only this generator's obsolete parts, never source.
    listing=subprocess.check_output(['git','ls-files','-z','--cached','--others','--exclude-standard'],cwd=ROOT).decode().split('\0')
    names={name for name in listing if name and name not in META and not name.startswith('ci/source-parts/')}
    names.add(GENERATED)
    rows=[]
    for name in sorted(names):
        file=ROOT/name
        if file.is_symlink() or not file.is_file() or Path(name).is_absolute() or '..' in Path(name).parts:
            raise ValueError('Unsafe or missing reviewed input: '+name)
        if file.suffix.lower() in BLOCKED:
            raise ValueError('Local-only format in repository candidate: '+name)
        content=file.read_bytes();rows.append({'path':name,'bytes':len(content),'sha256':sha(content)})
    aggregate=sha(json.dumps(rows,sort_keys=True,separators=(',',':')).encode())
    manifest={'format':1,'release':512,'version':'13.10.320','input_count':len(rows),'source_aggregate_sha256':aggregate,'files':rows}
    partition={'format':1,'release':512,'files':[{'path':GENERATED,'bytes':len(data),'sha256':sha(data),'parts':parts}]}
    for name,value in [('ci/windows512-source-manifest.json',manifest),('ci/windows512-source-parts.json',partition)]:
        (ROOT/name).write_text(json.dumps(value,ensure_ascii=False,indent=2)+'\n')
    print(json.dumps({'release':512,'inputCount':len(rows),'aggregate':aggregate,'generatedParts':len(parts)}))


if __name__=='__main__':
    main()
