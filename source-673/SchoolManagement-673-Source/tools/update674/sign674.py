#!/usr/bin/env python3
"""Sign the detached 674 digests locally with the existing Android PKCS#12 key."""
import base64, getpass, hashlib, json, pathlib, sys
from cryptography.hazmat.primitives.serialization import pkcs12
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import padding, utils, rsa
if len(sys.argv)!=3: raise SystemExit("Usage: python sign674.py request674.json ORIGINAL.p12")
request=json.loads(pathlib.Path(sys.argv[1]).read_text())
expected="99e0116fbd587dff38008c65fa9a52c388319980169e3e107fecb2b8f47264dc"
key,cert,_=pkcs12.load_key_and_certificates(pathlib.Path(sys.argv[2]).read_bytes(),getpass.getpass("Original PKCS#12 password: ").encode())
if cert is None or hashlib.sha256(cert.public_bytes(serialization.Encoding.DER)).hexdigest()!=expected: raise SystemExit("Wrong signing certificate; refused")
if not isinstance(key,rsa.RSAPrivateKey) or key.key_size!=4096: raise SystemExit("Wrong key")
if set(request) not in ({"apk-7109871a-0103","apk-f05368c0-0103","aab"},{"apk-7109871a-0101","apk-f05368c0-0101","aab"},{"apk-7109871a-0104","apk-f05368c0-0104","aab"},{"apk-7109871a-0102","apk-f05368c0-0102","aab"}):
    if len(request)!=3 or "aab" not in request or not any(n.startswith("apk-7109871a-") for n in request) or not any(n.startswith("apk-f05368c0-") for n in request): raise SystemExit("Unexpected signing request")
out={}
for name,item in request.items():
    h={"sha256":hashes.SHA256(),"sha512":hashes.SHA512()}[item["hash"]]
    pad={"pkcs1":padding.PKCS1v15(),"pss":padding.PSS(mgf=padding.MGF1(h),salt_length=h.digest_size)}[item["style"]]
    digest=bytes.fromhex(item["digest"])
    if len(digest)!=h.digest_size: raise SystemExit("Invalid digest")
    out[name]=base64.b64encode(key.sign(digest,pad,utils.Prehashed(h))).decode()
pathlib.Path("signatures674.json").write_text(json.dumps(out,sort_keys=True)+"\n")
print("signatures674.json created; key and password were not exported.")
