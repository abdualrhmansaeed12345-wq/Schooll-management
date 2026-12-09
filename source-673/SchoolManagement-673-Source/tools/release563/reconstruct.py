from pathlib import Path
import base64, hashlib, struct, subprocess, sys, zipfile, zlib
root=Path(sys.argv[1]); proof=zlib.decompress(base64.b64decode(Path(sys.argv[2]).read_text())); out=Path(sys.argv[3]); out.mkdir(exist_ok=True)
assert len(proof)==12417
apk_rsa,apk_block,aab_rsa=proof[:1946],proof[1946:10138],proof[10138:]
sha=lambda b:hashlib.sha256(b).hexdigest()
def u16(b,o):return struct.unpack_from('<H',b,o)[0]
def patch(b,o,fmt,*v):return b[:o]+struct.pack(fmt,*v)+b[o+struct.calcsize(fmt):]
def cd(z,data):
    pos=z.start_dir; records=[]
    for info in z.infolist():
        assert data[pos:pos+4]==b'PK\x01\x02'
        n,e,c=struct.unpack_from('<HHH',data,pos+28); end=pos+46+n+e+c
        records.append(data[pos:end]);pos=end
    return records,data[pos:]
def deflate(data):
    c=zlib.compressobj(6,zlib.DEFLATED,-15);return c.compress(data)+c.flush()
def verified_write(name,bytes,expected):
    actual=sha(bytes);assert actual==expected,(name,actual,expected)
    (out/name).write_bytes(bytes);print('EXACT_SHA256_MATCH',name,actual,len(bytes))
# Reconstruct the original, already signed APK using public signature data.
a=root/'SchoolManagement-563-UNVERIFIED.apk';x=a.read_bytes();assert sha(x)=='a1591b864e8377efa44ecbd45b8f68074313f694ba23fba9d9a8cd764ad49e2e'
with zipfile.ZipFile(a) as z:
    c,e=cd(z,x); sf=z.getinfo('META-INF/ANDROIDD.SF');rsa=z.getinfo('META-INF/ANDROIDD.RSA');mf=z.getinfo('META-INF/MANIFEST.MF');mfend=mf.header_offset+30+u16(x,mf.header_offset+26)+u16(x,mf.header_offset+28)+mf.compress_size
    y=x[:sf.header_offset]+bytes(2776)+x[sf.header_offset:rsa.header_offset].replace(b'META-INF/ANDROIDD.SF',b'META-INF/SCHOOL-U.SF',1)+apk_rsa+x[mf.header_offset:mfend]+bytes(3267)+apk_block
    assert len(y)==39608320
    c[-3]=patch(c[-3].replace(b'META-INF/ANDROIDD.SF',b'META-INF/SCHOOL-U.SF'),42,'<I',39459034)
    c[-2]=patch(patch(c[-2].replace(b'META-INF/ANDROIDD.RSA',b'META-INF/SCHOOL-U.RSA'),16,'<III',0xe2ce290f,1895,2124),42,'<I',39528555)
    c[-1]=patch(c[-1],42,'<I',39530501)
    y+=b''.join(c)+patch(e,16,'<I',39608320)
verified_write('SchoolManagement-13.10.371-563-SIGNED.apk',y,'f0a76a941447239a1b2d4e0368ffaac6268397058ccc11b78e21ababacc81ae1')
# Reconstruct the original, already signed AAB, checking its exact full-file hash.
a=root/'SchoolManagement-563-UNSIGNED.aab';x=a.read_bytes();assert sha(x)=='cf437fb71e8848590c5ee67e005388ca2a7c92f7d86607bcccb4b18e49bb88da'
subprocess.run(['java',str(Path(__file__).with_name('ManifestBuilder.java')),str(a),str(out/'temp.mf')],check=True)
mf=(out/'temp.mf').read_bytes();assert sha(mf)=='6a2e5a59bc1a8d1a38ce83de9ac2f8f3e5e5ae9a07cda66dc26fa6deb5948912'
chunks=mf.split(b'\r\n\r\n');digest=lambda v:base64.b64encode(hashlib.sha256(v).digest())
def line(k,v):
    x=k+b': '+v;return x[:72]+b'\r\n'+b''.join(b' '+x[i:i+71]+b'\r\n' for i in range(72,len(x),71))
sf=b'Signature-Version: 1.0\r\nCreated-By: 21.0.12.1 (Debian)\r\n'+line(b'SHA-256-Digest-Manifest',digest(mf))+line(b'SHA-256-Digest-Manifest-Main-Attributes',digest(chunks[0]+b'\r\n\r\n'))+b'\r\n'
for c in chunks[1:]:
    if c:sf+=c.split(b'\r\nSHA-256-Digest: ')[0]+b'\r\n'+line(b'SHA-256-Digest',digest(c+b'\r\n\r\n'))+b'\r\n'
new=b'';extra_cd=[]
for name,raw in [(b'META-INF/MANIFEST.MF',mf),(b'META-INF/SCHOOL-U.SF',sf),(b'META-INF/SCHOOL-U.RSA',aab_rsa)]:
    crc=zlib.crc32(raw); comp=deflate(raw);offset=len(new)
    new+=struct.pack('<4s5H3I2H',b'PK\x03\x04',20,0x808,8,0xa747,0x5d77,0,0,0,len(name),0)+name+comp+struct.pack('<4s3I',b'PK\x07\x08',crc,len(comp),len(raw))
    extra_cd.append(struct.pack('<4s6H3I5H2I',b'PK\x01\x02',20,20,0x808,8,0xa747,0x5d77,crc,len(comp),len(raw),len(name),0,0,0,0,0,offset)+name)
assert len(new)==155737,len(new)
with zipfile.ZipFile(a) as z:
    c,e=cd(z,x);y=new+x[:z.start_dir];central_start=len(y);central=b''.join(extra_cd+[patch(r,42,'<I',struct.unpack_from('<I',r,42)[0]+len(new)) for r in c]);y+=central+patch(patch(e,8,'<HH',1649,1649),12,'<II',len(central),central_start)
verified_write('SchoolManagement-13.10.371-563-PLAY-SIGNED.aab',y,'8eec229121c106940aca57d596b600012625d142bf0716c092c2046464a44b2b')
(out/'temp.mf').unlink()
