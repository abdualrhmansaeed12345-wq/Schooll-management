"""Package an immutable release commit as a directly extractable ZIP under 25,000,000 bytes."""
import argparse
import bz2
import hashlib
from pathlib import Path
import subprocess
import zipfile
import zlib

def git(*args):
    return subprocess.check_output(['git', *args])

def choose(data):
    choices = [(len(data), zipfile.ZIP_STORED), (len(zlib.compress(data, 9))-6, zipfile.ZIP_DEFLATED)]
    if len(data)>50:
        enc = zipfile.LZMACompressor()
        choices.extend([(len(bz2.compress(data, 9)), zipfile.ZIP_BZIP2), (len(enc.compress(data))+len(enc.flush()), zipfile.ZIP_LZMA)])
    return min(choices)[1]

def package(commit, destination):
    expected = {}
    archive = Path(destination)
    omitted = {'SchoolManagement-673-Source.tar.gz.tar', 'SchoolManagement-673-Source.zip'}
    for row in git('ls-tree','-rz','--full-tree',commit).split(b'\0'):
        if not row:
            continue
        meta,path = row.split(b'\t',1)
        name = path.decode()
        if name in omitted or {'bin','obj'}.intersection(Path(name).parts):
            continue
        mode,kind,sha = meta.decode().split(' ')
        if kind!='blob':
            raise RuntimeError(f'Unresolved source dependency {name}')
        expected[name] = (mode,sha)
    with zipfile.ZipFile(archive,'w') as z:
        for name,(mode,sha) in expected.items():
            data=git('cat-file','blob',sha)
            info=zipfile.ZipInfo(name,(2026,12,3,0,0,0))
            info.create_system=3
            info.external_attr=int(mode,8)<<16
            method=choose(data)
            level=9 if method in (zipfile.ZIP_DEFLATED,zipfile.ZIP_BZIP2) else None
            z.writestr(info,data,compress_type=method,compresslevel=level)
    if archive.stat().st_size>25_000_000:
        raise RuntimeError(f'{archive.name} exceeds 25 MB')
    with zipfile.ZipFile(archive) as z:
        if len(z.infolist())!=len(expected) or set(z.namelist())!=set(expected):
            raise RuntimeError('Incomplete source list')
        for item in z.infolist():
            data=z.read(item)
            mode,sha=expected[item.filename]
            if hashlib.sha1(b'blob '+str(len(data)).encode()+b'\0'+data).hexdigest()!=sha or item.external_attr>>16!=int(mode,8):
                raise RuntimeError(item.filename)
    print(f'{len(expected)} verified files, {archive.stat().st_size} bytes, SHA256 {hashlib.sha256(archive.read_bytes()).hexdigest()}')

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('commit')
    parser.add_argument('destination')
    args=parser.parse_args()
    package(args.commit,args.destination)
