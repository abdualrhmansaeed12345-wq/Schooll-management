"""Build a framed synthetic portable backup with distinct 1 MiB attachment bodies."""
import tempfile,zlib,binascii,subprocess, argparse,base64,hashlib,json,os,struct
from pathlib import Path
from cryptography.hazmat.primitives.kdf.hkdf import HKDF
from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
p=argparse.ArgumentParser()
p.add_argument('credentials',type=Path)
p.add_argument('output',type=Path)
p.add_argument('mib',type=int,choices=[4,20,300,500])
a=p.parse_args()
doc=json.loads(a.credentials.read_text())
assert doc['settings']['schoolCode']=='SCH-BACKUPAB' and 'studentDocuments' not in doc
# Every fixture row links a readable document to a specific synthetic student.
doc['students']=[{'id':'ST-461','fullName':'Synthetic recovery pupil'}]
media=tempfile.TemporaryDirectory()
folder=Path(media.name)
credentials=folder/'credentials.json'
credentials.write_text(json.dumps(doc))
chunk=1048576
raw=chunk*3//4
def png_chunk(tag,body):
    return struct.pack('>I',len(body))+tag+body+struct.pack('>I',binascii.crc32(tag+body)&0xffffffff)
def build_png(i):
    header=b'\x89PNG\r\n\x1a\n'+png_chunk(b'IHDR',struct.pack('>IIBBBBB',1,1,8,2,0,0,0))
    pixels=png_chunk(b'IDAT',zlib.compress(bytes([0,i%256,80,120])))+png_chunk(b'IEND',b'')
    text=b'Fixture\0'+str(i).encode()
    return header+png_chunk(b'tEXt',text.ljust(raw-len(header)-len(pixels)-12,b' '))+pixels
def build_pdf(i):
    out=bytearray(b'%PDF-1.4\n');offsets=[0]
    for idx,body in enumerate([b'<< /Type /Catalog /Pages 2 0 R >>',b'<< /Type /Pages /Kids [3 0 R] /Count 1 >>',b'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 100 100] >>'],1):
        offsets.append(len(out));out+=str(idx).encode()+b' 0 obj\n'+body+b'\nendobj\n'
    out+=b'% paper '+str(i).encode()+b'\n';xref=len(out)
    out+=b'xref\n0 4\n0000000000 65535 f \n'+b''.join(f'{n:010} 00000 n \n'.encode() for n in offsets[1:])
    end=b'trailer\n<< /Size 4 /Root 1 0 R >>\nstartxref\n'+str(xref).encode()+b'\n%%EOF\n'
    return bytes(out).ljust(raw-len(end),b' ')+end
for i in range(a.mib):
    data=build_png(i) if i%2==0 else build_pdf(i)
    assert len(data)==raw
    (folder/str(i)).write_bytes(base64.b64encode(data))
fingerprint=subprocess.check_output(['node',str(Path(__file__).with_name('packed676.cjs')),str(credentials),str(a.mib),str(folder)])
doc['_localSync302']={'basePatch428':json.loads(fingerprint)}
def content():
    yield json.dumps(doc,separators=(',',':')).encode()[:-1]+b',"studentDocuments":['
    for i in range(a.mib):
        yield (b',' if i else b'')+('{"id":"DOC-%d","studentId":"ST-461","fileData":"'%i).encode()
        yield b'data:image/png;base64,' if i%2==0 else b'data:application/pdf;base64,'
        yield (folder/str(i)).read_bytes()
        yield b'"}'
    yield b']}'
size=sum(map(len,content()))
header=b'SMEDB406'+os.urandom(24)+struct.pack('<iq',chunk,size)
key=HKDF(hashes.SHA256(),32,header[8:24],b'SchoolManagement|SMEDB406').derive(hashlib.sha256(b'IntegratedSchoolManagement|v13.3|portable-backup-key').digest())
aes=AESGCM(key)
with a.output.open('wb') as out:
    out.write(header)
    idx=0
    def frame(block):
        global idx
        length=len(block)
        out.write(struct.pack('<i',length))
        out.write(aes.encrypt(header[24:32]+struct.pack('>i',idx),bytes(block),header+struct.pack('<ii',idx,length)))
        idx+=1
    buf=bytearray()
    for part in content():
        buf.extend(part)
        while len(buf)>=chunk:
            frame(buf[:chunk]);del buf[:chunk]
    if buf:frame(buf)
    frame(b'')
