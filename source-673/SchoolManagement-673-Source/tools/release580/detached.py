# External-signature assembly; no private signing material on GitHub.
import os,struct,hashlib,json,sys,zipfile,pathlib,base64
from cryptography import x509
from cryptography.hazmat.primitives import serialization,hashes
from cryptography.hazmat.primitives.asymmetric import padding,utils
P=pathlib.Path
RELEASE=os.environ.get('SCHOOL_ANDROID_VERSION_CODE','580')
DISPLAY=os.environ.get('SCHOOL_ANDROID_DISPLAY_VERSION','13.10.388')
assert RELEASE.isdecimal() and all(x.isdecimal() for x in DISPLAY.split('.'))
u32=lambda v:struct.pack('<I',v)
u64=lambda v:struct.pack('<Q',v)
r32=lambda b,i=0:struct.unpack_from('<I',b,i)[0]
r64=lambda b,i=0:struct.unpack_from('<Q',b,i)[0]
lp=lambda b:u32(len(b))+b
def get(b,i=0):
 n=r32(b,i);e=i+4+n;assert e<=len(b);return b[i+4:e],e
def seq(b):
 a=[];i=0
 while i<len(b):
  v,i=get(b,i);a.append(v)
 return a
def digest(x,algo):return hashlib.new(algo,x).hexdigest()
ALG={0x101:('sha256','pss'),0x102:('sha512','pss'),0x103:('sha256','pkcs1'),0x104:('sha512','pkcs1')}
MAGIC=b'APK Sig Block 42'
CERT=base64.b64decode('MIIFbTCCA1WgAwIBAgIIUt6y1zAKl6YwDQYJKoZIhvcNAQELBQAwZDELMAkGA1UEBhMCWUUxGTAXBgNVBAoTEFNjaG9vbE1hbmFnZW1lbnQxGDAWBgNVBAsTD0FuZHJvaWQgUmVsZWFzZTEgMB4GA1UEAxMXU2Nob29sTWFuYWdlbWVudCBVcGxvYWQwIBcNMjYxMDI4MTM1ODEwWhgPMjA1NDAzMTUxMzU4MTBaMGQxCzAJBgNVBAYTAllFMRkwFwYDVQQKExBTY2hvb2xNYW5hZ2VtZW50MRgwFgYDVQQLEw9BbmRyb2lkIFJlbGVhc2UxIDAeBgNVBAMTF1NjaG9vbE1hbmFnZW1lbnQgVXBsb2FkMIICIjANBgkqhkiG9w0BAQEFAAOCAg8AMIICCgKCAgEAmbabtnWsrCHuqxrH77oT7512T2EU1ACSD3BUL9v1iB3HCW7syjnRMX/33irCTcsLtTbUKgrsqrHAUWKoTiM+C/KldBxJjmhhQ+xbMABRorIbBSi57C8z746sfRPd3sg8C8/Y01esb0+05qdXpI0YDebJR217wLumaCB21OC/7Sr+33lfxlMffiOt37/WVz5RxkBfLqGkUtcP2acLA2GCQW7c3Z5l84lVq4NJ5oVrYaqJjS37TA7VKZfbLntAILi4ctXayWiWah9cPpxJuWB4hTxNrNzaMRo1IhZAZnvJx95pqH3xo0ouaiGW702px/d29b1TwveqjtC2A1Kfzz7n80bLrSvDHwGOES7SQ6sEYiCZ4xGY8be/WOGbcfOxog9nhoAHyT3641wScWG1J1C2WfjKpDWdsb9y/7JHtR6lQnE4J6k6TyUEj7EUnKepmPtHMOR8IwzK7QQJ6WjXl6prr6HpISVWKTCj+fPj84CKCuEavwzyvUf7PUwUbYITlfts56gP0sVeD5o04/oIND/RG5rUn/kiZgJ1JoBuyW2DvtI0QmZo6g+lFYpXRVWHEuFECq+2uBj8bvznwsPSTXwrqRVAAutmilHb2VvUqhJIy3I88BY8BJ9CeKjD1Squ+yQIwqcssxbZbvzL3s23o+XBiSbd3AXXtee0mzHTnkk1oI0CAwEAAaMhMB8wHQYDVR0OBBYEFJ4YTry3yV2PAcuUP8cTc8DN8FRbMA0GCSqGSIb3DQEBCwUAA4ICAQBoC+sw98m6+hqq94LMo1crrHrnc8l7rbz8MI81WF+zbZB6p6DwSSY10QfPDHuZCt2dqp6V4EiCHAsfZoQ21Ivb2kQQWjg3/mKoQxfZYtLLzgSaQ8M12LFsPq9qICqjBCeLCF599XZuyaf3FKyirk3N9lE0OXVY0q30N1gkDSyOFiepUBDgvqC6wiQSHr/IAa1c+PISV5/jf/Lcl9WFpfVgW/duHiYslcL3RMI6UT8+ubmc19p2fsgNWRT1V6cQeeEW3lIF35NdItiz1JWy6wpCrC9CxDYzQf7+Z3mYxSHI/8Jw9UalpdwgBtbd5JIwAz6v439UGEHApVY+tkOZXpTsiBHvnNg6xj2jqadK//oIZQuQY8c1/e1iS/cUBjVyZPInWmS4udCjT+zLrSbOMWrXpp5sLwK1ncs6h+QoLb4YYeT2KSZKiMudnnJ2s1fNGNROZ3RtTSXmMtQUU/smGr9Gc3CAnEJfZqE94FZOdEuYDrdsubnwsKYNYZAoee3Jd1JGw06iAa1lUkNp9pJEiJgFtSLap+qK21qffd7E1//WN+MMIrFMgORnqXX0VPX8j7vMz1Mogba0u+fRykfzCR7QwwnhoKy1B9OvWCdgD2HSqV1jy7SC90tlhqReHELey+gWQdmycGh0JydCdpJ338d4vPabkQZtX9P/RS2K43k1ww==')
assert hashlib.sha256(CERT).hexdigest()=='99e0116fbd587dff38008c65fa9a52c388319980169e3e107fecb2b8f47264dc'
PUB=x509.load_der_x509_certificate(CERT).public_key().public_bytes(serialization.Encoding.DER,serialization.PublicFormat.SubjectPublicKeyInfo)
def splitapk(b):
 e=b.rfind(b'PK\x05\x06');assert e>=0 and e+22+struct.unpack_from('<H',b,e+20)[0]==len(b)
 cd=r32(b,e+16);assert b[cd-16:cd]==MAGIC
 size=r64(b,cd-24);start=cd-size-8;assert r64(b,start)==size
 pairs=[];i=start+8
 while i<cd-24:
  n=r64(b,i);i+=8;assert n>=4 and i+n<=cd-24
  pairs.append((r32(b,i),b[i+4:i+n]));i+=n
 assert i==cd-24
 return b[:start],pairs,b[cd:e],b[e:]
