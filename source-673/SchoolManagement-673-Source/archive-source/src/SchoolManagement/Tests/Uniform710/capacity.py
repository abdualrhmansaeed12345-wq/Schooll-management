"""Build synthetic, uniquely keyed image and document content for the real SQLite save/reopen tester."""
import base64
import json
from pathlib import Path
import struct
import sys
import zlib

def png(n):
    def section(kind, data):
        return struct.pack('>I', len(data)) + kind + data + struct.pack('>I', zlib.crc32(kind + data))
    header = struct.pack('>IIBBBBB', 1, 1, 8, 2, 0, 0, 0)
    return b'\x89PNG\r\n\x1a\n' + section(b'IHDR', header) + section(b'IDAT', zlib.compress(b'\0' + n.to_bytes(3, 'big'))) + section(b'IEND', b'')

def pdf(identifier):
    out = bytearray(b'%PDF-1.4\n% Synthetic school fixture ' + identifier.encode('ascii') + b'\n')
    offsets = [0]
    for index, body in enumerate([b'<</Type/Catalog/Pages 2 0 R>>', b'<</Type/Pages/Count 1/Kids[3 0 R]>>', b'<</Type/Page/Parent 2 0 R/Resources<<>>/MediaBox[0 0 40 40]>>'], 1):
        offsets.append(len(out))
        out.extend(str(index).encode() + b' 0 obj\n' + body + b'\nendobj\n')
    start = len(out)
    out.extend(b'xref\n0 4\n0000000000 65535 f \n')
    for offset in offsets[1:]:
        out.extend(f'{offset:010} 00000 n \n'.encode())
    out.extend(f'trailer\n<</Size 4/Root 1 0 R>>\nstartxref\n{start}\n%%EOF\n'.encode())
    return out

def fixture(seed):
    # Keep a real pending offline operation and its original school binding.
    with Path(seed).open() as source:
        db = json.load(source)
    assert db['_localSyncAck317']['operations']
    db.setdefault('studentAttachments292', [])
    db.setdefault('years', []).extend({'id': f'SCALE710-Y{y}', 'name': str(2025+y), 'closed': y<10} for y in range(11))
    for i in range(10002):
        sid, year = f'SCALE710-S{i}', f'SCALE710-Y{i%11}'
        db['students'].append({'id': sid, 'gender': 'female' if i%2 else 'male', 'yearId':year})
        for kind, mime, data in [('photo', 'image/png', png(i)), ('guardian', 'application/pdf', pdf('guardian'+sid)), ('birth', 'application/pdf', pdf('birth'+sid))]:
            db['studentAttachments292'].append({'id': kind+sid, 'type':kind, 'studentId':sid, 'yearId':year, 'dataUrl':'data:'+mime+';base64,'+base64.b64encode(data).decode()})
    return db

if __name__ == '__main__':
    with Path(sys.argv[1]).open('w') as file:
        json.dump(fixture(sys.argv[2]), file, separators=(',', ':'))
