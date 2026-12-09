from pathlib import Path
import sys,base64,hashlib,zipfile,struct,zlib,subprocess,tempfile
src=Path(sys.argv[1])
sha=lambda b:hashlib.sha256(b).hexdigest()
assert sha(src.read_bytes())=='6d4200a0b8def0a57dca0c640c8c2573a43cbf7d64d912fede352a48e844408e'
block=zlib.decompress(base64.b64decode(Path(sys.argv[2]).read_text().strip(),validate=True))
assert len(block)==8192 and sha(block)=='31d502b0d0ed08fc4cb97a077e0b4c52ad50c60102dbd80c25eb9a3ed1801187'
# A disposable key reproduces apksigner alignment. Its signature is discarded.
# The original public APK signature block restores the already-signed exact file.
with tempfile.TemporaryDirectory() as tmp:
    key=Path(tmp)/'temporary.p12'
    aligned=Path(tmp)/'aligned.apk'
    subprocess.run(['keytool','-genkeypair','-alias','temporary','-keystore',str(key),'-storetype','PKCS12','-storepass','temporary123','-keypass','temporary123','-dname','CN=Temporary alignment only','-keyalg','RSA','-keysize','4096','-validity','1'],check=True)
    subprocess.run(['java','-jar','tools-sdk/lib/apksigner.jar','sign','--ks',str(key),'--ks-type','PKCS12','--ks-key-alias','temporary','--ks-pass','pass:temporary123','--key-pass','pass:temporary123','--min-sdk-version','24','--v1-signing-enabled','false','--v2-signing-enabled','true','--v3-signing-enabled','true','--v4-signing-enabled','false','--out',str(aligned),str(src)],check=True)
    data=aligned.read_bytes()
e=data.rfind(b'PK\x05\x06')
c=struct.unpack_from('<I',data,e+16)[0]
assert data[c-16:c]==b'APK Sig Block 42'
start=c-8-struct.unpack_from('<Q',data,c-24)[0]
assert start==48992256
out=data[:start]+block+data[c:e+16]+struct.pack('<I',start+len(block))+data[e+20:]
assert len(out)==49153323 and sha(out)=='591fc1537364f179d0cb061f34efc32addbfe3559dfb851f4614b5147de1ead3'
p=Path(sys.argv[3]);p.parent.mkdir(parents=True,exist_ok=True);p.write_bytes(out)
with zipfile.ZipFile(p) as z:
    assert z.testzip() is None
    abis={n.split('/')[1] for n in z.namelist() if n.startswith('lib/') and n.endswith('.so')}
    print('ACTUAL_APK_ABIS',sorted(abis))
    assert {'armeabi-v7a','arm64-v8a','x86_64'} <= abis
    for abi in ['armeabi-v7a','arm64-v8a','x86_64']:
        for lib in ['libmonodroid.so','libmonosgen-2.0.so','libe_sqlite3.so']:
            data=z.read('lib/'+abi+'/'+lib)
            assert data[:4]==b'\x7fELF'
            assert struct.unpack_from('<H',data,18)[0]=={'armeabi-v7a':40,'arm64-v8a':183,'x86_64':62}[abi]
print('EXACT_SIGNED_APK_SHA256',sha(out),'BYTES',len(out))