def rewrite_apk(b,sigs=None):
 pre,pairs,cd,end=splitapk(b);out=[];req={}
 for kind,value in pairs:
  if kind==0x42726577:continue
  assert kind in (0x7109871a,0xf05368c0),hex(kind)
  signers,at=get(value);assert at==len(value);ss=seq(signers);assert len(ss)==1
  s=ss[0];data,i=get(s);mid=b''
  if kind==0xf05368c0:mid=s[i:i+8];i+=8
  signatures,i=get(s,i);_,i=get(s,i);assert i==len(s)
  digests,j=get(data);_,j=get(data,j)
  newdata=lp(digests)+lp(lp(CERT))+data[j:]
  newsigs=[]
  for record in seq(signatures):
   alg=r32(record);old,endrec=get(record,4);assert endrec==len(record) and len(old)==512 and alg in ALG
   h,style=ALG[alg];key=f'apk-{kind:08x}-{alg:04x}';req[key]={'hash':h,'style':style,'digest':digest(newdata,h)}
   if sigs is not None:
    signature=base64.b64decode(sigs[key]);assert len(signature)==len(old);newsigs.append(lp(u32(alg)+lp(signature)))
  if sigs is not None:out.append((kind,lp(lp(lp(newdata)+mid+lp(b''.join(newsigs))+lp(PUB)))))
 assert set(k for k,v in pairs if k!=0x42726577)=={0x7109871a,0xf05368c0}
 if sigs is None:return req
 raw=b''.join(u64(4+len(v))+u32(k)+v for k,v in out);n=(-(len(raw)+32))%4096
 if n:
  if n<12:n+=4096
  raw+=u64(n-8)+u32(0x42726577)+b'\0'*(n-12)
 size=len(raw)+24;block=u64(size)+raw+u64(size)+MAGIC
 e=bytearray(end);struct.pack_into('<I',e,16,len(pre)+len(block))
 return pre+block+cd+e
