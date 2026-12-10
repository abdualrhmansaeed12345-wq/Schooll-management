import sys, pathlib, zipfile, struct, json, hashlib, shutil
old, new, folder = map(pathlib.Path, sys.argv[1:4])
folder.mkdir(parents=True, exist_ok=False)
footer=b'SCHOOLSETUP_PAYLOAD_V1'
def unpack(path):
    with path.open('rb') as f:
        f.seek(-len(footer)-8,2)
        n=struct.unpack('<q',f.read(8))[0]
        assert f.read()==footer and 0<n<path.stat().st_size
        f.seek(-len(footer)-8-n,2)
        # ZIP local offsets start at zero; Python supports prepended executable bytes.
    z=zipfile.ZipFile(path)
    raw=z.read('payload-manifest.json')
    m=json.loads(raw)
    assert len(m)>100 and set(z.namelist())==set(m)|{'payload-manifest.json'}
    assert len(z.namelist())==len(m)+1
    for name,h in m.items():
        assert not any(p in ('','.','..') for p in name.split('/')) and ':' not in name and '\\' not in name
        with z.open(name) as s:
            assert hashlib.file_digest(s,'sha256').hexdigest()==h.lower(), name
    return z,raw,m
# Extract the ZIP slice rather than relying on Python handling trailing footer.
def slice_payload(path, output):
    with path.open('rb') as f:
        f.seek(-len(footer)-8,2)
        n=struct.unpack('<q',f.read(8))[0]
        assert f.read()==footer and 0<n<path.stat().st_size
        f.seek(-len(footer)-8-n,2)
        with output.open('wb') as dst:
            left=n
            while left:
                b=f.read(min(left,1024*1024))
                assert b
                dst.write(b);left-=len(b)
    return output
# Open exact sliced payloads and verify every file.
def load(zpath):
    z=zipfile.ZipFile(zpath)
    raw=z.read('payload-manifest.json')
    m=json.loads(raw)
    assert len(m)>100 and len(z.namelist())==len(m)+1 and set(z.namelist())==set(m)|{'payload-manifest.json'}
    for name,h in m.items():
        assert not any(p in ('','.','..') for p in name.split('/')) and ':' not in name and '\\' not in name
        with z.open(name) as s:
            assert hashlib.file_digest(s,'sha256').hexdigest()==h.lower(), name
    return z,raw,m
with __import__('tempfile').TemporaryDirectory() as tmp:
    tmp=pathlib.Path(tmp)
    a,ar,am=load(slice_payload(old,tmp/'old.zip'))
    b,br,bm=load(slice_payload(new,tmp/'new.zip'))
    with a,b:
        for z,version in [(a,627),(b,634)]:
            release=json.loads(z.read('school-release.json'))
            assert release['Compatibility']==1 and all(c['Number']==version for c in release['Components'].values())
        for k in set(am)|set(bm):
            if k.startswith('Dependencies/') or k.lower().endswith('.sql'):
                assert am.get(k)==bm.get(k), 'Requires explicit migration: '+k
        changed=sorted(k for k in bm if am.get(k)!=bm[k])
        removed=sorted(set(am)-set(bm))
        (folder/'base-manifest.json').write_bytes(ar)
        (folder/'target-manifest.json').write_bytes(br)
        with b.open('SchoolSetup.exe') as f, (folder/'SchoolSetup634-core.exe').open('wb') as out:
            shutil.copyfileobj(f,out)
        with zipfile.ZipFile(folder/'changed-files.zip','w',zipfile.ZIP_DEFLATED,compresslevel=6) as delta:
            for k in changed:
                if k=='SchoolSetup.exe':continue
                with b.open(k) as src, delta.open(k,'w',force_zip64=True) as dst:
                    shutil.copyfileobj(src,dst)
        report={'from':627,'to':634,'unchanged':sum(am.get(k)==v for k,v in bm.items()),'changed':len(changed),'removed':len(removed),'payload_download_bytes':sum(p.stat().st_size for p in folder.iterdir())}
        (folder/'UPDATE-REPORT.json').write_text(json.dumps(report,indent=2))
        print(report)
shutil.copyfile(pathlib.Path(__file__).with_name('Update-627-to-634.ps1'),folder/'Update-627-to-634.ps1')
(folder/'Update.cmd').write_text('@echo off\r\npowershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0Update-627-to-634.ps1"\r\n')
(folder/'README.txt').write_text('Close the school app. Back up school data. Extract all files, run Update.cmd and select the existing 627 installation folder. Exact original 627 only. The built-in updater validates, backs up and rolls back changed program files. QA only: production service and external VPS/VPN have not been exercised. Not Authenticode signed.')
