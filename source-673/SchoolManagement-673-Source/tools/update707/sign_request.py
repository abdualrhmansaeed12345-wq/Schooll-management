from pathlib import Path
from zipfile import ZipFile
import base64,json,sys
from cryptography.hazmat.primitives.serialization.pkcs12 import load_key_and_certificates
from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.asymmetric import padding,utils
with ZipFile('SchoolManagement-PRIVATE-Signing-578.zip') as z:
    key,cert,_=load_key_and_certificates(z.read('school-upload-448.p12'),Path('PRIVATE_RECOVERY_PASSWORD.txt').read_text(encoding='utf-8-sig').strip().splitlines()[-1].strip().encode())
assert cert.fingerprint(hashes.SHA256()).hex()=='99e0116fbd587dff38008c65fa9a52c388319980169e3e107fecb2b8f47264dc'
if len(sys.argv)==1:
    print('Original signer certificate verified');sys.exit()
request=json.loads(Path('request.json').read_text());assert len(request)==3 and set(request)=={'apk-7109871a-0103','apk-f05368c0-0103','aab'} or (len(request)==3 and set(request)=={'apk-7109871a-0104','apk-f05368c0-0104','aab'})
out={}
for name,item in request.items():
    h={'sha256':hashes.SHA256(),'sha512':hashes.SHA512()}[item['hash']]
    assert item['style']=='pkcs1'
    digest=bytes.fromhex(item['digest']);assert len(digest)==h.digest_size
    sig=key.sign(digest,padding.PKCS1v15(),utils.Prehashed(h))
    cert.public_key().verify(sig,digest,padding.PKCS1v15(),utils.Prehashed(h))
    out[name]=base64.b64encode(sig).decode()
Path('sigs.json').write_text(json.dumps(out))