def der(tag,b):
 n=len(b);length=bytes([n]) if n<128 else bytes([0x80+(n.bit_length()+7)//8])+n.to_bytes((n.bit_length()+7)//8,'big')
 return bytes([tag])+length+b
def seqder(*b):return der(0x30,b''.join(b))
def oid(s):return bytes.fromhex(s)
def intder(n):
 b=n.to_bytes(max(1,(n.bit_length()+7)//8),'big');return der(2,(b'\0' if b[0]&128 else b'')+b)
SHA256=seqder(oid('0609608648016503040201'),b'\x05\x00')
RSA=seqder(oid('06092a864886f70d010101'),b'\x05\x00')
DATA=oid('06092a864886f70d010701');SIGNED=oid('06092a864886f70d010702')
def cms(sig):
 c=x509.load_der_x509_certificate(CERT)
 issuer=seqder(c.issuer.public_bytes(),intder(c.serial_number))
 si=seqder(intder(1),issuer,SHA256,RSA,der(4,sig))
 sd=seqder(intder(1),der(0x31,SHA256),seqder(DATA),der(0xa0,CERT),der(0x31,si))
 return seqder(SIGNED,der(0xa0,sd))
def request():
 r=rewrite_apk(P(f'placeholder-{RELEASE}.apk.tmp').read_bytes())
 with zipfile.ZipFile(f'placeholder-{RELEASE}.aab.tmp') as z:
  assert [n for n in z.namelist() if n.upper().endswith('/SCHOOL.SF')]==['META-INF/SCHOOL.SF']
  r['aab']={'hash':'sha256','style':'pkcs1','digest':digest(z.read('META-INF/SCHOOL.SF'),'sha256')}
 return r
def main():
 r=request()
 if sys.argv[1]=='request':
  P(f'request{RELEASE}.json').write_text(json.dumps(r,sort_keys=True));print('SIGN_REQUEST='+json.dumps(r,sort_keys=True,separators=(',',':')))
 elif sys.argv[1]=='finish':
  sigs=json.loads(P(sys.argv[2]).read_text());assert set(sigs)==set(r)
  k=x509.load_der_x509_certificate(CERT).public_key()
  for name,v in r.items():
   h=hashes.SHA256() if v['hash']=='sha256' else hashes.SHA512();pad=padding.PKCS1v15() if v['style']=='pkcs1' else padding.PSS(mgf=padding.MGF1(h),salt_length=h.digest_size)
   k.verify(base64.b64decode(sigs[name]),bytes.fromhex(v['digest']),pad,utils.Prehashed(h))
  P(f'SchoolManagement-{DISPLAY}-{RELEASE}-SIGNED.apk').write_bytes(rewrite_apk(P(f'placeholder-{RELEASE}.apk.tmp').read_bytes(),sigs))
  with zipfile.ZipFile(f'placeholder-{RELEASE}.aab.tmp') as z,zipfile.ZipFile(f'SchoolManagement-{DISPLAY}-{RELEASE}-PLAY-SIGNED.aab','w') as o:
   found=False
   for i in z.infolist():
    data=z.read(i.filename)
    if i.filename=='META-INF/SCHOOL.RSA':data=cms(base64.b64decode(sigs['aab']));found=True
    o.writestr(i,data)
   assert found
 else:raise ValueError('mode')
if __name__=='__main__':main()
